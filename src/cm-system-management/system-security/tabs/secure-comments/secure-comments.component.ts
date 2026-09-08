import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DoCheck, EventEmitter, Input, Output, ViewEncapsulation } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TreeNode } from 'primeng/api';
import { TreeModule } from 'primeng/tree';
import { SecureCommentInfo } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { SecureCommentsTestIds } from './secure-comments.testids';

/** The single control tab 2 owns. Exported so the parent builds the group with the same name. */
export const SECURE_COMMENTS_CONTROL = 'SecuredNodes';

/** Root node caption, verbatim from legacy `SecureCommentMaint.vb TreeBuild:169`. */
export const SECURE_COMMENTS_ROOT_LABEL = 'All Comments';

/**
 * Product-code → display label remap, verbatim from `TreeBuild:175-186`. Keyed off `DisplayName`
 * (legacy switches on `scinfo.DisplayName`, **not** `Code`, for the product tier) and falling through
 * to `'Unknown'` for anything else — so a product the server adds later renders visibly wrong rather
 * than invisibly absent, exactly as legacy does.
 */
const PRODUCT_LABELS: Readonly<Record<string, string>> = {
  CM: 'Care Management',
  SKR: 'Seeker',
  ALL: 'System',
};

/**
 * Tab 2 of System Security — Secure Comment Maintenance (legacy `SecureCommentMaint.vb`, function
 * code `SCM`). A tri-state checkbox tree over every securable comment field in the product.
 *
 * **The tree is bound into the reactive form, not held as a plain component field.** The selected
 * node array lives on a `FormControl` (`SecuredNodes`) inside tab 2's own `FormGroup`, and every
 * selection change calls `markAsDirty()` on it. A tree held outside the form would be invisible to
 * the parent's dirty evaluation, so tab 2 would never be included in the save fan-out and the
 * Unsaved Changes modal would not fire for it — the user's only edits on this tab, silently lost.
 *
 * **What is actually saved is `theModel`**, the whole `SecureCommentInfo` graph, sent back in full.
 * The tree nodes hold references into that same graph, so a selection change writes `Secured`
 * straight onto it. That reproduces legacy `SecureCommentsUpdateFromTree:128-152` exactly, including
 * its two non-obvious rules:
 *
 * 1. **Only nodes with a non-empty `Code` are written.** Legacy assigns `node.Tag = scinfo` only in
 *    the `Code <> ""` branch (`BuildChildNodes:291-299`); grouping tiers, product tiers and the
 *    synthetic root have no Tag, so their `Secured` is echoed back exactly as received.
 * 2. **A mixed (partially selected) node is left untouched.** Legacy's `Select Case` handles only
 *    `Checked` and `Unchecked`; `Mixed` falls through and preserves the loaded value.
 */
@Component({
  selector: 'cm-secure-comments',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './secure-comments.component.html',
  styleUrls: ['./secure-comments.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, TreeModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SecureCommentsComponent extends MidasTabComponent<SecureCommentInfo> implements DoCheck {
  readonly testIds = SecureCommentsTestIds;
  readonly controlName = SECURE_COMMENTS_CONTROL;

  /**
   * The lock-contention message for **this tab only**. Rendered as a persistent bar so the reason
   * stays on screen after the once-per-session modal is dismissed (CF-024: on a `FeatureLevel.System`
   * screen the pre-navigation lock check can never see contention, so this payload message is the
   * only signal there is).
   */
  @Input() lockMessage = '';

  /**
   * The expand/collapse snapshot to seed this build with, keyed by the same content-derived `key` as
   * `buildNode` — the parent restores this from pill/session storage across a pill round-trip
   * (module switch away and back destroys this whole component, losing `nodes` and `hasBuiltOnce`
   * entirely, so a real first load and a restored one are told apart only by whether the parent
   * hands down a snapshot here). Left `{}` on a genuine first load, which is exactly what makes the
   * tree open in full — see `buildTree`.
   */
  @Input() expandedState: Record<string, boolean> = {};

  /**
   * Emits the full expand/collapse snapshot every time it changes — an individual node's toggle, or
   * Expand/Collapse all — so the parent can keep it current in pill storage without waiting for
   * some other save/unmount hook to capture it.
   */
  @Output() expandedStateChange = new EventEmitter<Record<string, boolean>>();

  /**
   * Whether this tab is the one currently selected. Read continuously (see `ngDoCheck`, not just on
   * the transition into `true`) so the tree can **re-assert** its expand/collapse state whenever the
   * user has this tab open.
   *
   * This tab is never destroyed by an ordinary in-page tab switch — Alloy's `sympl-tab` keeps every
   * tab's content in the light DOM the whole time and only toggles CSS visibility — so `nodes`
   * itself is never lost that way. But `sympl-tabs` also runs a `MutationObserver` over its own
   * subtree and reloads its internal segment bookkeeping on *every* DOM mutation underneath it,
   * including the `<li>` elements `p-tree` inserts and removes as branches expand and collapse; that
   * churn has been observed to leave the root node's own `expanded` flag flipped closed after
   * switching away and back, with every other node's state intact. Critically, that churn is itself
   * asynchronous (`MutationObserver` callbacks are microtasks; the tab library's own reload is
   * `async`), so correcting only on the synchronous instant `active` flips to `true` (`ngOnChanges`)
   * is provably too early — the corruption can still land *after* that correction runs, once the
   * tree's own DOM becomes visible again and re-renders. `ngDoCheck` re-checks on every change
   * detection pass instead, so it catches the drift whenever it actually lands, not just at the
   * activation instant.
   */
  @Input() active = false;

  /** The PrimeNG tree, rebuilt whenever the parent supplies a new `theModel`. */
  nodes: TreeNode<SecureCommentInfo>[] = [];

  /**
   * Set once the tree has been built for the first time **in this component instance**. Guards
   * which expand/collapse snapshot a rebuild seeds from: a *later* rebuild (`theModel` replaced
   * wholesale after a save, or on a lock-message refresh) captures from the live `nodes` so it
   * cannot undo the user's own navigation; the first build in this instance has no live `nodes` yet
   * and seeds from the `expandedState` Input instead (see class docs on that Input).
   */
  private hasBuiltOnce = false;

  /**
   * Manual diffing for `theModel`/`isInquiry`, done here rather than via `ngOnChanges` — Angular's
   * own lint rule (`@angular-eslint/no-conflicting-lifecycle`) flags a class that implements both
   * `OnChanges` and `DoCheck`, because `ngDoCheck` already runs on every pass `ngOnChanges` would,
   * so splitting the "did this Input change" logic across both hooks is exactly the kind of
   * ordering trap that rule exists to catch. Tracking the previous values here keeps everything in
   * the one hook this component actually needs continuous checking for (see the `active` Input).
   */
  private previousTheModel?: SecureCommentInfo;
  private previousIsInquiry?: boolean;

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * The tab loads lazily — `theModel` is undefined until the parent's first GET for this tab
   * resolves, and is replaced wholesale on a pill restore, so the tree is (re)built reactively
   * rather than in `ngOnInit`. Also re-asserts this tab's own expand/collapse state whenever it
   * drifts while active — see the `active` Input's docs for why that has to be continuous rather
   * than a one-shot check.
   */
  ngDoCheck(): void {
    if (this.theModel !== this.previousTheModel) {
      this.previousTheModel = this.theModel;
      this.buildTree();
    }
    if (this.isInquiry !== this.previousIsInquiry) {
      this.previousIsInquiry = this.isInquiry;
      this.applySelectable(this.nodes);
      this.nodes = [...this.nodes];
    }

    if (!this.active || !this.hasBuiltOnce) {
      return;
    }
    const expected = new Map(Object.entries(this.expandedState ?? {}));
    if (this.driftedFrom(this.nodes, expected)) {
      // eslint-disable-next-line no-console
      console.log('[SecureComments] ngDoCheck() correcting drift', Object.fromEntries(expected));
      this.applyExpandedState(this.nodes, expected);
      this.nodes = [...this.nodes];
    }
  }

  /**
   * True if any node's live `expanded` disagrees with the snapshot. Deliberately reads from the
   * `expandedState` Input, **not** a fresh `captureExpandedState(this.nodes)`: the whole point is to
   * compare the (possibly corrupted) live tree against the *last known-correct* copy, which is
   * `expandedState` — fed by every `emitExpandedState()` call this component itself has made
   * (`(expandedStateChange)="secureCommentsExpandedState = $event"` in the parent template updates it
   * synchronously on every emit) — because the parent holding it never touches the tree's DOM at all,
   * so nothing that corrupts `nodes` can reach it.
   */
  private driftedFrom(nodes: TreeNode<SecureCommentInfo>[], expected: Map<string, boolean>): boolean {
    for (const node of nodes) {
      const wanted = node.key ? (expected.has(node.key) ? expected.get(node.key) : true) : undefined;
      if (wanted !== undefined && !!node.expanded !== wanted) {
        return true;
      }
      if (this.driftedFrom(node.children ?? [], expected)) {
        return true;
      }
    }
    return false;
  }

  /** True when there is nothing to show — an explicit empty state rather than a blank panel. */
  get isEmptyTree(): boolean {
    return this.nodes.length === 0;
  }

  /** Expands every node. Prototype-derived affordance; legacy had no expand/collapse buttons (D-3). */
  expandAll(): void {
    this.setExpanded(this.nodes, true);
    this.nodes = [...this.nodes];
    this.emitExpandedState();
  }

  /** Collapses every node. */
  collapseAll(): void {
    this.setExpanded(this.nodes, false);
    this.nodes = [...this.nodes];
    this.emitExpandedState();
  }

  /** Fired by `p-tree` after it toggles one node — re-captures and emits the full snapshot. */
  onNodeToggle(): void {
    this.emitExpandedState();
  }

  /**
   * PrimeNG hands back the full selected-node array (checkbox mode propagates up and down by
   * default, which is what produces the tri-state parent roll-up legacy drew with a mixed icon).
   *
   * Two things happen here and both matter: the array is written onto the form control so the parent
   * can see tab 2 as dirty, and `Secured` is pushed back onto the underlying `SecureCommentInfo`
   * graph so the save payload carries it. `markAsDirty()` is explicit because assigning through
   * `setValue` on a control the template does not two-way-bind does not mark it dirty on its own.
   */
  onSelectionChange(selection: TreeNode<SecureCommentInfo>[]): void {
    if (this.isInquiry) {
      return;
    }
    const control = this.theForm?.get(this.controlName);
    control?.setValue(selection ?? [], { emitEvent: false });
    control?.markAsDirty();
    control?.markAsTouched();
    this.writeSecuredFromTree(this.nodes);
  }

  /** Label for one node, following `BuildChildNodes` precisely (see class docs). */
  private nodeLabel(info: SecureCommentInfo, isProductTier: boolean): string {
    if (isProductTier) {
      return PRODUCT_LABELS[info?.DisplayName ?? ''] ?? 'Unknown';
    }
    if (info?.Code) {
      // A field whose DisplayName the server could not resolve comes back as the literal "UNKNOWN";
      // showing that to a System Manager naming a comment field is useless, so legacy falls back to
      // the internal Name. Keep the exact-case comparison legacy uses.
      return info.DisplayName === 'UNKNOWN' ? (info.Name ?? '') : (info.DisplayName ?? '');
    }
    return info?.DisplayName ?? '';
  }

  /**
   * Rebuilds the node tree from `theModel` and re-derives the selection.
   *
   * The synthetic root ("All Comments") carries no `data`, mirroring legacy's Tag-less root node:
   * it exists to give the user one place to select or clear everything, and nothing is ever
   * persisted for it.
   */
  private buildTree(): void {
    const children = this.theModel?.ChildComments ?? [];
    // eslint-disable-next-line no-console
    console.log('[SecureComments] buildTree()', {
      hasBuiltOnce: this.hasBuiltOnce,
      childCommentsCount: children.length,
      expandedStateInput: JSON.stringify(this.expandedState),
    });
    if (children.length === 0) {
      this.nodes = [];
      this.theForm?.get(this.controlName)?.setValue([], { emitEvent: false });
      return;
    }

    // The first build in this component instance has no live `nodes` to capture from, so it seeds
    // from the `expandedState` Input instead — empty on a genuine first load (giving `applyExpandedState`'s
    // own "unseen key -> expanded" default, i.e. the whole tree open) or populated on a pill restore
    // (giving back exactly what the user had before switching modules). Every later rebuild in this
    // same instance captures from the live `nodes`, so it cannot undo the user's own navigation.
    const previousExpansion = this.hasBuiltOnce
      ? this.captureExpandedState(this.nodes)
      : new Map(Object.entries(this.expandedState ?? {}));
    // eslint-disable-next-line no-console
    console.log('[SecureComments] buildTree() seeding from', this.hasBuiltOnce ? 'live nodes' : 'expandedState Input', Object.fromEntries(previousExpansion));

    const root: TreeNode<SecureCommentInfo> = {
      key: '0',
      label: SECURE_COMMENTS_ROOT_LABEL,
      expanded: true,
      selectable: !this.isInquiry,
      children: children.map((child, index) => this.buildNode(child, '0', index, true)),
    };

    this.nodes = [root];
    this.hasBuiltOnce = true;

    this.applyExpandedState(this.nodes, previousExpansion);
    // eslint-disable-next-line no-console
    console.log('[SecureComments] buildTree() root.expanded after applyExpandedState =', root.expanded);
    this.emitExpandedState();

    const selection = this.deriveSelection(this.nodes);
    this.theForm?.get(this.controlName)?.setValue(selection, { emitEvent: false });
  }

  /** Snapshots `expanded` per node key and pushes it to the parent, for pill storage. */
  private emitExpandedState(): void {
    this.expandedStateChange.emit(Object.fromEntries(this.captureExpandedState(this.nodes)));
  }

  /** Snapshots `expanded` per node key, before a rebuild discards the current node objects. */
  private captureExpandedState(nodes: TreeNode<SecureCommentInfo>[]): Map<string, boolean> {
    const state = new Map<string, boolean>();
    const visit = (node: TreeNode<SecureCommentInfo>): void => {
      if (node.key) {
        state.set(node.key, !!node.expanded);
      }
      (node.children ?? []).forEach(visit);
    };
    nodes.forEach(visit);
    return state;
  }

  /** Re-applies a captured `expanded` snapshot onto the freshly rebuilt nodes, matched by key. */
  private applyExpandedState(nodes: TreeNode<SecureCommentInfo>[], state: Map<string, boolean>): void {
    nodes.forEach((node) => {
      if (node.key) {
        node.expanded = state.has(node.key) ? state.get(node.key) : true;
      }
      this.applyExpandedState(node.children ?? [], state);
    });
  }

  /**
   * `key` is required for PrimeNG's checkbox propagation to work at all: when
   * `propagateSelectionDown` adds a node to the selection it pushes a *shallow clone*
   * (`primeng/tree`'s `filterUnselectableChildren`), not the node reference itself, so PrimeNG's own
   * `findIndexInSelection` falls back to matching by `key`. Without one, a freshly checked node's
   * clone never matches the real node — the checkbox silently fails to show as checked (unchecking
   * still works because those nodes reach `selection` by real reference via `deriveSelection`).
   *
   * **Content-derived, not positional.** A leaf's `Code` is the field's real identifier and is
   * stable by construction. A grouping tier (root, product tier) has no `Code` at all — it's a pure
   * UI grouping — so its key is built from its own label plus its parent's key instead of its array
   * index. This is what keeps the expand/collapse snapshot (`expandedState`) valid across a rebuild
   * whose `ChildComments` happen to come back in a different order (grouping tiers, being enumerated
   * server-side rather than from a fixed ordered list, are exactly the nodes with no server-assigned
   * order guarantee) — a positional key would silently point the snapshot at the wrong node the
   * moment order shifts, and a grouping tier has no `Code` to fall back on to notice the mismatch.
   */
  private buildNode(info: SecureCommentInfo, parentKey: string, index: number, isProductTier = false): TreeNode<SecureCommentInfo> {
    const identity = info?.Code || this.nodeLabel(info, isProductTier) || `#${index}`;
    const key = `${parentKey}/${identity}`;
    const children = info?.ChildComments ?? [];
    return {
      key,
      label: this.nodeLabel(info, isProductTier),
      data: info,
      expanded: isProductTier,
      selectable: !this.isInquiry,
      children: children.map((child, childIndex) => this.buildNode(child, key, childIndex)),
    };
  }

  /**
   * Derives the initial checkbox selection from `Secured`, bottom-up.
   *
   * A leaf is selected when `Secured` is true. A parent is selected only when **every** descendant
   * is, and is `partialSelected` when some but not all are — which is the mixed state legacy drew
   * with its third icon. Doing this bottom-up (rather than trusting a `Secured` flag on parent tiers)
   * is what keeps the display consistent with the leaves that are actually persisted.
   */
  private deriveSelection(nodes: TreeNode<SecureCommentInfo>[]): TreeNode<SecureCommentInfo>[] {
    const selected: TreeNode<SecureCommentInfo>[] = [];
    const visit = (node: TreeNode<SecureCommentInfo>): { total: number; on: number } => {
      const children = node.children ?? [];
      if (children.length === 0) {
        const isOn = node.data?.Secured === true;
        if (isOn) {
          selected.push(node);
        }
        return { total: 1, on: isOn ? 1 : 0 };
      }

      let total = 0;
      let on = 0;
      children.forEach((child) => {
        const counts = visit(child);
        total += counts.total;
        on += counts.on;
      });

      if (total > 0 && on === total) {
        node.partialSelected = false;
        selected.push(node);
      } else {
        node.partialSelected = on > 0;
      }
      return { total, on };
    };

    nodes.forEach((node) => visit(node));
    return selected;
  }

  /**
   * Pushes the current check state back onto the `SecureCommentInfo` graph — the object the save
   * payload is built from. See the class docs for the two rules this reproduces.
   */
  private writeSecuredFromTree(nodes: TreeNode<SecureCommentInfo>[]): void {
    const selection: TreeNode<SecureCommentInfo>[] = this.theForm?.get(this.controlName)?.value ?? [];
    // Matched by `key`, not object identity: PrimeNG's checkbox propagation pushes a shallow clone
    // of a freshly checked node into `selection`, not the node reference itself (see `buildNode`).
    const selectedKeys = new Set<string>(selection.map((node) => node.key).filter((key): key is string => !!key));

    const visit = (node: TreeNode<SecureCommentInfo>): void => {
      const info = node.data;
      // Only Code-bearing nodes are persisted; a grouping tier's Secured is echoed back untouched.
      if (info?.Code) {
        if (node.key && selectedKeys.has(node.key)) {
          info.Secured = true;
        } else if (!node.partialSelected) {
          info.Secured = false;
        }
        // partialSelected: legacy's Mixed case writes nothing, so neither do we.
      }
      (node.children ?? []).forEach((child) => visit(child));
    };

    nodes.forEach((node) => visit(node));
  }

  private setExpanded(nodes: TreeNode<SecureCommentInfo>[], expanded: boolean): void {
    nodes.forEach((node) => {
      if (node.children?.length) {
        node.expanded = expanded;
        this.setExpanded(node.children, expanded);
      }
    });
  }

  /**
   * A locked tab is read-only, and `p-tree` has no read-only mode — `selectable: false` per node is
   * the only way to stop the checkboxes responding. Applied recursively so a nested field cannot be
   * toggled through an expanded branch.
   */
  private applySelectable(nodes: TreeNode<SecureCommentInfo>[]): void {
    nodes.forEach((node) => {
      node.selectable = !this.isInquiry;
      this.applySelectable(node.children ?? []);
    });
  }
}
