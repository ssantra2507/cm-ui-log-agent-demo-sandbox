import { MidasFunctions } from 'projects/cm-midas-api';
import {
  ProcessOption,
  QueueOption,
  RailGroup,
  RipGroup,
  RunMode,
  TermGridKind,
  WorklistOption,
} from './rule-indicator-processing-tab';

/**
 * Static copy for Rule & Indicator Processing (14.5).
 *
 * Provenance per string: **Legacy** = verbatim from `SmarTrackWorklists/IndicatorProc.vb` / `MGrid.vb` /
 * `validate.vb`; **Manual** = the legacy help-manual business rules BR-1..BR-14 (T0.20 approved them as
 * specified); **Design** = the UX prototype (T0.16 prototype labels). Legacy strings keep their CrLf as
 * `\n` — the modal body is an `[innerHTML]` sink, so callers pass them through `messageToHtml()`.
 */

export const RIP_PAGE_TITLE = 'Rule & Indicator Processing';

/** T0.19 / D-28: one Help link, topic per group. */
export const RIP_HELP_KEYS: Record<RipGroup, string> = {
  Indicators: 'Section 3:Indicator Processing',
  WorklistRules: 'Section 3:Worklist/Rule Processing',
};

export const RIP_GROUP_CAPTIONS: Record<RipGroup, string> = {
  WorklistRules: 'WORKLIST RULES',
  Indicators: 'INDICATORS',
};

/** Design (T0.16): `Patient Tracking`, delete option `Worklists`. */
export const WORKLIST_OPTION_LABELS: Record<WorklistOption, string> = {
  Worklists: 'Worklists',
  Focus: 'Focus Entries',
  PatientTracking: 'Patient Tracking',
  IndicatorBased: 'Indicator-based Rules',
};

export const PROCESS_OPTION_LABELS: Record<ProcessOption, string> = {
  ...WORKLIST_OPTION_LABELS,
  IndicatorSummaries: 'Indicator Summaries',
};

/** Design (D-5): `Run Tonight` / `Schedule Daily` / `Schedule Weekly`. */
export const QUEUE_OPTION_LABELS: Record<QueueOption, string> = {
  ...WORKLIST_OPTION_LABELS,
  RunTonight: 'Run Tonight',
  ScheduleDaily: 'Schedule Daily',
  ScheduleWeekly: 'Schedule Weekly',
};

/** Builds the rail groups the user may see, in fixed order (WORKLIST RULES first, as captured). */
export const buildRailGroups = <T extends string>(
  options: readonly T[],
  labels: Record<T, string>,
  groupOf: (option: T) => RipGroup,
  visibleGroups: readonly RipGroup[]
): RailGroup<T>[] =>
  (['WorklistRules', 'Indicators'] as RipGroup[])
    .filter((group) => visibleGroups.includes(group))
    .map((group) => ({
      group,
      caption: RIP_GROUP_CAPTIONS[group],
      options: options.filter((o) => groupOf(o) === group).map((id) => ({ id, label: labels[id], group })),
    }))
    .filter((group) => group.options.length > 0);

// ---------------------------------------------------------------------------
// Grids
// ---------------------------------------------------------------------------

/** Which details modal a term row opens. Profiles and Delete rows open none (D-19). */
export type TermDetailsKind = 'rule' | 'indicator' | null;

/** One editable grid of one option. */
export interface TermGridSpec {
  /** Section caption above the grid (`''` when the option has one grid and the section title suffices). */
  caption: string;
  /** Term column header. */
  termLabel: string;
  kind: TermGridKind;
  /** Legacy `MappingName` of the date columns — the field name the mandatory message reports. */
  startLabel: string;
  endLabel: string;
  details: TermDetailsKind;
  /** Helper line under the caption (`''` for none). */
  hints: string[];
  /** Lookup modal title (Design, *Shared modals*). */
  lookupTitle: string;
}

export const MONTHS_BACK_LABEL = 'Months Back';
const START_DATE = 'Start Date';
const END_DATE = 'End Date';
const START_MONTH = 'Start Month';
const END_MONTH = 'End Month';

// --- Help-derived hints (Manual, T0.20) ---

/** BR-1, worklist types. */
export const RIP_HINT_REFERENCE_DATE_RULES = 'Dates are applied to the Reference Date defined in each rule.';
/** BR-1, Indicator Summaries / Run Tonight. */
export const RIP_HINT_REFERENCE_DATE_INDICATORS = 'Months are applied to the Reference Date defined in each indicator.';
/** BR-1, Indicator-based Rules: the range is "for capturing Indicator data". */
export const RIP_HINT_INDICATOR_BASED = 'Dates select the indicator data to evaluate.';
/** BR-7. */
export const RIP_HINT_INDICATOR_TYPES = 'Counts, Sums, Rates and Days at Risk indicators.';
/** BR-7. */
export const RIP_HINT_PROFILE_EXPANSION =
  'Processing a profile processes all of its indicators; you don\'t need to add them individually.';
/** BR-12 + BR-1, schedule grids. */
export const RIP_HINT_MONTHS_BACK =
  'Months Back counts back from the current month on each indicator\'s Reference Date. 0 = current month only.';
/** BR-3 — Process → Focus Entries. */
export const RIP_NOTE_FOCUS_PAIRING =
  'If you are collecting retrospective data, also process the Worklist Rule built with this Focus Rule.';
/** BR-6 — Process tab, every option, persistent (not closable — user feedback removed the dismiss X). */
export const RIP_NOTE_FOCUS_STUDY_RULES =
  'Rules in Focus Studies or User Fields can delete data. After such a rule runs, reprocess the affected Indicators and Worklist Rules so indicators, worklists and reports stay accurate.';
/** BR-8 / BR-9 — Modify → INDICATORS views. `{n}` is the weekly site parameter; hidden when unreadable. */
export const ripDefaultScheduleHint = (months: string): string =>
  `By default, all indicators run weekly for the prior ${months} months. Indicators not listed under Run Tonight, Schedule Daily or Schedule Weekly follow the system defaults and site parameters.`;

/** Design (D-6) — the info tooltip beside the disabled Tonight radio. */
export const RIP_INDICATOR_BASED_TOOLTIP =
  'Indicator-based rules run immediately only. Refresh the indicator first, then process the rule.';

/** Design — verbatim from the captures. */
export const RIP_EMPTY_GRID_MESSAGE = 'No entries added. Use + Add to get started.';
export const RIP_EMPTY_JOBS_MESSAGE = 'No jobs running. Use Start Job to queue a job.';

const ruleGrid = (option: WorklistOption, kind: 'date' | 'month', hints: string[]): TermGridSpec => ({
  caption: '',
  termLabel: WORKLIST_OPTION_LABELS[option],
  kind,
  startLabel: kind === 'month' ? START_MONTH : START_DATE,
  endLabel: kind === 'month' ? END_MONTH : END_DATE,
  details: 'rule',
  hints,
  lookupTitle: WORKLIST_OPTION_LABELS[option],
});

const indicatorGrid = (caption: string, kind: TermGridKind, hints: string[]): TermGridSpec => ({
  caption,
  termLabel: 'Indicator',
  kind,
  startLabel: START_MONTH,
  endLabel: END_MONTH,
  details: 'indicator',
  hints,
  lookupTitle: 'Indicator',
});

const profileGrid = (caption: string, kind: TermGridKind, hints: string[]): TermGridSpec => ({
  caption,
  termLabel: 'Profile',
  kind,
  startLabel: START_MONTH,
  endLabel: END_MONTH,
  details: null,
  hints,
  lookupTitle: 'Indicator Profile',
});

/** Worklist-type grids, Process and Modify (T0.2: Indicator-based is MM/YYYY month). */
const worklistOptionGrids = (option: WorklistOption): TermGridSpec[] =>
  option === 'IndicatorBased'
    ? [ruleGrid(option, 'month', [RIP_HINT_INDICATOR_BASED])]
    : [ruleGrid(option, 'date', [RIP_HINT_REFERENCE_DATE_RULES])];

const rerunGrids = (): TermGridSpec[] => [
  indicatorGrid('INDICATORS TO RERUN', 'month', [RIP_HINT_INDICATOR_TYPES, RIP_HINT_REFERENCE_DATE_INDICATORS]),
  profileGrid('INDICATOR PROFILES TO RERUN', 'month', [RIP_HINT_PROFILE_EXPANSION, RIP_HINT_REFERENCE_DATE_INDICATORS]),
];

const scheduleGrids = (period: 'DAILY' | 'WEEKLY'): TermGridSpec[] => [
  indicatorGrid(`INDICATORS TO SCHEDULE ${period}`, 'monthsBack', [RIP_HINT_INDICATOR_TYPES, RIP_HINT_MONTHS_BACK]),
  profileGrid(`INDICATOR PROFILES TO SCHEDULE ${period}`, 'monthsBack', [RIP_HINT_PROFILE_EXPANSION, RIP_HINT_MONTHS_BACK]),
];

/** Grids per Process option. Indicator Summaries has one Run row over both grids (S-2, `IndProfRunFlag`). */
export const PROCESS_GRIDS: Record<ProcessOption, TermGridSpec[]> = {
  Worklists: worklistOptionGrids('Worklists'),
  Focus: worklistOptionGrids('Focus'),
  PatientTracking: worklistOptionGrids('PatientTracking'),
  IndicatorBased: worklistOptionGrids('IndicatorBased'),
  IndicatorSummaries: rerunGrids(),
};

/** Grids per Modify option (T0.3: Run Tonight is MM/YYYY month). */
export const QUEUE_GRIDS: Record<QueueOption, TermGridSpec[]> = {
  Worklists: worklistOptionGrids('Worklists'),
  Focus: worklistOptionGrids('Focus'),
  PatientTracking: worklistOptionGrids('PatientTracking'),
  IndicatorBased: worklistOptionGrids('IndicatorBased'),
  RunTonight: rerunGrids(),
  ScheduleDaily: scheduleGrids('DAILY'),
  ScheduleWeekly: scheduleGrids('WEEKLY'),
};

/** One-column delete grid per option (no View details, D-19). */
export const DELETE_GRIDS: Record<WorklistOption, TermGridSpec> = {
  Worklists: { ...ruleGrid('Worklists', 'date', []), kind: 'none', details: null },
  Focus: { ...ruleGrid('Focus', 'date', []), kind: 'none', details: null },
  PatientTracking: { ...ruleGrid('PatientTracking', 'date', []), kind: 'none', details: null },
  IndicatorBased: { ...ruleGrid('IndicatorBased', 'date', []), kind: 'none', details: null },
};

// ---------------------------------------------------------------------------
// Validation messages (T12)
// ---------------------------------------------------------------------------

/**
 * Legacy `MGrid.CheckMandatoryColumns` (`MGrid.vb:4308-4330`) + `Utilities.ErrorMessageStopSaveDisplay`'s
 * suffix (`Utilities.vb:1115`), verbatim; the field is the column's `MappingName`.
 */
export const mandatoryEntryMessage = (field: string): string =>
  `You must make an entry in the ${field} field before data can be saved.\nAny changes made to the data on this form were not saved.`;

/** Legacy `validate.vb:938` (`CheckMaxDate`) — the Start cell, against the End value. */
export const dateNotAfterMessage = (formatted: string): string => `Date cannot be after ${formatted}.`;
/** Legacy `validate.vb:983` (`CheckMinDate`) — the End cell, against the Start value. */
export const dateNotBeforeMessage = (formatted: string): string => `Date cannot be before ${formatted}.`;

/** Legacy `IndicatorProc.vb:4476-4496`, verbatim — a warning only; the row is kept. */
export const systemIndicatorWarning = (profileName: string): string =>
  `Profile ${profileName}\ncontains System distributed indicators, \nwhich can only be updated by special processes.\nOther indicators on the profile will be processed as requested.`;

/** BR-10 (D-56) — warning on adding an indicator already queued to run tonight; the row is kept. */
export const runTonightCaveat = (name: string): string =>
  `${name} is already queued to run tonight for all records. Processing it now for a date range means it is no longer processed for all records. Reprocess it for all records afterwards.`;

/** D-33 (codebase standard): a term already in the grid is not added twice. */
export const duplicateTermMessage = (names: string[]): string =>
  `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} already in the list.`;

/** Months Back integer errors — BR-12's grid rule is `NonNegativeInteger`, no upper bound (user feedback:
 * the "0 to 99" wording wrongly implied a cap that was never part of this rule). Start Daily/Weekly's own
 * control (T0.5) still caps at 99, but — user feedback — also accepts 0 (not just 1-99: the
 * `IND-MONTHS TO REFRESH WEEKLY` site parameter can itself be 0, meaning "current month only"). */
export const MONTHS_BACK_GRID_INVALID = 'Enter a non-negative integer.';
export const MONTHS_BACK_START_INVALID = 'Enter a whole number from 0 to 99.';
export const REQUIRED_MESSAGE = 'Required';

export const RIP_WARNING_TITLE = 'Midas';

// ---------------------------------------------------------------------------
// Confirms, results, toasts
// ---------------------------------------------------------------------------

/**
 * User feedback: Process used to submit only the on-screen option, silently dropping rows added to a
 * sibling option of the same section (e.g. filling in both Worklists and Focus Entries, then clicking
 * Process while on Worklists, left Focus's rows unsent). It now sends every option of the active section
 * at once (`toSectionProcessPayload`), so the confirm names every one of them instead of claiming a single
 * run mode that may no longer be uniform across the batch — each option's own Run choice still governs
 * its own rows server-side. Modify Job Queue mirrors the same gate (`confirmModifyMessage` below).
 */
export const confirmProcessMessage = (optionLabels: string[]): string =>
  `Submit the entries from ${optionLabels.join(', ')} for processing?`;
export const confirmModifyMessage = (optionLabels: string[]): string =>
  `Submit the entries from ${optionLabels.join(', ')} for modifying?`;

/** Display words for Run Now/Tonight (AB#1787294) — the same text the `rip-process-run-now`/`-tonight`
 * radio labels already show (`process-tab.component.html:41,54`), reused so the confirm dialog can state
 * which was chosen per option without claiming one mode for an entire mixed-mode batch. */
export const RUN_MODE_LABELS: Record<RunMode, string> = { NOW: 'Now', LATER: 'Tonight' };

/**
 * User feedback: the title named only the action ("Confirm Process"), not which section's rows it covers.
 * `group` is the section actually being submitted (always a single one — see `sectionSwitchMessage`'s own
 * doc — never a mix of WORKLIST RULES and INDICATORS at once); `action` is the tab's own verb, "Process"
 * or "Modify".
 */
export const confirmActionTitle = (group: RipGroup, action: 'Process' | 'Modify'): string =>
  `Confirm ${group === 'Indicators' ? 'Indicator' : 'Worklist Rules'} ${action}`;

/**
 * User feedback: Process (and Delete Entries) used to no-op silently when the active option's grid held
 * no rows — clicking the action button simply did nothing, with no indication why. This names the option
 * so the user knows what to add first.
 */
export const addToGridMessage = (optionLabel: string): string => `Add ${optionLabel} to the grid before continuing.`;

/**
 * Modify Job Queue's own "nothing to submit" message (user feedback, same no-op-silently complaint as
 * `addToGridMessage` above) — its grids are pre-populated from the server queue rather than starting
 * empty, so "add to the grid" doesn't fit; the actual gate is that nothing has been edited yet.
 */
export const MODIFY_NOTHING_EDITED_MESSAGE = 'Edit an entry in the grid before modifying.';

/**
 * D-63 — the cross-section rail switch (user feedback): moving from a WORKLIST RULES option to an
 * INDICATORS option, or vice versa, while the section being left holds any draft rows (in any of its
 * options, not just the one on screen) asks what to do with them, instead of silently carrying them
 * across the way a same-section switch still does (T0.12). `actionLabel` is the tab's own primary action
 * verb — "Process" on the Process tab, "Modify" on Modify Job Queue — so the one message/dialog shape
 * reads naturally on both. `optionLabels` names the specific option(s) that actually hold drafts (user
 * feedback — the group caption, e.g. "WORKLIST RULES", didn't say which of its options had changes).
 */
export const SECTION_SWITCH_TITLE = 'Unsaved Changes';
export const sectionSwitchMessage = (optionLabels: string[], actionLabel: string): string =>
  `You have unprocessed entries under ${optionLabels.join(', ')}.\nDiscard the changes, or ${actionLabel} them before continuing?`;

/**
 * T0.9 (D-14/D-29): destructive confirm. BR-4/BR-5 text, never "cannot be undone". User feedback: the
 * three sentences used to run together as one paragraph — broken onto their own line each (`\n`,
 * rendered via `messageToHtml()`'s `<br>` substitution, same as every other multi-line RIP dialog body)
 * so the popup reads as three distinct points instead of a wall of text.
 */
export const CONFIRM_DELETE_TITLE = 'Delete Entries';
export const CONFIRM_DELETE_MESSAGE =
  'Delete the entries created by the selected rule(s)?\nEntries placed by Hospital Case Management or Community Case Management are not deleted.\nTo restore entries deleted by mistake, process the rule again.';

/** User feedback (AB): the success toast that shows the server's own result message (distinct from
 * `CONFIRM_DELETE_TITLE`, which stays "Delete Entries" for the confirm dialog itself) — shared by both
 * `onDelete()` and `submitDirect()` so the shell's Save Changes path and the tab's own Delete button
 * show identical toast content instead of two different ones. */
export const DELETE_RESULT_TITLE = 'Delete Entries Success';

/** T0.9 + BR-13. */
export const CONFIRM_START_JOB_TITLE = 'Start Job';
export const confirmStartJobMessage = (jobType: 'D' | 'W'): string =>
  `${jobType === 'W' ? 'Start Weekly Update job now?' : 'Start Daily New Summary job now?'}\n\nThis processes everything in the job queue, including items set to Run Tonight, and may affect system performance.`;

/** Legacy `IndicatorProc.vb:4646-4663` + the BR-13 caution (T0.6). */
export const CONFIRM_STOP_TITLE = 'Stop Job';
export const confirmStopMessage = (jobType: string): string =>
  `Are you sure you want to stop ${jobType}?\n\nThe job stops while compiling data; some indicators may already be processed.`;

/**
 * Design (D-32) wording, split into the header + descriptive-message shape every other toast in the app
 * uses (System Security, Patient Data Management's merge/move/delete tabs — user feedback: a single flat
 * sentence as the header, with no secondary line, read differently from the rest of the app).
 */
export const TOAST_PROCESS_SUBMITTED_HEADER = 'Process Success!';
export const TOAST_PROCESS_SUBMITTED_MESSAGE = 'The process request has been submitted.';
export const TOAST_QUEUE_MODIFIED_HEADER = 'Modify Success!';
export const TOAST_QUEUE_MODIFIED_MESSAGE = 'The job queue has been modified.';
export const TOAST_JOB_STARTED_HEADER = 'Start Success!';
export const TOAST_JOB_STARTED_MESSAGE = 'The job has been started.';
export const TOAST_JOB_STOPPED_HEADER = 'Stop Success!';
export const TOAST_JOB_STOPPED_MESSAGE = 'The job has been stopped.';
export const DELETE_SUCCEEDED_HEADER = 'Delete Success!';
export const entriesClearedToast = (count: number): string => `${count} ${count === 1 ? 'entry' : 'entries'} cleared.`;

/** "Unable to …" error-toast headers, matching the same sibling convention (a bare "Error" title didn't
 * say what failed). */
export const TOAST_UNABLE_TO_LOAD = 'Unable to load';
export const TOAST_UNABLE_TO_PROCESS = 'Unable to process';
export const TOAST_UNABLE_TO_MODIFY = 'Unable to modify';
export const TOAST_UNABLE_TO_START = 'Unable to start';
export const TOAST_UNABLE_TO_STOP = 'Unable to stop';
export const TOAST_UNABLE_TO_DELETE = 'Unable to delete';

// ---------------------------------------------------------------------------
// Delete Entries callouts (T10)
// ---------------------------------------------------------------------------

/** BR-4 / BR-5 (D-29). Indicator-based HCM/CCM wording pending D-54 — states "not deleted" for both. */
export const DELETE_CALLOUTS: Record<WorklistOption, string> = {
  Worklists:
    'This removes the worklist entries created by the selected rules. Entries placed by Hospital Case Management or Community Case Management are not deleted. If you delete entries by mistake, process the rule again to add them back.',
  IndicatorBased:
    'This removes the worklist entries created by the selected rules. Entries placed by Hospital Case Management or Community Case Management are not deleted. If you delete entries by mistake, process the rule again to add them back.',
  Focus:
    'This removes patients added to the focus by the selected rules. If you delete entries by mistake, process the Focus Rule again to add them back.',
  PatientTracking:
    'This removes the patients who qualified for the selected lists. If you delete entries by mistake, process the Patient Tracking List again to add them back.',
};

/** Legacy `lblFocusMsg`, `IndicatorProc.vb:2441-2443`, verbatim (D-50). */
export const DELETE_FOCUS_NOTE =
  'Note: For each focus rule selected, all entries in the focus which were created by the rule but have no data entered will be deleted.';

/** The `DeleteOption` literal per option (legacy L4718-4742; T0.12b: Indicator-based is `DW`). */
export const DELETE_OPTION_CODES: Record<WorklistOption, 'DW' | 'DF' | 'DP'> = {
  Worklists: 'DW',
  IndicatorBased: 'DW',
  Focus: 'DF',
  PatientTracking: 'DP',
};

// ---------------------------------------------------------------------------
// Start Daily/Weekly (T11)
// ---------------------------------------------------------------------------

/** Design (T0.16 / D-21). */
export const START_LABELS = {
  lastCompleted: 'Last completed summary',
  dailyCompleted: 'Daily last completed on',
  weeklyCompleted: 'Weekly last completed on',
  jobType: 'Start Job Type',
  weekly: 'Weekly Update Job',
  daily: 'Daily New Summary Job',
  monthsBack: 'How many months back:',
  currentJobs: 'CURRENT JOBS',
};

/** Site parameter for the weekly job's months back (legacy L3578). */
export const SITE_PARAM_MONTHS_TO_REFRESH_WEEKLY = 'IND-MONTHS TO REFRESH WEEKLY';
/** Legacy L3579-3583: empty or "0" falls back to 3. */
export const DEFAULT_MONTHS_TO_REFRESH_WEEKLY = '3';

// ---------------------------------------------------------------------------
// Close gate (T6) — the same wording the PDM shell uses, so the two multi-tab shells read alike.
// ---------------------------------------------------------------------------

/** Names every tab the Unsaved-Changes modal's save would cover — but only when there is more than one
 * (user feedback): with a single dirty tab, which one it is is already obvious (it's the tab on screen),
 * so naming it is redundant; the list only earns its place once the save is about to cover more than the
 * one tab the user can see. When there's only one tab, omit "You have unsaved changes." since the modal
 * title already says "Unsaved Changes". */
export const unsavedChangesMessage = (tabNames: string[]): string =>
  tabNames.length > 1
    ? `You have unsaved changes in the following tabs:\n${tabNames.join(', ')}\nWould you like to save your changes before closing this page?`
    : `Would you like to save your changes before closing this page?`;

/** Escapes a plain string for the modal's `[innerHTML]` sink, keeping its line breaks. */
export const messageToHtml = (text: string): string =>
  `${text ?? ''}`
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/ {2,}/g, (run) => ' ' + '&nbsp;'.repeat(run.length - 1))
    .replace(/\n/g, '<br>');

/** Launch code → the option the page opens on (D-26): STP → Indicator Summaries, STPW → Worklists. */
export const launchProcessOption = (functionCode: MidasFunctions | string): ProcessOption =>
  functionCode === MidasFunctions.STP ? 'IndicatorSummaries' : 'Worklists';

export const launchQueueOption = (functionCode: MidasFunctions | string): QueueOption =>
  functionCode === MidasFunctions.STP ? 'RunTonight' : 'Worklists';
