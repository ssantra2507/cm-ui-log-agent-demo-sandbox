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
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap, take } from 'rxjs/operators';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import {
  ReportDocumentImportInspectResult,
  ReportDocumentImportResult,
  ReportDocumentImportStatus,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  normalizeReportDocumentName,
  REPORT_DOCUMENT_NAME_MAX_LENGTH,
  stripTrailingUnderscores,
} from '../report-document-name';
import { ImportReportDocumentTestIds } from './import-report-document.testids';

/** What the caller receives once — and only once — the server has actually imported the definition. */
export interface ImportReportDocumentOutcome {
  /** Name the definition was stored under. */
  importedAs: string;
  isDocument: boolean;
  /**
   * Non-empty only for a partial import: the definition IS stored, but these elements could not be
   * resolved. The caller reports them and still refreshes the list.
   */
  unresolvedElements: string[];
  /** The server's own message — empty on a clean import. */
  message: string;
}

/** Which pane the dialog is showing. */
export type ImportReportDocumentStep = 'select' | 'version' | 'name';

/** Debounce on the live uniqueness re-check, matching `schedule-report.component.ts`'s 300ms. */
const NAME_CHECK_DEBOUNCE_MS = 300;

/**
 * Scoped so `spinner.show()` here only toggles the `<ngx-spinner>` declared inside THIS dialog's own
 * template (see the .html), not the unnamed one the parent list page declares — that one lives in the
 * list page's DOM subtree, which sits visually behind the bs-modal this dialog renders in.
 */
const IMPORT_SPINNER_NAME = 'importReportDocumentSpinner';

/**
 * Import Report/Document dialog for the Report & Document Definition landing list (17.13, `RTKI`).
 *
 * Legacy source: `SQLReporting/ReporTrackUtilities.vb` `ReportImport` (`:712-922`) plus its `GetNewName`
 * rename loop (`:945-959`). Legacy runs as a chain of `MessageBox` prompts over one local file; the web
 * equivalent is three panes over two endpoints — `…ImportInspect` (pre-flight, imports nothing) and
 * `…Import` — so the user answers the version and name questions BEFORE anything is written.
 *
 * A dedicated component rather than `MessageComponent`: that one renders a message plus response buttons
 * and has neither a file picker nor a text input. Structurally modelled on `rename-file-modal`
 * (`modalData`-free, one `EventEmitter` out, `bsModalRef.hide()` on every exit path).
 *
 * **CF-008** — the emitter fires *only* on a confirmed, server-acknowledged import. Cancel, the X and a
 * backdrop dismiss emit nothing at all, so there is no sentinel value a cancel could collide with, and
 * nothing on the caller's side can mistake an abort for a success. Cancel also makes no server call: an
 * aborted import is a full abort, as in legacy.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-import-report-document',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './import-report-document.component.html',
  styleUrl: './import-report-document.component.scss',
})
export class ImportReportDocumentComponent implements OnDestroy {
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);
  private modalService = inject(BsModalService);
  private spinner = inject(NgxSpinnerService);

  readonly testIds = ImportReportDocumentTestIds;
  readonly spinnerName = IMPORT_SPINNER_NAME;

  /** Emits once on a successful (or partially successful) import. Never emits on cancel/close. */
  readonly imported = new EventEmitter<ImportReportDocumentOutcome>();

  readonly step = signal<ImportReportDocumentStep>('select');
  readonly busy = signal(false);

  /** The picked file. Cleared whenever the server rejects it, so Import cannot re-fire on it. */
  readonly selectedFile = signal<File | null>(null);
  readonly selectedFileName = signal('');

  /** The dialog-level inline error (invalid file, failed import, 400 from the server). */
  readonly errorMessage = signal('');

  /** The version-gate pane. `versionBlocked` means there is no way forward, only Cancel. */
  readonly versionMessage = signal('');
  readonly versionBlocked = signal(false);

  /**
   * The user's answer to the older-version prompt, carried into the import call. Without it the server
   * returns `VersionMismatchOlderNeedsConfirm` again rather than importing
   * (`ReporTrackController.cs:1508-1514`).
   */
  private confirmOverride = false;

  readonly newName = signal('');
  readonly nameError = signal('');
  readonly checkingName = signal(false);
  /** Set once Import is clicked at least once — gates when a blank field shows "Required". */
  readonly submitted = signal(false);

  /** The file's parsed type — carried through to the outcome so the caller can word its toast. */
  private isDocument = false;

  /** Retained from the last successful Inspect call — `SuggestedName` seeds the name field. */
  private lastInspectResult: ReportDocumentImportInspectResult | null = null;

  private readonly nameInput$ = new Subject<string>();

  constructor(public bsModalRef: BsModalRef) {
    // Live re-check as the user edits, instead of re-running Inspect: Inspect re-uploads and re-sniffs
    // the whole file to answer a question one GET already answers.
    this.nameInput$
      .pipe(
        debounceTime(NAME_CHECK_DEBOUNCE_MS),
        distinctUntilChanged(),
        switchMap((name) =>
          this.reportingService.reportDocumentNameIsUnique(name, this.isDocument).pipe(
            map((isUnique) => ({ name, isUnique })),
            // A failed check must not block the user: the server checks again on import and is the
            // authority, so an unreachable check clears the inline error rather than inventing one.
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
    this.imported.complete();
  }

  // ---- Step 1: pick a file

  /**
   * Native picker → Inspect. No Alloy control wraps a file input, so it is a hidden `<input type="file">`
   * driven by the button, the same arrangement `crystal-file-maintenance` uses.
   *
   * `accept` is cosmetic only — the real type comes from the server's content sniff
   * (`ReporTrackController.SniffImportFile`), which reads the ReporTrack marker rather than the extension.
   */
  onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    // Reset the input so re-choosing the same file fires `change` again.
    if (input) {
      input.value = '';
    }
    if (!file) {
      return;
    }
    this.resetForNewFile(file);
    this.inspect(file);
  }

  private resetForNewFile(file: File): void {
    this.selectedFile.set(file);
    this.selectedFileName.set(file.name);
    this.errorMessage.set('');
    this.versionMessage.set('');
    this.versionBlocked.set(false);
    this.nameError.set('');
    this.newName.set('');
    this.lastInspectResult = null;
    this.confirmOverride = false;
    this.submitted.set(false);
    this.step.set('select');
  }

  private inspect(file: File): void {
    this.busy.set(true);
    this.reportingService
      .inspectReportDocumentImport(file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.applyInspect(result);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.failFileSelection(ImportReportDocumentComponent.serverText(error, 'Unable to read the file.'));
        },
      });
  }

  private applyInspect(result: ReportDocumentImportInspectResult): void {
    this.lastInspectResult = result;
    this.isDocument = !!result?.IsDocument;
    switch (result?.Status) {
      case ReportDocumentImportStatus.InvalidFile:
        // Legacy's "Import Canceled." message. The file is dropped so only a NEW pick can proceed.
        this.failFileSelection(result?.Message || 'This file does not appear to contain a valid ReporTrack report definition.');
        return;

      case ReportDocumentImportStatus.VersionMismatchNewerBlocked:
        this.versionBlocked.set(true);
        this.versionMessage.set(result?.Message ?? '');
        this.step.set('version');
        return;

      case ReportDocumentImportStatus.VersionMismatchOlderNeedsConfirm:
        this.versionBlocked.set(false);
        this.versionMessage.set(result?.Message ?? '');
        this.step.set('version');
        return;

      default:
        this.enterNameStep();
        return;
    }
  }

  private enterNameStep(): void {
    const suggested = normalizeReportDocumentName(this.lastInspectResult?.SuggestedName ?? '');
    this.newName.set(suggested);
    this.nameError.set('');
    this.submitted.set(false);
    this.step.set('name');
    if (suggested) {
      this.checkingName.set(true);
      this.nameInput$.next(suggested.trim());
    }
  }

  private failFileSelection(message: string): void {
    this.selectedFile.set(null);
    this.errorMessage.set(message);
    this.step.set('select');
  }

  // ---- Step 2: version gate

  /** Legacy's older-version Yes/No prompt (`:855`, `:865`) — Yes carries `confirmOverride` forward. */
  onVersionContinue(): void {
    if (this.versionBlocked() || this.busy()) {
      return;
    }
    this.confirmOverride = true;
    this.versionMessage.set('');
    this.enterNameStep();
  }

  // ---- Step 3: name and import

  onNameChange(rawValue: string): void {
    // Blank-ness is checked on the RAW input, before normalizing: `normalizeName` turns whitespace into
    // `_`, so a whitespace-only value must not reach it — it would stop looking blank ("___") and wrongly
    // fire a uniqueness check against a non-empty string of underscores.
    const raw = rawValue ?? '';
    this.nameError.set('');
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

  /**
   * `sympl-text-field` has no native `maxlength` reflected onto its inner input (`maxchar` only drives its
   * own counter/validity, never truncates), so `[value]="newName()"` re-clamping through the Stencil prop
   * round-trip is the only signal-side enforcement — not visible fast enough while typing. Writing the
   * ALREADY-normalized (`REPORT_DOCUMENT_NAME_MAX_LENGTH`-capped) value straight back onto the real native
   * input here, synchronously in the same `input` event, clamps what is on screen immediately rather than
   * waiting on that round-trip. `onNameKeydown` below is the actual hard stop — this rewrite is a second
   * line of defense (e.g. paste), not the primary enforcement.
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
   * `REPORT_DOCUMENT_NAME_MAX_LENGTH` in lowercase. Blocking the keystroke here, before it ever reaches
   * the DOM value, removes the race instead of racing it. A selection (drag-select or select-all) is
   * always let through so replacing text at the cap still works.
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
   * CF-001 — `Required` shows only once `submitted` (Import clicked at least once) — the field starts
   * blank by design, and flashing "Required" before the user has typed anything would be a false alarm,
   * not a validation result.
   */
  get nameFieldError(): string {
    return this.newName().trim() ? this.nameError() : this.submitted() ? 'Required' : '';
  }

  /**
   * Name pane's Import button — legacy's "cannot be undone" Yes/No prompt (`:1517-1524`) before the
   * import actually runs, as its own stacked popup rather than a fourth pane — the same `MessageComponent`
   * nested-modal pattern `attachfile.component.ts:582-598` and this screen's own `showDeleteConfirm`
   * (`report-document-definition.component.ts:453-478`) already use.
   *
   * Import is never disabled by name validity — clicking it blank surfaces `nameFieldError`'s `Required`
   * instead. It still no-ops while the live uniqueness check is in flight, while a taken name is known, or
   * while `busy`, since none of those are safe to submit.
   */
  goToConfirm(): void {
    this.submitted.set(true);
    const trimmed = this.newName().trim();
    if (!trimmed || this.checkingName() || this.busy() || !!this.nameError() || !this.selectedFile()) {
      return;
    }
    this.newName.set(stripTrailingUnderscores(this.newName()));
    if (!this.newName()) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: `You are about to import "${this.selectedFileName()}" as "${this.newName().trim()}". This action cannot be undone. Are you sure you wish to proceed?`,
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
        this.bsModalRef.hide(); // "No" = full cancel — close import dialog (legacy ReportImport:878 Exit Sub)
        return;
      }
      this.confirm();
    });
  }

  confirm(): void {
    const file = this.selectedFile();
    if (!file || !this.newName().trim() || this.checkingName() || this.busy() || !!this.nameError()) {
      return;
    }
    this.busy.set(true);
    this.errorMessage.set('');
    this.spinner.show(IMPORT_SPINNER_NAME, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .importReportDocument(file, this.newName().trim(), this.confirmOverride)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.spinner.hide(IMPORT_SPINNER_NAME);
          this.applyImport(result);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.spinner.hide(IMPORT_SPINNER_NAME);
          // 400 bodies are plain strings (no file / over 25 MB / empty name) — surfaced verbatim.
          this.errorMessage.set(
            ImportReportDocumentComponent.serverText(error, 'The import could not be completed.')
          );
        },
      });
  }

  private applyImport(result: ReportDocumentImportResult): void {
    switch (result?.Status) {
      case ReportDocumentImportStatus.Success:
        this.finish(result, []);
        return;

      case ReportDocumentImportStatus.UnresolvedElements:
        // A PARTIAL SUCCESS, not a failure: the definition is stored (`:1577-1588`), so the dialog closes
        // and the caller refreshes — it just reports what could not be resolved.
        this.finish(result, result?.UnresolvedElements ?? []);
        return;

      case ReportDocumentImportStatus.NameNotUnique:
        // Lost the race between Inspect and Import — back to the name pane, dialog stays open.
        this.step.set('name');
        this.nameError.set(result?.Message || `${this.newName().trim()} already exists.  Enter a different name.`);
        return;

      case ReportDocumentImportStatus.VersionMismatchOlderNeedsConfirm:
        // Defensive: should not recur once `confirmOverride` was sent, but re-asking is the only safe
        // response — silently retrying would import against the user's unanswered question.
        this.versionBlocked.set(false);
        this.versionMessage.set(result?.Message ?? '');
        this.step.set('version');
        return;

      case ReportDocumentImportStatus.VersionMismatchNewerBlocked:
        this.versionBlocked.set(true);
        this.versionMessage.set(result?.Message ?? '');
        this.step.set('version');
        return;

      default:
        // Failed, InvalidFile, or an unmapped status — inline error, dialog stays open for a retry.
        this.errorMessage.set(result?.Message || 'The import could not be completed.');
        return;
    }
  }

  private finish(result: ReportDocumentImportResult, unresolvedElements: string[]): void {
    this.imported.emit({
      importedAs: result?.ImportedAs || this.newName().trim(),
      isDocument: result?.IsDocument ?? this.isDocument,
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
