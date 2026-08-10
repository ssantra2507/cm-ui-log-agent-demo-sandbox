import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionPhysicianComponent } from './physician.component';

describe('InfectionPhysicianComponent', () => {
  let component: InfectionPhysicianComponent;
  let fixture: ComponentFixture<InfectionPhysicianComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockChangeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let fb: UntypedFormBuilder;

  beforeEach(async () => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockChangeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);

    await TestBed.configureTestingModule({
      imports: [InfectionPhysicianComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: ChangeDetectorRef, useValue: mockChangeDetectorRef },
        UntypedFormBuilder,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionPhysicianComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionPhysicianComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor initialization', () => {
    describe('proceduresTable configuration', () => {
      it('should initialize proceduresTable with correct column definitions', () => {
        expect(component.proceduresTable).toBeDefined();
        expect(component.proceduresTable.length).toBe(3);
        expect(component.proceduresTable[0].tableHeader.headerName).toBe('Surgery Procedure');
        expect(component.proceduresTable[0].tableHeader.headerCssClass).toBe('col-6');
        expect(component.proceduresTable[0].tableHeader.isMandatory).toBeTrue();
        expect(component.proceduresTable[0].formControl).toBe('Procedure');
        expect(component.proceduresTable[0].rowCssClass).toBe('word-break-all');
      });

      it('should initialize proceduresTable with Attribution column', () => {
        expect(component.proceduresTable[1].tableHeader.headerName).toBe('Attribution');
        expect(component.proceduresTable[1].tableHeader.headerCssClass).toBe('col-2');
        expect(component.proceduresTable[1].formControl).toBe('InfectionAttribution');
      });

      it('should initialize proceduresTable with NHSN column', () => {
        expect(component.proceduresTable[2].tableHeader.headerName).toBe('NHSN');
        expect(component.proceduresTable[2].tableHeader.headerCssClass).toBe('col-2');
        expect(component.proceduresTable[2].formControl).toBe('NnisRiskFactor');
      });

      it('should initialize proceduresParam with correct table parameters', () => {
        expect(component.proceduresParam).toBeDefined();
        expect(component.proceduresParam.cssClass).toBe('color-table');
        expect(component.proceduresParam.id).toBe('Procedures');
        expect(component.proceduresParam.dataKey).toBe('value.FieldID');
        expect(component.proceduresParam.lazy).toBeTrue();
        expect(component.proceduresParam.emptyGridMessage).toBe('No surgery procedures have been added.');
        expect(component.proceduresParam.actionsRowFrozen).toBeFalse();
        expect(component.proceduresParam.actionsButton).toBeTrue();
        expect(component.proceduresParam.addText).toBe('Add Procedure');
        expect(component.proceduresParam.editText).toBe('Surgery Procedure');
        expect(component.proceduresParam.deleteText).toBe('procedure');
        expect(component.proceduresParam.deleteTitle).toBe('procedure?');
        expect(component.proceduresParam.tableHeight).toBe('228px');
        expect(component.proceduresParam.heightPro).toBe('228px');
      });
    });

    describe('encounterTable configuration', () => {
      it('should initialize encounterTable with correct column definitions', () => {
        expect(component.encounterTable).toBeDefined();
        expect(component.encounterTable.length).toBe(3);
        expect(component.encounterTable[0].tableHeader.headerName).toBe('Encounter Procedure');
        expect(component.encounterTable[0].tableHeader.headerCssClass).toBe('col-6');
        expect(component.encounterTable[0].tableHeader.isMandatory).toBeTrue();
        expect(component.encounterTable[0].formControl).toBe('Procedure');
        expect(component.encounterTable[0].rowCssClass).toBe('word-break-all');
      });

      it('should initialize encounterTable with Attribution column', () => {
        expect(component.encounterTable[1].tableHeader.headerName).toBe('Attribution');
        expect(component.encounterTable[1].tableHeader.headerCssClass).toBe('col-2');
        expect(component.encounterTable[1].formControl).toBe('ProcedureAttribution');
      });

      it('should initialize encounterTable with NHSN column', () => {
        expect(component.encounterTable[2].tableHeader.headerName).toBe('NHSN');
        expect(component.encounterTable[2].tableHeader.headerCssClass).toBe('col-2');
        expect(component.encounterTable[2].formControl).toBe('NhsnScore');
      });

      it('should initialize encounterParam with correct table parameters', () => {
        expect(component.encounterParam).toBeDefined();
        expect(component.encounterParam.cssClass).toBe('color-table');
        expect(component.encounterParam.id).toBe('EncounterProcedures');
        expect(component.encounterParam.dataKey).toBe('value.FieldID');
        expect(component.encounterParam.lazy).toBeTrue();
        expect(component.encounterParam.emptyGridMessage).toBe('No encounter procedures have been added.');
        expect(component.encounterParam.actionsRowFrozen).toBeFalse();
        expect(component.encounterParam.actionsButton).toBeTrue();
        expect(component.encounterParam.addText).toBe('Add Procedure');
        expect(component.encounterParam.editText).toBe('Encounter Procedure');
        expect(component.encounterParam.deleteText).toBe('procedure');
        expect(component.encounterParam.deleteTitle).toBe('procedure?');
        expect(component.encounterParam.tableHeight).toBe('228px');
        expect(component.encounterParam.heightPro).toBe('228px');
      });
    });
  });

  describe('input properties', () => {
    it('should have surgeryReadOnly input with default value false', () => {
      expect(component.surgeryReadOnly).toBeFalse();
    });

    it('should have proceduresReadOnly input with default value false', () => {
      expect(component.proceduresReadOnly).toBeFalse();
    });

    it('should have encounterProceduresReadOnly input with default value false', () => {
      expect(component.encounterProceduresReadOnly).toBeFalse();
    });

    it('should have canLink input with default value false', () => {
      expect(component.canLink).toBeFalse();
    });

    it('should have canUnlink input with default value false', () => {
      expect(component.canUnlink).toBeFalse();
    });

    it('should have proceduresExpandedRow input with default values', () => {
      expect(component.proceduresExpandedRow).toBeDefined();
      expect(component.proceduresExpandedRow.ID).toBe(-1);
      expect(component.proceduresExpandedRow.Status).toBeFalse();
    });

    it('should have encounterProceduresExpandedRow input with default values', () => {
      expect(component.encounterProceduresExpandedRow).toBeDefined();
      expect(component.encounterProceduresExpandedRow.ID).toBe(-1);
      expect(component.encounterProceduresExpandedRow.Status).toBeFalse();
    });

    it('should accept custom surgeryReadOnly value', () => {
      component.surgeryReadOnly = true;
      expect(component.surgeryReadOnly).toBeTrue();
    });

    it('should accept custom proceduresReadOnly value', () => {
      component.proceduresReadOnly = true;
      expect(component.proceduresReadOnly).toBeTrue();
    });

    it('should accept custom encounterProceduresReadOnly value', () => {
      component.encounterProceduresReadOnly = true;
      expect(component.encounterProceduresReadOnly).toBeTrue();
    });

    it('should accept custom canLink value', () => {
      component.canLink = true;
      expect(component.canLink).toBeTrue();
    });

    it('should accept custom canUnlink value', () => {
      component.canUnlink = true;
      expect(component.canUnlink).toBeTrue();
    });

    it('should accept custom proceduresExpandedRow values', () => {
      component.proceduresExpandedRow = { ID: 5, Status: true };
      expect(component.proceduresExpandedRow.ID).toBe(5);
      expect(component.proceduresExpandedRow.Status).toBeTrue();
    });

    it('should accept custom encounterProceduresExpandedRow values', () => {
      component.encounterProceduresExpandedRow = { ID: 3, Status: true };
      expect(component.encounterProceduresExpandedRow.ID).toBe(3);
      expect(component.encounterProceduresExpandedRow.Status).toBeTrue();
    });
  });

  describe('output properties', () => {
    it('should have linkSurgery EventEmitter', () => {
      expect(component.linkSurgery).toBeDefined();
      expect(component.linkSurgery.observed).toBeFalse();
    });

    it('should have unlinkSurgery EventEmitter', () => {
      expect(component.unlinkSurgery).toBeDefined();
      expect(component.unlinkSurgery.observed).toBeFalse();
    });

    it('should have nnisInputChanged EventEmitter', () => {
      expect(component.nnisInputChanged).toBeDefined();
      expect(component.nnisInputChanged.observed).toBeFalse();
    });

    it('should have surgeryTimeChanged EventEmitter', () => {
      expect(component.surgeryTimeChanged).toBeDefined();
      expect(component.surgeryTimeChanged.observed).toBeFalse();
    });

    it('should have surgeryDateChanged EventEmitter', () => {
      expect(component.surgeryDateChanged).toBeDefined();
      expect(component.surgeryDateChanged.observed).toBeFalse();
    });

    it('should have surgeryDateFocused EventEmitter', () => {
      expect(component.surgeryDateFocused).toBeDefined();
      expect(component.surgeryDateFocused.observed).toBeFalse();
    });

    it('should have attributionToggled EventEmitter', () => {
      expect(component.attributionToggled).toBeDefined();
      expect(component.attributionToggled.observed).toBeFalse();
    });

    it('should have procedureChanged EventEmitter', () => {
      expect(component.procedureChanged).toBeDefined();
      expect(component.procedureChanged.observed).toBeFalse();
    });
  });

  describe('proceduresForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.proceduresForm).toBeUndefined();
    });

    it('should return the Procedures form array when it exists', () => {
      const proceduresFormArray = fb.array([]);
      component.theForm = fb.group({
        Procedures: proceduresFormArray,
      });

      const result = component.proceduresForm;

      expect(result).toBe(proceduresFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when Procedures control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.proceduresForm;

      expect(result).toBeNull();
    });

    it('should handle Procedures form array with items', () => {
      const proceduresFormArray = fb.array([
        fb.group({
          Procedure: ['Procedure 1'],
          InfectionAttribution: [true],
          NnisRiskFactor: ['Risk Factor 1'],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        Procedures: proceduresFormArray,
      });

      const result = component.proceduresForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('Procedure')?.value).toBe('Procedure 1');
    });
  });

  describe('encounterProceduresForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.encounterProceduresForm).toBeUndefined();
    });

    it('should return the EncounterProcedures form array when it exists', () => {
      const encounterProceduresFormArray = fb.array([]);
      component.theForm = fb.group({
        EncounterProcedures: encounterProceduresFormArray,
      });

      const result = component.encounterProceduresForm;

      expect(result).toBe(encounterProceduresFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when EncounterProcedures control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.encounterProceduresForm;

      expect(result).toBeNull();
    });

    it('should handle EncounterProcedures form array with items', () => {
      const encounterProceduresFormArray = fb.array([
        fb.group({
          Procedure: ['Encounter Procedure 1'],
          ProcedureAttribution: [true],
          NhsnScore: ['Score 1'],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        EncounterProcedures: encounterProceduresFormArray,
      });

      const result = component.encounterProceduresForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('Procedure')?.value).toBe('Encounter Procedure 1');
    });
  });

  describe('validationError', () => {
    it('should return error message for required field', () => {
      const control = fb.control('', [Validators.required]);
      control.markAsTouched();
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });

    it('should return empty string when control is valid', () => {
      const control = fb.control('Valid Value', [Validators.required]);
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBe('');
    });

    it('should return empty string when control has no validators', () => {
      const control = fb.control('');

      const result = component.validationError(control);

      expect(result).toBe('');
    });

    it('should return Invalid field message for null control', () => {
      const result = component.validationError(null);

      expect(result).toBe('Invalid field');
    });

    it('should return error message for invalid control after submitted', () => {
      const control = fb.control('', [Validators.required]);
      component.submittedInvalid = true;
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
    });
  });

  describe('onAttribution', () => {
    it('should emit attributionToggled event with correct parameters for Procedures grid', (done) => {
      const grid = 'Procedures';
      const control = 'InfectionAttribution';
      const index = 2;

      component.attributionToggled.subscribe((emittedValue) => {
        expect(emittedValue.grid).toBe(grid);
        expect(emittedValue.control).toBe(control);
        expect(emittedValue.index).toBe(index);
        done();
      });

      component.onAttribution(grid, control, index);
    });

    it('should emit attributionToggled event with correct parameters for EncounterProcedures grid', (done) => {
      const grid = 'EncounterProcedures';
      const control = 'ProcedureAttribution';
      const index = 5;

      component.attributionToggled.subscribe((emittedValue) => {
        expect(emittedValue.grid).toBe(grid);
        expect(emittedValue.control).toBe(control);
        expect(emittedValue.index).toBe(index);
        done();
      });

      component.onAttribution(grid, control, index);
    });

    it('should trigger change detection after emitting', () => {
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.onAttribution('Procedures', 'InfectionAttribution', 0);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should emit event even with index 0', (done) => {
      component.attributionToggled.subscribe((emittedValue) => {
        expect(emittedValue.index).toBe(0);
        done();
      });

      component.onAttribution('Procedures', 'InfectionAttribution', 0);
    });

    it('should emit event and trigger detection in correct order', () => {
      let emitCalled = false;
      const cdRefSpy = spyOn(component['cdRef'], 'detectChanges');

      component.attributionToggled.subscribe(() => {
        emitCalled = true;
        expect(cdRefSpy).not.toHaveBeenCalled();
      });

      component.onAttribution('Procedures', 'InfectionAttribution', 1);

      expect(emitCalled).toBeTrue();
      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('onProcedure', () => {
    it('should emit procedureChanged event with correct parameters for Procedures grid', (done) => {
      const grid = 'Procedures';
      const index = 3;

      component.procedureChanged.subscribe((emittedValue) => {
        expect(emittedValue.grid).toBe(grid);
        expect(emittedValue.index).toBe(index);
        done();
      });

      component.onProcedure(grid, index);
    });

    it('should emit procedureChanged event with correct parameters for EncounterProcedures grid', (done) => {
      const grid = 'EncounterProcedures';
      const index = 7;

      component.procedureChanged.subscribe((emittedValue) => {
        expect(emittedValue.grid).toBe(grid);
        expect(emittedValue.index).toBe(index);
        done();
      });

      component.onProcedure(grid, index);
    });

    it('should emit event when procedure at index 0 changes', (done) => {
      component.procedureChanged.subscribe((emittedValue) => {
        expect(emittedValue.index).toBe(0);
        done();
      });

      component.onProcedure('Procedures', 0);
    });

    it('should emit multiple times for different grid/index combinations', () => {
      const emittedValues: { grid: string; index: number }[] = [];

      component.procedureChanged.subscribe((value) => {
        emittedValues.push(value);
      });

      component.onProcedure('Procedures', 0);
      component.onProcedure('EncounterProcedures', 1);
      component.onProcedure('Procedures', 2);

      expect(emittedValues.length).toBe(3);
      expect(emittedValues[0]).toEqual({ grid: 'Procedures', index: 0 });
      expect(emittedValues[1]).toEqual({ grid: 'EncounterProcedures', index: 1 });
      expect(emittedValues[2]).toEqual({ grid: 'Procedures', index: 2 });
    });
  });

  describe('rowGroup', () => {
    it('should return form group at specified index', () => {
      const formArray = fb.array([
        fb.group({ field1: ['value1'] }),
        fb.group({ field2: ['value2'] }),
        fb.group({ field3: ['value3'] }),
      ]);

      const result = component.rowGroup(formArray, 1);

      expect(result).toBeInstanceOf(UntypedFormGroup);
      expect(result.get('field2')?.value).toBe('value2');
    });

    it('should return first form group when index is 0', () => {
      const formArray = fb.array([
        fb.group({ field1: ['first'] }),
        fb.group({ field2: ['second'] }),
      ]);

      const result = component.rowGroup(formArray, 0);

      expect(result.get('field1')?.value).toBe('first');
    });

    it('should return last form group when index is at end', () => {
      const formArray = fb.array([
        fb.group({ field1: ['first'] }),
        fb.group({ field2: ['second'] }),
        fb.group({ field3: ['third'] }),
      ]);

      const result = component.rowGroup(formArray, 2);

      expect(result.get('field3')?.value).toBe('third');
    });

    it('should handle form groups with multiple controls', () => {
      const formArray = fb.array([
        fb.group({
          Procedure: ['Surgery 1'],
          InfectionAttribution: [true],
          NnisRiskFactor: ['High'],
          FieldID: [1],
        }),
      ]);

      const result = component.rowGroup(formArray, 0);

      expect(result.get('Procedure')?.value).toBe('Surgery 1');
      expect(result.get('InfectionAttribution')?.value).toBeTrue();
      expect(result.get('NnisRiskFactor')?.value).toBe('High');
      expect(result.get('FieldID')?.value).toBe(1);
    });
  });

  describe('ngOnInit', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should be called during component initialization', () => {
      // Spy on the prototype before creating the component
      const ngOnInitSpy = spyOn(InfectionPhysicianComponent.prototype, 'ngOnInit').and.callThrough();

      // Create a fresh component to test ngOnInit is called
      const freshFixture = TestBed.createComponent(InfectionPhysicianComponent);

      freshFixture.detectChanges();

      expect(ngOnInitSpy).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should call parent ngOnDestroy', () => {
      const parentDestroySpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');

      component.ngOnDestroy();

      expect(parentDestroySpy).toHaveBeenCalled();
    });
  });

  describe('integration with form arrays', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Procedures: fb.array([
          fb.group({
            Procedure: ['Surgery Procedure 1', Validators.required],
            InfectionAttribution: [true],
            NnisRiskFactor: ['High Risk'],
            FieldID: [1],
          }),
          fb.group({
            Procedure: ['Surgery Procedure 2', Validators.required],
            InfectionAttribution: [false],
            NnisRiskFactor: ['Low Risk'],
            FieldID: [2],
          }),
        ]),
        EncounterProcedures: fb.array([
          fb.group({
            Procedure: ['Encounter Procedure A', Validators.required],
            ProcedureAttribution: [true],
            NhsnScore: ['Score A'],
            FieldID: [1],
          }),
        ]),
      });
    });

    it('should access multiple procedure records', () => {
      const proceduresForm = component.proceduresForm;

      expect(proceduresForm.length).toBe(2);
      expect(proceduresForm.at(0).get('Procedure')?.value).toBe('Surgery Procedure 1');
      expect(proceduresForm.at(1).get('Procedure')?.value).toBe('Surgery Procedure 2');
    });

    it('should access multiple encounter procedure records', () => {
      const encounterProceduresForm = component.encounterProceduresForm;

      expect(encounterProceduresForm.length).toBe(1);
      expect(encounterProceduresForm.at(0).get('Procedure')?.value).toBe('Encounter Procedure A');
      expect(encounterProceduresForm.at(0).get('NhsnScore')?.value).toBe('Score A');
    });

    it('should detect validation errors in procedures form', () => {
      const proceduresForm = component.proceduresForm;
      const firstProcedure = proceduresForm.at(0);
      firstProcedure.get('Procedure')?.setValue('');
      firstProcedure.get('Procedure')?.markAsTouched();
      firstProcedure.get('Procedure')?.updateValueAndValidity();

      const error = component.validationError(firstProcedure.get('Procedure'));

      expect(error).toBeTruthy();
    });

    it('should detect validation errors in encounter procedures form', () => {
      const encounterProceduresForm = component.encounterProceduresForm;
      const firstEncounterProcedure = encounterProceduresForm.at(0);
      firstEncounterProcedure.get('Procedure')?.setValue('');
      firstEncounterProcedure.get('Procedure')?.markAsTouched();
      firstEncounterProcedure.get('Procedure')?.updateValueAndValidity();

      const error = component.validationError(firstEncounterProcedure.get('Procedure'));

      expect(error).toBeTruthy();
    });

    it('should use rowGroup to access procedures', () => {
      const proceduresForm = component.proceduresForm;
      const firstRow = component.rowGroup(proceduresForm, 0);
      const secondRow = component.rowGroup(proceduresForm, 1);

      expect(firstRow.get('Procedure')?.value).toBe('Surgery Procedure 1');
      expect(secondRow.get('Procedure')?.value).toBe('Surgery Procedure 2');
    });

    it('should use rowGroup to access encounter procedures', () => {
      const encounterProceduresForm = component.encounterProceduresForm;
      const firstRow = component.rowGroup(encounterProceduresForm, 0);

      expect(firstRow.get('Procedure')?.value).toBe('Encounter Procedure A');
      expect(firstRow.get('ProcedureAttribution')?.value).toBeTrue();
    });
  });

  describe('read-only states', () => {
    it('should respect surgeryReadOnly flag', () => {
      component.surgeryReadOnly = true;
      expect(component.surgeryReadOnly).toBeTrue();
    });

    it('should respect proceduresReadOnly flag', () => {
      component.proceduresReadOnly = true;
      expect(component.proceduresReadOnly).toBeTrue();
    });

    it('should respect encounterProceduresReadOnly flag', () => {
      component.encounterProceduresReadOnly = true;
      expect(component.encounterProceduresReadOnly).toBeTrue();
    });

    it('should allow all flags to be true simultaneously', () => {
      component.surgeryReadOnly = true;
      component.proceduresReadOnly = true;
      component.encounterProceduresReadOnly = true;

      expect(component.surgeryReadOnly).toBeTrue();
      expect(component.proceduresReadOnly).toBeTrue();
      expect(component.encounterProceduresReadOnly).toBeTrue();
    });
  });

  describe('link/unlink states', () => {
    it('should respect canLink flag when false', () => {
      component.canLink = false;
      expect(component.canLink).toBeFalse();
    });

    it('should respect canLink flag when true', () => {
      component.canLink = true;
      expect(component.canLink).toBeTrue();
    });

    it('should respect canUnlink flag when false', () => {
      component.canUnlink = false;
      expect(component.canUnlink).toBeFalse();
    });

    it('should respect canUnlink flag when true', () => {
      component.canUnlink = true;
      expect(component.canUnlink).toBeTrue();
    });

    it('should handle exclusive link/unlink states', () => {
      component.canLink = true;
      component.canUnlink = false;

      expect(component.canLink).toBeTrue();
      expect(component.canUnlink).toBeFalse();

      component.canLink = false;
      component.canUnlink = true;

      expect(component.canLink).toBeFalse();
      expect(component.canUnlink).toBeTrue();
    });
  });

  describe('isInquiry mode', () => {
    it('should respect isInquiry flag', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should default isInquiry to false', () => {
      expect(component.isInquiry).toBeFalsy();
    });
  });

  describe('table configuration immutability', () => {
    it('should not share proceduresTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPhysicianComponent);
      const component2 = fixture2.componentInstance;

      expect(component.proceduresTable).not.toBe(component2.proceduresTable);
    });

    it('should not share encounterTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPhysicianComponent);
      const component2 = fixture2.componentInstance;

      expect(component.encounterTable).not.toBe(component2.encounterTable);
    });

    it('should not share proceduresParam reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPhysicianComponent);
      const component2 = fixture2.componentInstance;

      expect(component.proceduresParam).not.toBe(component2.proceduresParam);
    });

    it('should not share encounterParam reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionPhysicianComponent);
      const component2 = fixture2.componentInstance;

      expect(component.encounterParam).not.toBe(component2.encounterParam);
    });
  });

  describe('event emission workflows', () => {
    it('should support complete attribution workflow', (done) => {
      const emissions: any[] = [];

      component.attributionToggled.subscribe((value) => {
        emissions.push({ event: 'attribution', value });
        if (emissions.length === 3) {
          expect(emissions[0].value.grid).toBe('Procedures');
          expect(emissions[1].value.grid).toBe('EncounterProcedures');
          expect(emissions[2].value.grid).toBe('Procedures');
          done();
        }
      });

      component.onAttribution('Procedures', 'InfectionAttribution', 0);
      component.onAttribution('EncounterProcedures', 'ProcedureAttribution', 1);
      component.onAttribution('Procedures', 'InfectionAttribution', 2);
    });

    it('should support complete procedure change workflow', (done) => {
      const emissions: any[] = [];

      component.procedureChanged.subscribe((value) => {
        emissions.push(value);
        if (emissions.length === 2) {
          expect(emissions[0].grid).toBe('Procedures');
          expect(emissions[0].index).toBe(0);
          expect(emissions[1].grid).toBe('EncounterProcedures');
          expect(emissions[1].index).toBe(1);
          done();
        }
      });

      component.onProcedure('Procedures', 0);
      component.onProcedure('EncounterProcedures', 1);
    });

    it('should emit attribution and procedure events independently', () => {
      const attributionEmissions: any[] = [];
      const procedureEmissions: any[] = [];

      component.attributionToggled.subscribe((value) => attributionEmissions.push(value));
      component.procedureChanged.subscribe((value) => procedureEmissions.push(value));

      component.onAttribution('Procedures', 'InfectionAttribution', 0);
      component.onProcedure('Procedures', 0);
      component.onAttribution('EncounterProcedures', 'ProcedureAttribution', 1);
      component.onProcedure('EncounterProcedures', 1);

      expect(attributionEmissions.length).toBe(2);
      expect(procedureEmissions.length).toBe(2);
    });
  });

  describe('expanded row states', () => {
    it('should manage proceduresExpandedRow state independently', () => {
      component.proceduresExpandedRow = { ID: 0, Status: true };
      expect(component.proceduresExpandedRow.Status).toBeTrue();

      component.proceduresExpandedRow = { ID: 0, Status: false };
      expect(component.proceduresExpandedRow.Status).toBeFalse();
    });

    it('should manage encounterProceduresExpandedRow state independently', () => {
      component.encounterProceduresExpandedRow = { ID: 1, Status: true };
      expect(component.encounterProceduresExpandedRow.Status).toBeTrue();

      component.encounterProceduresExpandedRow = { ID: 1, Status: false };
      expect(component.encounterProceduresExpandedRow.Status).toBeFalse();
    });

    it('should allow both grids to have expanded rows simultaneously', () => {
      component.proceduresExpandedRow = { ID: 2, Status: true };
      component.encounterProceduresExpandedRow = { ID: 3, Status: true };

      expect(component.proceduresExpandedRow.ID).toBe(2);
      expect(component.proceduresExpandedRow.Status).toBeTrue();
      expect(component.encounterProceduresExpandedRow.ID).toBe(3);
      expect(component.encounterProceduresExpandedRow.Status).toBeTrue();
    });
  });
});
