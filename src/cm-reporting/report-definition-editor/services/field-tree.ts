import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { schemaTableOf } from './data-source-rules';

/**
 * Field navigation (§6 Phase 6) — legacy `SQLReporting/FieldPicker.vb` + `FieldSelectionDialog.vb`, as pure functions.
 * Legacy paths are relative to `grc-cm-application-midasplus`.
 */

/** A picked field: the hop chain (base field first, then each traversal step) — legacy `SelectedDataSourceFields`. */
export interface FieldPick {
  /** The source the base field belongs to (a root source or a subtable). */
  source: ReporTrackDataSource;
  /** The sources from the root down to `source` (inclusive) — every one must be added to `Report.DataSources`. */
  sourcePath: ReporTrackDataSource[];
  /** One entry per hop; `[0]` is the field picked in the tree, the rest are traversal steps. */
  fields: ReporTrackDataSourceField[];
}

/**
 * `Schema.Table.Field` for one hop — what legacy writes into `ReportItem.SourceData` / `ReportParameter.DataSourceFields`
 * (`Reporting/ServerCall.vb:911-916`, `:1005-1009`; `Reporting/DataSourceField.vb:49-53`).
 */
export const fieldKey = (field: ReporTrackDataSourceField): string =>
  `${field?.SQLSchema ?? ''}.${field?.SQLTable ?? ''}.${field?.SQLField ?? ''}`;

/** The persisted hop strings of a pick. */
export const pickKeys = (pick: FieldPick): string[] => (pick?.fields ?? []).map(fieldKey);

/** Display name — every hop's display name joined with a space (`FieldPicker.vb:833-845`). */
export const pickDisplayName = (pick: FieldPick): string =>
  (pick?.fields ?? [])
    .map((field) => field?.DisplayName ?? '')
    .join(' ')
    .trim();

/**
 * A field opens the traversal dialog when it points at another table and is not a primary key (`FieldPicker.vb:655-667`).
 */
export const isTraversable = (field: ReporTrackDataSourceField): boolean => !!field?.ForeignKeyTo && !field?.PrimaryKey;

/** Legacy's traversal depth: "Select From:" / "Field:" / "Field 2:" — three levels (`FieldSelectionDialog.vb:170-189`). */
export const MAX_TRAVERSAL_LEVELS = 3;

/** Shown when the user picks a traversable field at the third level (`FieldSelectionDialog.vb:559-563`). */
export const THIRD_LEVEL_TRAVERSAL_WARNING =
  'You have selected a traverse (a module or a Dictionary) in the third-level field. From this level, ReporTrack ' +
  'cannot translate data into alphanumeric terms. You may not get the results you expect.';

/** One row of the global flat search. */
export interface FieldSearchResult {
  source: ReporTrackDataSource;
  sourcePath: ReporTrackDataSource[];
  field: ReporTrackDataSourceField;
  /** The source names from the root, joined — the result's breadcrumb. */
  breadcrumb: string;
}

/** Every field of every source, recursively — the navigator's flat "Search all fields…" (§6 Phase 6). */
export const flattenFields = (roots: readonly ReporTrackDataSource[]): FieldSearchResult[] => {
  const results: FieldSearchResult[] = [];
  const walk = (ds: ReporTrackDataSource, path: ReporTrackDataSource[]): void => {
    const here = [...path, ds];
    const breadcrumb = here.map((s) => s.DisplayName ?? schemaTableOf(s)).join(' › ');
    (ds.Fields ?? []).forEach((field) => results.push({ source: ds, sourcePath: here, field, breadcrumb }));
    (ds.ChildDataSources ?? []).forEach((child) => walk(child, here));
  };
  (roots ?? []).forEach((root) => walk(root, []));
  return results;
};

/** Case-insensitive display-name match. */
export const searchFields = (roots: readonly ReporTrackDataSource[], term: string): FieldSearchResult[] => {
  const needle = (term ?? '').trim().toLowerCase();
  if (!needle) {
    return [];
  }
  return flattenFields(roots).filter((result) => (result.field.DisplayName ?? '').toLowerCase().includes(needle));
};

/**
 * Attribute list order: by display name, ordinal and case-insensitive, so "(… ID)" sorts first — legacy's Indirect Field
 * grid sorted ascending on Description.
 */
export const sortAttributes = (fields: readonly ReporTrackDataSourceField[]): ReporTrackDataSourceField[] =>
  [...(fields ?? [])].sort((a, b) => {
    const x = (a?.DisplayName ?? '').toUpperCase();
    const y = (b?.DisplayName ?? '').toUpperCase();
    return x < y ? -1 : x > y ? 1 : 0;
  });

/** Source tree node order: by display name, ordinal and case-insensitive (`FieldPicker.vb:137` `TreeView1.Sorted`). */
export const sortSources = (sources: readonly ReporTrackDataSource[] | null | undefined): ReporTrackDataSource[] =>
  [...(sources ?? [])].sort((a, b) => {
    const x = (a?.DisplayName ?? '').toUpperCase();
    const y = (b?.DisplayName ?? '').toUpperCase();
    return x < y ? -1 : x > y ? 1 : 0;
  });

/** A stable tree key for a source node. */
export const sourceNodeKey = (ds: ReporTrackDataSource): string => `ds:${schemaTableOf(ds)}`;
