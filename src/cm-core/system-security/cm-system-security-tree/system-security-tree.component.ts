import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { TreeNode } from 'primeng/api';
import { TreeModule } from 'primeng/tree';
import { UserDefnSystemSecurity, UserDefnTreeNodeDefinition } from 'src/cm-model/user-definition';

/** The OID of the "SYSTEM MANAGER" security. Legacy's own magic number — `usersecurity.Security.OID = 1`. */
export const SYSTEM_MANAGER_SECURITY_OID = 1;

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
 * ### Two things it deliberately does not do
 * - It does not render the **Sub-level Security** radio group. Legacy's group is `Visible = False` by
 *   default and applies only to functions that opt in (UserDefinition.vb:1910-1942); each security's
 *   existing `SubLevelSecurity` string is carried through untouched by {@link subLevelSecurityByOID} so
 *   a web save cannot reset a value configured in the legacy client.
 * - It does not own the "System Manager" checkbox. That lives on the System tab beside the tree, because
 *   legacy treats it as a *replacement* for the tree's contents rather than a node in it: when it is
 *   checked the save writes the single OID-1 security and nothing else.
 */
@Component({
  selector: 'cm-system-security-tree',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './system-security-tree.component.html',
  styleUrls: ['./system-security-tree.component.scss'],
  imports: [CommonModule, TreeModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SystemSecurityTreeComponent implements OnChanges {
  /** Every security the site defines, from `UserDefSecuritiesGet`. */
  @Input() securities: UserDefnSystemSecurity[] = [];

  /** The parent/child edges, from `UserDefTreeDefsGet`. */
  @Input() treeDefinitions: UserDefnTreeNodeDefinition[] = [];

  /** The securities currently granted, by OID. */
  @Input() selectedSecurityOIDs: number[] = [];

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

  @Input() testId = '';

  /** The checked securities' OIDs, leaf grants only. */
  @Output() selectedSecurityOIDsChange = new EventEmitter<number[]>();

  /**
   * Emitted with the offending node name when an edge's parent cannot be found, i.e. the tree could not
   * be built completely. Legacy shows "All securities not displayed. {node} Please contact Midas+
   * Support." at that point (UserDefinition.vb:4990) — surfaced as an output so the host raises the modal
   * rather than this component reaching for a modal service from inside `cm-core`.
   */
  @Output() buildIncomplete = new EventEmitter<string>();

  protected readonly nodes = signal<TreeNode[]>([]);
  protected readonly selection = signal<TreeNode[]>([]);

  /** `sympl-search-box` term, filtered client-side — see {@link filteredNodes}. */
  protected readonly search = signal('');

  /**
   * Nodes matching the search term, ancestors of a match included and force-expanded so the match is
   * visible. Filtering here, over a plain Alloy `sympl-search-box`, rather than `p-tree`'s own
   * `[filter]`/`filterPlaceholder` (a native, un-skinned input) keeps this tree's search box looking
   * like every other Alloy search box in the product (`cm-access-grid`'s "Search roles" etc.).
   */
  protected readonly filteredNodes = computed(() => {
    const term = this.search().trim().toLowerCase();
    const roots = this.nodes();
    return term ? this.filterByLabel(roots, term) : roots;
  });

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
   */
  ngOnChanges(): void {
    this.buildTree();
    this.applySelection();
  }

  protected onSearch(event: Event | CustomEvent): void {
    const detail = (event as CustomEvent)?.detail;
    const value = typeof detail === 'string' ? detail : (detail?.value ?? (event.target as HTMLInputElement | null)?.value ?? '');
    this.search.set(value ?? '');
  }

  /** Ancestor-inclusive label filter, deepest match first, ancestors force-expanded to reveal it. */
  private filterByLabel(nodes: TreeNode[], term: string): TreeNode[] {
    const result: TreeNode[] = [];
    for (const node of nodes) {
      const children = node.children ? this.filterByLabel(node.children, term) : [];
      const selfMatches = (node.label ?? '').toLowerCase().includes(term);
      if (selfMatches || children.length) {
        result.push({
          ...node,
          children: children.length ? children : node.children,
          expanded: children.length > 0 || node.expanded,
        });
      }
    }
    return result;
  }

  /** The loaded security for an OID, for the host's save mapping. Never invents a `SubLevelSecurity`. */
  public getSecurity(oid: number): UserDefnSystemSecurity | undefined {
    return this.subLevelSecurityByOID.get(oid);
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
   */
  protected onSelectionChange(selected: TreeNode[]): void {
    if (this.disabled) {
      return;
    }
    const previous = new Set(this.selection());
    const next = new Set(selected ?? []);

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

    this.subLevelSecurityByOID.clear();
    for (const security of this.securities ?? []) {
      const oid = security?.Security?.OID ?? 0;
      if (oid > 0) {
        this.subLevelSecurityByOID.set(oid, security);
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
      // Root ("Care Management") starts expanded by default so its main categories are visible without
      // an extra click; every deeper level starts collapsed. Only the FIRST render falls back to this —
      // `previousExpansion` wins once the user has actually toggled anything, root included.
      const isRoot = parentOID <= 0 || parentOID === childOID;
      const node: TreeNode = {
        label: definition.ChildName ?? '',
        data: this.subLevelSecurityByOID.has(childOID) ? childOID : undefined,
        key: `${childOID}`,
        children: [],
        expanded: previousExpansion.get(positionKey) ?? isRoot,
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
    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      if (childOID <= 0 || excludedEdges.has(edgeKey(definition))) {
        continue;
      }
      const parentOID = definition?.ParentOID ?? 0;
      const node = nodesByPosition.get(`${parentOID}>${childOID}`);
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
          nodesByOID.get(childOID)!.push(attached);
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
