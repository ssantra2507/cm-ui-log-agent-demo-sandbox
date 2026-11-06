import { SimpleChange, SimpleChanges, NO_ERRORS_SCHEMA, signal, computed } from '@angular/core';
import { ComponentFixture, fakeAsync, flush, TestBed, tick } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import { RulesTabComponent } from './rules-tab.component';
import {
  RulesTabService,
  RuleBuilderMode,
  RULE_EVENT_ON_LOAD_CHANGE,
  RULE_EVENT_ON_SAVE,
  RuleMessages,
} from 'src/cm-services/core/rules-tab.service';
import { RuleAction, RuleOperator, UserFormDefnRule } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRuleGroup(overrides: Record<string, any> = {}): FormGroup {
  return new FormGroup({
    Name: new FormControl(overrides['Name'] ?? 'Rule A'),
    EventType: new FormControl(overrides['EventType'] ?? 'OnSave'),
    Active: new FormControl(overrides['Active'] ?? true),
    ApplyAlways: new FormControl(overrides['ApplyAlways'] ?? false),
    SystemRule: new FormControl(overrides['SystemRule'] ?? false),
    Actions: new FormArray([
      new FormGroup({
        Action: new FormControl(overrides['Action'] ?? RuleAction.Warning),
      }),
    ]),
    Conditions: new FormArray([]),
  });
}

function makeForm(rows: FormGroup[] = []): FormGroup {
  return new FormGroup({
    rulesTab: new FormArray(rows),
    fieldsTab: new FormArray([]),
  });
}

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

describe('RulesTabComponent', () => {
  let component: RulesTabComponent;
  let fixture: ComponentFixture<RulesTabComponent>;
  let svc: jasmine.SpyObj<RulesTabService>;
  let modalShowSpy: jasmine.Spy;
  let modalOnHide: Subject<string>;
  let rulesAppended: Subject<void>;

  beforeEach(async () => {
    rulesAppended = new Subject<void>();
    modalOnHide = new Subject<string>();
    modalShowSpy = jasmine.createSpy('show');

    // Writable signals backing the service's coordination state.
    const _selectedIndex = signal(-1);
    const _builderMode = signal<RuleBuilderMode>('empty');
    const _tabValid = signal(true);
    const _criteria = signal<any[]>([]);

    svc = jasmine.createSpyObj<RulesTabService>('RulesTabService', [
      'populateRules',
      'buildResponseTypeMap',
      'getRowChangeBlockMessage',
      'isRuleReadOnly',
      'getReadOnlyReason',
      'getAddRuleMenuItems',
      'getRowMenuItems',
      'buildNewRuleGroup',
      'buildRuleGroup',
      'applyAlwaysConflictsWithAction',
      'ruleHasRealConditions',
      'clearRuleConditions',
      'clearRuleActions',
      'buildConditionGroup',
      'buildGroupCondition',
      'getActionsForEventType',
      'addDuplicateNameValidator',
      'getConditionsBlockMessage',
      'setSelectedIndex',
      'setBuilderMode',
      'setTabValid',
      'setCriteria',
      'resetState',
      'invalidFieldIdsIn',
      'hasSameInvalidFieldIds',
    ]);

    // Wire signal-backed state so the component's getters/setters work.
    (svc as any).selectedIndex = _selectedIndex.asReadonly();
    (svc as any).builderMode = _builderMode.asReadonly();
    (svc as any).isEditing = computed(() => _builderMode() === 'edit');
    (svc as any).tabValid = _tabValid.asReadonly();
    (svc as any).criteria = _criteria.asReadonly();
    (svc as any).rulesAppended$ = rulesAppended.asObservable();
    svc.setSelectedIndex.and.callFake((i: number) => _selectedIndex.set(i));
    svc.setBuilderMode.and.callFake((m: RuleBuilderMode) => _builderMode.set(m));
    svc.setTabValid.and.callFake((v: boolean) => _tabValid.set(v));
    svc.setCriteria.and.callFake((c: any[]) => _criteria.set(c));
    // AB#1794506: delegate to the real implementation so invalid-row detection is exercised, not stubbed.
    svc.invalidFieldIdsIn.and.callFake((fieldsTab) => RulesTabService.prototype.invalidFieldIdsIn.call(svc, fieldsTab));
    svc.hasSameInvalidFieldIds.and.returnValue(false);

    svc.buildResponseTypeMap.and.returnValue(new Map());
    svc.getRowChangeBlockMessage.and.returnValue(null);
    svc.isRuleReadOnly.and.returnValue(false);
    svc.getReadOnlyReason.and.returnValue('');
    svc.getAddRuleMenuItems.and.returnValue([{ key: 'AddTop', text: 'Add to top' }]);
    svc.getRowMenuItems.and.returnValue([{ key: 'Delete', text: 'Delete' }]);
    svc.buildNewRuleGroup.and.callFake(() => makeRuleGroup({ Name: '' }));
    svc.buildRuleGroup.and.callFake((r: any) => makeRuleGroup(r));
    svc.applyAlwaysConflictsWithAction.and.returnValue(false);
    svc.ruleHasRealConditions.and.returnValue(false);
    svc.getActionsForEventType.and.returnValue([{ key: RuleAction.Warning, text: 'Warning' }]);

    await TestBed.configureTestingModule({
      declarations: [RulesTabComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: { show: (...args: any[]) => modalShowSpy(...args), onHide: modalOnHide.asObservable() } },
        { provide: RulesTabService, useValue: svc },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RulesTabComponent);
    component = fixture.componentInstance;

    // Wire up a form so rulesArray is accessible
    component.theForm = makeForm();

    // Stub base-class side-effectful methods
    spyOn(component, 'detectChanges' as any).and.stub();
    spyOn(component, 'updateFormValidity' as any).and.stub();
    spyOn(component, 'openMessage' as any).and.returnValue(of(null));
    // Deferred focus touches the DevExtreme instance; most suites mock only part of it, so a timer that
    // outlives its test would throw. Its own describe restores the real implementation.
    spyOn(component, 'focusFirstInvalidField' as any).and.stub();
  });

  afterEach(() => fixture?.destroy());

  // =========================================================================
  // INITIAL STATE
  // =========================================================================

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should expose correct column headers', () => {
      expect(component.columns).toEqual(['Rule Name', 'Apply Rule', 'Active', 'Always Apply']);
    });

    it('should default selectedIndex to -1', () => {
      expect(component.selectedIndex).toBe(-1);
    });

    it('should default builderMode to empty', () => {
      expect(component.builderMode).toBe('empty');
    });

    it('should default addRuleMenuVisible to false', () => {
      expect(component.addRuleMenuVisible).toBeFalse();
    });

    it('should default criteria to empty array', () => {
      expect(component.criteria).toEqual([]);
    });

    it('should expose RULE_EVENT_OPTIONS as eventOptions', () => {
      expect(component.eventOptions).toBeDefined();
    });
  });

  // =========================================================================
  // GETTERS
  // =========================================================================

  describe('rulesArray getter', () => {
    it('should return the rulesTab FormArray', () => {
      expect(component.rulesArray).toBe(component.theForm.get('rulesTab') as FormArray);
    });

    it('should return falsy when theForm is not set', () => {
      component.theForm = null as any;
      expect(component.rulesArray).toBeFalsy();
    });
  });

  describe('selectedRule getter', () => {
    it('should return the FormGroup at selectedIndex', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      expect(component.selectedRule).toBe(row);
    });

    it('should return null when selectedIndex is -1', () => {
      component.selectedIndex = -1;
      expect(component.selectedRule).toBeNull();
    });

    it('should return null when rulesArray is empty', () => {
      component.selectedIndex = 5;
      expect(component.selectedRule).toBeNull();
    });
  });

  describe('isEditing getter', () => {
    it('should return true when builderMode is edit', () => {
      component.builderMode = 'edit';
      expect(component.isEditing).toBeTrue();
    });

    it('should return false when builderMode is view', () => {
      component.builderMode = 'view';
      expect(component.isEditing).toBeFalse();
    });

    it('should return false when builderMode is empty', () => {
      component.builderMode = 'empty';
      expect(component.isEditing).toBeFalse();
    });
  });

  describe('parentDisabled getter', () => {
    it('should return true when isInquiry is true', () => {
      component.isInquiry = true;
      component.systemFocus = false;
      expect(component.parentDisabled).toBeTrue();
    });

    it('should return false when only systemFocus is true (system rules lock per row; Add rule stays enabled)', () => {
      component.isInquiry = false;
      component.systemFocus = true;
      expect(component.parentDisabled).toBeFalse();
    });

    it('should return false when both are false', () => {
      component.isInquiry = false;
      component.systemFocus = false;
      expect(component.parentDisabled).toBeFalse();
    });
  });

  describe('selectedReadOnly getter', () => {
    it('should return true when selectedIndex is -1', () => {
      component.selectedIndex = -1;
      expect(component.selectedReadOnly).toBeTrue();
    });

    it('should delegate to isRowReadOnly when selectedIndex >= 0', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.selectedIndex = 0;
      svc.isRuleReadOnly.and.returnValue(true);
      expect(component.selectedReadOnly).toBeTrue();
    });

    it('should return false when isRowReadOnly returns false', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.selectedIndex = 0;
      svc.isRuleReadOnly.and.returnValue(false);
      expect(component.selectedReadOnly).toBeFalse();
    });

    it('should keep the builder editable whenever the row is, including on a System Focus', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.selectedIndex = 0;
      component.systemFocus = true;
      svc.isRuleReadOnly.and.returnValue(false);
      expect(component.isRowReadOnly(0)).toBeFalse();
      expect(component.selectedReadOnly).toBeFalse();
    });
  });

  describe('selectedReadOnlyReason getter', () => {
    it('should return empty string when selectedIndex is -1', () => {
      component.selectedIndex = -1;
      expect(component.selectedReadOnlyReason).toBe('');
    });

    it('should delegate to rowReadOnlyReason when selectedIndex >= 0', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.selectedIndex = 0;
      svc.getReadOnlyReason.and.returnValue('System rule');
      expect(component.selectedReadOnlyReason).toBe('System rule');
    });  });

  describe('addRuleMenuItems getter', () => {
    it('should call service with parentDisabled and whether selection exists', () => {
      component.isInquiry = false;
      component.systemFocus = false;
      component.selectedIndex = 2;
      const result = component.addRuleMenuItems;
      expect(svc.getAddRuleMenuItems).toHaveBeenCalledWith(false, true);
      expect(result).toBeDefined();
    });

    it('should pass true for parentDisabled when locked', () => {
      component.isInquiry = true;
      component.selectedIndex = -1;
      component.addRuleMenuItems;
      expect(svc.getAddRuleMenuItems).toHaveBeenCalledWith(true, false);
    });
  });

  // =========================================================================
  // rowKey
  // =========================================================================

  describe('rowKey', () => {
    it('should return undefined for null', () => {
      expect(component.rowKey(null as any)).toBeUndefined();
    });

    it('should return undefined for undefined', () => {
      expect(component.rowKey(undefined as any)).toBeUndefined();
    });

    it('should assign a key on first access', () => {
      const row = makeRuleGroup();
      const key = component.rowKey(row);
      expect(typeof key).toBe('number');
      expect(key).toBeGreaterThan(0);
    });

    it('should return the same key on subsequent calls', () => {
      const row = makeRuleGroup();
      const key1 = component.rowKey(row);
      const key2 = component.rowKey(row);
      expect(key1).toBe(key2);
    });

    it('should assign distinct keys to different rows', () => {
      const row1 = makeRuleGroup();
      const row2 = makeRuleGroup();
      expect(component.rowKey(row1)).not.toBe(component.rowKey(row2));
    });
  });

  // =========================================================================
  // indexOf
  // =========================================================================

  describe('indexOf', () => {
    it('should return -1 for null', () => {
      expect(component.indexOf(null as any)).toBe(-1);
    });

    it('should return the correct index when row is in the array', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      expect(component.indexOf(row)).toBe(0);
    });

    it('should return -1 when row is not in the array', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      expect(component.indexOf(makeRuleGroup())).toBe(-1);
    });

    it('should resolve rows from the cached map without scanning', () => {
      const rows = [makeRuleGroup({ Name: 'R1' }), makeRuleGroup({ Name: 'R2' }), makeRuleGroup({ Name: 'R3' })];
      component.theForm = makeForm(rows);
      component['markRowsChanged']();
      const scanSpy = spyOn(component.rulesArray.controls, 'indexOf').and.callThrough();

      expect(component.indexOf(rows[2])).toBe(2);
      expect(scanSpy).not.toHaveBeenCalled();
    });

    it('should fall back to a scan when the array changed before the cache was refreshed', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);
      component['markRowsChanged']();
      expect(component.indexOf(r2)).toBe(1);

      // Structural change with no markRowsChanged() yet — the cached index for r2 is now stale.
      component.rulesArray.insert(0, makeRuleGroup({ Name: 'New' }));

      expect(component.indexOf(r2)).toBe(2);
      expect(component.indexOf(r1)).toBe(1);
    });

    it('should pick up rows added after the cache was built', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' })]);
      component['markRowsChanged']();
      const added = makeRuleGroup({ Name: 'R2' });
      component.rulesArray.push(added);

      expect(component.indexOf(added)).toBe(1);
    });
  });

  // =========================================================================
  // isRowReadOnly / rowReadOnlyReason
  // =========================================================================

  describe('isRowReadOnly', () => {
    it('should delegate to service with the row raw value and parentDisabled', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.systemFocus = false;
      svc.isRuleReadOnly.and.returnValue(true);
      expect(component.isRowReadOnly(0)).toBeTrue();
      expect(svc.isRuleReadOnly).toHaveBeenCalled();
    });

    it('should return false for an out-of-bounds index (row is undefined)', () => {
      component.theForm = makeForm([]);
      svc.isRuleReadOnly.and.returnValue(false);
      expect(component.isRowReadOnly(99)).toBeFalse();
    });
  });

  describe('rowReadOnlyReason', () => {
    it('should delegate to service', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      svc.getReadOnlyReason.and.returnValue('Locked by system');
      expect(component.rowReadOnlyReason(0)).toBe('Locked by system');
    });
  });

  // =========================================================================
  // rowMenuItemsFor
  // =========================================================================

  describe('rowMenuItemsFor', () => {
    it('should return empty array for null', () => {
      expect(component.rowMenuItemsFor(null as any)).toEqual([]);
    });

    it('should build and cache items for a row', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      const items = component.rowMenuItemsFor(row);
      expect(svc.getRowMenuItems).toHaveBeenCalled();
      expect(items).toBeDefined();
    });

    it('should return cached items when lock state has not changed', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.rowMenuItemsFor(row);
      component.rowMenuItemsFor(row);
      expect(svc.getRowMenuItems).toHaveBeenCalledTimes(1);
    });

    it('should recompute when lock state changes between calls', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      svc.isRuleReadOnly.and.returnValue(false);
      component.rowMenuItemsFor(row);

      svc.isRuleReadOnly.and.returnValue(true);
      component.rowMenuItemsFor(row);

      expect(svc.getRowMenuItems).toHaveBeenCalledTimes(2);
    });
  });

  // =========================================================================
  // ngOnInit
  // =========================================================================

  describe('ngOnInit', () => {
    it('should configure rowDragging with allowReordering based on parentDisabled', () => {
      component.systemFocus = false;
      component.isInquiry = false;
      component.ngOnInit();
      expect((component.rowDragging as any).allowReordering).toBeTrue();
    });

    it('should set allowReordering false when parentDisabled', () => {
      component.isInquiry = true;
      component.ngOnInit();
      expect((component.rowDragging as any).allowReordering).toBeFalse();
    });

    it('should call refreshCriteria on init', () => {
      const spy = spyOn<any>(component, 'refreshCriteria').and.callThrough();
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });

    it('should subscribe to fieldsTab valueChanges when present', () => {
      const fieldsTab = component.theForm.get('fieldsTab') as FormArray;
      component.ngOnInit();
      // Emitting a value change should call refreshCriteria again
      const spy = spyOn<any>(component, 'refreshCriteria').and.stub();
      fieldsTab.setValue([]);
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when theForm has no fieldsTab', () => {
      component.theForm = new FormGroup({ rulesTab: new FormArray([]) });
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should refresh the grid and select the first rule when rules are appended by Copy fields from', () => {
      component.ngOnInit();
      expect(component.selectedIndex).toBe(-1);
      const before = component.rows().length;
      component.rulesArray.push(makeRuleGroup({ Name: 'Copied' }));
      rulesAppended.next();
      expect(component.rows().length).toBe(before + 1);
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    it('should keep the current selection when rules are appended', () => {
      component.rulesArray.push(makeRuleGroup({ Name: 'A' }));
      component.rulesArray.push(makeRuleGroup({ Name: 'B' }));
      component.ngOnInit();
      component.selectedIndex = 1;
      component.rulesArray.push(makeRuleGroup({ Name: 'Copied' }));
      rulesAppended.next();
      expect(component.selectedIndex).toBe(1);
    });
  });

  // =========================================================================
  // ngOnChanges
  // =========================================================================

  describe('ngOnChanges', () => {
    it('should populate rules and select first row when theModel changes with data', () => {
      const model: UserFormDefnRule[] = [{ Name: 'R1' } as any];
      component.theModel = model;
      component.ngOnChanges({
        theModel: new SimpleChange(null, model, false),
      } as SimpleChanges);
      expect(svc.populateRules).toHaveBeenCalledWith(component.rulesArray, model);
    });

    it('should not populate when theModel change has no value', () => {
      component.ngOnChanges({
        theModel: new SimpleChange(null, undefined, false),
      } as SimpleChanges);
      expect(svc.populateRules).not.toHaveBeenCalled();
    });

    it('should refresh criteria when fieldsCriteria changes', () => {
      const spy = spyOn<any>(component, 'refreshCriteria').and.stub();
      component.ngOnChanges({
        fieldsCriteria: new SimpleChange([], [{ FieldID: 1 }], false),
      } as SimpleChanges);
      expect(spy).toHaveBeenCalled();
    });

    it('should not refresh criteria when fieldsCriteria is not in changes', () => {
      const spy = spyOn<any>(component, 'refreshCriteria').and.stub();
      component.ngOnChanges({} as SimpleChanges);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // ngAfterViewInit
  // =========================================================================

  describe('ngAfterViewInit', () => {
    it('should call repaintGrid and syncGridSelection', () => {
      const repaintSpy = spyOn(component, 'repaintGrid').and.stub();
      const syncSpy = spyOn<any>(component, 'syncGridSelection').and.stub();
      component.ngAfterViewInit();
      expect(repaintSpy).toHaveBeenCalled();
      expect(syncSpy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // repaintGrid
  // =========================================================================

  describe('repaintGrid', () => {
    it('should not throw when grid is not available', fakeAsync(() => {
      expect(() => {
        component.repaintGrid();
        tick(10);
      }).not.toThrow();
    }));

    it('should call grid.instance.updateDimensions after timeout when grid exists', fakeAsync(() => {
      const mockInstance = { updateDimensions: jasmine.createSpy('updateDimensions') };
      component['grid'] = { instance: mockInstance } as any;
      component.repaintGrid();
      tick(10);
      expect(mockInstance.updateDimensions).toHaveBeenCalled();
    }));
  });

  // =========================================================================
  // onRowClick
  // =========================================================================

  describe('onRowClick', () => {
    it('should return early when rowType is not data', () => {
      component.selectedIndex = -1;
      component.onRowClick({ rowType: 'header' });
      expect(component.selectedIndex).toBe(-1);
    });

    it('should return early when index is -1 (row not found)', () => {
      component.selectedIndex = -1;
      const row = makeRuleGroup();
      component.onRowClick({ rowType: 'data', data: row });
      expect(component.selectedIndex).toBe(-1);
    });

    it('should return early when clicked row is already selected', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      component.builderMode = 'edit';
      component.onRowClick({ rowType: 'data', data: row });
      expect(component.builderMode).toBe('edit');
    });

    it('should update selectedIndex and set builderMode to view on a new row click', () => {
      const row1 = makeRuleGroup({ Name: 'R1' });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(component.selectedIndex).toBe(1);
      expect(component.builderMode).toBe('view');
    });

    // Verifies either row of a duplicate-name pair can be opened for renaming, not only the newer one.
    it('should allow moving from a duplicate-named rule onto its duplicate partner', () => {
      const original = makeRuleGroup({ Name: 'Dup' });
      const added = makeRuleGroup({ Name: ' dup ' });
      added.get('Name')!.setErrors({ duplicate: true });
      component.theForm = makeForm([original, added]);
      component.selectedIndex = 1;
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onRowClick({ rowType: 'data', data: original });
      expect(blockSpy).not.toHaveBeenCalled();
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    // Verifies the exemption is limited to the partner — a third, unrelated rule is still refused.
    it('should still refuse moving from a duplicate-named rule onto an unrelated rule', () => {
      const original = makeRuleGroup({ Name: 'Dup' });
      const other = makeRuleGroup({ Name: 'Other' });
      const added = makeRuleGroup({ Name: 'Dup' });
      added.get('Name')!.setErrors({ duplicate: true });
      component.theForm = makeForm([original, other, added]);
      component.selectedIndex = 2;
      component['grid'] = { instance: { selectRows: jasmine.createSpy('selectRows') } } as any;
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onRowClick({ rowType: 'data', data: other });
      expect(blockSpy).toHaveBeenCalledWith(2, true);
      expect(component.selectedIndex).toBe(2);
    });

    describe('duplicate partner when the selected rule has other errors too', () => {
      let original: FormGroup;
      let added: FormGroup;
      let blockSpy: jasmine.Spy;

      beforeEach(() => {
        original = makeRuleGroup({ Name: 'Dup' });
        added = makeRuleGroup({ Name: 'Dup' });
        component.theForm = makeForm([original, added]);
        component.selectedIndex = 1;
        component['grid'] = { instance: { selectRows: jasmine.createSpy('selectRows') } } as any;
        blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      });

      function expectRefused(): void {
        component.onRowClick({ rowType: 'data', data: original });
        expect(blockSpy).toHaveBeenCalledWith(1, true);
        expect(component.selectedIndex).toBe(1);
      }

      // Verifies legacy's row-change gate (e.g. no condition) still pins the user to the rule.
      it('should refuse when the row-change gate also fails', () => {
        added.get('Name')!.setErrors({ duplicate: true });
        svc.getRowChangeBlockMessage.and.callFake((row: FormGroup) => (row === added ? 'needs a condition' : null));
        expectRefused();
      });

      // Verifies a second error on Name itself is not bypassed.
      it('should refuse when Name carries another error alongside duplicate', () => {
        added.get('Name')!.setErrors({ duplicate: true, maxlength: true });
        expectRefused();
      });

      // Verifies an invalid sibling control (e.g. Apply Rule required) is not bypassed.
      it('should refuse when another control on the row is invalid', () => {
        added.get('Name')!.setErrors({ duplicate: true });
        added.get('EventType')!.setErrors({ required: true });
        expectRefused();
      });
    });
  });

  // =========================================================================
  // restoreSelection
  // =========================================================================

  describe('restoreSelection', () => {
    it('should set selectedIndex and builderMode to view for a valid index', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(0);
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    it('should fall back to selectFirstAvailableRow for an out-of-bounds index', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(99);
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    it('should set builderMode to empty when array is empty', () => {
      component.theForm = makeForm([]);
      component.restoreSelection(99);
      expect(component.selectedIndex).toBe(-1);
      expect(component.builderMode).toBe('empty');
    });

    it('should fall back when index is negative', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(-1);
      expect(component.selectedIndex).toBe(0);
    });
  });

  // =========================================================================
  // onAddRuleClick
  // =========================================================================

  describe('onAddRuleClick', () => {
    it('should do nothing when parentDisabled is true', () => {
      component.isInquiry = true;
      component.addRuleMenuVisible = false;
      component.onAddRuleClick();
      expect(component.addRuleMenuVisible).toBeFalse();
    });

    it('should toggle addRuleMenuVisible from false to true', () => {
      component.systemFocus = false;
      component.isInquiry = false;
      component.addRuleMenuVisible = false;
      component.onAddRuleClick();
      expect(component.addRuleMenuVisible).toBeTrue();
    });

    it('should toggle addRuleMenuVisible from true to false', () => {
      component.systemFocus = false;
      component.isInquiry = false;
      component.addRuleMenuVisible = true;
      component.onAddRuleClick();
      expect(component.addRuleMenuVisible).toBeFalse();
    });
  });

  // =========================================================================
  // onAddRuleMenu
  // =========================================================================

  describe('onAddRuleMenu', () => {
    beforeEach(() => {
      component.systemFocus = false;
      component.isInquiry = false;
    });

    it('should do nothing when parentDisabled', () => {
      component.isInquiry = true;
      component.onAddRuleMenu('AddTop');
      expect(svc.buildNewRuleGroup).not.toHaveBeenCalled();
    });

    it('should block and show the error toast when an existing rule is invalid', fakeAsync(() => {
      const toastSpy = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([invalidRow]);
      component.selectedIndex = 0;

      component.onAddRuleMenu('AddTop');
      flush();

      expect(toastSpy).toHaveBeenCalled();
      expect(component['openMessage']).not.toHaveBeenCalled();
      expect(svc.buildNewRuleGroup).not.toHaveBeenCalled();
    }));

    it('should insert at index 0 for AddTop key', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'Existing' })]);
      component.selectedIndex = 0;
      component.onAddRuleMenu('AddTop');
      expect(component.rulesArray.length).toBe(2);
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('edit');
    });

    it('should insert below selected for AddBelow key when selectedIndex >= 0', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' }), makeRuleGroup({ Name: 'R2' })]);
      component.selectedIndex = 1;
      component.onAddRuleMenu('AddBelow');
      expect(component.selectedIndex).toBe(2);
      expect(component.rulesArray.length).toBe(3);
    });

    it('should add at bottom for AddBelow when selectedIndex is -1', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' })]);
      component.selectedIndex = -1;
      component.onAddRuleMenu('AddBelow');
      expect(component.selectedIndex).toBe(1);
    });

    it('should push to bottom for unknown keys', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' })]);
      component.selectedIndex = 0;
      component.onAddRuleMenu('SomeUnknownKey');
      expect(component.selectedIndex).toBe(1);
    });

    it('should mark rulesArray dirty and set builderMode to edit', () => {
      component.theForm = makeForm([]);
      component.onAddRuleMenu('AddTop');
      expect(component.rulesArray.dirty).toBeTrue();
      expect(component.builderMode).toBe('edit');
    });

    // A new rule is always On Load/Change — it never inherits On Save from existing rows.
    describe('new rule Apply Rule default', () => {
      it('should default to On Load/Change even when every existing rule is On Save', () => {
        component.theForm = makeForm([
          makeRuleGroup({ Name: 'R1', EventType: RULE_EVENT_ON_SAVE }),
          makeRuleGroup({ Name: 'R2', EventType: RULE_EVENT_ON_SAVE }),
        ]);
        component.onAddRuleMenu('AddBottom');
        expect(svc.buildNewRuleGroup).toHaveBeenCalledWith(RULE_EVENT_ON_LOAD_CHANGE);
      });

      it('should default to On Load/Change when the study mixes event types', () => {
        component.theForm = makeForm([
          makeRuleGroup({ Name: 'R1', EventType: RULE_EVENT_ON_SAVE }),
          makeRuleGroup({ Name: 'R2', EventType: RULE_EVENT_ON_LOAD_CHANGE }),
        ]);
        component.onAddRuleMenu('AddBottom');
        expect(svc.buildNewRuleGroup).toHaveBeenCalledWith(RULE_EVENT_ON_LOAD_CHANGE);
      });

      it('should default to On Load/Change when there are no rules yet', () => {
        component.theForm = makeForm([]);
        component.onAddRuleMenu('AddTop');
        expect(svc.buildNewRuleGroup).toHaveBeenCalledWith(RULE_EVENT_ON_LOAD_CHANGE);
      });

      it('should not change any existing rule when a rule is added', () => {
        const existing = [
          makeRuleGroup({ Name: 'R1', EventType: RULE_EVENT_ON_SAVE }),
          makeRuleGroup({ Name: 'R2', EventType: RULE_EVENT_ON_SAVE }),
        ];
        // A copy: FormArray adopts the array it's given as its `controls`, so the insert would mutate it.
        component.theForm = makeForm([...existing]);
        component.onAddRuleMenu('AddTop');
        expect(existing.map((r) => r.get('EventType')!.value)).toEqual([RULE_EVENT_ON_SAVE, RULE_EVENT_ON_SAVE]);
      });
    });
  });

  // =========================================================================
  // Cell handlers resolve their row from cell.data, not cell.rowIndex (AB#1769602)
  // =========================================================================

  describe('cell row resolution under virtual rendering (AB#1769602)', () => {
    // With `rowRenderingMode="virtual"` DevExtreme's `cell.rowIndex` counts from the first *rendered* row,
    // so a scrolled grid hands a cell an index offset from its FormArray position. The template resolves
    // the row with `indexOf(cell.data)`; these pin that the resolved index targets the cell's own rule.
    let rows: FormGroup[];

    beforeEach(() => {
      rows = [
        makeRuleGroup({ Name: 'R1', EventType: RULE_EVENT_ON_SAVE }),
        makeRuleGroup({ Name: 'R2', EventType: RULE_EVENT_ON_SAVE }),
        makeRuleGroup({ Name: 'New', EventType: RULE_EVENT_ON_LOAD_CHANGE }),
      ];
      component.theForm = makeForm(rows);
    });

    it('should map an offset cell back to its own FormArray index', () => {
      const cell = { rowIndex: 0, data: rows[2] };
      expect(component.indexOf(cell.data)).toBe(2);
    });

    it('should apply an Apply Rule change only to the cell\'s own rule', () => {
      const cell = { rowIndex: 0, data: rows[2] };
      component.onEventTypeChange(component.indexOf(cell.data), RULE_EVENT_ON_SAVE);
      expect(rows[2].get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
      expect(rows[0].get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
      expect(rows[0].dirty).toBeFalse();
    });

    it('should not write an echoed initial value onto an existing rule', () => {
      const cell = { rowIndex: 0, data: rows[2] };
      component.onEventTypeChange(component.indexOf(cell.data), RULE_EVENT_ON_LOAD_CHANGE);
      expect(rows[0].get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
      expect(rows[1].get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    it('should apply an Apply Always change only to the cell\'s own rule', () => {
      const cell = { rowIndex: 0, data: rows[2] };
      component.onApplyAlwaysChange(component.indexOf(cell.data), true);
      expect(rows[2].get('ApplyAlways')!.value).toBeTrue();
      expect(rows[0].get('ApplyAlways')!.value).toBeFalse();
    });
  });

  // =========================================================================
  // onRowMenuSelected
  // =========================================================================

  describe('onRowMenuSelected', () => {
    it('should call duplicateRow for CloneRow key', () => {
      const spy = spyOn<any>(component, 'duplicateRow').and.stub();
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.onRowMenuSelected('CloneRow', row);
      expect(spy).toHaveBeenCalledWith(0);
    });

    it('should call deleteRow for Delete key', () => {
      const spy = spyOn<any>(component, 'deleteRow').and.stub();
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.onRowMenuSelected('Delete', row);
      expect(spy).toHaveBeenCalledWith(0);
    });

    it('should do nothing for unrecognised key', () => {
      const cloneSpy = spyOn<any>(component, 'duplicateRow').and.stub();
      const deleteSpy = spyOn<any>(component, 'deleteRow').and.stub();
      component.theForm = makeForm([makeRuleGroup()]);
      expect(() => component.onRowMenuSelected('Unknown', makeRuleGroup())).not.toThrow();
      expect(cloneSpy).not.toHaveBeenCalled();
      expect(deleteSpy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // duplicateRow (private — via onRowMenuSelected)
  // =========================================================================

  describe('duplicateRow (private)', () => {
    it('should block when source rule is invalid', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([invalidRow]);

      svc.getRowChangeBlockMessage.and.returnValue('error');
      component.onRowMenuSelected('CloneRow', invalidRow);

      expect(svc.buildRuleGroup).not.toHaveBeenCalled();
    });

    it('should insert a copy below the source row', () => {
      const row = makeRuleGroup({ Name: 'Original' });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue(null);

      component.onRowMenuSelected('CloneRow', row);

      expect(component.rulesArray.length).toBe(2);
      expect(component.selectedIndex).toBe(1);
      expect(component.builderMode).toBe('edit');
    });

    it('should set SystemRule = false on the duplicate', () => {
      const row = makeRuleGroup({ Name: 'SysRule', SystemRule: true });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue(null);

      const capturedCopy: UserFormDefnRule[] = [];
      svc.buildRuleGroup.and.callFake((r: any) => {
        capturedCopy.push(r);
        return makeRuleGroup(r);
      });

      component.onRowMenuSelected('CloneRow', row);

      expect(capturedCopy[0].SystemRule).toBeFalse();
    });

    it('should mark rulesArray dirty after duplication', () => {
      const row = makeRuleGroup({ Name: 'R' });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      component.onRowMenuSelected('CloneRow', row);
      expect(component.rulesArray.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // deleteRow (private — via onRowMenuSelected)
  // =========================================================================

  describe('deleteRow (private)', () => {
    // confirmDeleteRow calls modalService.show() then subscribes to modalService.onHide.
    // Tests trigger the flow by emitting on modalOnHide with the modal ref's content.value set.

    function triggerDelete(row: FormGroup, confirmValue: 'OK' | 'Cancel'): void {
      const mockRef = { content: { value: confirmValue }, hide: jasmine.createSpy('hide') };
      modalShowSpy.and.returnValue(mockRef);
      component.onRowMenuSelected('Delete', row);
      // Simulate the modal closing — confirmDeleteRow reads modalRef.content.value on this emit.
      modalOnHide.next('');
    }

    it('should call modalService.show to open the confirm dialog', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      const mockRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') };
      modalShowSpy.and.returnValue(mockRef);
      component.onRowMenuSelected('Delete', row);
      expect(modalShowSpy).toHaveBeenCalled();
    });

    it('should NOT remove the row when user cancels', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      triggerDelete(row, 'Cancel');
      expect(component.rulesArray.length).toBe(1);
    });

    it('should remove the row when user confirms', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      triggerDelete(row, 'OK');
      expect(component.rulesArray.length).toBe(0);
    });

    it('should set builderMode to empty when last rule is deleted', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      triggerDelete(row, 'OK');
      expect(component.builderMode).toBe('empty');
    });

    it('should clamp selectedIndex when the deleted row was the last one in the list', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);
      component.selectedIndex = 1;
      triggerDelete(r2, 'OK');
      expect(component.selectedIndex).toBe(0);
    });

    it('should mark rulesArray dirty after deletion', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      triggerDelete(row, 'OK');
      expect(component.rulesArray.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // dragTemplate
  // =========================================================================

  describe('dragTemplate', () => {
    it('should return a div element', () => {
      const row = makeRuleGroup({ Name: 'My Rule' });
      const el = component.dragTemplate({ itemData: row });
      expect(el.tagName).toBe('DIV');
    });

    it('should include the rule name as text', () => {
      const row = makeRuleGroup({ Name: 'My Rule' });
      const el = component.dragTemplate({ itemData: row });
      expect(el.textContent).toContain('My Rule');
    });

    it('should fall back to "Rule" when name is empty', () => {
      const row = makeRuleGroup({ Name: '   ' });
      const el = component.dragTemplate({ itemData: row });
      expect(el.textContent).toContain('Rule');
    });

    it('should fall back to "Rule" when itemData is missing', () => {
      const el = component.dragTemplate({});
      expect(el.textContent).toContain('Rule');
    });
  });

  // =========================================================================
  // onDragStart
  // =========================================================================

  describe('onDragStart', () => {
    it('should cancel when parentDisabled', () => {
      component.isInquiry = true;
      const event = { fromIndex: 0, cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeTrue();
    });

    it('should cancel when the dragged row is read-only', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.systemFocus = false;
      component.isInquiry = false;
      svc.isRuleReadOnly.and.returnValue(true);

      const mockInstance = {
        getVisibleRows: () => [{ rowType: 'data', data: row }],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      const event = { fromIndex: 0, cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeTrue();
    });

    it('should cancel a valid rule while another rule is invalid', () => {
      const valid = makeRuleGroup({ Name: 'Valid' });
      const invalid = makeRuleGroup({ Name: 'Invalid' });
      component.theForm = makeForm([valid, invalid]);
      component.isInquiry = false;
      svc.isRuleReadOnly.and.returnValue(false);
      svc.getRowChangeBlockMessage.and.callFake((row: FormGroup) => (row === invalid ? 'Incomplete' : null));
      component['grid'] = { instance: { getVisibleRows: () => [{ rowType: 'data', data: valid }] } } as any;

      const event = { fromIndex: 0, cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeTrue();
    });

    it('should not cancel the invalid rule itself', () => {
      const valid = makeRuleGroup({ Name: 'Valid' });
      const invalid = makeRuleGroup({ Name: 'Invalid' });
      component.theForm = makeForm([valid, invalid]);
      component.isInquiry = false;
      svc.isRuleReadOnly.and.returnValue(false);
      svc.getRowChangeBlockMessage.and.callFake((row: FormGroup) => (row === invalid ? 'Incomplete' : null));
      component['grid'] = { instance: { getVisibleRows: () => [{ rowType: 'data', data: invalid }] } } as any;

      const event = { fromIndex: 0, cancel: false };
      component.onDragStart(event);
      expect(event.cancel).toBeFalse();
    });

    it('should not cancel when row is not read-only', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.systemFocus = false;
      component.isInquiry = false;
      svc.isRuleReadOnly.and.returnValue(false);

      const mockInstance = {
        getVisibleRows: () => [{ rowType: 'data', data: row }],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      const event: any = {};
      component.onDragStart(event);
      expect(event.cancel).toBeUndefined();
    });

    it('should not cancel when grid has no rows for that index', () => {
      component.systemFocus = false;
      component.isInquiry = false;
      const mockInstance = {
        getVisibleRows: () => [],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      const event: any = { fromIndex: 5 };
      component.onDragStart(event);
      expect(event.cancel).toBeUndefined();
    });
  });

  // =========================================================================
  // onReorder
  // =========================================================================

  describe('onReorder', () => {
    it('should return early when moved row index is -1', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      const mockInstance = {
        getVisibleRows: () => [{ rowType: 'header', data: null }],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;
      const initialLength = component.rulesArray.length;
      component.onReorder({ fromIndex: 0, toIndex: 1 });
      expect(component.rulesArray.length).toBe(initialLength);
    });

    it('should move a row downward in the array', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      const r3 = makeRuleGroup({ Name: 'R3' });
      component.theForm = makeForm([r1, r2, r3]);

      const mockInstance = {
        getVisibleRows: () => [
          { rowType: 'data', data: r1 },
          { rowType: 'data', data: r2 },
          { rowType: 'data', data: r3 },
        ],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      component.onReorder({ fromIndex: 0, toIndex: 2 });

      // R1 moved after R3 (downward: to + 1 = 3, clamped to length)
      expect(component.rulesArray.controls[component.rulesArray.length - 1]).toBe(r1);
    });

    it('should move a row upward in the array', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);

      const mockInstance = {
        getVisibleRows: () => [
          { rowType: 'data', data: r1 },
          { rowType: 'data', data: r2 },
        ],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      component.onReorder({ fromIndex: 1, toIndex: 0 });

      expect(component.rulesArray.controls[0]).toBe(r2);
    });

    it('should mark rulesArray dirty and update selectedIndex', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);

      const mockInstance = {
        getVisibleRows: () => [
          { rowType: 'data', data: r1 },
          { rowType: 'data', data: r2 },
        ],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      component.onReorder({ fromIndex: 1, toIndex: 0 });
      expect(component.rulesArray.dirty).toBeTrue();
    });

    it('should fall back to array length when target row is not found', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      component.theForm = makeForm([r1]);

      const mockInstance = {
        getVisibleRows: () => [
          { rowType: 'data', data: r1 },
          { rowType: 'data', data: null }, // target resolves to indexOf=-1
        ],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      expect(() => component.onReorder({ fromIndex: 0, toIndex: 1 })).not.toThrow();
    });

    // AB#1785567: a long drag auto-scrolls the virtual-rendered grid, so `fromIndex` (drag-start window)
    // no longer indexes the drop-time window — the dragged row must come from `itemData`.
    describe('after the drag has scrolled the rendered window (AB#1785567)', () => {
      const setup = () => {
        const rules = ['R1', 'R2', 'R3', 'R4', 'R5'].map((Name) => makeRuleGroup({ Name }));
        component.theForm = makeForm(rules);
        const setWindow = (window: FormGroup[]) => {
          component['grid'] = {
            instance: {
              getVisibleRows: () => window.map((data) => ({ rowType: 'data', data })),
              navigateToRow: jasmine.createSpy('navigateToRow'),
              clearSelection: jasmine.createSpy('clearSelection'),
            },
          } as any;
        };
        const order = () => component.rulesArray.controls.map((c) => c.get('Name')?.value);
        return { rules, setWindow, order };
      };

      it('moves the dragged row, not whatever now sits at its drag-start index', () => {
        const { rules, setWindow, order } = setup();
        // Drag began on R5 at index 1 of [R4, R5]; the drag scrolled up to [R1, R2].
        setWindow(rules.slice(0, 2));
        component.onReorder({ fromIndex: 1, toIndex: 0, itemData: rules[4] });
        expect(order()).toEqual(['R5', 'R1', 'R2', 'R3', 'R4']);
      });

      it('still drops when the drag-start index is outside the drop-time window', () => {
        const { rules, setWindow, order } = setup();
        setWindow(rules.slice(0, 2));
        component.onReorder({ fromIndex: 4, toIndex: 0, itemData: rules[4] });
        expect(order()).toEqual(['R5', 'R1', 'R2', 'R3', 'R4']);
      });

      it('takes the drag direction from array positions, not from indexes in two different windows', () => {
        const { rules, setWindow, order } = setup();
        // Upward drag of R5 onto R3, though the raw indexes (fromIndex 0 < toIndex 2) read as downward.
        setWindow(rules.slice(0, 3));
        component.onReorder({ fromIndex: 0, toIndex: 2, itemData: rules[4] });
        expect(order()).toEqual(['R1', 'R2', 'R5', 'R3', 'R4']);
      });

      it('treats a drop onto the dragged row itself as a no-op', () => {
        const { rules, setWindow, order } = setup();
        setWindow(rules.slice(2));
        component.onReorder({ fromIndex: 0, toIndex: 0, itemData: rules[2] });
        expect(order()).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
      });
    });
  });

  // =========================================================================
  // onGridInitialized
  // =========================================================================

  describe('onGridInitialized', () => {
    it('should set prerenderedRowCount and prerenderedRowChunkSize', () => {
      const optionSpy = jasmine.createSpy('option');
      component.onGridInitialized({ component: { option: optionSpy } });
      expect(optionSpy).toHaveBeenCalledWith('scrolling.prerenderedRowCount', 10);
      expect(optionSpy).toHaveBeenCalledWith('scrolling.prerenderedRowChunkSize', 5);
    });

    it('should not throw when event has no component', () => {
      expect(() => component.onGridInitialized({})).not.toThrow();
    });

    it('should not throw when event is null/undefined', () => {
      expect(() => component.onGridInitialized(null as any)).not.toThrow();
    });
  });

  // =========================================================================
  // onRowPrepared
  // =========================================================================

  describe('onRowPrepared', () => {
    it('should add invalid-row class when row is data, invalid, and touched', () => {
      const mockEl = { classList: { add: jasmine.createSpy('add') } };
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.markAllAsTouched();
      invalidRow.get('Name')!.setErrors({ required: true });

      component.onRowPrepared({
        rowType: 'data',
        data: invalidRow as any,
        rowElement: mockEl as any,
      });

      expect(mockEl.classList.add).toHaveBeenCalledWith('invalid-row');
    });

    it('should not add class when rowType is not data', () => {
      const mockEl = { classList: { add: jasmine.createSpy('add') } };
      component.onRowPrepared({ rowType: 'header', rowElement: mockEl as any });
      expect(mockEl.classList.add).not.toHaveBeenCalled();
    });

    it('should not add class when row is valid', () => {
      const mockEl = { classList: { add: jasmine.createSpy('add') } };
      const validRow = makeRuleGroup();
      component.onRowPrepared({ rowType: 'data', data: validRow as any, rowElement: mockEl as any });
      expect(mockEl.classList.add).not.toHaveBeenCalled();
    });

    it('should not add class when row is invalid but not touched', () => {
      const mockEl = { classList: { add: jasmine.createSpy('add') } };
      const row = makeRuleGroup({ Name: '' });
      row.get('Name')!.setErrors({ required: true });
      // NOT marking as touched
      component.onRowPrepared({ rowType: 'data', data: row as any, rowElement: mockEl as any });
      expect(mockEl.classList.add).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Builder callbacks
  // =========================================================================

  describe('onBuilderModeChange', () => {
    it('should update builderMode', () => {
      component.onBuilderModeChange('edit');
      expect(component.builderMode).toBe('edit');
    });

    it('should call detectChanges', () => {
      component.onBuilderModeChange('view');
      expect(component.detectChanges).toHaveBeenCalled();
    });
  });

  describe('onBuilderDone', () => {
    it('should call updateTabValidity', () => {
      const spy = spyOn<any>(component, 'updateTabValidity').and.stub();
      component.onBuilderDone();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onBuilderBlocked', () => {
    it('should set blockedRowErrors, mark the selected rule touched, and detect changes', () => {
      const row = makeRuleGroup({ Name: '' });
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      component['blockedRowErrors'] = false;
      const touchSpy = spyOn(row, 'markAllAsTouched');

      component.onBuilderBlocked();

      expect(component['blockedRowErrors']).toBeTrue();
      expect(touchSpy).toHaveBeenCalled();
      expect(component.detectChanges).toHaveBeenCalled();
    });

    it('should not throw when no rule is selected', () => {
      component.theForm = makeForm([]);
      component.selectedIndex = -1;
      expect(() => component.onBuilderBlocked()).not.toThrow();
      expect(component['blockedRowErrors']).toBeTrue();
    });
  });

  describe('onBuilderCancelled', () => {
    it('should remove a rule with an empty Name', () => {
      const row = makeRuleGroup({ Name: '' });
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      component.onBuilderCancelled();
      expect(component.rulesArray.length).toBe(0);
    });

    it('should set builderMode to empty after removing last rule', () => {
      const row = makeRuleGroup({ Name: '' });
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      component.onBuilderCancelled();
      expect(component.builderMode).toBe('empty');
    });

    it('should keep a rule with a non-empty Name', () => {
      const row = makeRuleGroup({ Name: 'Has Name' });
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      component.onBuilderCancelled();
      expect(component.rulesArray.length).toBe(1);
    });

    it('should clamp selectedIndex after removal when others remain', () => {
      const r1 = makeRuleGroup({ Name: '' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);
      component.selectedIndex = 0;
      component.onBuilderCancelled();
      // After removing index 0 with 1 remaining, selectedIndex = min(0, 0) = 0
      expect(component.selectedIndex).toBe(0);
    });

    it('should call updateTabValidity', () => {
      const spy = spyOn<any>(component, 'updateTabValidity').and.stub();
      component.theForm = makeForm([makeRuleGroup({ Name: 'Keep' })]);
      component.selectedIndex = 0;
      component.onBuilderCancelled();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onTreeChanged', () => {
    it('should call updateTabValidity and detectChanges', () => {
      const spy = spyOn<any>(component, 'updateTabValidity').and.stub();
      component.onTreeChanged();
      expect(spy).toHaveBeenCalled();
      expect(component.detectChanges).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onEventTypeChange
  // =========================================================================

  describe('onEventTypeChange', () => {
    it('should return early when value is empty', () => {
      const row = makeRuleGroup({ EventType: 'OnSave' });
      component.theForm = makeForm([row]);
      component.onEventTypeChange(0, '');
      expect(row.get('EventType')!.value).toBe('OnSave');
    });

    it('should return early when value equals the current EventType (echo guard)', () => {
      const row = makeRuleGroup({ EventType: 'OnSave' });
      component.theForm = makeForm([row]);
      const patchSpy = spyOn(row.get('EventType')!, 'setValue').and.callThrough();
      component.onEventTypeChange(0, 'OnSave');
      expect(patchSpy).not.toHaveBeenCalled();
    });

    it('should update EventType to the new value', () => {
      const row = makeRuleGroup({ EventType: 'OnSave' });
      component.theForm = makeForm([row]);
      component.onEventTypeChange(0, 'OnOpen');
      expect(row.get('EventType')!.value).toBe('OnOpen');
    });

    // AB#1769341: an action the new event type no longer offers is no longer silently swapped for legal[0] —
    // the legacy "Apply Rule Entry" confirm opens instead (its OK/Cancel paths are covered below).
    it('should confirm (not silently reset) when current action is not in the legal list for new event type', () => {
      const row = makeRuleGroup({ EventType: 'OnSave', Action: 'PreventSave' });
      component.theForm = makeForm([row]);
      svc.getActionsForEventType.and.returnValue([{ key: RuleAction.Warning, text: 'Warning' }]);
      component.onEventTypeChange(0, 'OnOpen');
      const actionGroup = (row.get('Actions') as FormArray).at(0) as FormGroup;
      expect(component['openMessage']).toHaveBeenCalled();
      expect(actionGroup.get('Action')!.value).toBe('PreventSave');
    });

    it('should leave a blank action blank (no forced default)', () => {
      const row = makeRuleGroup({ EventType: 'OnSave', Action: null });
      component.theForm = makeForm([row]);
      svc.getActionsForEventType.and.returnValue([{ key: RuleAction.Warning, text: 'Warning' }]);
      const actions = row.get('Actions') as FormArray;
      (actions.at(0) as FormGroup).get('Action')!.setValue(null);

      component.onEventTypeChange(0, 'OnOpen');

      const actionGroup = (row.get('Actions') as FormArray).at(0) as FormGroup;
      expect(actionGroup.get('Action')!.value).toBeNull();
    });

    it('should mark row dirty and call updateTabValidity', () => {
      const spy = spyOn<any>(component, 'updateTabValidity').and.stub();
      const row = makeRuleGroup({ EventType: 'OnSave' });
      component.theForm = makeForm([row]);
      component.onEventTypeChange(0, 'OnOpen');
      expect(row.dirty).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onApplyAlwaysChange
  // =========================================================================

  describe('onApplyAlwaysChange', () => {
    it('should return early when row is null/undefined (out of bounds index)', () => {
      component.theForm = makeForm([]);
      expect(() => component.onApplyAlwaysChange(99, true)).not.toThrow();
    });

    it('should return early when checked equals the current value (echo guard)', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      component.theForm = makeForm([row]);
      component.onApplyAlwaysChange(0, false);
      expect(svc.applyAlwaysConflictsWithAction).not.toHaveBeenCalled();
    });

    it('should re-seed one empty condition when unchecking so the logic block stays open', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      row.addControl('RootCondition', new FormGroup({ Conditions: new FormArray([]) }));
      const placeholder = new FormGroup({ FieldID: new FormControl(null) });
      svc.buildConditionGroup.and.returnValue(placeholder);
      component.theForm = makeForm([row]);

      component.onApplyAlwaysChange(0, false);

      expect(row.get('ApplyAlways')!.value).toBeFalse();
      expect(row.dirty).toBeTrue();
      const conditions = row.get('RootCondition.Conditions') as FormArray;
      expect(conditions.length).toBe(1);
      expect(conditions.at(0)).toBe(placeholder);
    });

    it('should re-seed an empty grouping when the tree Apply Always cleared was grouped', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      const existingGroup = new FormGroup({ Operator: new FormControl(RuleOperator.Group) });
      row.addControl(
        'RootCondition',
        new FormGroup({ LogicalOperator: new FormControl('OR'), Conditions: new FormArray([existingGroup]) })
      );
      svc.applyAlwaysConflictsWithAction.and.returnValue(false);
      svc.ruleHasRealConditions.and.returnValue(false);
      svc.clearRuleConditions.and.callFake((r: FormGroup) => (r.get('RootCondition.Conditions') as FormArray).clear());
      const seededGroup = new FormGroup({ Conditions: new FormArray([]) });
      const leaf = new FormGroup({ FieldID: new FormControl(null) });
      svc.buildGroupCondition.and.returnValue(seededGroup);
      svc.buildConditionGroup.and.returnValue(leaf);
      component.theForm = makeForm([row]);

      component.onApplyAlwaysChange(0, true);
      component.onApplyAlwaysChange(0, false);

      const conditions = row.get('RootCondition.Conditions') as FormArray;
      expect(svc.buildGroupCondition).toHaveBeenCalledWith(0, 'OR');
      expect(conditions.length).toBe(1);
      expect(conditions.at(0)).toBe(seededGroup);
      expect((seededGroup.get('Conditions') as FormArray).at(0)).toBe(leaf);
    });

    it('should re-seed a single empty condition when the tree Apply Always cleared was ungrouped', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      const existingLeaf = new FormGroup({ Operator: new FormControl(RuleOperator.Equal) });
      row.addControl('RootCondition', new FormGroup({ Conditions: new FormArray([existingLeaf]) }));
      svc.applyAlwaysConflictsWithAction.and.returnValue(false);
      svc.ruleHasRealConditions.and.returnValue(false);
      svc.clearRuleConditions.and.callFake((r: FormGroup) => (r.get('RootCondition.Conditions') as FormArray).clear());
      const leaf = new FormGroup({ FieldID: new FormControl(null) });
      svc.buildConditionGroup.and.returnValue(leaf);
      component.theForm = makeForm([row]);

      component.onApplyAlwaysChange(0, true);
      component.onApplyAlwaysChange(0, false);

      const conditions = row.get('RootCondition.Conditions') as FormArray;
      expect(svc.buildGroupCondition).not.toHaveBeenCalled();
      expect(conditions.length).toBe(1);
      expect(conditions.at(0)).toBe(leaf);
    });

    it('should not seed a placeholder when unchecking a rule that still has conditions', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      const existing = new FormGroup({ FieldID: new FormControl(7) });
      row.addControl('RootCondition', new FormGroup({ Conditions: new FormArray([existing]) }));
      component.theForm = makeForm([row]);

      component.onApplyAlwaysChange(0, false);

      expect(svc.buildConditionGroup).not.toHaveBeenCalled();
      expect((row.get('RootCondition.Conditions') as FormArray).length).toBe(1);
    });

    it('should select the row and open Edit mode when unchecking (needs a condition authored)', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      component.theForm = makeForm([row]);
      spyOn(component, 'isRowReadOnly').and.returnValue(false);
      const syncSpy = spyOn<any>(component, 'syncGridSelection').and.stub();

      component.onApplyAlwaysChange(0, false);

      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('edit');
      expect(syncSpy).toHaveBeenCalled();
    });

    it('should NOT open Edit mode when unchecking a read-only row', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      component.theForm = makeForm([row]);
      spyOn(component, 'isRowReadOnly').and.returnValue(true);
      spyOn<any>(component, 'syncGridSelection').and.stub();

      component.onApplyAlwaysChange(0, false);

      expect(component.builderMode).not.toBe('edit');
    });

    it('should revert and warn when checking conflicts with PreventSave action', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      component.theForm = makeForm([row]);
      svc.applyAlwaysConflictsWithAction.and.returnValue(true);

      const repaintSpy = jasmine.createSpy('repaintRows');
      component['grid'] = { instance: { repaintRows: repaintSpy } } as any;

      component.onApplyAlwaysChange(0, true);

      expect(row.get('ApplyAlways')!.value).toBeFalse();
      expect(component['openMessage']).toHaveBeenCalled();
    });

    it('should commit directly when no conflict and no real conditions', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      component.theForm = makeForm([row]);
      svc.applyAlwaysConflictsWithAction.and.returnValue(false);
      svc.ruleHasRealConditions.and.returnValue(false);

      component.onApplyAlwaysChange(0, true);

      expect(row.get('ApplyAlways')!.value).toBeTrue();
      expect(svc.clearRuleConditions).toHaveBeenCalledWith(row);
    });

    it('should open confirmation modal when rule has real conditions', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      component.theForm = makeForm([row]);
      svc.ruleHasRealConditions.and.returnValue(true);

      component.onApplyAlwaysChange(0, true);

      expect(component['openMessage']).toHaveBeenCalled();
    });

    it('should commit (clear conditions) when confirmation modal returns OK', () => {
      const row = makeRuleGroup({ ApplyAlways: false, Name: 'My Rule' });
      component.theForm = makeForm([row]);
      svc.ruleHasRealConditions.and.returnValue(true);
      component['messageRef'] = { content: { value: 'OK' } } as any;
      (component['openMessage'] as jasmine.Spy).and.returnValue(of(null));

      component.onApplyAlwaysChange(0, true);

      expect(svc.clearRuleConditions).toHaveBeenCalledWith(row);
      expect(row.get('ApplyAlways')!.value).toBeTrue();
    });

    it('should revert when confirmation modal returns Cancel', () => {
      const row = makeRuleGroup({ ApplyAlways: false, Name: 'My Rule' });
      component.theForm = makeForm([row]);
      svc.ruleHasRealConditions.and.returnValue(true);
      component['messageRef'] = { content: { value: 'Cancel' } } as any;
      (component['openMessage'] as jasmine.Spy).and.returnValue(of(null));

      const repaintSpy = jasmine.createSpy('repaintRows');
      component['grid'] = { instance: { repaintRows: repaintSpy } } as any;

      component.onApplyAlwaysChange(0, true);

      expect(svc.clearRuleConditions).not.toHaveBeenCalled();
      expect(row.get('ApplyAlways')!.value).toBeFalse();
    });
  });

  // =========================================================================
  // AB#1769341 — Apply Rule change confirm
  // =========================================================================

  describe('onEventTypeChange — Apply Rule change confirm (AB#1769341)', () => {
    let row: FormGroup;
    let repaintSpy: jasmine.Spy;

    beforeEach(() => {
      row = makeRuleGroup({ EventType: RULE_EVENT_ON_LOAD_CHANGE, Action: RuleAction.Enable });
      component.theForm = makeForm([row]);
      // On Save offers only Prevent Save / Warning, so Enable becomes illegal.
      svc.getActionsForEventType.and.returnValue([
        { key: RuleAction.PreventSave, text: 'Prevent Save' },
        { key: RuleAction.Warning, text: 'Warning' },
      ]);
      repaintSpy = jasmine.createSpy('repaintRows');
      component['grid'] = { instance: { getRowIndexByKey: () => 0, repaintRows: repaintSpy } } as any;
    });

    // Verifies the confirm carries the legacy title/text and Cancel (first) + OK buttons.
    it('should open the legacy warning with Cancel and OK when the action would be lost', () => {
      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);
      const args = (component['openMessage'] as jasmine.Spy).calls.mostRecent().args;
      expect(args[0]).toBe('Apply Rule');
      expect(args[1]).toBe(RuleMessages.applyRuleChangeDeletesActions);
      expect(args[3].map((b: any) => b.value)).toEqual(['Cancel', 'OK']);
    });

    // Verifies the legal list is asked for the *new* event type with the row's Apply Always flag.
    it('should look up the legal actions for the new event type and Apply Always state', () => {
      row.get('ApplyAlways')!.setValue(true);
      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);
      expect(svc.getActionsForEventType).toHaveBeenCalledWith(RULE_EVENT_ON_SAVE, true);
    });

    // Verifies OK commits the new Apply Rule and clears the action like legacy ClearActionControls(True).
    it('should commit the change and clear the action on OK', () => {
      const validitySpy = spyOn<any>(component, 'updateTabValidity').and.stub();
      component['messageRef'] = { content: { value: 'OK' } } as any;

      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);

      expect(row.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
      expect(svc.clearRuleActions).toHaveBeenCalledWith(row);
      expect(row.dirty).toBeTrue();
      expect(validitySpy).toHaveBeenCalled();
      expect(repaintSpy).not.toHaveBeenCalled();
    });

    // Verifies Cancel leaves the Apply Rule and action untouched and repaints the dropdown back.
    it('should keep the old Apply Rule and action and repaint the row on Cancel', () => {
      component['messageRef'] = { content: { value: 'Cancel' } } as any;

      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);

      expect(row.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
      expect(((row.get('Actions') as FormArray).at(0) as FormGroup).get('Action')!.value).toBe(RuleAction.Enable);
      expect(svc.clearRuleActions).not.toHaveBeenCalled();
      expect(row.dirty).toBeFalse();
      expect(repaintSpy).toHaveBeenCalledWith([0]);
    });

    // Verifies a dismissed modal (no button value) is treated as Cancel.
    it('should treat a dismissed modal as Cancel', () => {
      component['messageRef'] = undefined as any;
      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);
      expect(row.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
      expect(svc.clearRuleActions).not.toHaveBeenCalled();
    });

    // Verifies an action both event types offer (Warning) changes silently, without clearing it.
    it('should change silently when the current action is still legal', () => {
      ((row.get('Actions') as FormArray).at(0) as FormGroup).get('Action')!.setValue(RuleAction.Warning);

      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);

      expect(component['openMessage']).not.toHaveBeenCalled();
      expect(row.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
      expect(svc.clearRuleActions).not.toHaveBeenCalled();
      expect(row.dirty).toBeTrue();
    });

    // Verifies no confirm when no action has been picked yet (legacy: cboActionType.Text = "").
    it('should change silently when no action is set', () => {
      ((row.get('Actions') as FormArray).at(0) as FormGroup).get('Action')!.setValue(null);
      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);
      expect(component['openMessage']).not.toHaveBeenCalled();
      expect(row.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    // Verifies a row with no action group at all commits without a confirm.
    it('should change silently when the row has no action group', () => {
      (row.get('Actions') as FormArray).clear();
      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);
      expect(component['openMessage']).not.toHaveBeenCalled();
      expect(row.get('EventType')!.value).toBe(RULE_EVENT_ON_SAVE);
    });

    // Verifies an out-of-range index is ignored.
    it('should do nothing when the row does not exist', () => {
      expect(() => component.onEventTypeChange(99, RULE_EVENT_ON_SAVE)).not.toThrow();
      expect(component['openMessage']).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // onActiveChange (AB#1769341)
  // =========================================================================

  describe('onActiveChange', () => {
    // Verifies the [value] re-sync echo (same state) is swallowed.
    it('should ignore the echo when checked equals the current value', () => {
      const row = makeRuleGroup({ Active: true });
      component.theForm = makeForm([row]);
      const setSpy = spyOn(row.get('Active')!, 'setValue').and.callThrough();
      component.onActiveChange(0, true);
      expect(setSpy).not.toHaveBeenCalled();
      expect(row.dirty).toBeFalse();
    });

    // Verifies a null Active is treated as unchecked for the echo guard.
    it('should treat a null Active as unchecked', () => {
      const row = makeRuleGroup();
      row.get('Active')!.setValue(null);
      component.theForm = makeForm([row]);
      component.onActiveChange(0, false);
      expect(row.dirty).toBeFalse();
      component.onActiveChange(0, true);
      expect(row.get('Active')!.value).toBeTrue();
    });

    // Verifies a genuine toggle commits to the model, dirties the row and re-validates the tab.
    it('should commit the new value, mark the row dirty and update tab validity', () => {
      const validitySpy = spyOn<any>(component, 'updateTabValidity').and.stub();
      const row = makeRuleGroup({ Active: true });
      component.theForm = makeForm([row]);

      component.onActiveChange(0, false);

      expect(row.get('Active')!.value).toBeFalse();
      expect(row.dirty).toBeTrue();
      expect(validitySpy).toHaveBeenCalled();
    });

    // Verifies an out-of-range index / row without Active is ignored.
    it('should do nothing when the row or its Active control does not exist', () => {
      component.theForm = makeForm([new FormGroup({ Name: new FormControl('x') })]);
      expect(() => component.onActiveChange(0, true)).not.toThrow();
      expect(() => component.onActiveChange(99, true)).not.toThrow();
    });
  });

  // =========================================================================
  // refuseWhileOtherRuleBlocked (private) — every per-row control (AB#1769341)
  // =========================================================================

  describe('per-row controls while the selected rule is blocked (AB#1769341)', () => {
    let validRow: FormGroup;
    let invalidRow: FormGroup;
    let gridInstance: any;

    beforeEach(() => {
      validRow = makeRuleGroup({ Name: 'Valid', EventType: RULE_EVENT_ON_LOAD_CHANGE, Active: true, ApplyAlways: false });
      invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([validRow, invalidRow]);
      component.selectedIndex = 1;
      gridInstance = {
        selectRows: jasmine.createSpy('selectRows'),
        getRowIndexByKey: jasmine.createSpy('getRowIndexByKey').and.returnValue(0),
        repaintRows: jasmine.createSpy('repaintRows'),
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: gridInstance } as any;
    });

    /** Asserts the refused-row treatment: highlight back on the invalid rule, row-click block, row repainted. */
    function expectRefused(blockSpy: jasmine.Spy, repainted = true): void {
      expect(gridInstance.selectRows).toHaveBeenCalledWith([component.rowKey(invalidRow)], false);
      expect(blockSpy).toHaveBeenCalledWith(1, true);
      if (repainted) {
        expect(gridInstance.getRowIndexByKey).toHaveBeenCalledWith(component.rowKey(validRow));
        expect(gridInstance.repaintRows).toHaveBeenCalledWith([0]);
      }
      expect(validRow.dirty).toBeFalse();
    }

    // Verifies Apply Rule on another row is refused before any confirm or write.
    it('should refuse an Apply Rule change on another rule', () => {
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onEventTypeChange(0, RULE_EVENT_ON_SAVE);
      expect(validRow.get('EventType')!.value).toBe(RULE_EVENT_ON_LOAD_CHANGE);
      expect(component['openMessage']).not.toHaveBeenCalled();
      expectRefused(blockSpy);
    });

    // Verifies the dropdown echo is still swallowed before the guard (no spurious refusal toast).
    it('should not refuse an Apply Rule echo of the current value', () => {
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onEventTypeChange(0, RULE_EVENT_ON_LOAD_CHANGE);
      expect(blockSpy).not.toHaveBeenCalled();
    });

    // Verifies Active on another row is refused and the box is repainted back.
    it('should refuse an Active toggle on another rule', () => {
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onActiveChange(0, false);
      expect(validRow.get('Active')!.value).toBeTrue();
      expectRefused(blockSpy);
    });

    // Verifies Apply Always on another row is refused before conflict checks/seeding.
    it('should refuse an Apply Always toggle on another rule', () => {
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onApplyAlwaysChange(0, true);
      expect(validRow.get('ApplyAlways')!.value).toBeFalse();
      expect(svc.applyAlwaysConflictsWithAction).not.toHaveBeenCalled();
      expect(svc.clearRuleConditions).not.toHaveBeenCalled();
      expectRefused(blockSpy);
    });

    // Verifies the row menu's Copy and Delete on another row are refused (no repaint — nothing was painted).
    it('should refuse Copy & paste and Delete from another rule\'s row menu', () => {
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      const dupSpy = spyOn<any>(component, 'duplicateRow').and.stub();
      const delSpy = spyOn<any>(component, 'deleteRow').and.stub();

      component.onRowMenuSelected('CloneRow', validRow);
      component.onRowMenuSelected('Delete', validRow);

      expect(dupSpy).not.toHaveBeenCalled();
      expect(delSpy).not.toHaveBeenCalled();
      expect(blockSpy).toHaveBeenCalledTimes(2);
      expectRefused(blockSpy, false);
    });

    // Verifies the selected (invalid) rule itself stays editable — Delete is the CF-021 escape hatch.
    it('should still allow Delete and edits on the selected invalid rule itself', () => {
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      const delSpy = spyOn<any>(component, 'deleteRow').and.stub();

      component.onRowMenuSelected('Delete', invalidRow);
      component.onActiveChange(1, false);

      expect(delSpy).toHaveBeenCalledWith(1);
      expect(invalidRow.get('Active')!.value).toBeFalse();
      expect(blockSpy).not.toHaveBeenCalled();
      expect(gridInstance.selectRows).not.toHaveBeenCalled();
    });

    // Verifies the invalid rule locks Add rule and Duplicate row everywhere, and Delete on every other row.
    it('should disable Add rule and Duplicate row, and Delete on other rules, while a rule is invalid', () => {
      expect(component.rowActionLock()).toEqual({ anyInvalid: true, selectedBlocked: true, blockedIndices: new Set([1]) });

      component.rowMenuItemsFor(validRow);
      expect(svc.getRowMenuItems).toHaveBeenCalledWith(true, true);
      component.rowMenuItemsFor(invalidRow);
      expect(svc.getRowMenuItems).toHaveBeenCalledWith(true, false);
    });

    // Verifies one render pass builds the response-type map once and every row's drag check reuses the lock.
    it('should build the response-type map once per pass for every row drag check', () => {
      svc.buildResponseTypeMap.calls.reset();

      const lock = component.rowActionLock();
      expect(component.isDragLockedByInvalidRule(0, lock)).toBeTrue();
      expect(component.isDragLockedByInvalidRule(1, lock)).toBeFalse();

      expect(svc.buildResponseTypeMap).toHaveBeenCalledTimes(1);
    });

    // Verifies the menus re-enable once the invalid rule is fixed (the cache signature carries the lock).
    it('should re-enable Duplicate row and Delete once the invalid rule is fixed', () => {
      component.rowMenuItemsFor(validRow);
      invalidRow.get('Name')!.setValue('Fixed');
      invalidRow.get('Name')!.setErrors(null);

      expect(component.rowActionLock()).toEqual({ anyInvalid: false, selectedBlocked: false, blockedIndices: new Set<number>() });
      component.rowMenuItemsFor(validRow);
      expect(svc.getRowMenuItems).toHaveBeenCalledTimes(2);
      expect(svc.getRowMenuItems.calls.mostRecent().args).toEqual([false, false]);
    });

    // Verifies a duplicate-name partner keeps Delete: either side of the pair may be removed.
    it("should keep Delete on the selected rule's duplicate-name partner", () => {
      validRow.get('Name')!.setValue('Same');
      invalidRow.get('Name')!.setValue('Same');
      invalidRow.get('Name')!.setErrors({ duplicate: true });

      component.rowMenuItemsFor(validRow);
      expect(svc.getRowMenuItems).toHaveBeenCalledWith(true, false);
    });

    // Verifies the Add rule button itself is rendered disabled.
    it('should render the Add rule button disabled', () => {
      // Through the row-change gate: rendering revalidates the form, which drops a hand-set error.
      svc.getRowChangeBlockMessage.and.callFake((row: FormGroup) => (row === invalidRow ? 'Incomplete' : null));
      fixture.detectChanges();
      const button: HTMLElement = fixture.nativeElement.querySelector('#addRuleBtn');
      expect(button.hasAttribute('disabled')).toBeTrue();
    });

    // Verifies a selected rule blocked only by a row-change message (form still valid) also refuses.
    it('should refuse when the selected rule is blocked by a row-change message', () => {
      invalidRow.get('Name')!.setErrors(null);
      svc.getRowChangeBlockMessage.and.returnValue('An Action is mandatory for Rule X.');
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onActiveChange(0, false);
      expect(blockSpy).toHaveBeenCalledWith(1, true);
    });

    // Verifies other rows are editable again once the selected rule is valid.
    it('should allow changes on other rules once the selected rule is valid', () => {
      invalidRow.get('Name')!.setErrors(null);
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onActiveChange(0, false);
      expect(validRow.get('Active')!.value).toBeFalse();
      expect(blockSpy).not.toHaveBeenCalled();
    });

    // Verifies nothing is refused when no rule is selected.
    it('should allow changes when no rule is selected', () => {
      component.selectedIndex = -1;
      const blockSpy = spyOn<any>(component, 'blockOnInvalidRow').and.stub();
      component.onActiveChange(0, false);
      expect(validRow.get('Active')!.value).toBeFalse();
      expect(blockSpy).not.toHaveBeenCalled();
    });

    // Verifies the refusal tolerates a grid that is not yet initialised.
    it('should refuse without throwing when the grid is not available', fakeAsync(() => {
      component['grid'] = undefined as any;
      expect(() => component.onActiveChange(0, false)).not.toThrow();
      flush();
      expect(validRow.get('Active')!.value).toBeTrue();
    }));

    // Verifies the full (unstubbed) refusal path: inline errors surfaced, but no "Cannot Save Form" toast —
    // a click on another row is not a save.
    it('should surface the invalid rule without a toast when a click hits two guards', fakeAsync(() => {
      const toastSpy = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
      // One click on another row's cell control reaches its own guard and onRowClick in the same tick.
      component.onActiveChange(0, false);
      component['blockOnInvalidRow'](1, true);
      flush();
      expect(toastSpy).not.toHaveBeenCalled();
      expect(component['blockedRowErrors']).toBeTrue();
      expect(component.selectedIndex).toBe(1);
      expect(invalidRow.touched).toBeTrue();
      expect(component['problemsToastQueued']).toBeFalse();
    }));

    // Verifies repeated refusals on other rows never toast.
    it('should not toast for later separate refusals either', fakeAsync(() => {
      const toastSpy = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
      component.onActiveChange(0, false);
      flush();
      component.onActiveChange(0, false);
      flush();
      expect(toastSpy).not.toHaveBeenCalled();
    }));
  });

  // =========================================================================
  // repaintRuleRow (private)
  // =========================================================================

  describe('repaintRuleRow (private)', () => {
    // Verifies the rendered-row index is resolved from the row key (virtual rendering offset, AB#1769602).
    it('should repaint the rendered row resolved from the row key', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([makeRuleGroup(), row]);
      const instance = { getRowIndexByKey: jasmine.createSpy().and.returnValue(3), repaintRows: jasmine.createSpy() };
      component['grid'] = { instance } as any;
      component['repaintRuleRow'](row);
      expect(instance.getRowIndexByKey).toHaveBeenCalledWith(component.rowKey(row));
      expect(instance.repaintRows).toHaveBeenCalledWith([3]);
    });

    // Verifies a row that is not rendered (index -1) is not repainted.
    it('should not repaint when the row is not rendered', () => {
      const instance = { getRowIndexByKey: () => -1, repaintRows: jasmine.createSpy() };
      component['grid'] = { instance } as any;
      component['repaintRuleRow'](makeRuleGroup());
      expect(instance.repaintRows).not.toHaveBeenCalled();
    });

    // Verifies a missing grid / getRowIndexByKey is tolerated.
    it('should not throw when the grid or getRowIndexByKey is unavailable', () => {
      component['grid'] = { instance: { repaintRows: jasmine.createSpy() } } as any;
      expect(() => component['repaintRuleRow'](makeRuleGroup())).not.toThrow();
      component['grid'] = undefined as any;
      expect(() => component['repaintRuleRow'](makeRuleGroup())).not.toThrow();
    });
  });

  // =========================================================================
  // onNameBlur
  // =========================================================================

  describe('onNameBlur', () => {
    it('should call updateValueAndValidity on all sibling controls', () => {
      const r1 = makeRuleGroup({ Name: 'Rule A' });
      const r2 = makeRuleGroup({ Name: 'Rule B' });
      component.theForm = makeForm([r1, r2]);
      const spy1 = spyOn(r1.get('Name')!, 'updateValueAndValidity').and.callThrough();
      const spy2 = spyOn(r2.get('Name')!, 'updateValueAndValidity').and.callThrough();
      component.onNameBlur(0);
      expect(spy1).toHaveBeenCalled();
      expect(spy2).toHaveBeenCalled();
    });

    it('should not open message when no duplicate error is present', () => {
      const r1 = makeRuleGroup({ Name: 'Rule A' });
      const r2 = makeRuleGroup({ Name: 'Rule B' });
      component.theForm = makeForm([r1, r2]);
      component.onNameBlur(0);
      expect(component['openMessage']).not.toHaveBeenCalled();
    });

    // A duplicate name is surfaced inline only — no popup — but still turns on the blocked-row error surface.
    it('should show the inline error without a popup when duplicate error is present on the blurred row', () => {
      const r1 = makeRuleGroup({ Name: 'Same' });
      component.theForm = makeForm([r1]);
      // Add a persistent validator that always returns duplicate error
      r1.get('Name')!.addValidators(() => ({ duplicate: true }));
      r1.get('Name')!.updateValueAndValidity({ emitEvent: false });
      component.onNameBlur(0);
      expect(component['openMessage']).not.toHaveBeenCalled();
      expect(component['blockedRowErrors']).toBeTrue();
    });

    // Matches the Fields tab: the duplicate is held back while typing and revealed on both rows at focus-out.
    it('should hide a duplicate error until focus-out, then show it on both rows of the pair', () => {
      const r1 = makeRuleGroup({ Name: 'Dup' });
      const r2 = makeRuleGroup({ Name: 'Dup' });
      [r1, r2].forEach((r) => r.get('Name')!.addValidators(() => ({ duplicate: true })));
      component.theForm = makeForm([r1, r2]);
      r2.get('Name')!.updateValueAndValidity({ emitEvent: false });
      r2.get('Name')!.markAsTouched();

      expect(component.hasError(r2.get('Name')!)).toBeFalse();
      expect(component.validationError(r2.get('Name')!)).toBe('');

      component.onNameBlur(1);
      expect(component.hasError(r1.get('Name')!)).toBeTrue();
      expect(component.hasError(r2.get('Name')!)).toBeTrue();
    });

    it('should call markRowsChanged when error state changes on any sibling', () => {
      const r1 = makeRuleGroup({ Name: 'Same' });
      const r2 = makeRuleGroup({ Name: 'Same' });
      component.theForm = makeForm([r1, r2]);
      // Pre-set a duplicate error on r2 that will be cleared after updateValueAndValidity
      r2.get('Name')!.setErrors({ duplicate: true });
      const markSpy = spyOn<any>(component, 'markRowsChanged').and.stub();
      component.onNameBlur(0);
      // The error was removed by updateValueAndValidity (since makeRuleGroup has no duplicate validator),
      // so anyChanged should be true
      expect(markSpy).toHaveBeenCalled();
    });

    it('should not call markRowsChanged when no error state changes', () => {
      const r1 = makeRuleGroup({ Name: 'Rule A' });
      const r2 = makeRuleGroup({ Name: 'Rule B' });
      component.theForm = makeForm([r1, r2]);
      const markSpy = spyOn<any>(component, 'markRowsChanged').and.stub();
      component.onNameBlur(0);
      expect(markSpy).not.toHaveBeenCalled();
    });

    it('should call updateTabValidity and detectChanges', () => {
      const r1 = makeRuleGroup({ Name: 'Rule A' });
      component.theForm = makeForm([r1]);
      const tabSpy = spyOn<any>(component, 'updateTabValidity').and.stub();
      component.onNameBlur(0);
      expect(tabSpy).toHaveBeenCalled();
      expect(component.detectChanges).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // nextCopyName (private — indirectly via duplicateRow)
  // =========================================================================

  describe('nextCopyName (private)', () => {
    it('should append " - Copy" when it does not already exist', () => {
      expect(component['nextCopyName']('My Rule')).toBe('My Rule - Copy');
    });

    it('should append suffix 2 when "- Copy" already exists in the array', () => {
      const r1 = makeRuleGroup({ Name: 'My Rule' });
      const r2 = makeRuleGroup({ Name: 'My Rule - Copy' });
      component.theForm = makeForm([r1, r2]);
      expect(component['nextCopyName']('My Rule')).toBe('My Rule - Copy 2');
    });

    it('should increment suffix until a unique name is found', () => {
      const r1 = makeRuleGroup({ Name: 'My Rule' });
      const r2 = makeRuleGroup({ Name: 'My Rule - Copy' });
      const r3 = makeRuleGroup({ Name: 'My Rule - Copy 2' });
      component.theForm = makeForm([r1, r2, r3]);
      expect(component['nextCopyName']('My Rule')).toBe('My Rule - Copy 3');
    });

    it('should truncate at 100 characters', () => {
      const longName = 'A'.repeat(95);
      const result = component['nextCopyName'](longName);
      expect(result.length).toBeLessThanOrEqual(100);
    });

    it('should handle null/undefined name gracefully', () => {
      expect(() => component['nextCopyName'](null as any)).not.toThrow();
    });
  });

  // =========================================================================
  // updateTabValidity (private)
  // =========================================================================

  describe('updateTabValidity (private)', () => {
    it('should call updateFormValidity with rulesArray', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component['updateTabValidity']();
      expect(component.updateFormValidity).toHaveBeenCalledWith(component.rulesArray);
    });

    it('should set blockedRowErrors to false when rulesArray is valid', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component['blockedRowErrors'] = true;
      component['updateTabValidity']();
      expect(component['blockedRowErrors']).toBeFalse();
    });

    it('should NOT clear blockedRowErrors when rulesArray is invalid', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([invalidRow]);
      component['blockedRowErrors'] = true;
      component['updateTabValidity']();
      expect(component['blockedRowErrors']).toBeTrue();
    });
  });

  // =========================================================================
  // blockOnInvalidRow (private — via onAddRuleMenu / duplicateRow)
  // =========================================================================

  describe('blockOnInvalidRow (private)', () => {
    it('should set blockedRowErrors to true', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([invalidRow]);
      component.selectedIndex = 0;

      component.onAddRuleMenu('AddTop');

      expect(component['blockedRowErrors']).toBeTrue();
    });

    it('should mark the invalid row as all touched', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([invalidRow]);
      component.selectedIndex = 0;

      const touchSpy = spyOn(invalidRow, 'markAllAsTouched').and.callThrough();
      component.onAddRuleMenu('AddTop');
      expect(touchSpy).toHaveBeenCalled();
    });

    it('should select the invalid row and switch to edit mode after popup dismiss', () => {
      const validRow = makeRuleGroup({ Name: 'Valid' });
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([validRow, invalidRow]);
      component.selectedIndex = 0;

      svc.isRuleReadOnly.and.returnValue(false);
      component.onAddRuleMenu('AddTop');

      // After the openMessage observable emits (it returns of(null)),
      // blockOnInvalidRow's subscribe fires synchronously
      expect(component.selectedIndex).toBe(1);
      expect(component.builderMode).toBe('edit');
    });

    it('should not switch to edit mode when the invalid row is read-only', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([invalidRow]);
      component.selectedIndex = 0;
      component.builderMode = 'view';

      svc.isRuleReadOnly.and.returnValue(true);
      component.onAddRuleMenu('AddTop');

      // builderMode should NOT have changed to 'edit'
      expect(component.builderMode).not.toBe('edit');
    });
  });

  // =========================================================================
  // focusFirstInvalidField (private) — AB#1765473
  // =========================================================================

  describe('focusFirstInvalidField (private)', () => {
    let builderInput: { focus: jasmine.Spy };
    let rowInput: { focus: jasmine.Spy };
    let builderEl: { querySelector: jasmine.Spy };
    let rowEl: { querySelector: jasmine.Spy };
    let gridInstance: { getRowIndexByKey: jasmine.Spy; getRowElement: jasmine.Spy };
    let row: FormGroup;

    /** Wires a builder pane and a grid row, each holding (or not) an invalid field. */
    function arrange(opts: { builderHasError: boolean; rowHasError: boolean }): void {
      builderInput = { focus: jasmine.createSpy('builderFocus') };
      rowInput = { focus: jasmine.createSpy('rowFocus') };
      builderEl = {
        querySelector: jasmine.createSpy('builderQuery').and.returnValue(opts.builderHasError ? builderInput : null),
      };
      rowEl = { querySelector: jasmine.createSpy('rowQuery').and.returnValue(opts.rowHasError ? rowInput : null) };
      spyOn(document, 'querySelector').and.callFake(((sel: string) =>
        sel === '.rules-tab-builder' ? builderEl : null) as any);
      gridInstance = {
        getRowIndexByKey: jasmine.createSpy('getRowIndexByKey').and.returnValue(2),
        getRowElement: jasmine.createSpy('getRowElement').and.returnValue([rowEl]),
      };
      component['grid'] = { instance: gridInstance } as any;
      row = makeRuleGroup({ Name: '' });
      component.theForm = makeForm([row]);
    }

    beforeEach(() => (component['focusFirstInvalidField'] as unknown as jasmine.Spy).and.callThrough());

    it('should do nothing until the render delay has elapsed', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      component['focusFirstInvalidField'](0, true);
      tick(149);
      expect(rowInput.focus).not.toHaveBeenCalled();
      expect(builderInput.focus).not.toHaveBeenCalled();
      tick(1);
      expect(rowInput.focus).toHaveBeenCalled();
    }));

    it('rowFirst: should focus the row error cell rather than the builder when both have errors', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      component['focusFirstInvalidField'](0, true);
      tick(150);
      expect(rowInput.focus).toHaveBeenCalled();
      expect(builderInput.focus).not.toHaveBeenCalled();
    }));

    it('rowFirst: should fall back to the builder when the row has no error cell', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: false });
      component['focusFirstInvalidField'](0, true);
      tick(150);
      expect(builderInput.focus).toHaveBeenCalled();
    }));

    it('builder-first: should focus the builder error rather than the row when both have errors', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      component['focusFirstInvalidField'](0, false);
      tick(150);
      expect(builderInput.focus).toHaveBeenCalled();
      expect(rowInput.focus).not.toHaveBeenCalled();
    }));

    it('builder-first: should fall back to the row when the builder has no error (Rule Name only invalid)', fakeAsync(() => {
      arrange({ builderHasError: false, rowHasError: true });
      component['focusFirstInvalidField'](0, false);
      tick(150);
      expect(rowInput.focus).toHaveBeenCalled();
    }));

    it('should not throw and focus nothing when neither surface has an error', fakeAsync(() => {
      arrange({ builderHasError: false, rowHasError: false });
      expect(() => {
        component['focusFirstInvalidField'](0, true);
        tick(150);
      }).not.toThrow();
      expect(rowInput.focus).not.toHaveBeenCalled();
      expect(builderInput.focus).not.toHaveBeenCalled();
    }));

    it('should look the row up by its grid key and query it with the narrow row selector', fakeAsync(() => {
      arrange({ builderHasError: false, rowHasError: true });
      component['focusFirstInvalidField'](0, true);
      tick(150);
      expect(gridInstance.getRowIndexByKey).toHaveBeenCalledWith(component.rowKey(row));
      expect(gridInstance.getRowElement).toHaveBeenCalledWith(2);
      expect(rowEl.querySelector).toHaveBeenCalledWith((RulesTabComponent as any).ROW_INVALID_SELECTOR);
    }));

    it('should query the builder pane with the full invalid selector', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: false });
      component['focusFirstInvalidField'](0, false);
      tick(150);
      expect(builderEl.querySelector).toHaveBeenCalledWith((RulesTabComponent as any).INVALID_SELECTOR);
    }));

    it('row selector should not match through an ng-invalid ancestor (only form-icon-field-invalid)', () => {
      const selector: string = (RulesTabComponent as any).ROW_INVALID_SELECTOR;
      expect(selector).toContain('form-icon-field-invalid');
      expect(selector).not.toContain('ng-invalid');
    });

    it('builder selector should not match through an ng-invalid ancestor (blank Rule Name must not focus Field name)', () => {
      const selector: string = (RulesTabComponent as any).INVALID_SELECTOR;
      expect(selector).not.toContain('.ng-invalid input');
      expect(selector).not.toContain('.ng-invalid select');
    });

    it('builder selector should not match a valid input under an invalid rule FormGroup', () => {
      const host = document.createElement('div');
      host.innerHTML =
        '<form class="ng-invalid"><div class="ng-invalid"><input id="field-name" class="ng-valid"></div></form>';
      expect(host.querySelector((RulesTabComponent as any).INVALID_SELECTOR)).toBeNull();
    });

    it('should skip the row lookup when the row is not rendered in the grid (index -1)', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      gridInstance.getRowIndexByKey.and.returnValue(-1);
      component['focusFirstInvalidField'](0, true);
      tick(150);
      expect(gridInstance.getRowElement).not.toHaveBeenCalled();
      expect(builderInput.focus).toHaveBeenCalled();
    }));

    it('should fall back to the builder when getRowElement returns nothing', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      gridInstance.getRowElement.and.returnValue(undefined);
      component['focusFirstInvalidField'](0, true);
      tick(150);
      expect(builderInput.focus).toHaveBeenCalled();
    }));

    it('should skip the row lookup when the index has no rule (no key)', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      component['focusFirstInvalidField'](5, true);
      tick(150);
      expect(gridInstance.getRowIndexByKey).not.toHaveBeenCalled();
      expect(builderInput.focus).toHaveBeenCalled();
    }));

    it('should use the builder only when the grid is not available', fakeAsync(() => {
      arrange({ builderHasError: true, rowHasError: true });
      component['grid'] = undefined as any;
      component['focusFirstInvalidField'](0, true);
      tick(150);
      expect(builderInput.focus).toHaveBeenCalled();
    }));

    it('should not throw when neither the builder pane nor the grid exist', fakeAsync(() => {
      spyOn(document, 'querySelector').and.returnValue(null);
      component['grid'] = undefined as any;
      expect(() => {
        component['focusFirstInvalidField'](0, false);
        tick(150);
      }).not.toThrow();
    }));
  });

  // =========================================================================
  // blockOnInvalidRow — fromRowClick variant (AB#1765473)
  // =========================================================================

  // =========================================================================
  // validateForSave — Save path keeps the builder-first / Edit treatment (AB#1765473 regression guard)
  // =========================================================================

  describe('validateForSave', () => {
    // Verifies a fully valid tab passes the save gate and refreshes tab validity.
    it('should return true and refresh tab validity when every rule is complete', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' })]);
      const validitySpy = spyOn<any>(component, 'updateTabValidity').and.stub();
      expect(component.validateForSave()).toBeTrue();
      expect(validitySpy).toHaveBeenCalled();
      expect(svc.setTabValid).not.toHaveBeenCalledWith(false);
    });

    // Verifies the first blocked rule fails the gate, is selected, opened in Edit, and focused builder-first.
    it('should return false, select the first invalid rule in Edit and focus builder-first', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' }), invalidRow]);
      component.selectedIndex = 0;
      component.builderMode = 'view';
      const focusSpy = component['focusFirstInvalidField'] as unknown as jasmine.Spy;

      expect(component.validateForSave()).toBeFalse();
      expect(svc.setTabValid).toHaveBeenCalledWith(false);
      expect(component.selectedIndex).toBe(1);
      expect(component.builderMode).toBe('edit');
      expect(focusSpy).toHaveBeenCalledWith(1, false);
    });

    // Verifies Save on a rule with no conditions surfaces Done's "At least one Condition" banner.
    it('should show the builder gate banner when a rule with no conditions blocks the save', () => {
      const emptyRule = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' }), emptyRule]);
      svc.getRowChangeBlockMessage.and.callFake((row: FormGroup) =>
        row === emptyRule ? RuleMessages.atLeastOneCondition('R2') : ''
      );
      const builder = jasmine.createSpyObj('RuleBuilderComponent', ['showGateBanner']);
      (component as any).ruleBuilder = builder;

      expect(component.validateForSave()).toBeFalse();
      expect(component.selectedIndex).toBe(1);
      expect(builder.showGateBanner).toHaveBeenCalled();
    });

    // Verifies a passing save never touches the builder banner.
    it('should not show the builder gate banner when every rule is complete', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'R1' })]);
      spyOn<any>(component, 'updateTabValidity').and.stub();
      const builder = jasmine.createSpyObj('RuleBuilderComponent', ['showGateBanner']);
      (component as any).ruleBuilder = builder;

      expect(component.validateForSave()).toBeTrue();
      expect(builder.showGateBanner).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // syncRowLockStates (private) — remaining branches
  // =========================================================================

  describe('syncRowLockStates (private)', () => {
    it('should re-enable Name / Active once a previously locked row is no longer read-only', () => {
      const row = makeRuleGroup({ Name: 'R1' });
      row.get('Name')!.disable();
      row.get('Active')!.disable();
      component.theForm = makeForm([row]);
      svc.isRuleReadOnly.and.returnValue(false);
      component['syncRowLockStates']();
      expect(row.get('Name')!.enabled).toBeTrue();
      expect(row.get('Active')!.enabled).toBeTrue();
    });

    it('should skip a row that has no Name / Active control', () => {
      const bare = new FormGroup({ EventType: new FormControl('OnSave') });
      component.theForm = makeForm([bare]);
      svc.isRuleReadOnly.and.returnValue(true);
      expect(() => component['syncRowLockStates']()).not.toThrow();
    });

    it('should do nothing when the rules array is not available', () => {
      component.theForm = new FormGroup({}) as any;
      expect(() => component['syncRowLockStates']()).not.toThrow();
    });
  });

  describe('blockOnInvalidRow (private) — fromRowClick', () => {
    beforeEach(() => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([makeRuleGroup({ Name: 'Valid' }), invalidRow]);
    });

    it('should keep the builder mode (View stays View) when fromRowClick is true', () => {
      component.builderMode = 'view';
      component['blockOnInvalidRow'](1, true);
      expect(component.builderMode).toBe('view');
      expect(component.selectedIndex).toBe(1);
      expect(component['blockedRowErrors']).toBeTrue();
    });

    it('should still open the rule in Edit when fromRowClick is omitted (Add / Copy / Save paths)', () => {
      component.builderMode = 'view';
      component['blockOnInvalidRow'](1);
      expect(component.builderMode).toBe('edit');
    });

    it('should pass fromRowClick through as the focus order', () => {
      const focusSpy = component['focusFirstInvalidField'] as unknown as jasmine.Spy;
      component['blockOnInvalidRow'](1, true);
      expect(focusSpy).toHaveBeenCalledWith(1, true);
      focusSpy.calls.reset();
      component['blockOnInvalidRow'](1);
      expect(focusSpy).toHaveBeenCalledWith(1, false);
    });

    it('should not show the "Cannot Save Form" toast on the row-click path', fakeAsync(() => {
      const toastSpy = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
      component['blockOnInvalidRow'](1, true);
      flush();
      expect(toastSpy).not.toHaveBeenCalled();
    }));

    it('should still show the "Cannot Save Form" toast on the Save / Add / Copy path', fakeAsync(() => {
      const toastSpy = spyOn(TestBed.inject(ToastNotificationService), 'genericToast');
      component['blockOnInvalidRow'](1);
      flush();
      expect(toastSpy).toHaveBeenCalled();
    }));
  });

  // =========================================================================
  // blockOnInvalidRow — surfaces the builder's Done banner on Save / Add / Copy
  // =========================================================================

  describe('blockOnInvalidRow (private) — builder gate banner', () => {
    let builder: jasmine.SpyObj<{ showGateBanner: () => void }>;

    beforeEach(() => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'Valid' }), makeRuleGroup({ Name: 'Empty' })]);
      builder = jasmine.createSpyObj('RuleBuilderComponent', ['showGateBanner']);
      (component as any).ruleBuilder = builder;
    });

    it('should ask the builder to show its gate banner on the Add / Copy / Save paths', () => {
      component['blockOnInvalidRow'](1);
      expect(builder.showGateBanner).toHaveBeenCalledTimes(1);
    });

    it('should not show the gate banner on the refused row-click path', () => {
      component['blockOnInvalidRow'](1, true);
      expect(builder.showGateBanner).not.toHaveBeenCalled();
    });

    it('should show the banner only after the builder has received the blocked rule', () => {
      const detectSpy = component['detectChanges'] as unknown as jasmine.Spy;
      component['blockOnInvalidRow'](1);
      expect(detectSpy).toHaveBeenCalledBefore(builder.showGateBanner);
    });

    it('should not throw when the builder is not rendered', () => {
      (component as any).ruleBuilder = undefined;
      expect(() => component['blockOnInvalidRow'](1)).not.toThrow();
    });
  });


  // =========================================================================
  // addDuplicateNameValidator integration (via onAddRuleMenu / duplicateRow)
  // =========================================================================

  describe('addDuplicateNameValidator integration', () => {
    beforeEach(() => {
      component.systemFocus = false;
      component.isInquiry = false;
    });

    it('should call addDuplicateNameValidator when adding a new rule', () => {
      component.theForm = makeForm([]);
      component.onAddRuleMenu('AddTop');
      expect(svc.addDuplicateNameValidator).toHaveBeenCalled();
    });

    it('should call addDuplicateNameValidator when duplicating a row', () => {
      const row = makeRuleGroup({ Name: 'Original' });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      component.onRowMenuSelected('CloneRow', row);
      expect(svc.addDuplicateNameValidator).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // scrollRuleRowIntoView (private)
  // =========================================================================

  describe('scrollRuleRowIntoView (private)', () => {
    it('should return early when the row at index does not exist', fakeAsync(() => {
      component.theForm = makeForm([]);
      const mockInstance = { navigateToRow: jasmine.createSpy('navigateToRow') };
      component['grid'] = { instance: mockInstance } as any;
      component['scrollRuleRowIntoView'](99);
      tick(10);
      expect(mockInstance.navigateToRow).not.toHaveBeenCalled();
    }));

    it('should call navigateToRow with the row key', fakeAsync(() => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      const mockInstance = { navigateToRow: jasmine.createSpy('navigateToRow') };
      component['grid'] = { instance: mockInstance } as any;
      component['scrollRuleRowIntoView'](0);
      tick(10);
      expect(mockInstance.navigateToRow).toHaveBeenCalledWith(component.rowKey(row));
    }));
  });

  // =========================================================================
  // rows computed signal
  // =========================================================================

  describe('rows computed', () => {
    it('should return a fresh array of FormGroups from rulesArray', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);
      // Trigger revision bump via ngOnInit which calls markRowsChanged through ngOnChanges
      component.theModel = [];
      component.ngOnChanges({ theModel: new SimpleChange(null, [], false) });
      const result = component.rows();
      expect(result.length).toBe(2);
    });

    it('should stamp each row with a grid row key', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.theModel = [];
      component.ngOnChanges({ theModel: new SimpleChange(null, [], false) });
      const result = component.rows();
      expect((result[0] as any)['__gridRowKey']).toBeDefined();
    });

    it('should return empty array when rulesArray is null', () => {
      component.theForm = null as any;
      // Access rows() — rulesArray is null so controls is empty
      expect(() => component.rows()).not.toThrow();
    });

    it('should return a new array reference each time revision bumps', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      component.theForm = makeForm([r1]);
      component['rowsRevision'].update((v: number) => v + 1);
      const first = component.rows();
      // Bump revision again to force recomputation
      component['rowsRevision'].update((v: number) => v + 1);
      const second = component.rows();
      // The spread [...all] ensures a fresh array reference on each recompute
      expect(first).not.toBe(second);
    });
  });

  // =========================================================================
  // refreshCriteria (private) — live vs fallback branch
  // =========================================================================

  describe('refreshCriteria (private)', () => {
    it('should use live fieldsTab data when it has entries', () => {
      const fieldsTab = new FormArray([
        new FormGroup({ FieldID: new FormControl(10), FieldName: new FormControl('F1') }),
      ]);
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: fieldsTab,
      });
      component.fieldsCriteria = [{ FieldID: 99 } as any];

      component['refreshCriteria']();

      // Should use live data (FieldID=10), not the fallback (FieldID=99)
      expect(component.criteria.length).toBe(1);
      expect((component.criteria[0] as any).FieldID).toBe(10);
    });

    it('should fall back to fieldsCriteria when fieldsTab is empty', () => {
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: new FormArray([]),
      });
      component.fieldsCriteria = [{ FieldID: 42 } as any];

      component['refreshCriteria']();

      expect(component.criteria.length).toBe(1);
      expect((component.criteria[0] as any).FieldID).toBe(42);
    });

    it('should filter out falsy entries from live data', () => {
      const fieldsTab = new FormArray([
        new FormGroup({ FieldID: new FormControl(1) }),
      ]);
      // Manually push a null-ish raw value by mocking getRawValue
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: fieldsTab,
      });

      component['refreshCriteria']();

      expect(component.criteria.every((c) => !!c)).toBeTrue();
    });

    it('should filter out falsy entries from fallback fieldsCriteria', () => {
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: new FormArray([]),
      });
      component.fieldsCriteria = [null as any, { FieldID: 5 } as any, undefined as any];

      component['refreshCriteria']();

      expect(component.criteria.length).toBe(1);
      expect((component.criteria[0] as any).FieldID).toBe(5);
    });

    it('should handle null fieldsCriteria gracefully', () => {
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: new FormArray([]),
      });
      component.fieldsCriteria = null as any;

      expect(() => component['refreshCriteria']()).not.toThrow();
      expect(component.criteria).toEqual([]);
    });

    it('should push resolved criteria to service via setCriteria', () => {
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: new FormArray([]),
      });
      component.fieldsCriteria = [{ FieldID: 7 } as any];

      component['refreshCriteria']();

      expect(svc.setCriteria).toHaveBeenCalled();
      const arg = svc.setCriteria.calls.mostRecent().args[0];
      expect(arg.length).toBe(1);
      expect(arg[0].FieldID).toBe(7);
    });
  });

  // =========================================================================
  // syncGridSelection (private) — both branches
  // =========================================================================

  describe('syncGridSelection (private)', () => {
    it('should return early when grid instance is not available', fakeAsync(() => {
      component['grid'] = null as any;
      expect(() => {
        component['syncGridSelection']();
        tick(10);
      }).not.toThrow();
    }));

    it('should navigateToRow (scroll only) when selectedIndex >= 0 and row exists', fakeAsync(() => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      const navigateToRowSpy = jasmine.createSpy('navigateToRow');
      component['grid'] = {
        instance: { navigateToRow: navigateToRowSpy },
      } as any;

      component['syncGridSelection']();
      tick(10);

      // Highlight is declarative (`[selectedRowKeys]`); this method only scrolls the row into view.
      expect(navigateToRowSpy).toHaveBeenCalledWith(component.rowKey(row));
    }));

    it('should clearSelection (and not navigateToRow) when selectedIndex is -1', fakeAsync(() => {
      component.theForm = makeForm([]);
      component.selectedIndex = -1;
      const navigateToRowSpy = jasmine.createSpy('navigateToRow');
      const clearSelectionSpy = jasmine.createSpy('clearSelection');
      component['grid'] = {
        instance: { navigateToRow: navigateToRowSpy, clearSelection: clearSelectionSpy },
      } as any;

      component['syncGridSelection']();
      tick(10);

      expect(navigateToRowSpy).not.toHaveBeenCalled();
      expect(clearSelectionSpy).toHaveBeenCalled();
    }));

    it('should not clearSelection when a row is selected', fakeAsync(() => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;
      const clearSelectionSpy = jasmine.createSpy('clearSelection');
      component['grid'] = {
        instance: { navigateToRow: jasmine.createSpy('navigateToRow'), clearSelection: clearSelectionSpy },
      } as any;

      component['syncGridSelection']();
      tick(10);

      expect(clearSelectionSpy).not.toHaveBeenCalled();
    }));

    it('should not throw when grid instance becomes null during timeout', fakeAsync(() => {
      component.selectedIndex = 0;
      component['grid'] = { instance: {} } as any;

      component['syncGridSelection']();
      component['grid'] = { instance: null } as any;
      expect(() => tick(10)).not.toThrow();
    }));
  });

  // =========================================================================
  // selectedKeys (declarative grid selection)
  // =========================================================================

  describe('selectedKeys', () => {
    it('should return the selected row key when a row is selected', () => {
      const row = makeRuleGroup();
      component.theForm = makeForm([row]);
      component.selectedIndex = 0;

      expect(component.selectedKeys()).toEqual([component.rowKey(row)]);
    });

    it('should return an empty array when nothing is selected', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.selectedIndex = -1;

      expect(component.selectedKeys()).toEqual([]);
    });
  });

  // =========================================================================
  // onEventTypeChange — action IS in legal list (no reset)
  // =========================================================================

  describe('onEventTypeChange — action stays legal', () => {
    it('should NOT reset action when current action is in the legal list for new event type', () => {
      const row = makeRuleGroup({ EventType: 'OnSave', Action: RuleAction.Warning });
      component.theForm = makeForm([row]);
      svc.getActionsForEventType.and.returnValue([
        { key: RuleAction.Warning, text: 'Warning' },
        { key: RuleAction.PreventSave, text: 'Prevent Save' },
      ]);

      component.onEventTypeChange(0, 'OnOpen');

      const actionGroup = (row.get('Actions') as FormArray).at(0) as FormGroup;
      expect(actionGroup.get('Action')!.value).toBe(RuleAction.Warning);
    });
  });

  // =========================================================================
  // onDragStart — edge cases
  // =========================================================================

  describe('onDragStart — additional edge cases', () => {
    it('should not cancel when grid getVisibleRows is undefined', () => {
      component.systemFocus = false;
      component.isInquiry = false;
      component['grid'] = { instance: {} } as any;

      const event: any = { fromIndex: 0 };
      component.onDragStart(event);
      expect(event.cancel).toBeUndefined();
    });

    it('should not cancel when visible row at fromIndex is not data type', () => {
      component.systemFocus = false;
      component.isInquiry = false;
      component['grid'] = {
        instance: {
          getVisibleRows: () => [{ rowType: 'group', data: null }],
        },
      } as any;

      const event: any = { fromIndex: 0 };
      component.onDragStart(event);
      expect(event.cancel).toBeUndefined();
    });
  });

  // =========================================================================
  // isRuleBlocked (private) — negative index path
  // =========================================================================

  describe('isRuleBlocked (private)', () => {
    it('should return false for a negative index', () => {
      expect(component['isRuleBlocked'](-1)).toBeFalse();
    });

    it('should return true when getRowChangeBlockMessage returns a message', () => {
      const row = makeRuleGroup({ Name: 'R' });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue('Some error');
      expect(component['isRuleBlocked'](0)).toBeTrue();
    });

    it('should return true when row is invalid even with no block message', () => {
      const row = makeRuleGroup({ Name: '' });
      row.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      expect(component['isRuleBlocked'](0)).toBeTrue();
    });

    it('should return false when no block message and row is valid', () => {
      const row = makeRuleGroup({ Name: 'Valid' });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      expect(component['isRuleBlocked'](0)).toBeFalse();
    });
  });

  // =========================================================================
  // firstInvalidRuleIndex (private)
  // =========================================================================

  describe('firstInvalidRuleIndex (private)', () => {
    it('should return -1 when all rules are valid', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'A' }), makeRuleGroup({ Name: 'B' })]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      expect(component['firstInvalidRuleIndex']()).toBe(-1);
    });

    it('should return -1 when rulesArray is empty', () => {
      component.theForm = makeForm([]);
      expect(component['firstInvalidRuleIndex']()).toBe(-1);
    });

    it('should return the index of the first invalid rule', () => {
      const valid = makeRuleGroup({ Name: 'Valid' });
      const invalid = makeRuleGroup({ Name: '' });
      invalid.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([valid, invalid]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      expect(component['firstInvalidRuleIndex']()).toBe(1);
    });

    it('should return 0 when the first rule is blocked by service', () => {
      component.theForm = makeForm([makeRuleGroup({ Name: 'A' })]);
      svc.getRowChangeBlockMessage.and.returnValue('blocked');
      expect(component['firstInvalidRuleIndex']()).toBe(0);
    });
  });

  // =========================================================================
  // duplicateRow — source null guard
  // =========================================================================

  describe('duplicateRow — source null edge case', () => {
    it('should not throw when source row at index does not exist', () => {
      component.theForm = makeForm([]);
      svc.getRowChangeBlockMessage.and.returnValue(null);
      expect(() => component['duplicateRow'](0)).not.toThrow();
      expect(svc.buildRuleGroup).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // selectFirstAvailableRow (private)
  // =========================================================================

  describe('selectFirstAvailableRow (private)', () => {
    it('should select index 0 and view mode when rules exist', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component['selectFirstAvailableRow']();
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    it('should set index -1 and empty mode when no rules', () => {
      component.theForm = makeForm([]);
      component['selectFirstAvailableRow']();
      expect(component.selectedIndex).toBe(-1);
      expect(component.builderMode).toBe('empty');
    });
  });

  // =========================================================================
  // onReorder — additional edge: target is undefined (no data property)
  // =========================================================================

  describe('onReorder — target undefined', () => {
    it('should handle undefined target row by falling back to array length', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([r1, r2]);

      const mockInstance = {
        getVisibleRows: () => [
          { rowType: 'data', data: r1 },
          { rowType: 'data' }, // no data property
        ],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      expect(() => component.onReorder({ fromIndex: 0, toIndex: 1 })).not.toThrow();
    });

    it('should fall back to rulesArray.length when target row exists but is not in the FormArray (to < 0)', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      const orphan = makeRuleGroup({ Name: 'Orphan' }); // not in the FormArray
      component.theForm = makeForm([r1, r2]);

      const mockInstance = {
        getVisibleRows: () => [
          { rowType: 'data', data: r1 },
          { rowType: 'data', data: orphan }, // target is truthy but indexOf returns -1
        ],
        navigateToRow: jasmine.createSpy('navigateToRow'),
        clearSelection: jasmine.createSpy('clearSelection'),
      };
      component['grid'] = { instance: mockInstance } as any;

      // Dragging r1 (index 0) onto orphan: indexOf(orphan) → -1, to < 0 → to = rulesArray.length
      expect(() => component.onReorder({ fromIndex: 0, toIndex: 1 })).not.toThrow();
      // r1 should have moved to the end
      expect(component.rulesArray.at(component.rulesArray.length - 1)).toBe(r1);
    });
  });

  // =========================================================================
  // commitApplyAlwaysOn (private)
  // =========================================================================

  describe('commitApplyAlwaysOn (private)', () => {
    it('should set ApplyAlways to true, clear conditions, mark dirty', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      component.theForm = makeForm([row]);

      component['commitApplyAlwaysOn'](row);

      expect(row.get('ApplyAlways')!.value).toBeTrue();
      expect(svc.clearRuleConditions).toHaveBeenCalledWith(row);
      expect(row.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // revertApplyAlways (private)
  // =========================================================================

  describe('revertApplyAlways (private)', () => {
    it('should set ApplyAlways to false and repaint the row at its rendered index', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      component.theForm = makeForm([row]);
      const repaintSpy = jasmine.createSpy('repaintRows');
      // AB#1769602 — `repaintRows` takes a rendered-row index, resolved from the row's key, not the
      // FormArray index (they differ once the virtual grid scrolls).
      const getRowIndexByKey = jasmine.createSpy('getRowIndexByKey').and.returnValue(3);
      component['grid'] = { instance: { repaintRows: repaintSpy, getRowIndexByKey } } as any;

      component['revertApplyAlways'](row);

      expect(row.get('ApplyAlways')!.value).toBeFalse();
      expect(getRowIndexByKey).toHaveBeenCalledWith(component.rowKey(row));
      expect(repaintSpy).toHaveBeenCalledWith([3]);
    });

    it('should skip the repaint when the row is not rendered', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      component.theForm = makeForm([row]);
      const repaintSpy = jasmine.createSpy('repaintRows');
      const getRowIndexByKey = jasmine.createSpy('getRowIndexByKey').and.returnValue(-1);
      component['grid'] = { instance: { repaintRows: repaintSpy, getRowIndexByKey } } as any;

      component['revertApplyAlways'](row);

      expect(row.get('ApplyAlways')!.value).toBeFalse();
      expect(repaintSpy).not.toHaveBeenCalled();
    });

    it('should not throw when the grid is not available', () => {
      const row = makeRuleGroup({ ApplyAlways: true });
      component.theForm = makeForm([row]);
      component['grid'] = undefined as any;

      expect(() => component['revertApplyAlways'](row)).not.toThrow();
      expect(row.get('ApplyAlways')!.value).toBeFalse();
    });
  });

  // =========================================================================
  // onRowClick — null event guard
  // =========================================================================

  describe('onRowClick — null/undefined event', () => {
    it('should not throw for null event', () => {
      expect(() => component.onRowClick(null as any)).not.toThrow();
    });

    it('should not throw for undefined event', () => {
      expect(() => component.onRowClick(undefined as any)).not.toThrow();
    });

    it('should not throw for event with undefined data', () => {
      expect(() => component.onRowClick({ rowType: 'data' })).not.toThrow();
    });
  });

  // =========================================================================
  // deleteRow — selectedIndex clamping when deleting a middle row
  // =========================================================================

  describe('deleteRow — deleting a row before the last', () => {
    it('should keep selectedIndex when deleting a row that is not the last', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      const r2 = makeRuleGroup({ Name: 'R2' });
      const r3 = makeRuleGroup({ Name: 'R3' });
      component.theForm = makeForm([r1, r2, r3]);
      component.selectedIndex = 0;

      const mockRef = { content: { value: 'OK' }, hide: jasmine.createSpy('hide') };
      modalShowSpy.and.returnValue(mockRef);
      component.onRowMenuSelected('Delete', r1);
      modalOnHide.next('');

      // After deleting index 0 from 3 rows, selectedIndex stays 0 (still < length 2)
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });
  });

  // =========================================================================
  // onGridInitialized — null component.option
  // =========================================================================

  describe('onGridInitialized — component with no option method', () => {
    it('should not throw when component has no option method', () => {
      expect(() => component.onGridInitialized({ component: {} as any })).not.toThrow();
    });
  });

  // =========================================================================
  // onRowPrepared — null/undefined event guard
  // =========================================================================

  describe('onRowPrepared — null event', () => {
    it('should not throw for null event', () => {
      expect(() => component.onRowPrepared(null as any)).not.toThrow();
    });

    it('should not throw when rowElement is null', () => {
      const invalidRow = makeRuleGroup({ Name: '' });
      invalidRow.markAllAsTouched();
      invalidRow.get('Name')!.setErrors({ required: true });
      expect(() =>
        component.onRowPrepared({ rowType: 'data', data: invalidRow as any, rowElement: null as any })
      ).not.toThrow();
    });
  });

  // =========================================================================
  // Nullish-fallback branch coverage — exercises the ?? / || right-hand side
  // =========================================================================

  describe('nullish fallback branches', () => {
    // Helper: a form with NO rulesTab key, so `theForm.get('rulesTab')` → null
    function makeFormWithoutRulesTab(): FormGroup {
      return new FormGroup({ fieldsTab: new FormArray([]) });
    }

    // (1) indexOf: `this.rulesArray?.controls?.indexOf(row) ?? -1`
    it('indexOf should return -1 via ?? fallback when rulesArray is null', () => {
      component.theForm = makeFormWithoutRulesTab();
      const row = makeRuleGroup();
      expect(component.indexOf(row)).toBe(-1);
    });

    // (2) firstInvalidRuleIndex: `this.rulesArray?.length ?? 0`
    it('firstInvalidRuleIndex should return -1 via ?? 0 when rulesArray is null', () => {
      component.theForm = makeFormWithoutRulesTab();
      expect(component['firstInvalidRuleIndex']()).toBe(-1);
    });

    // (3) restoreSelection: `this.rulesArray?.length ?? 0`
    it('restoreSelection should fall back when rulesArray is null', () => {
      component.theForm = makeFormWithoutRulesTab();
      component.restoreSelection(0);
      expect(component.selectedIndex).toBe(-1);
      expect(component.builderMode).toBe('empty');
    });

    // (4) selectFirstAvailableRow: `this.rulesArray?.length ?? 0`
    it('selectFirstAvailableRow should set -1/empty when rulesArray is null', () => {
      component.theForm = makeFormWithoutRulesTab();
      component['selectFirstAvailableRow']();
      expect(component.selectedIndex).toBe(-1);
      expect(component.builderMode).toBe('empty');
    });

    // (5) onReorder: `this.grid?.instance?.getVisibleRows?.() ?? []`
    it('onReorder should handle getVisibleRows returning undefined via ?? []', () => {
      const r1 = makeRuleGroup({ Name: 'R1' });
      component.theForm = makeForm([r1]);
      component['grid'] = {
        instance: {
          getVisibleRows: () => undefined as any,
          navigateToRow: jasmine.createSpy('navigateToRow'),
          clearSelection: jasmine.createSpy('clearSelection'),
        },
      } as any;

      // fromIndex on the empty visible array won't find a data row → from = -1 → early return
      expect(() => component.onReorder({ fromIndex: 0, toIndex: 1 })).not.toThrow();
    });

    // (6) onEventTypeChange: an empty legal list means no action survives → confirm, never a forced default
    it('onEventTypeChange should confirm when the legal list is empty', () => {
      const row = makeRuleGroup({ EventType: 'OnSave', Action: 'PreventSave' });
      component.theForm = makeForm([row]);
      svc.getActionsForEventType.and.returnValue([]);

      component.onEventTypeChange(0, 'OnOpen');

      expect(component['openMessage']).toHaveBeenCalled();
    });

    // (7) onApplyAlwaysChange: `row.get('Name')?.value || ''` (the || '' fallback)
    it('onApplyAlwaysChange should use empty string fallback when rule Name is null', () => {
      const row = makeRuleGroup({ ApplyAlways: false });
      // Must set Name to null AFTER creation because makeRuleGroup's ?? defaults it to 'Rule A'
      row.get('Name')!.setValue(null);
      component.theForm = makeForm([row]);
      svc.applyAlwaysConflictsWithAction.and.returnValue(false);
      svc.ruleHasRealConditions.and.returnValue(true);
      (component['openMessage'] as jasmine.Spy).and.returnValue(of(null));
      component['messageRef'] = { content: { value: 'Cancel' } } as any;
      const repaintSpy = jasmine.createSpy('repaintRows');
      component['grid'] = { instance: { repaintRows: repaintSpy } } as any;

      // The || '' fallback fires when Name is null; the confirm modal path is exercised
      expect(() => component.onApplyAlwaysChange(0, true)).not.toThrow();
    });

    // (8) onNameBlur: `this.rulesArray?.controls ?? []`
    it('onNameBlur should not throw when rulesArray is null', () => {
      component.theForm = makeFormWithoutRulesTab();
      expect(() => component.onNameBlur(0)).not.toThrow();
    });

    // (9) nextCopyName: `this.rulesArray?.controls ?? []`
    it('nextCopyName should return base name when rulesArray is null', () => {
      component.theForm = makeFormWithoutRulesTab();
      expect(component['nextCopyName']('Foo')).toBe('Foo - Copy');
    });

    // (10) nextCopyName: `((c as FormGroup).get('Name')?.value as string) ?? ''`
    it('nextCopyName should handle a row with null Name value via ?? fallback', () => {
      const rowWithNullName = makeRuleGroup();
      // Must set Name to null AFTER creation because makeRuleGroup's ?? defaults it to 'Rule A'
      rowWithNullName.get('Name')!.setValue(null);
      component.theForm = makeForm([rowWithNullName]);
      // The null Name.value ?? '' produces '', which won't collide with 'Foo - Copy'
      expect(component['nextCopyName']('Foo')).toBe('Foo - Copy');
    });
  });

  // =========================================================================
  // STATE MANAGEMENT — service-backed signals
  // =========================================================================

  describe('service-backed state', () => {
    it('selectedIndex getter should read from service signal', () => {
      svc.setSelectedIndex(3);
      expect(component.selectedIndex).toBe(3);
    });

    it('selectedIndex setter should write to service', () => {
      component.selectedIndex = 5;
      expect(svc.setSelectedIndex).toHaveBeenCalledWith(5);
      expect(component.selectedIndex).toBe(5);
    });

    it('builderMode getter should read from service signal', () => {
      svc.setBuilderMode('edit');
      expect(component.builderMode).toBe('edit');
    });

    it('builderMode setter should write to service', () => {
      component.builderMode = 'view';
      expect(svc.setBuilderMode).toHaveBeenCalledWith('view');
      expect(component.builderMode).toBe('view');
    });

    it('isEditing should reflect builderMode from service', () => {
      component.builderMode = 'edit';
      expect(component.isEditing).toBeTrue();
      component.builderMode = 'view';
      expect(component.isEditing).toBeFalse();
    });

    it('criteria getter should read from service signal', () => {
      const crit = [{ FieldID: 1, Criteria: 'F1' }] as any[];
      svc.setCriteria(crit);
      expect(component.criteria).toEqual(crit);
    });

    it('refreshCriteria should push criteria to service via setCriteria', () => {
      component.theForm = new FormGroup({
        rulesTab: new FormArray([]),
        fieldsTab: new FormArray([]),
      });
      component.fieldsCriteria = [{ FieldID: 42 } as any];
      component['refreshCriteria']();
      expect(svc.setCriteria).toHaveBeenCalled();
      const arg = svc.setCriteria.calls.mostRecent().args[0];
      expect(arg.length).toBe(1);
      expect(arg[0].FieldID).toBe(42);
    });

    it('updateTabValidity should push validity to service via setTabValid', () => {
      component.theForm = makeForm([]);
      component['updateTabValidity']();
      expect(svc.setTabValid).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // restoreSelection — mode parameter (pill switch state retention)
  // =========================================================================

  describe('restoreSelection with mode', () => {
    it('should restore edit mode when mode is edit', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(0, 'edit');
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('edit');
    });

    it('should restore view mode when mode is view', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(0, 'view');
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    it('should default to view when mode is undefined', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(0);
      expect(component.builderMode).toBe('view');
    });

    it('should default to view when mode is empty', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(0, 'empty');
      expect(component.builderMode).toBe('view');
    });

    it('should fall back to first row when index is out of bounds even with edit mode', () => {
      component.theForm = makeForm([makeRuleGroup()]);
      component.restoreSelection(99, 'edit');
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });
  });

  // =========================================================================
  // onRowClick — validation-error row-switch block
  // =========================================================================

  describe('onRowClick — blocks row switch when current rule has errors', () => {
    it('should block row switch and set blockedRowErrors when selected rule is invalid', () => {
      const row1 = makeRuleGroup({ Name: 'R1' });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      component.builderMode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('At least one condition required');
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('edit');
      expect(component['blockedRowErrors']).toBeTrue();
    });

    it('should block row switch when selected rule FormGroup is invalid', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(component.selectedIndex).toBe(0);
      expect(component['blockedRowErrors']).toBeTrue();
    });

    it('should mark the blocked row as touched so inline errors render', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      spyOn(row1, 'markAllAsTouched');
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(row1.markAllAsTouched).toHaveBeenCalled();
    });

    it('should allow row switch when selected rule is valid', () => {
      const row1 = makeRuleGroup({ Name: 'R1' });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      svc.getRowChangeBlockMessage.and.returnValue(null);
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(component.selectedIndex).toBe(1);
      expect(component.builderMode).toBe('view');
    });

    it('should not change builderMode when row switch is blocked', () => {
      const row1 = makeRuleGroup({ Name: 'R1' });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      component.builderMode = 'edit';
      svc.getRowChangeBlockMessage.and.returnValue('missing condition');
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(component.builderMode).toBe('edit');
    });

    it('should call syncGridSelection to re-highlight the error row', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      const syncSpy = spyOn<any>(component, 'syncGridSelection').and.stub();
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(syncSpy).toHaveBeenCalled();
    });

    it('should call scrollRuleRowIntoView for the error row', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      const scrollSpy = spyOn<any>(component, 'scrollRuleRowIntoView').and.stub();
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(scrollSpy).toHaveBeenCalledWith(0);
    });

    it('should focus the invalid row first (row-first order) to navigate to the error field', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      const focusSpy = component['focusFirstInvalidField'] as unknown as jasmine.Spy;
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(focusSpy).toHaveBeenCalledWith(0, true);
    });

    // AB#1765473: DevExtreme moves its highlight before onRowClick runs; the blocked branch must move it back.
    it('should restore the grid highlight onto the invalid rule when the switch is blocked', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      const selectRows = jasmine.createSpy('selectRows');
      component['grid'] = { instance: { selectRows, navigateToRow: jasmine.createSpy('navigateToRow') } } as any;
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(selectRows).toHaveBeenCalledWith([component.rowKey(row1)], false);
    });

    it('should select the clicked rule without blocking when nothing was selected yet', () => {
      const row1 = makeRuleGroup({ Name: 'R1' });
      component.theForm = makeForm([row1]);
      component.selectedIndex = -1;
      const selectRows = jasmine.createSpy('selectRows');
      component['grid'] = { instance: { selectRows } } as any;
      component.onRowClick({ rowType: 'data', data: row1 });
      expect(selectRows).not.toHaveBeenCalled();
      expect(component.selectedIndex).toBe(0);
      expect(component.builderMode).toBe('view');
    });

    it('should not re-select rows when the switch is allowed', () => {
      const row1 = makeRuleGroup({ Name: 'R1' });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      const selectRows = jasmine.createSpy('selectRows');
      component['grid'] = { instance: { selectRows } } as any;
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(selectRows).not.toHaveBeenCalled();
    });

    it('should not throw restoring the highlight when the grid is not available', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      component['grid'] = undefined as any;
      expect(() => component.onRowClick({ rowType: 'data', data: row2 })).not.toThrow();
      expect(component.selectedIndex).toBe(0);
    });

    it('should keep View mode when an invalid rule in View blocks the switch', () => {
      const row1 = makeRuleGroup({ Name: '' });
      row1.get('Name')!.setErrors({ required: true });
      const row2 = makeRuleGroup({ Name: 'R2' });
      component.theForm = makeForm([row1, row2]);
      component.selectedIndex = 0;
      component.builderMode = 'view';
      component.onRowClick({ rowType: 'data', data: row2 });
      expect(component.builderMode).toBe('view');
    });
  });

  // =========================================================================
  // restoreSelection — re-evaluates blockedRowErrors on pill switch
  // =========================================================================

  describe('restoreSelection — validation state survives pill switch', () => {
    it('should set blockedRowErrors when restored rule is invalid', () => {
      const row = makeRuleGroup({ Name: '' });
      row.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([row]);
      component['blockedRowErrors'] = false;
      component.restoreSelection(0, 'edit');
      expect(component['blockedRowErrors']).toBeTrue();
    });

    it('should mark the restored invalid row as touched', () => {
      const row = makeRuleGroup({ Name: '' });
      row.get('Name')!.setErrors({ required: true });
      component.theForm = makeForm([row]);
      spyOn(row, 'markAllAsTouched');
      component.restoreSelection(0, 'edit');
      expect(row.markAllAsTouched).toHaveBeenCalled();
    });

    it('should not set blockedRowErrors when restored rule is valid', () => {
      const row = makeRuleGroup({ Name: 'ValidRule' });
      component.theForm = makeForm([row]);
      component['blockedRowErrors'] = false;
      component.restoreSelection(0, 'view');
      expect(component['blockedRowErrors']).toBeFalse();
    });

    it('should set blockedRowErrors when getRowChangeBlockMessage returns a message', () => {
      const row = makeRuleGroup({ Name: 'R1' });
      component.theForm = makeForm([row]);
      svc.getRowChangeBlockMessage.and.returnValue('At least one condition required');
      component['blockedRowErrors'] = false;
      component.restoreSelection(0, 'edit');
      expect(component['blockedRowErrors']).toBeTrue();
    });

    it('should not set blockedRowErrors when selectedIndex is -1 (empty array)', () => {
      component.theForm = makeForm([]);
      component['blockedRowErrors'] = false;
      component.restoreSelection(99);
      expect(component['blockedRowErrors']).toBeFalse();
    });
  });
});
