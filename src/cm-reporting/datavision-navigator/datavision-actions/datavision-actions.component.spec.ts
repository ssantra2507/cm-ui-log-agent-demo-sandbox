import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, SimpleChange } from '@angular/core';
import { DatavisionActionsComponent } from './datavision-actions.component';
import {
  DatavisionActionVisibilityService,
  ActionButton,
} from 'src/cm-services/reporting/datavision-action-visibility.service';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';

<<<<<<< HEAD
describe('DatavisionActionsComponent', () => {
=======
fdescribe('DatavisionActionsComponent', () => {
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
  let component: DatavisionActionsComponent;
  let fixture: ComponentFixture<DatavisionActionsComponent>;
  let visibilityServiceSpy: jasmine.SpyObj<DatavisionActionVisibilityService>;

  const mockNode: DatavisionNode = {
    Description: 'Test Node',
    NodeKey: 'key-1',
    Level: 'Top',
    HasChildren: false,
  };

  const mockActions: ActionButton[] = [
    { id: 'action1', label: 'Action 1', icon: 'icon1' },
    { id: 'action2', label: 'Action 2', icon: 'icon2' },
  ];

  beforeEach(async () => {
    visibilityServiceSpy = jasmine.createSpyObj('DatavisionActionVisibilityService', {
      getVisibleActions: jasmine.createSpy('getVisibleActions').and.returnValue([]),
    });

    await TestBed.configureTestingModule({
      imports: [DatavisionActionsComponent],
      providers: [{ provide: DatavisionActionVisibilityService, useValue: visibilityServiceSpy }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DatavisionActionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ── ngOnChanges ──────────────────────────────────────────────────────────────

  describe('ngOnChanges', () => {
    it('should call getVisibleActions when selectedNode changes', () => {
      visibilityServiceSpy.getVisibleActions.and.returnValue(mockActions);
      component.selectedNode = mockNode;

      component.ngOnChanges({
        selectedNode: new SimpleChange(null, mockNode, true),
      });

      expect(visibilityServiceSpy.getVisibleActions).toHaveBeenCalledWith(mockNode);
    });

    it('should update the visible actions signal when selectedNode changes', () => {
      visibilityServiceSpy.getVisibleActions.and.returnValue(mockActions);

      component.ngOnChanges({
        selectedNode: new SimpleChange(null, mockNode, false),
      });

      expect(component.visibleActions()).toEqual(mockActions);
    });

    it('should NOT call getVisibleActions when only other inputs change', () => {
      visibilityServiceSpy.getVisibleActions.calls.reset();

      component.ngOnChanges({
        showNoData: new SimpleChange(false, true, false),
      });

      expect(visibilityServiceSpy.getVisibleActions).not.toHaveBeenCalled();
    });

    it('should NOT call getVisibleActions when only hasError changes', () => {
      visibilityServiceSpy.getVisibleActions.calls.reset();

      component.ngOnChanges({
        hasError: new SimpleChange(false, true, false),
      });

      expect(visibilityServiceSpy.getVisibleActions).not.toHaveBeenCalled();
    });

    it('should pass null to getVisibleActions when selectedNode is set to null', () => {
      visibilityServiceSpy.getVisibleActions.and.returnValue([]);

      component.ngOnChanges({
        selectedNode: new SimpleChange(mockNode, null, false),
      });

      expect(visibilityServiceSpy.getVisibleActions).toHaveBeenCalledWith(null);
    });
  });

  // ── visibleActions() ─────────────────────────────────────────────────────────

  describe('visibleActions()', () => {
    it('should return empty array when no actions are set', () => {
      expect(component.visibleActions()).toEqual([]);
    });

    it('should return the current signal value after update', () => {
      visibilityServiceSpy.getVisibleActions.and.returnValue(mockActions);

      component.ngOnChanges({
        selectedNode: new SimpleChange(null, mockNode, true),
      });

      expect(component.visibleActions()).toEqual(mockActions);
    });
  });

  // ── isNodeSelected() ─────────────────────────────────────────────────────────

  describe('isNodeSelected()', () => {
    it('should return false when selectedNode is null', () => {
      component.selectedNode = null;
      expect(component.isNodeSelected()).toBeFalse();
    });

    it('should return true when selectedNode is a non-null node', () => {
      component.selectedNode = mockNode;
      expect(component.isNodeSelected()).toBeTrue();
    });
  });

  // ── hasVisibleActions() ──────────────────────────────────────────────────────

  describe('hasVisibleActions()', () => {
    it('should return false when visible actions array is empty', () => {
      visibilityServiceSpy.getVisibleActions.and.returnValue([]);

      component.ngOnChanges({
        selectedNode: new SimpleChange(null, mockNode, true),
      });

      expect(component.hasVisibleActions()).toBeFalse();
    });

    it('should return true when there is at least one visible action', () => {
      visibilityServiceSpy.getVisibleActions.and.returnValue(mockActions);

      component.ngOnChanges({
        selectedNode: new SimpleChange(null, mockNode, true),
      });

      expect(component.hasVisibleActions()).toBeTrue();
    });
  });

  // ── getNodeLevelDisplay() ────────────────────────────────────────────────────

  describe('getNodeLevelDisplay()', () => {
    it('should return empty string when selectedNode is null', () => {
      component.selectedNode = null;
      expect(component.getNodeLevelDisplay()).toBe('');
    });

    it('should return the node Description when it is a non-empty string', () => {
      component.selectedNode = { ...mockNode, Description: 'My Description' };
      expect(component.getNodeLevelDisplay()).toBe('My Description');
    });

    it('should return "Unknown" when node Description is an empty string', () => {
      component.selectedNode = { ...mockNode, Description: '' };
      expect(component.getNodeLevelDisplay()).toBe('Unknown');
    });
  });

  // ── onActionClick() ──────────────────────────────────────────────────────────

  describe('onActionClick()', () => {
    it('should NOT emit actionClick when selectedNode is null', () => {
      component.selectedNode = null;
      const emitSpy = spyOn(component.actionClick, 'emit');

      component.onActionClick(mockActions[0]);

      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should emit the action id when a node is selected', () => {
      component.selectedNode = mockNode;
      const emitSpy = spyOn(component.actionClick, 'emit');

      component.onActionClick(mockActions[0]);

      expect(emitSpy).toHaveBeenCalledOnceWith('action1');
    });

    it('should emit the correct id for each action', () => {
      component.selectedNode = mockNode;
      const emitSpy = spyOn(component.actionClick, 'emit');

      component.onActionClick(mockActions[1]);

      expect(emitSpy).toHaveBeenCalledOnceWith('action2');
    });
  });
});
