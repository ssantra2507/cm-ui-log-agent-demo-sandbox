import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackLinkInfo } from 'projects/cm-midas-api/model/reporTrackLinkInfo';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { JoinType, ReportItemType } from './report-canvas-data';
import { ParameterType } from './record-selection-data';

/**
 * Data sources (§6 Phase 3) — legacy's client-side rules, ported. Legacy paths are relative to
 * `grc-cm-application-midasplus`. None of this is presentation: each function is a rule the WinForms CLIENT enforced,
 * so it arrives in the web only if it is ported.
 */

/** `SCHEMA.TABLE` — how legacy identifies a source (`ReporTrack.vb:8820`). Never a synthetic id. */
export const schemaTableOf = (ds: Pick<ReporTrackDataSource, 'SQLSchema' | 'SQLTableName'>): string =>
  `${ds?.SQLSchema ?? ''}.${ds?.SQLTableName ?? ''}`;

/** Same source? `AddUnique` compares SQLTableName + SQLSchema (`Reporting/DataSource.vb:263-284`). */
export const sameSource = (a: ReporTrackDataSource, b: ReporTrackDataSource): boolean =>
  !!a && !!b && a.SQLSchema === b.SQLSchema && a.SQLTableName === b.SQLTableName;

/** True for the inner join literal. A missing value is legacy's default, `"equi"` (`DataSource.vb:33`). */
export const isInnerJoin = (ds: ReporTrackDataSource): boolean => (ds?.JoinType ?? JoinType.Inner) !== JoinType.Outer;

/**
 * Add a chosen source to `Report.DataSources` — `AddUnique`: a duplicate is dropped silently (no message in
 * legacy). The collection is `New DataSourceCollection(True)` (`ReporTrackReport.vb:19`), whose `Add` stores a copy
 * with an EMPTY `ChildDataSources` (`DataSource.vb:143-146`): the persisted list is flat, the tree lives elsewhere.
 *
 * @returns the new list, or the same list when the source was already present
 */
export const addDataSource = (current: ReporTrackDataSource[], ds: ReporTrackDataSource): ReporTrackDataSource[] => {
  const list = current ?? [];
  if (!ds || list.some((existing) => sameSource(existing, ds))) {
    return list;
  }
  return [...list, { ...ds, ChildDataSources: [], JoinType: ds.JoinType ?? JoinType.Inner }];
};

/**
 * Toggle one source inner ⇄ outer — `lvwDataSources.ItemActivate` (`ReporTrack.vb:5345-5381`). At most ONE source
 * is outer: making one outer resets every other to `"equi"`. No message in legacy. (The React prototype's
 * "at least one inner" auto-flip is not legacy and is not ported.)
 */
export const toggleJoin = (current: ReporTrackDataSource[], index: number): ReporTrackDataSource[] => {
  const list = current ?? [];
  const target = list[index];
  if (!target) {
    return list;
  }
  const makeOuter = isInnerJoin(target);
  return list.map((ds, i) => {
    if (i === index) {
      return { ...ds, JoinType: makeOuter ? JoinType.Outer : JoinType.Inner };
    }
    return makeOuter ? { ...ds, JoinType: JoinType.Inner } : ds;
  });
};

/** `SCHEMA.TABLE.FIELD` (or a legacy two-part `TABLE.FIELD`, schema `M` — `ServerCall.vb:848-855`) → `SCHEMA.TABLE`. */
export const schemaTableOfField = (fullyQualified: string): string => {
  const pieces = (fullyQualified ?? '').split('.');
  if (pieces.length >= 3) {
    return `${pieces[0]}.${pieces[1]}`;
  }
  if (pieces.length === 2) {
    return `M.${pieces[0]}`;
  }
  return '';
};

/** Formula OID → the `SCHEMA.TABLE`s it reads (`ReporTrack_Formula.DataSources`). */
export type FormulaSourceMap = ReadonlyMap<number, readonly string[]>;

/**
 * `ReportItem.RootSchemaTables` (`Reporting/ReportItem.vb:206-257`): SQL-data fields and sections root at their
 * first `SourceData` entry — or at `RightClickSourceSchemaTable` when a right-click operation is applied; formula
 * fields at their formula's data sources. Everything else has no root.
 */
export const itemRootSchemaTables = (item: ReporTrackReportItem, formulas: FormulaSourceMap): string[] => {
  const fromSourceData = (): string[] => {
    if (item.RightClickCode) {
      return [item.RightClickSourceSchemaTable ?? ''];
    }
    const first = item.SourceData?.[0];
    return first ? [schemaTableOfField(first)] : [];
  };
  switch (item?.Type) {
    case ReportItemType.FormulaField:
      return [...(formulas.get(item.FormulaOID ?? 0) ?? [])];
    case ReportItemType.SqlDataField:
      return fromSourceData();
    case ReportItemType.Section:
      if (item.FormulaOID) {
        return [...(formulas.get(item.FormulaOID) ?? [])];
      }
      return item.SourceData?.length ? fromSourceData() : [];
    default:
      return [];
  }
};

/**
 * `ReportParameter.RootSchemaTables` (`Reporting/ReportParameter.vb:173-196`): a Data criterion roots at its first
 * `DataSourceFields` entry. Legacy never sets `ParameterType = Formula` (a formula criterion stays `Data` and carries
 * `FormulaOID`), so a formula-backed criterion is resolved through its formula here.
 */
export const parameterRootSchemaTables = (parameter: ReporTrackReportParameter, formulas: FormulaSourceMap): string[] => {
  if (!parameter || parameter.ParameterType === ParameterType.ParameterGroup || parameter.ParameterType === ParameterType.Indicator) {
    return [];
  }
  if (parameter.FormulaOID) {
    return [...(formulas.get(parameter.FormulaOID) ?? [])];
  }
  const first = parameter.DataSourceFields?.[0];
  return first ? [schemaTableOfField(first)] : [];
};

/** The formula OIDs the in-use check needs resolved before it can run. */
export const formulaOidsReferenced = (report: ReporTrackReport): number[] => {
  const oids = new Set<number>();
  (report?.ReportItems ?? []).forEach((item) => item?.FormulaOID && oids.add(item.FormulaOID));
  (report?.Parameters ?? []).forEach((parameter) => parameter?.FormulaOID && oids.add(parameter.FormulaOID));
  return [...oids];
};

/**
 * The column collection names (upper-cased, `_COL` suffix included) already placed in this definition —
 * the Formula Library's "used by this report/document" gate for a collection row, same idea as
 * `formulaOidsReferenced` for a formula. A collection has no OID of its own on the placed item (unlike a
 * formula's `FormulaOID`), so it is matched by name instead: every placed item carries `HasCollection: true`
 * (`canvas-rules.ts` `placeField`, `document-items.ts`'s equivalent) and its own `DisplayName` is the
 * collection's name.
 */
export const collectionNamesReferenced = (report: ReporTrackReport): string[] => {
  const names = new Set<string>();
  (report?.ReportItems ?? []).forEach((item) => {
    if (item?.HasCollection && item.DisplayName) {
      names.add(item.DisplayName.toUpperCase());
    }
  });
  return [...names];
};

/**
 * Why a source cannot be removed, or `''` when it can. Two legacy checks, in legacy's order (`btnRemove_Click`,
 * `ReporTrack.vb:5383-5467`):
 *  1. a child of it is still listed → "Remove the following table(s) first:" + the children's names;
 *  2. `DSOKToRemove` (`:8810-8883`) → the sections, fields and criteria that use it. Legacy BLOCKS; it never deletes
 *     them for you. Its missing line break after "Selection Criteria" (`:8864`) is kept verbatim.
 *
 * @param children the source's own `ChildDataSources`, from the loaded tree (not the flat persisted copy)
 */
export const removalBlocker = (
  report: ReporTrackReport,
  ds: ReporTrackDataSource,
  children: readonly ReporTrackDataSource[],
  formulas: FormulaSourceMap
): string => {
  const listed = report?.DataSources ?? [];
  const listedChildren = (children ?? []).filter((child) => listed.some((l) => l.DisplayName === child.DisplayName));
  if (listedChildren.length) {
    return `Remove the following table(s) first:\n\n${listedChildren.map((child) => `${child.DisplayName}\n`).join('')}`;
  }

  const target = schemaTableOf(ds);
  const items = (report?.ReportItems ?? []).filter((item) => itemRootSchemaTables(item, formulas).includes(target));
  const parameters = (report?.Parameters ?? []).filter((p) => parameterRootSchemaTables(p, formulas).includes(target));
  if (!items.length && !parameters.length) {
    return '';
  }

  let message = 'Selected data source in use.\nRemove the following from the report before deleting this data source.\n';
  const sections = items.filter((item) => item.Type === ReportItemType.Section);
  if (sections.length) {
    message += 'Sections (Order By)\n' + sections.map((item) => `-${item.SectionName ?? ''}\n`).join('');
  }
  const fields = items.filter(
    (item) => item.Type === ReportItemType.SqlDataField || item.Type === ReportItemType.FormulaField
  );
  if (fields.length) {
    message += 'Fields\n' + fields.map((item) => `---${item.DisplayName ?? ''}\n`).join('');
  }
  if (parameters.length) {
    message += 'Selection Criteria' + parameters.map((p) => `---${p.DisplayName ?? ''}\n`).join('');
  }
  return message;
};

/** A link belongs to a source when either end names its TABLE — `AssociateDSWithLinks` (schema is not compared). */
export const linkTouchesSource = (link: ReporTrackLinkInfo, ds: ReporTrackDataSource): boolean =>
  !!link && !!ds && (link.SQLTableFrom === ds.SQLTableName || link.SQLTableTo === ds.SQLTableName);

/**
 * Remove a source that passed `removalBlocker` — its links go with it, then the source itself, found by display name
 * (`ReporTrack.vb:5435-5446`).
 */
export const removeDataSource = (report: ReporTrackReport, ds: ReporTrackDataSource): ReporTrackReport => ({
  ...report,
  LinkInfo: (report?.LinkInfo ?? []).filter((link) => !linkTouchesSource(link, ds)),
  DataSources: (report?.DataSources ?? []).filter((existing) => existing.DisplayName !== ds.DisplayName),
});

/**
 * The root sources legacy lists in the field tree — whole-number Fileman files only (`FieldPicker.vb:552`,
 * `FilemanFileNumber Mod 1 = 0`); sub-files appear under their parent, never at the root.
 */
export const isRootSource = (ds: ReporTrackDataSource): boolean => Number.isInteger(Number(ds?.FilemanFileNumber ?? 0));
