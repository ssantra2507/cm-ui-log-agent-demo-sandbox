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
import { catchError } from 'rxjs/operators';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { ReportDefinitionEditorService } from '../../services/report-definition-editor.service';
import { MoreReportDataModalTestIds } from './more-report-data-modal.testids';

/** The three values the dialog hands back — applied to the editor's in-memory definition, not saved. */
export interface MoreReportDataValues {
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
 *  - **No Name field.** The report name is not editable here; changing it on a saved report through
 *    `ReporTrackReportSet` would rename the record in place and bypass the `RTKR`-gated Rename utility. The name
 *    is shown read-only for context.
 *  - Title (`FriendlyName`) and Tracer: **mandatory** (`MandatoryValidator.SetMandatory(…, True)`, `:172`, `:128`),
 *    max 80, invalid characters `~\^` (`SetInvalidCharacters`, `:169`, `:125`) — exactly the set
 *    `noInvalidCacheCharacters()` rejects — and each checked for uniqueness against other reports on change
 *    (`IsTitleUnique` / `IsTracerUnique`, `tbFriendlyName_Validating` / `tbTracer_Validating`). The React
 *    prototype renders both as optional; legacy wins (a `validation` divergence row).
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
  private cv = inject(CMValidators);
  private destroyRef = inject(DestroyRef);

  readonly testIds = MoreReportDataModalTestIds;
  readonly titleTracerMaxLength = TITLE_TRACER_MAX_LENGTH;
  readonly commentsMaxLength = REPORT_COMMENTS_MAX_LENGTH;

  // ---- Set through `initialState` by the host.
  reportName = '';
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

  /** Emits once on a validated Apply. Never on cancel/close. */
  readonly applied = new EventEmitter<MoreReportDataValues>();

  readonly form = new FormGroup({
    FriendlyName: new FormControl<string>('', { nonNullable: true }),
    Tracer: new FormControl<string>('', { nonNullable: true }),
    Comments: new FormControl<string>('', { nonNullable: true }),
  });

  readonly submitted = signal(false);
  readonly checking = signal(false);
  readonly titleUniqueError = signal('');
  readonly tracerUniqueError = signal('');
  readonly errorMessage = signal('');

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const { FriendlyName, Tracer, Comments } = this.form.controls;
    FriendlyName.setValidators([
      Validators.required,
      Validators.maxLength(TITLE_TRACER_MAX_LENGTH),
      this.cv.noInvalidCacheCharacters(),
    ]);
    Tracer.setValidators([
      Validators.required,
      Validators.maxLength(TITLE_TRACER_MAX_LENGTH),
      this.cv.noInvalidCacheCharacters(),
    ]);
    // `noInvalidCacheCharacters()` on Comments is a Codebase-standard addition (D-7); `cm-comment` renders its
    // own error for it.
    Comments.setValidators([Validators.maxLength(REPORT_COMMENTS_MAX_LENGTH), this.cv.noInvalidCacheCharacters()]);
    this.form.setValue(
      { FriendlyName: this.friendlyName ?? '', Tracer: this.tracer ?? '', Comments: this.comments ?? '' },
      { emitEvent: false }
    );
    if (this.readOnly) {
      this.form.disable({ emitEvent: false });
    }
    FriendlyName.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.titleUniqueError.set(''));
    Tracer.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.tracerUniqueError.set(''));
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  /** CF-001 — a rendered message for Title/Tracer; `cm-comment` renders its own. */
  fieldError(name: 'FriendlyName' | 'Tracer', label: string): string {
    const unique = name === 'FriendlyName' ? this.titleUniqueError() : this.tracerUniqueError();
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

  hasFieldError(name: 'FriendlyName' | 'Tracer', label: string): boolean {
    return !!this.fieldError(name, label);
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
    updateFormValidity(this.form);
    if (this.form.invalid) {
      return;
    }
    const values = this.form.getRawValue();
    const title = values.FriendlyName.trim();
    const tracer = values.Tracer.trim();
    const titleChanged = !!title && title !== (this.friendlyName ?? '').trim();
    const tracerChanged = !!tracer && tracer !== (this.tracer ?? '').trim();

    this.checking.set(true);
    forkJoin({
      titleUnique: titleChanged ? this.editorService.isTitleUnique(title, this.reportOid) : of(true),
      tracerUnique: tracerChanged ? this.editorService.isTracerUnique(tracer, this.reportOid) : of(true),
    })
      .pipe(
        catchError(() => {
          this.errorMessage.set('Unable to verify the Title and Tracer. Please try again.');
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.checking.set(false);
        if (!result) {
          return;
        }
        this.titleUniqueError.set(result.titleUnique ? '' : 'Title is already defined. Enter another value.');
        this.tracerUniqueError.set(result.tracerUnique ? '' : 'Tracer is already defined. Enter another value.');
        if (!result.titleUnique || !result.tracerUnique) {
          return;
        }
        this.applied.emit({ FriendlyName: title, Tracer: tracer, Comments: values.Comments });
        this.bsModalRef.hide();
      });
  }

  /** Cancel / X / backdrop — nothing emitted, nothing applied. */
  close(): void {
    this.bsModalRef.hide();
  }
}
