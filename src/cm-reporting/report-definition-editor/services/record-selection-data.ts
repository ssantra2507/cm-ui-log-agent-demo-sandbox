/**
 * Record selection (criteria) — the legacy value domains (Phase 0 spike 0.3, plus the criterion literals spike
 * 0.2 owns). Read from legacy, never from the React prototype. Legacy paths are relative to
 * `grc-cm-application-midasplus`.
 */

/**
 * `ReporTrack_Operator` — **14 members** (`Globals/ServerClasses.vb:13408-13424`), persisted **by NAME**, not by
 * number: written `rp.[Operator] = rptemp.[Operator].ToString` (`Reporting/ServerCall.vb:996`), read back with
 * `[Enum].Parse` (`:943`), stored as `%String(MAXLEN = 15)` in IRIS. The modern mirror adds a 15th,
 * `ParameterGroup` (`Midas.Models/Server/ServerClasses.vb:13802-13818`), which is not a user-facing operator — the
 * numbering diverges between the two files, which is exactly why this map is keyed by name.
 *
 * Legacy's combo lists all 14 in enum order and filters none by data type (`SQLReporting/SelectionCriteria.vb:
 * 812-829`); data type changes only the VALUE control (`:500-531`, `:566-718`). The design captures show 12 —
 * `IsNotLike` and `NotInList` are the two they lack. D-9 resolved (user, 2026-09-28): the authoring select offers
 * all 14, in legacy's order.
 */
export const REPORT_OPERATORS = [
  'Between',
  'EqualTo',
  'GreaterThan',
  'InList',
  'LessThan',
  'IsLike',
  'IsEntered',
  'IsNotEntered',
  'IsNotLike',
  'NotBetween',
  'NotEqualTo',
  'NotGreaterThan',
  'NotInList',
  'NotLessThan',
] as const;

/** One persisted operator name. */
export type ReportOperator = (typeof REPORT_OPERATORS)[number];

/** The two operators legacy has and the design capture does not (spike 0.3 → D-9). */
export const OPERATORS_ABSENT_FROM_DESIGN: readonly ReportOperator[] = ['IsNotLike', 'NotInList'];

/** Operators that take no value (`SelectionCriteria.vb:483-491`). */
export const VALUELESS_OPERATORS: readonly ReportOperator[] = ['IsEntered', 'IsNotEntered'];

/** Operators that take two values. */
export const RANGE_OPERATORS: readonly ReportOperator[] = ['Between', 'NotBetween'];

/** Operators that take a value LIST (`PredicateValues[]` as `DictTerm[]`, plus `PredicateValuesIsCode`). */
export const LIST_OPERATORS: readonly ReportOperator[] = ['InList', 'NotInList'];

/**
 * Facility / organisation criteria must use one of these (`Reporting/ReporTrackReport.vb:340`, `:356`) — the
 * same rule the WebAPI enforces at save (`ReporTrackDefinitionRules.ParameterRestrictionCheck`).
 */
export const FACILITY_RESTRICTION_OPERATORS: readonly ReportOperator[] = ['EqualTo', 'InList'];

/**
 * Display label for a stored operator name. The capture renders the select as `EqualTo` and the chip as
 * `Equal to` — two label forms for one enum; only the NAME persists, so a label is derived, never stored.
 */
export const operatorLabel = (operator: string): string =>
  (operator ?? '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/^./, (first) => first.toUpperCase());

/** True for a name legacy's enum declares. An unknown stored name is still echoed — never rewritten. */
export const isKnownOperator = (operator: string): operator is ReportOperator =>
  (REPORT_OPERATORS as readonly string[]).includes(operator);

/**
 * `ReportParameter.LogicalJoin` — `"AND"` / `"OR"`, default `"AND"` (`Reporting/ReportParameter.vb:34`; IRIS
 * MAXLEN 3). It joins a criterion to its **next sibling** (`SQLReporting/ParameterGrouping.vb:396-414`).
 */
export const LogicalJoin = {
  And: 'AND',
  Or: 'OR',
} as const;

/**
 * `ReportParameter.ParameterType` — `ReporTrack_ParameterType` (`ServerClasses.vb:13432-13437`), persisted by
 * NAME (`ServerCall.vb:997`). A group is itself a parameter of type `ParameterGroup`; its members point at it
 * through `ContainerParameterOID` (`ServerCall.vb:1140-1141`, `:1276-1277`). This is the nesting §3.4 C-3 / D-28
 * turn on: whatever the authoring UI allows, a stored group must load and echo unchanged.
 */
export const ParameterType = {
  Data: 'Data',
  Formula: 'Formula',
  Indicator: 'Indicator',
  ParameterGroup: 'ParameterGroup',
} as const;

/**
 * Legacy's date shortcut grammar (`ControlFunctions/validate.vb:655-850`, `ValidateField.DateField`): input is
 * upper-cased, a bare leading `+`/`-` gets `T` prepended (`:687`), `T` = today (`:722-723`), `T+n` / `T-n` =
 * today ± n days (`:725-735`), and the result is converted **immediately** to `M/d/yyyy` (`:843`) — so a
 * design-time entry is saved as an absolute date. (The persisted relative form `T±n` / `M±n` exists only for
 * scheduled reports with `DatesRelative`, rewritten server-side — `mac/mmReporTrack.MAC:741-771`.)
 *
 * Returns `null` when `value` is not a shortcut, so the caller keeps the user's text as typed.
 */
export const resolveDateShortcut = (value: string, today: Date = new Date()): string | null => {
  let text = (value ?? '').trim().toUpperCase();
  if (!text) {
    return null;
  }
  if (text.startsWith('+') || text.startsWith('-')) {
    text = `T${text}`;
  }
  const match = /^T(?:([+-])(\d+))?$/.exec(text);
  if (!match) {
    return null;
  }
  const offset = match[1] ? Number(match[2]) * (match[1] === '-' ? -1 : 1) : 0;
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
};
