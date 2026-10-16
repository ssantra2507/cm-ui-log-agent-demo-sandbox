import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { fieldSqlDataType, SqlDataType } from './canvas-rules';
import { schemaTableOf } from './data-source-rules';

/**
 * Field options — legacy's Fields-list right-click menus (`SQLReporting/FieldPicker.vb`: `cmnuField` / `cmnuStrField`
 * `:179-354`, `cmnuField_Popup` `:848-935`, handlers `:731-832`, keys `:937-975`, names `:976-1010`). The web opens the
 * same menu from a ⚙ button on the field row (no right-click in the product). Each option places the field with a
 * `RightClickCode` that the report server evaluates (`MIDS_NTH` / `MIDS_NORD` / `MIDS_AGG` / `MIDSTRIM`) and a
 * `RightClickSourceSchemaTable` it is evaluated against. Pure functions.
 */

/** First / Nth / Last — the ordinal argument legacy writes: `"1"`, the typed number, or `"L"`. */
export type FieldOptionOrdinal = 'first' | 'nth' | 'last';

/** The aggregate functions, by legacy's code (`mnuAggFunction_Clicked`, `:775-800`). */
export type FieldAggregate = 'COUNT' | 'DISTINCT_COUNT' | 'AVG' | 'MEDIAN' | 'SDEV' | 'SUM' | 'VARIANCE';

/** One menu choice. */
export type FieldOption =
  | { kind: 'occurring'; ordinal: FieldOptionOrdinal }
  | { kind: 'ordered'; ordinal: FieldOptionOrdinal }
  | { kind: 'aggregate'; aggregate: FieldAggregate }
  | { kind: 'trim'; side: 'L' | 'R' };

const ORDINAL_CODES: Record<FieldOptionOrdinal, string> = { first: '1', nth: 'N', last: 'L' };

/** Legacy menu text and order (`:187-292`); the last five need a numeric, non-FK field. */
const AGGREGATES: { code: FieldAggregate; text: string; numericOnly: boolean }[] = [
  { code: 'COUNT', text: 'Count', numericOnly: false },
  { code: 'DISTINCT_COUNT', text: 'Distinct Count', numericOnly: false },
  { code: 'AVG', text: 'Average', numericOnly: true },
  { code: 'MEDIAN', text: 'Median', numericOnly: true },
  { code: 'SDEV', text: 'Standard Deviation', numericOnly: true },
  { code: 'SUM', text: 'Sum', numericOnly: true },
  { code: 'VARIANCE', text: 'Variance', numericOnly: true },
];

/** Menu key ⇄ option. */
export const fieldOptionKey = (option: FieldOption): string => {
  switch (option.kind) {
    case 'occurring':
      return `occ:${ORDINAL_CODES[option.ordinal]}`;
    case 'ordered':
      return `ord:${ORDINAL_CODES[option.ordinal]}`;
    case 'aggregate':
      return `agg:${option.aggregate}`;
    case 'trim':
      return `trim:${option.side}`;
  }
};

export const fieldOptionFromKey = (key: string): FieldOption | null => {
  const [kind, value] = (key ?? '').split(':');
  const ordinal = (Object.keys(ORDINAL_CODES) as FieldOptionOrdinal[]).find((o) => ORDINAL_CODES[o] === value);
  switch (kind) {
    case 'occ':
      return ordinal ? { kind: 'occurring', ordinal } : null;
    case 'ord':
      return ordinal ? { kind: 'ordered', ordinal } : null;
    case 'agg':
      return AGGREGATES.some((a) => a.code === value) ? { kind: 'aggregate', aggregate: value as FieldAggregate } : null;
    case 'trim':
      return value === 'L' || value === 'R' ? { kind: 'trim', side: value } : null;
    default:
      return null;
  }
};

/** Where the menu is opened: the field, the sources from the root down to its table, and the active band. */
export interface FieldOptionContext {
  field: ReporTrackDataSourceField;
  sourcePath: readonly ReporTrackDataSource[];
  sectionName: string;
}

const isStringField = (field: ReporTrackDataSourceField): boolean =>
  fieldSqlDataType(field?.SQLDataType ?? '') === SqlDataType.StringValue;

/**
 * The grouped menu for one field (Alloy menus have no submenus, so legacy's "Aggregate ▶" is a heading group).
 * - Top-level table (`RightClickOK = node.Parent IsNot Nothing`, `:584`): String fields get Trim only, others nothing
 *   (`:628-637`).
 * - Child table: nothing for a primary key (`:890`); Occurring, Ordered By, Aggregate and — String fields only — Trim.
 * - Aggregate: hidden in Grand Total and group footers (`ReporTrack.vb:6532`); Count / Distinct Count only for an FK,
 *   Date, Moment or String field (`:908-935`). Unlike legacy's early exit there, the PK and String checks still apply.
 * An empty list means the field gets no ⚙ button.
 */
export const fieldOptionMenu = (ctx: FieldOptionContext): ISymplContextualMenuItem[] => {
  const field = ctx?.field;
  if (!field) {
    return [];
  }
  const textField = isStringField(field);
  const trim: ISymplContextualMenuItem[] = textField
    ? [
        { key: 'hdr-trim', text: 'Trim', isHeader: true },
        { key: fieldOptionKey({ kind: 'trim', side: 'L' }), text: 'Trim From Left...' },
        { key: fieldOptionKey({ kind: 'trim', side: 'R' }), text: 'Trim From Right...' },
      ]
    : [];
  const isChild = (ctx.sourcePath?.length ?? 0) > 1;
  if (!isChild) {
    return trim;
  }
  if (field.PrimaryKey) {
    return [];
  }
  const items: ISymplContextualMenuItem[] = [
    { key: 'hdr-occurring', text: 'Occurring', isHeader: true },
    { key: fieldOptionKey({ kind: 'occurring', ordinal: 'first' }), text: 'First Occurring' },
    { key: fieldOptionKey({ kind: 'occurring', ordinal: 'nth' }), text: '<Nth> Occurring...' },
    { key: fieldOptionKey({ kind: 'occurring', ordinal: 'last' }), text: 'Last Occurring' },
    { key: 'hdr-ordered', text: 'Ordered By', isHeader: true },
    { key: fieldOptionKey({ kind: 'ordered', ordinal: 'first' }), text: 'First Ordered By...' },
    { key: fieldOptionKey({ kind: 'ordered', ordinal: 'nth' }), text: '<Nth> Ordered By...' },
    { key: fieldOptionKey({ kind: 'ordered', ordinal: 'last' }), text: 'Last Ordered By...' },
  ];
  const section = ctx.sectionName ?? '';
  const showAggregates = !(section.includes('(Footer)') || section.includes('Grand Total'));
  if (showAggregates) {
    const type = fieldSqlDataType(field.SQLDataType ?? '');
    const countsOnly =
      !!field.ForeignKeyTo || type === SqlDataType.Date || type === SqlDataType.Moment || type === SqlDataType.StringValue;
    items.push(
      { key: 'hdr-aggregate', text: 'Aggregate', isHeader: true },
      ...AGGREGATES.filter((a) => !countsOnly || !a.numericOnly).map((a) => ({
        key: fieldOptionKey({ kind: 'aggregate', aggregate: a.code }),
        text: a.text,
      }))
    );
  }
  return [...items, ...trim];
};

/**
 * `GetSelectFieldFQSQLName` (`:993-1010`): `Schema.Table.` of the base field, then every hop's SQL field joined with
 * `@` for a KB report or `->` otherwise.
 */
export const fieldOptionFieldName = (fields: readonly ReporTrackDataSourceField[], reportSqlType: string): string => {
  const first = fields?.[0];
  if (!first) {
    return '';
  }
  const delimiter = reportSqlType === 'KB' ? '@' : '->';
  return `${first.SQLSchema ?? ''}.${first.SQLTable ?? ''}.${fields.map((f) => f?.SQLField ?? '').join(delimiter)}`;
};

/**
 * `GetKeystring` (`:968-974`): the parent table's first three `PrimaryKeys`, each `""` when missing — the parent is the
 * table above the field's own one in the tree (`GetKeys`, `:937-952`).
 */
export const parentKeyString = (sourcePath: readonly ReporTrackDataSource[]): string => {
  const parent = (sourcePath?.length ?? 0) > 1 ? sourcePath[sourcePath.length - 2] : null;
  const keys = parent?.PrimaryKeys ?? [];
  return [0, 1, 2].map((i) => (keys[i] ? keys[i] : '""')).join(',');
};

/**
 * "Ordered By" field — `FieldSelectionDialog.GetSelectFieldFQSQLName` (`:629-642`): the first hop's table, then every
 * hop's SQL field joined with `->` (always `->`, also for KB).
 */
export const orderedByFieldName = (chain: readonly ReporTrackDataSourceField[]): string =>
  chain?.length ? `${chain[0].SQLTable ?? ''}.${chain.map((f) => f?.SQLField ?? '').join('->')}` : '';

/** What the user supplied through the option's prompts. */
export interface FieldOptionInputs {
  /** Nth / Trim count (digits). */
  n?: string;
  /** Ordered By field (`orderedByFieldName`). */
  orderedBy?: string;
}

/** The code and its evaluation table for a picked field and option. */
export interface FieldOptionCode {
  rightClickCode: string;
  rightClickSourceSchemaTable: string;
}

/**
 * Build the option code — legacy `RClickChoose_Click` / `RClickChooseOrdered_Click` / `mnuAggFunction_Clicked` /
 * `RClickStrChoose_Click` (`:731-832`):
 * - `MIDS_NTH('<fq>',"1|n|L",pk1,pk2,pk3)`
 * - `MIDS_NORD('<fq>',"<orderedBy>","1|n|L",pk1,pk2,pk3)`
 * - `MIDS_AGG('<fq>',"<FN>",pk1,pk2,pk3)`
 * - `MIDSTRIM(<fq>,"<n>","L|R")` (field not quoted)
 * The source table is the parent for the first three (`HandleFieldSelection`, `:670-673`) and the field's own table for
 * Trim (`:823-826`). Returns null when a required input is missing.
 */
export const buildFieldOptionCode = (
  option: FieldOption,
  fields: readonly ReporTrackDataSourceField[],
  sourcePath: readonly ReporTrackDataSource[],
  reportSqlType: string,
  inputs: FieldOptionInputs = {}
): FieldOptionCode | null => {
  const fq = fieldOptionFieldName(fields, reportSqlType);
  if (!fq) {
    return null;
  }
  const keys = parentKeyString(sourcePath);
  const own = sourcePath?.length ? schemaTableOf(sourcePath[sourcePath.length - 1]) : '';
  const parent = (sourcePath?.length ?? 0) > 1 ? schemaTableOf(sourcePath[sourcePath.length - 2]) : '';
  const ordinal = (o: FieldOptionOrdinal): string | null =>
    o === 'nth' ? (/^\d+$/.test(inputs.n ?? '') ? inputs.n : null) : ORDINAL_CODES[o];
  switch (option.kind) {
    case 'occurring': {
      const n = ordinal(option.ordinal);
      return n ? { rightClickCode: `MIDS_NTH('${fq}',"${n}",${keys})`, rightClickSourceSchemaTable: parent } : null;
    }
    case 'ordered': {
      const n = ordinal(option.ordinal);
      return n && inputs.orderedBy
        ? { rightClickCode: `MIDS_NORD('${fq}',"${inputs.orderedBy}","${n}",${keys})`, rightClickSourceSchemaTable: parent }
        : null;
    }
    case 'aggregate':
      return { rightClickCode: `MIDS_AGG('${fq}',"${option.aggregate}",${keys})`, rightClickSourceSchemaTable: parent };
    case 'trim':
      return /^\d+$/.test(inputs.n ?? '')
        ? { rightClickCode: `MIDSTRIM(${fq},"${inputs.n}","${option.side}")`, rightClickSourceSchemaTable: own }
        : null;
  }
};

/** Legacy refuses Trim on a non-String last hop (`RClickStrChoose_Click`, `:806-810`). */
export const TRIM_NEEDS_STRING_MESSAGE = 'Selected field must be a character string for Trim function.';

/** True when the last hop of a pick can be trimmed. */
export const canTrim = (fields: readonly ReporTrackDataSourceField[]): boolean =>
  !!fields?.length && isStringField(fields[fields.length - 1]);
