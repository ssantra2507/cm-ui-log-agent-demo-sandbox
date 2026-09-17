import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { CMValidators } from 'src/cm-core/classes/validators';
import { ProcedureGridComponent } from './procedure-grid.component';
import { SurgeryRowBuilders } from '../surgery-row-builders';

/**
 * Shared procedure grid — instantiated TWICE on the Surgery General tab (Surgery Procedures over
 * `Procedures`, Encounter Procedures over `EncounterProcedures`), so every difference between the two
 * instances is an @Input. The component's own logic is the grid config it builds in ngOnInit, the
 * form-array accessors, and the two events it relays to the parent (the duplicate guard and the NNIS
 * re-score both live in the parent, not here).
 */
describe('ProcedureGridComponent', () => {
  let component: ProcedureGridComponent;
  let fixture: ComponentFixture<ProcedureGridComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let fb: UntypedFormBuilder;
  let cv: CMValidators;
  let builders: SurgeryRowBuilders;

  const dictTerm = (OID: number, Code = 'C', Name = 'N') => ({ OID, Code, Name });

  /** Build the parent form shape the grid binds against: the two procedure form-arrays. */
  const buildParentForm = (procedures: unknown[] = [], encounterProcedures: unknown[] = []): UntypedFormGroup =>
    fb.group({
      Procedures: fb.array(procedures.map((row, i) => builders.Procedures(row, i))),
      EncounterProcedures: fb.array(encounterProcedures.map((row, i) => builders.EncounterProcedures(row, i))),
    });

  beforeEach(async () => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
    builders = new SurgeryRowBuilders(fb, cv);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = new Subject();

    await TestBed.configureTestingModule({
      declarations: [ProcedureGridComponent],
      imports: [ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ProcedureGridComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(ProcedureGridComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === INITIAL STATE / @Input defaults ===
  describe('INITIAL STATE', () => {
    // Verifies the default caption is the LEGACY one — the Surgery Procedures instance overrides it
    // to the design's `Surgery` (D-3), so the default must not already be that.
    it('should default procedureCaption to the legacy Procedure caption', () => {
      expect(component.procedureCaption).toBe('Procedure');
    });

    // Verifies the default score control is the Surgery Procedures one.
    it('should default scoreControl to NnisRiskFactor', () => {
      expect(component.scoreControl).toBe('NnisRiskFactor');
    });

    // Verifies the design-supplied empty-grid text.
    it('should default emptyText to the design empty-grid message', () => {
      expect(component.emptyText).toBe('No procedures have been added.');
    });

    // Verifies the grid opens editable and addable — D-13's gate is applied by the parent, so the
    // default must not be the restrictive state.
    it('should default gridReadOnly to false and allowAdd to true', () => {
      expect(component.gridReadOnly).toBeFalse();
      expect(component.allowAdd).toBeTrue();
    });

    // Verifies the duplicate action is visible by default (the Encounter instance hides it).
    it('should default hideDuplicate to false', () => {
      expect(component.hideDuplicate).toBeFalse();
    });

    // Verifies the collapsed/expanded sentinel — ID -1 means "no row expanded".
    it('should default expandedRow to the no-row-expanded sentinel', () => {
      expect(component.expandedRow).toEqual({ ID: -1, Status: false });
    });

    // Verifies the grid config is not built until ngOnInit reads the inputs.
    it('should start with an empty tableInfo and no pTableParam', () => {
      expect(component.tableInfo).toEqual([]);
      expect(component.pTableParam).toBeUndefined();
    });
  });

  // === ngOnInit — grid config ===
  describe('ngOnInit', () => {
    // Verifies the two columns are built from the inputs, in the collapsed-column order.
    it('should build the Procedure and NHSN columns from the inputs', () => {
      component.procedureCaption = 'Surgery';
      component.scoreControl = 'NnisRiskFactor';
      component.ngOnInit();

      expect(component.tableInfo.length).toBe(2);
      expect(component.tableInfo[0].tableHeader.headerName).toBe('Surgery');
      expect(component.tableInfo[0].formControl).toBe('Procedure');
      expect(component.tableInfo[1].tableHeader.headerName).toBe('NHSN');
      expect(component.tableInfo[1].formControl).toBe('NnisRiskFactor');
    });

    // Verifies the Encounter instance's own caption/score-control pair — the same component with
    // different inputs must produce a different column set.
    it('should build the Encounter Procedures column set from its inputs', () => {
      component.procedureCaption = 'Procedure';
      component.scoreControl = 'NhsnScore';
      component.ngOnInit();

      expect(component.tableInfo[0].tableHeader.headerName).toBe('Procedure');
      expect(component.tableInfo[1].formControl).toBe('NhsnScore');
    });

    // Verifies the add-row bridge contract: pTableParam.id === the form-array name === the
    // row-builder method name.
    it('should set the pTable id to the form-array name (add-row bridge contract)', () => {
      component.arrayName = 'EncounterProcedures';
      component.ngOnInit();

      expect(component.pTableParam.id).toBe('EncounterProcedures');
    });

    // Verifies the grid dataKey is the FieldID the row builders seed.
    it('should key the grid on value.FieldID', () => {
      component.arrayName = 'Procedures';
      component.ngOnInit();

      expect(component.pTableParam.dataKey).toBe('value.FieldID');
    });

    // Verifies the design-supplied empty message reaches the grid config.
    it('should pass emptyText through as the grid empty message', () => {
      component.emptyText = 'No encounters present.';
      component.ngOnInit();

      expect(component.pTableParam.emptyGridMessage).toBe('No encounters present.');
    });

    // Verifies `disableAddOnInvalid` is false — legacy marks no procedure column mandatory, so an
    // empty row must never lock the Add button.
    it('should not disable Add on an invalid row', () => {
      component.ngOnInit();

      expect(component.pTableParam.disableAddOnInvalid).toBeFalse();
    });

    // Verifies hideDuplicate drives the grid's disableDuplicate flag (true on Encounter Procedures).
    it('should map hideDuplicate onto the grid disableDuplicate flag', () => {
      component.hideDuplicate = true;
      component.ngOnInit();

      expect(component.pTableParam.disableDuplicate).toBeTrue();
    });

    // Verifies the false branch of the same mapping.
    it('should leave disableDuplicate false when hideDuplicate is false', () => {
      component.hideDuplicate = false;
      component.ngOnInit();

      expect(component.pTableParam.disableDuplicate).toBeFalse();
    });

    // Verifies CF-022 — long procedure names truncate with a hover tooltip.
    it('should enable the grid tooltip (CF-022)', () => {
      component.ngOnInit();

      expect(component.pTableParam.tooltipEnable).toBeTrue();
    });

    // Verifies the row-action labels the delete confirm and add button render.
    it('should set the procedure-specific action labels', () => {
      component.ngOnInit();

      expect(component.pTableParam.addText).toBe('Add Procedure');
      expect(component.pTableParam.editText).toBe('Edit Procedure');
      expect(component.pTableParam.deleteText).toBe('procedure');
      expect(component.pTableParam.deleteTitle).toBe('procedure?');
    });
  });

  // === gridArray accessor ===
  describe('gridArray', () => {
    // Verifies the accessor resolves the form array named by arrayName.
    it('should return the form array named by arrayName', () => {
      component.theForm = buildParentForm([{ Procedure: dictTerm(1) }, { Procedure: dictTerm(2) }]);
      component.arrayName = 'Procedures';

      expect(component.gridArray instanceof UntypedFormArray).toBeTrue();
      expect(component.gridArray.length).toBe(2);
    });

    // Verifies the SAME component instance resolves the other array when pointed at it.
    it('should resolve the EncounterProcedures array when arrayName points at it', () => {
      component.theForm = buildParentForm([], [{ Procedure: dictTerm(9) }]);
      component.arrayName = 'EncounterProcedures';

      expect(component.gridArray.length).toBe(1);
    });

    // Verifies the `?.` guard — no parent form yet (before the parent binds) must not throw.
    it('should return undefined when there is no parent form', () => {
      component.theForm = undefined;
      component.arrayName = 'Procedures';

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
      component.theForm = buildParentForm([{ Procedure: dictTerm(1) }, { Procedure: dictTerm(2) }]);
      component.arrayName = 'Procedures';
    });

    // Verifies the row at index 0 is returned — index 0 is a real row, never treated as absent.
    it('should return the row group at index 0', () => {
      const row = component.rowGroup(0);

      expect(row instanceof UntypedFormGroup).toBeTrue();
      expect(row.get('Procedure').value).toEqual(dictTerm(1));
    });

    // Verifies a later index resolves to the right row.
    it('should return the row group at a non-zero index', () => {
      expect(component.rowGroup(1).get('Procedure').value).toEqual(dictTerm(2));
    });
  });

  // === validationError ===
  describe('validationError', () => {
    // Verifies a valid control produces no error message.
    it('should return no error for a valid control', () => {
      component.theForm = buildParentForm([{ Procedure: dictTerm(1) }]);
      component.arrayName = 'Procedures';

      expect(component.validationError(component.rowGroup(0).get('Procedure'))).toBeFalsy();
    });

    // Verifies the null-control guard — the accessor is called from the template on controls that
    // may not exist yet.
    it('should not throw when the control is null', () => {
      expect(() => component.validationError(null)).not.toThrow();
    });
  });

  // === OUTPUTS (event relay to the parent) ===
  describe('onProcedure', () => {
    // Verifies the pick is relayed with BOTH the grid name and the row index — the parent needs the
    // grid name to know which duplicate rule and which isICD9 flag apply.
    it('should emit the grid name and row index to the parent', () => {
      component.arrayName = 'EncounterProcedures';
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedure(2);

      expect(spy).toHaveBeenCalledWith({ grid: 'EncounterProcedures', index: 2 });
    });

    // Verifies index 0 is emitted as 0 — a falsy-index bug here would drop the first row's re-score.
    it('should emit index 0 for the first row', () => {
      component.arrayName = 'Procedures';
      const spy = jasmine.createSpy('procedureChanged');
      component.procedureChanged.subscribe(spy);

      component.onProcedure(0);

      expect(spy).toHaveBeenCalledWith({ grid: 'Procedures', index: 0 });
    });
  });

  // === onAddProcedure (custom header button → cm-app-grid bridge) ===
  describe('onAddProcedure', () => {
    // Verifies the header Add button delegates to the shared grid's addNewRow, keyed by the
    // form-array name.
    it('should call addNewRow on the child grid with the pTable id', () => {
      component.arrayName = 'Procedures';
      component.ngOnInit();
      const addNewRow = jasmine.createSpy('addNewRow');
      component.gridComponent = { addNewRow } as never;

      component.onAddProcedure();

      expect(addNewRow).toHaveBeenCalledWith('Procedures');
    });

    // Verifies the guard — no child grid yet (before view init) must not throw.
    it('should do nothing when the child grid is not available', () => {
      component.gridComponent = undefined;

      expect(() => component.onAddProcedure()).not.toThrow();
    });
  });
});
