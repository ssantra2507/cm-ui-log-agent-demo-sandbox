import { MidasFunctions } from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/core';
import { InterfaceNode, InterfaceSearchCriteria } from 'src/cm-services/system-management/interface-status.service';

/**
 * Models for the System Management → Interface Status screen (legacy
 * `SystemManager/InterfaceStatus.vb` + `SystemManager/TransactionView.vb`).
 *
 * The wire shapes themselves live with the service
 * (`src/cm-services/system-management/interface-status.service.ts`) — this file holds only what the
 * *screen* needs on top of them: the pill/storage contract, the flattened tree rows the template
 * renders, and the four legacy option lists.
 */

/**
 * The screen's `ModuleComponent` entity.
 *
 * Interface Status persists nothing, so `OID` is permanently 0 — it exists because `IDEntity` requires
 * it and because `ModuleComponent`'s footer/dirty plumbing reads it. Do not read it as a record id.
 */
export interface InterfaceStatusEntity extends IDEntity {
  /** The area code currently being monitored (legacy `msAreaCode`). */
  areaCode: string;
}

/**
 * What survives a pill restore.
 *
 * `PillEntity` carries no `functionCode` of its own, so it is declared here — the same shape
 * `PatientDataManagementStorageEntity` uses. Only the *criteria* and the selected area are stored:
 * the tree and the transaction detail are live queue state and are always re-fetched, because a
 * restored monitor showing a snapshot from ten minutes ago is worse than one showing nothing.
 */
export interface InterfaceStatusStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  theData: InterfaceStatusEntity;
  /** The search criteria as last submitted, or `null` when the basic (unfiltered) tree was showing. */
  criteria: InterfaceSearchCriteria | null;
  /** True when a search result was on screen — legacy's `mbSearchMode`, which gates the refresh tick. */
  searchMode: boolean;
  /** Auto-refresh interval in **seconds**; `0` means off. */
  refreshSeconds: number;
  /** Whether the search panel was expanded. */
  searchExpanded: boolean;
  /** Active status filter chips (prototype pattern) — preserves filter state across pill navigation. */
  activeStatusFilters?: string[];
}

/** What kind of row a flattened tree line is. */
export type InterfaceTreeRowKind = 'interface' | 'day' | 'txn';

/**
 * One rendered line of the interface tree.
 *
 * Legacy uses a `TreeView` with three levels (interface → day → transaction) and calls `ExpandAll()`
 * immediately after building it (`InterfaceStatus.vb` `DisplayTree`), so every node is always visible.
 * The Angular screen therefore renders a **flat, fully expanded list** rather than a collapsible tree:
 * it is the same information in the same order, and it is what lets the list be virtualised when an
 * area has thousands of transactions.
 */
export interface InterfaceTreeRow {
  kind: InterfaceTreeRowKind;
  /** Stable key for `@for` tracking. */
  key: string;
  /** The caption, taken verbatim from the server's own `DisplayText`. */
  text: string;
  /** The owning interface's node name, on every row kind. */
  node: string;
  /**
   * The transaction code — `txn` rows only. This is the sole correct input to
   * `InterfaceStatusService.getTransaction`; it is legacy's `node3.Tag`.
   */
  txnCode?: string;
  /**
   * The status dot colour — `txn` rows only. One of the four legend colours, or `''`/unrecognised,
   * which legacy renders as **no dot at all** (meaning "not yet processed"). An empty value is a real
   * state, so it must not be defaulted to a colour.
   */
  iconColor?: string;
  /**
   * Transaction count for interface rows (prototype pattern).
   * Shows as "N transactions" on the interface header.
   */
  txnCount?: number;
  /**
   * True when this row has at least one child row (an interface with a `Days` entry, or a day with
   * a `Txns` entry). Gates the expand caret — legacy's `ExpandAll()` has nothing to say about this
   * since it never has empty nodes, but a childless interface/day here must not render a caret that
   * expands to nothing.
   */
  hasChildren?: boolean;
}

/** A `cm-staticdropdown` option. */
export interface InterfaceStatusOption {
  key: string;
  text: string;
}

/**
 * The nine HL7 segments legacy offers, in legacy's own order (`cboSegment.Items.AddRange`).
 *
 * Verified at `InterfaceStatus.vb:568`:
 * `cboHL7.Items.AddRange(New Object() {"MSH","PID","EVN","PV1","IN1","NK1","GT1","MRG","DG1"})`.
 *
 * Deliberately **not** the eight the task file lists (`MSH, EVN, PID, PV1, DG1, OBX, OBR, ZPD`): that
 * list came from the UX prototype, and a segment the server does not index cannot be searched while
 * one it does index would be unreachable. `''` stands for legacy's empty `cboHL7.Text` — no segment
 * restriction — which Reset restores at `InterfaceStatus.vb:1425`.
 */
export const HL7_SEGMENTS: readonly InterfaceStatusOption[] = [
  { key: '', text: '(none)' },
  { key: 'MSH', text: 'MSH' },
  { key: 'PID', text: 'PID' },
  { key: 'EVN', text: 'EVN' },
  { key: 'PV1', text: 'PV1' },
  { key: 'IN1', text: 'IN1' },
  { key: 'NK1', text: 'NK1' },
  { key: 'GT1', text: 'GT1' },
  { key: 'MRG', text: 'MRG' },
  { key: 'DG1', text: 'DG1' },
];

/**
 * How the two free-text search strings combine — legacy `cboAndOr.Items.AddRange({"AND", "OR"})`
 * (`InterfaceStatus.vb:621`), in that order, with `OR` as the default selection (`:628`).
 */
export const SEARCH_CONDITIONALS: readonly InterfaceStatusOption[] = [
  { key: 'AND', text: 'AND' },
  { key: 'OR', text: 'OR' },
];

/** Legacy's default conditional — `cboAndOr.Text = "OR"`, restored by Reset at `InterfaceStatus.vb:1424`. */
export const DEFAULT_CONDITIONAL = 'OR';

/**
 * Auto-refresh choices, in **seconds** — legacy `cboRefresh.Items.AddRange({"0","10",…,"60"})` with
 * `Interval = iValue * 1000` (`ResetRefreshInterval`). `0` stops the timer.
 */
export const REFRESH_INTERVALS: readonly InterfaceStatusOption[] = [
  { key: '0', text: '0s' },
  { key: '10', text: '10s' },
  { key: '20', text: '20s' },
  { key: '30', text: '30s' },
  { key: '40', text: '40s' },
  { key: '50', text: '50s' },
  { key: '60', text: '60s' },
];

/** One legend entry: a status colour and what it means. */
export interface InterfaceStatusLegendEntry {
  color: string;
  text: string;
}

/**
 * The status legend, with the captions taken **verbatim** from the legacy designer labels
 * (`InterfaceStatus.vb` lines 828-874) — including the trailing space legacy leaves on the yellow one,
 * which is trimmed here only because HTML collapses it anyway.
 */
export const INTERFACE_STATUS_LEGEND: readonly InterfaceStatusLegendEntry[] = [
  { color: 'green', text: 'Interface transaction processed successfully' },
  { color: 'yellow', text: 'Processed, but problems recorded in Interface activity log' },
  { color: 'red', text: 'Rejected - no data entered into Midas+' },
  { color: 'blue', text: 'Requeued - processing delayed until case is unlocked' },
];

/**
 * Status filter chip options — 5 chips matching the prototype design.
 * Each chip filters the transaction tree to show only rows matching that iconColor.
 * The 5th chip ("Unprocessed") filters to transactions with NO dot (iconColor === '').
 */
export const STATUS_FILTER_OPTIONS: readonly InterfaceStatusLegendEntry[] = [
  { color: 'green', text: 'Success' },
  { color: 'yellow', text: 'Problem' },
  { color: 'red', text: 'Rejected' },
  { color: 'blue', text: 'Re-queued' },
  { color: 'unprocessed', text: 'Unprocessed' }, // empty iconColor, rendered as no dot
];

/**
 * The two instruction lines legacy prints under the tree, verbatim.
 */
export const INTERFACE_TREE_HINTS: readonly string[] = [
  'Double-Click a transaction to view data plus any Interface Activity Log entry',
  'Colored dot indicates transaction has been processed in Midas+. No dot = not (yet) processed.',
];

/**
 * Flattens the server's interface → day → transaction tree into the fully expanded row list the
 * template renders, preserving server order at every level.
 *
 * Keys are positional rather than value-based on purpose: `Date` is a caption that repeats across
 * interfaces and a transaction code is unique only within an area, so `i-j-k` is the only key that is
 * guaranteed stable and unique for `@for` tracking.
 *
 * Day row text comes directly from the server's `DisplayText` property, which is formatted as
 * "Interface [NODE] — [DATE]    [stats]" where stats reflect the actual API data.
 */
export const flattenInterfaceTree = (interfaces: InterfaceNode[] | null | undefined): InterfaceTreeRow[] => {
  const rows: InterfaceTreeRow[] = [];

  (interfaces ?? []).forEach((intfc, i) => {
    const node = intfc?.Node ?? '';
    // Calculate total transaction count for this interface
    const txnCount = (intfc?.Days ?? []).reduce((sum, day) => sum + (day?.Txns?.length ?? 0), 0);

    // Interface header row (non-collapsible section header)
    rows.push({
      kind: 'interface',
      key: `i-${i}`,
      text: `INTERFACE ${node}`,
      node,
      txnCount,
      hasChildren: (intfc?.Days ?? []).length > 0,
    });

    (intfc?.Days ?? []).forEach((day, j) => {
      // Use the DisplayText from the API response directly.
      // The server formats it as "Interface [NODE] — [DATE]    [stats]" where stats come from
      // the actual transaction data (e.g., "12 processed, 2 rejected").
      const dayText = day?.DisplayText ?? '';

      rows.push({
        kind: 'day',
        key: `i-${i}-d-${j}`,
        text: dayText,
        node,
        hasChildren: (day?.Txns ?? []).length > 0,
      });

      (day?.Txns ?? []).forEach((txn, k) => {
        rows.push({
          kind: 'txn',
          key: `i-${i}-d-${j}-t-${k}`,
          text: txn?.DisplayText ?? '',
          node,
          txnCode: txn?.Code,
          iconColor: txn?.IconColor ?? '',
        });
      });
    });
  });

  return rows;
};
