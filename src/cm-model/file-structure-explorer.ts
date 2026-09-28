import { PillEntity } from './core';

/** One entry in the File Structure Explorer "Data Source" picker.
 * Legacy equivalent: a DictTerm from ListOfFSEDatasoursesGet after SortedList()
 * (FileStructureExplorer.vb:423-443) split the `Display^ClassName` name on '^'.
 */
export interface FileStructureDataSourceItem {
  /** The half after '^'. The true Cache class name the structure call needs. */
  ClassName: string;
  /** The half before '^', with any `CSQL.` prefix stripped. What the user picks. */
  DisplayName: string;
  OID: number;
}

/** One row of the structure listing. The legacy form built an HTML string for a
 * WebBrowser control; these are the typed rows that replace it (divergence D-1).
 */
export interface FileStructureRowVm {
  /** The class to open when the pointer link is clicked. */
  ForeignKeyTarget?: string;
  /** The fourth stream line, verbatim. */
  FieldKind: string;
  /** The record carried a `^I ` prefix, i.e. the last indent step is an "I" marker. */
  HasIndentMarker: boolean;
  /** Indent depth. One less than the raw `Level: n` on class rows (legacy :332). */
  IndentLevel: number;
  /** `FieldKind === 'class'`. Bold in BOTH columns, and carries the collapse chevron. */
  IsClass: boolean;
  /** `FieldKind` contains `KeyTo` past position 0 — renders as a teal underlined link. */
  IsPointer: boolean;
  /** Stable '/'-separated class ancestry. The collapse key for D-12; no legacy equivalent. */
  Path: string;
  /** Hover text for a pointer row. */
  PointerTooltip?: string;
  /** Left column: the third stream line (`abstrname`), with any `^I ` prefix stripped. */
  ReporTrackObjectName: string;
  /** Right column: the first stream line (`classname`), verbatim. */
  SqlObjectName: string;
}

/** The parsed response for one class. */
export interface FileStructureVm {
  /** The `CSQL.`-prefixed class name actually queried. Pushed onto the history. */
  ClassName: string;
  /** Non-empty when the server reported a failure (divergence D-6). */
  ErrorMessage?: string;
  Rows: FileStructureRowVm[];
  /** The first record's `abstrname` — the listing heading. */
  Title: string;
}

/** Pill state for the File Structure Explorer, persisted by OpenComponent. */
export interface FileStructureExplorerState extends PillEntity {
  /** Collapsed class paths (D-12). Client-side only; never affects a fetch. */
  collapsedPaths?: string[];
  includeDictionaries?: boolean;
  /** designer.vb:296-297 — checked by default. */
  includeModules?: boolean;
  /** The legacy `CurrentI` analogue, zero-based here. */
  historyCursor?: number;
  /** Visited class names — the legacy `OIDhistory` analogue (FileStructureExplorer.vb:25). */
  history?: string[];
  /** The listing title shown at each `history` step, parallel by index. Back's label is the
   * previous step's title, not its class name (D-10/D-11 redesign). */
  historyTitles?: string[];
  rows?: FileStructureRowVm[];
  selectedClassName?: string;
  selectedDisplayName?: string;
  title?: string;
}