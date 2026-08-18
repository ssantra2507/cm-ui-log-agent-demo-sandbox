import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import {
  AbstractControl,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { InfectionPhysicianComponent } from './physician.component';

describe('InfectionPhysicianComponent', () => {
  let component: InfectionPhysicianComponent;
  let fixture: ComponentFixture<InfectionPhysicianComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let fb: UntypedFormBuilder;
  let cdRefSpy: jasmine.Spy;

  beforeEach(async () => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);

    await TestBed.configureTestingModule({
      imports: [InfectionPhysicianComponent, ReactiveFormsModule],
      providers: [{ provide: BsModalService, useValue: mockModalService }, UntypedFormBuilder],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionPhysicianComponent, {
        set: {
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionPhysicianComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);

    cdRefSpy = spyOn(component['cdRef'], 'detectChanges');
  });

  describe('component creation', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });
  });

  describe('input signals', () => {
    it('should initialize all inputs with false', () => {
      expect(component.surgeryReadOnly()).toBeFalse();
      expect(component.proceduresReadOnly()).toBeFalse();
      expect(component.encounterProceduresReadOnly()).toBeFalse();
      expect(component.canLink()).toBeFalse();
      expect(component.canUnlink()).toBeFalse();
    });

    it('should update surgeryReadOnly', () => {
      fixture.componentRef.setInput('surgeryReadOnly', true);

      expect(component.surgeryReadOnly()).toBeTrue();
    });

    it('should update proceduresReadOnly', () => {
      fixture.componentRef.setInput('proceduresReadOnly', true);

      expect(component.proceduresReadOnly()).toBeTrue();
    });

    it('should update encounterProceduresReadOnly', () => {
      fixture.componentRef.setInput('encounterProceduresReadOnly', true);

      expect(component.encounterProceduresReadOnly()).toBeTrue();
    });

    it('should update canLink', () => {
      fixture.componentRef.setInput('canLink', true);

      expect(component.canLink()).toBeTrue();
    });

    it('should update canUnlink', () => {
      fixture.componentRef.setInput('canUnlink', true);

      expect(component.canUnlink()).toBeTrue();
    });
  });

  describe('outputs', () => {
    it('should initialize linkSurgery output', () => {
      expect(component.linkSurgery).toBeDefined();
    });

    it('should initialize unlinkSurgery output', () => {
      expect(component.unlinkSurgery).toBeDefined();
    });

    it('should initialize nnisInputChanged output', () => {
      expect(component.nnisInputChanged).toBeDefined();
    });

    it('should initialize surgeryTimeChanged output', () => {
      expect(component.surgeryTimeChanged).toBeDefined();
    });

    it('should initialize surgeryDateChanged output', () => {
      expect(component.surgeryDateChanged).toBeDefined();
    });

    it('should initialize surgeryDateFocused output', () => {
      expect(component.surgeryDateFocused).toBeDefined();
    });

    it('should initialize attributionToggled output', () => {
      expect(component.attributionToggled).toBeDefined();
    });

    it('should initialize procedureChanged output', () => {
      expect(component.procedureChanged).toBeDefined();
    });

    it('should initialize deleteRow output', () => {
      expect(component.deleteRow).toBeDefined();
    });
  });

  describe('proceduresForm', () => {
    it('should return undefined when theForm is null', () => {
      component.theForm = null;

      expect(component.proceduresForm).toBeUndefined();
    });

    it('should return Procedures form array when it exists', () => {
      const procedures = fb.array([]);

      component.theForm = fb.group({
        Procedures: procedures,
      });

      expect(component.proceduresForm).toBe(procedures);
    });

    it('should return null when Procedures control does not exist', () => {
      component.theForm = fb.group({});

      expect(component.proceduresForm).toBeNull();
    });

    it('should return Procedures form array with controls', () => {
      const procedures = fb.array([
        fb.group({
          Procedure: ['Procedure 1'],
          InfectionAttribution: [true],
          NnisRiskFactor: ['High'],
        }),
      ]);

      component.theForm = fb.group({
        Procedures: procedures,
      });

      const result = component.proceduresForm;

      expect(result).toBeInstanceOf(UntypedFormArray);
      expect(result.length).toBe(1);
      expect(result.at(0).get('Procedure')?.value).toBe('Procedure 1');
      expect(result.at(0).get('InfectionAttribution')?.value).toBeTrue();
      expect(result.at(0).get('NnisRiskFactor')?.value).toBe('High');
    });
  });

  describe('encounterProceduresForm', () => {
    it('should return undefined when theForm is null', () => {
      component.theForm = null;

      expect(component.encounterProceduresForm).toBeUndefined();
    });

    it('should return EncounterProcedures form array when it exists', () => {
      const encounterProcedures = fb.array([]);

      component.theForm = fb.group({
        EncounterProcedures: encounterProcedures,
      });

      expect(component.encounterProceduresForm).toBe(encounterProcedures);
    });

    it('should return null when EncounterProcedures control does not exist', () => {
      component.theForm = fb.group({});

      expect(component.encounterProceduresForm).toBeNull();
    });

    it('should return EncounterProcedures form array with controls', () => {
      const encounterProcedures = fb.array([
        fb.group({
          Procedure: ['Encounter Procedure 1'],
          ProcedureAttribution: [true],
          NhsnScore: ['Score 1'],
        }),
      ]);

      component.theForm = fb.group({
        EncounterProcedures: encounterProcedures,
      });

      const result = component.encounterProceduresForm;

      expect(result).toBeInstanceOf(UntypedFormArray);
      expect(result.length).toBe(1);
      expect(result.at(0).get('Procedure')?.value).toBe('Encounter Procedure 1');
      expect(result.at(0).get('ProcedureAttribution')?.value).toBeTrue();
      expect(result.at(0).get('NhsnScore')?.value).toBe('Score 1');
    });
  });

  describe('validationError', () => {
    it('should return validation error for invalid required control', () => {
      const control = fb.control('', Validators.required);

      control.markAsTouched();
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });

    it('should return empty string for valid control', () => {
      const control = fb.control('Valid value', Validators.required);

      control.updateValueAndValidity();

      expect(component.validationError(control)).toBe('');
    });

    it('should return empty string for control without validators', () => {
      const control = fb.control('');

      expect(component.validationError(control)).toBe('');
    });

    it('should handle null control', () => {
      const result = component.validationError(null as unknown as AbstractControl);

      expect(result).toBe('Invalid field');
    });

    it('should return validation error when form was submitted', () => {
      const control = fb.control('', Validators.required);

      component.submittedInvalid = true;
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeTruthy();
    });
  });

  describe('onAttribution', () => {
    it('should emit attributionToggled with correct values', () => {
      const emittedValues: unknown[] = [];

      component.attributionToggled.subscribe((value) => {
        emittedValues.push(value);
      });

      component.onAttribution('Procedures', 'InfectionAttribution', 2);

      expect(emittedValues).toEqual([
        {
          grid: 'Procedures',
          control: 'InfectionAttribution',
          index: 2,
        },
      ]);
    });

    it('should work for EncounterProcedures', () => {
      let emittedValue:
        | {
            grid: string;
            control: string;
            index: number;
          }
        | undefined;

      component.attributionToggled.subscribe((value) => {
        emittedValue = value;
      });

      component.onAttribution('EncounterProcedures', 'ProcedureAttribution', 5);

      expect(emittedValue).toEqual({
        grid: 'EncounterProcedures',
        control: 'ProcedureAttribution',
        index: 5,
      });
    });

    it('should call detectChanges after emitting', () => {
      component.onAttribution('Procedures', 'InfectionAttribution', 0);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should emit before detectChanges', () => {
      component.attributionToggled.subscribe(() => {
        expect(cdRefSpy).not.toHaveBeenCalled();
      });

      component.onAttribution('Procedures', 'InfectionAttribution', 0);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('onProcedure', () => {
    it('should emit procedureChanged with correct values', () => {
      let emittedValue:
        | {
            grid: string;
            index: number;
          }
        | undefined;

      component.procedureChanged.subscribe((value) => {
        emittedValue = value;
      });

      component.onProcedure('Procedures', 3);

      expect(emittedValue).toEqual({
        grid: 'Procedures',
        index: 3,
      });
    });

    it('should work for EncounterProcedures', () => {
      let emittedValue:
        | {
            grid: string;
            index: number;
          }
        | undefined;

      component.procedureChanged.subscribe((value) => {
        emittedValue = value;
      });

      component.onProcedure('EncounterProcedures', 7);

      expect(emittedValue).toEqual({
        grid: 'EncounterProcedures',
        index: 7,
      });
    });

    it('should support index zero', () => {
      let emittedValue:
        | {
            grid: string;
            index: number;
          }
        | undefined;

      component.procedureChanged.subscribe((value) => {
        emittedValue = value;
      });

      component.onProcedure('Procedures', 0);

      expect(emittedValue).toEqual({
        grid: 'Procedures',
        index: 0,
      });
    });
  });

  describe('rowGroup', () => {
    it('should return the form group at the requested index', () => {
      const formArray = fb.array([
        fb.group({
          Procedure: ['First'],
        }),
        fb.group({
          Procedure: ['Second'],
        }),
      ]);

      const result = component.rowGroup(formArray, 1);

      expect(result).toBeInstanceOf(UntypedFormGroup);
      expect(result.get('Procedure')?.value).toBe('Second');
    });

    it('should return first row for index zero', () => {
      const formArray = fb.array([
        fb.group({
          Procedure: ['First'],
        }),
      ]);

      const result = component.rowGroup(formArray, 0);

      expect(result.get('Procedure')?.value).toBe('First');
    });

    it('should preserve all controls in the row group', () => {
      const formArray = fb.array([
        fb.group({
          Procedure: ['Surgery'],
          InfectionAttribution: [true],
          NnisRiskFactor: ['High'],
          FieldID: [10],
        }),
      ]);

      const result = component.rowGroup(formArray, 0);

      expect(result.get('Procedure')?.value).toBe('Surgery');
      expect(result.get('InfectionAttribution')?.value).toBeTrue();
      expect(result.get('NnisRiskFactor')?.value).toBe('High');
      expect(result.get('FieldID')?.value).toBe(10);
    });
  });

  describe('deleteRowAction', () => {
    beforeEach(() => {
      component.theForm = fb.group({
        Procedures: fb.array([
          fb.group({
            Procedure: ['Surgery 1'],
          }),
          fb.group({
            Procedure: ['Surgery 2'],
          }),
        ]),
        EncounterProcedures: fb.array([
          fb.group({
            Procedure: ['Encounter 1'],
          }),
          fb.group({
            Procedure: ['Encounter 2'],
          }),
        ]),
      });
    });

    it('should remove row from Procedures', () => {
      component.deleteRowAction('Procedures', 0);

      expect(component.proceduresForm.length).toBe(1);
      expect(component.proceduresForm.at(0).get('Procedure')?.value).toBe('Surgery 2');
    });

    it('should remove row from EncounterProcedures', () => {
      component.deleteRowAction('EncounterProcedures', 0);

      expect(component.encounterProceduresForm.length).toBe(1);
      expect(component.encounterProceduresForm.at(0).get('Procedure')?.value).toBe('Encounter 2');
    });

    it('should emit deleteRow for Procedures', () => {
      let emittedValue:
        | {
            grid: string;
            index: number;
          }
        | undefined;

      component.deleteRow.subscribe((value) => {
        emittedValue = value;
      });

      component.deleteRowAction('Procedures', 1);

      expect(emittedValue).toEqual({
        grid: 'Procedures',
        index: 1,
      });
    });

    it('should emit deleteRow for EncounterProcedures', () => {
      let emittedValue:
        | {
            grid: string;
            index: number;
          }
        | undefined;

      component.deleteRow.subscribe((value) => {
        emittedValue = value;
      });

      component.deleteRowAction('EncounterProcedures', 1);

      expect(emittedValue).toEqual({
        grid: 'EncounterProcedures',
        index: 1,
      });
    });

    it('should handle an unknown grid without removing a row', () => {
      const proceduresLength = component.proceduresForm.length;
      const encounterLength = component.encounterProceduresForm.length;

      let emittedValue:
        | {
            grid: string;
            index: number;
          }
        | undefined;

      component.deleteRow.subscribe((value) => {
        emittedValue = value;
      });

      component.deleteRowAction('UnknownGrid', 0);

      expect(component.proceduresForm.length).toBe(proceduresLength);
      expect(component.encounterProceduresForm.length).toBe(encounterLength);

      expect(emittedValue).toEqual({
        grid: 'UnknownGrid',
        index: 0,
      });
    });

    it('should call detectChanges after deleting Procedures row', () => {
      component.deleteRowAction('Procedures', 0);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should call detectChanges after deleting EncounterProcedures row', () => {
      component.deleteRowAction('EncounterProcedures', 0);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should call detectChanges even for an unknown grid', () => {
      component.deleteRowAction('UnknownGrid', 0);

      expect(cdRefSpy).toHaveBeenCalledTimes(1);
    });

    it('should remove the correct row when deleting a non-zero index', () => {
      component.deleteRowAction('Procedures', 1);

      expect(component.proceduresForm.length).toBe(1);
      expect(component.proceduresForm.at(0).get('Procedure')?.value).toBe('Surgery 1');
    });
  });
});
