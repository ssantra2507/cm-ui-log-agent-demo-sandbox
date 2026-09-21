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
import { NgxSpinnerService } from 'ngx-spinner';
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
  imports: [CommonModule],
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

  /** The file's parsed type — carried through to the outcome so the caller can word its toast. */
  private isDocument = false;

  /**
   * The pre-flight result, kept so the version pane can advance to the name pane without a second
   * Inspect: one Inspect already returns the parsed name AND its uniqueness alongside the version verdict
   * (`ReporTrackController.cs:1451-1459`), and re-inspecting would re-upload and re-sniff the whole file
   * to learn nothing new.
   */
  private lastInspect: ReportDocumentImportInspectResult | null = null;

  private readonly nameInput$ = new Subject<string>();

  constructor(public bsModalRef: BsModalRef) {
    // Live re-check as the user edits, instead of re-running Inspect: Inspect re-uploads and re-sniffs
    // the whole file to answer a question one GET already answers.
    this.nameInput$
      .pipe(
        debounceTime(NAME_CHECK_DEBOUNCE_MS),
        distinctUntilChanged(),
        switchMap((name) =>
          this.reportingService.reportDocumentNameIsUnique(name).pipe(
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
    this.confirmOverride = false;
    this.lastInspect = null;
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
    this.isDocument = !!result?.IsDocument;
    this.lastInspect = result ?? null;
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
        // Success, and defensively NameNotUnique — which Inspect does not currently return, reporting a
        // taken name as Success + `SuggestedNameIsUnique: false` instead.
        this.enterNameStep(result);
        return;
    }
  }

  /**
   * Seed the rename field. `SuggestedName` is `NameInFile` with a trailing `_VIEW` stripped
   * (`GetNewName`, `:945-949`); `NameInFile` is the fallback when the strip left nothing.
   */
  private enterNameStep(result: ReportDocumentImportInspectResult): void {
    const seeded = ImportReportDocumentComponent.normalizeName(
      (result?.SuggestedName || result?.NameInFile || '').trim()
    );
    this.newName.set(seeded);
    const taken =
      result?.Status === ReportDocumentImportStatus.NameNotUnique ||
      (!!seeded && result?.SuggestedNameIsUnique === false);
    this.nameError.set(taken ? `${seeded} already exists.  Enter a different name.` : '');
    this.step.set('name');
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
    // No second Inspect — `lastInspect` already holds the parsed name and its uniqueness.
    if (this.lastInspect && !this.newName()) {
      this.enterNameStep(this.lastInspect);
      return;
    }
    this.step.set('name');
  }

  // ---- Step 3: name and import

  /** Max length of the imported name, per legacy `ReportName.vb:111` (`txtReportName.MaxLength = 25`). */
  private static readonly MaxNameLength = 25;

  /**
   * Punctuation/symbols `ReportName.vb`'s `CheckReport()` substitutes to `_` (`:322`). Whitespace gets the
   * same treatment there and in the `KeyPress` handler (`:812-818`).
   */
  private static readonly SubstitutedChars = new Set('~`@#$%^&*()-{};\':"/<>,.=|\\!?[]'.split(''));

  /**
   * Legacy forces uppercase and restricts to letters/digits/underscore in real time via `txtReportName`'s
   * `KeyPress` handler (`ReportName.vb:791-834`), then re-applies the same substitution on Save via
   * `CheckReport()` (`:315-401`) — identical for Report and Document modes. Ported as one transform run on
   * every input event: uppercase, punctuation/whitespace to `_`, anything else dropped, capped at 25 chars.
   */
  private static normalizeName(value: string): string {
    let result = '';
    for (const char of value) {
      if (/[a-zA-Z0-9]/.test(char)) {
        result += char.toUpperCase();
      } else if (char === '_' || /\s/.test(char) || ImportReportDocumentComponent.SubstitutedChars.has(char)) {
        result += '_';
      }
      // Anything else (e.g. control characters) is dropped, matching `KeyPress`'s `e.Handled = True`.
    }
    return result.slice(0, ImportReportDocumentComponent.MaxNameLength);
  }

  onNameChange(event: Event): void {
    // Blank-ness is checked on the RAW input, before normalizing: `normalizeName` turns whitespace into
    // `_`, so a whitespace-only value must not reach it — it would stop looking blank ("___") and both
    // wrongly fire a uniqueness check and leave `canConfirm` gated on a non-empty string of underscores.
    const raw = (event.target as HTMLInputElement)?.value ?? '';
    this.nameError.set('');
    if (!raw.trim()) {
      this.newName.set('');
      this.checkingName.set(false);
      return;
    }
    const value = ImportReportDocumentComponent.normalizeName(raw);
    this.newName.set(value);
    this.checkingName.set(true);
    this.nameInput$.next(value.trim());
  }

  /**
   * Import stays gated on a non-blank, known-unique name that is not mid-check — CF-001: the inline error
   * is rendered next to the field AND blocks the action, rather than being wired and never surfaced.
   */
  get canConfirm(): boolean {
    return (
      !!this.selectedFile() &&
      this.newName().trim().length > 0 &&
      !this.nameError() &&
      !this.checkingName() &&
      !this.busy()
    );
  }

  /**
   * Name pane's Import button — legacy's "cannot be undone" Yes/No prompt (`:1517-1524`) before the
   * import actually runs, as its own stacked popup rather than a fourth pane — the same `MessageComponent`
   * nested-modal pattern `attachfile.component.ts:582-598` and this screen's own `showDeleteConfirm`
   * (`report-document-definition.component.ts:453-478`) already use.
   */
  goToConfirm(): void {
    if (!this.canConfirm) {
      return;
    }
    // Trailing underscores are stripped only at save time in legacy (`CheckReport`, `ReportName.vb:334-336`),
    // not while typing.
    this.newName.set(this.newName().trim().replace(/_+$/, ''));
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
        return;
      }
      this.confirm();
    });
  }

  confirm(): void {
    const file = this.selectedFile();
    if (!file || !this.canConfirm) {
      return;
    }
    this.busy.set(true);
    this.errorMessage.set('');
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .importReportDocument(file, this.newName().trim(), this.confirmOverride)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.spinner.hide();
          this.applyImport(result);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.spinner.hide();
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
