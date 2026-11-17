import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError, take } from 'rxjs/operators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ReportDefinitionNameCaption } from 'src/cm-services/reporting/reporting.service';
import {
  normalizeReportDocumentName,
  REPORT_DEFINITION_NAME_MAX_LENGTH,
  stripTrailingUnderscores,
} from '../../../report-document-definition/report-document-name';
import { ReportDefinitionEditorService } from '../../services/report-definition-editor.service';
import { MoreReportDataModalTestIds } from './more-report-data-modal.testids';

/** Above this length legacy warns that no SQL view can be created (`ReportName.vb:379-392`, rename mode included). */
const VIEW_NAME_MAX_LENGTH = 20;

/** The values the dialog hands back — applied to the editor's in-memory definition, not saved. */
export interface MoreReportDataValues {
  /** The (possibly renamed) report name; renamed on the server only by the editor's Save. */
  Name: string;
  FriendlyName: string;
  Tracer: string;
  Comments: string;
}

/** Legacy `tbFriendlyName.MaxLength` / `tbTracer.MaxLength` (`SQLReporting/TracerAndComments.vb:173`, `:129`). */
export const TITLE_TRACER_MAX_LENGTH = 80;

/** Legacy `wpComments.MaxLength` (`TracerAndComments.vb:149`). */
export const REPORT_COMMENTS_MAX_LENGTH = 32500;

/**
 * "Report details" — legacy `SQLReporting/TracerAndComments.vb` ("More Report Data"), reached from the editor's
 * action bar (§6 Phase 9, the unconditional half — the `Settings ▾` dropdown is §3.4 C-2 and is NOT built).
 *
 * Contract, all legacy-verified in that file:
 *  - **Name**: read-only, unless the user holds `RTKR` (legacy `mbReportRename`, `ReporTrack.vb:8896`) — then an
 *    editable field with the Rename utility's `ReportName` rules (`ReporTrackUtilities.vb:1409-1446`): normalized,
 *    trailing underscores stripped, unique as `(name, 0, "New Report")` (a fresh report, `:1411`; `ReportName.vb:337`,
 *    `:652-653`), and the over-20 Yes/No (`:379-392`). Apply only stages it; the editor's Save runs the rename.
 *    Divergence: legacy renames from the Utilities form, immediately — here it rides the editor's Save.
 *  - Title (`FriendlyName`) and Tracer: **optional** (diverges from legacy `MandatoryValidator.SetMandatory(…, True)`, `:172`, `:128`),
 *    max 80, invalid characters `~\^` (`SetInvalidCharacters`, `:169`, `:125`) — exactly the set
 *    `noInvalidCacheCharacters()` rejects — and each checked for uniqueness against other reports on change
 *    (`IsTitleUnique` / `IsTracerUnique`, `tbFriendlyName_Validating` / `tbTracer_Validating`). Matches the React
 *    prototype behavior (validation divergence resolved in favor of optional fields).
 *  - Comments: `WordProcessTextBoxNew`, max 32500, with a HARD-CODED secure-comment id
 *    `SecureCommentFieldName = "ReporTrackReport.Comments"` (`:151`) — the host fetches the flag for that id.
 *  - OK does not persist: legacy writes the values back onto the parent form's object and calls
 *    `MakeFormDirty()` (`FormDataSave`, `:344-350`). The editor's Save is what persists them, so the primary
 *    button reads **Apply**, not "Save", and no success toast fires (nothing was saved).
 *
 * CF-008 — `applied` fires only on a validated Apply; Cancel, the X and a backdrop dismiss emit nothing.
 */
@Component({
  selector: 'cm-app-more-report-data-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './more-report-data-modal.component.html',
  styleUrl: './more-report-data-modal.component.scss',
})
export class MoreReportDataModalComponent implements OnInit, OnDestroy {
  private editorService = inject(ReportDefinitionEditorService);
  private modalService = inject(BsModalService);
  private cv = inject(CMValidators);
  private destroyRef = inject(DestroyRef);

  readonly testIds = MoreReportDataModalTestIds;
  readonly titleTracerMaxLength = TITLE_TRACER_MAX_LENGTH;
  readonly commentsMaxLength = REPORT_COMMENTS_MAX_LENGTH;
  readonly nameMaxLength = REPORT_DEFINITION_NAME_MAX_LENGTH;

  // ---- Set through `initialState` by the host.
  reportName = '';
  /** `RTKR` — the name is editable (resolved by the host). */
  canRename = false;
  /** The edited report's OID (0 when never saved) — so its own title/tracer is not reported as a collision. */
  reportOid = 0;
  friendlyName = '';
  tracer = '';
  comments = '';
  /** `REPORTRACKREPORT.COMMENTS` secured flag, fetched by the host (CF-006). */
  secureComments = false;
  /** `ESCM` override, resolved by the host (CF-006). */
  secureOverride = false;
  /** Lock-forced or inquiry read-only: every field disabled, Apply hidden. */
  readOnly = false;
  /** Dialog title; the document editor passes 'Document details' (spec §9.3). */
  title = 'Report details';
  /** Name label noun; 'Document' from the document editor. */
  entityLabel = 'Report';
  /** `NewOrSaveAs` caption for the rename uniqueness check (`ReportName.vb:652-702`). */
  renameCaption: ReportDefinitionNameCaption = 'New Report';
  /** The >20-character view warning applies to reports only (`ReportName.vb:379-393`). */
  viewNameWarning = true;

  /** Emits once on a validated Apply. Never on cancel/close. */
  readonly applied = new EventEmitter<MoreReportDataValues>();

  readonly form = new FormGroup({
    Name: new FormControl<string>('', { nonNullable: true }),
    FriendlyName: new FormControl<string>('', { nonNullable: true }),
    Tracer: new FormControl<string>('', { nonNullable: true }),
    Comments: new FormControl<string>('', { nonNullable: true }),
  });

  readonly submitted = signal(false);
  readonly checking = signal(false);
  readonly nameUniqueError = signal('');
  readonly titleUniqueError = signal('');
  readonly tracerUniqueError = signal('');
  readonly errorMessage = signal('');

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const { Name, FriendlyName, Tracer, Comments } = this.form.controls;
    // Same validators as the editor's name gate (report-definition-editor.component.ts getReactiveForm).
    Name.setValidators([
      Validators.required,
      Validators.maxLength(REPORT_DEFINITION_NAME_MAX_LENGTH),
      this.cv.noInvalidCacheCharacters(),
    ]);
    FriendlyName.setValidators([
      Validators.maxLength(TITLE_TRACER_MAX_LENGTH),
      this.cv.noInvalidCacheCharacters(),
    ]);
    Tracer.setValidators([
      Validators.maxLength(TITLE_TRACER_MAX_LENGTH),
      this.cv.noInvalidCacheCharacters(),
    ]);
    // `noInvalidCacheCharacters()` on Comments is a Codebase-standard addition (D-7); `cm-comment` renders its
    // own error for it.
    Comments.setValidators([Validators.maxLength(REPORT_COMMENTS_MAX_LENGTH), this.cv.noInvalidCacheCharacters()]);
    this.form.setValue(
      {
        Name: this.reportName ?? '',
        FriendlyName: this.friendlyName ?? '',
        Tracer: this.tracer ?? '',
        Comments: this.comments ?? '',
      },
      { emitEvent: false }
    );
    if (this.readOnly) {
      this.form.disable({ emitEvent: false });
    }
    if (!this.canRename) {
      Name.disable({ emitEvent: false });
    }
    // Legacy's live substitution (`ReportName.vb:315-336`), as the editor's name gate. Skipped while the value
    // holds a Cache-invalid character (`~^\`) so `noInvalidCacheCharacters()` can flag it instead of the
    // substitution silently eating it before the validator ever sees it (CF-001 parity with Title/Tracer).
    Name.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value: string) => {
      if (!/[~^\\]/.test(value ?? '')) {
        const normalized = normalizeReportDocumentName(value ?? '', REPORT_DEFINITION_NAME_MAX_LENGTH);
        if (normalized !== value) {
          Name.setValue(normalized, { emitEvent: false });
        }
      }
      this.nameUniqueError.set('');
    });
    FriendlyName.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.titleUniqueError.set(''));
    Tracer.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.tracerUniqueError.set(''));
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  /** CF-001 — a rendered message for Name/Title/Tracer; `cm-comment` renders its own. */
  fieldError(name: 'Name' | 'FriendlyName' | 'Tracer'): string {
    const unique =
      name === 'Name' ? this.nameUniqueError() : name === 'FriendlyName' ? this.titleUniqueError() : this.tracerUniqueError();
    if (unique) {
      return unique;
    }
    const control = this.form.controls[name];
    // Required only after Apply: validationError's required fallback ignores `submitted` (utilities.ts:365-366).
    if (!this.submitted() && control.hasError('required')) {
      return '';
    }
    // Empty label: the required message reads just "Required" (utilities.ts:246).
    const message = Utilities.validationError(control, '', this.submitted());
    return typeof message === 'string' ? message : '';
  }

  hasFieldError(name: 'Name' | 'FriendlyName' | 'Tracer'): boolean {
    return !!this.fieldError(name);
  }

  /**
   * Validate, then check uniqueness for whichever of Title / Tracer changed — legacy checks only when the text is
   * non-empty AND differs from what the dialog opened with (the `Tag` comparison in both `_Validating` handlers).
   */
  apply(): void {
    if (this.readOnly || this.checking()) {
      return;
    }
    this.submitted.set(true);
    this.errorMessage.set('');
    const nameControl = this.form.controls.Name;
    if (this.canRename) {
      nameControl.setValue(stripTrailingUnderscores(nameControl.value), { emitEvent: false });
    }
    updateFormValidity(this.form);
    if (this.form.invalid) {
      return;
    }
    const values = this.form.getRawValue();
    const name = this.canRename ? values.Name.trim() : this.reportName ?? '';
    const nameChanged = !!name && name !== (this.reportName ?? '').trim();
    const title = values.FriendlyName.trim();
    const tracer = values.Tracer.trim();
    const titleChanged = !!title && title !== (this.friendlyName ?? '').trim();
    const tracerChanged = !!tracer && tracer !== (this.tracer ?? '').trim();

    this.checking.set(true);
    forkJoin({
      nameUnique: nameChanged ? this.editorService.isNameUnique(name, 0, this.renameCaption) : of(true),
      titleUnique: titleChanged ? this.editorService.isTitleUnique(title, this.reportOid) : of(true),
      tracerUnique: tracerChanged ? this.editorService.isTracerUnique(tracer, this.reportOid) : of(true),
    })
      .pipe(
        catchError(() => {
          this.errorMessage.set(`Unable to verify the ${this.entityLabel} name, Title and Tracer. Please try again.`);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.checking.set(false);
        if (!result) {
          return;
        }
        this.nameUniqueError.set(result.nameUnique ? '' : `${name} already exists.  Enter a different name.`);
        this.titleUniqueError.set(result.titleUnique ? '' : 'Title is already defined. Enter another value.');
        this.tracerUniqueError.set(result.tracerUnique ? '' : 'Tracer is already defined. Enter another value.');
        if (!result.nameUnique || !result.titleUnique || !result.tracerUnique) {
          return;
        }
        const applied: MoreReportDataValues = { Name: name, FriendlyName: title, Tracer: tracer, Comments: values.Comments };
        if (this.viewNameWarning && nameChanged && name.length > VIEW_NAME_MAX_LENGTH) {
          this.confirmLongName(applied);
          return;
        }
        this.finish(applied);
      });
  }

  /** Legacy's Yes/No at `ReportName.vb:385-392`, as save-as-modal.component.ts confirmLongName — No keeps the dialog open. */
  private confirmLongName(applied: MoreReportDataValues): void {
    const messageRef = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message:
            'The specified name is over 20 characters, which means you will not be able to create a view.\n\nDo you want to keep this name?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (messageRef?.content?.value === 'Yes') {
        this.finish(applied);
      }
    });
  }

  private finish(applied: MoreReportDataValues): void {
    this.applied.emit(applied);
    this.bsModalRef.hide();
  }

  /** Cancel / X / backdrop — nothing emitted, nothing applied. */
  close(): void {
    this.bsModalRef.hide();
  }
}
