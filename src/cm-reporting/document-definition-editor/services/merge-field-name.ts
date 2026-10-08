/** `$TR` source set (`ReporTrack.vb:4342`); only index 0 (space) maps to `_`, the rest are deleted (`GlobalUtilities.vb:320-344`). */
export const TR_FROM = ' ^-.,/\\+!@#$%&*()=<>?{}[]|:;\'~`';

/** Port of `GlobalUtilities.TR(s, TR_FROM, "_")`. */
export const legacyTR = (value: string): string => {
  let out = '';
  for (const ch of value ?? '') {
    const index = TR_FROM.indexOf(ch);
    if (index < 0) {
      out += ch;
    } else if (index === 0) {
      out += '_';
    }
  }
  return out;
};

/** .NET word-separator test approximated: anything that is not a letter, digit or combining mark. */
const isWordSeparator = (ch: string): boolean => !/[\p{L}\p{N}\p{M}]/u.test(ch);

/** Port of `TextInfo("en-US").ToTitleCase(s.ToLower)` (`ReporTrack.vb:4333-4337`). */
export const legacyTitleCase = (value: string): string => {
  const lower = (value ?? '').toLowerCase();
  let out = '';
  let previous = ' ';
  for (const ch of lower) {
    out += isWordSeparator(previous) && /\p{L}/u.test(ch) ? ch.toUpperCase() : ch;
    previous = ch;
  }
  return out;
};

/** Legacy `ParseRightClickCode` (`ReporTrack.vb:4163-4194`). */
export const parseRightClickCode = (code: string): string => {
  if (!code) {
    return '';
  }
  const params = code.split(',');
  if (code.startsWith('MIDS_NTH(')) {
    return `nth${(params[1] ?? '').replace(/"/g, '')}`;
  }
  if (code.startsWith('MIDS_NORD(')) {
    const direction = (params[2] ?? '').replace(/"/g, '');
    const parts = (params[1] ?? '').split('@');
    return parts.length > 0 ? `OrdBy${parts[parts.length - 1]}${direction}` : '';
  }
  if (code.startsWith('MIDS_AGG(')) {
    return params[1] === '"COUNT"' ? 'cnt' : 'dcnt';
  }
  return '';
};

/** Inputs of the legacy derivation (`ReporTrack.vb:4326-4346`). */
export interface MergeFieldSource {
  /** `FieldPicker1.GetSelectedFieldDisplayName` — the hop display names joined. */
  displayName: string;
  /** `SelectedRootDataSource(0).DisplayName` — the root source's display name. */
  rootDataSource: string;
  /** `SourceData` keys `SCHEMA.TABLE.FIELD`; more than one means a traversal. */
  sourceData: readonly string[];
  /** `SelectedRightClickCode`. */
  rightClickCode?: string;
}

/** The data item's `DisplayName` exactly as legacy stores it, before `$TR`. */
export const mergeItemDisplayName = (source: MergeFieldSource): string => {
  let name = source.displayName ?? '';
  const root = source.rootDataSource ?? '';
  if (root && !name.includes('...') && !name.toUpperCase().endsWith('_COL')) {
    name = `${root.replace(/-/g, '_')} ${name}`;
  }
  if ((source.sourceData ?? []).length > 1) {
    const table = (source.sourceData[0] ?? '').split('.')[1] ?? '';
    const from = legacyTitleCase(table).replace(/_Lnk/g, '').replace(/-/g, '_');
    name = `${from}_${legacyTitleCase(name)}`;
  }
  const suffix = parseRightClickCode(source.rightClickCode ?? '');
  return suffix ? `${name} ${suffix}` : name;
};

/** The `MERGEFIELD` name for a stored item `DisplayName` (`ReporTrack.vb:4342`, `:3576`). */
export const mergeFieldName = (displayName: string): string => legacyTR(displayName ?? '');

/** The merge name of a special field / prompt: `$TR` of the menu text or prompt display name (`ReporTrack.vb:6776`, `:6631`). */
export const specialMergeFieldName = (caption: string): string => legacyTR(caption ?? '');
