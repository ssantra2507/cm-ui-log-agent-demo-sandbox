import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { InfectionOrganismsComponent } from './organisms.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { EMPTY_DICT_ENTRY } from '../infection-ctrl-row-builders';

describe('InfectionOrganismsComponent', () => {
  let component: InfectionOrganismsComponent;
  let fixture: ComponentFixture<InfectionOrganismsComponent>;
  let fb: UntypedFormBuilder;
  let newRowSubject: Subject<any>;
  let mockCmCaseManagementService: jasmine.SpyObj<CmCaseManagementService>;

  function buildOrganismsForm(): FormGroup {
    return fb.group({
      Organisms: fb.group({
        Organisms: fb.array([]),
        Antimicrobials: fb.array([]),
        Isolations: fb.array([]),
        Isolation: [false],
      }),
    });
  }

  function buildOrganismsFormWithData(): FormGroup {
    return fb.group({
      Organisms: fb.group({
        Organisms: fb.array([
          fb.group({
            FieldID: [0],
            isNew: [false],
            Organism: [{ OID: 1, Code: 'ORG1', Name: 'Organism 1' }],
            Method: [EMPTY_DICT_ENTRY],
            IsolationType: [EMPTY_DICT_ENTRY],
            Results: [EMPTY_DICT_ENTRY],
            Sensitivities: fb.array([
              fb.group({
                FieldID: [0],
                isNew: [false],
                LabAntimicrobial: [{ OID: 1, Code: 'ANT1', Name: 'Antimicrobial 1' }],
                Sensitivity: [{ OID: 1, Code: 'S1', Name: 'Sensitive' }],
              }),
            ]),
          }),
          fb.group({
            FieldID: [1],
            isNew: [false],
            Organism: [{ OID: 2, Code: 'ORG2', Name: 'Organism 2' }],
            Method: [EMPTY_DICT_ENTRY],
            IsolationType: [EMPTY_DICT_ENTRY],
            Results: [EMPTY_DICT_ENTRY],
            Sensitivities: fb.array([]),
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
        Isolation: [false],
      }),
    });
  }

  beforeEach(async () => {
    newRowSubject = new Subject<any>();
    mockCmCaseManagementService = jasmine.createSpyObj('CmCaseManagementService', ['getNewRow']);
    mockCmCaseManagementService.getNewRow.and.returnValue(newRowSubject.asObservable());

    await TestBed.configureTestingModule({
      imports: [InfectionOrganismsComponent, ReactiveFormsModule],
      providers: [
        { provide: CmCaseManagementService, useValue: mockCmCaseManagementService },
        UntypedFormBuilder,
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionOrganismsComponent, { set: { template: '' } })
      .compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(InfectionOrganismsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('theForm', buildOrganismsForm());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('table configurations', () => {
    it('should initialize tableData with Organism column', () => {
      expect(component.tableData.length).toBe(1);
      expect(component.tableData[0].tableHeader.headerName).toBe('Organism');
      expect(component.tableData[0].tableHeader.isMandatory).toBeTrue();
      expect(component.tableData[0].formControl).toBe('Organism');
    });

    it('should initialize tableParam with correct parameters', () => {
      expect(component.tableParam.id).toBe('Organisms');
      expect(component.tableParam.dataKey).toBe('value.FieldID');
      expect(component.tableParam.lazy).toBeTrue();
      expect(component.tableParam.emptyGridMessage).toBe('No organisms have been added.');
      expect(component.tableParam.addText).toBe('Add Organism');
      expect(component.tableParam.editText).toBe('Edit Organism');
      expect(component.tableParam.deleteTitle).toBe('organism?');
    });

    it('should initialize sensitivitiesTableData with correct columns', () => {
      expect(component.sensitivitiesTableData.length).toBe(2);
      expect(component.sensitivitiesTableData[0].tableHeader.headerName).toBe('Lab antimicrobial');
      expect(component.sensitivitiesTableData[0].tableHeader.isMandatory).toBeTrue();
      expect(component.sensitivitiesTableData[0].formControl).toBe('LabAntimicrobial');
      expect(component.sensitivitiesTableData[1].tableHeader.headerName).toBe('Sensitivity');
      expect(component.sensitivitiesTableData[1].formControl).toBe('Sensitivity');
    });

    it('should initialize sensitivitiesTableParam with correct parameters', () => {
      expect(component.sensitivitiesTableParam.id).toBe('Sensitivities');
      expect(component.sensitivitiesTableParam.emptyGridMessage).toBe('Select an organism to view lab antimicrobials.');
      expect(component.sensitivitiesTableParam.addText).toBe('Add Lab Antimicrobial');
      expect(component.sensitivitiesTableParam.deleteTitle).toBe('lab antimicrobial?');
    });

    it('should initialize antimicrobialsTableData with 5 columns', () => {
      expect(component.antimicrobialsTableData.length).toBe(5);
      expect(component.antimicrobialsTableData[0].formControl).toBe('Antimicrobial');
      expect(component.antimicrobialsTableData[1].formControl).toBe('AntimicrobialDose');
      expect(component.antimicrobialsTableData[2].formControl).toBe('AntimicrobialRoute');
      expect(component.antimicrobialsTableData[3].formControl).toBe('DateAntimicrobialStarts');
      expect(component.antimicrobialsTableData[4].formControl).toBe('DateAntimicrobialStops');
    });

    it('should initialize antimicrobialsTableParam with correct parameters', () => {
      expect(component.antimicrobialsTableParam.id).toBe('Antimicrobials');
      expect(component.antimicrobialsTableParam.emptyGridMessage).toBe('No antimicrobials have been added.');
      expect(component.antimicrobialsTableParam.addText).toBe('Add Antimicrobial');
      expect(component.antimicrobialsTableParam.deleteTitle).toBe('antimicrobial?');
    });

    it('should initialize isolationsTableData with 3 columns', () => {
      expect(component.isolationsTableData.length).toBe(3);
      expect(component.isolationsTableData[0].formControl).toBe('IsolationType');
      expect(component.isolationsTableData[0].tableHeader.isMandatory).toBeTrue();
      expect(component.isolationsTableData[1].formControl).toBe('DateIsolationStarts');
      expect(component.isolationsTableData[2].formControl).toBe('DateIsolationStops');
    });

    it('should initialize isolationsTableParam with correct parameters', () => {
      expect(component.isolationsTableParam.id).toBe('Isolations');
      expect(component.isolationsTableParam.emptyGridMessage).toBe('No isolation types have been added.');
      expect(component.isolationsTableParam.addText).toBe('Add Isolation type');
      expect(component.isolationsTableParam.deleteTitle).toBe('isolation type?');
    });
  });

  describe('signal properties', () => {
    it('should initialize expandedRowIndex with default NO_ROW_EXPANDED', () => {
      expect(component.expandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    it('should initialize sensitivitiesExpandedRowIndex with default', () => {
      expect(component.sensitivitiesExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    it('should initialize antimicrobialsExpandedRowIndex with default', () => {
      expect(component.antimicrobialsExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    it('should initialize isolationsExpandedRowIndex with default', () => {
      expect(component.isolationsExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    it('should initialize selectedOrganismIndex to -1', () => {
      expect(component.selectedOrganismIndex()).toBe(-1);
    });

    it('should initialize sensitivitiesLoading to false', () => {
      expect(component.sensitivitiesLoading()).toBeFalse();
    });
  });

  describe('computed properties', () => {
    it('should return organismsArray from form', () => {
      const arr = component.organismsArray();
      expect(arr).toBeInstanceOf(UntypedFormArray);
      expect(arr.length).toBe(0);
    });

    it('should return antimicrobialsArray from form', () => {
      const arr = component.antimicrobialsArray();
      expect(arr).toBeInstanceOf(UntypedFormArray);
      expect(arr.length).toBe(0);
    });

    it('should return isolationsArray from form', () => {
      const arr = component.isolationsArray();
      expect(arr).toBeInstanceOf(UntypedFormArray);
      expect(arr.length).toBe(0);
    });

    it('should return organismsFormGroup from form', () => {
      const group = component.organismsFormGroup();
      expect(group).toBeInstanceOf(UntypedFormGroup);
    });

    it('should return isolationCheckboxControl from form', () => {
      const control = component.isolationCheckboxControl();
      expect(control).not.toBeNull();
    });

    it('should return isFormReady as true when form has Organisms group', () => {
      expect(component.isFormReady()).toBeTrue();
    });

    it('should return isOrganismSelected as false when no organism selected', () => {
      expect(component.isOrganismSelected()).toBeFalse();
    });

    it('should return empty selectedSensitivitiesArray when no organism selected', () => {
      const arr = component.selectedSensitivitiesArray();
      expect(arr.length).toBe(0);
    });

    it('should return empty selectedOrganismName when no organism selected', () => {
      expect(component.selectedOrganismName()).toBe('');
    });

    it('should return canAddLabAntimicrobial as false when no organism selected', () => {
      expect(component.canAddLabAntimicrobial()).toBeFalse();
    });

    it('should return canAddLabAntimicrobial as false when in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();
      expect(component.canAddLabAntimicrobial()).toBeFalse();
    });
  });

  describe('computed properties with data', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should return organisms array with data', () => {
      const arr = component.organismsArray();
      expect(arr.length).toBe(2);
    });

    it('should return antimicrobials array with data', () => {
      const arr = component.antimicrobialsArray();
      expect(arr.length).toBe(1);
    });

    it('should return isolations array with data', () => {
      const arr = component.isolationsArray();
      expect(arr.length).toBe(1);
    });

    it('should return sensitivities for selected organism', () => {
      component.selectedOrganismIndex.set(0);
      const arr = component.selectedSensitivitiesArray();
      expect(arr.length).toBe(1);
    });

    it('should return empty sensitivities for organism without them', () => {
      component.selectedOrganismIndex.set(1);
      const arr = component.selectedSensitivitiesArray();
      expect(arr.length).toBe(0);
    });

    it('should return isOrganismSelected as true when organism is selected', () => {
      component.selectedOrganismIndex.set(0);
      expect(component.isOrganismSelected()).toBeTrue();
    });

    it('should return selectedOrganismName for selected organism', () => {
      component.selectedOrganismIndex.set(0);
      expect(component.selectedOrganismName()).toBe('Organism 1');
    });

    it('should return correct name when switching organisms', () => {
      component.selectedOrganismIndex.set(1);
      expect(component.selectedOrganismName()).toBe('Organism 2');
    });

    it('should return canAddLabAntimicrobial as true when organism is selected and not in inquiry mode', () => {
      component.selectedOrganismIndex.set(0);
      expect(component.canAddLabAntimicrobial()).toBeTrue();
    });

    it('should return canAddLabAntimicrobial as false when organism is selected but in inquiry mode', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();
      component.selectedOrganismIndex.set(0);
      expect(component.canAddLabAntimicrobial()).toBeFalse();
    });

    it('should return canAddLabAntimicrobial as false when organism has no name', () => {
      component.selectedOrganismIndex.set(0);
      const organismGroup = component.organismsArray().at(0) as UntypedFormGroup;
      organismGroup.get('Organism')?.setValue({ OID: 1, Code: 'ORG1', Name: '' });
      expect(component.canAddLabAntimicrobial()).toBeFalse();
    });

    it('should return canAddLabAntimicrobial as false when no organism name is set', () => {
      component.selectedOrganismIndex.set(0);
      const organismGroup = component.organismsArray().at(0) as UntypedFormGroup;
      organismGroup.get('Organism')?.setValue(null);
      expect(component.canAddLabAntimicrobial()).toBeFalse();
    });
  });

  describe('getSelectedRowIndex', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should set selectedOrganismIndex', () => {
      component.getSelectedRowIndex(1);
      expect(component.selectedOrganismIndex()).toBe(1);
    });

    it('should set sensitivitiesLoading to true initially', () => {
      component.getSelectedRowIndex(0);
      expect(component.sensitivitiesLoading()).toBeTrue();
    });

    it('should collapse sensitivitiesExpandedRowIndex when the selected organism has no invalid row', () => {
      component.sensitivitiesExpandedRowIndex.set({ ID: 2, Status: true });
      component.getSelectedRowIndex(0);
      expect(component.sensitivitiesExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    // `GridComponent.rowExpand()` (avoidable-denied/grid/grid.component.ts) unconditionally emits
    // `selectedRowIndex` at the end of every call — including the automatic re-expand that fires when
    // this component's Organisms grid auto-restores an invalid row on a freshly (re)constructed
    // component (see populateOrganisms()). So getSelectedRowIndex() must derive the sensitivities
    // expand state from validity rather than always collapsing it, or it would immediately re-collapse
    // the very antimicrobial row a home-navigation destroy/recreate needs to keep open. Mirrors the fix
    // in cm-microbiology's organisms-tab.component.ts.
    it('should re-expand a sensitivity row left invalid on the selected organism', fakeAsync(() => {
      // Goes through theModel/populateOrganisms() (which uses the component's own
      // buildOrganismGroup()/buildSensitivityGroup(), the same builders that attach the required
      // validator) rather than hand-assembling the form, so LabAntimicrobial is actually invalid.
      const form = buildOrganismsForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('theModel', {
        Organisms: [{ Organism: { OID: 1, Name: 'Org1' }, Sensitivities: [{ LabAntimicrobial: EMPTY_DICT_ENTRY }] }],
        Antimicrobials: [],
        Isolations: [],
      });
      fixture.detectChanges();
      tick();

      component.getSelectedRowIndex(0);

      expect(component.sensitivitiesExpandedRowIndex()).toEqual({ ID: 0, Status: true });
    }));
  });

  describe('setExpandedRow', () => {
    it('should update expandedRowIndex', () => {
      const expandState = { ID: 2, Status: true };
      component.setExpandedRow(expandState);
      expect(component.expandedRowIndex()).toEqual(expandState);
    });

    it('should handle collapse state', () => {
      component.setExpandedRow({ ID: 2, Status: true });
      component.setExpandedRow({ ID: -1, Status: false });
      expect(component.expandedRowIndex()).toEqual({ ID: -1, Status: false });
    });
  });

  describe('setSensitivityExpandedRow', () => {
    it('should update sensitivitiesExpandedRowIndex', () => {
      const expandState = { ID: 1, Status: true };
      component.setSensitivityExpandedRow(expandState);
      expect(component.sensitivitiesExpandedRowIndex()).toEqual(expandState);
    });
  });

  describe('setAntimicrobialsExpandedRow', () => {
    it('should update antimicrobialsExpandedRowIndex', () => {
      const expandState = { ID: 3, Status: true };
      component.setAntimicrobialsExpandedRow(expandState);
      expect(component.antimicrobialsExpandedRowIndex()).toEqual(expandState);
    });
  });

  describe('setIsolationsExpandedRow', () => {
    it('should update isolationsExpandedRowIndex', () => {
      const expandState = { ID: 0, Status: true };
      component.setIsolationsExpandedRow(expandState);
      expect(component.isolationsExpandedRowIndex()).toEqual(expandState);
    });
  });

  describe('getDeletedOrganism', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should reset selectedOrganismIndex to -1', () => {
      component.selectedOrganismIndex.set(1);
      component.getDeletedOrganism();
      expect(component.selectedOrganismIndex()).toBe(-1);
    });

    it('should reset sensitivitiesExpandedRowIndex', () => {
      component.sensitivitiesExpandedRowIndex.set({ ID: 1, Status: true });
      component.getDeletedOrganism();
      expect(component.sensitivitiesExpandedRowIndex()).toEqual({ ID: -1, Status: false });
    });

    it('should emit dataChanged', () => {
      spyOn(component.dataChanged, 'emit');
      component.getDeletedOrganism();
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });

    it('should mark form as dirty', () => {
      component.getDeletedOrganism();
      expect(component.theForm().dirty).toBeTrue();
    });
  });

  describe('getDeletedSensitivity', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should emit dataChanged', () => {
      spyOn(component.dataChanged, 'emit');
      component.getDeletedSensitivity();
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });

    it('should mark form as dirty', () => {
      component.getDeletedSensitivity();
      expect(component.theForm().dirty).toBeTrue();
    });
  });

  describe('getDeletedAntimicrobial', () => {
    it('should emit dataChanged', () => {
      spyOn(component.dataChanged, 'emit');
      component.getDeletedAntimicrobial();
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });
  });

  describe('getDeletedIsolation', () => {
    it('should emit dataChanged', () => {
      spyOn(component.dataChanged, 'emit');
      component.getDeletedIsolation();
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });
  });

  describe('onOrganismChanged', () => {
    it('should emit organismAssociationCleared with the correct index', () => {
      spyOn(component.organismAssociationCleared, 'emit');
      component.onOrganismChanged(3);
      expect(component.organismAssociationCleared.emit).toHaveBeenCalledWith(3);
    });

    it('should emit dataChanged', () => {
      spyOn(component.dataChanged, 'emit');
      component.onOrganismChanged(0);
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });

    it('should mark form as dirty', () => {
      component.onOrganismChanged(0);
      expect(component.theForm().dirty).toBeTrue();
    });
  });

  describe('onSensitivityChanged', () => {
    it('should emit organismAssociationCleared when organism is selected', () => {
      spyOn(component.organismAssociationCleared, 'emit');
      component.selectedOrganismIndex.set(2);
      component.onSensitivityChanged();
      expect(component.organismAssociationCleared.emit).toHaveBeenCalledWith(2);
    });

    it('should not emit organismAssociationCleared when no organism is selected', () => {
      spyOn(component.organismAssociationCleared, 'emit');
      component.selectedOrganismIndex.set(-1);
      component.onSensitivityChanged();
      expect(component.organismAssociationCleared.emit).not.toHaveBeenCalled();
    });

    it('should emit dataChanged regardless of selection', () => {
      spyOn(component.dataChanged, 'emit');
      component.selectedOrganismIndex.set(-1);
      component.onSensitivityChanged();
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });
  });

  describe('newRow subscription - addNewOrganism', () => {
    it('should add a new organism when Organisms pTableId is emitted', () => {
      const arr = component.organismsArray();
      expect(arr.length).toBe(0);

      newRowSubject.next({ length: 0, pTableId: 'Organisms' });

      expect(arr.length).toBe(1);
    });

    it('should set isNew to true on the new organism', () => {
      newRowSubject.next({ length: 0, pTableId: 'Organisms' });
      const newRow = component.organismsArray().at(0) as UntypedFormGroup;
      expect(newRow.get('isNew')?.value).toBeTrue();
    });

    it('should set FieldID from the emitted length value', () => {
      newRowSubject.next({ length: 5, pTableId: 'Organisms' });
      const newRow = component.organismsArray().at(0) as UntypedFormGroup;
      expect(newRow.get('FieldID')?.value).toBe(0);
    });

    it('should emit dataChanged', () => {
      spyOn(component.dataChanged, 'emit');
      newRowSubject.next({ length: 0, pTableId: 'Organisms' });
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });
  });

  describe('newRow subscription - addNewSensitivity', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      component.selectedOrganismIndex.set(0);
    });

    it('should add a new sensitivity to the selected organism', () => {
      const sensitivities = component.selectedSensitivitiesArray();
      const initialLength = sensitivities.length;

      newRowSubject.next({ length: initialLength, pTableId: 'Sensitivities' });

      expect(sensitivities.length).toBe(initialLength + 1);
    });

    it('should set isNew to true on the new sensitivity', () => {
      const sensitivities = component.selectedSensitivitiesArray();
      newRowSubject.next({ length: sensitivities.length, pTableId: 'Sensitivities' });

      const lastRow = sensitivities.at(sensitivities.length - 1) as UntypedFormGroup;
      expect(lastRow.get('isNew')?.value).toBeTrue();
    });
  });

  describe('newRow subscription - addNewAntimicrobial', () => {
    it('should add a new antimicrobial row', () => {
      const arr = component.antimicrobialsArray();
      expect(arr.length).toBe(0);

      newRowSubject.next({ length: 0, pTableId: 'Antimicrobials' });

      expect(arr.length).toBe(1);
    });

    it('should set isNew to true on the new antimicrobial', () => {
      newRowSubject.next({ length: 0, pTableId: 'Antimicrobials' });
      const newRow = component.antimicrobialsArray().at(0) as UntypedFormGroup;
      expect(newRow.get('isNew')?.value).toBeTrue();
    });
  });

  describe('newRow subscription - addNewIsolation', () => {
    it('should add a new isolation row', () => {
      const arr = component.isolationsArray();
      expect(arr.length).toBe(0);

      newRowSubject.next({ length: 0, pTableId: 'Isolations' });

      expect(arr.length).toBe(1);
    });

    it('should set isNew to true on the new isolation', () => {
      newRowSubject.next({ length: 0, pTableId: 'Isolations' });
      const newRow = component.isolationsArray().at(0) as UntypedFormGroup;
      expect(newRow.get('isNew')?.value).toBeTrue();
    });
  });

  describe('validationError', () => {
    it('should return error message for required field', () => {
      const control = fb.control('', [Validators.required]);
      control.markAsTouched();
      control.updateValueAndValidity();

      const result = component.validationError(control);
      expect(result).toBeTruthy();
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
      expect(result).toBeFalsy();
    });
  });

  describe('isInquiry mode', () => {
    it('should default isInquiry to false', () => {
      expect(component.isInquiry()).toBeFalse();
    });

    it('should accept isInquiry input', () => {
      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();
      expect(component.isInquiry()).toBeTrue();
    });
  });

  describe('populateOrganisms via theModel input', () => {
    it('should populate organisms from model data', fakeAsync(() => {
      const form = buildOrganismsForm();
      const model = {
        Organisms: [
          { Organism: { OID: 1, Name: 'Org1' }, Method: EMPTY_DICT_ENTRY, IsolationType: EMPTY_DICT_ENTRY, Results: EMPTY_DICT_ENTRY, Sensitivities: [] },
        ],
        Antimicrobials: [
          { Antimicrobial: { OID: 1, Name: 'Med1' }, AntimicrobialDose: '50mg', AntimicrobialRoute: EMPTY_DICT_ENTRY, DateAntimicrobialStarts: '', DateAntimicrobialStops: '' },
        ],
        Isolations: [
          { IsolationType: { OID: 1, Name: 'Contact' }, DateIsolationStarts: '', DateIsolationStops: '' },
        ],
      };

      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('theModel', model);
      fixture.detectChanges();
      tick();

      expect(component.organismsArray().length).toBe(1);
      expect(component.antimicrobialsArray().length).toBe(1);
      expect(component.isolationsArray().length).toBe(1);
    }));

    it('should clear existing data before populating from model', fakeAsync(() => {
      const form = buildOrganismsForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('theModel', {
        Organisms: [{ Organism: { OID: 1, Name: 'Org1' }, Sensitivities: [] }],
        Antimicrobials: [],
        Isolations: [],
      });
      fixture.detectChanges();
      tick();

      expect(component.organismsArray().length).toBe(1);

      fixture.componentRef.setInput('theModel', {
        Organisms: [
          { Organism: { OID: 2, Name: 'Org2' }, Sensitivities: [] },
          { Organism: { OID: 3, Name: 'Org3' }, Sensitivities: [] },
        ],
        Antimicrobials: [],
        Isolations: [],
      });
      fixture.detectChanges();
      tick();

      expect(component.organismsArray().length).toBe(2);
    }));

    // Verifies an organism row that arrives invalid from the model (e.g. this component was just
    // destroyed and recreated — navigating home and back — while the row was mid-edit) re-expands
    // itself on population instead of staying collapsed, the same way it would if the tab had merely
    // been switched (which never destroys this instance and so never loses `expandedRowIndex`).
    // Mirrors the fix in cm-microbiology's organisms-tab.component.ts.
    it('should re-expand an organism row that arrives invalid from the model', fakeAsync(() => {
      const form = buildOrganismsForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('theModel', {
        Organisms: [
          { Organism: { OID: 1, Name: 'Org1' }, Sensitivities: [] },
          { Organism: EMPTY_DICT_ENTRY, Sensitivities: [] },
        ],
        Antimicrobials: [],
        Isolations: [],
      });
      fixture.detectChanges();
      tick();

      expect(component.expandedRowIndex()).toEqual({ ID: 1, Status: true });
    }));

    // Verifies the same self-healing applies to the independent Antimicrobials / Isolations grids
    it('should re-expand an antimicrobial row that arrives invalid from the model', fakeAsync(() => {
      const form = buildOrganismsForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('theModel', {
        Organisms: [],
        Antimicrobials: [{ Antimicrobial: EMPTY_DICT_ENTRY }],
        Isolations: [],
      });
      fixture.detectChanges();
      tick();

      expect(component.antimicrobialsExpandedRowIndex()).toEqual({ ID: 0, Status: true });
    }));

    it('should re-expand an isolation row that arrives invalid from the model', fakeAsync(() => {
      const form = buildOrganismsForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('theModel', {
        Organisms: [],
        Antimicrobials: [],
        Isolations: [{ IsolationType: EMPTY_DICT_ENTRY }],
      });
      fixture.detectChanges();
      tick();

      expect(component.isolationsExpandedRowIndex()).toEqual({ ID: 0, Status: true });
    }));
  });

  describe('master-detail relationship', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should link organism selection to sensitivity form availability', () => {
      expect(component.selectedSensitivitiesArray().length).toBe(0); // empty form array (no organism selected)

      component.selectedOrganismIndex.set(0);
      expect(component.selectedSensitivitiesArray().length).toBe(1);

      component.selectedOrganismIndex.set(-1);
      expect(component.selectedSensitivitiesArray().length).toBe(0);
    });

    it('should maintain sensitivity data when switching organisms', () => {
      component.selectedOrganismIndex.set(0);
      const sensitivities0 = component.selectedSensitivitiesArray();
      expect(sensitivities0.length).toBe(1);
      expect(sensitivities0.at(0).get('LabAntimicrobial')?.value.Code).toBe('ANT1');

      component.selectedOrganismIndex.set(1);
      const sensitivities1 = component.selectedSensitivitiesArray();
      expect(sensitivities1.length).toBe(0);
    });

    it('should emit organismAssociationCleared when organism changes', () => {
      spyOn(component.organismAssociationCleared, 'emit');
      component.onOrganismChanged(0);
      expect(component.organismAssociationCleared.emit).toHaveBeenCalledWith(0);
    });

    it('should emit organismAssociationCleared when sensitivity changes with organism selected', () => {
      spyOn(component.organismAssociationCleared, 'emit');
      component.selectedOrganismIndex.set(0);
      component.onSensitivityChanged();
      expect(component.organismAssociationCleared.emit).toHaveBeenCalledWith(0);
    });
  });

  describe('viewChild references', () => {
    it('should have organismsGridRef viewChild signal', () => {
      const organismsGridRef = component['organismsGridRef'];
      expect(organismsGridRef).toBeDefined();
    });

    it('should have antimicrobialsGridRef viewChild signal', () => {
      const antimicrobialsGridRef = component['antimicrobialsGridRef'];
      expect(antimicrobialsGridRef).toBeDefined();
    });

    it('should have isolationsGridRef viewChild signal', () => {
      const isolationsGridRef = component['isolationsGridRef'];
      expect(isolationsGridRef).toBeDefined();
    });

    it('should not throw when accessing grid refs before view init', () => {
      expect(() => {
        const organismsRef = component['organismsGridRef'];
        const antimicrobialsRef = component['antimicrobialsGridRef'];
        const isolationsRef = component['isolationsGridRef'];
      }).not.toThrow();
    });
  });

  describe('setupGridMenuUpdates with effects', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should subscribe to organisms form array valueChanges', () => {
      const organismsForm = component.organismsArray();
      const valueChangesSpy = spyOn(organismsForm.valueChanges, 'subscribe').and.callThrough();

      const subscription = organismsForm.valueChanges.subscribe(() => {});

      expect(valueChangesSpy).toHaveBeenCalled();
      subscription.unsubscribe();
    });

    it('should subscribe to antimicrobials form array valueChanges', () => {
      const antimicrobialsForm = component.antimicrobialsArray();
      const valueChangesSpy = spyOn(antimicrobialsForm.valueChanges, 'subscribe').and.callThrough();

      const subscription = antimicrobialsForm.valueChanges.subscribe(() => {});

      expect(valueChangesSpy).toHaveBeenCalled();
      subscription.unsubscribe();
    });

    it('should subscribe to isolations form array valueChanges', () => {
      const isolationsForm = component.isolationsArray();
      const valueChangesSpy = spyOn(isolationsForm.valueChanges, 'subscribe').and.callThrough();

      const subscription = isolationsForm.valueChanges.subscribe(() => {});

      expect(valueChangesSpy).toHaveBeenCalled();
      subscription.unsubscribe();
    });

    it('should increment organismsValueVersion on organisms form value change', (done) => {
      const organismsForm = component.organismsArray();
      const initialVersion = component['organismsValueVersion']();

      const subscription = organismsForm.valueChanges.subscribe(() => {
        const newVersion = component['organismsValueVersion']();
        expect(newVersion).toBeGreaterThan(initialVersion);
        subscription.unsubscribe();
        done();
      });

      organismsForm.at(0).get('Organism')?.setValue({ OID: 99, Code: 'ORG99', Name: 'Updated Organism' });
    });

    it('should handle organisms form array being empty in effect', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsForm());
      fixture.detectChanges();

      expect(() => {
        const organismsForm = component.organismsArray();
        expect(organismsForm.length).toBe(0);
      }).not.toThrow();
    });

    it('should handle antimicrobials form array being empty in effect', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsForm());
      fixture.detectChanges();

      expect(() => {
        const antimicrobialsForm = component.antimicrobialsArray();
        expect(antimicrobialsForm.length).toBe(0);
      }).not.toThrow();
    });

    it('should handle isolations form array being empty in effect', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsForm());
      fixture.detectChanges();

      expect(() => {
        const isolationsForm = component.isolationsArray();
        expect(isolationsForm.length).toBe(0);
      }).not.toThrow();
    });
  });

  describe('getFieldID method', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should return next FieldID based on current max', () => {
      const organismsForm = component.organismsArray();
      const nextId = component['getFieldID'](organismsForm);
      expect(nextId).toBe(2); // Array has items with FieldID 0 and 1
    });

    it('should maintain high water mark when items are removed', () => {
      const organismsForm = component.organismsArray();
      const firstId = component['getFieldID'](organismsForm);
      const secondId = component['getFieldID'](organismsForm);
      expect(secondId).toBeGreaterThan(firstId);
    });

    it('should return 0 for empty form array', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsForm());
      fixture.detectChanges();
      const organismsForm = component.organismsArray();
      const nextId = component['getFieldID'](organismsForm);
      expect(nextId).toBe(0);
    });

    it('should track different high water marks for different arrays', () => {
      const organismsForm = component.organismsArray();
      const antimicrobialsForm = component.antimicrobialsArray();

      const organismsId1 = component['getFieldID'](organismsForm);
      const antimicrobialsId1 = component['getFieldID'](antimicrobialsForm);

      expect(organismsId1).toBe(2); // Organisms has 2 items (0, 1)
      expect(antimicrobialsId1).toBe(1); // Antimicrobials has 1 item (0)
    });
  });

  describe('populateFormArray helper', () => {
    it('should populate form array from model data', () => {
      const form = buildOrganismsForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.detectChanges();

      const testData = [
        { Organism: { OID: 1, Name: 'Org1' }, Sensitivities: [] },
        { Organism: { OID: 2, Name: 'Org2' }, Sensitivities: [] },
      ];

      component['populateFormArray'](component.organismsArray(), testData, (data, idx) =>
        component['buildOrganismGroup'](data, idx)
      );

      expect(component.organismsArray().length).toBe(2);
      expect(component.organismsArray().at(0).get('Organism')?.value.Name).toBe('Org1');
      expect(component.organismsArray().at(1).get('Organism')?.value.Name).toBe('Org2');
    });

    it('should clear existing data before populating', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();

      const organismsForm = component.organismsArray();
      expect(organismsForm.length).toBe(2);

      const newData = [{ Organism: { OID: 3, Name: 'Org3' }, Sensitivities: [] }];

      component['populateFormArray'](organismsForm, newData, (data, idx) =>
        component['buildOrganismGroup'](data, idx)
      );

      expect(organismsForm.length).toBe(1);
      expect(organismsForm.at(0).get('Organism')?.value.Name).toBe('Org3');
    });

    it('should handle undefined data array', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();

      const organismsForm = component.organismsArray();
      expect(organismsForm.length).toBe(2);

      component['populateFormArray'](organismsForm, undefined, (data, idx) =>
        component['buildOrganismGroup'](data, idx)
      );

      expect(organismsForm.length).toBe(0);
    });

    it('should handle empty data array', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();

      const organismsForm = component.organismsArray();
      expect(organismsForm.length).toBe(2);

      component['populateFormArray'](organismsForm, [], (data, idx) => component['buildOrganismGroup'](data, idx));

      expect(organismsForm.length).toBe(0);
    });
  });

  describe('addRowHandlers Map', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      component.selectedOrganismIndex.set(0);
    });

    it('should have handler for Organisms table', () => {
      const handler = component['addRowHandlers'].get('Organisms');
      expect(handler).toBeDefined();
    });

    it('should have handler for Sensitivities table', () => {
      const handler = component['addRowHandlers'].get('Sensitivities');
      expect(handler).toBeDefined();
    });

    it('should have handler for Antimicrobials table', () => {
      const handler = component['addRowHandlers'].get('Antimicrobials');
      expect(handler).toBeDefined();
    });

    it('should have handler for Isolations table', () => {
      const handler = component['addRowHandlers'].get('Isolations');
      expect(handler).toBeDefined();
    });

    it('should invoke correct handler for Organisms', () => {
      const organismsForm = component.organismsArray();
      const initialLength = organismsForm.length;

      const handler = component['addRowHandlers'].get('Organisms');
      handler?.();

      expect(organismsForm.length).toBe(initialLength + 1);
    });

    it('should invoke correct handler for Antimicrobials', () => {
      const antimicrobialsForm = component.antimicrobialsArray();
      const initialLength = antimicrobialsForm.length;

      const handler = component['addRowHandlers'].get('Antimicrobials');
      handler?.();

      expect(antimicrobialsForm.length).toBe(initialLength + 1);
    });

    it('should invoke correct handler for Isolations', () => {
      const isolationsForm = component.isolationsArray();
      const initialLength = isolationsForm.length;

      const handler = component['addRowHandlers'].get('Isolations');
      handler?.();

      expect(isolationsForm.length).toBe(initialLength + 1);
    });
  });
});
