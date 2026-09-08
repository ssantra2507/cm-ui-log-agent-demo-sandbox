import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnChanges, SimpleChanges, ViewEncapsulation } from '@angular/core';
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
export class SecureCommentsComponent extends MidasTabComponent<SecureCommentInfo> implements OnChanges {
  readonly testIds = SecureCommentsTestIds;
  readonly controlName = SECURE_COMMENTS_CONTROL;

  /**
   * The lock-contention message for **this tab only**. Rendered as a persistent bar so the reason
   * stays on screen after the once-per-session modal is dismissed (CF-024: on a `FeatureLevel.System`
   * screen the pre-navigation lock check can never see contention, so this payload message is the
   * only signal there is).
   */
  @Input() lockMessage = '';

  /** The PrimeNG tree, rebuilt whenever the parent supplies a new `theModel`. */
  nodes: TreeNode<SecureCommentInfo>[] = [];

  /**
   * Set once the tree has been built for the first time. Guards the one-time full expand below:
   * the prototype shows the whole tree open on first load, but a *later* rebuild (`theModel`
   * replaced wholesale after a save, or on a lock-message refresh) must not snap every branch the
   * user collapsed back open — that would undo their own navigation on every unrelated re-render.
   */
  private hasBuiltOnce = false;

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * The tab loads lazily — `theModel` is undefined until the parent's first GET for this tab
   * resolves, and is replaced wholesale on a pill restore, so the tree is (re)built from the input
   * rather than in `ngOnInit`.
   */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.theModel) {
      this.buildTree();
    }
    if (changes.isInquiry) {
      this.applySelectable(this.nodes);
      this.nodes = [...this.nodes];
    }
  }

  /** True when there is nothing to show — an explicit empty state rather than a blank panel. */
  get isEmptyTree(): boolean {
    return this.nodes.length === 0;
  }

  /** Expands every node. Prototype-derived affordance; legacy had no expand/collapse buttons (D-3). */
  expandAll(): void {
    this.setExpanded(this.nodes, true);
    this.nodes = [...this.nodes];
  }

  /** Collapses every node. */
  collapseAll(): void {
    this.setExpanded(this.nodes, false);
    this.nodes = [...this.nodes];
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
    if (children.length === 0) {
      this.nodes = [];
      this.theForm?.get(this.controlName)?.setValue([], { emitEvent: false });
      return;
    }

    const previousExpansion = this.captureExpandedState(this.nodes);

    const root: TreeNode<SecureCommentInfo> = {
      key: '0',
      label: SECURE_COMMENTS_ROOT_LABEL,
      expanded: true,
      selectable: !this.isInquiry,
      children: children.map((child, index) => this.buildNode(child, '0', index, true)),
    };

    this.nodes = [root];

    if (!this.hasBuiltOnce) {
      // First load: the prototype opens the whole tree, not just the root and product tiers.
      this.setExpanded(this.nodes, true);
      this.hasBuiltOnce = true;
    } else {
      // Every later rebuild keeps whatever the user had open/closed instead of reverting to the
      // just-loaded default.
      this.applyExpandedState(this.nodes, previousExpansion);
    }

    const selection = this.deriveSelection(this.nodes);
    this.theForm?.get(this.controlName)?.setValue(selection, { emitEvent: false });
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
   */
  private buildNode(info: SecureCommentInfo, parentKey: string, index: number, isProductTier = false): TreeNode<SecureCommentInfo> {
    const key = `${parentKey}-${index}`;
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
