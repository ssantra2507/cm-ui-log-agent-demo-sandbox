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
      component.ngDoCheck();

      expect(component.nodes[0].expanded).toBeTrue();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeTrue();
    });

    it('gives every node a unique key, required for PrimeNG checkbox propagation to find it again', () => {
      component.theModel = buildModel();
      component.ngDoCheck();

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
      component.ngDoCheck();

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
      component.ngDoCheck();

      const system = findByLabel(component.nodes, 'System');
      system.expanded = false;

      // A later rebuild — e.g. the parent replacing theData after an unrelated save — must not
      // silently re-open what the user closed.
      component.theModel = buildModel();
      component.ngDoCheck();

      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();
    });

    it('still fully expands new branches that did not exist on the previous build', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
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
      component.ngDoCheck();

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
      component.ngDoCheck();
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
      component.ngDoCheck();

      component.collapseAll();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();

      component.expandAll();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeTrue();
    });

    it('emits the full snapshot on expandAll/collapseAll, keyed by node, for the parent to persist', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const systemKey = findByLabel(component.nodes, 'System')?.key as string;

      const emitted: Record<string, boolean>[] = [];
      component.expandedStateChange.subscribe((state) => emitted.push(state));

      component.collapseAll();

      expect(emitted[emitted.length - 1][systemKey]).toBeFalse();
    });

    it('emits the snapshot when a single node is toggled, not just on expand/collapse all', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const system = findByLabel(component.nodes, 'System');

      const emitted: Record<string, boolean>[] = [];
      component.expandedStateChange.subscribe((state) => emitted.push(state));

      system.expanded = false;
      component.onNodeToggle();

      expect(emitted[emitted.length - 1][system.key as string]).toBeFalse();
    });
  });

  describe('restoring a snapshot (pill round-trip)', () => {
    it('opens only what the snapshot says on the very first build in a fresh instance, instead of expanding everything', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const systemKey = findByLabel(component.nodes, 'System')?.key as string;

      // A pill round-trip destroys and recreates this component, so the snapshot the user left with
      // arrives only via the `expandedState` Input — there is no live `nodes` to carry it forward.
      const fresh = TestBed.createComponent(SecureCommentsComponent).componentInstance;
      fresh.theForm = theForm;
      fresh.isInquiry = false;
      fresh.expandedState = { [systemKey]: false };
      fresh.theModel = buildModel();
      fresh.ngDoCheck();

      expect(findByLabel(fresh.nodes, 'System')?.expanded).toBeFalse();
      // The root is not in the snapshot (only "System" was collapsed) — an unseen key still defaults
      // to expanded, exactly like a genuine first load.
      expect(fresh.nodes[0].expanded).toBeTrue();
    });

    it('opens the whole tree on a true first load, when the snapshot is empty', () => {
      const fresh = TestBed.createComponent(SecureCommentsComponent).componentInstance;
      fresh.theForm = theForm;
      fresh.isInquiry = false;
      fresh.expandedState = {};
      fresh.theModel = buildModel();
      fresh.ngDoCheck();

      expect(fresh.nodes[0].expanded).toBeTrue();
      expect(findByLabel(fresh.nodes, 'System')?.expanded).toBeTrue();
    });
  });

  describe('re-activation self-heal (sympl-tabs churn)', () => {
    it('corrects a node the tab library reset asynchronously, without disturbing every other node the user had already set', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      const system = findByLabel(component.nodes, 'System');

      // Mirrors what the parent's `(expandedStateChange)="secureCommentsExpandedState = $event"`
      // binding does in the real app — the parent's copy is what `ngDoCheck` reads back.
      component.expandedStateChange.subscribe((state) => (component.expandedState = state));

      system.expanded = false;
      component.onNodeToggle();
      expect(root.expanded).toBeTrue();
      expect(system.expanded).toBeFalse();

      // Simulates the third-party tab library's own churn resetting *only* the root's `expanded`
      // flag — asynchronously, i.e. on some change-detection pass *after* any activation-instant
      // check would already have run, which is exactly why the fix is a continuous `ngDoCheck`
      // rather than a one-shot check on the `active` transition. Everything else the user set is
      // untouched, matching the observed bug exactly.
      component.active = true;
      root.expanded = false;
      component.ngDoCheck();

      expect(component.nodes[0].expanded).toBeTrue();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();
    });

    it('does not correct anything while the tab is inactive', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];

      component.active = false;
      root.expanded = false;
      component.ngDoCheck();

      // Deactivating (or staying inactive) must not itself fix anything — there is no reason to
      // spend the work correcting a tab the user cannot currently see.
      expect(root.expanded).toBeFalse();
    });

    it('does nothing before the tree has ever been built', () => {
      const fresh = TestBed.createComponent(SecureCommentsComponent).componentInstance;
      fresh.theForm = theForm;
      fresh.isInquiry = false;
      fresh.active = true;

      expect(() => fresh.ngDoCheck()).not.toThrow();
      expect(fresh.nodes).toEqual([]);
    });

    it('does not reassign nodes (and so does not force a re-render) when nothing has drifted', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      component.active = true;
      const nodesBefore = component.nodes;

      component.ngDoCheck();

      expect(component.nodes).toBe(nodesBefore);
    });
  });

  describe('empty tree', () => {
    it('renders the explicit empty state when there are no child comments', () => {
      component.theModel = { ChildComments: [] } as unknown as SecureCommentInfo;
      component.ngDoCheck();

      expect(component.isEmptyTree).toBeTrue();
      expect(theForm.get(SECURE_COMMENTS_CONTROL).value).toEqual([]);
    });
  });
});
