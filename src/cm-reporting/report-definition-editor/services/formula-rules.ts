import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackFormulaAggregator } from 'projects/cm-midas-api/model/reporTrackFormulaAggregator';
import { ReporTrackSQLDataType } from 'projects/cm-midas-api/model/reporTrackSQLDataType';
import { schemaTableOf } from './data-source-rules';

/**
 * Formula library + builder rules (§6 Phase 10) — legacy `SQLReporting/FormulaBuilder.vb` and
 * `SQLReporting/FormulaLibrary.vb`, as pure functions. Legacy paths are relative to `grc-cm-application-midasplus`.
 *
 * A formula is persisted as TWO parallel strings (`ServerClasses.ReporTrack_Formula`):
 *  - `DisplayableFormulaCode` — what the user sees: fields as `[<display name>]`, functions as `Round(`, `Month(`, …;
 *  - `SQLFormulaCode` — the same expression with every field as `[<Schema.Table.Field->Hop>]` and every function as its
 *    SQL name (`FormulaFormat`, `:1670-1702`).
 * Legacy builds the second from the first by replacing each remembered display/SQL pair. Here each chip IS such a pair
 * (`FormulaToken`), so the two strings are the chips' two sides joined — the same result for anything legacy's
 * buttons can produce (the formula box is read-only in legacy, `:287`; only the buttons write to it).
 */

/** Maximum formula / combined-field length (`FormulaTextAdd`, `:1635-1668`). */
export const FORMULA_MAX_LENGTH = 500;
/** At most this many concatenated items in a combined field (`CombinedFieldValidate`, `:1116`). */
export const COMBINED_FIELD_MAX_ITEMS = 10;

export const FORMULA_TOO_LONG_MESSAGE = 'There is not enough room left in the formula.\nMaximum formula length is 500 characters.';
export const COMBINED_TOO_LONG_MESSAGE =
  'There is not enough room left in the combined field definition.\nMaximum combined field definition length is 500 characters.';
export const FORMULA_NAME_EMPTY_MESSAGE = 'Formula Name is empty.';
export const FORMULA_NAME_NOT_UNIQUE_MESSAGE =
  'This formula name already exists in the database.  Please enter a unique name for this formula.';
export const FORMULA_LOAD_FAILED_MESSAGE = 'Unable to Load Formula for Editing.';
export const FORMULA_LOCKED_MESSAGE = 'Formula currently locked by another user.';
export const FORMULA_DELETE_FAILED_MESSAGE = 'Delete could not complete successfully.  Formula may be being used by another user.';
export const NUMERIC_ONLY_MESSAGE = 'Numeric Values Only.';
export const COLLECTION_IN_COMBINED_MESSAGE = 'Collections cannot be used in a combined field.';

/** `ServerClasses.ReporTrack_GroupFormulaFunction` — `ReporTrack_FormulaAggregator.Aggregator` is this number. */
export enum GroupFormulaFunction {
  None = 0,
  AVG = 1,
  COUNT = 2,
  DAYOFWEEK = 3,
  MAX = 4,
  MIN = 5,
  MONTH = 6,
  NOW = 7,
  ROUND = 8,
  SUM = 9,
  TODAY = 10,
  WEEK = 11,
  YEAR = 12,
}

export type FormulaTokenKind = 'field' | 'function' | 'keyword' | 'operator' | 'number' | 'text' | 'raw';

/** One chip: its displayable text and its SQL text. */
export interface FormulaToken {
  kind: FormulaTokenKind;
  display: string;
  sql: string;
  /** Aggregator code a function contributes to `Aggregates` (grouped, CSQL reports only). */
  aggregator?: GroupFormulaFunction;
  /** A field's fully-qualified name, unbracketed (`Schema.Table.Field->Hop`) — the aggregate's `DataSourceName`. */
  fieldName?: string;
  /** `SCHEMA.TABLE`s this field needs in `Formula.DataSources` (root first); empty for a field loaded from storage. */
  sources?: string[];
  /** A field that came from the stored formula (its sources are the stored `DataSources`). */
  stored?: boolean;
}

/** A Functions-list entry (`FormulaBuilder_Load`, `:1255-1280`). */
export interface FormulaFunctionOption {
  /** The list text, e.g. `Round(fld,decpl)`. */
  label: string;
  /** Legacy's `Select Case` key (same as `label`). */
  key: string;
}

const ALWAYS_FUNCTIONS = ['DayOfWeek(fld)', 'Month(fld)', 'Round(fld,decpl)', 'Today', 'Now', 'Week(fld)', 'Year(fld)'];
const GROUPED_FUNCTIONS = ['Avg(fld)', 'Count(fld)', 'Max(fld)', 'Min(fld)', 'Sum(fld)'];
const DETAIL_FUNCTIONS = ['ElapsedTime(dfld1,tfld1,dfld2,tfld2)'];

/** The Functions list, in legacy order: grouped adds the five aggregates, detail adds ElapsedTime. */
export const formulaFunctions = (grouped: boolean): FormulaFunctionOption[] =>
  [...ALWAYS_FUNCTIONS, ...(grouped ? GROUPED_FUNCTIONS : DETAIL_FUNCTIONS)].map((label) => ({ label, key: label }));

/** The operator buttons (`FormulaButtons_Click`, `:1764`) — their text is what is inserted. */
export const FORMULA_OPERATORS = ['+', '-', '*', '/', '(', ')', ','] as const;

/** CSQL reports have an empty `ReportSQLType`; `KB` (and any other value) is the older report engine. */
const isCsql = (reportSqlType: string): boolean => !reportSqlType;

/**
 * A function chip — legacy `FunctionAdd` (`:1465-1570`). The SQL name depends on the report's SQL type, and on CSQL
 * reports each function carries an aggregator code.
 *
 * Deliberately faithful quirk: on a non-CSQL report legacy maps `Today` / `Now` through the patterns `Today\(\)` /
 * `Now\(\)`, which never match the `Today` / `Now` it inserted, so the SQL keeps `Today` / `Now` verbatim.
 */
export const functionToken = (key: string, reportSqlType: string): FormulaToken => {
  const csql = isCsql(reportSqlType);
  const fn = (display: string, csqlSql: string, otherSql: string, aggregator?: GroupFormulaFunction): FormulaToken => ({
    kind: 'function',
    display,
    sql: csql ? csqlSql : otherSql,
    aggregator: csql ? (aggregator ?? GroupFormulaFunction.None) : undefined,
  });
  switch (key) {
    case 'Round(fld,decpl)':
      return fn('Round(', 'ROUND(', 'ROUND(', GroupFormulaFunction.ROUND);
    case 'Month(fld)':
      return fn('Month(', 'MONTH(', 'MIDS_MONTH(', GroupFormulaFunction.MONTH);
    case 'Year(fld)':
      return fn('Year(', 'YEAR(', 'MIDS_YEAR(', GroupFormulaFunction.YEAR);
    case 'Avg(fld)':
      return fn('Avg(', 'AVG(', 'AVG(', GroupFormulaFunction.AVG);
    case 'Count(fld)':
      return fn('Count(', 'COUNT(', 'COUNT(', GroupFormulaFunction.COUNT);
    case 'Max(fld)':
      return fn('Max(', 'MAX(', 'MAX(', GroupFormulaFunction.MAX);
    case 'Min(fld)':
      return fn('Min(', 'MIN(', 'MIN(', GroupFormulaFunction.MIN);
    case 'Sum(fld)':
      return fn('Sum(', 'SUM(', 'SUM(', GroupFormulaFunction.SUM);
    case 'DayOfWeek(fld)':
      return fn('DayOfWeek(', 'DAYNAME(', 'SQL_FN_DAYNAME(', GroupFormulaFunction.DAYOFWEEK);
    // Week sets no aggregator in legacy; the (None) aggregate is still appended on a grouped CSQL formula.
    case 'Week(fld)':
      return fn('Week(', 'WEEK(', 'SQL_FN_WEEK(');
    case 'ElapsedTime(dfld1,tfld1,dfld2,tfld2)':
      return fn('ElapsedTime(', 'ELAPSED_TIME(', 'ELAPSED_TIME(');
    case 'Today':
      return { ...fn('Today', 'CURRENT_DATE', 'Today', GroupFormulaFunction.TODAY), kind: 'keyword' };
    case 'Now':
      return { ...fn('Now', 'CURRENT_TIME', 'Now', GroupFormulaFunction.NOW), kind: 'keyword' };
    default:
      return { kind: 'raw', display: key, sql: key };
  }
};

/** An operator / parenthesis / comma chip. */
export const operatorToken = (op: string): FormulaToken => ({ kind: 'operator', display: op, sql: op });

/** A `#` numeric literal chip. */
export const numberToken = (text: string): FormulaToken => ({ kind: 'number', display: text, sql: text });

/** A combined field's free-text item — inserted quoted (`txtFreeText_Validating`, `:1840-1856`). */
export const textToken = (text: string): FormulaToken => ({ kind: 'text', display: `"${text}"`, sql: `"${text}"` });

/**
 * `#` literal typing rule (`txtPound_KeyPress`, `:1805-1830`): digits with at most one `.`. Returns the message when
 * the entry cannot be committed, else `''`.
 */
export const numberEntryError = (text: string): string => {
  const value = (text ?? '').trim();
  if (!value) {
    return '';
  }
  if (value === '.') {
    return NUMERIC_ONLY_MESSAGE;
  }
  return /^\d*\.?\d*$/.test(value) ? '' : NUMERIC_ONLY_MESSAGE;
};

/**
 * A field chip from a field-tree pick — legacy `UseFieldPickerData` (`:1576-1633`). Display is every hop's display
 * name joined with a space (`GetSelectedFieldDisplayName`, `FieldPicker.vb:833-845`); the SQL side is
 * `Schema.Table.Field` followed by each further hop's field joined with `->` (`@` on a KB report,
 * `GetSelectFieldFQSQLName`, `FieldPicker.vb:993-1010`).
 */
export const fieldToken = (
  fields: readonly ReporTrackDataSourceField[],
  sourcePath: readonly ReporTrackDataSource[],
  reportSqlType: string
): FormulaToken => {
  const first = fields[0];
  const delimiter = reportSqlType === 'KB' ? '@' : '->';
  const name = `${first?.SQLSchema ?? ''}.${first?.SQLTable ?? ''}.${fields.map((f) => f?.SQLField ?? '').join(delimiter)}`;
  const display = fields
    .map((f) => f?.DisplayName ?? '')
    .join(' ')
    .trim();
  return {
    kind: 'field',
    display: `[${display}]`,
    sql: `[${name}]`,
    fieldName: name,
    sources: sourcePath.map(schemaTableOf),
  };
};

/** The two persisted strings of a formula-mode expression, plus legacy's ElapsedTime / Now rewrite (`:1695-1698`). */
export const buildFormulaCode = (tokens: readonly FormulaToken[]): { display: string; sql: string } => {
  const display = tokens.map((t) => t.display).join('');
  let sql = tokens.map((t) => t.sql).join('');
  const upper = sql.toUpperCase();
  if (upper.includes('NOW()') && (upper.includes('ELAPSEDTIME') || upper.includes('ELAPSED_TIME'))) {
    sql = sql.split('Now()').join('TO_TIME(Now(),\'HHMM24\')');
  }
  return { display, sql };
};

/** A combined field's two strings: items concatenated with `+` (`FormulaTextAdd` inserts the `+`, `:1646-1653`). */
export const buildCombinedCode = (items: readonly FormulaToken[]): { display: string; sql: string } => ({
  display: items.map((t) => t.display).join('+'),
  sql: items.map((t) => t.sql).join('+'),
});

/**
 * `Aggregates` for a grouped formula, in legacy's append order: each function (CSQL reports only) appends
 * `{Aggregator}`; each field fills the pending function's `DataSourceName`, or appends `{Aggregator: None,
 * DataSourceName}` when there is none (`:1565-1569`, `:1582-1593`). Legacy's off-by-one trailing empty slot is not
 * reproduced. The group-footer builder reads `DataSourceName` (`GetInputParmTypes^mmReporTrackFormula`).
 */
export const buildAggregates = (tokens: readonly FormulaToken[], reportSqlType: string): ReporTrackFormulaAggregator[] => {
  const aggregates: ReporTrackFormulaAggregator[] = [];
  tokens.forEach((token) => {
    if ((token.kind === 'function' || token.kind === 'keyword') && isCsql(reportSqlType)) {
      aggregates.push({ Aggregator: token.aggregator ?? GroupFormulaFunction.None, DataSourceName: undefined, dblValue: 0 });
    } else if (token.kind === 'field') {
      const last = aggregates[aggregates.length - 1];
      if (last && last.DataSourceName === undefined) {
        last.DataSourceName = token.fieldName;
      } else {
        aggregates.push({ Aggregator: GroupFormulaFunction.None, DataSourceName: token.fieldName, dblValue: 0 });
      }
    }
  });
  return aggregates;
};

/**
 * `Formula.DataSources` (`SCHEMA.TABLE` strings, `ServerCall.ConvertFormula`, `Reporting/ServerCall.vb:753-758`):
 * the stored list while any stored field chip remains (legacy only ever adds to it, and Clear empties it,
 * `:1717-1737`), plus every newly picked field's source path, unique, in order.
 */
export const buildFormulaSources = (tokens: readonly FormulaToken[], stored: readonly string[]): string[] => {
  const out: string[] = [];
  const add = (st: string): void => {
    if (st && !out.some((s) => s.toUpperCase() === st.toUpperCase())) {
      out.push(st);
    }
  };
  if (tokens.some((t) => t.kind === 'field' && t.stored)) {
    (stored ?? []).forEach(add);
  }
  tokens.filter((t) => t.kind === 'field' && !t.stored).forEach((t) => (t.sources ?? []).forEach(add));
  return out;
};

const countOf = (text: string, ch: string): number => text.split(ch).length - 1;

/**
 * Formula validation — legacy `FormulaValidate` (`:1133-1196`), messages verbatim.
 *
 * One deliberate reading of intent: legacy's last check looks for its SQL function names (`ROUND,MIDS_MONTH,…`) with
 * a case-sensitive `InStr` in the DISPLAY text (`Round(`, `Month(`), so in practice only an operator ever satisfies it
 * and `Month([Date of Birth])` is refused with "no operations or functions". Here a function chip satisfies it, as
 * the message says; `Today` skips the data-source check, as legacy's (equally case-sensitive) `TODAY` test intends.
 */
export const validateFormula = (tokens: readonly FormulaToken[], reportHasSources: boolean): string => {
  const { display } = buildFormulaCode(tokens);
  const operators = '+-/*';
  if (!display.length) {
    return 'Formula is empty.';
  }
  if (countOf(display, '(') !== countOf(display, ')')) {
    return 'Formula contains unmatched parenthesis.';
  }
  if (operators.includes(display.charAt(0))) {
    return 'An operator can\'t start the formula.';
  }
  if (operators.includes(display.charAt(display.length - 1))) {
    return 'A formula cannot end with an operator.\nOperators include the following: + - / *';
  }
  const hasToday = tokens.some((t) => t.kind === 'keyword' && t.display === 'Today');
  if (!hasToday && !reportHasSources) {
    return 'There are no database fields in this definition.';
  }
  if (hasToday || tokens.some((t) => t.kind === 'function' || t.kind === 'keyword')) {
    return '';
  }
  if ([...operators].some((op) => display.includes(op))) {
    return '';
  }
  return 'There are no operations or functions in this formula.';
};

/**
 * Combined field validation — legacy `CombinedFieldValidate` (`:1098-1131`). The leading / trailing `+` checks
 * cannot fire here (the `+` is inserted between items, never typed), so they are not repeated.
 */
export const validateCombined = (items: readonly FormulaToken[]): string => {
  if (!items.length) {
    return 'Combined field definition is empty.';
  }
  // Legacy counts `Split("+")` pieces, i.e. the items.
  if (items.length > COMBINED_FIELD_MAX_ITEMS) {
    return 'No more than 10 text items or fields can be concatenated.';
  }
  if (!items.some((t) => t.kind === 'field')) {
    return 'There are no database fields in this definition.';
  }
  return '';
};

/** Whether adding `text` would exceed the 500-character limit. */
export const exceedsLength = (current: string, added: string): boolean => current.length + added.length > FORMULA_MAX_LENGTH;

/** A collection field (display name ending `_COL`) cannot go into a combined field (`:1611-1614`). */
export const isCollectionField = (token: FormulaToken): boolean => /_COL$/i.test(token.display.replace(/^\[|\]$/g, ''));

/** A stored CSQL function name → its aggregator code (the reverse of `functionToken`). */
const SQL_AGGREGATOR: Readonly<Record<string, GroupFormulaFunction>> = {
  'ROUND(': GroupFormulaFunction.ROUND,
  'MONTH(': GroupFormulaFunction.MONTH,
  'YEAR(': GroupFormulaFunction.YEAR,
  'AVG(': GroupFormulaFunction.AVG,
  'COUNT(': GroupFormulaFunction.COUNT,
  'MAX(': GroupFormulaFunction.MAX,
  'MIN(': GroupFormulaFunction.MIN,
  'SUM(': GroupFormulaFunction.SUM,
  'DAYNAME(': GroupFormulaFunction.DAYOFWEEK,
};

const aggregatorForSql = (sqlText: string, reportSqlType: string): GroupFormulaFunction | undefined =>
  isCsql(reportSqlType) ? (SQL_AGGREGATOR[sqlText.toUpperCase()] ?? GroupFormulaFunction.None) : undefined;

/**
 * Parse a stored formula back into chips — legacy's edit load (`:1286-1436`, D-31: Edit opens with the STORED
 * expression). Fields pair `[…]`-for-`[…]` between the two strings and functions `\w+(`-for-`\w+(`; on a CSQL report
 * `Today` / `Now` pair with `CURRENT_DATE` / `CURRENT_TIME`. When the counts disagree legacy refuses the edit with
 * "Unable to Load Formula for Editing." — `null` here.
 */
export const parseFormula = (display: string, sql: string, reportSqlType: string): FormulaToken[] | null => {
  const shown = display ?? '';
  let stored = sql ?? '';
  if (!isCsql(reportSqlType)) {
    // 39576 — undo the ElapsedTime / Now rewrite before pairing (`:1357-1361`).
    stored = stored.split('TO_TIME(Now(),\'HHMM24\')').join('Now()');
  }
  const sqlFields = stored.match(/\[.*?\]/g) ?? [];
  const displayFields = shown.match(/\[.*?\]/g) ?? [];
  if (sqlFields.length !== displayFields.length) {
    return null;
  }
  const sqlRest = stored.replace(/\[.*?\]/g, '');
  const displayRest = shown.replace(/\[.*?\]/g, '');
  // Legacy's own check: `\w*\(` (functions AND bare parentheses) must count the same on both sides.
  if ((sqlRest.match(/\w*\(/g) ?? []).length !== (displayRest.match(/\w*\(/g) ?? []).length) {
    return null;
  }
  const sqlFunctions = sqlRest.match(/\w+\(/g) ?? [];
  const sqlKeywords = isCsql(reportSqlType) ? (sqlRest.match(/CURRENT_DATE|Today|CURRENT_TIME|Now/g) ?? []) : [];

  const tokens: FormulaToken[] = [];
  let fieldIndex = 0;
  let functionIndex = 0;
  let keywordIndex = 0;
  let i = 0;
  while (i < shown.length) {
    const rest = shown.slice(i);
    const field = /^\[.*?\]/.exec(rest);
    if (field) {
      const sqlText = sqlFields[fieldIndex++] ?? '';
      tokens.push({ kind: 'field', display: field[0], sql: sqlText, fieldName: sqlText.slice(1, -1), stored: true });
      i += field[0].length;
      continue;
    }
    const fn = /^\w+\(/.exec(rest);
    if (fn) {
      const sqlText = sqlFunctions[functionIndex++];
      if (sqlText === undefined) {
        return null;
      }
      tokens.push({ kind: 'function', display: fn[0], sql: sqlText, aggregator: aggregatorForSql(sqlText, reportSqlType) });
      i += fn[0].length;
      continue;
    }
    const keyword = /^(Today|Now)/.exec(rest);
    if (keyword) {
      let sqlText = keyword[0];
      if (isCsql(reportSqlType)) {
        sqlText = sqlKeywords[keywordIndex++];
        if (sqlText === undefined) {
          return null;
        }
      }
      tokens.push({
        kind: 'keyword',
        display: keyword[0],
        sql: sqlText,
        aggregator: isCsql(reportSqlType) ? (keyword[0] === 'Today' ? GroupFormulaFunction.TODAY : GroupFormulaFunction.NOW) : undefined,
      });
      i += keyword[0].length;
      continue;
    }
    const text = /^"[^"]*"/.exec(rest);
    if (text) {
      tokens.push({ kind: 'text', display: text[0], sql: text[0] });
      i += text[0].length;
      continue;
    }
    const num = /^\d*\.?\d+|^\d+\./.exec(rest);
    if (num) {
      tokens.push(numberToken(num[0]));
      i += num[0].length;
      continue;
    }
    const ch = rest.charAt(0);
    tokens.push((FORMULA_OPERATORS as readonly string[]).includes(ch) ? operatorToken(ch) : { kind: 'raw', display: ch, sql: ch });
    i += 1;
  }
  return tokens;
};

/** Parse a stored combined field (`[A]+"text"+[B]`) back into its items; `null` when the pairs disagree. */
export const parseCombined = (display: string, sql: string): FormulaToken[] | null => {
  const tokens = parseFormula(display, sql, '');
  if (!tokens) {
    return null;
  }
  return tokens.filter((t) => !(t.kind === 'operator' && t.display === '+'));
};

/** The builder's result-type choices (`cbResultDataType`, `:767`; grouped drops Combined Field, `:1279`). */
export const resultTypeOptions = (grouped: boolean): { key: ReporTrackSQLDataType; text: string }[] => [
  { key: ReporTrackSQLDataType.Date, text: 'Date' },
  { key: ReporTrackSQLDataType.Integer, text: 'Integer' },
  { key: ReporTrackSQLDataType.Numeric, text: 'Numeric' },
  { key: ReporTrackSQLDataType.String, text: 'String' },
  ...(grouped ? [] : [{ key: ReporTrackSQLDataType.CombinedField, text: 'Combined Field' }]),
];

/** Legacy's type label for the library details (`ResultDataType.ToString`). */
export const resultTypeLabel = (type: string): string => (type === 'CombinedField' ? 'Combined Field' : type || 'Numeric');

/**
 * Delete is allowed only when no report uses the formula (`SetFormulaDetails`, `FormulaLibrary.vb:1257-1263`):
 * the server's `FormulaUsedBy` (every saved report, `%OnOpen` → `GetReportsForFormulas^mmReporTrackFormula`), plus
 * the definition being edited, which may not be saved yet.
 */
export const canDeleteFormula = (formula: ReporTrackFormula, usedByCurrentReport: boolean): boolean =>
  !usedByCurrentReport && !(formula?.FormulaUsedBy ?? '').trim();

/** Library sort (A→Z / Z→A) by display name, case-insensitive. */
export const sortFormulas = (formulas: readonly ReporTrackFormula[], ascending: boolean): ReporTrackFormula[] =>
  [...(formulas ?? [])].sort((a, b) => {
    const cmp = (a.DisplayName ?? '').localeCompare(b.DisplayName ?? '', undefined, { sensitivity: 'base' });
    return ascending ? cmp : -cmp;
  });

/**
 * The save payload — legacy `ServerCall.ConvertFormula(Formula)` (`Reporting/ServerCall.vb:734-772`): every member
 * except `Name` (commented out in legacy) and `FormulaUsedBy` (read-only, transient). Unsurfaced members
 * (`CSQLFormulaCode`, `RoutineName`) are echoed from the loaded formula; `LockID` is echoed so the server releases the
 * edit lock (`FormulaSet^mmReporTrackFormula` → `Unlock^mmLock(inptFormobj.LockID)`).
 */
export const buildFormulaPayload = (loaded: ReporTrackFormula | null, values: Partial<ReporTrackFormula>): ReporTrackFormula => {
  const base: ReporTrackFormula = loaded ? { ...loaded } : { OID: 0, LockID: 0 };
  const payload: ReporTrackFormula = { ...base, ...values };
  delete payload.Name;
  delete payload.FormulaUsedBy;
  delete payload.Message;
  delete payload.LockMessage;
  return payload;
};
