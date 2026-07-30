import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatavisionTreeComponent } from './datavision-tree.component';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';

function makeNode(overrides: Partial<DatavisionNode> = {}): DatavisionNode {
  return {
    Description: 'Test Node',
    NodeKey: 'key-1',
    Level: 'Top',
    HasChildren: false,
    ...overrides,
  };
}

<<<<<<< HEAD
describe('DatavisionTreeComponent', () => {
=======
fdescribe('DatavisionTreeComponent', () => {
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
  let component: DatavisionTreeComponent;
  let fixture: ComponentFixture<DatavisionTreeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DatavisionTreeComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DatavisionTreeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('isExpanded', () => {
    it('returns true when the node key is in expandedKeys', () => {
      const node = makeNode({ NodeKey: 'key-a' });
      component.expandedKeys = new Set(['key-a']);
      expect(component.isExpanded(node)).toBeTrue();
    });

    it('returns false when the node key is not in expandedKeys', () => {
      const node = makeNode({ NodeKey: 'key-b' });
      component.expandedKeys = new Set(['key-a']);
      expect(component.isExpanded(node)).toBeFalse();
    });

    it('returns false when expandedKeys is empty', () => {
      const node = makeNode({ NodeKey: 'key-a' });
      component.expandedKeys = new Set();
      expect(component.isExpanded(node)).toBeFalse();
    });
  });

  describe('isSelected', () => {
    it('returns true when selectedNode has the same NodeKey', () => {
      const node = makeNode({ NodeKey: 'key-x' });
      component.selectedNode = makeNode({ NodeKey: 'key-x' });
      expect(component.isSelected(node)).toBeTrue();
    });

    it('returns false when selectedNode has a different NodeKey', () => {
      const node = makeNode({ NodeKey: 'key-x' });
      component.selectedNode = makeNode({ NodeKey: 'key-y' });
      expect(component.isSelected(node)).toBeFalse();
    });

    it('returns false when selectedNode is null', () => {
      const node = makeNode({ NodeKey: 'key-x' });
      component.selectedNode = null;
      expect(component.isSelected(node)).toBeFalse();
    });
  });

  describe('onExpandClick', () => {
    it('calls event.stopPropagation()', () => {
      const node = makeNode();
      const event = new MouseEvent('click');
      spyOn(event, 'stopPropagation');
      component.onExpandClick(event, node);
      expect(event.stopPropagation).toHaveBeenCalled();
    });

    it('emits nodeExpanded with the node', () => {
      const node = makeNode({ NodeKey: 'expand-key' });
      const event = new MouseEvent('click');
      spyOn(event, 'stopPropagation');
      let emitted: DatavisionNode | undefined;
      component.nodeExpanded.subscribe((n: DatavisionNode) => (emitted = n));
      component.onExpandClick(event, node);
      expect(emitted).toBe(node);
    });
  });

  describe('onNodeClick', () => {
    it('emits nodeSelected with the node', () => {
      const node = makeNode({ NodeKey: 'select-key' });
      let emitted: DatavisionNode | undefined;
      component.nodeSelected.subscribe((n: DatavisionNode) => (emitted = n));
      component.onNodeClick(node);
      expect(emitted).toBe(node);
    });
  });

  describe('getChildNodes', () => {
    it('returns the children array when key is present in nodeChildrenMap', () => {
      const child = makeNode({ NodeKey: 'child-1' });
      const parent = makeNode({ NodeKey: 'parent-1', HasChildren: true });
      component.nodeChildrenMap = new Map([['parent-1', [child]]]);
      expect(component.getChildNodes(parent)).toEqual([child]);
    });

    it('returns an empty array when key is absent from nodeChildrenMap', () => {
      const parent = makeNode({ NodeKey: 'parent-missing' });
      component.nodeChildrenMap = new Map();
      expect(component.getChildNodes(parent)).toEqual([]);
    });
  });

  describe('isNodeLoading', () => {
    it('returns true when the node key is in nodeLoadingKeys', () => {
      const node = makeNode({ NodeKey: 'loading-key' });
      component.nodeLoadingKeys = new Set(['loading-key']);
      expect(component.isNodeLoading(node)).toBeTrue();
    });

    it('returns false when the node key is not in nodeLoadingKeys', () => {
      const node = makeNode({ NodeKey: 'not-loading' });
      component.nodeLoadingKeys = new Set();
      expect(component.isNodeLoading(node)).toBeFalse();
    });
  });

  describe('getNodeError', () => {
    it('returns the error string when key is present in nodeLoadErrors', () => {
      const node = makeNode({ NodeKey: 'error-key' });
      component.nodeLoadErrors = new Map([['error-key', 'Load failed']]);
      expect(component.getNodeError(node)).toBe('Load failed');
    });

    it('returns undefined when key is absent from nodeLoadErrors', () => {
      const node = makeNode({ NodeKey: 'no-error' });
      component.nodeLoadErrors = new Map();
      expect(component.getNodeError(node)).toBeUndefined();
    });
  });

  describe('hasVisibleChildren', () => {
    let parent: DatavisionNode;
    let child: DatavisionNode;

    beforeEach(() => {
      parent = makeNode({ NodeKey: 'parent', HasChildren: true });
      child = makeNode({ NodeKey: 'child' });
    });

    it('returns true when HasChildren=true, node is expanded, and children exist', () => {
      component.expandedKeys = new Set(['parent']);
      component.nodeChildrenMap = new Map([['parent', [child]]]);
      expect(component.hasVisibleChildren(parent)).toBeTrue();
    });

    it('returns false when HasChildren=false', () => {
      parent = makeNode({ NodeKey: 'parent', HasChildren: false });
      component.expandedKeys = new Set(['parent']);
      component.nodeChildrenMap = new Map([['parent', [child]]]);
      expect(component.hasVisibleChildren(parent)).toBeFalse();
    });

    it('returns false when node is not expanded', () => {
      component.expandedKeys = new Set();
      component.nodeChildrenMap = new Map([['parent', [child]]]);
      expect(component.hasVisibleChildren(parent)).toBeFalse();
    });

    it('returns false when children array is empty', () => {
      component.expandedKeys = new Set(['parent']);
      component.nodeChildrenMap = new Map([['parent', []]]);
      expect(component.hasVisibleChildren(parent)).toBeFalse();
    });

    it('returns false when HasChildren=false and node is not expanded', () => {
      parent = makeNode({ NodeKey: 'parent', HasChildren: false });
      component.expandedKeys = new Set();
      component.nodeChildrenMap = new Map();
      expect(component.hasVisibleChildren(parent)).toBeFalse();
    });
  });

  describe('getDisplayNodes', () => {
    let nodeA: DatavisionNode;
    let nodeB: DatavisionNode;
    let nodeC: DatavisionNode;

    beforeEach(() => {
      nodeA = makeNode({
        NodeKey: 'a',
        Description: 'Alpha Report',
        Indicator: { Code: 'IND001', Name: 'Indicator One', OID: 1 },
      });
      nodeB = makeNode({
        NodeKey: 'b',
        Description: 'Beta Document',
        DocumentCode: 'DOC-99',
      });
      nodeC = makeNode({
        NodeKey: 'c',
        Description: 'Gamma Item',
      });
    });

    it('returns all nodes when searchTerm is empty string', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = '';
      expect(component.getDisplayNodes()).toEqual([nodeA, nodeB, nodeC]);
    });

    it('returns all nodes when searchTerm is whitespace only', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = '   ';
      expect(component.getDisplayNodes()).toEqual([nodeA, nodeB, nodeC]);
    });

    it('returns all nodes when searchTerm is undefined-like (null-coalesced)', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      (component as any).searchTerm = null;
      expect(component.getDisplayNodes()).toEqual([nodeA, nodeB, nodeC]);
    });

    it('filters by Description (case-insensitive)', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = 'alpha';
      const result = component.getDisplayNodes();
      expect(result).toContain(nodeA);
      expect(result).not.toContain(nodeB);
      expect(result).not.toContain(nodeC);
    });

    it('filters by Description uppercase input', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = 'BETA';
      const result = component.getDisplayNodes();
      expect(result).toContain(nodeB);
      expect(result).not.toContain(nodeA);
    });

    it('filters by Indicator.Code (case-insensitive)', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = 'ind001';
      const result = component.getDisplayNodes();
      expect(result).toContain(nodeA);
      expect(result).not.toContain(nodeB);
      expect(result).not.toContain(nodeC);
    });

    it('filters by DocumentCode (case-insensitive)', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = 'doc-99';
      const result = component.getDisplayNodes();
      expect(result).toContain(nodeB);
      expect(result).not.toContain(nodeA);
      expect(result).not.toContain(nodeC);
    });

    it('returns empty array when no nodes match the search term', () => {
      component.nodes = [nodeA, nodeB, nodeC];
      component.searchTerm = 'zzz-no-match';
      expect(component.getDisplayNodes()).toEqual([]);
    });

    it('handles nodes with undefined Indicator gracefully', () => {
      const nodeNoIndicator = makeNode({ NodeKey: 'd', Description: 'Delta', Indicator: undefined });
      component.nodes = [nodeNoIndicator];
      component.searchTerm = 'ind';
      expect(component.getDisplayNodes()).toEqual([]);
    });

    it('handles nodes with undefined DocumentCode gracefully', () => {
      const nodeNoDoc = makeNode({ NodeKey: 'e', Description: 'Epsilon', DocumentCode: undefined });
      component.nodes = [nodeNoDoc];
      component.searchTerm = 'doc';
      expect(component.getDisplayNodes()).toEqual([]);
    });

    it('handles nodes where Indicator has no Code gracefully', () => {
      const nodeNoCode = makeNode({
        NodeKey: 'f',
        Description: 'Zeta',
        Indicator: { Code: undefined as any, Name: 'Name', OID: 2 },
      });
      component.nodes = [nodeNoCode];
      component.searchTerm = 'code';
      expect(component.getDisplayNodes()).toEqual([]);
    });
  });

  describe('shouldHighlightNode', () => {
    it('returns true immediately when node.isHighlighted is true (short-circuit)', () => {
      const node = makeNode({ isHighlighted: true, Description: 'No match possible' });
      component.searchTerm = '';
      expect(component.shouldHighlightNode(node)).toBeTrue();
    });

    it('returns false when isHighlighted=false and searchTerm is empty', () => {
      const node = makeNode({ isHighlighted: false, Description: 'Alpha' });
      component.searchTerm = '';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });

    it('returns false when isHighlighted=false and searchTerm does not match', () => {
      const node = makeNode({ isHighlighted: false, Description: 'Alpha' });
      component.searchTerm = 'zzz';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });

    it('returns false when isHighlighted=false even when searchTerm matches Description', () => {
      // shouldHighlightNode relies only on node.isHighlighted — no text-match fallback
      const node = makeNode({ isHighlighted: false, Description: 'Alpha Report' });
      component.searchTerm = 'alpha';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });

    it('returns false when isHighlighted=false even when searchTerm matches Indicator.Code', () => {
      const node = makeNode({
        isHighlighted: false,
        Description: 'Nothing',
        Indicator: { Code: 'IND-X', Name: 'X', OID: 5 },
      });
      component.searchTerm = 'ind-x';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });

    it('returns false when isHighlighted=false even when searchTerm matches DocumentCode', () => {
      const node = makeNode({
        isHighlighted: false,
        Description: 'Nothing',
        DocumentCode: 'DOC-42',
      });
      component.searchTerm = 'doc-42';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });

    it('returns true when isHighlighted=true regardless of searchTerm', () => {
      const node = makeNode({ isHighlighted: true, Description: 'No match possible' });
      component.searchTerm = 'zzz';
      expect(component.shouldHighlightNode(node)).toBeTrue();
    });

    it('uses clearHighlightsTrigger input (reads it to force re-eval)', () => {
      const node = makeNode({ isHighlighted: true });
      component.clearHighlightsTrigger = 5;
      expect(component.shouldHighlightNode(node)).toBeTrue();
    });

    it('returns false when isHighlighted=undefined and no searchTerm match', () => {
      const node = makeNode({ Description: 'Gamma' });
      delete (node as any).isHighlighted;
      component.searchTerm = 'zzz';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });

    it('returns false when searchTerm is whitespace only (trimmed to empty)', () => {
      const node = makeNode({ isHighlighted: false, Description: 'Alpha' });
      component.searchTerm = '   ';
      expect(component.shouldHighlightNode(node)).toBeFalse();
    });
  });

  describe('matchesSearch (via getDisplayNodes and shouldHighlightNode)', () => {
    it('matches on Description substring', () => {
      const node = makeNode({ Description: 'Cardiac Arrest Report' });
      component.nodes = [node];
      component.searchTerm = 'cardiac';
      expect(component.getDisplayNodes()).toContain(node);
    });

    it('matches on Indicator.Code substring', () => {
      const node = makeNode({
        Description: 'Unrelated',
        Indicator: { Code: 'HEART-01', Name: 'Heart', OID: 10 },
      });
      component.nodes = [node];
      component.searchTerm = 'heart';
      expect(component.getDisplayNodes()).toContain(node);
    });

    it('matches on DocumentCode substring', () => {
      const node = makeNode({
        Description: 'Unrelated',
        DocumentCode: 'FORM-007',
      });
      component.nodes = [node];
      component.searchTerm = 'form';
      expect(component.getDisplayNodes()).toContain(node);
    });

    it('does not match when none of Description, Indicator.Code, DocumentCode match', () => {
      const node = makeNode({
        Description: 'Alpha',
        Indicator: { Code: 'IND-A', Name: 'A', OID: 1 },
        DocumentCode: 'DOC-A',
      });
      component.nodes = [node];
      component.searchTerm = 'zzz-no-match';
      expect(component.getDisplayNodes()).toEqual([]);
    });

    it('performs case-insensitive matching on Description', () => {
      const node = makeNode({ Description: 'UPPER CASE DESC' });
      component.nodes = [node];
      component.searchTerm = 'upper case desc';
      expect(component.getDisplayNodes()).toContain(node);
    });

    it('performs case-insensitive matching on Indicator.Code', () => {
      const node = makeNode({
        Description: 'X',
        Indicator: { Code: 'MYCODE', Name: 'Y', OID: 2 },
      });
      component.nodes = [node];
      component.searchTerm = 'mycode';
      expect(component.getDisplayNodes()).toContain(node);
    });
  });

  describe('default input values', () => {
    it('has empty nodes array by default', () => {
      expect(component.nodes).toEqual([]);
    });

    it('has empty searchTerm by default', () => {
      expect(component.searchTerm).toBe('');
    });

    it('has empty expandedKeys Set by default', () => {
      expect(component.expandedKeys.size).toBe(0);
    });

    it('has empty nodeChildrenMap by default', () => {
      expect(component.nodeChildrenMap.size).toBe(0);
    });

    it('has empty nodeLoadingKeys Set by default', () => {
      expect(component.nodeLoadingKeys.size).toBe(0);
    });

    it('has empty nodeLoadErrors Map by default', () => {
      expect(component.nodeLoadErrors.size).toBe(0);
    });

    it('has null selectedNode by default', () => {
      expect(component.selectedNode).toBeNull();
    });

    it('has level 0 by default', () => {
      expect(component.level).toBe(0);
    });
  });
});
