import { MidasFunctions } from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/core';

/**
 * Tabs of the merged **Rule & Indicator Processing** page (14.5; legacy `SmarTrackWorklists/IndicatorProc.vb`,
 * opened as STP or STPW). Legacy tab order is `TabPages.AddRange` (`IndicatorProc.vb:219`).
 *
 * String values: the id is the stored `activeTabId`, so a readable literal survives a reorder.
 */
export enum RuleIndicatorProcessingTabId {
  Process = 'Process',
  JobQueue = 'JobQueue',
  DeleteEntries = 'DeleteEntries',
  StartDailyWeekly = 'StartDailyWeekly',
}

/** The two option groups. INDICATORS belong to STP, WORKLIST RULES to STPW (D-1). */
export type RipGroup = 'WorklistRules' | 'Indicators';

export type WorklistOption = 'Worklists' | 'Focus' | 'PatientTracking' | 'IndicatorBased';
export type ProcessOption = WorklistOption | 'IndicatorSummaries';
export type QueueOption = WorklistOption | 'RunTonight' | 'ScheduleDaily' | 'ScheduleWeekly';
export type RunMode = 'NOW' | 'LATER';
export type StartJobType = 'D' | 'W';

/** What the editable cells of a grid hold. */
export type TermGridKind = 'date' | 'month' | 'monthsBack' | 'none';

export const WORKLIST_OPTIONS: readonly WorklistOption[] = ['Worklists', 'Focus', 'PatientTracking', 'IndicatorBased'];
export const PROCESS_OPTIONS: readonly ProcessOption[] = [...WORKLIST_OPTIONS, 'IndicatorSummaries'];
export const QUEUE_OPTIONS: readonly QueueOption[] = [...WORKLIST_OPTIONS, 'RunTonight', 'ScheduleDaily', 'ScheduleWeekly'];
export const INDICATOR_QUEUE_OPTIONS: readonly QueueOption[] = ['RunTonight', 'ScheduleDaily', 'ScheduleWeekly'];

/** A dictionary term as the page keeps it. `OID` is always a number (the lookup returns strings). */
export interface DictRef {
  OID: number;
  Code: string;
  Name: string;
}

/**
 * One draft grid row.
 *
 * `start`/`end` hold the exact `cm-date` text — `MM/DD/YYYY` on date grids, `MM/YYYY` on month grids — and
 * travel to the server unchanged (BR-1: nothing is clamped or converted against today). `monthsBack` is the
 * typed text; the payload mapper turns it into the integer the server expects.
 */
export interface DraftRow {
  term: DictRef;
  start: string;
  end: string;
  monthsBack: string;
}

/** Process tab restorable state. Drafts are retained per option (T0.12). */
export interface ProcessState {
  selectedOption: ProcessOption;
  runModeByOption: Record<ProcessOption, RunMode>;
  rowsByOption: Record<WorklistOption, DraftRow[]>;
  indicatorRows: DraftRow[];
  profileRows: DraftRow[];
  /** Whether a prior Process attempt (or the shell's Cancel) had already revealed inline errors — carried
   * across a pill round-trip (Home and back) so those errors stay visible instead of resetting silently. */
  errorsRevealed: boolean;
}

/** The two grids of a Modify option. Worklist-type options use `primary` only. */
export interface QueueDraft {
  primary: DraftRow[];
  secondary: DraftRow[];
}

/** Modify Job Queue restorable state. Only edited options carry drafts; the rest re-show the server queue. */
export interface JobQueueState {
  selectedOption: QueueOption;
  editedOptions: QueueOption[];
  draftsByOption: Partial<Record<QueueOption, QueueDraft>>;
  /** Whether a prior Modify attempt (or the shell's Cancel) had already revealed inline errors — carried
   * across a pill round-trip (Home and back) so those errors stay visible instead of resetting silently. */
  errorsRevealed: boolean;
}

/** Delete Entries restorable state. */
export interface DeleteState {
  selectedOption: WorklistOption;
  rowsByOption: Record<WorklistOption, DictRef[]>;
  /** Whether a prior Delete attempt had already revealed inline errors — carried across a pill round-trip
   * (Home and back) so those errors stay visible instead of resetting silently, mirroring Process/Modify
   * Job Queue's own `errorsRevealed`. */
  errorsRevealed: boolean;
}

/** Start Daily/Weekly restorable state — one view, no rail (T0.7). */
export interface StartState {
  jobType: StartJobType;
  monthsBack: string;
  /** Whether a prior Start Job attempt had already revealed the Months Back inline error — carried across
   * a pill round-trip (Home and back) so the error stays visible instead of resetting silently. */
  monthsBackSubmitted: boolean;
}

/** The `theData` of the shell. */
export interface RuleIndicatorProcessingEntity extends IDEntity {
  process?: ProcessState;
  jobQueue?: JobQueueState;
  deleteEntries?: DeleteState;
  start?: StartState;
}

/** Session-storage shape for the pill. */
export interface RuleIndicatorProcessingStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  theData: RuleIndicatorProcessingEntity;
  activeTabId: RuleIndicatorProcessingTabId;
  selectedTab: string;
}

/** One tab's static definition. */
export interface RuleIndicatorProcessingTabDescriptor {
  id: RuleIndicatorProcessingTabId;
  /** Caption, and the name `sympl-tabs` emits back on `selectedTabWithInfo` (T0.16 prototype labels). */
  label: string;
  /** The user needs ANY of these codes for the tab to render. */
  requiredFunctionCodes: readonly MidasFunctions[];
}

/** Fixed order, never re-sorted. */
export const RULE_INDICATOR_PROCESSING_TABS: readonly RuleIndicatorProcessingTabDescriptor[] = [
  {
    id: RuleIndicatorProcessingTabId.Process,
    label: 'Process',
    requiredFunctionCodes: [MidasFunctions.STP, MidasFunctions.STPW],
  },
  {
    id: RuleIndicatorProcessingTabId.JobQueue,
    label: 'Modify Job Queue',
    requiredFunctionCodes: [MidasFunctions.STP, MidasFunctions.STPW],
  },
  {
    // Legacy removes tpDelete for STP (IndicatorProc.vb:3597-3598): it is worklist-only.
    id: RuleIndicatorProcessingTabId.DeleteEntries,
    label: 'Delete Entries',
    requiredFunctionCodes: [MidasFunctions.STPW],
  },
  {
    id: RuleIndicatorProcessingTabId.StartDailyWeekly,
    label: 'Start Daily/Weekly',
    requiredFunctionCodes: [MidasFunctions.STP, MidasFunctions.STPW],
  },
];

/** A rail option. */
export interface RailOption<T extends string> {
  id: T;
  label: string;
  group: RipGroup;
}

/** A rail group as rendered. */
export interface RailGroup<T extends string> {
  group: RipGroup;
  caption: string;
  options: RailOption<T>[];
}

/** The function code that owns a group (D-1, T0.14). */
export const GROUP_FUNCTION_CODE: Record<RipGroup, MidasFunctions> = {
  WorklistRules: MidasFunctions.STPW,
  Indicators: MidasFunctions.STP,
};

/** Group of any option id. */
export const groupOfOption = (option: string): RipGroup =>
  (WORKLIST_OPTIONS as readonly string[]).includes(option) ? 'WorklistRules' : 'Indicators';

// ---------------------------------------------------------------------------
// Empty-state factories
// ---------------------------------------------------------------------------

const emptyWorklistRows = <T>(make: () => T): Record<WorklistOption, T> => ({
  Worklists: make(),
  Focus: make(),
  PatientTracking: make(),
  IndicatorBased: make(),
});

/**
 * T0.1: Tonight (LATER) for Worklists / Focus / Patient Tracking and Indicator Summaries
 * (`rbRunTonight` Checked=True, `IndicatorProc.vb:267-277`); Indicator-based is Now-only (L4056-4080).
 */
export const DEFAULT_RUN_MODES: Readonly<Record<ProcessOption, RunMode>> = {
  Worklists: 'LATER',
  Focus: 'LATER',
  PatientTracking: 'LATER',
  IndicatorBased: 'NOW',
  IndicatorSummaries: 'LATER',
};

export const emptyProcessState = (selectedOption: ProcessOption = 'Worklists'): ProcessState => ({
  selectedOption,
  runModeByOption: { ...DEFAULT_RUN_MODES },
  rowsByOption: emptyWorklistRows<DraftRow[]>(() => []),
  indicatorRows: [],
  profileRows: [],
  errorsRevealed: false,
});

export const emptyJobQueueState = (selectedOption: QueueOption = 'Worklists'): JobQueueState => ({
  selectedOption,
  editedOptions: [],
  draftsByOption: {},
  errorsRevealed: false,
});

export const emptyDeleteState = (): DeleteState => ({
  selectedOption: 'Worklists',
  rowsByOption: emptyWorklistRows<DictRef[]>(() => []),
  errorsRevealed: false,
});

/** T0.7: one view, default Daily (legacy `rbDaily` Checked=True). */
export const emptyStartState = (): StartState => ({ jobType: 'D', monthsBack: '', monthsBackSubmitted: false });

// ---------------------------------------------------------------------------
// Coercion — session storage is client-writable, so everything restored is untrusted.
// ---------------------------------------------------------------------------

const asString = (value: unknown): string => (typeof value === 'string' ? value : '');

const asBoolean = (value: unknown): boolean => value === true;

const asNumber = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export const coerceDictRef = (value: unknown): DictRef | null => {
  const v = (value ?? {}) as Record<string, unknown>;
  const oid = asNumber(v.OID);
  if (!(oid > 0)) {
    return null;
  }
  return { OID: oid, Code: asString(v.Code), Name: asString(v.Name) };
};

/** Matches what `DictionaryComponent`'s value setter writes for a blanked lookup cell. */
const BLANK_DICT_REF: DictRef = { OID: 0, Code: '', Name: '' };

/**
 * A row with no term (lookup cleared after dates were filled in) is still a real row — dropping it on
 * restore would silently discard the dates along with the blanked term. Keep it with a blank term instead,
 * same as the live grid does, so the row (and its "Required" term error) survives a pill round-trip.
 */
export const coerceDraftRow = (value: unknown): DraftRow => {
  const v = (value ?? {}) as Record<string, unknown>;
  const term = coerceDictRef(v.term) ?? BLANK_DICT_REF;
  return { term, start: asString(v.start), end: asString(v.end), monthsBack: asString(v.monthsBack) };
};

const coerceRows = (value: unknown): DraftRow[] => (Array.isArray(value) ? value : []).map((row) => coerceDraftRow(row));

/**
 * Delete Entries rows are term-only (no dates), but a blanked term is still a row the live grid keeps
 * in place (empty, showing its own "Required" error) rather than removing — so restore must not drop it
 * either, same reasoning as `coerceDraftRow` above, to keep row count/position stable across a pill
 * round-trip.
 */
const coerceRefs = (value: unknown): DictRef[] => (Array.isArray(value) ? value : []).map((ref) => coerceDictRef(ref) ?? BLANK_DICT_REF);

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;

export const coerceProcessState = (value: unknown, fallbackOption: ProcessOption): ProcessState => {
  const v = (value ?? {}) as Record<string, unknown>;
  const state = emptyProcessState(pick(v.selectedOption, PROCESS_OPTIONS, fallbackOption));
  const runModes = (v.runModeByOption ?? {}) as Record<string, unknown>;
  for (const option of PROCESS_OPTIONS) {
    state.runModeByOption[option] = pick<RunMode>(runModes[option], ['NOW', 'LATER'], DEFAULT_RUN_MODES[option]);
  }
  // Indicator-based rules run immediately only — a tampered LATER can never reach the payload.
  state.runModeByOption.IndicatorBased = 'NOW';
  const rows = (v.rowsByOption ?? {}) as Record<string, unknown>;
  for (const option of WORKLIST_OPTIONS) {
    state.rowsByOption[option] = coerceRows(rows[option]);
  }
  state.indicatorRows = coerceRows(v.indicatorRows);
  state.profileRows = coerceRows(v.profileRows);
  state.errorsRevealed = asBoolean(v.errorsRevealed);
  return state;
};

export const coerceJobQueueState = (value: unknown, fallbackOption: QueueOption): JobQueueState => {
  const v = (value ?? {}) as Record<string, unknown>;
  const state = emptyJobQueueState(pick(v.selectedOption, QUEUE_OPTIONS, fallbackOption));
  const edited = Array.isArray(v.editedOptions) ? v.editedOptions : [];
  const drafts = (v.draftsByOption ?? {}) as Record<string, unknown>;
  for (const option of QUEUE_OPTIONS) {
    if (edited.includes(option) && !state.editedOptions.includes(option)) {
      const draft = (drafts[option] ?? {}) as Record<string, unknown>;
      state.editedOptions.push(option);
      state.draftsByOption[option] = { primary: coerceRows(draft.primary), secondary: coerceRows(draft.secondary) };
    }
  }
  state.errorsRevealed = asBoolean(v.errorsRevealed);
  return state;
};

export const coerceDeleteState = (value: unknown): DeleteState => {
  const v = (value ?? {}) as Record<string, unknown>;
  const state = emptyDeleteState();
  state.selectedOption = pick(v.selectedOption, WORKLIST_OPTIONS, 'Worklists');
  const rows = (v.rowsByOption ?? {}) as Record<string, unknown>;
  for (const option of WORKLIST_OPTIONS) {
    state.rowsByOption[option] = coerceRefs(rows[option]);
  }
  state.errorsRevealed = asBoolean(v.errorsRevealed);
  return state;
};

export const coerceStartState = (value: unknown): StartState => {
  const v = (value ?? {}) as Record<string, unknown>;
  const jobType = pick<StartJobType>(v.jobType, ['D', 'W'], 'D');
  // Daily clears the field (legacy L4278-4295), so a stored Daily never carries a months-back value.
  return {
    jobType,
    monthsBack: jobType === 'W' ? asString(v.monthsBack).slice(0, 2) : '',
    monthsBackSubmitted: jobType === 'W' && asBoolean(v.monthsBackSubmitted),
  };
};
