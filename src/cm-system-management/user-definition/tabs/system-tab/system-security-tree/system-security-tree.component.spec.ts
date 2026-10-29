import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TreeNode } from 'primeng/api';
import { SystemSecurityTreeComponent, SYSTEM_MANAGER_SECURITY_OID } from './system-security-tree.component';
import { UserDefnSystemSecurity, UserDefnTreeNodeDefinition } from 'src/cm-model/user-definition';

const makeDef = (
  ChildOID: number,
  ChildName: string,
  ParentOID: number,
  Order = 1
): UserDefnTreeNodeDefinition =>
  ({
    ChildOID,
    ChildName,
    ParentOID,
    ParentName: '',
    Order,
    IndependentNode: '',
    ActionContradictsLabel: '',
    TreeBranchOIDs: [],
  } as UserDefnTreeNodeDefinition);

const makeSecurity = (OID: number, Name: string, SubLevelSecurity = 'Y'): UserDefnSystemSecurity =>
  ({ Security: { OID, Name, Code: '' }, SubLevelSecurity } as UserDefnSystemSecurity);

describe('SystemSecurityTreeComponent', () => {
  let component: SystemSecurityTreeComponent;
  let fixture: ComponentFixture<SystemSecurityTreeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemSecurityTreeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemSecurityTreeComponent);
    component = fixture.componentInstance;
  });

  function findNode(label: string): TreeNode | undefined {
    const stack = [...(component as any).nodes()];
    while (stack.length) {
      const node = stack.shift();
      if (node.label === label) {
        return node;
      }
      if (node.children) {
        stack.push(...node.children);
      }
    }
    return undefined;
  }

  describe('buildTree (via ngOnChanges)', () => {
    beforeEach(() => {
      component.treeDefinitions = [
        makeDef(10, 'Care Management', 0, 1),
        makeDef(20, 'Registration', 10, 1),
        makeDef(21, 'Encounter', 10, 2),
      ];
      component.securities = [makeSecurity(20, 'Registration'), makeSecurity(21, 'Encounter')];
    });

    // root starts expanded, children attach under it
    it('should build a root node with its children attached', () => {
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();
      const root = findNode('Care Management');
      expect(root).toBeTruthy();
      expect(root?.expanded).toBeTrue();
      expect(root?.children?.map((c) => c.label)).toEqual(['Registration', 'Encounter']);
    });

    // leaf nodes with no children get leaf:true and children undefined
    it('should mark childless nodes as leaves', () => {
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();
      const reg = findNode('Registration');
      expect(reg?.leaf).toBeTrue();
      expect(reg?.children).toBeUndefined();
    });

    // visibleSecurityOIDs only returns nodes carrying a real security OID
    it('should report visibleSecurityOIDs for every rendered security, excluding the grouping root', () => {
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();
      expect(component.visibleSecurityOIDs().sort()).toEqual([20, 21]);
    });

    // getSecurity surfaces the loaded security object
    it('should return the loaded security via getSecurity', () => {
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();
      expect(component.getSecurity(20)?.Security.Name).toBe('Registration');
      expect(component.getSecurity(999)).toBeUndefined();
    });

    // a non-root node's expand state, once toggled, survives the next rebuild rather than reverting to collapsed
    it('should preserve a manually-expanded non-root node across a rebuild', () => {
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();
      const reg = findNode('Registration');
      reg!.expanded = true;

      component.ngOnChanges();
      expect(findNode('Registration')?.expanded).toBeTrue();
    });
  });

  describe('buildTree — userSystemSecurities override', () => {
    beforeEach(() => {
      component.treeDefinitions = [makeDef(10, 'Care Management', 0, 1), makeDef(20, 'Registration', 10, 1)];
    });

    // the reference security's "Y" is replaced by the user's actual SubLevelSecurity value
    it('should override a reference security SubLevelSecurity with the user’s actual value', () => {
      component.securities = [makeSecurity(20, 'Registration', 'Y')];
      component.userSystemSecurities = [makeSecurity(20, 'Registration', '2')];
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();

      expect(component.getSecurity(20)?.SubLevelSecurity).toBe('2');
    });

    // a user security whose OID has no matching reference security is ignored, not inserted as a new entry
    it('should ignore a user security OID that has no matching reference security', () => {
      component.securities = [makeSecurity(20, 'Registration', 'Y')];
      component.userSystemSecurities = [makeSecurity(999, 'Unknown', '1')];
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();

      expect(component.getSecurity(999)).toBeUndefined();
      expect(component.getSecurity(20)?.SubLevelSecurity).toBe('Y');
    });

    // no userSystemSecurities at all leaves the reference value untouched
    it('should leave the reference SubLevelSecurity untouched when userSystemSecurities is empty', () => {
      component.securities = [makeSecurity(20, 'Registration', 'Y')];
      component.userSystemSecurities = [];
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();

      expect(component.getSecurity(20)?.SubLevelSecurity).toBe('Y');
    });
  });

  describe('buildTree — exclusion cascade', () => {
    // a direct name-prefix match excludes the edge, and the cascade drops its now-orphaned children too
    it('should exclude a branch by name prefix and cascade the exclusion to its children', () => {
      component.treeDefinitions = [
        makeDef(10, 'Care Management', 0, 1),
        makeDef(40, 'Seeker Org', 10, 1),
        makeDef(41, 'Seeker Sub', 40, 1),
      ];
      component.securities = [];
      component.excludedNamePrefixes = ['seeker'];
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();

      const root = findNode('Care Management');
      expect(root?.children ?? []).toEqual([]);
      expect(findNode('Seeker Org')).toBeUndefined();
      expect(findNode('Seeker Sub')).toBeUndefined();
    });

    // the System Manager security OID is excluded unconditionally, independent of excludedNamePrefixes
    it('should always exclude the System Manager security OID', () => {
      component.treeDefinitions = [
        makeDef(10, 'Care Management', 0, 1),
        makeDef(SYSTEM_MANAGER_SECURITY_OID, 'System Manager', 10, 1),
      ];
      component.securities = [];
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();

      expect(findNode('System Manager')).toBeUndefined();
    });
  });

  describe('buildTree — duplicated branches and incomplete builds', () => {
    // the same child OID attached under two different parents renders two distinct node instances
    it('should render a duplicated child OID as a separate instance under each parent', () => {
      component.treeDefinitions = [
        makeDef(10, 'A', 0, 1),
        makeDef(11, 'B', 0, 2),
        makeDef(99, 'Shared', 10, 1),
        makeDef(99, 'Shared', 11, 1),
      ];
      component.securities = [makeSecurity(99, 'Shared')];
      component.selectedSecurityOIDs = [99];
      component.ngOnChanges();

      const instances = (component as any).nodesByOID.get(99) as TreeNode[];
      expect(instances.length).toBe(2);
      // both instances must be ticked, not just the first
      const selection = (component as any).selection() as TreeNode[];
      expect(instances.every((node) => selection.includes(node))).toBeTrue();
    });

    // an edge repeated verbatim (same parent AND child) materializes only one node
    it('should not create a duplicate node for a verbatim-repeated edge', () => {
      component.treeDefinitions = [makeDef(10, 'A', 0, 1), makeDef(20, 'B', 10, 1), makeDef(20, 'B', 10, 1)];
      component.securities = [makeSecurity(20, 'B')];
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();

      const instances = (component as any).nodesByOID.get(20) as TreeNode[];
      expect(instances.length).toBe(1);
    });

    // a child whose parent OID never materializes is reported via buildIncomplete and promoted to root
    it('should emit buildIncomplete and promote an orphaned child to the roots', () => {
      component.treeDefinitions = [makeDef(30, 'Orphan', 999, 1)];
      component.securities = [];
      component.selectedSecurityOIDs = [];

      let emitted: string | undefined;
      component.buildIncomplete.subscribe((name) => (emitted = name));
      component.ngOnChanges();

      expect(emitted).toBe('Orphan');
      expect(findNode('Orphan')).toBeTruthy();
    });
  });

  describe('applySelection (tri-state)', () => {
    beforeEach(() => {
      component.treeDefinitions = [
        makeDef(10, 'Care Management', 0, 1),
        makeDef(20, 'Registration', 10, 1),
        makeDef(21, 'Encounter', 10, 2),
      ];
      component.securities = [makeSecurity(20, 'Registration'), makeSecurity(21, 'Encounter')];
    });

    // every child granted -> the grouping parent is fully selected, not partial
    it('should fully select a grouping parent when every child is granted', () => {
      component.selectedSecurityOIDs = [20, 21];
      component.ngOnChanges();
      const root = findNode('Care Management');
      const selection = (component as any).selection() as TreeNode[];
      expect(selection).toContain(root as TreeNode);
      expect(root?.partialSelected).toBeFalse();
    });

    // only some children granted -> parent is partially selected
    it('should partially select a grouping parent when only some children are granted', () => {
      component.selectedSecurityOIDs = [20];
      component.ngOnChanges();
      const root = findNode('Care Management');
      expect(root?.partialSelected).toBeTrue();
      const selection = (component as any).selection() as TreeNode[];
      expect(selection).not.toContain(root as TreeNode);
    });

    // no children granted -> parent unselected, not partial
    it('should leave a grouping parent unselected when no child is granted', () => {
      component.selectedSecurityOIDs = [];
      component.ngOnChanges();
      const root = findNode('Care Management');
      expect(root?.partialSelected).toBeFalse();
      const selection = (component as any).selection() as TreeNode[];
      expect(selection).not.toContain(root as TreeNode);
    });
  });

  describe('onSelectionChange', () => {
    let leaf: TreeNode;
    let group: TreeNode;

    beforeEach(() => {
      leaf = { label: 'Leaf', data: 55, children: undefined } as TreeNode;
      group = { label: 'Group', data: undefined, children: [leaf] } as TreeNode;
      component.selectedSecurityOIDs = [];
      (component as any).selection.set([]);
    });

    // disabled guard: no emit, no selection mutation
    it('should do nothing when disabled', () => {
      component.disabled = true;
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSelectionChange']([leaf]);
      expect(component.selectedSecurityOIDsChange.emit).not.toHaveBeenCalled();
    });

    // newly checked leaf: granted and focused
    it('should grant and focus a newly checked leaf carrying a real security OID', () => {
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSelectionChange']([leaf]);
      expect(component.selectedSecurityOIDsChange.emit).toHaveBeenCalledWith([55]);
      expect((component as any).focusedSecurityOID()).toBe(55);
    });

    // a grouping node (no data) toggled does not contribute its own grant
    it('should not grant anything for a grouping node with no security OID', () => {
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSelectionChange']([group]);
      expect(component.selectedSecurityOIDsChange.emit).toHaveBeenCalledWith([]);
    });

    // unchecking a previously-granted leaf revokes it and still focuses the changed node
    it('should revoke a leaf that was unchecked', () => {
      component.selectedSecurityOIDs = [55];
      (component as any).selection.set([leaf]);
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSelectionChange']([]);
      expect(component.selectedSecurityOIDsChange.emit).toHaveBeenCalledWith([]);
      expect((component as any).focusedSecurityOID()).toBe(55);
    });

    // a grouping node (no data) that was previously selected and is now unchecked contributes no revocation
    it('should not revoke anything when a removed grouping node carries no security OID', () => {
      component.selectedSecurityOIDs = [55];
      (component as any).selection.set([group]);
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSelectionChange']([]);
      expect(component.selectedSecurityOIDsChange.emit).toHaveBeenCalledWith([55]);
    });
  });

  describe('showSubLevelPanel', () => {
    let child: TreeNode;
    let parent: TreeNode;

    beforeEach(() => {
      component.showSubLevelSecurity = true;
      component.selectedSecurityOIDs = [20];
      child = { label: 'Child', data: 20, children: undefined } as TreeNode;
      parent = { label: 'Parent', data: undefined, children: [child] } as TreeNode;
      child.parent = parent;
      (component as any).nodesByOID = new Map<number, TreeNode[]>([[20, [child]]]);
      (component as any).subLevelSecurityByOID = new Map<number, UserDefnSystemSecurity>([
        [20, makeSecurity(20, 'Child', '1')],
      ]);
      (component as any).focusedSecurityOID.set(20);
    });

    // showSubLevelSecurity false short-circuits regardless of everything else
    it('should return false when showSubLevelSecurity is false', () => {
      component.showSubLevelSecurity = false;
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // no focused security -> false
    it('should return false when nothing is focused', () => {
      (component as any).focusedSecurityOID.set(null);
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // disabled -> false
    it('should return false when the tree is disabled', () => {
      component.disabled = true;
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // focused security not checked -> false
    it('should return false when the focused security is not checked', () => {
      component.selectedSecurityOIDs = [];
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // security missing from the map -> false
    it('should return false when the focused security has no loaded SubLevelSecurity entry', () => {
      (component as any).subLevelSecurityByOID = new Map<number, UserDefnSystemSecurity>();
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // SubLevelSecurity value outside the known set -> false
    it('should return false when SubLevelSecurity is not one of Y/0/1/2', () => {
      (component as any).subLevelSecurityByOID.set(20, makeSecurity(20, 'Child', 'X'));
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // happy path: a leaf with a valid SubLevelSecurity, no sub-level parent, no children
    it('should return true for a checked leaf security with a valid SubLevelSecurity and no governing parent', () => {
      expect(component['showSubLevelPanel']()).toBeTrue();
    });

    // parent itself already has a valid SubLevelSecurity -> defers to the parent, returns false
    it('should return false when the parent already has its own SubLevelSecurity', () => {
      (component as any).subLevelSecurityByOID.set(99, makeSecurity(99, 'Parent', '0'));
      parent.data = 99;
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // node has children, none checked with a valid SubLevelSecurity -> false
    it('should return false when the node has children but none are checked with SubLevelSecurity', () => {
      const grandchild = { label: 'Grandchild', data: 21, children: undefined } as TreeNode;
      child.children = [grandchild];
      (component as any).subLevelSecurityByOID.set(21, makeSecurity(21, 'Grandchild', '1'));
      component.selectedSecurityOIDs = [20];
      expect(component['showSubLevelPanel']()).toBeFalse();
    });

    // node has children and at least one checked child carries a valid SubLevelSecurity -> true
    it('should return true when at least one checked child carries a valid SubLevelSecurity', () => {
      const grandchild = { label: 'Grandchild', data: 21, children: undefined } as TreeNode;
      child.children = [grandchild];
      (component as any).subLevelSecurityByOID.set(21, makeSecurity(21, 'Grandchild', '1'));
      component.selectedSecurityOIDs = [20, 21];
      expect(component['showSubLevelPanel']()).toBeTrue();
    });
  });

  describe('subLevelValue', () => {
    // no focused security -> '0'
    it('should default to "0" when nothing is focused', () => {
      expect(component['subLevelValue']()).toBe('0');
    });

    // focused security missing from the map -> '0'
    it('should default to "0" when the focused security has no loaded entry', () => {
      (component as any).focusedSecurityOID.set(20);
      expect(component['subLevelValue']()).toBe('0');
    });

    // 'Y' (not yet set) maps to '0'
    it('should map "Y" to "0"', () => {
      (component as any).focusedSecurityOID.set(20);
      (component as any).subLevelSecurityByOID = new Map([[20, makeSecurity(20, 'Child', 'Y')]]);
      expect(component['subLevelValue']()).toBe('0');
    });

    // an explicit value passes through unchanged
    it('should return the explicit value when set', () => {
      (component as any).focusedSecurityOID.set(20);
      (component as any).subLevelSecurityByOID = new Map([[20, makeSecurity(20, 'Child', '2')]]);
      expect(component['subLevelValue']()).toBe('2');
    });
  });

  describe('onSubLevelChange', () => {
    let child: TreeNode;
    let grandchild: TreeNode;

    beforeEach(() => {
      grandchild = { label: 'Grandchild', data: 21, children: undefined } as TreeNode;
      child = { label: 'Child', data: 20, children: [grandchild] } as TreeNode;
      (component as any).nodesByOID = new Map<number, TreeNode[]>([
        [20, [child]],
        [21, [grandchild]],
      ]);
      (component as any).subLevelSecurityByOID = new Map<number, UserDefnSystemSecurity>([
        [20, makeSecurity(20, 'Child', '0')],
        [21, makeSecurity(21, 'Grandchild', '1')],
      ]);
      component.selectedSecurityOIDs = [20, 21];
    });

    // no focused security -> no-op
    it('should do nothing when nothing is focused', () => {
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSubLevelChange']('2');
      expect(component.selectedSecurityOIDsChange.emit).not.toHaveBeenCalled();
    });

    // focused security not found in the map -> no-op
    it('should do nothing when the focused security has no loaded entry', () => {
      (component as any).focusedSecurityOID.set(999);
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSubLevelChange']('2');
      expect(component.selectedSecurityOIDsChange.emit).not.toHaveBeenCalled();
    });

    // updates the focused security and cascades to children, then emits
    it('should update the focused security, cascade to children, and emit', () => {
      (component as any).focusedSecurityOID.set(20);
      spyOn(component.selectedSecurityOIDsChange, 'emit');
      component['onSubLevelChange']('2');

      expect((component as any).subLevelSecurityByOID.get(20).SubLevelSecurity).toBe('2');
      expect((component as any).subLevelSecurityByOID.get(21).SubLevelSecurity).toBe('2');
      expect(component.selectedSecurityOIDsChange.emit).toHaveBeenCalledWith([20, 21]);
    });

    // a child without a valid SubLevelSecurity is left untouched by the cascade
    it('should leave a child without a valid SubLevelSecurity untouched', () => {
      (component as any).subLevelSecurityByOID.set(21, makeSecurity(21, 'Grandchild', ''));
      (component as any).focusedSecurityOID.set(20);
      component['onSubLevelChange']('2');
      expect((component as any).subLevelSecurityByOID.get(21).SubLevelSecurity).toBe('');
    });

    // the cascade recurses past the immediate child into a grandchild carrying its own valid SubLevelSecurity
    it('should recurse the cascade into a grandchild of the focused security', () => {
      const greatGrandchild = { label: 'GreatGrandchild', data: 22, children: undefined } as TreeNode;
      grandchild.children = [greatGrandchild];
      (component as any).subLevelSecurityByOID.set(22, makeSecurity(22, 'GreatGrandchild', '0'));
      (component as any).focusedSecurityOID.set(20);
      component['onSubLevelChange']('2');
      expect((component as any).subLevelSecurityByOID.get(22).SubLevelSecurity).toBe('2');
    });
  });

  describe('onNodeLabelClick', () => {
    // a node carrying a real security OID becomes focused
    it('should focus the security when the node carries a real OID', () => {
      const event = { stopPropagation: jasmine.createSpy(), preventDefault: jasmine.createSpy() } as unknown as MouseEvent;
      component['onNodeLabelClick'](event, { data: 20 } as TreeNode);
      expect((component as any).focusedSecurityOID()).toBe(20);
      expect(event.stopPropagation).toHaveBeenCalled();
      expect(event.preventDefault).toHaveBeenCalled();
    });

    // a grouping node (no numeric data) does not change the focus
    it('should not change focus for a grouping node', () => {
      const event = { stopPropagation: jasmine.createSpy(), preventDefault: jasmine.createSpy() } as unknown as MouseEvent;
      (component as any).focusedSecurityOID.set(5);
      component['onNodeLabelClick'](event, { data: undefined } as TreeNode);
      expect((component as any).focusedSecurityOID()).toBe(5);
    });
  });

  describe('onNodeLabelDblClick', () => {
    // toggles expanded when the node has children
    it('should toggle expanded when the node has children', () => {
      const event = { stopPropagation: jasmine.createSpy(), preventDefault: jasmine.createSpy() } as unknown as MouseEvent;
      const node = { children: [{ label: 'x' }], expanded: false } as TreeNode;
      component['onNodeLabelDblClick'](event, node);
      expect(node.expanded).toBeTrue();
    });

    // no-op when the node has no children
    it('should do nothing when the node has no children', () => {
      const event = { stopPropagation: jasmine.createSpy(), preventDefault: jasmine.createSpy() } as unknown as MouseEvent;
      const node = { children: undefined, expanded: false } as TreeNode;
      component['onNodeLabelDblClick'](event, node);
      expect(node.expanded).toBeFalse();
    });
  });

  describe('isNodeFocused', () => {
    // matches the focused OID
    it('should return true for the node whose data matches the focused OID', () => {
      (component as any).focusedSecurityOID.set(20);
      expect(component['isNodeFocused']({ data: 20 } as TreeNode)).toBeTrue();
    });

    // no match
    it('should return false when nothing is focused or the OID differs', () => {
      (component as any).focusedSecurityOID.set(null);
      expect(component['isNodeFocused']({ data: 20 } as TreeNode)).toBeFalse();
      (component as any).focusedSecurityOID.set(21);
      expect(component['isNodeFocused']({ data: 20 } as TreeNode)).toBeFalse();
    });
  });
});
