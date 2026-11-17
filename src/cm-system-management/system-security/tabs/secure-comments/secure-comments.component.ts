import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DoCheck,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  Output,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TreeNode } from 'primeng/api';
import { TreeModule } from 'primeng/tree';
import { timer } from 'rxjs';
import { SecureCommentInfo } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { SecureCommentsTestIds } from './secure-comments.testids';

/**
 * How long `scheduleFullResync` waits before re-applying the expand/collapse snapshot on
 * reactivation — long enough to run after the `MutationObserver`-driven churn a tab switch
 * triggers (a macrotask always runs after every queued microtask has drained), short enough that
 * a correction the user could actually perceive resolves within one interaction, not several.
 */
const RESYNC_DELAY_MS = 50;

/**
 * How long after this tab becomes active a `p-tree` toggle event is treated as suspect rather
 * than a genuine click — see `onNodeToggle`'s docs. A real user click needs at minimum the time
 * to see the newly-visible tab and move the mouse to the toggle; a `MutationObserver`/focus-driven
 * spurious toggle fires within the same burst of activity as reactivation itself.
 */
const SUSPECT_TOGGLE_WINDOW_MS = 300;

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
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SecureCommentsComponent extends MidasTabComponent<SecureCommentInfo> implements DoCheck, AfterViewInit, OnDestroy {
  readonly testIds = SecureCommentsTestIds;
  readonly controlName = SECURE_COMMENTS_CONTROL;

  private readonly hostElement = inject(ElementRef<HTMLElement>);
  /** Bound once in `ngAfterViewInit`, removed in `ngOnDestroy` — a plain field so both hooks share it. */
  private treeClickCaptureListener?: (event: MouseEvent) => void;

  /**
   * The lock-contention message for **this tab only**. Rendered as a persistent bar so the reason
   * stays on screen after the once-per-session modal is dismissed (CF-024: on a `FeatureLevel.System`
   * screen the pre-navigation lock check can never see contention, so this payload message is the
   * only signal there is).
   */
  @Input() lockMessage = '';

  /**
   * The expand/collapse snapshot to seed this build with, keyed by the same content-derived `key` as
   * `buildNode` — covers the synthetic root the same way as every individual item, no
   * special-casing. The parent restores this from pill/session storage across a pill round-trip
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
   * Whether this tab is the one currently selected. Watched for the `false -> true` transition
   * (see `ngDoCheck`/`scheduleFullResync`) so the tree can **re-assert its whole expand/collapse
   * state — root and every individual item alike, the same way — the moment the user switches
   * back to this tab.
   *
   * This tab is never destroyed by an ordinary in-page tab switch — Alloy's `sympl-tab` keeps every
   * tab's content in the light DOM the whole time and only toggles CSS visibility — so `nodes`
   * itself is never lost that way. But `sympl-tabs` also runs a `MutationObserver` over its own
   * subtree and reloads its internal segment bookkeeping on *every* DOM mutation underneath it,
   * including the `<li>` elements `p-tree` inserts and removes as branches expand and collapse; that
   * churn has been observed to leave the root node's own `expanded` flag flipped closed after
   * switching away and back, with every other node's state intact — but the same class of churn
   * could in principle reach any node, so the correction is not limited to the root. Critically, the
   * churn is itself asynchronous (`MutationObserver` callbacks are microtasks; the tab library's own
   * reload is `async`), so correcting at the exact synchronous instant `active` flips to `true`
   * would be provably too early — the corruption can still land *after* that, once this tab's own
   * DOM becomes visible again and re-renders. See `scheduleFullResync` for how the timing is handled
   * without paying for a full tree walk on every change-detection pass.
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
  /** Tracks the `active` Input's own previous value, to detect the `false -> true` transition. */
  private previousActive = false;
  /**
   * Timestamp of the most recent `false -> true` transition, or `undefined` before the first one.
   * Used by `onNodeToggle` to recognise a toggle that fires suspiciously soon after reactivation —
   * see its docs.
   */
  private activatedAt?: number;

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * Attaches `onTreeClickCapture` in the **capture** phase (native `addEventListener(..., true)` —
   * `Renderer2.listen` has no capture option), on the component's own host rather than
   * `.secure-comments-tree` directly, since the tree itself may not exist in the DOM yet at this
   * point (`nodes` is still empty until `theModel` arrives). A capture-phase listener on any ancestor
   * still sees every click on a descendant added to the DOM later — capture runs root-to-target on
   * every dispatch, regardless of when that descendant was inserted.
   */
  override ngAfterViewInit(): void {
    super.ngAfterViewInit();
    this.treeClickCaptureListener = (event: MouseEvent) => this.onTreeClickCapture(event);
    this.hostElement.nativeElement.addEventListener('click', this.treeClickCaptureListener, true);
  }

  override ngOnDestroy(): void {
    if (this.treeClickCaptureListener) {
      this.hostElement.nativeElement.removeEventListener('click', this.treeClickCaptureListener, true);
    }
    super.ngOnDestroy();
  }

  /**
   * Restricts the tree's checkbox toggle to a literal click on the checkbox glyph (AB#1755724).
   * PrimeNG's own row-level `(click)="onNodeClick($event)"` (`primeng/tree`) toggles selection for a
   * click anywhere in `.p-treenode-content`, and this screen's own full-row hover fill
   * (`secure-comments.component.scss`) makes that whole area look like one control.
   *
   * Runs in the CAPTURE phase — before PrimeNG's own row-level bubble-phase listener even receives
   * the event — so it can veto a click before that logic ever runs, for BOTH the row-background/label
   * case and the toggler-arrow case. It deliberately does not rely on PrimeNG's own `toggle()` calling
   * `event.stopPropagation()` to isolate the arrow from the row; that internal behavior is not
   * observed to hold live (see AB#1755724's RCA), so the arrow's expand/collapse is driven directly
   * here instead of trusting it to fall through correctly on its own.
   */
  private onTreeClickCapture(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    // AB#1755906: this listener is bound to the whole component host (see `ngAfterViewInit`'s docs
    // on why), not just the tree — without this guard it also swallowed clicks on the "Expand all" /
    // "Collapse all" buttons above the tree (neither is `.p-checkbox` nor `.p-tree-toggler`, so they
    // fell through to the unconditional `stopPropagation()` below and their own `(click)` handler
    // never ran, in both edit and read-only mode). Anything outside the tree is none of this
    // listener's business.
    if (!target?.closest('.secure-comments-tree')) {
      return;
    }
    if (target.closest('.p-checkbox')) {
      // A literal checkbox click — let it proceed untouched; PrimeNG's own tri-state
      // propagateSelectionUp/Down needs to run via the row's own `onNodeClick`.
      return;
    }

    event.stopPropagation();

    const toggler = target.closest('.p-tree-toggler');
    if (!toggler) {
      // Row background / label / whitespace — do nothing, per AB#1755724.
      return;
    }

    const key = toggler.closest('[data-id]')?.getAttribute('data-id');
    const node = key ? this.findNodeByKey(this.nodes, key) : undefined;
    if (node) {
      node.expanded = !node.expanded;
      this.nodes = [...this.nodes];
      this.onNodeToggle({ node });
    }
  }

  /** Finds a node by its content-derived `key` (see `buildNode`), anywhere in the tree. */
  private findNodeByKey(nodes: TreeNode<SecureCommentInfo>[], key: string): TreeNode<SecureCommentInfo> | undefined {
    for (const node of nodes) {
      if (node.key === key) {
        return node;
      }
      const found = this.findNodeByKey(node.children ?? [], key);
      if (found) {
        return found;
      }
    }
    return undefined;
  }

  /**
   * The tab loads lazily — `theModel` is undefined until the parent's first GET for this tab
   * resolves, and is replaced wholesale on a pill restore, so the tree is (re)built reactively
   * rather than in `ngOnInit`. Also detects the `active` Input's `false -> true` transition (a
   * plain `ngOnChanges` would do the same detection more cheaply, but this class deliberately
   * doesn't implement it alongside `DoCheck` — see the field docs above) and schedules a one-time
   * full-tree correction on it; see `scheduleFullResync`.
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

    // Fires once per reactivation, not on every pass — see `scheduleFullResync`'s docs for why a
    // single deferred correction covers the whole tree at a fraction of the cost a continuous
    // per-node check would, while still catching the churn regardless of exactly when it lands.
    if (this.active && !this.previousActive) {
      this.activatedAt = Date.now();
      if (this.hasBuiltOnce) {
        this.scheduleFullResync();
      }
    }
    this.previousActive = this.active;
  }

  /**
   * Re-applies the last known-correct snapshot onto the whole tree — root and every individual
   * item alike, the same way for both, no special-casing — once, a short delay after this tab is
   * reselected.
   *
   * Deferred rather than run synchronously in `ngDoCheck`: the `sympl-tabs` churn this guards
   * against (see the `active` Input's docs) is itself asynchronous — a `MutationObserver` callback
   * plus the tab library's own `async` reload — so a correction made at the exact synchronous
   * instant `active` flips to `true` can still be undone moments later, once this tab's own DOM
   * becomes visible again and re-renders. A `setTimeout` macrotask runs only after every currently
   * queued microtask (which is what `MutationObserver` callbacks are) has drained, so scheduling the
   * correction this way — rather than checking on every change-detection pass, which would cost a
   * full recursive tree walk on every single cycle for as long as the tab stays open — reliably runs
   * after that churn has already landed, at the cost of one full-tree pass per tab visit instead of
   * one every cycle.
   */
  private scheduleFullResync(): void {
    this.subSink.sink = timer(RESYNC_DELAY_MS).subscribe(() => {
      const expected = new Map(Object.entries(this.expandedState ?? {}));
      // `this.nodes`' own `partialSelected`/selection membership already reflects the current check
      // state (last build or selection change) — no re-derivation needed, just read the form control.
      const selectedKeys = new Set<string>(
        ((this.theForm?.get(this.controlName)?.value as TreeNode<SecureCommentInfo>[]) ?? [])
          .map((node) => node.key)
          .filter((key): key is string => !!key)
      );
      this.applyExpandedState(this.nodes, expected, selectedKeys);
      this.nodes = [...this.nodes];
    });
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

  /**
   * Fired by `p-tree` after it toggles one node — re-captures and emits the full snapshot, unless
   * the toggle is rejected as suspect first.
   *
   * `(onNodeExpand)`/`(onNodeCollapse)` have been observed firing on the root node right after this
   * tab becomes active again, with no click in between — PrimeNG only ever calls its own
   * `collapse()`/`expand()` from a real click or an `ArrowLeft`/`ArrowRight` keydown (verified
   * against `primeng/tree`'s source: there is no other internal caller), and root is the *only*
   * node `p-tree` makes keyboard-focusable (`tabindex="0"`, vs `-1` for everything else) — so a
   * stray key/focus event landing on this tab right as it becomes visible again reaches root and
   * nothing else. A real click needs human reaction time; treating a toggle inside
   * `SUSPECT_TOGGLE_WINDOW_MS` of reactivation as suspect, and rejecting it when a known-good value
   * for that node already exists, blocks that spurious event from ever overwriting the snapshot —
   * without blocking a genuine fast click on some *other* node, or blocking root itself once the
   * window has passed.
   *
   * The same churn fires on the **other** side of a tab switch too — leaving this tab, not just
   * returning to it — and `active` has already flipped to `false` by the time that (asynchronous)
   * event lands (see the `active` Input's docs on ordering). A real click cannot happen on a tab
   * that isn't visible, so any toggle while `!active` is rejected the same way as a suspect
   * reactivation toggle, which is what keeps a switch-away-then-navigate-away from ever persisting a
   * corrupted (e.g. root force-closed) snapshot to pill storage in the first place.
   */
  onNodeToggle(event?: { node?: TreeNode<SecureCommentInfo> }): void {
    const node = event?.node;
    const withinSuspectWindow = this.activatedAt !== undefined && Date.now() - this.activatedAt < SUSPECT_TOGGLE_WINDOW_MS;
    const isSuspect = !this.active || withinSuspectWindow;
    if (isSuspect && node?.key && node.key in (this.expandedState ?? {})) {
      // A known-good value exists for this exact node and the toggle looks suspect — block it:
      // revert to the known value instead of accepting and re-emitting the spurious one.
      node.expanded = this.expandedState[node.key];
      this.nodes = [...this.nodes];
      return;
    }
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

  /**
   * Ties expand state to check state on a live checkbox toggle (AB#1755740 Issue 2) — mirrors legacy
   * `TreeViewTriState.SetTreeNodeState`'s per-set-call `Expand = (state == Checked || Indeterminate)`
   * rule (`Controls/TreeViewTriState.vb:439-484`), which legacy re-applies to every node whose state
   * changes, not just on load.
   *
   * `(onNodeSelect)`/`(onNodeUnselect)` (unlike `(selectionChange)`) carry the exact node that was
   * clicked, which is what makes this possible: `propagateSelectionDown` just set that node and every
   * descendant to the SAME new state uniformly (so they can be set directly, no per-node check
   * needed), and `propagateSelectionUp` just recomputed each ancestor's own `partialSelected` — this
   * runs after `onSelectionChange` (PrimeNG emits `selectionChange` before `onNodeSelect`/
   * `onNodeUnselect` for the same click), so `theForm`'s control already holds the new selection.
   */
  onNodeCheckToggle(event: { node?: TreeNode<SecureCommentInfo> }, checked: boolean): void {
    if (this.isInquiry) {
      return;
    }
    const node = event?.node;
    if (!node) {
      return;
    }

    node.expanded = checked;
    this.setExpanded(node.children ?? [], checked);

    const selectedKeys = new Set<string>(
      ((this.theForm?.get(this.controlName)?.value as TreeNode<SecureCommentInfo>[]) ?? [])
        .map((selected) => selected.key)
        .filter((key): key is string => !!key)
    );
    for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
      if (ancestor.key) {
        ancestor.expanded = selectedKeys.has(ancestor.key) || ancestor.partialSelected === true;
      }
    }

    this.nodes = [...this.nodes];
    this.emitExpandedState();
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

    // The first build in this component instance has no live `nodes` to capture from, so it seeds
    // from the `expandedState` Input instead — empty on a genuine first load (giving `applyExpandedState`'s
    // own "unseen key -> expanded" default, i.e. the whole tree open) or populated on a pill restore
    // (giving back exactly what the user had before switching modules). Every later rebuild in this
    // same instance captures from the live `nodes`, so it cannot undo the user's own navigation.
    const previousExpansion = this.hasBuiltOnce
      ? this.captureExpandedState(this.nodes)
      : new Map(Object.entries(this.expandedState ?? {}));

    const root: TreeNode<SecureCommentInfo> = {
      key: '0',
      label: SECURE_COMMENTS_ROOT_LABEL,
      expanded: true,
      selectable: !this.isInquiry,
      children: children.map((child, index) => this.buildNode(child, '0', index, true)),
    };

    this.nodes = [root];
    this.hasBuiltOnce = true;

    // Selection (and, critically, every node's `partialSelected`) must be derived BEFORE
    // `applyExpandedState` runs below — an unseen node's default expand state is derived from its
    // own checked/indeterminate state (AB#1755740), which only exists once this has run.
    const selection = this.deriveSelection(this.nodes);
    const selectedKeys = new Set<string>(
      selection.map((node) => node.key).filter((key): key is string => !!key)
    );

    // The root is restored the same way as every individual item — no special-casing — via the
    // same snapshot lookup `applyExpandedState` applies to the whole tree uniformly.
    this.applyExpandedState(this.nodes, previousExpansion, selectedKeys);
    this.emitExpandedState();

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

  /**
   * Re-applies a captured `expanded` snapshot onto the freshly rebuilt nodes, matched by key.
   *
   * A key with no captured snapshot value (a genuine first load, or a branch that did not exist on
   * the previous build) defaults to expanded **only when it has any checked or indeterminate
   * descendant** — mirroring legacy `TreeViewTriState.SetTreeNodeState`'s `Expand = (state == Checked
   * || Indeterminate)` rule (`Controls/TreeViewTriState.vb:439-484`), which legacy applies on every
   * state-set, including the initial `TreeBuild()`. An all-unchecked branch therefore opens collapsed
   * by default (AB#1755740 Issue 1), the same as a fresh WinForms `TreeNode` that never had `.Expand()`
   * called on it.
   */
  private applyExpandedState(
    nodes: TreeNode<SecureCommentInfo>[],
    state: Map<string, boolean>,
    selectedKeys: Set<string>
  ): void {
    nodes.forEach((node) => {
      if (node.key) {
        node.expanded = state.has(node.key) ? state.get(node.key) : selectedKeys.has(node.key) || node.partialSelected === true;
      }
      this.applyExpandedState(node.children ?? [], state, selectedKeys);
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
