import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { CMValidators } from 'src/cm-core/classes/validators';
import { StaffGridComponent } from './staff-grid.component';
import { SurgeryRowBuilders } from '../surgery-row-builders';

/**
 * Shared staff grid — instantiated TWICE on the Surgery Staff tab (Other Surgical Team Members over
 * `SurgTeam`, Hospital Staff over `HospSupport`). The two instances differ ONLY by @Input, so the tests
 * drive both input sets through the same component and assert the resulting grid config differs.
 *
 * The conditionally-mandatory `Name` rule itself lives in the row builders (tested there); what this
 * component owns is `isMandatory: false` on the Name header (an unconditional asterisk would be wrong)
 * and the expanded-row event it relays upward stamped with its own grid name.
 */
describe('StaffGridComponent', () => {
  let component: StaffGridComponent;
  let fixture: ComponentFixture<StaffGridComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let fb: UntypedFormBuilder;
  let cv: CMValidators;
  let builders: SurgeryRowBuilders;

  const dictTerm = (OID: number, Code = 'C', Name = 'N') => ({ OID, Code, Name });

  /** Build the parent form shape the staff grids bind against: the two staff form-arrays. */
  const buildParentForm = (surgTeam: unknown[] = [], hospSupport: unknown[] = []): UntypedFormGroup =>
    fb.group({
      SurgTeam: fb.array(surgTeam.map((row, i) => builders.SurgTeam(row, i))),
      HospSupport: fb.array(hospSupport.map((row, i) => builders.HospSupport(row, i))),
    });

  beforeEach(async () => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
    builders = new SurgeryRowBuilders(fb, cv);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = new Subject();

    await TestBed.configureTestingModule({
      declarations: [StaffGridComponent],
      imports: [ReactiveFormsModule],
      providers: [{ provide: BsModalService, useValue: mockModalService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffGridComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(StaffGridComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === INITIAL STATE / @Input defaults ===
  describe('INITIAL STATE', () => {
    // Verifies the defaults are the SurgTeam control pair — HospSupport overrides both.
    it('should default the control names to the SurgTeam pair', () => {
      expect(component.nameControl).toBe('Physician');
      expect(component.positionControl).toBe('PhysPosition');
    });

    // Verifies the default dictionaries match the default control pair.
    it('should default the dictionary keys to Providers and Positions', () => {
      expect(component.nameDictionaryKey).toBe('Providers');
      expect(component.positionDictionaryKey).toBe('Positions');
    });

    // Verifies the design-supplied empty-grid message.
    it('should default emptyText to the design empty-grid message', () => {
      expect(component.emptyText).toBe('No members have been added.');
    });

    // Verifies the generic section title both instances override.
    it('should default sectionTitle to Staff', () => {
      expect(component.sectionTitle).toBe('Staff');
    });

    // Verifies the no-row-expanded sentinel.
    it('should default expandedRowIndex to the no-row-expanded sentinel', () => {
      expect(component.expandedRowIndex).toEqual({ ID: -1, Status: false });
    });

    // Verifies the grid config is not built before ngOnInit reads the inputs.
    it('should start with an empty tableInfo and no pTableParam', () => {
      expect(component.tableInfo).toEqual([]);
      expect(component.pTableParam).toBeUndefined();
    });
  });

  // === ngOnInit — grid config ===
  describe('ngOnInit', () => {
    // Verifies the SurgTeam instance's columns are built from its inputs.
    it('should build the Name and Position columns from the SurgTeam control names', () => {
      component.nameControl = 'Physician';
      component.positionControl = 'PhysPosition';
      component.ngOnInit();

      expect(component.tableInfo.length).toBe(2);
      expect(component.tableInfo[0].tableHeader.headerName).toBe('Name');
      expect(component.tableInfo[0].formControl).toBe('Physician');
      expect(component.tableInfo[1].tableHeader.headerName).toBe('Position');
      expect(component.tableInfo[1].formControl).toBe('PhysPosition');
    });

    // Verifies the HospSupport instance's columns — same headers, different bound controls.
    it('should build the same headers over the HospSupport control names', () => {
      component.nameControl = 'Employee';
      component.positionControl = 'EmplPosition';
      component.ngOnInit();

      expect(component.tableInfo[0].tableHeader.headerName).toBe('Name');
      expect(component.tableInfo[0].formControl).toBe('Employee');
      expect(component.tableInfo[1].formControl).toBe('EmplPosition');
    });

    // Verifies the Name column is NOT unconditionally mandatory — `Name` is required only when the
    // sibling Position holds a value, so a permanent asterisk would misstate the rule.
    it('should not mark the Name column unconditionally mandatory', () => {
      component.ngOnInit();

      expect(component.tableInfo[0].tableHeader.isMandatory).toBeFalse();
    });

    // Verifies the add-row bridge contract: pTableParam.id === the form-array name === the
    // row-builder method name.
    it('should set the pTable id to the form-array name (add-row bridge contract)', () => {
      component.arrayName = 'HospSupport';
      component.ngOnInit();

      expect(component.pTableParam.id).toBe('HospSupport');
    });

    // Verifies the grid dataKey is the FieldID the row builders seed.
    it('should key the grid on value.FieldID', () => {
      component.arrayName = 'SurgTeam';
      component.ngOnInit();

      expect(component.pTableParam.dataKey).toBe('value.FieldID');
    });

    // Verifies the design empty message reaches the grid config.
    it('should pass emptyText through as the grid empty message', () => {
      component.emptyText = 'No hospital staff have been added.';
      component.ngOnInit();

      expect(component.pTableParam.emptyGridMessage).toBe('No hospital staff have been added.');
    });

    // Verifies rows are NOT force-expanded on error — the conditional Name error surfaces through
    // the normal save-time path, not by auto-opening every incomplete row.
    it('should not expand rows on error', () => {
      component.ngOnInit();

      expect(component.pTableParam.isExpandInError).toBeFalse();
    });

    // Verifies no row selection is required to use the grid actions.
    it('should not require a row selection', () => {
      component.ngOnInit();

      expect(component.pTableParam.SelectionRequired).toBeFalse();
    });

    // Verifies CF-022 — long provider/employee names truncate with a hover tooltip.
    it('should enable the grid tooltip (CF-022)', () => {
      component.ngOnInit();

      expect(component.pTableParam.tooltipEnable).toBeTrue();
    });

    // Verifies the staff-specific action labels on the add button and delete confirm.
    it('should set the staff-specific action labels', () => {
      component.ngOnInit();

      expect(component.pTableParam.addText).toBe('Add Staff');
      expect(component.pTableParam.editText).toBe('Staff Member');
      expect(component.pTableParam.deleteText).toBe('staff member');
      expect(component.pTableParam.deleteTitle).toBe('staff member?');
    });
  });

  // === gridArray accessor ===
  describe('gridArray', () => {
    // Verifies the accessor resolves the form array named by arrayName.
    it('should return the form array named by arrayName', () => {
      component.theForm = buildParentForm([{ Physician: dictTerm(1) }, { Physician: dictTerm(2) }]);
      component.arrayName = 'SurgTeam';

      expect(component.gridArray instanceof UntypedFormArray).toBeTrue();
      expect(component.gridArray.length).toBe(2);
    });

    // Verifies the same component resolves the other staff array when pointed at it.
    it('should resolve the HospSupport array when arrayName points at it', () => {
      component.theForm = buildParentForm([], [{ Employee: dictTerm(3) }]);
      component.arrayName = 'HospSupport';

      expect(component.gridArray.length).toBe(1);
    });

    // Verifies the `?.` guard — no parent form bound yet must not throw.
    it('should return undefined when there is no parent form', () => {
      component.theForm = undefined;
      component.arrayName = 'SurgTeam';

      expect(component.gridArray).toBeUndefined();
    });

    // Verifies an unknown array name resolves to null rather than throwing.
    it('should return null when the named array does not exist on the form', () => {
      component.theForm = buildParentForm();
      component.arrayName = 'NotAnArray';

      expect(component.gridArray).toBeNull();
    });
  });

  // === rowGroup ===
  describe('rowGroup', () => {
    beforeEach(() => {
      component.theForm = buildParentForm([
        { Physician: dictTerm(1, 'DR1', 'Doe') },
        { Physician: dictTerm(2, 'DR2', 'Roe') },
      ]);
      component.arrayName = 'SurgTeam';
    });

    // Verifies index 0 is a real row — a falsy-index bug would drop the first staff member.
    it('should return the row group at index 0', () => {
      const row = component.rowGroup(0);

      expect(row instanceof UntypedFormGroup).toBeTrue();
      expect(row.get('Physician').value).toEqual(dictTerm(1, 'DR1', 'Doe'));
    });

    // Verifies a later index resolves to the right row.
    it('should return the row group at a non-zero index', () => {
      expect(component.rowGroup(1).get('Physician').value).toEqual(dictTerm(2, 'DR2', 'Roe'));
    });
  });

  // === OUTPUT (expanded-row relay) ===
  describe('setExpandedRowFromStore', () => {
    // Verifies the expanded-row state is relayed STAMPED with this grid's name — the parent stores
    // one expansion state per grid, so without `gridname` expanding a row in one staff grid would
    // move the other grid's expansion too.
    it('should emit the expanded-row status stamped with the grid name', () => {
      component.arrayName = 'HospSupport';
      const spy = jasmine.createSpy('getExpandedRowIndexFromStore');
      component.getExpandedRowIndexFromStore.subscribe(spy);

      component.setExpandedRowFromStore({ ID: 2, Status: true });

      expect(spy).toHaveBeenCalledWith({ ID: 2, Status: true, gridname: 'HospSupport' });
    });

    // Verifies row 0 expanding is emitted as ID 0, not dropped as falsy.
    it('should emit ID 0 when the first row expands', () => {
      component.arrayName = 'SurgTeam';
      const spy = jasmine.createSpy('getExpandedRowIndexFromStore');
      component.getExpandedRowIndexFromStore.subscribe(spy);

      component.setExpandedRowFromStore({ ID: 0, Status: true });

      expect(spy).toHaveBeenCalledWith({ ID: 0, Status: true, gridname: 'SurgTeam' });
    });

    // Verifies the collapse case relays Status false rather than being suppressed.
    it('should emit the collapse state as well as the expand state', () => {
      component.arrayName = 'SurgTeam';
      const spy = jasmine.createSpy('getExpandedRowIndexFromStore');
      component.getExpandedRowIndexFromStore.subscribe(spy);

      component.setExpandedRowFromStore({ ID: -1, Status: false });

      expect(spy).toHaveBeenCalledWith({ ID: -1, Status: false, gridname: 'SurgTeam' });
    });
  });

  // === onAddStaff (custom header button → cm-app-grid bridge) ===
  describe('onAddStaff', () => {
    // Verifies the header Add button delegates to the shared grid's addNewRow, keyed by the
    // form-array name.
    it('should call addNewRow on the child grid with the pTable id', () => {
      component.arrayName = 'SurgTeam';
      component.ngOnInit();
      const addNewRow = jasmine.createSpy('addNewRow');
      component.gridComponent = { addNewRow } as never;

      component.onAddStaff();

      expect(addNewRow).toHaveBeenCalledWith('SurgTeam');
    });

    // Verifies the guard — no child grid yet (before view init) must not throw.
    it('should do nothing when the child grid is not available', () => {
      component.gridComponent = undefined;

      expect(() => component.onAddStaff()).not.toThrow();
    });
  });
});
