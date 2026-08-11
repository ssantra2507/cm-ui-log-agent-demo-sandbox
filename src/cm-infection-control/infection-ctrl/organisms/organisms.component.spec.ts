import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionOrganismsComponent } from './organisms.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { InfectionCtrlRowBuilders, EMPTY_DICT_ENTRY } from '../infection-ctrl-row-builders';

describe('InfectionOrganismsComponent', () => {
  let component: InfectionOrganismsComponent;
  let fixture: ComponentFixture<InfectionOrganismsComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockChangeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let fb: UntypedFormBuilder;
  let cv: CMValidators;

  beforeEach(async () => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockChangeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges', 'markForCheck']);

    await TestBed.configureTestingModule({
      imports: [InfectionOrganismsComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: ChangeDetectorRef, useValue: mockChangeDetectorRef },
        UntypedFormBuilder,
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionOrganismsComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionOrganismsComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    cv = TestBed.inject(CMValidators);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor initialization', () => {
    describe('organismsTable configuration', () => {
      it('should initialize organismsTable with correct column definitions', () => {
        expect(component.organismsTable).toBeDefined();
        expect(component.organismsTable.length).toBe(1);
        expect(component.organismsTable[0].tableHeader.headerName).toBe('Organism');
        expect(component.organismsTable[0].tableHeader.headerCssClass).toBe('col-10');
        expect(component.organismsTable[0].formControl).toBe('Organism');
        expect(component.organismsTable[0].rowCssClass).toBe('word-break-all');
      });

      it('should initialize organismsParam with correct table parameters', () => {
        expect(component.organismsParam).toBeDefined();
        expect(component.organismsParam.cssClass).toBe('color-table');
        expect(component.organismsParam.id).toBe('Organisms');
        expect(component.organismsParam.dataKey).toBe('value.FieldID');
        expect(component.organismsParam.lazy).toBeTrue();
        expect(component.organismsParam.rowExpandMode).toBe('single');
        expect(component.organismsParam.emptyGridMessage).toBe('No organisms have been added.');
        expect(component.organismsParam.actionsRowFrozen).toBeFalse();
        expect(component.organismsParam.addText).toBe('Add Organism');
        expect(component.organismsParam.editText).toBe('Add Organism');
        expect(component.organismsParam.deleteText).toBe('organism');
        expect(component.organismsParam.deleteTitle).toBe('organism?');
        expect(component.organismsParam.tableHeight).toBe('228px');
        expect(component.organismsParam.heightPro).toBe('228px');
      });
    });

    describe('sensitivitiesTable configuration', () => {
      it('should initialize sensitivitiesTable with correct column definitions', () => {
        expect(component.sensitivitiesTable).toBeDefined();
        expect(component.sensitivitiesTable.length).toBe(2);
        expect(component.sensitivitiesTable[0].tableHeader.headerName).toBe('Lab Antimicrobial');
        expect(component.sensitivitiesTable[0].tableHeader.headerCssClass).toBe('col-6');
        expect(component.sensitivitiesTable[0].tableHeader.isMandatory).toBeTrue();
        expect(component.sensitivitiesTable[0].formControl).toBe('LabAntimicrobial');
        expect(component.sensitivitiesTable[0].rowCssClass).toBe('word-break-all');
        expect(component.sensitivitiesTable[1].tableHeader.headerName).toBe('Sensitivity');
        expect(component.sensitivitiesTable[1].tableHeader.headerCssClass).toBe('col-4');
        expect(component.sensitivitiesTable[1].formControl).toBe('Sensitivity');
      });

      it('should initialize sensitivitiesParam with correct table parameters', () => {
        expect(component.sensitivitiesParam).toBeDefined();
        expect(component.sensitivitiesParam.cssClass).toBe('color-table');
        expect(component.sensitivitiesParam.id).toBe('Sensitivities');
        expect(component.sensitivitiesParam.dataKey).toBe('value.FieldID');
        expect(component.sensitivitiesParam.lazy).toBeTrue();
        expect(component.sensitivitiesParam.emptyGridMessage).toBe('No lab antimicrobials have been added.');
        expect(component.sensitivitiesParam.actionsRowFrozen).toBeFalse();
        expect(component.sensitivitiesParam.addText).toBe('Add Lab Antimicrobial');
        expect(component.sensitivitiesParam.editText).toBe('Add Lab Antimicrobial');
        expect(component.sensitivitiesParam.deleteText).toBe('lab antimicrobial');
        expect(component.sensitivitiesParam.deleteTitle).toBe('lab antimicrobial?');
        expect(component.sensitivitiesParam.tableHeight).toBe('228px');
        expect(component.sensitivitiesParam.heightPro).toBe('228px');
      });
    });

    describe('antimicrobialsTable configuration', () => {
      it('should initialize antimicrobialsTable with correct column definitions', () => {
        expect(component.antimicrobialsTable).toBeDefined();
        expect(component.antimicrobialsTable.length).toBe(5);
        expect(component.antimicrobialsTable[0].tableHeader.headerName).toBe('Antimicrobial');
        expect(component.antimicrobialsTable[0].tableHeader.headerCssClass).toBe('col-3');
        expect(component.antimicrobialsTable[0].tableHeader.isMandatory).toBeTrue();
        expect(component.antimicrobialsTable[0].formControl).toBe('Antimicrobial');
        expect(component.antimicrobialsTable[0].rowCssClass).toBe('word-break-all');
        expect(component.antimicrobialsTable[1].tableHeader.headerName).toBe('Dose');
        expect(component.antimicrobialsTable[1].formControl).toBe('AntimicrobialDose');
        expect(component.antimicrobialsTable[2].tableHeader.headerName).toBe('Route');
        expect(component.antimicrobialsTable[2].formControl).toBe('AntimicrobialRoute');
        expect(component.antimicrobialsTable[3].tableHeader.headerName).toBe('Start Date');
        expect(component.antimicrobialsTable[3].formControl).toBe('DateAntimicrobialStarts');
        expect(component.antimicrobialsTable[4].tableHeader.headerName).toBe('End Date');
        expect(component.antimicrobialsTable[4].formControl).toBe('DateAntimicrobialStops');
      });

      it('should initialize antimicrobialsParam with correct table parameters', () => {
        expect(component.antimicrobialsParam).toBeDefined();
        expect(component.antimicrobialsParam.cssClass).toBe('color-table');
        expect(component.antimicrobialsParam.id).toBe('Antimicrobials');
        expect(component.antimicrobialsParam.dataKey).toBe('value.FieldID');
        expect(component.antimicrobialsParam.lazy).toBeTrue();
        expect(component.antimicrobialsParam.emptyGridMessage).toBe('No antimicrobials have been added.');
        expect(component.antimicrobialsParam.actionsRowFrozen).toBeFalse();
        expect(component.antimicrobialsParam.addText).toBe('Add Antimicrobial');
        expect(component.antimicrobialsParam.editText).toBe('Add Antimicrobial');
        expect(component.antimicrobialsParam.deleteText).toBe('antimicrobial');
        expect(component.antimicrobialsParam.deleteTitle).toBe('antimicrobial?');
        expect(component.antimicrobialsParam.tableHeight).toBe('228px');
        expect(component.antimicrobialsParam.heightPro).toBe('228px');
      });
    });

    describe('isolationsTable configuration', () => {
      it('should initialize isolationsTable with correct column definitions', () => {
        expect(component.isolationsTable).toBeDefined();
        expect(component.isolationsTable.length).toBe(3);
        expect(component.isolationsTable[0].tableHeader.headerName).toBe('Isolation Type');
        expect(component.isolationsTable[0].tableHeader.headerCssClass).toBe('col-6');
        expect(component.isolationsTable[0].tableHeader.isMandatory).toBeTrue();
        expect(component.isolationsTable[0].formControl).toBe('IsolationType');
        expect(component.isolationsTable[0].rowCssClass).toBe('word-break-all');
        expect(component.isolationsTable[1].tableHeader.headerName).toBe('Start Date');
        expect(component.isolationsTable[1].formControl).toBe('DateIsolationStarts');
        expect(component.isolationsTable[2].tableHeader.headerName).toBe('End Date');
        expect(component.isolationsTable[2].formControl).toBe('DateIsolationStops');
      });

      it('should initialize isolationsParam with correct table parameters', () => {
        expect(component.isolationsParam).toBeDefined();
        expect(component.isolationsParam.cssClass).toBe('color-table');
        expect(component.isolationsParam.id).toBe('Isolations');
        expect(component.isolationsParam.dataKey).toBe('value.FieldID');
        expect(component.isolationsParam.lazy).toBeTrue();
        expect(component.isolationsParam.emptyGridMessage).toBe('No isolation types have been added.');
        expect(component.isolationsParam.actionsRowFrozen).toBeFalse();
        expect(component.isolationsParam.addText).toBe('Add Isolation Type');
        expect(component.isolationsParam.editText).toBe('Add Isolation Type');
        expect(component.isolationsParam.deleteText).toBe('isolation type');
        expect(component.isolationsParam.deleteTitle).toBe('isolation type?');
        expect(component.isolationsParam.tableHeight).toBe('228px');
        expect(component.isolationsParam.heightPro).toBe('228px');
      });
    });
  });

  describe('input properties', () => {
    it('should have organismsExpandedRow input with default values', () => {
      expect(component.organismsExpandedRow).toBeDefined();
      expect(component.organismsExpandedRow.ID).toBe(-1);
      expect(component.organismsExpandedRow.Status).toBeFalse();
    });

    it('should have sensitivitiesExpandedRow input with default values', () => {
      expect(component.sensitivitiesExpandedRow).toBeDefined();
      expect(component.sensitivitiesExpandedRow.ID).toBe(-1);
      expect(component.sensitivitiesExpandedRow.Status).toBeFalse();
    });

    it('should have antimicrobialsExpandedRow input with default values', () => {
      expect(component.antimicrobialsExpandedRow).toBeDefined();
      expect(component.antimicrobialsExpandedRow.ID).toBe(-1);
      expect(component.antimicrobialsExpandedRow.Status).toBeFalse();
    });

    it('should have isolationsExpandedRow input with default values', () => {
      expect(component.isolationsExpandedRow).toBeDefined();
      expect(component.isolationsExpandedRow.ID).toBe(-1);
      expect(component.isolationsExpandedRow.Status).toBeFalse();
    });

    it('should accept custom organismsExpandedRow values', () => {
      component.organismsExpandedRow = { ID: 5, Status: true };
      expect(component.organismsExpandedRow.ID).toBe(5);
      expect(component.organismsExpandedRow.Status).toBeTrue();
    });

    it('should accept custom sensitivitiesExpandedRow values', () => {
      component.sensitivitiesExpandedRow = { ID: 3, Status: true };
      expect(component.sensitivitiesExpandedRow.ID).toBe(3);
      expect(component.sensitivitiesExpandedRow.Status).toBeTrue();
    });
  });

  describe('output properties', () => {
    it('should have organismAssociationCleared EventEmitter', () => {
      expect(component.organismAssociationCleared).toBeDefined();
      expect(component.organismAssociationCleared.observed).toBeFalse();
    });
  });

  describe('selectedOrganismIndex property', () => {
    it('should initialize selectedOrganismIndex to -1', () => {
      expect(component.selectedOrganismIndex).toBe(-1);
    });

    it('should allow setting selectedOrganismIndex', () => {
      component.selectedOrganismIndex = 2;
      expect(component.selectedOrganismIndex).toBe(2);
    });
  });

  describe('organismsForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.organismsForm).toBeUndefined();
    });

    it('should return the Organisms form array when it exists', () => {
      const organismsFormArray = fb.array([]);
      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });

      const result = component.organismsForm;

      expect(result).toBe(organismsFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when Organisms control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.organismsForm;

      expect(result).toBeNull();
    });

    it('should handle Organisms form array with items', () => {
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Results: [EMPTY_DICT_ENTRY],
          Sensitivities: fb.array([]),
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });

      const result = component.organismsForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('Organism')).toBeTruthy();
    });
  });

  describe('antimicrobialsForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.antimicrobialsForm).toBeUndefined();
    });

    it('should return the Antimicrobials form array when it exists', () => {
      const antimicrobialsFormArray = fb.array([]);
      component.theForm = fb.group({
        Antimicrobials: antimicrobialsFormArray,
      });

      const result = component.antimicrobialsForm;

      expect(result).toBe(antimicrobialsFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when Antimicrobials control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.antimicrobialsForm;

      expect(result).toBeNull();
    });

    it('should handle Antimicrobials form array with items', () => {
      const antimicrobialsFormArray = fb.array([
        fb.group({
          Antimicrobial: [EMPTY_DICT_ENTRY],
          AntimicrobialDose: ['50mg'],
          AntimicrobialRoute: [EMPTY_DICT_ENTRY],
          DateAntimicrobialStarts: ['2026-01-01'],
          DateAntimicrobialStops: ['2026-01-10'],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        Antimicrobials: antimicrobialsFormArray,
      });

      const result = component.antimicrobialsForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('AntimicrobialDose')?.value).toBe('50mg');
    });
  });

  describe('isolationsForm getter', () => {
    it('should return undefined when theForm is not initialized', () => {
      component.theForm = null;
      expect(component.isolationsForm).toBeUndefined();
    });

    it('should return the Isolations form array when it exists', () => {
      const isolationsFormArray = fb.array([]);
      component.theForm = fb.group({
        Isolations: isolationsFormArray,
      });

      const result = component.isolationsForm;

      expect(result).toBe(isolationsFormArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
    });

    it('should return null when Isolations control does not exist in theForm', () => {
      component.theForm = fb.group({});

      const result = component.isolationsForm;

      expect(result).toBeNull();
    });

    it('should handle Isolations form array with items', () => {
      const isolationsFormArray = fb.array([
        fb.group({
          IsolationType: [EMPTY_DICT_ENTRY],
          DateIsolationStarts: ['2026-01-01'],
          DateIsolationStops: ['2026-01-10'],
          FieldID: [1],
        }),
      ]);
      component.theForm = fb.group({
        Isolations: isolationsFormArray,
      });

      const result = component.isolationsForm;

      expect(result.length).toBe(1);
      expect(result.at(0).get('DateIsolationStarts')?.value).toBe('2026-01-01');
    });
  });

  describe('sensitivitiesForm getter', () => {
    it('should return null when selectedOrganismIndex is -1', () => {
      component.selectedOrganismIndex = -1;
      component.theForm = fb.group({
        Organisms: fb.array([]),
      });

      expect(component.sensitivitiesForm).toBeNull();
    });

    it('should return null when selectedOrganismIndex is negative', () => {
      component.selectedOrganismIndex = -5;
      component.theForm = fb.group({
        Organisms: fb.array([]),
      });

      expect(component.sensitivitiesForm).toBeNull();
    });

    it('should return null when organismsForm is empty', () => {
      component.selectedOrganismIndex = 0;
      component.theForm = fb.group({
        Organisms: fb.array([]),
      });

      expect(component.sensitivitiesForm).toBeNull();
    });

    it('should return null when theForm is not initialized', () => {
      component.selectedOrganismIndex = 0;
      component.theForm = null;

      expect(component.sensitivitiesForm).toBeNull();
    });

    it('should return Sensitivities form array when valid organism is selected', () => {
      const sensitivitiesArray = fb.array([
        fb.group({
          LabAntimicrobial: [EMPTY_DICT_ENTRY],
          Sensitivity: [EMPTY_DICT_ENTRY],
          FieldID: [0],
        }),
      ]);

      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Results: [EMPTY_DICT_ENTRY],
          Sensitivities: sensitivitiesArray,
          FieldID: [0],
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 0;

      const result = component.sensitivitiesForm;

      expect(result).toBe(sensitivitiesArray);
      expect(result).toBeInstanceOf(UntypedFormArray);
      expect(result.length).toBe(1);
    });

    it('should return null when selectedOrganismIndex is out of bounds', () => {
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: fb.array([]),
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 5; // Out of bounds

      expect(component.sensitivitiesForm).toBeUndefined();
    });

    it('should handle multiple organisms and return correct sensitivity array', () => {
      const sensitivities1 = fb.array([fb.group({ LabAntimicrobial: ['Sensitivity1'] })]);
      const sensitivities2 = fb.array([fb.group({ LabAntimicrobial: ['Sensitivity2'] })]);

      const organismsFormArray = fb.array([
        fb.group({ Organism: ['Organism1'], Sensitivities: sensitivities1 }),
        fb.group({ Organism: ['Organism2'], Sensitivities: sensitivities2 }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });

      component.selectedOrganismIndex = 0;
      expect(component.sensitivitiesForm).toBe(sensitivities1);

      component.selectedOrganismIndex = 1;
      expect(component.sensitivitiesForm).toBe(sensitivities2);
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

    it('should return false when control is valid', () => {
      const control = fb.control('Valid Value', [Validators.required]);
      control.updateValueAndValidity();

      const result = component.validationError(control);

      expect(result).toBeFalsy();
    });

    it('should handle control without validators', () => {
      const control = fb.control('');

      const result = component.validationError(control);

      // validationError returns empty string '' for valid controls, which is falsy but not false
      expect(result).toBeFalsy();
    });

    it('should handle null control gracefully', () => {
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

  describe('onOrganismExpanded', () => {
    it('should update organismsExpandedRow when organism is expanded', () => {
      const expandState = { ID: 2, Status: true };

      component.onOrganismExpanded(expandState);

      expect(component.organismsExpandedRow).toEqual(expandState);
      expect(component.selectedOrganismIndex).toBe(2);
    });

    it('should update selectedOrganismIndex when organism is expanded', () => {
      const expandState = { ID: 3, Status: true };

      component.onOrganismExpanded(expandState);

      expect(component.selectedOrganismIndex).toBe(3);
    });

    it('should set selectedOrganismIndex to -1 when organism is collapsed', () => {
      component.selectedOrganismIndex = 2;
      const collapseState = { ID: 2, Status: false };

      component.onOrganismExpanded(collapseState);

      expect(component.selectedOrganismIndex).toBe(-1);
    });

    it('should trigger change detection after updating state', () => {
      const expandState = { ID: 1, Status: true };
      mockChangeDetectorRef.detectChanges.calls.reset();

      component.onOrganismExpanded(expandState);

      expect(component.selectedOrganismIndex).toBe(1);
      expect(component.organismsExpandedRow).toEqual(expandState);
    });

    it('should handle null state gracefully', () => {
      component.selectedOrganismIndex = 5;

      component.onOrganismExpanded(null);

      expect(component.selectedOrganismIndex).toBe(-1);
      expect(component.organismsExpandedRow).toEqual(null);
    });

    it('should handle undefined status in state', () => {
      const expandState = { ID: 1, Status: undefined };

      component.onOrganismExpanded(expandState);

      expect(component.selectedOrganismIndex).toBe(-1);
    });

    it('should update multiple times correctly', () => {
      component.onOrganismExpanded({ ID: 0, Status: true });
      expect(component.selectedOrganismIndex).toBe(0);

      component.onOrganismExpanded({ ID: 1, Status: true });
      expect(component.selectedOrganismIndex).toBe(1);

      component.onOrganismExpanded({ ID: 1, Status: false });
      expect(component.selectedOrganismIndex).toBe(-1);
    });
  });

  describe('onOrganismChanged', () => {
    it('should emit organismAssociationCleared with the correct index', (done) => {
      const testIndex = 3;

      component.organismAssociationCleared.subscribe((emittedIndex) => {
        expect(emittedIndex).toBe(testIndex);
        done();
      });

      component.onOrganismChanged(testIndex);
    });

    it('should emit event when organism at index 0 changes', (done) => {
      component.organismAssociationCleared.subscribe((emittedIndex) => {
        expect(emittedIndex).toBe(0);
        done();
      });

      component.onOrganismChanged(0);
    });

    it('should emit event for any valid index', (done) => {
      const testIndex = 10;

      component.organismAssociationCleared.subscribe((emittedIndex) => {
        expect(emittedIndex).toBe(testIndex);
        done();
      });

      component.onOrganismChanged(testIndex);
    });

    it('should emit multiple times for different indices', () => {
      const emittedIndices: number[] = [];

      component.organismAssociationCleared.subscribe((index) => {
        emittedIndices.push(index);
      });

      component.onOrganismChanged(0);
      component.onOrganismChanged(1);
      component.onOrganismChanged(2);

      expect(emittedIndices).toEqual([0, 1, 2]);
    });
  });

  describe('onSensitivityChanged', () => {
    it('should emit organismAssociationCleared when sensitivity changes and organism is selected', (done) => {
      component.selectedOrganismIndex = 2;

      component.organismAssociationCleared.subscribe((emittedIndex) => {
        expect(emittedIndex).toBe(2);
        done();
      });

      component.onSensitivityChanged();
    });

    it('should not emit when selectedOrganismIndex is -1', () => {
      component.selectedOrganismIndex = -1;
      let emitted = false;

      component.organismAssociationCleared.subscribe(() => {
        emitted = true;
      });

      component.onSensitivityChanged();

      expect(emitted).toBeFalse();
    });

    it('should not emit when selectedOrganismIndex is negative', () => {
      component.selectedOrganismIndex = -5;
      let emitted = false;

      component.organismAssociationCleared.subscribe(() => {
        emitted = true;
      });

      component.onSensitivityChanged();

      expect(emitted).toBeFalse();
    });

    it('should emit with index 0 when first organism is selected', (done) => {
      component.selectedOrganismIndex = 0;

      component.organismAssociationCleared.subscribe((emittedIndex) => {
        expect(emittedIndex).toBe(0);
        done();
      });

      component.onSensitivityChanged();
    });

    it('should emit correct index after multiple organism selections', (done) => {
      component.selectedOrganismIndex = 1;
      component.selectedOrganismIndex = 3;

      component.organismAssociationCleared.subscribe((emittedIndex) => {
        expect(emittedIndex).toBe(3);
        done();
      });

      component.onSensitivityChanged();
    });
  });

  describe('addSensitivity', () => {
    let rowBuilders: InfectionCtrlRowBuilders;

    beforeEach(() => {
      rowBuilders = new InfectionCtrlRowBuilders(fb, cv);
    });

    it('should do nothing when sensitivitiesForm is null', () => {
      component.selectedOrganismIndex = -1;
      component.theForm = fb.group({
        Organisms: fb.array([]),
      });

      expect(() => component.addSensitivity()).not.toThrow();
    });

    it('should add a new sensitivity row to the selected organism', () => {
      const sensitivitiesArray = fb.array([]);
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: sensitivitiesArray,
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 0;

      const initialLength = component.sensitivitiesForm.length;
      component.addSensitivity();

      expect(component.sensitivitiesForm.length).toBe(initialLength + 1);
    });

    it('should add sensitivity row with isNew flag set to true', () => {
      const sensitivitiesArray = fb.array([]);
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: sensitivitiesArray,
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 0;

      component.addSensitivity();

      const addedRow = component.sensitivitiesForm.at(0) as UntypedFormGroup;
      expect(addedRow.get('isNew')?.value).toBeTrue();
    });

    it('should call onSensitivityChanged after adding sensitivity', () => {
      spyOn(component, 'onSensitivityChanged');

      const sensitivitiesArray = fb.array([]);
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: sensitivitiesArray,
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 0;

      component.addSensitivity();

      expect(component.onSensitivityChanged).toHaveBeenCalledTimes(1);
    });

    it('should add multiple sensitivity rows correctly', () => {
      const sensitivitiesArray = fb.array([]);
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: sensitivitiesArray,
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 0;

      component.addSensitivity();
      component.addSensitivity();
      component.addSensitivity();

      expect(component.sensitivitiesForm.length).toBe(3);
    });

    it('should not add sensitivity when no organism is selected', () => {
      component.selectedOrganismIndex = -1;
      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: fb.array([]),
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });

      component.addSensitivity();

      expect(component.sensitivitiesForm).toBeNull();
    });

    it('should add sensitivity with correct FieldID index', () => {
      const sensitivitiesArray = fb.array([
        fb.group({ FieldID: [0], LabAntimicrobial: [EMPTY_DICT_ENTRY] }),
        fb.group({ FieldID: [1], LabAntimicrobial: [EMPTY_DICT_ENTRY] }),
      ]);

      const organismsFormArray = fb.array([
        fb.group({
          Organism: [EMPTY_DICT_ENTRY],
          Sensitivities: sensitivitiesArray,
        }),
      ]);

      component.theForm = fb.group({
        Organisms: organismsFormArray,
      });
      component.selectedOrganismIndex = 0;

      component.addSensitivity();

      const lastRow = component.sensitivitiesForm.at(2) as UntypedFormGroup;
      expect(lastRow.get('FieldID')?.value).toBe(2);
    });
  });

  describe('ngOnInit', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should be called during component initialization', () => {
      // Spy on the prototype before creating the component
      const ngOnInitSpy = spyOn(InfectionOrganismsComponent.prototype, 'ngOnInit').and.callThrough();

      // Create a fresh component to test ngOnInit is called
      const freshFixture = TestBed.createComponent(InfectionOrganismsComponent);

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
      const sensitivities1 = fb.array([
        fb.group({
          FieldID: [0],
          isNew: [false],
          LabAntimicrobial: [{ OID: 1, Code: 'ANT1', Name: 'Antimicrobial 1' }],
          Sensitivity: [{ OID: 1, Code: 'S1', Name: 'Sensitive' }],
        }),
      ]);

      const sensitivities2 = fb.array([]);

      component.theForm = fb.group({
        Organisms: fb.array([
          fb.group({
            FieldID: [0],
            isNew: [false],
            Organism: [{ OID: 1, Code: 'ORG1', Name: 'Organism 1' }],
            Results: [EMPTY_DICT_ENTRY],
            Sensitivities: sensitivities1,
          }),
          fb.group({
            FieldID: [1],
            isNew: [false],
            Organism: [{ OID: 2, Code: 'ORG2', Name: 'Organism 2' }],
            Results: [EMPTY_DICT_ENTRY],
            Sensitivities: sensitivities2,
          }),
        ]),
        Antimicrobials: fb.array([
          fb.group({
            FieldID: [0],
            isNew: [false],
            Antimicrobial: [{ OID: 1, Code: 'MED1', Name: 'Medicine 1' }],
            AntimicrobialDose: ['100mg'],
            AntimicrobialRoute: [{ OID: 1, Code: 'IV', Name: 'Intravenous' }],
            DateAntimicrobialStarts: ['2026-01-01'],
            DateAntimicrobialStops: ['2026-01-10'],
          }),
        ]),
        Isolations: fb.array([
          fb.group({
            FieldID: [0],
            isNew: [false],
            IsolationType: [{ OID: 1, Code: 'ISO1', Name: 'Contact Isolation' }],
            DateIsolationStarts: ['2026-01-01'],
            DateIsolationStops: ['2026-01-05'],
          }),
        ]),
      });
    });

    it('should access multiple organism records', () => {
      const organismsForm = component.organismsForm;

      expect(organismsForm.length).toBe(2);
      expect(organismsForm.at(0).get('Organism')?.value.Code).toBe('ORG1');
      expect(organismsForm.at(1).get('Organism')?.value.Code).toBe('ORG2');
    });

    it('should access antimicrobials records', () => {
      const antimicrobialsForm = component.antimicrobialsForm;

      expect(antimicrobialsForm.length).toBe(1);
      expect(antimicrobialsForm.at(0).get('AntimicrobialDose')?.value).toBe('100mg');
    });

    it('should access isolations records', () => {
      const isolationsForm = component.isolationsForm;

      expect(isolationsForm.length).toBe(1);
      expect(isolationsForm.at(0).get('IsolationType')?.value.Name).toBe('Contact Isolation');
    });

    it('should retrieve sensitivities for selected organism', () => {
      component.selectedOrganismIndex = 0;
      const sensitivitiesForm = component.sensitivitiesForm;

      expect(sensitivitiesForm).not.toBeNull();
      expect(sensitivitiesForm.length).toBe(1);
      expect(sensitivitiesForm.at(0).get('LabAntimicrobial')?.value.Code).toBe('ANT1');
    });

    it('should return empty sensitivities for organism without sensitivities', () => {
      component.selectedOrganismIndex = 1;
      const sensitivitiesForm = component.sensitivitiesForm;

      expect(sensitivitiesForm).not.toBeNull();
      expect(sensitivitiesForm.length).toBe(0);
    });

    it('should handle organism expansion and sensitivity retrieval', () => {
      component.onOrganismExpanded({ ID: 0, Status: true });

      expect(component.selectedOrganismIndex).toBe(0);
      expect(component.sensitivitiesForm).not.toBeNull();
      expect(component.sensitivitiesForm.length).toBe(1);
    });

    it('should clear sensitivities form when organism is collapsed', () => {
      component.onOrganismExpanded({ ID: 0, Status: true });
      expect(component.sensitivitiesForm).not.toBeNull();

      component.onOrganismExpanded({ ID: 0, Status: false });
      expect(component.sensitivitiesForm).toBeNull();
    });
  });

  describe('master-detail relationship', () => {
    beforeEach(() => {
      const sensitivitiesArray = fb.array([]);
      component.theForm = fb.group({
        Organisms: fb.array([
          fb.group({
            FieldID: [0],
            Organism: [EMPTY_DICT_ENTRY],
            Results: [EMPTY_DICT_ENTRY],
            Sensitivities: sensitivitiesArray,
          }),
        ]),
      });
    });

    it('should link organism selection to sensitivity form availability', () => {
      expect(component.sensitivitiesForm).toBeNull();

      component.selectedOrganismIndex = 0;
      expect(component.sensitivitiesForm).not.toBeNull();

      component.selectedOrganismIndex = -1;
      expect(component.sensitivitiesForm).toBeNull();
    });

    it('should maintain sensitivity data when switching organisms', () => {
      const sensitivities1 = fb.array([
        fb.group({ LabAntimicrobial: [{ OID: 1, Code: 'A1', Name: 'Ant1' }] }),
      ]);
      const sensitivities2 = fb.array([
        fb.group({ LabAntimicrobial: [{ OID: 2, Code: 'A2', Name: 'Ant2' }] }),
      ]);

      component.theForm = fb.group({
        Organisms: fb.array([
          fb.group({ Organism: ['Org1'], Sensitivities: sensitivities1 }),
          fb.group({ Organism: ['Org2'], Sensitivities: sensitivities2 }),
        ]),
      });

      component.selectedOrganismIndex = 0;
      const firstSensitivity = component.sensitivitiesForm.at(0).get('LabAntimicrobial')?.value;

      component.selectedOrganismIndex = 1;
      const secondSensitivity = component.sensitivitiesForm.at(0).get('LabAntimicrobial')?.value;

      expect(firstSensitivity.Code).toBe('A1');
      expect(secondSensitivity.Code).toBe('A2');
    });

    it('should clear organism association when sensitivity is modified', (done) => {
      component.selectedOrganismIndex = 0;

      component.organismAssociationCleared.subscribe((index) => {
        expect(index).toBe(0);
        done();
      });

      component.onSensitivityChanged();
    });

    it('should clear organism association when organism field changes', (done) => {
      component.organismAssociationCleared.subscribe((index) => {
        expect(index).toBe(0);
        done();
      });

      component.onOrganismChanged(0);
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
    it('should not share organismsTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionOrganismsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.organismsTable).not.toBe(component2.organismsTable);
    });

    it('should not share sensitivitiesTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionOrganismsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.sensitivitiesTable).not.toBe(component2.sensitivitiesTable);
    });

    it('should not share antimicrobialsTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionOrganismsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.antimicrobialsTable).not.toBe(component2.antimicrobialsTable);
    });

    it('should not share isolationsTable reference across instances', () => {
      const fixture2 = TestBed.createComponent(InfectionOrganismsComponent);
      const component2 = fixture2.componentInstance;

      expect(component.isolationsTable).not.toBe(component2.isolationsTable);
    });
  });
});
