import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TreeNode } from 'primeng/api';
import { SecureCommentInfo } from 'projects/cm-midas-api';

import { SECURE_COMMENTS_CONTROL, SecureCommentsComponent } from './secure-comments.component';

/**
 * Logic-level tests for tab 2 — the tree is never rendered (`fixture.detectChanges()` is deliberately
 * not called) because everything under test lives in `buildTree` / `onSelectionChange` /
 * `writeSecuredFromTree`; rendering `<p-tree>` in ChromeHeadless would add flake, not coverage.
 */
describe('SecureCommentsComponent', () => {
  let component: SecureCommentsComponent;
  let fixture: ComponentFixture<SecureCommentsComponent>;
  let theForm: UntypedFormGroup;

  /** One product tier ("System") with two levels of nested comment fields, matching the server shape. */
  const buildModel = (): SecureCommentInfo =>
    ({
      Code: '',
      Name: 'All Comments',
      Product: 'ALL',
      DisplayName: 'ALL',
      Secured: false,
      ChildComments: [
        {
          Code: '',
          Name: 'System',
          DisplayName: 'ALL',
          Product: 'ALL',
          Secured: false,
          ChildComments: [
            {
              Code: 'RISKEVENT.ABSTRACT',
              Name: 'Abstract',
              DisplayName: 'Abstract',
              Product: 'CM',
              Secured: false,
              ChildComments: [],
            },
            {
              Code: 'RISKEVENT.SUMMARY',
              Name: 'Summary',
              DisplayName: 'Summary',
              Product: 'CM',
              Secured: true,
              ChildComments: [],
            },
          ],
        },
      ],
    }) as unknown as SecureCommentInfo;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SecureCommentsComponent],
      providers: [{ provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show']) }],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(SecureCommentsComponent);
    component = fixture.componentInstance;

    theForm = new UntypedFormBuilder().group({ [SECURE_COMMENTS_CONTROL]: [[]] });
    component.theForm = theForm;
    component.isInquiry = false;
  });

  /** Finds a built node by its label, anywhere in the tree, for assertions that don't care about depth. */
  const findByLabel = (nodes: TreeNode<SecureCommentInfo>[], label: string): TreeNode<SecureCommentInfo> | undefined => {
    for (const node of nodes) {
      if (node.label === label) {
        return node;
      }
      const found = findByLabel(node.children ?? [], label);
      if (found) {
        return found;
      }
    }
    return undefined;
  };

  describe('first load', () => {
    it('opens the whole tree, not just the root and the product tier', () => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });

      expect(component.nodes[0].expanded).toBeTrue();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeTrue();
    });

    it('gives every node a unique key, required for PrimeNG checkbox propagation to find it again', () => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });

      const keys: string[] = [];
      const collect = (nodes: TreeNode<SecureCommentInfo>[]) =>
        nodes.forEach((node) => {
          if (node.key) {
            keys.push(node.key);
          }
          collect(node.children ?? []);
        });
      collect(component.nodes);

      expect(keys.length).toBe(new Set(keys).size);
    });

    it('derives the initial checkbox selection bottom-up from Secured', () => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });

      const summary = findByLabel(component.nodes, 'Summary');
      const abstract = findByLabel(component.nodes, 'Abstract');
      expect(summary?.data?.Secured).toBeTrue();
      expect(abstract?.data?.Secured).toBeFalse();
      // Mixed: one of two children secured.
      expect(findByLabel(component.nodes, 'System')?.partialSelected).toBeTrue();
    });
  });

  describe('later rebuilds', () => {
    it('keeps a branch the user collapsed instead of re-expanding it on the next theModel change', () => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });

      const system = findByLabel(component.nodes, 'System');
      system.expanded = false;

      // A later rebuild — e.g. the parent replacing theData after an unrelated save — must not
      // silently re-open what the user closed.
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });

      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();
    });

    it('still fully expands new branches that did not exist on the previous build', () => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });
      findByLabel(component.nodes, 'System').expanded = false;

      const grown = buildModel();
      grown.ChildComments.push({
        Code: '',
        Name: 'Care Management',
        DisplayName: 'CM',
        Product: 'CM',
        Secured: false,
        ChildComments: [],
      } as unknown as SecureCommentInfo);
      component.theModel = grown;
      component.ngOnChanges({ theModel: {} as any });

      // Unseen key ("Care Management" is new this build): no captured state to restore, so it keeps
      // buildNode's own default (expanded) rather than silently rendering collapsed with no
      // explanation. The previously-seen "System" still keeps the collapsed state set above.
      expect(findByLabel(component.nodes, 'Care Management')?.expanded).toBeTrue();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();
    });
  });

  describe('checkbox selection', () => {
    beforeEach(() => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });
    });

    it('marks the control dirty and writes Secured=true onto the model when a node is checked', () => {
      const abstract = findByLabel(component.nodes, 'Abstract');
      const summary = findByLabel(component.nodes, 'Summary');

      // PrimeNG hands back the full selection array on every change, including nodes it clones
      // internally (propagateSelectionDown) — matching happens by `key`, so a plain object carrying
      // the same key is an adequate stand-in for a real PrimeNG clone here.
      component.onSelectionChange([{ key: abstract.key } as TreeNode<SecureCommentInfo>, summary]);

      expect(theForm.get(SECURE_COMMENTS_CONTROL).dirty).toBeTrue();
      expect(abstract.data.Secured).toBeTrue();
    });

    it('writes Secured=false for a node that is unchecked', () => {
      const summary = findByLabel(component.nodes, 'Summary');

      component.onSelectionChange([]);

      expect(summary.data.Secured).toBeFalse();
    });

    it('leaves Secured untouched on a partially-selected node, matching legacy Mixed handling', () => {
      const system = findByLabel(component.nodes, 'System');
      // Starts true and the selection is emptied below; a buggy handler that ignores `partialSelected`
      // would flip this to false, so a value that would change if mishandled is the real assertion.
      system.data = { ...system.data, Code: 'SHOULD.NOT.WRITE', Secured: true } as SecureCommentInfo;
      system.partialSelected = true;

      component.onSelectionChange([]);

      expect(system.data.Secured).toBeTrue();
    });

    it('does nothing when the tab is read-only', () => {
      component.isInquiry = true;
      const abstract = findByLabel(component.nodes, 'Abstract');

      component.onSelectionChange([abstract]);

      expect(theForm.get(SECURE_COMMENTS_CONTROL).dirty).toBeFalse();
      expect(abstract.data.Secured).toBeFalse();
    });
  });

  describe('expand all / collapse all', () => {
    it('expandAll opens every branch and collapseAll closes every branch', () => {
      component.theModel = buildModel();
      component.ngOnChanges({ theModel: {} as any });

      component.collapseAll();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();

      component.expandAll();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeTrue();
    });
  });

  describe('empty tree', () => {
    it('renders the explicit empty state when there are no child comments', () => {
      component.theModel = { ChildComments: [] } as unknown as SecureCommentInfo;
      component.ngOnChanges({ theModel: {} as any });

      expect(component.isEmptyTree).toBeTrue();
      expect(theForm.get(SECURE_COMMENTS_CONTROL).value).toEqual([]);
    });
  });
});
