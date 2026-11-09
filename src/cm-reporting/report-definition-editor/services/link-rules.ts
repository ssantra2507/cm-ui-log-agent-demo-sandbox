import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackLinkInfo } from 'projects/cm-midas-api/model/reporTrackLinkInfo';
import { schemaTableOf } from './data-source-rules';

/** The single "nothing links" row `ReporTrackAutoLinksGet` returns (`mac/mmReporTrackUtil.MAC:1267`). */
export const UNABLE_TO_LINK_MARKER = '*Unable to link data sources.';

/** One end of a link: a source and one of its fields. */
export interface LinkEnd {
  source: ReporTrackDataSource;
  field: ReporTrackDataSourceField;
}

/**
 * A manual link, built the way legacy's drag-to-link builds one (`SQLReporting/LinkControlTable.vb:289-366`): all seven
 * `ReporTrack_LinkInfo` members, and the display text `DS.Field -> DS.Field` from display names with a SINGLE-dash
 * arrow (the server's auto-links use `-->`).
 */
export const buildManualLink = (from: LinkEnd, to: LinkEnd): ReporTrackLinkInfo => ({
  SQLSchemaFrom: from.source.SQLSchema,
  SQLTableFrom: from.source.SQLTableName,
  SQLFieldFrom: from.field.SQLField,
  SQLSchemaTo: to.source.SQLSchema,
  SQLTableTo: to.source.SQLTableName,
  SQLFieldTo: to.field.SQLField,
  DisplayableData: `${from.source.DisplayName}.${from.field.DisplayName} -> ${to.source.DisplayName}.${to.field.DisplayName}`,
});

/** Same link (all six keys). */
export const sameLink = (a: ReporTrackLinkInfo, b: ReporTrackLinkInfo): boolean =>
  !!a &&
  !!b &&
  a.SQLSchemaFrom === b.SQLSchemaFrom &&
  a.SQLTableFrom === b.SQLTableFrom &&
  a.SQLFieldFrom === b.SQLFieldFrom &&
  a.SQLSchemaTo === b.SQLSchemaTo &&
  a.SQLTableTo === b.SQLTableTo &&
  a.SQLFieldTo === b.SQLFieldTo;

/** Same join either way round — B.y -> A.x repeats A.x -> B.y. */
export const sameJoin = (a: ReporTrackLinkInfo, b: ReporTrackLinkInfo): boolean =>
  sameLink(a, b) ||
  (!!a &&
    !!b &&
    a.SQLSchemaFrom === b.SQLSchemaTo &&
    a.SQLTableFrom === b.SQLTableTo &&
    a.SQLFieldFrom === b.SQLFieldTo &&
    a.SQLSchemaTo === b.SQLSchemaFrom &&
    a.SQLTableTo === b.SQLTableFrom &&
    a.SQLFieldTo === b.SQLFieldFrom);

/** True when the server answered "nothing links" — the marker row or a lone empty row (`LinkForm.vb:221-229`). */
export const isUnableToLink = (links: readonly ReporTrackLinkInfo[]): boolean =>
  links?.length === 1 && (links[0]?.DisplayableData === UNABLE_TO_LINK_MARKER || !links[0]?.DisplayableData);

/** `SCHEMA.TABLE` of every source — the argument `ReporTrackAutoLinksGet` takes (`ServerCall.vb:162-175`). */
export const autoLinkArgument = (sources: readonly ReporTrackDataSource[]): string[] => (sources ?? []).map(schemaTableOf);

/** Find a source — including a subtable — in the loaded trees by schema + table (`FetchDataSourceByName` recursion). */
export const findInTrees = (
  trees: readonly ReporTrackDataSource[],
  schema: string,
  table: string
): ReporTrackDataSource | null => {
  for (const tree of trees ?? []) {
    if (tree?.SQLSchema === schema && tree?.SQLTableName === table) {
      return tree;
    }
    const inChild = findInTrees(tree?.ChildDataSources ?? [], schema, table);
    if (inChild) {
      return inChild;
    }
  }
  return null;
};
