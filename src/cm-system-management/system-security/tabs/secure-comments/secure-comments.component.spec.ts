import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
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

    // AB#1755740: an unseen key ("Care Management" is new this build) has no captured snapshot value
    // to restore, so its default now comes from whether it has any checked/indeterminate descendant
    // — mirroring legacy `TreeViewTriState.SetTreeNodeState`'s `Expand = (state == Checked ||
    // Indeterminate)` rule — rather than unconditionally opening every unseen branch. This one is
    // fully unchecked (`Secured: false`, no children), so it comes back collapsed. The
    // previously-seen "System" still keeps the collapsed state set above, unrelated to this rule.
    it('does not expand a new, fully-unchecked branch that did not exist on the previous build', () => {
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

      expect(findByLabel(component.nodes, 'Care Management')?.expanded).toBeFalse();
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

  describe('onTreeClickCapture (AB#1755724 checkbox-click-region guard / AB#1755906 regression)', () => {
    /**
     * A minimal stand-in for the real DOM `Element.closest()` chain `onTreeClickCapture` walks — no
     * rendering needed (see the class doc at the top of this file). `nodeKey`, when set, is what the
     * simulated toggler's own `.closest('[data-id]')` resolves to.
     */
    const fakeClickTarget = (config: { insideTree?: boolean; insideCheckbox?: boolean; insideToggler?: boolean; nodeKey?: string }) => {
      const togglerStandIn = {
        closest: (selector: string) =>
          selector === '[data-id]' && config.nodeKey ? { getAttribute: () => config.nodeKey } : null,
      };
      return {
        closest: (selector: string) => {
          if (selector === '.secure-comments-tree') return config.insideTree ? {} : null;
          if (selector === '.p-checkbox') return config.insideCheckbox ? {} : null;
          if (selector === '.p-tree-toggler') return config.insideToggler ? togglerStandIn : null;
          return null;
        },
      };
    };

    const fakeEvent = (target: unknown) => ({ target, stopPropagation: jasmine.createSpy('stopPropagation') });

    beforeEach(() => {
      component.theModel = buildModel();
      component.ngDoCheck();
    });

    // AB#1755906: this listener is bound to the whole component host, not just the tree — a click on
    // "Expand all" / "Collapse all" (outside the tree entirely) must be left alone, or their own
    // (click) handlers never run (this was the regression: both buttons stopped working).
    it('does nothing for a click outside the tree (e.g. the Expand all / Collapse all buttons)', () => {
      const event = fakeEvent(fakeClickTarget({ insideTree: false }));

      component['onTreeClickCapture'](event as unknown as MouseEvent);

      expect(event.stopPropagation).not.toHaveBeenCalled();
    });

    // AB#1755724: a literal checkbox click must reach PrimeNG's own row-level handler untouched, so
    // its tri-state propagateSelectionUp/Down still runs.
    it('lets a literal checkbox click proceed untouched', () => {
      const event = fakeEvent(fakeClickTarget({ insideTree: true, insideCheckbox: true }));

      component['onTreeClickCapture'](event as unknown as MouseEvent);

      expect(event.stopPropagation).not.toHaveBeenCalled();
    });

    // AB#1755724: clicking the row background/label (inside the tree, not the checkbox, not the
    // toggler) must not toggle anything — only stop the click from reaching PrimeNG's row handler.
    it('stops a row-background/label click but does not toggle or expand anything', () => {
      const root = component.nodes[0];
      const wasExpanded = root.expanded;
      const event = fakeEvent(fakeClickTarget({ insideTree: true }));

      component['onTreeClickCapture'](event as unknown as MouseEvent);

      expect(event.stopPropagation).toHaveBeenCalled();
      expect(root.expanded).toBe(wasExpanded);
    });

    // AB#1755724: the toggler drives its own expand/collapse directly (not relying on PrimeNG's
    // internal stopPropagation — see that bug's RCA), resolving the clicked node via its `[data-id]`.
    it('toggles the resolved node and stops propagation for a toggler click', () => {
      const root = component.nodes[0];
      const wasExpanded = root.expanded;
      const event = fakeEvent(fakeClickTarget({ insideTree: true, insideToggler: true, nodeKey: root.key as string }));

      component['onTreeClickCapture'](event as unknown as MouseEvent);

      expect(event.stopPropagation).toHaveBeenCalled();
      expect(root.expanded).toBe(!wasExpanded);
    });

    // A toggler click resolving to an unknown key (e.g. a stale DOM reference) must not throw.
    it('does nothing when the toggler resolves to no known node', () => {
      const event = fakeEvent(fakeClickTarget({ insideTree: true, insideToggler: true, nodeKey: 'not-a-real-key' }));

      expect(() => component['onTreeClickCapture'](event as unknown as MouseEvent)).not.toThrow();
      expect(event.stopPropagation).toHaveBeenCalled();
    });
  });

  describe('suspect toggle guard (stray key/focus events on reactivation)', () => {
    // Date.now() is real wall-clock time even inside fakeAsync (tick() only advances the virtual
    // timer queue, not the clock), so the guard's own time check needs jasmine's clock, not tick().
    beforeEach(() => jasmine.clock().install());
    afterEach(() => jasmine.clock().uninstall());

    it('blocks a toggle that fires just after reactivation when a known value already exists for that node', () => {
      const baseTime = new Date(2026, 0, 1, 12, 0, 0);
      jasmine.clock().mockDate(baseTime);

      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      // Seeded directly rather than via the (real-app) `(expandedStateChange)` mirroring, so the
      // "known-good value" is set up deterministically rather than depending on which prior emission
      // this test happens to still be subscribed to.
      component.expandedState = { [root.key as string]: true };

      component.active = true;
      component.ngDoCheck(); // records the reactivation instant

      // Simulates PrimeNG's own collapse() having already flipped the node before emitting the
      // event — exactly what the stray key/focus event does to root.
      jasmine.clock().tick(50); // well inside SUSPECT_TOGGLE_WINDOW_MS
      root.expanded = false;
      component.onNodeToggle({ node: root });

      expect(root.expanded).toBeTrue(); // reverted to the known-good value, not left at the spurious one
    });

    it('does not block a toggle once the suspect window has passed', () => {
      const baseTime = new Date(2026, 0, 1, 12, 0, 0);
      jasmine.clock().mockDate(baseTime);

      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      component.expandedState = { [root.key as string]: true };

      component.active = true;
      component.ngDoCheck();

      jasmine.clock().tick(500); // past SUSPECT_TOGGLE_WINDOW_MS
      root.expanded = false;
      component.onNodeToggle({ node: root });

      // A genuine click this long after reactivation is accepted and persisted as-is.
      expect(root.expanded).toBeFalse();
    });

    it('does not block a toggle for a node with no known value yet (a true first interaction)', () => {
      const baseTime = new Date(2026, 0, 1, 12, 0, 0);
      jasmine.clock().mockDate(baseTime);

      const fresh = TestBed.createComponent(SecureCommentsComponent).componentInstance;
      fresh.theForm = theForm;
      fresh.isInquiry = false;
      fresh.expandedState = {}; // nothing known yet — never restored, never toggled before
      fresh.theModel = buildModel();
      fresh.ngDoCheck();
      const root = fresh.nodes[0];

      fresh.active = true;
      fresh.ngDoCheck();

      jasmine.clock().tick(50);
      root.expanded = false;
      fresh.onNodeToggle({ node: root });

      expect(root.expanded).toBeFalse();
    });
  });

  describe('suspect toggle guard (sympl-tabs churn on leaving this tab)', () => {
    // Reproduces the reported bug: expand/collapse a node (or leave it as-is), switch away to
    // another tab (active -> false), then navigate away from the whole page. Without this guard,
    // the churn's spurious toggle on the way out overwrites the known-good snapshot with a
    // corrupted one (e.g. root force-closed), and that corrupted snapshot — not the real one — is
    // what gets persisted to pill storage and restored later.
    it('blocks a toggle that fires while this tab is not active, reverting to the known-good value', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      component.expandedState = { [root.key as string]: true };

      // Tab was active, user is now on a different tab.
      component.active = false;

      // The churn flips the node before emitting, exactly as a genuine collapse() call would.
      root.expanded = false;
      component.onNodeToggle({ node: root });

      expect(root.expanded).toBeTrue(); // reverted, not left at the spurious collapsed value
    });

    it('does not emit a corrupted snapshot for a toggle rejected while inactive', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      component.expandedState = { [root.key as string]: true };
      const emitSpy = jasmine.createSpy('expandedStateChange');
      component.expandedStateChange.subscribe(emitSpy);

      component.active = false;
      root.expanded = false;
      component.onNodeToggle({ node: root });

      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('still accepts a toggle while active, so a genuine click on the currently-visible tab is unaffected', () => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      component.expandedState = { [root.key as string]: true };

      component.active = true;
      root.expanded = false;
      component.onNodeToggle({ node: root });

      expect(root.expanded).toBeFalse();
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

    it('restores the root closed too, when the snapshot says it was left closed — same rule as every other node', () => {
      const fresh = TestBed.createComponent(SecureCommentsComponent).componentInstance;
      fresh.theForm = theForm;
      fresh.isInquiry = false;
      // '0' is the root's own key (buildTree). No special-casing: whatever the snapshot says for
      // any key, root included, is what gets applied.
      fresh.expandedState = { '0': false };
      fresh.theModel = buildModel();
      fresh.ngDoCheck();

      expect(fresh.nodes[0].expanded).toBeFalse();
    });
  });

  describe('re-activation self-heal (sympl-tabs churn)', () => {
    it('corrects every node the tab library reset asynchronously — root and individual items alike, the same way', fakeAsync(() => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];
      const system = findByLabel(component.nodes, 'System');

      // Mirrors what the parent's `(expandedStateChange)="secureCommentsExpandedState = $event"`
      // binding does in the real app — the parent's copy is what `scheduleFullResync` reads back.
      component.expandedStateChange.subscribe((state) => (component.expandedState = state));

      system.expanded = false;
      component.onNodeToggle();
      expect(root.expanded).toBeTrue();
      expect(system.expanded).toBeFalse();

      // Simulates the third-party tab library's own churn resetting *both* the root's and an
      // individual item's `expanded` flag while this tab is inactive, asynchronously — i.e. on some
      // pass after the activation-instant transition itself, which is exactly why the correction is
      // deferred (`scheduleFullResync`) rather than applied synchronously in `ngDoCheck`.
      component.active = false;
      component.ngDoCheck();
      root.expanded = false;
      system.expanded = true;

      component.active = true;
      component.ngDoCheck(); // false -> true transition: schedules the deferred correction
      tick(100);

      expect(component.nodes[0].expanded).toBeTrue();
      expect(findByLabel(component.nodes, 'System')?.expanded).toBeFalse();
    }));

    it('does not schedule a correction while the tab stays inactive', fakeAsync(() => {
      component.theModel = buildModel();
      component.ngDoCheck();
      const root = component.nodes[0];

      component.active = false;
      root.expanded = false;
      component.ngDoCheck();
      tick(100);

      // Staying inactive must not itself fix anything — there is no reason to spend the work
      // correcting a tab the user cannot currently see.
      expect(root.expanded).toBeFalse();
    }));

    it('does not re-schedule on every pass once already active — only on the false -> true transition', fakeAsync(() => {
      component.theModel = buildModel();
      component.ngDoCheck();

      component.active = true;
      component.ngDoCheck();
      tick(100);
      const nodesAfterFirstResync = component.nodes;

      // Still active on this pass — no new false -> true transition, so no new timer, and nothing
      // to reassign since the previous resync already settled.
      component.ngDoCheck();
      tick(100);

      expect(component.nodes).toBe(nodesAfterFirstResync);
    }));

    it('does nothing before the tree has ever been built', fakeAsync(() => {
      const fresh = TestBed.createComponent(SecureCommentsComponent).componentInstance;
      fresh.theForm = theForm;
      fresh.isInquiry = false;
      fresh.active = true;

      expect(() => fresh.ngDoCheck()).not.toThrow();
      tick(100);
      expect(fresh.nodes).toEqual([]);
    }));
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
