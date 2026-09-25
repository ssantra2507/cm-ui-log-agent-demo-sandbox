import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  signal,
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

  /**
   * Each security's `SubLevelSecurity` as loaded, so the save can write back the value the record
   * already had. The web UI has no editor for it (see the class doc), and re-emitting `'0'` for
   * everything would silently downgrade every sub-level restriction configured in the legacy client.
   */
  private readonly subLevelSecurityByOID = new Map<number, UserDefnSystemSecurity>();

  /** Node lookup by security OID, so an incoming selection can be resolved without re-walking. */
  private nodesByOID = new Map<number, TreeNode>();

  ngOnChanges(): void {
    this.buildTree();
    this.applySelection();
  }

  /** The loaded security for an OID, for the host's save mapping. Never invents a `SubLevelSecurity`. */
  public getSecurity(oid: number): UserDefnSystemSecurity | undefined {
    return this.subLevelSecurityByOID.get(oid);
  }

  protected onSelectionChange(selected: TreeNode[]): void {
    if (this.disabled) {
      return;
    }
    this.selection.set(selected ?? []);

    const oids = (selected ?? [])
      .map((node) => node.data as number)
      // Only nodes that carry a real security OID. A grouping node has `data` undefined and must not
      // contribute a grant of its own — see the class doc.
      .filter((oid): oid is number => typeof oid === 'number' && oid > 0);

    this.selectedSecurityOIDsChange.emit(Array.from(new Set(oids)));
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

    this.subLevelSecurityByOID.clear();
    for (const security of this.securities ?? []) {
      const oid = security?.Security?.OID ?? 0;
      if (oid > 0) {
        this.subLevelSecurityByOID.set(oid, security);
      }
    }

    const byChildOID = new Map<number, TreeNode>();
    const roots: TreeNode[] = [];
    const excluded = new Set<number>();

    // Pass 1 — a node per edge, in the server's own order.
    const ordered = [...definitions].sort((a, b) => (a?.Order ?? 0) - (b?.Order ?? 0));

    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      if (childOID <= 0 || byChildOID.has(childOID)) {
        continue;
      }
      // Legacy skips the System Manager security when building the tree (`If Not
      // tndef.UserSecurity.Security.OID = 1`) because it is the standalone checkbox above the tree.
      if (childOID === SYSTEM_MANAGER_SECURITY_OID) {
        continue;
      }
      if (this.isExcluded(definition.ChildName)) {
        excluded.add(childOID);
        continue;
      }
      byChildOID.set(childOID, {
        label: definition.ChildName ?? '',
        data: this.subLevelSecurityByOID.has(childOID) ? childOID : undefined,
        key: `${childOID}`,
        children: [],
        expanded: false,
        selectable: !this.disabled,
      });
    }

    // Pass 2 — attach each node to its parent.
    for (const definition of ordered) {
      const childOID = definition?.ChildOID ?? 0;
      const node = byChildOID.get(childOID);
      if (!node) {
        continue;
      }
      const parentOID = definition?.ParentOID ?? 0;
      if (parentOID <= 0 || parentOID === childOID) {
        roots.push(node);
        continue;
      }
      if (excluded.has(parentOID)) {
        // The whole branch is excluded, not just its root — drop the descendant too.
        byChildOID.delete(childOID);
        excluded.add(childOID);
        continue;
      }
      const parent = byChildOID.get(parentOID);
      if (!parent) {
        // Legacy's own failure case: the child exists but its parent does not, so part of the tree
        // cannot be shown. Announce it; do not quietly reparent to the root, which would show the user
        // a tree that looks complete and is not.
        this.buildIncomplete.emit(node.label ?? '');
        roots.push(node);
        continue;
      }
      parent.children = parent.children ?? [];
      parent.children.push(node);
      node.parent = parent;
    }

    // A node with no children must not render an expander.
    for (const node of byChildOID.values()) {
      if (!node.children?.length) {
        node.children = undefined;
        node.leaf = true;
      }
    }

    this.nodesByOID = byChildOID;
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

    for (const [oid, node] of this.nodesByOID) {
      node.partialSelected = false;
      if (granted.has(oid)) {
        selected.add(node);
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
