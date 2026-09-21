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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, map, switchMap } from 'rxjs/operators';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import {
  ReportDocumentDuplicateResult,
  ReportDocumentImportStatus,
  ReportDocumentRow,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import {
  normalizeReportDocumentName,
  REPORT_DOCUMENT_NAME_MAX_LENGTH,
  stripTrailingUnderscores,
} from '../report-document-name';
import { DuplicateReportDocumentTestIds } from './duplicate-report-document.testids';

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

/** Seed suffix — `{NAME}_COPY`, uppercase because every name is (`normalizeReportDocumentName`). */
const COPY_SUFFIX = '_COPY';

/**
 * Duplicate Report/Document dialog for the Report & Document Definition landing list (17.13).
 *
 * No legacy counterpart (`ReporTrack.vb:8893-8896` gates Import/Export/Delete/Rename only) — it comes from
 * the React reference, so it is gated on `RPD`, the code that owns definition creation. Confirmation and
 * copy name are ONE pane: the name is mandatory, so a separate Yes/No popup would ask before the user has
 * given the only input the action needs.
 *
 * Name rules are the Import dialog's, from the same `report-document-name` helper.
 *
 * CF-008 — `duplicated` fires only on a server-acknowledged copy; Cancel, the X and a backdrop dismiss emit
 * nothing and call no endpoint.
 */
@Component({
  selector: 'cm-duplicate-report-document',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './duplicate-report-document.component.html',
  styleUrl: './duplicate-report-document.component.scss',
})
export class DuplicateReportDocumentComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private destroyRef = inject(DestroyRef);
  private spinner = inject(NgxSpinnerService);

  readonly testIds = DuplicateReportDocumentTestIds;
  readonly maxNameLength = REPORT_DOCUMENT_NAME_MAX_LENGTH;

  /** Set through `initialState` by the caller. */
  source: ReportDocumentRow | null = null;

  /** Emits once on a successful (or partially successful) duplicate. Never on cancel/close. */
  readonly duplicated = new EventEmitter<DuplicateReportDocumentOutcome>();

  readonly busy = signal(false);
  readonly newName = signal('');
  readonly nameError = signal('');
  readonly checkingName = signal(false);
  readonly errorMessage = signal('');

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

  ngOnInit(): void {
    const seeded = this.seedName(this.source?.name ?? '');
    this.newName.set(seeded);
    // The seed is a name like any other: it can already be taken, so it is checked rather than trusted.
    if (seeded) {
      this.checkingName.set(true);
      this.nameInput$.next(seeded);
    }
  }

  ngOnDestroy(): void {
    this.duplicated.complete();
  }

  readonly entityLabel = (): string => (this.source?.reportType === 'ReporTrack Document' ? 'document' : 'report');

  readonly title = (): string =>
    this.source?.reportType === 'ReporTrack Document' ? 'Duplicate Document' : 'Duplicate Report';

  readonly confirmMessage = (): string =>
    `You are about to create a copy of ${this.source?.name ?? ''}.  Enter a name for the new ${this.entityLabel()}.\n\nAre you sure you wish to proceed?`;

  /**
   * `{NAME}_COPY`, with the BASE truncated so the suffix always survives the 25-char cap — a clipped
   * `_CO` would read as part of the name rather than as a copy marker.
   */
  private seedName(sourceName: string): string {
    const normalized = normalizeReportDocumentName(sourceName);
    if (!normalized) {
      return '';
    }
    const base = normalized.slice(0, REPORT_DOCUMENT_NAME_MAX_LENGTH - COPY_SUFFIX.length);
    return normalizeReportDocumentName(base + COPY_SUFFIX);
  }

  onNameChange(rawValue: string): void {
    // Blank-ness is tested on the RAW input: `normalizeReportDocumentName` turns whitespace into `_`, so a
    // whitespace-only value would stop looking blank ("___") and wrongly satisfy `canConfirm`.
    const raw = rawValue ?? '';
    this.nameError.set('');
    this.errorMessage.set('');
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
   * ALREADY-normalized (25-char-capped) value straight back onto the real native input here, synchronously
   * in the same `input` event, clamps what is on screen immediately rather than waiting on that round-trip.
   */
  onNameInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement | null;
    this.onNameChange(inputEl?.value ?? '');
    if (inputEl) {
      inputEl.value = this.newName();
    }
  }

  /**
   * CF-001 — a blank name was already blocking `canConfirm` with no error affordance saying why. `nameError`
   * itself stays reserved for the async taken-name check, so a blank field does not need to wait on that
   * check (or its debounce) before showing anything.
   */
  get nameFieldError(): string {
    return this.newName().trim() ? this.nameError() : 'Required';
  }

  /** CF-001 — the inline error both renders next to the field and blocks the action. */
  get canConfirm(): boolean {
    return (
      !!this.source?.name &&
      this.newName().trim().length > 0 &&
      !this.nameError() &&
      !this.checkingName() &&
      !this.busy()
    );
  }

  confirm(): void {
    if (!this.canConfirm) {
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

    this.busy.set(true);
    this.errorMessage.set('');
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .duplicateReportDocument(this.source, targetName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          this.spinner.hide();
          this.applyResult(result);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.spinner.hide();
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
