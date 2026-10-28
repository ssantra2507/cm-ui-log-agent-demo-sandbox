import { Injectable, inject, signal } from '@angular/core';
import { DictFilter, DictLookupResults, Dictionary, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { Observable, of, throwError } from 'rxjs';
import { catchError, map, shareReplay, take } from 'rxjs/operators';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import {
  DictRef,
  DraftRow,
  INDICATOR_QUEUE_OPTIONS,
  JobQueueState,
  ProcessOption,
  ProcessState,
  QueueDraft,
  QueueOption,
  RipGroup,
  RunMode,
  StartState,
  WorklistOption,
} from 'src/cm-system-management/rule-indicator-processing/models/rule-indicator-processing-tab';
import {
  DEFAULT_MONTHS_TO_REFRESH_WEEKLY,
  DELETE_OPTION_CODES,
  SITE_PARAM_MONTHS_TO_REFRESH_WEEKLY,
} from 'src/cm-system-management/rule-indicator-processing/models/rule-indicator-processing.constants';
import {
  RuleIndicatorProcessingApiService,
  SmarTrackProcessRequest,
  SmarTrackProcessing,
  SmarTrackStartJobRequest,
} from './rule-indicator-processing-api.service';
import { SmarTrackRulesDetail } from './worklist-rule-definition-api.service';

/** Which lookup a grid's `+ Add` opens. */
export interface LookupSpec {
  dictionary: Dictionary;
  filter?: DictFilter;
  /** Forwarded to `DictLookupExecute` as `FunctionCode` (legacy `IndicatorProc.vb` always sends the
   * screen's own function on every dictionary lookup, not just on submit). */
  functionCode?: MidasFunctions;
}

/** Lookup keys: `<tab>.<option>.<grid index>`. */
export type LookupKey =
  | `process.${ProcessOption}.${0 | 1}`
  | `queue.${QueueOption}.${0 | 1}`
  | `delete.${WorklistOption}.0`;

/**
 * Dictionary + filter per grid (CF-015), copied from the legacy record — the `.resx` `ColumnProperties`
 * and the runtime overrides in `IndicatorProc.vb` — never inferred from the label:
 * - Process Worklists / Focus / Patient Tracking / Indicator-based: runtime `Dictionary.WorklistRules` /
 *   `FocusRules` / `PatientTrackingRules` / `MonitorIndicatorRules` (L3978-4090). These four are
 *   session-scoped and need `lookupSet()` first.
 * - Modify Worklists / Indicator-based: the same runtime overrides on `grdModWorklistRules` (L4178-4212).
 * - Modify Focus / Patient Tracking: the `.resx` `SmarTrackRules_136` + `SmarTrackProcessingFocus` /
 *   `SmarTrackProcessingPatientTrack` (`grdModFocusRules` / `grdModPatientTrackingRules`, IPR L581-875).
 *   Kept distinct from Process rather than unified — legacy binds them differently and the processor
 *   queue only holds rules that filter admits.
 * - Indicators (rerun + schedule): `SmarTrackRules_136` + `SmarTrackProcessingIndicator`.
 * - Profiles: `IndicatorProfiles_137`, no filter.
 * - Delete: `SmarTrackRules_136` + `SmarTrackProcessingWorklist` / `...Focus` / `...PatientTrack`;
 *   Indicator-based uses `MonitorIndicatorRules` (decision T0.12b), still `DeleteOption = DW`.
 */
export const LOOKUP_SPECS: Readonly<Record<LookupKey, LookupSpec>> = {
  'process.Worklists.0': { dictionary: 'WorklistRules' },
  'process.Worklists.1': { dictionary: 'WorklistRules' },
  'process.Focus.0': { dictionary: 'FocusRules' },
  'process.Focus.1': { dictionary: 'FocusRules' },
  'process.PatientTracking.0': { dictionary: 'PatientTrackingRules' },
  'process.PatientTracking.1': { dictionary: 'PatientTrackingRules' },
  'process.IndicatorBased.0': { dictionary: 'MonitorIndicatorRules' },
  'process.IndicatorBased.1': { dictionary: 'MonitorIndicatorRules' },
  'process.IndicatorSummaries.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingIndicator' },
  'process.IndicatorSummaries.1': { dictionary: 'IndicatorProfiles_137' },
  'queue.Worklists.0': { dictionary: 'WorklistRules' },
  'queue.Worklists.1': { dictionary: 'WorklistRules' },
  'queue.Focus.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingFocus' },
  'queue.Focus.1': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingFocus' },
  'queue.PatientTracking.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingPatientTrack' },
  'queue.PatientTracking.1': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingPatientTrack' },
  'queue.IndicatorBased.0': { dictionary: 'MonitorIndicatorRules' },
  'queue.IndicatorBased.1': { dictionary: 'MonitorIndicatorRules' },
  'queue.RunTonight.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingIndicator' },
  'queue.RunTonight.1': { dictionary: 'IndicatorProfiles_137' },
  'queue.ScheduleDaily.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingIndicator' },
  'queue.ScheduleDaily.1': { dictionary: 'IndicatorProfiles_137' },
  'queue.ScheduleWeekly.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingIndicator' },
  'queue.ScheduleWeekly.1': { dictionary: 'IndicatorProfiles_137' },
  // Delete Entries is a STPW-only tab (legacy removes it entirely for STP, L3597-3598), so every option's
  // lookup — including Indicator-based's MonitorIndicatorRules, still filed under DeleteOption = DW — sends
  // FunctionCode: STPW.
  'delete.Worklists.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingWorklist', functionCode: MidasFunctions.STPW },
  'delete.Focus.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingFocus', functionCode: MidasFunctions.STPW },
  'delete.PatientTracking.0': { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingPatientTrack', functionCode: MidasFunctions.STPW },
  'delete.IndicatorBased.0': { dictionary: 'MonitorIndicatorRules', functionCode: MidasFunctions.STPW },
};

/**
 * `cm-dictionary`'s `[dictionary]` Input takes a `DictionaryEnum` **key** (e.g. `'WorklistRules'`), not the
 * raw `Dictionary` value `LOOKUP_SPECS` carries — for most entries these happen to read the same, but not
 * for `SmarTrackRules_136`/`IndicatorProfiles_137` (key `SmarTrackRules`/`IndicatorProfiles`). Reverse
 * lookup instead of a hand-written map, so this stays correct if either enum changes independently.
 */
export const dictionaryEnumKeyFor = (dictionary: Dictionary): string | null => {
  const match = Object.entries(DictionaryEnum).find(([, value]) => value === dictionary);
  return match ? match[0] : null;
};

/** What `cm-dictionary` needs to search the exact same dictionary `+ Add`'s lookup does (T0.8's term
 * cell, user feedback — the two must return identical results for the same typed keyword). `null` only if
 * a `LOOKUP_SPECS` entry's `dictionary` has no `DictionaryEnum` key at all (shouldn't happen for any
 * current entry; see `dictionaryEnumKeyFor`). */
export interface TermDictionaryBinding {
  dictionaryKey: string;
  filter?: DictFilter;
  functionCode?: MidasFunctions;
}

export const termDictionaryBindingFor = (key: LookupKey): TermDictionaryBinding | null => {
  const spec = LOOKUP_SPECS[key];
  const dictionaryKey = dictionaryEnumKeyFor(spec.dictionary);
  if (!dictionaryKey) {
    return null;
  }
  return {
    dictionaryKey,
    ...(spec.filter ? { filter: spec.filter } : {}),
    ...(spec.functionCode ? { functionCode: spec.functionCode } : {}),
  };
};

/** Legacy run-flag literals (`SetNowTonight`, L4091; Modify forces LATER, L4949-4958). */
export const RUN_FLAG_NOW: RunMode = 'NOW';
export const RUN_FLAG_LATER: RunMode = 'LATER';
export const PROCESS_MODIFY_PROCESS = 'PROCESS';
export const PROCESS_MODIFY_MODIFY = 'MODIFY';

/** Page term → wire `DictTerm`. Only OID/Code/Name are known client-side; the server keys on the OID. */
export const toDictTerm = (ref: DictRef): DictTerm => ({ OID: ref.OID, Code: ref.Code, Name: ref.Name }) as DictTerm;

/** Wire `DictTerm` → page term. */
export const fromDictTerm = (term: DictTerm | undefined | null): DictRef => ({
  OID: Number(term?.OID) || 0,
  Code: term?.Code ?? '',
  Name: term?.Name ?? '',
});

/** Months Back text → the Integer the server expects (BR-12: never `''`; validated before this runs). */
export const toMonthsBack = (text: string): number => {
  const n = parseInt(`${text ?? ''}`.trim(), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const datedRow = (term: DictTerm | undefined, start: string | undefined, end: string | undefined): DraftRow => ({
  term: fromDictTerm(term),
  start: start ?? '',
  end: end ?? '',
  monthsBack: '',
});

const scheduledRow = (term: DictTerm | undefined, monthsBack: number | undefined): DraftRow => ({
  term: fromDictTerm(term),
  start: '',
  end: '',
  monthsBack: monthsBack === undefined || monthsBack === null ? '' : String(monthsBack),
});

/**
 * Rule & Indicator Processing: caches, payload mappers and the legacy wire literals.
 *
 * Not exported from `cm-services/public-api.ts`, matching its `system-management` siblings — consumers
 * import it by path.
 */
@Injectable({
  providedIn: 'root',
})
export class RuleIndicatorProcessingService {
  private readonly api = inject(RuleIndicatorProcessingApiService);
  private readonly coreService = inject(CoreService);
  private readonly dictionaryService = inject(DictionaryService);

  /**
   * Months back for the weekly job and the BR-8 hint. `null` until read, or when the site parameter cannot
   * be read (the BR-8 hint is then hidden rather than showing a guessed number). Legacy L3578-3583:
   * empty or `"0"` falls back to `"3"`.
   */
  readonly monthsToRefreshWeekly = signal<string | null>(null);

  private lookupSet$: Observable<boolean> | null = null;
  private siteParam$: Observable<string | null> | null = null;
  private readonly ruleDetailCache = new Map<number, Observable<SmarTrackRulesDetail>>();
  private readonly dictDataCache = new Map<LookupKey, Observable<DictLookupAndLookupResults>>();

  /**
   * `AllWLProcLUSet` once per page visit (legacy L3562, return ignored). Shared so the shell's call and a
   * lookup opened before it lands reuse the one request. A failure is swallowed to `false`: legacy ignores
   * the result, and the lookups then simply return no rows.
   */
  lookupSet(): Observable<boolean> {
    if (!this.lookupSet$) {
      this.lookupSet$ = this.api.lookupSet().pipe(
        catchError(() => of(false)),
        shareReplay(1)
      );
    }
    return this.lookupSet$;
  }

  /** Reads `IND-MONTHS TO REFRESH WEEKLY` once (CoreService also caches it app-wide). */
  loadMonthsToRefreshWeekly(): Observable<string | null> {
    if (!this.siteParam$) {
      this.siteParam$ = (this.coreService.getSiteParameter(SITE_PARAM_MONTHS_TO_REFRESH_WEEKLY) as Observable<string>).pipe(
        take(1),
        map((value) => {
          const text = `${value ?? ''}`.trim();
          return text === '' || text === '0' ? DEFAULT_MONTHS_TO_REFRESH_WEEKLY : text;
        }),
        catchError(() => of(null)),
        map((value) => {
          this.monthsToRefreshWeekly.set(value);
          return value;
        }),
        shareReplay(1)
      );
    }
    return this.siteParam$;
  }

  /** Read-only rule definition, cached per OID for the page visit. A failed read is not cached. */
  ruleDetail(ruleOid: number): Observable<SmarTrackRulesDetail> {
    const cached = this.ruleDetailCache.get(ruleOid);
    if (cached) {
      return cached;
    }
    const request$ = this.api.ruleDetail(ruleOid).pipe(
      catchError((err: unknown) => {
        this.ruleDetailCache.delete(ruleOid);
        return throwError(() => err);
      }),
      shareReplay(1)
    );
    this.ruleDetailCache.set(ruleOid, request$);
    return request$;
  }

  /**
   * The grid cell's own `cm-dictionarylocal` (user feedback — the term column should read/open like the
   * Encounter ID Numbers grid's `Type` column) needs its full term list preloaded (`forceLocalLookup`):
   * one fetch per lookup key, cached and shared for the page visit — the same `PageSize: 5000` convention
   * `term-lookup.ts`'s `openTermLookup` documents (every RIP dictionary, even the largest, fits). A failed
   * fetch resolves to an empty result rather than erroring the grid.
   */
  loadTermDictData(key: LookupKey, emptyLookup = false): Observable<DictLookupAndLookupResults> {
    if (!this.dictDataCache.has(key)) {
      const empty: DictLookupResults = { Title: '', Results: [], ColumnHeaders: [], PageCount: 1, NumResults: 0 };
      const lookup = LOOKUP_SPECS[key];
      const source: Observable<DictLookupAndLookupResults> = emptyLookup
        ? of({ Results: empty })
        : this.dictionaryService
            .getDictionary(lookup.dictionary, { Filter: lookup.filter, FunctionCode: lookup.functionCode, PageSize: 5000 }, false)
            .pipe(
              map((results) => ({ Results: results }) as DictLookupAndLookupResults),
              catchError(() => of({ Results: empty }))
            );
      this.dictDataCache.set(key, source.pipe(shareReplay(1)));
    }
    return this.dictDataCache.get(key) as Observable<DictLookupAndLookupResults>;
  }

  /** Drops every cache — called from the shell's `cleanupPage` (the next visit starts fresh). */
  clearCaches(): void {
    this.ruleDetailCache.clear();
    this.dictDataCache.clear();
    this.lookupSet$ = null;
    this.siteParam$ = null;
    this.monthsToRefreshWeekly.set(null);
  }

  /** Live, never cached: the queue can change under the user (no page lock, T0.13). */
  loadQueue(): Observable<SmarTrackProcessing> {
    return this.api.loadRules();
  }

  /** Live, never cached. */
  status(): Observable<SmarTrackProcessing> {
    return this.api.status();
  }

  process(body: SmarTrackProcessRequest): Observable<string> {
    return this.api.process(body);
  }

  deleteItems(body: SmarTrackProcessing): Observable<string> {
    return this.api.deleteItems(body);
  }

  startJob(body: SmarTrackStartJobRequest): Observable<string> {
    return this.api.startJob(body);
  }

  stopJob(jobId: string): Observable<string> {
    return this.api.stopJob(jobId);
  }

  checkReferenceDate(ruleOid: number): Observable<string> {
    return this.api.checkReferenceDate(ruleOid);
  }

  checkSystemIndicator(profileOid: number): Observable<boolean> {
    return this.api.checkSystemIndicator(profileOid);
  }

  // ---------------------------------------------------------------------------
  // Payload mappers (pure)
  // ---------------------------------------------------------------------------

  /**
   * Process → `{ Processing, FunctionCode }` with **only** the selected option's lists (D-15). Legacy
   * fills every list from every grid; the target sends the one option the user is submitting.
   *
   * - Indicator Summaries → `STP`, `Indicators` + `Profiles`, `IndProfRunFlag` = the Run choice (one flag
   *   covers both grids, legacy L4937) and `IndTrackRunFlag = "LATER"` (legacy still sends it, L4936).
   * - Worklist types → `STPW`; the selected type's flag carries the Run choice and the other two worklist
   *   flags stay at legacy's default `"LATER"` (`grd.Tag`, L4012-4071). Indicator-based rows go to
   *   `Worklists[]` with `WorklistRunFlag = "NOW"` always (L4056-4080).
   * - `RemoveExistingEntries = false` (T0.11 / D-16 — the checkbox was never visible).
   */
  toProcessPayload(state: ProcessState): SmarTrackProcessRequest {
    const option = state.selectedOption;
    const processing: SmarTrackProcessing = { ProcessModify: PROCESS_MODIFY_PROCESS, RemoveExistingEntries: false };

    if (option === 'IndicatorSummaries') {
      processing.IndProfRunFlag = state.runModeByOption.IndicatorSummaries === RUN_FLAG_NOW ? RUN_FLAG_NOW : RUN_FLAG_LATER;
      processing.IndTrackRunFlag = RUN_FLAG_LATER;
      processing.Indicators = state.indicatorRows.map((r) => ({ Indicator: toDictTerm(r.term), StartDate: r.start, EndDate: r.end }));
      processing.Profiles = state.profileRows.map((r) => ({ Profile: toDictTerm(r.term), StartDate: r.start, EndDate: r.end }));
      return { Processing: processing, FunctionCode: MidasFunctions.STP };
    }

    const runMode = option === 'IndicatorBased' ? RUN_FLAG_NOW : state.runModeByOption[option] === RUN_FLAG_NOW ? RUN_FLAG_NOW : RUN_FLAG_LATER;
    processing.WorklistRunFlag = RUN_FLAG_LATER;
    processing.FocusRunFlag = RUN_FLAG_LATER;
    processing.PatTrackRunFlag = RUN_FLAG_LATER;
    const rows = state.rowsByOption[option] ?? [];
    switch (option) {
      case 'Focus':
        processing.FocusRunFlag = runMode;
        processing.Focus = rows.map((r) => ({ Focus: toDictTerm(r.term), StartDate: r.start, EndDate: r.end }));
        break;
      case 'PatientTracking':
        processing.PatTrackRunFlag = runMode;
        processing.PatTrack = rows.map((r) => ({ PatTrack: toDictTerm(r.term), StartDate: r.start, EndDate: r.end }));
        break;
      default:
        // Worklists and Indicator-based both ride Worklists[] (legacy reuses grdProcWorklistRules).
        processing.WorklistRunFlag = runMode;
        processing.Worklists = rows.map((r) => ({ Worklist: toDictTerm(r.term), StartDate: r.start, EndDate: r.end }));
        break;
    }
    return { Processing: processing, FunctionCode: MidasFunctions.STPW };
  }

  /**
   * Process → every option of ONE section (`group`) at once (D-63, the cross-section Discard/Process
   * gate) — same wire shape as {@link toProcessPayload} above, but populated from every option of the
   * group simultaneously rather than just `state.selectedOption`. `state` already carries every option's
   * rows regardless of which is on screen (`ProcessTabComponent.buildState()`), so nothing else needs to
   * change to read them.
   *
   * Worklists and Indicator-based still both ride `Worklists[]` (same precedent as `toProcessPayload` /
   * `toModifyPayload`): Indicator-based rows force `WorklistRunFlag = "NOW"` on the combined array
   * (legacy: indicator-based rules run immediately only), which only matters when Worklists itself also
   * has rows — Worklists' own Run choice governs the combined array whenever Indicator-based is empty.
   */
  toSectionProcessPayload(state: ProcessState, group: RipGroup): SmarTrackProcessRequest {
    if (group === 'Indicators') {
      const indicatorsProcessing: SmarTrackProcessing = {
        ProcessModify: PROCESS_MODIFY_PROCESS,
        RemoveExistingEntries: false,
        IndProfRunFlag: state.runModeByOption.IndicatorSummaries === RUN_FLAG_NOW ? RUN_FLAG_NOW : RUN_FLAG_LATER,
        IndTrackRunFlag: RUN_FLAG_LATER,
        Indicators: state.indicatorRows.map((r) => ({ Indicator: toDictTerm(r.term), StartDate: r.start, EndDate: r.end })),
        Profiles: state.profileRows.map((r) => ({ Profile: toDictTerm(r.term), StartDate: r.start, EndDate: r.end })),
      };
      return { Processing: indicatorsProcessing, FunctionCode: MidasFunctions.STP };
    }

    const worklistRows = state.rowsByOption.Worklists ?? [];
    const indicatorBasedRows = state.rowsByOption.IndicatorBased ?? [];
    const focusRows = state.rowsByOption.Focus ?? [];
    const patTrackRows = state.rowsByOption.PatientTracking ?? [];
    const worklistRunFlag = indicatorBasedRows.length
      ? RUN_FLAG_NOW
      : worklistRows.length && state.runModeByOption.Worklists === RUN_FLAG_NOW
        ? RUN_FLAG_NOW
        : RUN_FLAG_LATER;

    const processing: SmarTrackProcessing = {
      ProcessModify: PROCESS_MODIFY_PROCESS,
      RemoveExistingEntries: false,
      WorklistRunFlag: worklistRunFlag,
      FocusRunFlag: focusRows.length && state.runModeByOption.Focus === RUN_FLAG_NOW ? RUN_FLAG_NOW : RUN_FLAG_LATER,
      PatTrackRunFlag: patTrackRows.length && state.runModeByOption.PatientTracking === RUN_FLAG_NOW ? RUN_FLAG_NOW : RUN_FLAG_LATER,
      Worklists: [...worklistRows, ...indicatorBasedRows].map((r) => ({ Worklist: toDictTerm(r.term), StartDate: r.start, EndDate: r.end })),
      Focus: focusRows.map((r) => ({ Focus: toDictTerm(r.term), StartDate: r.start, EndDate: r.end })),
      PatTrack: patTrackRows.map((r) => ({ PatTrack: toDictTerm(r.term), StartDate: r.start, EndDate: r.end })),
    };
    return { Processing: processing, FunctionCode: MidasFunctions.STPW };
  }

  /**
   * Modify → the **full** queue (T0.15(1): MODIFY replaces `^MIDISTP`), built over a queue re-fetched
   * immediately before sending (cross-cutting §3: there is no page lock, so a stale copy would overwrite
   * another session's edits). Only the edited options are replaced; every other list — including the
   * dead `IndTrack[]` that this page never shows — is copied from `fresh` **verbatim** (the server's
   * MODIFY family check compares those lists to its own queue, string for string). Every run flag is
   * `"LATER"` (legacy L4949-4958, T0.4).
   *
   * `Worklists[]` is one server list behind two views: legacy shows it in `grdModWorklistRules` for both
   * the Worklists and the Indicator-based option (L4178-4212). The Worklists view owns the queued rows;
   * Indicator-based drafts are appended to it.
   *
   * `FunctionCode` is `STP` when an INDICATORS option was edited, otherwise `STPW`.
   */
  toModifyPayload(fresh: SmarTrackProcessing, state: JobQueueState): SmarTrackProcessRequest {
    const queue = fresh ?? {};
    const edited = new Set(state.editedOptions);
    const draft = (option: QueueOption): QueueDraft => state.draftsByOption[option] ?? { primary: [], secondary: [] };
    const dated = <K extends string>(key: K, rows: DraftRow[]) =>
      rows.map((r) => ({ [key]: toDictTerm(r.term), StartDate: r.start, EndDate: r.end }) as Record<K, DictTerm> & { StartDate: string; EndDate: string });
    const scheduled = <K extends string>(key: K, rows: DraftRow[]) =>
      rows.map((r) => ({ [key]: toDictTerm(r.term), MonthsBack: toMonthsBack(r.monthsBack) }) as Record<K, DictTerm> & { MonthsBack: number });

    const worklists = edited.has('Worklists') ? dated('Worklist', draft('Worklists').primary) : [...(queue.Worklists ?? [])];
    if (edited.has('IndicatorBased')) {
      worklists.push(...dated('Worklist', draft('IndicatorBased').primary));
    }

    const processing: SmarTrackProcessing = {
      ProcessModify: PROCESS_MODIFY_MODIFY,
      IndProfRunFlag: RUN_FLAG_LATER,
      IndTrackRunFlag: RUN_FLAG_LATER,
      WorklistRunFlag: RUN_FLAG_LATER,
      FocusRunFlag: RUN_FLAG_LATER,
      PatTrackRunFlag: RUN_FLAG_LATER,
      RemoveExistingEntries: false,
      Worklists: worklists,
      Focus: edited.has('Focus') ? dated('Focus', draft('Focus').primary) : [...(queue.Focus ?? [])],
      PatTrack: edited.has('PatientTracking') ? dated('PatTrack', draft('PatientTracking').primary) : [...(queue.PatTrack ?? [])],
      Indicators: edited.has('RunTonight') ? dated('Indicator', draft('RunTonight').primary) : [...(queue.Indicators ?? [])],
      Profiles: edited.has('RunTonight') ? dated('Profile', draft('RunTonight').secondary) : [...(queue.Profiles ?? [])],
      ScheduledDailyIndicators: edited.has('ScheduleDaily')
        ? scheduled('Indicator', draft('ScheduleDaily').primary)
        : [...(queue.ScheduledDailyIndicators ?? [])],
      ScheduledDailyProfiles: edited.has('ScheduleDaily')
        ? scheduled('Profile', draft('ScheduleDaily').secondary)
        : [...(queue.ScheduledDailyProfiles ?? [])],
      ScheduledWeeklyIndicators: edited.has('ScheduleWeekly')
        ? scheduled('Indicator', draft('ScheduleWeekly').primary)
        : [...(queue.ScheduledWeeklyIndicators ?? [])],
      ScheduledWeeklyProfiles: edited.has('ScheduleWeekly')
        ? scheduled('Profile', draft('ScheduleWeekly').secondary)
        : [...(queue.ScheduledWeeklyProfiles ?? [])],
      // Never shown here, always preserved (deep compare #14).
      IndTrack: [...(queue.IndTrack ?? [])],
    };

    const editsIndicators = state.editedOptions.some((o) => INDICATOR_QUEUE_OPTIONS.includes(o));
    return { Processing: processing, FunctionCode: editsIndicators ? MidasFunctions.STP : MidasFunctions.STPW };
  }

  /** Delete → `DeleteItems[]` + `DeleteOption` (`DW`/`DF`/`DP`, never Nothing — fixes the legacy null path). */
  toDeletePayload(option: WorklistOption, rows: DictRef[]): SmarTrackProcessing {
    return {
      DeleteItems: rows.map((r) => ({ Item: toDictTerm(r) })),
      DeleteOption: DELETE_OPTION_CODES[option],
    };
  }

  /** Start Job → `{ StartOption, StartMonthsBack }`; Daily sends no months back (legacy L4803-4832). */
  toStartJobPayload(state: StartState): SmarTrackStartJobRequest {
    return {
      StartOption: state.jobType === 'W' ? 'W' : 'D',
      StartMonthsBack: state.jobType === 'W' ? `${state.monthsBack ?? ''}`.trim() : '',
    };
  }

  /**
   * The server queue as one option's grids — **in server order, unsorted** (BR-2: the processor returns
   * each list in processing order). The Indicator-based view starts empty (see {@link toModifyPayload}).
   */
  queueToDraft(queue: SmarTrackProcessing | null | undefined, option: QueueOption): QueueDraft {
    const q = queue ?? {};
    switch (option) {
      case 'Worklists':
        return { primary: (q.Worklists ?? []).map((r) => datedRow(r.Worklist, r.StartDate, r.EndDate)), secondary: [] };
      case 'Focus':
        return { primary: (q.Focus ?? []).map((r) => datedRow(r.Focus, r.StartDate, r.EndDate)), secondary: [] };
      case 'PatientTracking':
        return { primary: (q.PatTrack ?? []).map((r) => datedRow(r.PatTrack, r.StartDate, r.EndDate)), secondary: [] };
      case 'RunTonight':
        return {
          primary: (q.Indicators ?? []).map((r) => datedRow(r.Indicator, r.StartDate, r.EndDate)),
          secondary: (q.Profiles ?? []).map((r) => datedRow(r.Profile, r.StartDate, r.EndDate)),
        };
      case 'ScheduleDaily':
        return {
          primary: (q.ScheduledDailyIndicators ?? []).map((r) => scheduledRow(r.Indicator, r.MonthsBack)),
          secondary: (q.ScheduledDailyProfiles ?? []).map((r) => scheduledRow(r.Profile, r.MonthsBack)),
        };
      case 'ScheduleWeekly':
        return {
          primary: (q.ScheduledWeeklyIndicators ?? []).map((r) => scheduledRow(r.Indicator, r.MonthsBack)),
          secondary: (q.ScheduledWeeklyProfiles ?? []).map((r) => scheduledRow(r.Profile, r.MonthsBack)),
        };
      default:
        return { primary: [], secondary: [] };
    }
  }

  /**
   * BR-10: whether the queue already holds this indicator (or profile) for Run Tonight. T0.15(7): whether an
   * "all records" entry is distinguishable in `^MIDISTP` is unconfirmed, so this warns whenever the term is
   * queued for Run Tonight at all.
   */
  isQueuedForTonight(termOid: number, queue: SmarTrackProcessing | null | undefined, profile = false): boolean {
    const list = profile ? (queue?.Profiles ?? []).map((r) => r.Profile) : (queue?.Indicators ?? []).map((r) => r.Indicator);
    return list.some((term) => Number(term?.OID) === Number(termOid));
  }
}
