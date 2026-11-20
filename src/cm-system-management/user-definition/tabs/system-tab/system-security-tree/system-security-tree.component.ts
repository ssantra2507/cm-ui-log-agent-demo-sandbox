import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TreeNode } from 'primeng/api';
import { TreeModule } from 'primeng/tree';
import { Subscription, timer } from 'rxjs';
import { UserDefnSystemSecurity, UserDefnTreeNodeDefinition } from 'src/cm-model/user-definition';

/** The OID of the "SYSTEM MANAGER" security. Legacy's own magic number — `usersecurity.Security.OID = 1`. */
export const SYSTEM_MANAGER_SECURITY_OID = 1;

/**
 * How long `scheduleFullResync` waits before re-applying the expand/collapse snapshot on
 * reactivation — see `active`'s doc comment. Mirrors `secure-comments.component.ts`'s own
 * `RESYNC_DELAY_MS`, the sibling `p-tree` screen this pattern is ported from.
 */
const RESYNC_DELAY_MS = 50;

/**
 * How long after this tab becomes active a `p-tree` toggle event is treated as suspect rather
 * than a genuine click — see `onNodeToggle`'s docs. Mirrors `secure-comments.component.ts`'s own
 * `SUSPECT_TOGGLE_WINDOW_MS`.
 */
const SUSPECT_TOGGLE_WINDOW_MS = 300;

/**
 * Hierarchical tri-state security tree.
 *
 * **Shared** — built once here and used four times: User Definition's System tab and Worklist tab
 * (18.20, the latter via {@link WorklistSecurityTreeComponent}) and Role Definition's two equivalents
 * (18.22).
 *
 * ### The tree is server-defined, not a hardcoded module list
 * Both the node structure and the selectable securities come from the server —
 * `GET api/UserDefinition/treedefinitions` (`UserDefTreeDefsGet`) and
 * `GET api/UserDefinition/securities` (`UserDefSecuritiesGet`). Legacy builds it the same way, by walking
 * the `ParentOID`/`ChildOID` edges and hanging the matching security off each node
 * (`SystemManager/UserDefinition.vb TreesBuild`, :4946-5010). A client-side constant tree — which the
 * engineering task's sketch proposed — would silently diverge from a site's real security set on the next
 * release, and would drop any site-specific security entirely.
 *
 * ### Tri-state
 * PrimeNG's `p-tree` with `selectionMode="checkbox"` owns the propagation: checking a parent checks every
 * descendant, and a partially-selected parent renders `partialSelected` (the indeterminate box). That is
 * the same control and the same mode the existing Secure Comment Maintenance tree uses
 * (`src/cm-system-management/system-security/tabs/secure-comments/`), so the two security trees in the
 * product behave identically rather than each inventing propagation.
 *
 * **Only leaf-level grants are persisted.** A parent node is a grouping in the tree definitions, and
 * legacy's `SSFindChecks` walk collects the checked *securities*; a parent that is checked only because
 * all of its children are must not add a security of its own. {@link selectedSecurityOIDsChange}
 * therefore emits the checked nodes that carry a real security OID, which is exactly what the save writes.
 *
 * ### Sub-level Security
 * The **Sub-level Security** radio group is rendered in a panel to the right of the tree when enabled
 * (`showSubLevelSecurity` Input = true). Legacy's group is `Visible = False` by default and applies only
 * to specific securities (UserDefinition.vb:1910-1942). The panel shows when: a node with SubLevelSecurity
 * is both focused and checked, its parent does not have SubLevelSecurity, and if it has children, at least
 * one child with SubLevelSecurity is checked. The three options are: "0" = Full Access, "1" = Episode Display
 * No Data Access, "2" = Episode Display Blocked. Only the System tab uses this; Worklist tabs do not.
 *
 * ### What it deliberately does not do
 * - It does not own the "System Manager" checkbox. That lives on the System tab beside the tree. On the
 *   **save** side legacy treats it as a *replacement* for the tree's contents rather than a node in it:
 *   when it is checked the payload is the single OID-1 security and nothing else. On the **display** side
 *   the System tab now drives it as a select-all over this tree (see that component), which is what
 *   {@link visibleSecurityOIDs} exists for. The OID-1 security is never itself a node here — `buildTree`
 *   excludes it explicitly.
 */
@Component({
  selector: 'cm-system-security-tree',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './system-security-tree.component.html',
  styleUrls: ['./system-security-tree.component.scss'],
  imports: [CommonModule, FormsModule, TreeModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SystemSecurityTreeComponent implements OnChanges, OnDestroy {
  /** Every security the site defines, from `UserDefSecuritiesGet`. */
  @Input() securities: UserDefnSystemSecurity[] = [];

  /** The parent/child edges, from `UserDefTreeDefsGet`. */
  @Input() treeDefinitions: UserDefnTreeNodeDefinition[] = [];

  /** The securities currently granted, by OID. */
  @Input() selectedSecurityOIDs: number[] = [];

  /**
   * The user's actual SystemSecurity array with their specific SubLevelSecurity values.
   * This overrides the reference data's "Y" values when building subLevelSecurityByOID.
   */
  @Input() userSystemSecurities: UserDefnSystemSecurity[] = [];

  /**
   * Read-only mode. `p-tree`'s own `selectionMode` is switched off rather than relying on a CSS
   * disabled look, because a visually-disabled tree whose checkboxes still toggle is one shape of the
   * inquiry-mode gap CF-014 describes.
   */
  @Input() disabled = false;

  /**
   * Node names (case-insensitive prefix) whose branch is excluded from the tree entirely. Used for the
   * Seeker exclusion: Seeker is out of scope for this migration, so its branch is not shown — see the
   * engg-task's divergence table. Excluded nodes' securities are still carried on the record by
   * {@link selectedSecurityOIDs} round-tripping, so hiding the branch does not revoke it.
   */
  @Input() excludedNamePrefixes: string[] = [];

  /**
   * Whether to show the sub-level security panel. Only the System tab has sub-level security;
   * Worklist tabs do not. Defaults to false.
   */
  @Input() showSubLevelSecurity = false;

  @Input() testId = '';

  /**
   * Position keys (`${parentOID}>${childOID}`) that should render expanded on this component instance's
   * FIRST build — i.e. a pill restore handing back the last snapshot {@link expandedPositionsChange}
   * emitted before the previous instance was torn down. `null` (the default) means "no restore
   * happened", so the normal first-build default applies (root expanded, everything else collapsed,
   * {@link buildTree}'s `isRoot` rule). A non-null value — even `[]`, meaning the user had collapsed
   * everything including the root — is honoured exactly instead of falling back to that default; see
   * AB#1809346. Only consulted when {@link buildTree}'s own live `previousExpansion` (carried across a
   * same-instance rebuild, e.g. a selection change) has no entry for a position, so it never overrides
   * state the user is still editing.
   *
   * The host is expected to round-trip this the same way `secure-comments.component.ts` round-trips its
   * own `expandedState`, reflecting every {@link expandedPositionsChange} emission straight back down
   * onto this same Input (e.g. `[initialExpandedPositions]="x" (expandedPositionsChange)="x = $event"`),
   * so a *later* pill restore in a brand-new instance still sees the latest genuine state. **Not**,
   * however, what `scheduleFullResync`/`onNodeToggle` compare against for their own suspect-toggle
   * correction — that needs a baseline available the instant this instance's first build completes, with
   * no dependency on the host's round trip actually having landed yet, so it uses
   * {@link lastEmittedPositions} instead; see that field's own doc comment.
   */
  @Input() initialExpandedPositions: string[] | null = null;

  /**
   * Whether this tab is the one currently selected/visible. Watched for the `false -> true` transition
   * (see `ngOnChanges`/`scheduleFullResync`) so the tree can re-assert its whole expand/collapse state —
   * root and every individual node alike — the moment the user switches back to it.
   *
   * **Why this exists (AB#1809346):** the host's `sympl-tabs` runs a `MutationObserver` over its own
   * subtree and reloads its internal segment bookkeeping on every DOM mutation underneath it, including
   * the `<li>` elements `p-tree` inserts/removes as branches expand and collapse. That churn has been
   * observed (first diagnosed and fixed for the Secure Comment Maintenance tree —
   * `secure-comments.component.ts`, whose `active` Input this ports) to fire a spurious
   * expand/collapse toggle on the root node right as a tab's visibility changes — on EITHER side of the
   * switch, activating or deactivating — with no real click involved. Without a guard, that spurious
   * toggle gets captured as if it were genuine, collapsing the root in the snapshot persisted to pill
   * storage regardless of what the user actually expanded. See `onNodeToggle` and `scheduleFullResync`.
   */
  @Input() active = false;

  /** The checked securities' OIDs, leaf grants only. */
  @Output() selectedSecurityOIDsChange = new EventEmitter<number[]>();

  /**
   * Emitted with the offending node name when an edge's parent cannot be found, i.e. the tree could not
   * be built completely. Legacy shows "All securities not displayed. {node} Please contact Midas+
   * Support." at that point (UserDefinition.vb:4990) — surfaced as an output so the host raises the modal
   * rather than this component reaching for a modal service from inside `cm-core`.
   */
  @Output() buildIncomplete = new EventEmitter<string>();

  /**
   * Emits the full expand/collapse snapshot every time it genuinely changes — a chevron click, a
   * double-click, or a checkbox-driven ancestor re-expand — so the host can keep
   * {@link initialExpandedPositions} (and its own pill-storage copy) current without waiting for some
   * other save/unmount hook to pull it. Mirrors `secure-comments.component.ts`'s `expandedStateChange`.
   */
  @Output() expandedPositionsChange = new EventEmitter<string[]>();

  protected readonly nodes = signal<TreeNode[]>([]);
  protected readonly selection = signal<TreeNode[]>([]);

  /**
   * The OID of the currently focused/selected security (clicked label or checkbox, not necessarily checked).
   * Used to show the sub-level security panel. Storing OID instead of TreeNode reference because the tree
   * rebuilds on every ngOnChanges, creating new TreeNode objects that would make a node reference stale.
   */
  protected readonly focusedSecurityOID = signal<number | null>(null);

  /**
   * Each security's `SubLevelSecurity` as loaded, so the save can write back the value the record
   * already had. The web UI has no editor for it (see the class doc), and re-emitting `'0'` for
   * everything would silently downgrade every sub-level restriction configured in the legacy client.
   */
  private readonly subLevelSecurityByOID = new Map<number, UserDefnSystemSecurity>();

  /**
   * Node instances by security OID. A security can render at more than one tree position — the server's
   * own tree definitions duplicate some branches wholesale under two different parents (e.g. "Focus
   * Study" exists as two distinct OIDs, each with the identical child edges) — so a given OID can map to
   * more than one node object. See {@link buildTree}.
   */
  private nodesByOID = new Map<number, TreeNode[]>();

  /** Tracks `active`'s own previous value, to detect the `false -> true` transition. */
  private previousActive = false;

  /**
   * Timestamp of the most recent `false -> true` transition of `active`, or `undefined` before the
   * first one. Used by `onNodeToggle` to recognise a toggle that fires suspiciously soon after
   * reactivation — see its docs.
   */
  private activatedAt?: number;

  /**
   * Set once `buildTree()` has run at least once in this component instance. `scheduleFullResync` is
   * only worth scheduling on a reactivation that follows an actual build — not on the very first
   * `ngOnChanges` call itself, which has nothing yet to correct and already seeds correctly from
   * {@link initialExpandedPositions}.
   */
  private hasBuiltOnce = false;

  /** The pending `scheduleFullResync` timer, if any — cleared on destroy so it cannot fire after. */
  private resyncSub?: Subscription;

  /**
   * The snapshot last pushed through {@link expandedPositionsChange}, compared by value (not
   * reference) in {@link emitIfChanged}. Required because `ngOnChanges()` rebuilds unconditionally on
   * *every* Input change — including a change to {@link initialExpandedPositions} itself, which the
   * host is expected to round-trip straight back onto that same Input (see its doc comment). Without
   * this guard, emitting a freshly-constructed array (a new reference every call, even when nothing
   * about the tree's expand state actually moved) on every such rebuild would feed straight back in as
   * a "changed" Input and trigger another rebuild and another emission, forever.
   *
   * **Also the "known good" baseline `onNodeToggle`/`scheduleFullResync` correct a suspect toggle back
   * to** — deliberately not {@link initialExpandedPositions} for that purpose, even though the host
   * round-trips the two to the same values eventually: this field is written synchronously inside the
   * very `ngOnChanges` call that ran the first build, so it is already correct by the time
   * `ngAfterViewInit`'s `setActiveTab()` can fire a real DOM click (and the spurious churn that follows
   * it). `initialExpandedPositions` would still read `null` at that exact moment — the host's round trip
   * takes at least one further change-detection cycle to land — which is precisely how AB#1809346's
   * regression got through the first time this guard was written: a spurious collapse landing in that
   * window had nothing to be rejected against, so it was accepted as the first genuine state and became
   * the new baseline.
   */
  private lastEmittedPositions: string[] | null = null;

  /**
   * Always rebuilds, on every Input change including a `selectedSecurityOIDs`-only round-trip from a
   * checkbox click.
   *
   * An earlier version tried to skip the rebuild for a selection-only change and let PrimeNG keep
   * mutating the *same* live node objects across clicks (via its own `propagateDown`/`propagateUp`)
   * while this component's own `applySelection()` also recomputed `partialSelected` on those same
   * objects from `selectedSecurityOIDs` independently. Two different systems mutating the same mutable
   * objects from two different sources of truth is exactly the kind of thing that produces "first click
   * does something wrong, second click does nothing" — a stale flag one pass leaves behind that the
   * other never clears. Rebuilding fresh node objects every time removes that: `applySelection()` is
   * always the only thing that ever sets `partialSelected`, computed from `selectedSecurityOIDs` alone,
   * on objects nothing else has touched. `buildTree()` preserves each node's `expanded` flag across the
   * rebuild (see its own comment) so this does not reintroduce the "click collapses the branch" bug.
   *
   * Also watches `active` for its own `false -> true` transition (see that Input's docs) and schedules
   * a one-time full-tree correction on it via `scheduleFullResync` — but only once this instance has
   * already built at least once, so the very first build (which already seeds correctly) isn't
   * redundantly re-corrected a moment later.
   *
   * Emits {@link expandedPositionsChange} after every build that actually produced nodes, not only
   * after a genuine toggle — the very first build in a fresh session (nothing restored,
   * {@link initialExpandedPositions} still `null`) still has a real state (the `isRoot` default) that
   * must become the host's "known good" baseline; without this, `scheduleFullResync` would see an
   * empty baseline on the next reactivation and force-collapse a tree the user never touched.
   *
   * **Skipped entirely when the tree built to zero nodes** — i.e. {@link treeDefinitions} has not
   * arrived yet. `securities`/`treeDefinitions` are a separate, slower HTTP round trip than the
   * critical-path user record (`prefetchRemainingTabs()` in `user-definition.component.ts`), so this
   * component's very FIRST `ngOnChanges()` call can genuinely fire before either has loaded. Emitting
   * `[]` from that transient, data-not-loaded-yet state would round-trip back onto
   * {@link initialExpandedPositions} as an `[]` array — and `[] ? … : null` is **truthy** (an array,
   * even an empty one, is always a truthy object in JS) — so the REAL build moments later, once the
   * data has actually arrived, would read that as "a restore happened, with nothing expanded" and
   * permanently suppress the `isRoot` default for root, instead of the `null` ("nothing to restore
   * from, use the default") it should have seen. This was AB#1809346's root/worklist-collapsed-on-
   * first-load regression.
   */
  ngOnChanges(): void {
    const wasBuiltBefore = this.hasBuiltOnce;
    this.buildTree();
    this.applySelection();
    this.hasBuiltOnce = true;
    if (this.nodesByOID.size > 0) {
      this.emitIfChanged();
    }

    if (this.active && !this.previousActive) {
      this.activatedAt = Date.now();
      if (wasBuiltBefore) {
        this.scheduleFullResync();
      }
    }
    this.previousActive = this.active;
  }

  ngOnDestroy(): void {
    this.resyncSub?.unsubscribe();
  }

  /**
   * Emits the current expand/collapse snapshot only when it actually differs (by value, as an
   * unordered set of position keys — {@link buildTree} does not guarantee the same iteration order
   * across rebuilds) from the last one emitted. See {@link lastEmittedPositions}'s doc comment for why
   * this guard is required.
   */
  private emitIfChanged(): void {
    const current = this.getExpandedPositions();
    const previous = this.lastEmittedPositions ?? [];
    const previousSet = new Set(previous);
    const unchanged =
      this.lastEmittedPositions !== null && current.length === previous.length && current.every((key) => previousSet.has(key));
    if (unchanged) {
      return;
    }
    this.lastEmittedPositions = current;
    this.expandedPositionsChange.emit(current);
  }

  /**
   * Re-applies {@link initialExpandedPositions} — kept current by the host round-tripping every
   * {@link expandedPositionsChange} emission back onto it, so by now it holds the latest genuine state,
   * not just whatever a pill restore started with — onto the whole live tree, root and every individual
   * node alike, once, a short delay after this tab is reselected.
   *
   * Deferred rather than run synchronously: the `sympl-tabs` churn this guards against (see `active`'s
   * docs) is itself asynchronous — a `MutationObserver` callback — so a correction made at the exact
   * synchronous instant `active` flips to `true` can still be undone moments later, once this tab's own
   * DOM becomes visible again and re-renders. A `setTimeout`/`timer` macrotask runs only after every
   * currently queued microtask has drained, so scheduling the correction this way reliably runs after
   * that churn has already landed.
   */
  private scheduleFullResync(): void {
    this.resyncSub?.unsubscribe();
    this.resyncSub = timer(RESYNC_DELAY_MS).subscribe(() => {
      // `lastEmittedPositions`, not `initialExpandedPositions` — see that field's own doc comment on
      // why the internally, synchronously-tracked snapshot is the one safe to trust here.
      const expected = new Set(this.lastEmittedPositions ?? []);
      for (const nodes of this.nodesByOID.values()) {
        for (const node of nodes) {
          const positionKey = (node as { __positionKey?: string }).__positionKey;
          if (positionKey) {
            node.expanded = expected.has(positionKey);
          }
        }
      }
      this.nodes.set([...this.nodes()]);
    });
  }

  /**
   * Fired by `p-tree` after it toggles one node — re-captures and emits the full snapshot, unless the
   * toggle is rejected as suspect first.
   *
   * `(onNodeExpand)`/`(onNodeCollapse)` have been observed (on the sibling Secure Comment Maintenance
   * tree this pattern is ported from, `secure-comments.component.ts`) firing on the root node right
   * around a tab-visibility change, with no click in between — PrimeNG only ever calls its own
   * `collapse()`/`expand()` from a real click or an `ArrowLeft`/`ArrowRight` keydown, and root is the
   * only node `p-tree` makes keyboard-focusable, so a stray key/focus event landing on this tab right
   * as its visibility changes reaches root and nothing else. A real click needs human reaction time;
   * treating a toggle inside `SUSPECT_TOGGLE_WINDOW_MS` of reactivation as suspect, and rejecting it
   * when a known-good value for that node already exists, blocks that spurious event from ever
   * overwriting the snapshot — without blocking a genuine fast click on some *other* node, or blocking
   * root itself once the window has passed.
   *
   * The same churn fires on the **other** side of a tab switch too — leaving this tab, not just
   * returning to it — and `active` has already flipped to `false` by the time that (asynchronous) event
   * lands. A real click cannot happen on a tab that isn't visible, so any toggle while `!active` is
   * rejected the same way as a suspect reactivation toggle — which is what keeps a
   * switch-away-then-navigate-away from ever persisting a corrupted (e.g. root force-closed) snapshot to
   * pill storage in the first place (AB#1809346).
   *
   * Compares against {@link lastEmittedPositions}, **not** {@link initialExpandedPositions} — the
   * latter is the host's own copy, round-tripped back down through a `(expandedPositionsChange)`
   * binding, which takes at least one extra change-detection cycle to arrive. `ngAfterViewInit`'s
   * `setActiveTab()` can fire a real DOM click (and the churn it triggers) immediately, before that
   * round trip has landed — if the guard trusted `initialExpandedPositions` at that moment it would
   * still read `null`, treat the spurious collapse as the first genuine state, and that corrupted
   * value would become the new "known good" baseline instead of being blocked.
   * `lastEmittedPositions` has no such delay: it is written synchronously, in the same `ngOnChanges`
   * call that ran the build, before this component's view (and therefore `setActiveTab()`) even exists.
   */
  protected onNodeToggle(event?: { node?: TreeNode }): void {
    const node = event?.node;
    const positionKey = node ? (node as { __positionKey?: string }).__positionKey : undefined;
    const withinSuspectWindow = this.activatedAt !== undefined && Date.now() - this.activatedAt < SUSPECT_TOGGLE_WINDOW_MS;
    const isSuspect = !this.active || withinSuspectWindow;
    const hasKnownValue = this.lastEmittedPositions !== null && !!positionKey;

    if (isSuspect && node && hasKnownValue) {
      // A known-good value exists for this exact node and the toggle looks suspect — revert to it
      // instead of accepting and re-emitting the spurious one.
      node.expanded = (this.lastEmittedPositions ?? []).includes(positionKey as string);
      this.nodes.set([...this.nodes()]);
      return;
    }

    this.emitIfChanged();
  }

  /** The loaded security for an OID, for the host's save mapping. Never invents a `SubLevelSecurity`. */
  public getSecurity(oid: number): UserDefnSystemSecurity | undefined {
    return this.subLevelSecurityByOID.get(oid);
  }

  /**
   * Every position (`${parentOID}>${childOID}`) currently rendered expanded, for the host to round-trip
   * through pill storage — see {@link initialExpandedPositions}. Read from {@link nodesByOID}, which keys
   * every rendered node instance (including grouping nodes with no security of their own), so a branch the
   * user expanded without ever checking anything inside it is still captured.
   */
  public getExpandedPositions(): string[] {
    const positions: string[] = [];
    for (const nodes of this.nodesByOID.values()) {
      for (const node of nodes) {
        const positionKey = (node as { __positionKey?: string }).__positionKey;
        if (positionKey && node.expanded) {
          positions.push(positionKey);
        }
      }
    }
    return positions;
  }

  /**
   * Every security OID this tree actually renders as a checkable grant — i.e. "all of it".
   *
   * Read by a host that offers a select-all affordance over the tree (the System tab's System Manager
   * checkbox). Exposed as a method on the built tree rather than recomputed by the host because the set is
   * **not** simply `securities`: {@link buildTree} drops the System Manager OID and every
   * {@link excludedNamePrefixes} branch (including the cascade where a parent loses all of its own edges),
   * and only a node that carries a real security contributes a grant. A host deriving this list itself would
   * be a second copy of those rules, free to drift from the tree the user is looking at — and ticking an OID
   * the tree cannot show is a grant nobody can see or revoke.
   *
   * Grouping nodes are excluded on the same test {@link onSelectionChange} uses (`typeof node.data ===
   * 'number'`), so this returns exactly the OID set a fully-checked tree would emit.
   */
  public visibleSecurityOIDs(): number[] {
    const oids: number[] = [];
    for (const [oid, nodes] of this.nodesByOID) {
      if (nodes.some((node) => typeof node.data === 'number' && node.data > 0)) {
        oids.push(oid);
      }
    }
    return oids;
  }

  /**
   * Whether to show the sub-level security panel. Shows when:
   * - showSubLevelSecurity Input is true (System tab only, not Worklist)
   * - A security is focused (selected by clicking its label or checkbox)
   * - The focused security is checked
   * - The focused security has a SubLevelSecurity field (not empty)
   * - The parent does not have its own SubLevelSecurity (legacy rule)
   * - If has children, at least one child with SubLevelSecurity is checked
   */
  protected readonly showSubLevelPanel = computed(() => {
    // Only System tab has sub-level security, not Worklist
    if (!this.showSubLevelSecurity) {
      return false;
    }

    const oid = this.focusedSecurityOID();
    if (!oid || this.disabled) {
      return false;
    }

    // Must be checked
    const isChecked = this.selectedSecurityOIDs.includes(oid);
    if (!isChecked) {
      return false;
    }

    // Must have SubLevelSecurity defined
    const security = this.subLevelSecurityByOID.get(oid);
    if (!security || !security.SubLevelSecurity) {
      return false;
    }

    const subLevel = security.SubLevelSecurity;
    if (!['Y', '0', '1', '2'].includes(subLevel)) {
      return false;
    }

    // Parent check: find a node with this OID and check its parent
    // (A security can have multiple nodes, we just need to check one)
    const nodes = this.nodesByOID.get(oid);
    if (nodes && nodes.length > 0) {
      const node = nodes[0];
      if (node.parent) {
        const parentSecurity = this.getSecurityForNode(node.parent);
        if (parentSecurity?.SubLevelSecurity && ['Y', '0', '1', '2'].includes(parentSecurity.SubLevelSecurity)) {
          return false;
        }
      }

      // If has children, at least one child with SubLevelSecurity must be checked
      if (node.children && node.children.length > 0) {
        const hasCheckedChildWithSubLevel = node.children.some((child) => {
          const childSecurity = this.getSecurityForNode(child);
          const childOID = typeof child.data === 'number' ? child.data : null;
          const childIsChecked = childOID ? this.selectedSecurityOIDs.includes(childOID) : false;
          return childIsChecked && childSecurity && childSecurity.SubLevelSecurity && ['Y', '0', '1', '2'].includes(childSecurity.SubLevelSecurity);
        });
        if (!hasCheckedChildWithSubLevel) {
          return false;
        }
      }
    }

    return true;
  });

  /**
   * The current sub-level security value for the focused security.
   * Values: "0" = Full Access, "1" = Episode Display, "2" = Episode Display Blocked
   * "Y" is treated as "0" (defaults to Full Access).
   */
  protected readonly subLevelValue = computed(() => {
    const oid = this.focusedSecurityOID();
    if (!oid) {
      return '0';
    }
    const security = this.subLevelSecurityByOID.get(oid);
    if (!security || !security.SubLevelSecurity) {
      return '0';
    }
    // "Y" means not yet set, defaults to "0" (Full Access)
    return security.SubLevelSecurity === 'Y' ? '0' : security.SubLevelSecurity;
  });

  /**
   * Get the UserDefnSystemSecurity for a tree node.
   */
  private getSecurityForNode(node: TreeNode): UserDefnSystemSecurity | undefined {
    if (!node || typeof node.data !== 'number' || node.data <= 0) {
      return undefined;
    }
    return this.subLevelSecurityByOID.get(node.data);
  }

  /**
   * Handle clicking on a node's label - selects (focuses) the security WITHOUT checking it.
   * This is separate from checkbox clicks which check/uncheck the node.
   * stopPropagation prevents the click from bubbling to PrimeNG's checkbox toggle logic.
   */
  protected onNodeLabelClick(event: MouseEvent, node: TreeNode): void {
    event.stopPropagation();
    event.preventDefault();
    if (typeof node.data === 'number' && node.data > 0) {
      this.focusedSecurityOID.set(node.data);
    }
  }

  /**
   * Handle double-clicking on a node's label - toggles expand/collapse (same as clicking the chevron).
   */
  protected onNodeLabelDblClick(event: MouseEvent, node: TreeNode): void {
    event.stopPropagation();
    event.preventDefault();

    // Only expand/collapse if node has children
    if (node.children && node.children.length > 0) {
      node.expanded = !node.expanded;
      // A real, deliberate double-click — bypasses `p-tree`'s own `onNodeExpand`/`onNodeCollapse`
      // entirely (this mutates `expanded` directly, not via a PrimeNG-driven toggle), so it is never
      // suspect and always genuine: push the new snapshot straight through, same as `onNodeToggle`
      // does for a chevron click.
      this.emitIfChanged();
    }
  }

  /**
   * Check if a node represents the currently focused security (for visual highlighting).
   */
  protected isNodeFocused(node: TreeNode): boolean {
    const oid = this.focusedSecurityOID();
    return oid !== null && typeof node.data === 'number' && node.data === oid;
  }

  /**
   * Handle sub-level radio button change. Updates the SubLevelSecurity field for the focused security
   * and propagates to any duplicate instances and children.
   */
  protected onSubLevelChange(value: '0' | '1' | '2'): void {
    const oid = this.focusedSecurityOID();
    if (!oid) {
      return;
    }

    const security = this.subLevelSecurityByOID.get(oid);
    if (!security) {
      return;
    }

    // Update the security's SubLevelSecurity field
    security.SubLevelSecurity = value;

    // Update all duplicate instances of this security OID
    const duplicates = this.nodesByOID.get(oid);
    if (duplicates) {
      for (const dup of duplicates) {
        const dupSecurity = this.getSecurityForNode(dup);
        if (dupSecurity) {
          dupSecurity.SubLevelSecurity = value;
        }
      }
    }

    // Update children with SubLevelSecurity - get first node instance to walk children
    const nodes = this.nodesByOID.get(oid);
    if (nodes && nodes.length > 0) {
      const node = nodes[0];
      if (node.children && node.children.length > 0) {
        this.updateChildrenSubLevel(node.children, value);
      }
    }

    // Trigger change detection
    this.selectedSecurityOIDsChange.emit(this.selectedSecurityOIDs);
  }

  /**
   * Recursively update SubLevelSecurity for children (legacy ChildSubLevelSecCheck).
   */
  private updateChildrenSubLevel(children: TreeNode[], value: string): void {
    for (const child of children) {
      const childSecurity = this.getSecurityForNode(child);
      if (childSecurity && childSecurity.SubLevelSecurity && ['Y', '0', '1', '2'].includes(childSecurity.SubLevelSecurity)) {
        childSecurity.SubLevelSecurity = value;
        if (child.children && child.children.length > 0) {
          this.updateChildrenSubLevel(child.children, value);
        }
      }
    }
  }

  /**
   * A security can render as more than one node OBJECT (see {@link buildTree}'s per-edge instancing), and
   * `applySelection()` puts every instance of a granted OID into {@link selection}. `[selection]` below is
   * a ONE-WAY binding, so `selected` here is PrimeNG's proposed array after propagating a single click on
   * top of the `this.selection()` snapshot we gave it — that click only ever touches the ONE node object
   * the user actually clicked (plus its own ancestor/descendant chain); any other duplicate instance of
   * the same OID sitting elsewhere in the tree was never touched and simply carries over into `selected`
   * unchanged. Deriving the new granted set by re-scanning `selected` for OIDs (the old approach) means an
   * OID with a duplicate branch could never be revoked by unchecking the one instance the user can see —
   * the untouched duplicate kept it in the list forever, the "unchecking does nothing" bug.
   *
   * Instead, diff node OBJECT IDENTITY between the previous `this.selection()` and the new `selected`
   * array to find which specific node instances actually flipped, then apply that toggle to the OID
   * itself (granting/revoking it everywhere) rather than trusting whichever instances merely still
   * happen to appear in the new array.
   *
   * Also focuses any node that changed (was checked or unchecked) so the sub-level panel appears/updates.
   */
  protected onSelectionChange(selected: TreeNode[]): void {
    if (this.disabled) {
      return;
    }
    const previous = new Set(this.selection());
    const next = new Set(selected ?? []);

    // Find any node that changed (was checked or unchecked) and focus it
    // This ensures clicking a checkbox focuses the node
    let changedNode: TreeNode | undefined;

    // Check for newly checked nodes first
    for (const node of next) {
      if (!previous.has(node)) {
        changedNode = node;
        break;
      }
    }

    // If no newly checked node, check for unchecked nodes
    if (!changedNode) {
      for (const node of previous) {
        if (!next.has(node)) {
          changedNode = node;
          break;
        }
      }
    }

    // Focus the changed node by storing its OID (survives tree rebuilds)
    if (changedNode && typeof changedNode.data === 'number' && changedNode.data > 0) {
      this.focusedSecurityOID.set(changedNode.data);
    }

    const granted = new Set(this.selectedSecurityOIDs ?? []);
    for (const node of next) {
      // Only nodes that carry a real security OID. A grouping node has `data` undefined and must not
      // contribute a grant of its own — see the class doc.
      if (!previous.has(node) && typeof node.data === 'number' && node.data > 0) {
        granted.add(node.data);
      }
    }
    for (const node of previous) {
      if (!next.has(node) && typeof node.data === 'number' && node.data > 0) {
        granted.delete(node.data);
      }
    }

    this.selection.set(selected ?? []);
    this.selectedSecurityOIDsChange.emit(Array.from(granted));
  }

  /**
   * Builds the tree from the parent/child edges.
   *
   * An edge whose `ParentOID` is 0, or whose parent never appears as anyone's `ChildOID`, is a root. An
   * edge whose parent OID is referenced but never materialises is the incomplete-build case legacy warns
   * about, and is reported through {@link buildIncomplete} rather than dropped silently.
   */
  private buildTree(): void {
    const definitions = this.treeDefinitions ?? [];

    // Expansion is remembered per tree POSITION (parent/child pair), not per security OID: the server's
    // own tree definitions duplicate some branches wholesale under more than one parent (see below), so
    // the same OID can legitimately render at two spots, each with its own expand state.
    const previousExpansion = new Map<string, boolean>();
    for (const nodes of this.nodesByOID.values()) {
      for (const node of nodes) {
        const positionKey = (node as { __positionKey?: string }).__positionKey;
        if (positionKey) {
          previousExpansion.set(positionKey, !!node.expanded);
        }
      }
    }

    // A pill restore hands back a fresh component instance with an empty `previousExpansion` above, so
    // without this the tree would silently fall back to the `isRoot` default below on every restore —
    // see this field's own doc comment.
    const restoredExpansion = this.initialExpandedPositions ? new Set(this.initialExpandedPositions) : null;

    this.subLevelSecurityByOID.clear();
    // Build from reference securities first (these have "Y" for SubLevelSecurity)
    for (const security of this.securities ?? []) {
      const oid = security?.Security?.OID ?? 0;
      if (oid > 0) {
        this.subLevelSecurityByOID.set(oid, security);
      }
    }

    // Override with user's actual SubLevelSecurity values from their SystemSecurity array
    // (these have the real values: "0", "1", "2")
    for (const userSecurity of this.userSystemSecurities ?? []) {
      const oid = userSecurity?.Security?.OID ?? 0;
      if (oid > 0) {
        const refSecurity = this.subLevelSecurityByOID.get(oid);
        if (refSecurity) {
          // Merge: keep the reference security but replace SubLevelSecurity with user's value
          this.subLevelSecurityByOID.set(oid, {
            ...refSecurity,
            SubLevelSecurity: userSecurity.SubLevelSecurity,
          });
        }
      }
    }

    const ordered = [...definitions].sort((a, b) => (a?.Order ?? 0) - (b?.Order ?? 0));

    // Exclusion is decided per EDGE, not per OID: a duplicated child can have one legitimate edge and
    // another that only exists inside the excluded Seeker branch (e.g. "User Fields Definition" sits
    // once under Care Management's own "Focus Study" and again under Seeker's own separate "Focus
    // Study" — only the second edge should drop). An edge is excluded when its own child's name matches
    // (or is the System Manager security), or when its parent OID has NO surviving, non-excluded edge of
    // its own anywhere — i.e. that parent never gets a node to attach to along that lineage. Iterated to
    // a fixed point since the cascade can be more than one level deep.
    const edgesByChildOID = new Map<number, UserDefnTreeNodeDefinition[]>();
    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      if (childOID > 0) {
        const edges = edgesByChildOID.get(childOID) ?? [];
        edges.push(definition);
        edgesByChildOID.set(childOID, edges);
      }
    }

    const excludedEdges = new Set<string>();
    const edgeKey = (definition: UserDefnTreeNodeDefinition) => `${definition?.ParentOID ?? 0}>${definition?.ChildOID ?? 0}`;
    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      if (childOID > 0 && (childOID === SYSTEM_MANAGER_SECURITY_OID || this.isExcluded(definition.ChildName))) {
        excludedEdges.add(edgeKey(definition));
      }
    }
    let grew = true;
    while (grew) {
      grew = false;
      for (const definition of ordered) {
        const childOID = definition?.ChildOID ?? 0;
        const parentOID = definition?.ParentOID ?? 0;
        const key = edgeKey(definition);
        if (childOID <= 0 || parentOID <= 0 || parentOID === childOID || excludedEdges.has(key)) {
          continue;
        }
        const parentEdges = edgesByChildOID.get(parentOID) ?? [];
        const parentSurvives = parentEdges.some((edge) => !excludedEdges.has(edgeKey(edge)));
        if (parentEdges.length > 0 && !parentSurvives) {
          excludedEdges.add(key);
          grew = true;
        }
      }
    }

    // Pass 1 — one node PER EDGE (per distinct parent/child pair), not deduped per ChildOID. The
    // server's own tree definitions genuinely repeat some branches wholesale under more than one parent
    // — e.g. "Focus Study" exists as two distinct OIDs, each carrying the identical child edges ("User
    // Fields Definition" among them). Reusing a single shared node object at both attachment points made
    // PrimeNG's own upward propagation (`node.parent`) reach only one of the two parents, and made
    // Angular render one shared object at two places in the DOM at once — the actual cause of a handful
    // of leaves never rendering as checked despite being genuinely granted. `nodesByOID` now keeps every
    // rendered instance of a given OID so {@link applySelection} ticks all of them together.
    const nodesByOID = new Map<number, TreeNode[]>();
    const nodesByPosition = new Map<string, TreeNode>();

    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      if (childOID <= 0 || excludedEdges.has(edgeKey(definition))) {
        continue;
      }
      const parentOID = definition?.ParentOID ?? 0;
      const positionKey = `${parentOID}>${childOID}`;
      if (nodesByPosition.has(positionKey)) {
        // The exact same edge repeated verbatim in the server data — not a genuine second branch.
        continue;
      }
      // Root ("Care Management") opens by default the FIRST time it is ever built in this
      // position — i.e. only when neither a live toggle (`previousExpansion`) nor a restored snapshot
      // (`restoredExpansion`) says otherwise. Once either exists, it wins, root included: a user who
      // explicitly collapses root (or a pill restore handing back a snapshot where root was left
      // collapsed) stays collapsed on the next rebuild/reactivation, it is not forced back open every
      // time. `isRoot` is purely the fallback default for a position nothing yet knows about.
      const isRoot = parentOID <= 0 || parentOID === childOID;
      const node: TreeNode = {
        label: definition.ChildName ?? '',
        data: this.subLevelSecurityByOID.has(childOID) ? childOID : undefined,
        key: `${childOID}`,
        children: [],
        expanded: previousExpansion.has(positionKey)
          ? !!previousExpansion.get(positionKey)
          : restoredExpansion
          ? restoredExpansion.has(positionKey)
          : isRoot,
        selectable: !this.disabled,
      };
      (node as { __positionKey?: string }).__positionKey = positionKey;
      nodesByPosition.set(positionKey, node);

      const instances = nodesByOID.get(childOID) ?? [];
      instances.push(node);
      nodesByOID.set(childOID, instances);
    }

    // Pass 2 — attach. A child attaches under every existing instance of its own parent OID: ordinarily
    // exactly one (the parent is not itself duplicated), but if the parent OID is also a duplicated
    // branch, this child correctly shows up wherever the parent does, each via its own node instance
    // rather than one object shared across positions.
    const roots: TreeNode[] = [];
    const attachedEdges = new Set<string>();
    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      if (childOID <= 0 || excludedEdges.has(edgeKey(definition))) {
        continue;
      }
      const parentOID = definition?.ParentOID ?? 0;
      const positionKey = `${parentOID}>${childOID}`;
      if (attachedEdges.has(positionKey)) {
        // Same edge repeated verbatim — Pass 1 already deduped the node; skip to avoid a duplicate child.
        continue;
      }
      attachedEdges.add(positionKey);
      const node = nodesByPosition.get(positionKey);
      if (!node) {
        continue;
      }
      if (parentOID <= 0 || parentOID === childOID) {
        roots.push(node);
        continue;
      }
      const parentInstances = nodesByOID.get(parentOID);
      if (!parentInstances?.length) {
        // Legacy's own failure case: the child exists but its parent does not, so part of the tree
        // cannot be shown. Announce it; do not quietly reparent to the root, which would show the user
        // a tree that looks complete and is not.
        this.buildIncomplete.emit(node.label ?? '');
        roots.push(node);
        continue;
      }
      parentInstances.forEach((parent, index) => {
        const attached = index === 0 ? node : { ...node, children: [] as TreeNode[] };
        parent.children = parent.children ?? [];
        parent.children.push(attached);
        attached.parent = parent;
        if (index > 0) {
          // node (pushed at line 329) always seeded nodesByOID.get(childOID) in Pass 1, so this is never empty.
          nodesByOID.get(childOID)?.push(attached);
        }
      });
    }

    // A node with no children must not render an expander.
    for (const instances of nodesByOID.values()) {
      for (const node of instances) {
        if (!node.children?.length) {
          node.children = undefined;
          node.leaf = true;
        }
      }
    }

    this.nodesByOID = nodesByOID;
    this.nodes.set(roots);
  }

  /**
   * Reflects {@link selectedSecurityOIDs} onto the tree, then marks each ancestor as fully or partially
   * selected so the tri-state boxes render correctly on load. PrimeNG maintains this itself once the
   * user clicks, but it does not derive it from an initial selection array.
   */
  private applySelection(): void {
    const granted = new Set(this.selectedSecurityOIDs ?? []);
    const selected = new Set<TreeNode>();

    for (const [oid, nodes] of this.nodesByOID) {
      for (const node of nodes) {
        node.partialSelected = false;
        if (granted.has(oid)) {
          selected.add(node);
        }
      }
    }

    // Bottom-up, so a node's own state is settled before its parent is judged: fully selected when every
    // child is selected and the node itself is either granted or a pure grouping; partial otherwise.
    const settle = (node: TreeNode): { selected: boolean; partial: boolean } => {
      const children = node.children ?? [];
      if (!children.length) {
        const isSelected = selected.has(node);
        node.partialSelected = false;
        return { selected: isSelected, partial: false };
      }

      let allSelected = true;
      let anyTouched = false;
      for (const child of children) {
        const state = settle(child);
        allSelected = allSelected && state.selected;
        anyTouched = anyTouched || state.selected || state.partial;
      }

      if (allSelected) {
        selected.add(node);
        node.partialSelected = false;
        return { selected: true, partial: false };
      }

      selected.delete(node);
      node.partialSelected = anyTouched;
      return { selected: false, partial: anyTouched };
    };

    for (const root of this.nodes()) {
      settle(root);
    }

    this.selection.set(Array.from(selected));
  }

  private isExcluded(name: string): boolean {
    const candidate = (name ?? '').trim().toLowerCase();
    if (!candidate) {
      return false;
    }
    return (this.excludedNamePrefixes ?? []).some((prefix) => candidate.startsWith((prefix ?? '').toLowerCase()));
  }
}
