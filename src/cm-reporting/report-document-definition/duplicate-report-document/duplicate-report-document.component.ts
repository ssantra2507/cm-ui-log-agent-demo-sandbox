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
import { AbstractControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, take } from 'rxjs/operators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import {
  ReportDocumentDuplicateResult,
  ReportDocumentImportStatus,
  ReportDocumentRow,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { normalizeReportDocumentName, REPORT_DOCUMENT_NAME_MAX_LENGTH, stripTrailingUnderscores } from '../report-document-name';
import { DuplicateReportDocumentTestIds } from './duplicate-report-document.testids';

/**
 * Scoped so `spinner.show()` here only toggles the `<ngx-spinner>` declared inside THIS dialog's own
 * template (see the .html), not the unnamed one the parent list page declares — that one lives in the
 * list page's DOM subtree, which sits visually behind the bs-modal this dialog renders in.
 */
const DUPLICATE_SPINNER_NAME = 'duplicateReportDocumentSpinner';

/** What the caller receives once the server has actually stored the copy. */
export interface DuplicateReportDocumentOutcome {
  /** Name the copy was stored under. */
  duplicatedAs: string;
  sourceName: string;
  isDocument: boolean;
  /** Non-empty only on a partial duplicate: the copy IS stored, but these elements did not resolve. */
  unresolvedElements: string[];
  /** The server's own message — empty on a clean duplicate. */
  message: string;
}

/** Debounce on the live uniqueness check, matching the Import dialog's 300ms. */
const NAME_CHECK_DEBOUNCE_MS = 300;

/**
 * Duplicate Report/Document dialog for the Report & Document Definition landing list (17.13).
 *
 * No legacy counterpart (`ReporTrack.vb:8893-8896` gates Import/Export/Delete/Rename only) — it comes from
 * the React reference, so it is gated on `RPTRK` (the form code legacy Save As runs under). This pane collects
 * the copy name; `goToConfirm` then opens the same stacked Yes/No `MessageComponent` popup the Import
 * dialog uses before anything is actually sent.
 *
 * Name rules are the Import dialog's, from the same `report-document-name` helper.
 *
 * CF-008 — `duplicated` fires only on a server-acknowledged copy; Cancel, the X and a backdrop dismiss emit
 * nothing and call no endpoint.
 */
@Component({
  selector: 'cm-duplicate-report-document',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators],
  templateUrl: './duplicate-report-document.component.html',
  styleUrl: './duplicate-report-document.component.scss',
})
export class DuplicateReportDocumentComponent implements OnDestroy {
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);
  private spinner = inject(NgxSpinnerService);
  private modalService = inject(BsModalService);
  private cv = inject(CMValidators);

  readonly testIds = DuplicateReportDocumentTestIds;
  readonly maxNameLength = REPORT_DOCUMENT_NAME_MAX_LENGTH;
  readonly spinnerName = DUPLICATE_SPINNER_NAME;

  /** Set through `initialState` by the caller. */
  source: ReportDocumentRow | null = null;

  /** Emits once on a successful (or partially successful) duplicate. Never on cancel/close. */
  readonly duplicated = new EventEmitter<DuplicateReportDocumentOutcome>();

  readonly busy = signal(false);
  /** Empty by default — the user types the copy's name; nothing is auto-suggested. */
  readonly newName = signal('');
  readonly nameError = signal('');
  /** `^ ~ \` are invalid in Cache (`CMValidators.noInvalidCacheCharacters`) — `normalizeReportDocumentName`
   *  already substitutes them to `_` as legacy's own `KeyPress`/`CheckReport` does, so this is checked
   *  against the RAW keystroke in `onNameChange` (before that substitution erases the evidence), purely to
   *  surface the same warning every other cache-bound text field in the app shows
   *  (`common-validator-pattern.md` §0 — codebase standard); it does not change the substitution/storage
   *  behavior. */
  readonly rawNameInvalidMessage = signal('');
  readonly checkingName = signal(false);
  readonly errorMessage = signal('');
  /** Set once Duplicate is clicked at least once — gates when a blank field shows "Required". */
  readonly submitted = signal(false);

  private readonly nameInput$ = new Subject<string>();

  constructor(public bsModalRef: BsModalRef) {
    this.nameInput$
      .pipe(
        debounceTime(NAME_CHECK_DEBOUNCE_MS),
        distinctUntilChanged(),
        switchMap((name) =>
          this.reportingService.reportDocumentNameIsUnique(name, this.source?.reportType === 'ReporTrack Document').pipe(
            map((isUnique) => ({ name, isUnique })),
            // A failed check must not block the user: the server checks again on duplicate and is the authority.
            catchError(() => of({ name, isUnique: true }))
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ name, isUnique }) => {
        // Ignore a result for a name the user has already edited past.
        if (name !== this.newName().trim()) {
          return;
        }
        this.checkingName.set(false);
        this.nameError.set(isUnique ? '' : `${name} already exists.  Enter a different name.`);
      });
  }

  ngOnDestroy(): void {
    this.duplicated.complete();
  }

  readonly entityLabel = (): string => (this.source?.reportType === 'ReporTrack Document' ? 'document' : 'report');

  readonly title = (): string =>
    this.source?.reportType === 'ReporTrack Document' ? 'Duplicate Document' : 'Duplicate Report';

  readonly confirmMessage = (): string =>
    `You are about to create a copy of ${this.source?.name ?? ''}.  Enter a name for the new ${this.entityLabel()}.\n\nAre you sure you wish to proceed?`;

  onNameChange(rawValue: string): void {
    // Blank-ness is tested on the RAW input: `normalizeReportDocumentName` turns whitespace into `_`, so a
    // whitespace-only value would stop looking blank ("___") and wrongly fire a uniqueness check against a
    // non-empty string of underscores.
    const raw = rawValue ?? '';
    this.nameError.set('');
    this.errorMessage.set('');
    this.rawNameInvalidMessage.set(this.invalidCharsMessage(raw) ?? '');
    if (!raw.trim()) {
      this.newName.set('');
      this.checkingName.set(false);
      return;
    }
    const value = normalizeReportDocumentName(raw);
    this.newName.set(value);
    this.checkingName.set(true);
    this.nameInput$.next(value.trim());
  }

  private invalidCharsMessage(text: string): string | null {
    const result = this.cv.noInvalidCacheCharacters()({ value: text } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : null;
  }

  /**
   * `sympl-text-field` has no native `maxlength` reflected onto its inner input (`maxchar` only drives its
   * own counter/validity, never truncates), so `[value]="newName()"` re-clamping through the Stencil prop
   * round-trip is the only signal-side enforcement — not visible fast enough while typing. Writing the
   * ALREADY-normalized (`maxNameLength`-capped) value straight back onto the real native input here,
   * synchronously in the same `input` event, clamps what is on screen immediately rather than waiting on
   * that round-trip. `onNameKeydown` below is the actual hard stop — this rewrite is a second line of
   * defense (e.g. paste), not the primary enforcement.
   */
  onNameInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement | null;
    this.onNameChange(inputEl?.value ?? '');
    if (inputEl) {
      inputEl.value = this.newName();
    }
  }

  /**
   * Hard stop at the cap, independent of `onNameInput`'s post-hoc clamp: that rewrite races
   * `sympl-text-field`'s own render of its inner `sympl-input`, which can repaint the field with the
   * raw, un-clamped, un-uppercased keystroke on the next tick — visibly letting typing run past
   * `maxNameLength` in lowercase. Blocking the keystroke here, before it ever reaches the DOM value,
   * removes the race instead of racing it. A selection (drag-select or select-all) is always let through
   * so replacing text at the cap still works.
   */
  onNameKeydown(event: KeyboardEvent): void {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const inputEl = event.target as HTMLInputElement | null;
    const hasSelection = !!inputEl && inputEl.selectionStart !== inputEl.selectionEnd;
    const currentLength = inputEl?.value?.length ?? this.newName().length;
    if (!hasSelection && currentLength >= REPORT_DOCUMENT_NAME_MAX_LENGTH) {
      event.preventDefault();
    }
  }

  /**
   * CF-001 — the inline error both renders next to the field and blocks the action. `Required` shows only
   * once `submitted` (Duplicate clicked at least once) — the field starts blank by design, and flashing
   * "Required" before the user has typed anything would be a false alarm, not a validation result.
   * `rawNameInvalidMessage` takes priority — it's live feedback on the keystroke just typed, not gated on
   * `submitted`.
   */
  get nameFieldError(): string {
    if (this.rawNameInvalidMessage()) {
      return this.rawNameInvalidMessage();
    }
    return this.newName().trim() ? this.nameError() : this.submitted() ? 'Required' : '';
  }

  /**
   * Duplicate is never disabled by name validity — clicking it blank surfaces `nameFieldError`'s
   * `Required` instead. It still no-ops while the live uniqueness check is in flight, while a taken name
   * is known, or while a duplicate is already submitting (`busy`), since none of those are safe to submit.
   *
   * A validated click opens a stacked Yes/No confirm popup before anything is sent — the same
   * `MessageComponent` pattern the Import dialog's `goToConfirm` uses (`import-report-document.component.ts`)
   * and this screen's own `showDeleteConfirm` — rather than duplicating on the click itself.
   */
  goToConfirm(): void {
    this.submitted.set(true);
    const trimmed = this.newName().trim();
    if (!trimmed || this.checkingName() || this.busy() || !!this.nameError() || !this.source?.name) {
      return;
    }
    this.newName.set(stripTrailingUnderscores(this.newName()));
    const targetName = this.newName();
    if (!targetName) {
      return;
    }
    // Stripping trailing underscores can collide with the source name (`X_` → `X`), which the server would
    // reject anyway — caught here so no request is sent for it.
    if (targetName.toUpperCase() === (this.source?.name ?? '').trim().toUpperCase()) {
      this.nameError.set(`${targetName} already exists.  Enter a different name.`);
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: `You are about to create a copy of "${this.source?.name ?? ''}" as "${targetName}". This action cannot be undone. Are you sure you wish to proceed?`,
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
      // CF-008 — only the affirmative value proceeds; a dismiss leaves `value` unset and nothing is sent.
      if (messageRef?.content?.value !== 'Yes') {
        return;
      }
      this.confirm();
    });
  }

  /**
   * Re-derives and re-guards its own `targetName` rather than taking one from `goToConfirm` — the same
   * belt-and-suspenders self-containment as the Import dialog's `confirm()`, so a direct call is safe on
   * its own and never sends on a blank, taken, checking, busy, or source-colliding name.
   */
  confirm(): void {
    const trimmed = this.newName().trim();
    if (!trimmed || this.checkingName() || this.busy() || !!this.nameError() || !this.source?.name) {
      return;
    }
    this.newName.set(stripTrailingUnderscores(this.newName()));
    const targetName = this.newName();
    if (!targetName) {
      return;
    }
    if (targetName.toUpperCase() === (this.source?.name ?? '').trim().toUpperCase()) {
      this.nameError.set(`${targetName} already exists.  Enter a different name.`);
      return;
    }
    this.busy.set(true);
    this.errorMessage.set('');
    this.spinner.show(DUPLICATE_SPINNER_NAME, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .duplicateReportDocument(this.source, targetName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.spinner.hide(DUPLICATE_SPINNER_NAME);
          this.applyResult(result);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.spinner.hide(DUPLICATE_SPINNER_NAME);
          // 400 bodies are plain strings (missing source/target name) — surfaced verbatim.
          this.errorMessage.set(
            DuplicateReportDocumentComponent.serverText(error, 'The duplicate could not be completed.')
          );
        },
      });
  }

  private applyResult(result: ReportDocumentDuplicateResult): void {
    switch (result?.Status) {
      case ReportDocumentImportStatus.Success:
        this.finish(result, []);
        return;

      case ReportDocumentImportStatus.UnresolvedElements:
        // A PARTIAL success: the copy is stored, so the dialog closes and the caller refreshes.
        this.finish(result, result?.UnresolvedElements ?? []);
        return;

      case ReportDocumentImportStatus.NameNotUnique:
        // Lost the race between the live check and the duplicate — dialog stays open on the field.
        this.nameError.set(result?.Message || `${this.newName()} already exists.  Enter a different name.`);
        return;

      default:
        this.errorMessage.set(result?.Message || 'The duplicate could not be completed.');
        return;
    }
  }

  private finish(result: ReportDocumentDuplicateResult, unresolvedElements: string[]): void {
    this.duplicated.emit({
      duplicatedAs: result?.DuplicatedAs || this.newName(),
      sourceName: result?.SourceName || (this.source?.name ?? ''),
      isDocument: result?.IsDocument ?? this.source?.reportType === 'ReporTrack Document',
      unresolvedElements,
      message: result?.Message ?? '',
    });
    this.bsModalRef.hide();
  }

  /** Cancel / X / backdrop — a full abort, with no server call and nothing emitted. */
  close(): void {
    this.bsModalRef.hide();
  }

  /** A 400 from this API carries a plain-string body; anything else falls back to the caller's wording. */
  private static serverText(error: unknown, fallback: string): string {
    const body = (error as HttpErrorResponse)?.error;
    return typeof body === 'string' && body.trim() ? body : fallback;
  }
}
