import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ViewEncapsulation,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TreeNode } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { Tree, TreeModule } from 'primeng/tree';

import { PatExplorerDetails, PatExplorerDetailsRecord, PatExplorerNode } from 'projects/cm-midas-api';
import { fieldMarkupText } from 'src/cm-core/classes/utilities';

import {
  EpisodeSelection,
  RecordTreeSelection,
  episodeSelectionFromRecord,
  isOmittedNode,
  treeSelectionFromNode,
} from '../../tabs/record-delete/delete-scope';
import {
  INQUIRY_ONLY_ROW_TOOLTIP,
  NOT_DELETABLE_TOOLTIP,
  NO_EPISODE_LIST_MESSAGE,
  NO_EPISODES_MESSAGE,
  OPEN_FOCUS_NOT_SUPPORTED_TOOLTIP,
  OPEN_RECORD_TOOLTIP,
  SECURED_ENTRY_SENTINEL,
  SECURED_ROW_TOOLTIP,
} from '../../tabs/record-delete/record-delete.constants';
import { PdmRecordTreeTestIds } from './pdm-record-tree.testids';

/** A `p-tree` node carrying the server payload it was built from. */
interface RecordTreeNode extends TreeNode {
  data: PatExplorerNode;
  children?: RecordTreeNode[];
}

/** One rendered episode-list column. */
export interface RecordDetailColumn {
  header: string;
  /**
   * Rendered width in px — `ColumnWidths[i] * 100`, the scaling `pt-explorer.component.ts:931` applies.
   * **`0` means "no explicit width", not "hidden"** — see {@link PdmRecordTreeComponent.toColumns}.
   */
  width: number;
  /**
   * Index into each record's `Fields` array. Equal to the column's own position, since no column is
   * ever dropped; kept as its own field so the two can never be conflated if that changes.
   */
  fieldIndex: number;
}

/**
 * A tree-node selection, emitted together with the key that identifies it.
 *
 * The key travels with the selection rather than being derivable from it because nothing on
 * `PatExplorerNode` is unique (see {@link PdmRecordTreeComponent.toTreeNodes}). The consuming tab
 * persists it so a pill round-trip — or the post-delete tree refresh — can re-select the same node
 * through {@link PdmRecordTreeComponent.selectNodeByKey}.
 */
export interface RecordTreeNodeSelectedEvent {
  /** The `TreeNode.key` of the selected node, `''` when the selection was cleared. */
  key: string;
  selection: RecordTreeSelection | null;
}

/** An episode-row selection, emitted together with its index in the details payload. */
export interface RecordTreeRowSelectedEvent {
  /** The row's position in `records()`, `-1` when the selection was cleared. */
  index: number;
  selection: EpisodeSelection | null;
}

/**
 * The patient-record tree and its episode list, as a two-pane split — the browse surface of the
 * **Record Delete** tab (legacy `Navigator/PatExplorer.vb`'s `tvwPatEnc` + `lvwEpisode`).
 *
 * ## Why this is a new component and not `cm-pt-explorer`
 *
 * `cm-pt-explorer` renders the same two server payloads, and reusing it was the first thing
 * considered. It is the wrong tool here and was deliberately left untouched: it is a **navigator** —
 * every node click routes somewhere (`clickEventHandler` → `router.navigate`), it owns its own patient
 * header, and it carries the Focus/Encounter launch behaviour that makes it useful. This surface must
 * do the opposite: a click selects and stays put. Bolting a "delete mode" onto a shared navigator
 * would put a destructive branch inside the component every clinical module routes through, for the
 * benefit of one System Manager tab. So the two payloads are rendered here instead, and
 * `cm-pt-explorer` is not modified, extended or imported.
 *
 * ## Why it is feature-local and not in `cm-core`
 *
 * One consumer exists. Promoting it to `cm-core` would make its shape a shared contract before anyone
 * knows what a second consumer needs, which is how `cm-pt-explorer` acquired the coupling above. It
 * lives in `patient-data-management/components/` and moves up if and when a second tab wants it.
 *
 * ## What it does and does not own
 *
 * It owns **presentation and selection** only: building the `TreeNode` array, rendering the dynamic
 * column set, emitting the selected node or row already flattened through `delete-scope.ts`'s mappers.
 * It owns **no** delete logic, no permission matrix and no HTTP — those belong to the tab and to
 * `delete-scope.ts`, so the rules stay in one unit-testable place.
 *
 * ## Two contracts worth naming
 *
 * **R27 — no emptiness filter.** The only node removed is `MICROBIOLOGY HISTORY`, by name, via
 * `isOmittedNode`. A `Discharge` folder must render on every Inpatient encounter *even when empty*,
 * so `children.length` must never become a reason to hide a node.
 *
 * **CF-036 — the episode list is *not* windowed, deliberately.** An earlier version turned on
 * `[virtualScroll]` + `scrollHeight="flex"` here. PrimeNG resolves `scrollHeight="flex"` against a
 * definite-height ancestor, and this pane has none — the PDM shell's content area is content-sized
 * (`patient-data-management.component.scss:98-106`) — so the viewport computed to zero and the grid
 * rendered **no rows at all** from a correct payload. The reference grid for this pane
 * (`pt-explorer.component.html:81`) is likewise a plain `p-table`. Windowing would need a definite
 * height established up the chain first; adding the scroll flags without it trades a slow grid for an
 * empty one.
 */
@Component({
  selector: 'cm-pdm-record-tree',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './pdm-record-tree.component.html',
  styleUrls: ['./pdm-record-tree.component.scss'],
  imports: [CommonModule, TableModule, TooltipModule, TreeModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PdmRecordTreeComponent {
  readonly testIds = PdmRecordTreeTestIds;
  readonly emptyEpisodesMessage = NO_EPISODES_MESSAGE;
  readonly noEpisodeListMessage = NO_EPISODE_LIST_MESSAGE;
  readonly securedTooltip = SECURED_ROW_TOOLTIP;
  readonly inquiryOnlyTooltip = INQUIRY_ONLY_ROW_TOOLTIP;
  readonly notDeletableTooltip = NOT_DELETABLE_TOOLTIP;
  readonly openRecordTooltip = OPEN_RECORD_TOOLTIP;
  readonly openFocusNotSupportedTooltip = OPEN_FOCUS_NOT_SUPPORTED_TOOLTIP;

  // ---------------------------------------------------------------------------
  // Inputs
  // ---------------------------------------------------------------------------

  /**
   * The payload from `PatExplorerGet`. Setting it rebuilds the whole `TreeNode` array and clears the
   * current selection — a new patient's tree shares no nodes with the previous one, and a selection
   * surviving the swap would describe a record from the wrong patient.
   *
   * ## Two levels of the payload are NOT tree nodes
   *
   * `PatExplorerGet` wraps its content twice, and `pt-explorer.component.ts:588-596` is the
   * authoritative reading of it:
   *
   * ```ts
   * this.patientData = patData;                                              // the wrapper — discarded
   * this.patientName = this.patientData.Nodes[0].Description.replace('Patient: ', '');
   * if (this.patientData.Nodes[0].Nodes) { … }                               // the actual top level
   * ```
   *
   * So the outermost object is a **wrapper with no caption of its own**, and `Nodes[0]` is a
   * `"Patient: <name>"` banner node that Patient Explorer renders as the **page title**, not as a
   * tree node. The tree's own top level is `Nodes[0].Nodes` — `Encounters`, `Focus Studies`, and so
   * on.
   *
   * Building the tree from the wrapper instead produced exactly the defect reported from the live
   * app: an unlabelled node carrying a lone chevron (the caption-less wrapper), a `Patient: a2,test`
   * node below it, and only then `Encounters` — three levels where Patient Explorer shows one.
   * {@link patientTitle} is where `Nodes[0].Description` goes instead.
   *
   * ## The banner is also the one node whose scope is "the whole patient" — and it must stay selectable
   *
   * Legacy's shared `LoadTreeView` (`Navigator/PatExplorer.vb:371-483` — `PatDelete` inherits it
   * unchanged) adds this exact banner node to `tvwPatEnc` itself (`patTreeNode`, `:477`), with every
   * folder nested underneath it as a child. Its own `Global` is `"MPT("`, which is what
   * `DeleteNode`'s `Case "MPT"` (`PatDelete.vb:260`) recognises as "delete the whole patient" — so in
   * legacy, selecting that root node and hitting Delete removes the entire record.
   *
   * Rendering the banner as a page title *only*, as above, fixed the three-level defect but silently
   * dropped this the only node with that scope — reported from the live app as "the patient node
   * isn't selectable", the whole-patient delete legacy supports having become unreachable here even
   * though `PatDelPatient`/`DeletePatientCommand` exist to serve it, and confirmed against a legacy
   * screenshot: `"Patient: <name>"` IS the tree's one root, with every folder — `Encounters` included —
   * nested under it as a child, exactly matching `patTreeNode`/`LoadTreeView` above. An earlier version
   * of this fix put the banner back as a **sibling** of the folders instead of their parent, to avoid
   * touching `selectDefaultNode` and every index-based test; that was wrong on the merits — it reads as
   * a same-level, unrelated fourth folder rather than the ancestor of the other three, which is not
   * what the screenshot shows. {@link toPatientRootNode} now nests correctly: the root **is** the
   * banner, and the folders `toTreeNodes` builds are its `children`.
   */
  @Input() set tree(value: PatExplorerNode | null) {
    const banner = value?.Nodes?.[0] ?? null;
    this.patientTitle.set((banner?.Description ?? '').replace('Patient: ', ''));
    this.nodes.set(banner ? [this.toPatientRootNode(banner)] : []);
    this.selectedTreeNode.set(null);
    // The root always arrives open — legacy's own `patTreeNode.Expand()` (`:480`). Its own children
    // (the folders) get the pre-existing treatment one level down: top level open, everything below
    // that collapsed — `pt-explorer.component.ts:653` sets `treeNode.expanded = true` on exactly this
    // level and leaves the descendants alone.
    for (const root of this.nodes()) {
      root.expanded = true;
      for (const node of root.children ?? []) {
        node.expanded = (node.children?.length ?? 0) > 0;
      }
    }
  }

  /** The `PatExplorerDetailsGet` payload for the selected node. */
  @Input() set details(value: PatExplorerDetails | null) {
    this.columns.set(this.toColumns(value));
    this.records.set(Array.isArray(value?.Records) ? value.Records : []);
    this.columnHeaders.set(Array.isArray(value?.ColumnHeaders) ? value.ColumnHeaders : []);
    this.selectedRecord.set(null);
  }

  @Input() loadingTree = false;
  @Input() loadingDetails = false;

  /**
   * The selected node has no episode list to fetch (no globref). Renders
   * {@link noEpisodeListMessage} instead of the empty-list state — the two are different facts and the
   * consumer, which knows why no request was made, is what distinguishes them.
   */
  @Input() noEpisodeList = false;

  /** Heading above the right-hand pane, e.g. `'Encounters'`. */
  @Input() episodesHeading = '';

  /** Message shown in place of the tree when the payload has no nodes. */
  @Input() treeEmptyMessage = '';

  // ---------------------------------------------------------------------------
  // Outputs
  // ---------------------------------------------------------------------------

  /** A tree node was selected (or the selection cleared), already flattened, with its key. */
  @Output() nodeSelected = new EventEmitter<RecordTreeNodeSelectedEvent>();

  /** An episode row was selected (or the selection cleared), already flattened, with its index. */
  @Output() rowSelected = new EventEmitter<RecordTreeRowSelectedEvent>();

  /**
   * The "Open" affordance on an episode/detail row was clicked — Patient Explorer parity
   * (`pt-explorer.component.ts:1223-1241` `goToEpisode`'s row branch). Same relationship to
   * {@link rowSelected} as {@link nodeSelected} has to a plain click.
   *
   * The tree node has **no** equivalent affordance — product decision: the node's click must always
   * keep selecting a delete target and never navigate away, and an earlier "Open" icon there was also
   * reported not working, so it was removed rather than debugged.
   */
  @Output() openEpisodeRequested = new EventEmitter<EpisodeSelection>();

  /**
   * Any node's `expanded` flag changed — Expand All / Collapse All ({@link setExpandedAll}) or an
   * individual node's own chevron (`(onNodeExpand)`/`(onNodeCollapse)` on `<p-tree>` in the template).
   * Carries no payload; the consuming tab reads the current shape back via {@link getExpandedKeys} and
   * re-emits its own state (AB#1766513) so a pill round-trip persists whichever nodes were actually
   * left open, rather than the tree silently snapping back to its first-load default on the next
   * restore.
   */
  @Output() expandStateChanged = new EventEmitter<void>();

  /**
   * The underlying PrimeNG `Tree`, needed only to correct its own single-selection toggle-off — see
   * {@link onTreeSelectionChange}.
   */
  @ViewChild(Tree) private primeTree?: Tree;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  readonly nodes = signal<RecordTreeNode[]>([]);
  readonly selectedTreeNode = signal<RecordTreeNode | null>(null);

  /**
   * `Nodes[0].Description` with its `"Patient: "` prefix stripped — the tree pane's header text, as
   * `pt-explorer.component.ts:589` derives it and `pt-explorer.component.html:4` renders it. It is a
   * *header*, never a tree node; see the {@link tree} setter.
   */
  readonly patientTitle = signal('');

  readonly columns = signal<RecordDetailColumn[]>([]);
  readonly columnHeaders = signal<string[]>([]);
  readonly records = signal<PatExplorerDetailsRecord[]>([]);
  readonly selectedRecord = signal<PatExplorerDetailsRecord | null>(null);

  // ---------------------------------------------------------------------------
  // Tree
  // ---------------------------------------------------------------------------

  /**
   * Maps the server's node graph to `TreeNode`s.
   *
   * Keys are positional (`n-0-3-1`) rather than derived from any payload field. Nothing on
   * `PatExplorerNode` is unique — two sibling folders can share a `Description`, and `Global` repeats
   * across encounters — and PrimeNG needs keys to be unique for expansion state to track correctly.
   *
   * `MICROBIOLOGY HISTORY` is dropped here (`isOmittedNode`), which is the **only** removal. See the
   * class doc's R27 note; a `children.length` test must never be added.
   *
   * The `±` node icons are Patient Explorer's own (`pt-explorer.component.ts:650-651, 705-706` set
   * `si-plus-square` / `si-minus-square`, both verified present in
   * `@symplr-ux/alloy-icons/dist/icons.css`) and are set **only on nodes that have children**, because
   * that is what they mean — a leaf carrying a `collapsedIcon` shows a `+` that does nothing. This is the
   * same record tree the user knows from that screen; it should look like it.
   */
  private toTreeNodes(source: PatExplorerNode[] | undefined, keyPrefix: string): RecordTreeNode[] {
    return (Array.isArray(source) ? source : [])
      .filter((node) => !isOmittedNode(node?.Description ?? ''))
      .map((node, index) => {
        const key = `${keyPrefix}-${index}`;
        const children = this.toTreeNodes(node?.Nodes, key);
        return {
          key,
          label: node?.Description ?? '',
          data: node,
          children,
          // Explicit rather than inferred: PrimeNG shows a toggler for anything not marked a leaf,
          // and an empty folder that must still render (R27) would otherwise get a toggler that
          // expands to nothing.
          leaf: children.length === 0,
          expanded: false,
          collapsedIcon: children.length === 0 ? undefined : 'si-plus-square',
          expandedIcon: children.length === 0 ? undefined : 'si-minus-square',
          // Not `selectable: false` for a non-deletable node: legacy lets the user select it and then
          // explains the refusal. Silently unselectable nodes would remove the explanation.
          selectable: true,
          styleClass: node?.CanDelete === true ? '' : 'node-not-deletable',
        } as RecordTreeNode;
      });
  }

  /**
   * Builds the selectable "whole patient" **root** from the banner node itself — see the {@link tree}
   * setter's doc block for why this exists. This is the tree's one true root, matching legacy's
   * `patTreeNode`: every folder `toTreeNodes` builds from `banner.Nodes` becomes this node's
   * `children`, not its sibling.
   *
   * A fixed key (`'n-patient'`) rather than a positional one: there is exactly one of these per tree,
   * so there is no sibling to collide with and no reason to derive it from position. Kept in its own
   * key namespace, distinct from the `'n-0'`, `'n-1'`, … the folders keep — deliberately unprefixed by
   * this node's own key, so every existing folder/grandchild key stays exactly what it was before this
   * node existed, and `selectNodeByKey`/`expandAncestorsOf`'s ancestor-prefix walk (which parses a key
   * by splitting on `'-'`) never needs to know this root exists at all.
   */
  private toPatientRootNode(banner: PatExplorerNode): RecordTreeNode {
    const children = this.toTreeNodes(banner?.Nodes, 'n');
    return {
      key: 'n-patient',
      label: banner?.Description ?? '',
      data: banner,
      children,
      leaf: children.length === 0,
      expanded: true,
      collapsedIcon: children.length === 0 ? undefined : 'si-plus-square',
      expandedIcon: children.length === 0 ? undefined : 'si-minus-square',
      selectable: true,
      styleClass: banner?.CanDelete === true ? '' : 'node-not-deletable',
    } as RecordTreeNode;
  }

  /**
   * `(selectionChange)` on the tree. Clears any row selection — the panes are alternatives.
   *
   * ## A `null` here is (almost always) PrimeNG toggling itself off, not the user clearing anything
   *
   * `selectionMode="single"` on `p-tree` clicking an **already-selected** node deselects it: PrimeNG's
   * own `onNodeClick` (`primeng/tree`) sets its internal `selection` field to `null` and emits this
   * event with `null`, before this handler ever runs — reproducible as clicking a node twice, or any
   * odd number of times. This screen has no "deselect the tree" affordance and no reason to blank the
   * episode pane on a repeat click of the very node it is already showing, which is exactly what a
   * naive `node ?? null` assignment did here — reported from the live app as "clicking a node twice
   * shows an empty panel, and clicking again reloads it".
   *
   * So a `null` while something is already selected is treated as a no-op rather than a clear: nothing
   * is re-emitted (the pane keeps whatever it already has), and the previous selection is written
   * straight onto the `Tree` component's own `selection` field. That direct write is necessary, not
   * decorative — PrimeNG mutated that field to `null` *directly*, bypassing the `[selection]`
   * `@Input()` binding, so simply leaving {@link selectedTreeNode} unchanged would never make Angular
   * re-push the same object reference through that binding, and the highlight would silently vanish
   * even though this handler "did nothing". See {@link primeTree}.
   *
   * A `null` while **nothing** was selected to begin with is not the toggle-off case at all — there is
   * no prior tree selection to protect — so it still defensively clears the row pane (`selectedRecord`,
   * `rowSelected`) in case something set it independently of a tree selection. It does not, however,
   * emit `nodeSelected`: there is no new node-selection transition to report, only a state that was
   * already "nothing selected".
   */
  onTreeSelectionChange(node: RecordTreeNode | null): void {
    if (!node) {
      const current = this.selectedTreeNode();
      if (current) {
        // It's a toggle-off regardless of whether `primeTree` happens to be resolved yet — that
        // decision rests on `current` alone. `primeTree` only decides whether the visual highlight can
        // be corrected in the same pass; its absence must never fall through to the "nothing was
        // selected" branch below and start emitting as though a real clear had happened.
        if (this.primeTree) {
          this.primeTree.selection = current;
        }
        return;
      }
      this.selectedRecord.set(null);
      this.rowSelected.emit({ index: -1, selection: null });
      return;
    }
    this.selectedTreeNode.set(node);
    this.selectedRecord.set(null);
    this.rowSelected.emit({ index: -1, selection: null });
    this.nodeSelected.emit({
      key: node.key ?? '',
      selection: node.data ? treeSelectionFromNode(node.data, node.label ?? '') : null,
    });
  }

  /**
   * Re-selects a node by the key a previous {@link RecordTreeNodeSelectedEvent} carried, expanding
   * every ancestor so the selection is visible rather than hidden inside a collapsed folder.
   *
   * Used on two paths: restoring a pill (the tree is refetched, never persisted) and the D-11
   * post-delete refresh. It goes through {@link onTreeSelectionChange}, so the consumer gets the same
   * emission a user click would produce and the episode list reloads in step.
   *
   * A key that matches nothing — the record structure changed, or another session deleted the node —
   * simply leaves the selection cleared. That is deliberate: a positional key silently matching a
   * *different* node is the one outcome a delete screen must not have, so nothing here falls back to
   * "nearest" or "first".
   *
   * @returns `true` when the key matched.
   */
  selectNodeByKey(key: string): boolean {
    if (!key) {
      return false;
    }
    const found = this.findNodeByKey(this.nodes(), key);
    if (!found) {
      return false;
    }
    this.expandAncestorsOf(key);
    this.onTreeSelectionChange(found);
    return true;
  }

  /** Depth-first search for a node by key. */
  private findNodeByKey(nodes: RecordTreeNode[], key: string): RecordTreeNode | null {
    for (const node of nodes) {
      if (node.key === key) {
        return node;
      }
      const found = this.findNodeByKey((node.children ?? []) as RecordTreeNode[], key);
      if (found) {
        return found;
      }
    }
    return null;
  }

  /**
   * Expands every ancestor of `key`.
   *
   * Exploits the key's own structure: `'n-0-3-1'`'s ancestors are exactly its own prefixes
   * (`'n-0-3'`, `'n-0'`, `'n'`), so no second traversal is needed to find the path — for every
   * ancestor *except* the patient root, whose key (`'n-patient'`) is deliberately outside that prefix
   * chain (see {@link toPatientRootNode}). Without the explicit loop below, restoring a selection nested
   * under a collapsed root would expand the right folder while leaving the root itself — and therefore
   * the whole selection — hidden. There is exactly one root per tree, so re-expanding "every top-level
   * node" is exactly re-expanding it.
   */
  private expandAncestorsOf(key: string): void {
    const parts = key.split('-');
    for (let depth = parts.length - 1; depth > 0; depth -= 1) {
      const ancestor = this.findNodeByKey(this.nodes(), parts.slice(0, depth).join('-'));
      if (ancestor) {
        ancestor.expanded = true;
      }
    }
    for (const root of this.nodes()) {
      root.expanded = true;
    }
  }

  /**
   * Re-selects an episode row by its index in the current details payload — the row half of
   * {@link selectNodeByKey}.
   *
   * @returns `true` when the index was in range.
   */
  selectRowByIndex(index: number): boolean {
    const rows = this.records();
    if (!(index >= 0) || index >= rows.length) {
      return false;
    }
    this.onRowClick(rows[index], index);
    return true;
  }

  /** Tooltip for a tree node: nothing when it is deletable. */
  nodeTooltip(node: RecordTreeNode): string {
    return node?.data?.CanDelete === true ? '' : this.notDeletableTooltip;
  }

  // ---------------------------------------------------------------------------
  // Episode list
  // ---------------------------------------------------------------------------

  /**
   * Resolves the column set from `ColumnHeaders` + `ColumnWidths`.
   *
   * **Every column is kept, unconditionally.** `ColumnWidths` is a *sizing hint*, never a visibility
   * instruction — `pt-explorer.component.ts:927-937` is the authoritative reading of the same payload:
   *
   * ```ts
   * if (widths?.length === columns.length && widths[i] < 9999) {
   *   cols.push({ …, width: widths[i] * 100 });   // a usable width, scaled
   * } else {
   *   cols.push({ … });                            // still pushed, just unsized
   * }
   * ```
   *
   * Two things follow, and an earlier version of this method got both backwards. The sentinel is
   * `>= 9999` — *unreasonably wide*, i.e. "ignore this number" — and **not** zero. And a width of `0`
   * therefore means "no explicit width, let the table size it", not "hide this column". Filtering on
   * `width > 0` silently deleted legitimate columns from the episode list, which on a delete screen
   * means deciding what to delete from a partial view of the record.
   *
   * A width is only trusted when the arrays are the same length; a mismatched `ColumnWidths` cannot be
   * aligned to headers by index, so every column falls through unsized rather than mis-sized.
   *
   * @returns one entry per header, in payload order. `width: 0` = no explicit width.
   */
  private toColumns(details: PatExplorerDetails | null): RecordDetailColumn[] {
    const headers = Array.isArray(details?.ColumnHeaders) ? details.ColumnHeaders : [];
    const widths = Array.isArray(details?.ColumnWidths) ? details.ColumnWidths : [];
    const aligned = widths.length === headers.length;

    return headers.map((header, fieldIndex) => {
      const raw = Number(widths[fieldIndex]);
      const usable = aligned && Number.isFinite(raw) && raw > 0 && raw < 9999;
      return {
        header: header ?? '',
        width: usable ? raw * 100 : 0,
        fieldIndex,
      };
    });
  }

  /**
   * True when the right-hand pane has nothing to show.
   *
   * D-8: legacy signals this by sending one blank zero-width column and letting the WinForms
   * `ListView` print its own "no items" text. Here it is an explicit empty state, because a `p-table`
   * with a single 0px column renders as a broken table rather than an empty one.
   *
   * ⚠ Keyed on `Records.length` and **never** on a derived-empty column set. Since `toColumns` no
   * longer treats a zero width as "hidden", an empty column set can only mean the payload sent no
   * headers — a different condition from "no records", and one that must not be able to masquerade as
   * this one.
   *
   * A `computed`, not a getter: every other piece of derived state in this component is one, and the
   * getter was the single exception — re-evaluated on each change-detection pass over a grid that can
   * carry hundreds of rows, for a value that only changes when `records` does.
   */
  readonly isEpisodesEmpty = computed(() => this.records().length === 0);

  /**
   * Selects the node the pane should arrive on, so the right-hand pane is never blank before the user
   * has touched anything.
   *
   * **Deliberately the Patient root, not the `Encounters` folder** (requirement change) — legacy's own
   * screenshot for the tree shows the root, "Patient: <name>", as the thing selected on arrival; every
   * folder, `Encounters` included, is a child one level under it (see {@link toPatientRootNode}). An
   * earlier version of this method preferred the `Encounters` folder instead, mirroring Patient
   * Explorer's own eager fetch (`pt-explorer.component.ts:625-645`) so the episode pane was never blank —
   * that pane still populates correctly on the root's own selection, since the root is now a real
   * selectable node.
   *
   * @returns `true` when a node was selected. `false` only when there is no root at all — i.e. no
   *   patient loaded — which is the one case the empty state still needs to cover.
   */
  selectDefaultNode(): boolean {
    const root = this.nodes()[0];
    if (!root) {
      return false;
    }
    this.onTreeSelectionChange(root);
    return true;
  }

  /** Expands every node. Pairs with {@link collapseAll}; the two are the tree pane's header actions. */
  expandAll(): void {
    this.setExpandedAll(true);
  }

  /** Collapses every node — including the top level, which arrives open. */
  collapseAll(): void {
    this.setExpandedAll(false);
  }

  /**
   * Walks the whole tree setting `expanded`.
   *
   * AB#1778083. Previously a mass `expanded = true` was what forced PrimeNG to mount every one of a
   * large tree's remaining nodes in one synchronous pass — large enough on a 343-encounter patient's
   * ~1,600-node tree to freeze the browser. Chunking that walk across animation frames turned out not
   * to fix it: Angular's default (non-OnPush) change detection re-walks the *entire currently-mounted*
   * tree on every signal write, so splitting one mass-mount into N smaller ones multiplied the total
   * change-detection work instead of shrinking it. The actual fix is `<p-tree>`'s own
   * `[virtualScroll]` (`pdm-record-tree.component.html`) — only the rows actually in the viewport are
   * ever mounted, however many nodes are `expanded`, so this stays the simple single-pass walk it was
   * before any of that.
   */
  private setExpandedAll(expanded: boolean): void {
    const walk = (nodes: RecordTreeNode[]): void => {
      for (const node of nodes) {
        const children = (node.children ?? []) as RecordTreeNode[];
        if (children.length > 0) {
          node.expanded = expanded;
          walk(children);
        }
      }
    };
    walk(this.nodes());
    this.nodes.set([...this.nodes()]);
    this.expandStateChanged.emit();
  }

  /**
   * Snapshot of every currently-expanded node's key, parent and child, any depth — the read half of the
   * AB#1766513 round-trip. Leaves are never included: they carry no `children` and so never carry
   * `expanded` either (see {@link setExpandedAll}'s own `children.length > 0` guard), which keeps this
   * symmetric with what {@link applyExpandedKeys} can ever restore.
   */
  getExpandedKeys(): string[] {
    const keys: string[] = [];
    const walk = (nodes: RecordTreeNode[]): void => {
      for (const node of nodes) {
        const children = (node.children ?? []) as RecordTreeNode[];
        if (children.length > 0) {
          // A node this component builds always has a real key (`toTreeNodes`/`toPatientRootNode` both
          // assign one) — but `TreeNode.key` is typed optional, and `?? ''` would fold every keyless
          // node onto one shared `''` sentinel, making them all expand/collapse together as if they
          // were the same node. Skipping a keyless node instead just leaves it out of the snapshot,
          // which is the same "no-op, falls back to whatever default applies" behaviour every other
          // untracked node already gets.
          if (node.expanded && node.key) {
            keys.push(node.key);
          }
          walk(children);
        }
      }
    };
    walk(this.nodes());
    return keys;
  }

  /**
   * Restores a previously-captured {@link getExpandedKeys} snapshot onto the current tree — the write
   * half of the AB#1766513 round-trip. Called only from the tab's own restore path, **after** the
   * `[tree]` setter has already applied its first-load default, so this is what actually overrides that
   * default with what the user had left open.
   *
   * **Deliberately unconditional on `keys.length` — an empty array is a real, distinct value, not
   * "nothing to restore".** `getExpandedKeys()` returns `[]` for a tree the user fully collapsed
   * (nothing is expanded, root included), which is exactly as valid a snapshot as a non-empty one. An
   * earlier version of this method treated `keys.length === 0` as "no snapshot, keep the default" to
   * protect a genuinely first-ever load — but that guard cannot tell "never persisted" apart from
   * "persisted, and it's legitimately empty", so it silently discarded a full Collapse All on every
   * restore (reported live: Collapse All, navigate away, come back — tree is expanded again). The
   * caller already draws that distinction correctly — this is only ever invoked on `options.reselect`
   * (an actual restore), never on a fresh patient selection — so this method can, and must, apply
   * whatever it is given without guessing further.
   *
   * AB#1778083. `onDone` is called synchronously once the walk + re-set finish — kept as a callback
   * (rather than just letting the caller run its own follow-up after calling this) so the signature
   * didn't have to change back and forth while this method's own body was batched across frames and
   * then reverted to a single synchronous walk (see {@link setExpandedAll}'s own doc for why).
   */
  applyExpandedKeys(keys: string[] | null | undefined, onDone?: () => void): void {
    const keySet = new Set(Array.isArray(keys) ? keys : []);
    const walk = (nodes: RecordTreeNode[]): void => {
      for (const node of nodes) {
        const children = (node.children ?? []) as RecordTreeNode[];
        if (children.length > 0) {
          // Mirrors `getExpandedKeys`' own skip of a keyless node — `keySet` can never contain `''`
          // any more, so leave a keyless node's `expanded` exactly as the `[tree]` setter's default
          // already left it rather than deciding its state off a lookup that was never meaningful
          // for it.
          if (node.key) {
            node.expanded = keySet.has(node.key);
          }
          walk(children);
        }
      }
    };
    walk(this.nodes());
    this.nodes.set([...this.nodes()]);
    onDone?.();
  }

  /** `(click)` on a row. Clears the tree-pane *delete target* without collapsing the tree. */
  onRowClick(record: PatExplorerDetailsRecord, index: number): void {
    this.selectedRecord.set(record ?? null);
    this.rowSelected.emit({
      index: record ? index : -1,
      selection: record ? episodeSelectionFromRecord(record, this.columnHeaders()) : null,
    });
  }

  /** Identity for `[dataKey]`-less tracking: the row's position, which is all the payload guarantees. */
  isRowSelected(record: PatExplorerDetailsRecord): boolean {
    return this.selectedRecord() === record;
  }

  /**
   * True for a Focus episode — the one row type whose Open affordance is disabled. `Global` carries
   * the full, unsplit globref (`'MIDFOC(70,'`), so a prefix test is the same one
   * `pt-explorer.component.ts:1220` uses (`this.selectedEncounter.Global.startsWith('MIDFOC(')`) to
   * route a Focus episode through its own `goToForm` flow rather than the generic one. See
   * {@link openFocusNotSupportedTooltip}.
   */
  isFocusEpisode(record: PatExplorerDetailsRecord): boolean {
    return (record?.Global ?? '').startsWith('MIDFOC(');
  }

  /**
   * True when the row's own first field is the server's privacy-block sentinel — mirrors
   * `pt-explorer.component.ts:1226`'s `event.data[Object.keys(event.data)[0]] !== '<Secured Entry>'`
   * guard, which stops a blocked field's raw value from ever reaching the navigation decision.
   */
  private isSecuredEntryFirstField(record: PatExplorerDetailsRecord): boolean {
    const fields = Array.isArray(record?.Fields) ? record.Fields : [];
    return fields[0] === SECURED_ENTRY_SENTINEL;
  }

  /**
   * True when the row's Open affordance should do nothing — a Focus episode (not yet wired, see
   * {@link isFocusEpisode}) or a privacy-blocked field (nothing safe to route on).
   */
  isRowOpenDisabled(record: PatExplorerDetailsRecord): boolean {
    return this.isFocusEpisode(record) || this.isSecuredEntryFirstField(record);
  }

  /**
   * An episode row's Open affordance. `$event.stopPropagation()` at the call site keeps this from also
   * re-triggering the row's own selection change — Open is an action alongside the row's selection,
   * never a replacement for the click that makes it the delete target.
   */
  onOpenRowClick(record: PatExplorerDetailsRecord): void {
    if (record && !this.isRowOpenDisabled(record)) {
      this.openEpisodeRequested.emit(episodeSelectionFromRecord(record, this.columnHeaders()));
    }
  }

  /** A cell's **raw** value, by the column's index into `Fields`. Not for display — see {@link cellText}. */
  cellValue(record: PatExplorerDetailsRecord, column: RecordDetailColumn): string {
    const fields = Array.isArray(record?.Fields) ? record.Fields : [];
    return fields[column.fieldIndex] ?? '';
  }

  /**
   * The **display** text for a cell, through the shared `fieldMarkupText` every other grid in the repo
   * uses (`cm-core/classes/utilities.ts:1444`). It rewrites the two server sentinels: `'<Blocked>'`
   * becomes empty and `'<Secured Entry>'` becomes `Secured Entry`, so a privacy-blocked field reads as
   * prose instead of leaking the marker syntax at the user (R26).
   *
   * `padEmpty` is `false`, matching what Patient Explorer actually ships.
   * `pt-explorer.component.html:119` passes `rowData[0] === '<Secured Entry>'`, but `rowData` there is
   * keyed by *header name* (`buildRows` :950 does `{ [headers[k]]: … }`), so `rowData[0]` is always
   * `undefined` and the argument is always `false`. Rather than reproduce the dead expression, the
   * effective behaviour is stated outright — and it is the right behaviour here regardless: an empty
   * episode cell should stay empty on a screen where the user is choosing what to delete, not be padded
   * to a `--` that could be read as a value.
   */
  cellText(record: PatExplorerDetailsRecord, column: RecordDetailColumn): string {
    return fieldMarkupText(this.cellValue(record, column), false);
  }

  /**
   * The privacy/read-only classes for a cell — the same shared treatment as
   * `pt-explorer.component.ts:1423-1438`'s `returnPrivacyStyle`, from
   * `cm-core/styles/privacy.scss`. Without it a secured row rendered as ordinary text here while the
   * identical row is italicised and lock-marked everywhere else in the app (R26 / CF-025).
   *
   * Two deliberate differences from `returnPrivacyStyle`, both about not double-signalling:
   *
   * 1. **No `.private` lock glyph on column 0 of a secured row.** `.private:after` *is* a lock
   *    (`privacy.scss:4-9`), and this grid already renders one in its leading indicator column — the
   *    D-3 pre-click affordance, which is also the thing carrying the tooltip that explains the
   *    refusal. Two locks per row is worse than one. A `'<Secured Entry>'` **field value** still gets
   *    the full `private private-content` treatment, because that is a *field*-level block inside an
   *    otherwise readable row and has no indicator-column counterpart.
   * 2. **No `.readonlyitem` eye on column 0 either**, for the same reason and with the same trade:
   *    `.readonlyitem:after` is a Font Awesome eye (`privacy.scss:30-35`) and the indicator column now
   *    owns that state outright — {@link isInquiryOnlyRow} renders it as legacy's own middle icon state,
   *    with the tooltip that names it. Patient Explorer puts the eye on the cell because it has no
   *    indicator column to put it in; this grid has one, and one eye per row beats two.
   *
   *    Note this is where the two products source the fact differently, and the difference is worth
   *    keeping: Patient Explorer re-derives read-only on the client from
   *    `midasUser.AuthFunctionsObj.hasOwnProperty(functionCodeInquiry)` (`pt-explorer.component.ts:963`),
   *    while the payload already carries the server's own per-row answer (`IsInquiryOnly`), which is what
   *    is read here — one fewer place for the client's view of a permission to drift from the server's,
   *    and it keeps this component free of an auth dependency it otherwise has no use for.
   */
  cellClass(record: PatExplorerDetailsRecord, column: RecordDetailColumn): string {
    const value = this.cellValue(record, column);
    if (value === SECURED_ENTRY_SENTINEL) {
      return 'private private-content text-nowrap secured-episode';
    }
    if (!this.isSecuredRow(record)) {
      return '';
    }
    return 'text-nowrap secured-episode';
  }

  /** Italicised, as `pt-explorer.component.html:118` does, so the sentinel reads as a state not a value. */
  isSecuredEntryCell(record: PatExplorerDetailsRecord, column: RecordDetailColumn): boolean {
    return this.cellValue(record, column) === SECURED_ENTRY_SENTINEL;
  }

  /**
   * CF-022: a truncating cell needs its full value on hover. `''` suppresses the popup.
   *
   * Built from {@link cellText}, not the raw value — a tooltip repeating `'<Blocked>'` would put back
   * the marker the display text just removed.
   */
  cellTooltip(record: PatExplorerDetailsRecord, column: RecordDetailColumn): string {
    return this.cellText(record, column) || '';
  }

  /**
   * CF-025: the row-level security flag is carried end to end and *shown*.
   *
   * The row is deliberately **not** made unselectable. Legacy lets it be selected and then explains
   * why it cannot be deleted ("This episode is secured…"), and that explanation is the useful part;
   * `[pSelectableRowDisabled]` would replace a reason with silence. D-3 adds the indicator so the
   * refusal is predictable before the click rather than only after it.
   */
  isSecuredRow(record: PatExplorerDetailsRecord): boolean {
    return record?.IsSecured === true;
  }

  /** True when the server says this row cannot be deleted, for whatever reason. */
  isRowNotDeletable(record: PatExplorerDetailsRecord): boolean {
    return record?.CanDelete !== true;
  }

  /**
   * Legacy's **middle** icon state. `Navigator/PatExplorer.vb:26-32, 547-557` picks a row image in a
   * strict three-way order — `SECURED = 2` if `IsSecured`, else `DATA_INQ = 6` if `IsInquiryOnly`, else
   * the plain `DATA = 5` — and this is the `else if` branch. Without it a row the server says the user
   * may read but not write renders identically to a fully writable one, which on a delete screen is the
   * wrong way round: it is exactly the row where the user's expectation of what the button will do is
   * likeliest to be wrong.
   *
   * The flag is the server's, not re-derived (`PatExplorerDetailsRecord.IsInquiryOnly`) — the same
   * reasoning as {@link cellClass}'s second note.
   */
  isInquiryOnlyRow(record: PatExplorerDetailsRecord): boolean {
    return record?.IsInquiryOnly === true;
  }

  /** True when the row has any indicator to draw — the template's single gate. */
  hasRowIndicator(record: PatExplorerDetailsRecord): boolean {
    return this.isSecuredRow(record) || this.isRowNotDeletable(record) || this.isInquiryOnlyRow(record);
  }

  /**
   * The glyph class for the row's leading indicator, in legacy's own precedence order (secured, then
   * inquiry-only, then — ours, not legacy's — not-deletable).
   *
   * All three come from the Alloy icon font (`@symplr-ux/alloy-icons/dist/icons.css`, each
   * `.si-<name>::before` self-contained), deliberately one font for one column: `si-lock`, `si-eye`,
   * `si-ban`.
   *
   * ⚠ This used to read `'si-lock-closed private'`, and **`si-lock-closed` does not exist** — the Alloy
   * set ships `si-lock` and nothing else matching `si-lock*`, so that half of the expression was inert.
   * The padlock the screen actually drew came from `.private:after`, a Font Awesome `\f023` out of the
   * shared `cm-core/styles/privacy.scss:4-9`. It rendered, so the defect was invisible — a dead class
   * name next to an accidental renderer, which is the worse of the two failure modes because nothing
   * looks wrong until someone changes the class list and the lock vanishes for no visible reason.
   * `.private` is dropped here for the same reason: a `.si-lock::before` *and* a `.private:after` on one
   * element is two padlocks.
   */
  rowIndicatorClass(record: PatExplorerDetailsRecord): string {
    if (this.isSecuredRow(record)) {
      return 'si-lock row-indicator--secured';
    }
    if (this.isInquiryOnlyRow(record)) {
      return 'si-eye row-indicator--inquiry';
    }
    return 'si-ban row-indicator--blocked';
  }

  /**
   * Tooltip for the row's leading indicator cell — the same precedence as {@link rowIndicatorClass}, so
   * the words always explain the glyph next to them.
   *
   * A row that is both inquiry-only and non-deletable shows the eye and says so; it does not lose the
   * non-deletable fact, because the row's own `row-not-deletable` class already mutes it and the delete
   * attempt still answers with the server's reason. Two glyphs in a 32px column would be worse.
   */
  rowIndicatorTooltip(record: PatExplorerDetailsRecord): string {
    if (this.isSecuredRow(record)) {
      return this.securedTooltip;
    }
    if (this.isInquiryOnlyRow(record)) {
      return this.inquiryOnlyTooltip;
    }
    return this.isRowNotDeletable(record) ? this.notDeletableTooltip : '';
  }
}
