import { DocumentSelectListResponse } from 'projects/cm-midas-api/model/documentSelectListResponse';
import { WordField } from 'projects/cm-midas-api/model/wordField';

export type DocumentColumnStyle = 'text' | 'date' | 'time';

/** One chooser grid column (legacy `WordDocumentChoose` column). */
export interface DocumentSelectColumn {
  field: string;
  header: string;
  /** Pixels (`DocumentListColumnWidth`); null ⇒ the grid sizes it. */
  width: number | null;
  style: DocumentColumnStyle;
}

/** A chooser row: `id` is the document number ("No."), plus one value per column field. */
export interface DocumentSelectGridRow {
  id: number;
  [field: string]: string | number;
}

export interface DocumentSelectGrid {
  columns: DocumentSelectColumn[];
  rows: DocumentSelectGridRow[];
}

/**
 * Column style rule of `WordDocumentChoose.FormDataLoad` (WordDocumentChoose.vb:262-269):
 * DATE (but not "… BY …" / "… BY" / "…NAME") ⇒ Date; otherwise TIME ⇒ Time.
 */
export const documentColumnStyle = (displayName: string): DocumentColumnStyle => {
  const name = (displayName ?? '').toUpperCase();
  if (!name.includes(' BY ') && !name.endsWith(' BY') && !name.endsWith('NAME') && name.includes('DATE')) {
    return 'date';
  }
  return name.includes('TIME') ? 'time' : 'text';
};

/**
 * Port of `WordDocumentChoose.FormDataLoad` (WordDocumentChoose.vb:182-272): the visible DocumentListFields in list
 * order (all of them when none is visible), captioned by `DocumentListCaption` or else `DisplayName`, at
 * `DocumentListColumnWidth`. Each server row carries one value per field, so values are picked by field index.
 * Rows beyond the generated files are dropped so "No." always names an existing document.
 */
export const buildDocumentSelectGrid = (
  response: DocumentSelectListResponse | null | undefined,
  documentCount: number
): DocumentSelectGrid => {
  const fields: WordField[] = response?.Fields ?? [];
  const visible = fields.map((wf, index) => ({ wf, index })).filter(({ wf }) => !!wf && wf.DocumentListVisible);
  const shown = visible.length > 0 ? visible : fields.map((wf, index) => ({ wf, index })).filter(({ wf }) => !!wf);

  const columns: DocumentSelectColumn[] = shown.map(({ wf, index }) => ({
    field: `f${index}`,
    header: wf.DocumentListCaption ? wf.DocumentListCaption : wf.DisplayName ?? '',
    width: wf.DocumentListColumnWidth > 0 ? wf.DocumentListColumnWidth : null,
    style: documentColumnStyle(wf.DisplayName),
  }));

  const rows: DocumentSelectGridRow[] = (response?.Rows ?? [])
    .filter((row) => row.DocumentNumber > 0 && (!documentCount || row.DocumentNumber <= documentCount))
    .map((row) => {
      const gridRow: DocumentSelectGridRow = { id: row.DocumentNumber };
      shown.forEach(({ index }) => {
        gridRow[`f${index}`] = row.Values?.[index] ?? '';
      });
      return gridRow;
    });

  return { columns, rows };
};

/** Seconds since midnight for "h:mm[:ss] [AM|PM]"; NaN when not a time. */
const timeOfDay = (text: string): number => {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP])?\.?M?\.?$/i.exec(text);
  if (!match) {
    return Number.NaN;
  }
  let hours = Number(match[1]) % 24;
  const meridiem = match[4]?.toUpperCase();
  if (meridiem === 'P' && hours < 12) hours += 12;
  if (meridiem === 'A' && hours === 12) hours = 0;
  return hours * 3600 + Number(match[2]) * 60 + Number(match[3] ?? 0);
};

/** Sort key for a cell: dates/times by their moment, blanks first (MGrid sorts a blank date as 1/1/1001). */
const sortKey = (value: string | number, style: DocumentColumnStyle): number | string => {
  if (typeof value === 'number') {
    return value;
  }
  const text = (value ?? '').trim();
  if (style === 'text') {
    return text.toUpperCase();
  }
  if (!text) {
    return Number.NEGATIVE_INFINITY;
  }
  const parsed = style === 'time' && !/\d{1,4}[/-]\d{1,2}/.test(text) ? timeOfDay(text) : Date.parse(text);
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
};

/** Stable sort of chooser rows by one column (`id` = the "No." column). */
export const sortDocumentRows = (
  rows: DocumentSelectGridRow[],
  field: string,
  style: DocumentColumnStyle,
  order: 1 | -1
): DocumentSelectGridRow[] =>
  rows
    .map((row, position) => ({ row, position, key: sortKey(row[field], field === 'id' ? 'text' : style) }))
    .sort((a, b) => {
      if (a.key < b.key) return -order;
      if (a.key > b.key) return order;
      return a.position - b.position;
    })
    .map(({ row }) => row);
