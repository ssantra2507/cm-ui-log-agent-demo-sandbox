import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EMPTY, forkJoin, from, Observable, of } from 'rxjs';
import { catchError, concatMap, map, shareReplay, switchMap, toArray } from 'rxjs/operators';
import { revalidateRow } from 'src/cm-core/classes/grid-messages';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SmarTrackProcessing } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import {
  LOOKUP_SPECS,
  LookupKey,
  RuleIndicatorProcessingService,
} from 'src/cm-services/system-management/rule-indicator-processing.service';
import { DictRef } from '../models/rule-indicator-processing-tab';
import { duplicateTermMessage, runTonightCaveat, systemIndicatorWarning, TermGridSpec } from '../models/rule-indicator-processing.constants';
import { SelectionFailure } from '../models/rule-indicator-processing.validation';
import { showRipMessage } from '../shared/rip-dialogs';
import { buildTermRow, newRowFromPrevious, rowsFromArray, TermRowArray, TermRowGroup } from '../shared/term-grid/term-row-form';
import { openTermLookup, processingErrorText } from '../shared/term-lookup';

/** Title of the legacy-message dialogs (add-time checks). */
export const RIP_CHECK_TITLE = 'Rule & Indicator Processing';

/** Which add-time checks a grid runs (legacy `BeforeColUpdate` handlers). */
export interface AddTermChecks {
  /** `ReferenceDatePresent` (L4450-4474): a non-blank message rejects the term. */
  referenceDate: boolean;
  /** `CheckSystemIndicator` (L4476-4496): a warning only; the term is kept. */
  systemIndicator: boolean;
  /** BR-10 (D-56): warn when the term is already queued for Run Tonight; the term is kept. */
  runTonightCaveat: { profile: boolean } | null;
}

export interface AddTermsContext {
  modalService: BsModalService;
  service: RuleIndicatorProcessingService;
  cv: CMValidators;
  array: TermRowArray;
  spec: TermGridSpec;
  lookupKey: LookupKey;
  checks: AddTermChecks;
  destroyRef: DestroyRef;
  /** The already-loaded queue (Modify); when absent the BR-10 check fetches it on demand. */
  queue?: SmarTrackProcessing | null;
  /** User feedback: Modify Job Queue's Indicator-based Rules opens the lookup (so `+ Add` still works the
   * same everywhere) but shows no results — indicator-based rules always run NOW, never queued, so
   * `queueToDraft()` never has anything to show for this option in the first place; the lookup here
   * shouldn't offer rules the Modify action can't meaningfully hold onto either. */
  emptyLookup?: boolean;
}

interface ScreenResult {
  accepted: DictRef[];
  messages: string[];
}

/**
 * Screens a multi-select lookup result term by term (T0.8): duplicates of rows already in the grid are
 * rejected (D-33), the reference-date check rejects a term with a server message, and the system-indicator
 * and BR-10 checks warn but keep. Checks run in order, one term at a time, so their messages come back in
 * the user's selection order.
 */
export const screenTerms = (ctx: AddTermsContext, terms: DictRef[]): Observable<ScreenResult> => {
  const existing = new Set(rowsFromArray(ctx.array).map((row) => row.term.OID));
  const duplicates: string[] = [];
  const candidates: DictRef[] = [];
  for (const term of terms) {
    if (existing.has(term.OID)) {
      duplicates.push(term.Name);
    } else {
      existing.add(term.OID);
      candidates.push(term);
    }
  }
  const messages = duplicates.length ? [duplicateTermMessage(duplicates)] : [];

  const queue$: Observable<SmarTrackProcessing | null> = ctx.checks.runTonightCaveat
    ? ctx.queue !== undefined
      ? of(ctx.queue)
      : ctx.service.loadQueue().pipe(
          catchError(() => of(null)),
          shareReplay(1)
        )
    : of(null);

  const checkOne = (term: DictRef): Observable<{ term: DictRef; accepted: boolean; messages: string[] }> => {
    const reference$: Observable<string> = ctx.checks.referenceDate
      ? ctx.service.checkReferenceDate(term.OID).pipe(
          map((message) => (message ?? '').trim()),
          catchError((err: unknown) => of(processingErrorText(err, `The reference date of ${term.Name} could not be checked.`)))
        )
      : of('');
    const system$: Observable<string> = ctx.checks.systemIndicator
      ? ctx.service.checkSystemIndicator(term.OID).pipe(
          map((isSystem) => (isSystem ? systemIndicatorWarning(term.Name) : '')),
          catchError(() => of(''))
        )
      : of('');
    const caveat$: Observable<string> = ctx.checks.runTonightCaveat
      ? queue$.pipe(
          map((queue) =>
            ctx.service.isQueuedForTonight(term.OID, queue, ctx.checks.runTonightCaveat?.profile) ? runTonightCaveat(term.Name) : ''
          )
        )
      : of('');

    return reference$.pipe(
      switchMap((rejection) =>
        rejection
          ? of({ term, accepted: false, messages: [rejection] })
          : forkJoin([system$, caveat$]).pipe(
              map(([system, caveat]) => ({ term, accepted: true, messages: [system, caveat].filter((m) => !!m) }))
            )
      )
    );
  };

  if (!candidates.length) {
    return of({ accepted: [], messages });
  }
  return from(candidates).pipe(
    concatMap((term) => checkOne(term)),
    toArray(),
    map((results) => ({
      accepted: results.filter((r) => r.accepted).map((r) => r.term),
      messages: [...messages, ...results.flatMap((r) => r.messages)],
    }))
  );
};

/** Marks a row's cells dirty (`markAsTouched()` alone — what `revalidateRow` already does — isn't
 * enough: the inline `Required` message only renders once a cell is both touched *and* dirty, so a row
 * just added via `+ Add` and never typed into stays quiet). `term` is included so a blank term — the
 * term cell is its own editable `cm-dictionarylocal`, so a row added with a term can be cleared back to
 * empty afterward — surfaces its own inline `Required` the same way on a forced sweep. */
const markRowDirty = (row: TermRowGroup): void => {
  row.controls.term.markAsDirty();
  row.controls.start.markAsDirty();
  row.controls.end.markAsDirty();
  row.controls.monthsBack.markAsDirty();
};

/**
 * `+ Add` for one grid: the dictionary lookup now always opens, even while an existing row in the grid is
 * still invalid (user feedback — a blocked Add used to silently swallow the click with only an inline
 * `Required` message on the offending row as the signal, and no way to tell the popup hadn't opened). Any
 * invalid row is still revealed inline the same way (`markRowDirty()` + `revalidateRow()`, the same helper
 * `touchAllRows()` below uses, since `revalidateRow()` alone only marks the row touched and the term-grid's
 * inline message needs touched *and* dirty — see `cellError()`), but that no longer stops the lookup from
 * opening — then the per-term checks, and the accepted rows appended with the legacy row copy. Any
 * rejection / warning text is shown once, after the rows are added.
 */
export const addLookedUpTerms = (ctx: AddTermsContext): void => {
  if (!ctx.array) {
    return;
  }
  if (ctx.array.invalid) {
    ctx.array.controls.forEach((row) => {
      markRowDirty(row);
      revalidateRow(row);
    });
  }
  const lookup = LOOKUP_SPECS[ctx.lookupKey];
  openTermLookup(ctx.modalService, lookup, ctx.spec.lookupTitle, ctx.spec.termLabel, ctx.emptyLookup)
    .pipe(
      switchMap((terms) => (terms.length ? screenTerms(ctx, terms) : EMPTY)),
      takeUntilDestroyed(ctx.destroyRef)
    )
    .subscribe(({ accepted, messages }) => {
      for (const term of accepted) {
        const previous = rowsFromArray(ctx.array).at(-1);
        ctx.array.push(buildTermRow(ctx.cv, ctx.spec.kind, newRowFromPrevious(term, ctx.spec.kind, previous)));
      }
      if (messages.length) {
        showRipMessage(ctx.modalService, RIP_CHECK_TITLE, messages.join('\n\n'), MessageIcon.warning).subscribe();
      }
    });
};

export interface SurfaceFailureContext {
  toastService: ToastNotificationService;
  host: HTMLElement;
  array: TermRowArray | undefined;
  result: SelectionFailure;
  gridTestId: string;
}

/**
 * Surfaces a failed action gate (T12, CF-001): the failing cell is touched and dirtied so its inline error
 * renders (the term-grid's `Required` message needs both), and that cell is focused. Nothing is sent and
 * nothing is cleared.
 *
 * A blank mandatory cell (`reason: 'mandatory'`) no longer opens a blocking dialog (user feedback) — the
 * inline "Required" error the `markAsTouched()`/`markAsDirty()`/`revalidateRow()` above already produces, on
 * every grid in every tab that runs this gate (Process, Modify Job Queue), is the only signal now, and the
 * cell is focused immediately. A format / order error (`reason: 'invalid'` — an unparsable date, a bad
 * Months Back, a start after end) used to additionally block on the shared Unresolved-errors modal; user
 * feedback removed that blocking popup too, in favor of a toast — worded "Cannot Save Form" / "One or more
 * problems found", the same text `ModuleComponent.processInvalidSave()` already toasts on every other
 * already-migrated form, rather than this grid family's own CF-021 wording — so the cell is focused right
 * away instead of waiting on a dialog close.
 */
export const surfaceSelectionFailure = (ctx: SurfaceFailureContext): void => {
  const { result } = ctx;
  const row = ctx.array?.at(result.rowIndex);
  if (row) {
    row.controls[result.control].markAsTouched();
    row.controls[result.control].markAsDirty();
    revalidateRow(row);
  }
  const cellId = `${ctx.gridTestId}-${result.control === 'monthsBack' ? 'months' : result.control}-${result.rowIndex}`;
  const focusCell = (): void => ctx.host?.querySelector<HTMLInputElement>(`[data-testid="${cellId}"] input`)?.focus();
  if (result.reason !== 'mandatory') {
    ctx.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
  }
  focusCell();
};

/**
 * Touches, dirties and revalidates every row of every given grid array, so every blank mandatory (or
 * otherwise invalid) cell shows its own inline error at once — not just the first row `validateSelection`
 * happens to find (user feedback: only the first row's "Required" was rendering). `validateSelection` itself
 * still only needs to find the FIRST failure, to decide whether the gate blocks and which cell
 * `surfaceSelectionFailure` above should focus; this is the separate, independent sweep that reveals every
 * other row's own missing/invalid fields in the same pass, across every grid of the option/row being left
 * (Process, Modify Job Queue — the two tabs with a selection gate at all; Delete Entries has no mandatory
 * sub-fields to miss, and Start Daily/Weekly's `monthsBack` is a single control, not a grid of rows). This
 * is also what surfaces the message when the user switches between Worklist Rules options (D-63) — the
 * forced, whole-section sweep is deliberately not gated on the user having actually edited the cell.
 */
export const touchAllRows = (arrays: ReadonlyArray<TermRowArray | undefined>): void => {
  for (const array of arrays) {
    array?.controls.forEach((row) => {
      markRowDirty(row);
      revalidateRow(row);
    });
  }
};
