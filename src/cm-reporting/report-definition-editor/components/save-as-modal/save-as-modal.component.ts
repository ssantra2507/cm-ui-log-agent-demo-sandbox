import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, take } from 'rxjs/operators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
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
import { SaveAsModalTestIds } from './save-as-modal.testids';

/** Legacy's own caption for a report Save As — also the `NewOrSaveAs` argument (`ReportName.vb:656`). */
const SAVE_AS_CAPTION: ReportDefinitionNameCaption = 'Save Report As';

/** Above this length legacy warns that no SQL view can be created for the report (`ReportName.vb:379-392`). */
const VIEW_NAME_MAX_LENGTH = 20;

/** Debounce on the live uniqueness check — the sibling Duplicate / Import dialogs' 300ms. */
const NAME_CHECK_DEBOUNCE_MS = 300;

/**
 * Save As — step 1 of §4.5 (legacy `btnSaveAs_Click` → `ReportName` dialog with `mbSaveAs = True`,
 * `Mode = SaveAs`, `SQLReporting/ReporTrack.vb:6178-6193`). Collects and validates the NEW name only; the host does
 * steps 2-5 (carry-over warning, clear Title/Tracer/Comments, `OID = 0`, ordinary save).
 *
 * Not in §5's fixed component tree — Save As arrived with the spec review (§0a R-5) after §5 was fixed, and §5 has
 * no home for its name prompt. Placed beside the editor's other dialogs; recorded as a tree deviation.
 *
 * Legacy's `CheckReport` rules (`ReportName.vb:315-401`), in legacy's order:
 *  1. substitute punctuation/whitespace with `_` and uppercase (the shared `report-document-name` helper, at the
 *     editor's 25-character legacy length);
 *  2. strip trailing underscores;
 *  3. uniqueness — `ReporTrackReportIsNameUnique(Name, Report.OID, "Save Report As")`, i.e. the EDITED report's OID
 *     and the Save As caption (`:337`);
 *  4. empty ⇒ "Enter a valid report name.";
 *  5. over 20 characters ⇒ Yes/No "you will not be able to create a view" (Save As / rename modes only, `:379`).
 * Plus legacy's Save button being disabled while the text equals the current name (`txtReportName_KeyUp`, `ReportName.vb:752-757`):
 * the current name is refused here, because `IsNameUnique` with the report's own OID would ACCEPT it and Save As
 * would then write a second definition under the same name.
 *
 * CF-008 — `named` fires only on a fully validated name; Cancel, the X and a backdrop dismiss emit nothing.
 */
@Component({
  selector: 'cm-app-report-definition-save-as-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './save-as-modal.component.html',
  styleUrl: './save-as-modal.component.scss',
})
export class SaveAsModalComponent implements OnDestroy {
  private editorService = inject(ReportDefinitionEditorService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = SaveAsModalTestIds;
  readonly maxNameLength = REPORT_DEFINITION_NAME_MAX_LENGTH;

  // ---- Set through `initialState` by the host.
  currentName = '';
  /** The OID of the report being edited (0 when never saved) — legacy's `Report.OID` argument. */
  reportOid = 0;
  /** `NewOrSaveAs` caption (`ReportName.vb:652-660`); the document editor passes 'Save Document As'. */
  caption: ReportDefinitionNameCaption = SAVE_AS_CAPTION;
  /** Dialog title. */
  title = 'Save report as';
  /** Field label (`lblReportName`, `ReportName.vb:659`). */
  nameLabel = 'New report name';
  /** The >20-character view warning applies to reports only; documents cannot create a view (AB#1785311). */
  viewNameWarning = true;

  /** Emits the validated new name once. Never on cancel/close. */
  readonly named = new EventEmitter<string>();

  readonly newName = signal('');
  readonly nameError = signal('');
  readonly checkingName = signal(false);
  readonly errorMessage = signal('');
  readonly submitted = signal(false);

  private readonly nameInput$ = new Subject<string>();

  constructor(public bsModalRef: BsModalRef) {
    this.nameInput$
      .pipe(
        debounceTime(NAME_CHECK_DEBOUNCE_MS),
        distinctUntilChanged(),
        switchMap((name) =>
          this.checkName(name).pipe(
            map((error) => ({ name, error })),
            // A failed check must not block the user: the check re-runs on Save As and the server is the authority.
            catchError(() => of({ name, error: '' }))
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ name, error }) => {
        if (name !== stripTrailingUnderscores(this.newName())) {
          return;
        }
        this.checkingName.set(false);
        this.nameError.set(error);
      });
  }

  ngOnDestroy(): void {
    this.named.complete();
  }

  /** The error text for a name, or `''` when it is usable (rule 3 + the same-name refusal). */
  private checkName(name: string) {
    if (!name) {
      return of('');
    }
    if (name.toUpperCase() === (this.currentName ?? '').trim().toUpperCase()) {
      return of(`${name} already exists.  Enter a different name.`);
    }
    return this.editorService
      .isNameUnique(name, this.reportOid ?? 0, this.caption)
      .pipe(map((isUnique) => (isUnique ? '' : `${name} already exists.  Enter a different name.`)));
  }

  onNameChange(rawValue: string): void {
    const raw = rawValue ?? '';
    this.nameError.set('');
    this.errorMessage.set('');
    if (!raw.trim()) {
      this.newName.set('');
      this.checkingName.set(false);
      return;
    }
    const value = normalizeReportDocumentName(raw, REPORT_DEFINITION_NAME_MAX_LENGTH);
    this.newName.set(value);
    this.checkingName.set(true);
    this.nameInput$.next(stripTrailingUnderscores(value));
  }

  /** Same clamp as the sibling Duplicate dialog — see `DuplicateReportDocumentComponent.onNameInput`. */
  onNameInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement | null;
    this.onNameChange(inputEl?.value ?? '');
    if (inputEl) {
      inputEl.value = this.newName();
    }
  }

  /** Hard stop at legacy's 25 (`ReportName.vb:807`) — see `DuplicateReportDocumentComponent.onNameKeydown`. */
  onNameKeydown(event: KeyboardEvent): void {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const inputEl = event.target as HTMLInputElement | null;
    const hasSelection = !!inputEl && inputEl.selectionStart !== inputEl.selectionEnd;
    const currentLength = inputEl?.value?.length ?? this.newName().length;
    if (!hasSelection && currentLength >= REPORT_DEFINITION_NAME_MAX_LENGTH) {
      event.preventDefault();
    }
  }

  /** CF-001 — rendered next to the field; blank reads "Enter a valid report name." only after a submit. */
  get nameFieldError(): string {
    if (this.newName().trim()) {
      return this.nameError();
    }
    return this.submitted() ? 'Enter a valid report name.' : '';
  }

  /** Never disabled by validity — a click on an invalid name renders the error instead. */
  confirm(): void {
    this.submitted.set(true);
    if (this.checkingName()) {
      return;
    }
    const targetName = stripTrailingUnderscores(this.newName());
    this.newName.set(targetName);
    if (!targetName) {
      return;
    }
    this.checkingName.set(true);
    this.checkName(targetName)
      .pipe(
        catchError(() => {
          this.errorMessage.set('Unable to verify the report name. Please try again.');
          return of(null as string);
        }),
        take(1),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((error) => {
        this.checkingName.set(false);
        if (error === null) {
          return;
        }
        this.nameError.set(error);
        if (error) {
          return;
        }
        if (this.viewNameWarning && targetName.length > VIEW_NAME_MAX_LENGTH) {
          this.confirmLongName(targetName);
          return;
        }
        this.finish(targetName);
      });
  }

  /** Legacy's Yes/No at `ReportName.vb:385-392` — No keeps the dialog open on the field. */
  private confirmLongName(targetName: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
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
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (messageRef?.content?.value === 'Yes') {
        this.finish(targetName);
      }
    });
  }

  private finish(targetName: string): void {
    this.named.emit(targetName);
    this.bsModalRef.hide();
  }

  /** Cancel / X / backdrop — nothing emitted. */
  close(): void {
    this.bsModalRef.hide();
  }
}
