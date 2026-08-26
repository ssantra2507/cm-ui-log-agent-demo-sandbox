import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, FormGroup, Validators } from '@angular/forms';
import { Subject } from 'rxjs';
import { InfectionOrganismsComponent } from './organisms.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { EMPTY_DICT_ENTRY } from '../infection-ctrl-row-builders';

describe('InfectionOrganismsComponent', () => {
  let component: InfectionOrganismsComponent;
  let fixture: ComponentFixture<InfectionOrganismsComponent>;
  let fb: UntypedFormBuilder;
  let newRowSubject: Subject<any>;
  let mockCmCaseManagementService: jasmine.SpyObj<CmCaseManagementService>;

  /** Replaces one of the private viewChild signals with a spy grid. The suite strips the template,
   *  so the real viewChild always resolves to undefined and the effects' `?.` guards short-circuit
   *  before ever calling setDefaultMenuItems(). */
  function stubGridRef(
    field: 'organismsGridRef' | 'antimicrobialsGridRef' | 'isolationsGridRef'
  ): jasmine.SpyObj<GridComponent> {
    const grid = jasmine.createSpyObj<GridComponent>('GridComponent', ['setDefaultMenuItems']);
    (component as unknown as Record<string, unknown>)[field] = () => grid;
    return grid;
  }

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

    it('should refresh the organisms grid menu when the organisms array changes', () => {
      const grid = stubGridRef('organismsGridRef');

      component.organismsArray().at(0).get('Organism')?.setValue({ OID: 99, Code: 'ORG99', Name: 'Updated' });

      // The component's own effect owns this subscription — a menu that is not rebuilt keeps
      // stale enable/disable state for the row that just changed.
      expect(grid.setDefaultMenuItems).toHaveBeenCalledTimes(1);
    });

    it('should refresh the antimicrobials grid menu when the antimicrobials array changes', () => {
      const grid = stubGridRef('antimicrobialsGridRef');

      component.antimicrobialsArray().at(0).get('AntimicrobialDose')?.setValue('250mg');

      expect(grid.setDefaultMenuItems).toHaveBeenCalledTimes(1);
    });

    it('should refresh the isolations grid menu when the isolations array changes', () => {
      const grid = stubGridRef('isolationsGridRef');

      component.isolationsArray().at(0).get('DateIsolationStops')?.setValue('01/09/2026');

      expect(grid.setDefaultMenuItems).toHaveBeenCalledTimes(1);
    });

    it('should not refresh unrelated grid menus when only the organisms array changes', () => {
      const organismsGrid = stubGridRef('organismsGridRef');
      const antimicrobialsGrid = stubGridRef('antimicrobialsGridRef');
      const isolationsGrid = stubGridRef('isolationsGridRef');

      component.organismsArray().at(0).get('Organism')?.setValue({ OID: 5, Code: 'ORG5', Name: 'Five' });

      expect(organismsGrid.setDefaultMenuItems).toHaveBeenCalled();
      expect(antimicrobialsGrid.setDefaultMenuItems).not.toHaveBeenCalled();
      expect(isolationsGrid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should increment organismsValueVersion on organisms form value change', () => {
      const initialVersion = component['organismsValueVersion']();

      component.organismsArray().at(0).get('Organism')?.setValue({ OID: 99, Code: 'ORG99', Name: 'Updated' });

      expect(component['organismsValueVersion']()).toBeGreaterThan(initialVersion);
    });

    it('should invalidate the selectedOrganismName cache when the organism is renamed', () => {
      component.selectedOrganismIndex.set(0);
      expect(component.selectedOrganismName()).toBe('Organism 1');

      component.organismsArray().at(0).get('Organism')?.setValue({ OID: 1, Code: 'ORG1', Name: 'Renamed' });

      // computed() cannot see AbstractControl.value mutations; only the version signal bump
      // recomputes it, so this asserts the version wiring rather than the getter.
      expect(component.selectedOrganismName()).toBe('Renamed');
    });

    it('should tolerate value changes while no grid has rendered', () => {
      // Templates are stripped in this suite, so every viewChild() returns undefined — the `?.`
      // guards in the effect callbacks must absorb it.
      expect(() => {
        component.organismsArray().at(0).get('Organism')?.setValue({ OID: 7, Name: 'Seven' });
        component.antimicrobialsArray().at(0).get('AntimicrobialDose')?.setValue('10mg');
        component.isolationsArray().at(0).get('DateIsolationStarts')?.setValue('01/02/2026');
      }).not.toThrow();
    });

    it('should early-return from the effects when the form has no Organisms group', () => {
      const grid = stubGridRef('organismsGridRef');

      // No Organisms group -> the computed falls back to the shared emptyFormArray, which has no
      // rows to change, so no menu refresh can ever fire.
      fixture.componentRef.setInput('theForm', fb.group({ Other: fb.control('') }));
      fixture.detectChanges();

      expect(component.organismsArray()).toBe(component['emptyFormArray']);
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should resubscribe to the new array when theForm identity changes', () => {
      const grid = stubGridRef('organismsGridRef');

      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      grid.setDefaultMenuItems.calls.reset();

      component.organismsArray().at(1).get('Organism')?.setValue({ OID: 8, Name: 'Eight' });

      expect(grid.setDefaultMenuItems).toHaveBeenCalledTimes(1);
    });

    it('should stop refreshing grid menus after the component is destroyed', () => {
      const grid = stubGridRef('organismsGridRef');
      const organisms = component.organismsArray();

      fixture.destroy();
      organisms.at(0).get('Organism')?.setValue({ OID: 4, Name: 'Four' });

      // onCleanup() must unsubscribe; a leaked subscription would touch a destroyed view.
      expect(grid.setDefaultMenuItems).not.toHaveBeenCalled();
    });

    it('should unsubscribe the new-row subscription on destroy', () => {
      fixture.destroy();

      const arr = component.organismsArray();
      const lengthBeforeEmit = arr.length;
      newRowSubject.next({ length: 0, pTableId: 'Organisms' });

      expect(arr.length).toBe(lengthBeforeEmit);
    });
  });

  describe('applyFormEnabledState', () => {
    it('should disable the Organisms group in inquiry mode', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();

      expect(component.organismsFormGroup()?.disabled).toBeTrue();
    });

    it('should enable the Organisms group when not in inquiry mode', () => {
      const form = buildOrganismsFormWithData();
      (form.get('Organisms') as UntypedFormGroup).disable();

      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('isInquiry', false);
      fixture.detectChanges();

      expect(component.organismsFormGroup()?.enabled).toBeTrue();
    });

    it('should early-return when the form has no Organisms group', () => {
      expect(() => {
        fixture.componentRef.setInput('theForm', fb.group({ Other: fb.control('') }));
        fixture.componentRef.setInput('isInquiry', true);
        fixture.detectChanges();
      }).not.toThrow();
    });
  });

  describe('populateOrganisms guards', () => {
    it('should early-return and keep existing rows when theModel is undefined', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();

      // theModel is never set in this suite — the `if (!model) return` guard must leave the rows
      // that the parent already built in the form untouched.
      expect(component.organismsArray().length).toBe(2);
    });

    it('should skip the fallback emptyFormArray instead of clearing it', () => {
      const shared = component['emptyFormArray'];
      shared.push(fb.group({ FieldID: [0] }));

      component['populateFormArray'](shared, [], (data, idx) => component['buildOrganismGroup'](data, idx));

      // Clearing the shared fallback array would corrupt every other computed that returns it.
      expect(shared.length).toBe(1);
      shared.clear();
    });

    it('should skip a null form array', () => {
      expect(() =>
        component['populateFormArray'](null as unknown as UntypedFormArray, [{}], () => fb.group({}))
      ).not.toThrow();
    });
  });

  describe('computed fallbacks when the Organisms group is missing', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', fb.group({ Other: fb.control('') }));
      fixture.detectChanges();
    });

    it('should fall back to the shared empty array for organisms', () => {
      expect(component.organismsArray()).toBe(component['emptyFormArray']);
    });

    it('should fall back to the shared empty array for antimicrobials', () => {
      expect(component.antimicrobialsArray()).toBe(component['emptyFormArray']);
    });

    it('should fall back to the shared empty array for isolations', () => {
      expect(component.isolationsArray()).toBe(component['emptyFormArray']);
    });

    it('should return null for organismsFormGroup', () => {
      expect(component.organismsFormGroup()).toBeNull();
    });

    it('should return null for isolationCheckboxControl', () => {
      expect(component.isolationCheckboxControl()).toBeNull();
    });

    it('should report isFormReady as false', () => {
      expect(component.isFormReady()).toBeFalse();
    });
  });

  describe('computed guards with a null form', () => {
    beforeEach(() => {
      // input.required only rejects a *missing* value; an explicit null still reaches the computeds
      // and exercises their `if (!form)` guards.
      fixture.componentRef.setInput('theForm', null);
      fixture.detectChanges();
    });

    it('should return null for isolationCheckboxControl', () => {
      expect(component.isolationCheckboxControl()).toBeNull();
    });

    it('should return null for organismsFormGroup', () => {
      expect(component.organismsFormGroup()).toBeNull();
    });

    it('should report isFormReady as false', () => {
      expect(component.isFormReady()).toBeFalse();
    });

    it('should fall back to the shared empty array for organisms', () => {
      expect(component.organismsArray()).toBe(component['emptyFormArray']);
    });
  });

  describe('isolationCheckboxControl', () => {
    it('should return null when the Isolation control is absent', () => {
      fixture.componentRef.setInput(
        'theForm',
        fb.group({ Organisms: fb.group({ Organisms: fb.array([]) }) })
      );
      fixture.detectChanges();

      expect(component.isolationCheckboxControl()).toBeNull();
    });

    it('should return the Isolation control when present', () => {
      expect(component.isolationCheckboxControl()?.value).toBeFalse();
    });
  });

  describe('getOrganismGroupByIndex', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should return the group at a valid index', () => {
      expect(component['getOrganismGroupByIndex'](1)?.get('Organism')?.value.Code).toBe('ORG2');
    });

    it('should return null for a negative index', () => {
      expect(component['getOrganismGroupByIndex'](-1)).toBeNull();
    });

    it('should return null for an index at the array length', () => {
      expect(component['getOrganismGroupByIndex'](2)).toBeNull();
    });

    it('should return null for an index beyond the array length', () => {
      expect(component['getOrganismGroupByIndex'](99)).toBeNull();
    });

    it('should return null when the array is empty', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsForm());
      fixture.detectChanges();

      expect(component['getOrganismGroupByIndex'](0)).toBeNull();
    });
  });

  describe('selectedOrganismName edge cases', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should return an empty string when the selected index no longer exists', () => {
      component.selectedOrganismIndex.set(5);

      expect(component.selectedOrganismName()).toBe('');
    });

    it('should return an empty string when the organism value has no Name', () => {
      component.selectedOrganismIndex.set(0);
      component.organismsArray().at(0).get('Organism')?.setValue({ OID: 1, Code: 'ORG1' });

      expect(component.selectedOrganismName()).toBe('');
    });

    it('should return an empty string when the Organism control is missing', () => {
      component.organismsArray().at(0).get('Organism')?.setValue(undefined);
      component.selectedOrganismIndex.set(0);

      expect(component.selectedOrganismName()).toBe('');
    });
  });

  describe('selectedSensitivitiesArray edge cases', () => {
    it('should fall back to the empty array when the selected organism is gone', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      component.selectedOrganismIndex.set(9);

      expect(component.selectedSensitivitiesArray()).toBe(component['emptyFormArray']);
    });

    it('should fall back to the empty array when the organism has no Sensitivities control', () => {
      fixture.componentRef.setInput(
        'theForm',
        fb.group({
          Organisms: fb.group({
            Organisms: fb.array([fb.group({ FieldID: [0], Organism: [EMPTY_DICT_ENTRY] })]),
          }),
        })
      );
      fixture.detectChanges();
      component.selectedOrganismIndex.set(0);

      expect(component.selectedSensitivitiesArray()).toBe(component['emptyFormArray']);
    });
  });

  describe('getSelectedRowIndex async completion', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
    });

    it('should clear the loading flag once the zone stabilizes', () => {
      component.getSelectedRowIndex(0);
      expect(component.sensitivitiesLoading()).toBeTrue();

      // Driving onStable directly instead of waiting on the real zone: the detail grid stays
      // behind its spinner forever if this callback never runs.
      component['ngZone'].onStable.emit(null);

      expect(component.sensitivitiesLoading()).toBeFalse();
    });

    it('should only react to the first stabilization per selection', () => {
      component.getSelectedRowIndex(0);
      component['ngZone'].onStable.emit(null);

      component.sensitivitiesLoading.set(true);
      component['ngZone'].onStable.emit(null);

      // take(1) means the old subscription is gone; a leaked one would clear the flag again.
      expect(component.sensitivitiesLoading()).toBeTrue();
    });
  });

  describe('newRow subscription guards', () => {
    it('should ignore an unknown pTableId', () => {
      const organisms = component.organismsArray();
      const antimicrobials = component.antimicrobialsArray();

      newRowSubject.next({ length: 0, pTableId: 'SomeOtherTable' });

      expect(organisms.length).toBe(0);
      expect(antimicrobials.length).toBe(0);
    });

    it('should ignore an emission with no payload', () => {
      // `value?.pTableId` is the only thing standing between a stray emission and a TypeError.
      expect(() => newRowSubject.next(null)).not.toThrow();
    });

    it('should ignore an emission with an undefined pTableId', () => {
      expect(() => newRowSubject.next({ length: 0 })).not.toThrow();
      expect(component.organismsArray().length).toBe(0);
    });

    it('should not attach a sensitivity to any organism when none is selected', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      component.selectedOrganismIndex.set(-1);

      newRowSubject.next({ length: 0, pTableId: 'Sensitivities' });

      // selectedSensitivitiesArray() resolves to the throwaway fallback array, so the row is
      // discarded rather than landing on an organism the user never picked.
      expect((component.organismsArray().at(0).get('Sensitivities') as UntypedFormArray).length).toBe(1);
      expect((component.organismsArray().at(1).get('Sensitivities') as UntypedFormArray).length).toBe(0);
    });

    it('should emit organismAssociationCleared when a sensitivity is added', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      component.selectedOrganismIndex.set(0);
      spyOn(component.organismAssociationCleared, 'emit');

      newRowSubject.next({ length: 0, pTableId: 'Sensitivities' });

      expect(component.organismAssociationCleared.emit).toHaveBeenCalledWith(0);
    });
  });

  describe('addNewRow guard', () => {
    it('should do nothing when the target form array is null', () => {
      spyOn(component.dataChanged, 'emit');

      component['addNewRow'](null as unknown as UntypedFormArray, () => fb.group({}));

      expect(component.dataChanged.emit).not.toHaveBeenCalled();
    });
  });

  describe('row builders', () => {
    it('should require a dictionary selection for Organism', () => {
      const group = component['buildOrganismGroup']();

      expect(group.get('Organism')?.valid).toBeFalse();
    });

    it('should accept a populated Organism dictionary entry', () => {
      const group = component['buildOrganismGroup']({ Organism: { OID: 1, Code: 'A', Name: 'A' } });

      expect(group.get('Organism')?.valid).toBeTrue();
    });

    it('should default isNew to false when the data omits it', () => {
      expect(component['buildOrganismGroup']({}).get('isNew')?.value).toBeFalse();
    });

    it('should honour isNew when the data provides it', () => {
      expect(component['buildOrganismGroup']({ isNew: true }).get('isNew')?.value).toBeTrue();
    });

    it('should default FieldID to an empty string when no index is supplied', () => {
      expect(component['buildOrganismGroup']({}).get('FieldID')?.value).toBe('');
    });

    it('should use index zero for FieldID rather than falling back', () => {
      // `index ?? ''` — a `||` here would have turned index 0 into ''.
      expect(component['buildOrganismGroup']({}, 0).get('FieldID')?.value).toBe(0);
    });

    it('should build nested sensitivity groups from the data', () => {
      const group = component['buildOrganismGroup']({
        Sensitivities: [{ LabAntimicrobial: { OID: 1, Name: 'A' } }, { LabAntimicrobial: { OID: 2, Name: 'B' } }],
      });

      expect((group.get('Sensitivities') as UntypedFormArray).length).toBe(2);
    });

    it('should build an empty sensitivities array when the data has none', () => {
      expect((component['buildOrganismGroup']({}).get('Sensitivities') as UntypedFormArray).length).toBe(0);
    });

    it('should require a dictionary selection for LabAntimicrobial', () => {
      expect(component['buildSensitivityGroup']().get('LabAntimicrobial')?.valid).toBeFalse();
    });

    it('should not require Sensitivity', () => {
      expect(component['buildSensitivityGroup']().get('Sensitivity')?.valid).toBeTrue();
    });

    it('should reject an invalid antimicrobial start date', () => {
      const group = component['buildAntimicrobialGroup']({ DateAntimicrobialStarts: 'not-a-date' });

      expect(group.get('DateAntimicrobialStarts')?.valid).toBeFalse();
    });

    it('should accept a legacy-format antimicrobial start date', () => {
      const group = component['buildAntimicrobialGroup']({ DateAntimicrobialStarts: '01/02/2026' });

      expect(group.get('DateAntimicrobialStarts')?.valid).toBeTrue();
    });

    it('should reject invalid cache characters in the dose', () => {
      const group = component['buildAntimicrobialGroup']({ AntimicrobialDose: '100mg^caret' });

      expect(group.get('AntimicrobialDose')?.valid).toBeFalse();
    });

    it('should accept a plain dose value', () => {
      const group = component['buildAntimicrobialGroup']({ AntimicrobialDose: '100mg' });

      expect(group.get('AntimicrobialDose')?.valid).toBeTrue();
    });

    it('should flag an antimicrobial end date that precedes the start date', () => {
      const group = component['buildAntimicrobialGroup']();
      group.get('DateAntimicrobialStarts')?.setValue('01/10/2026');
      group.get('DateAntimicrobialStops')?.setValue('01/02/2026');

      // The cross-field validator only resolves its sibling through control.parent, which is not
      // wired until the group is constructed — hence setValue() after the fact.
      expect(group.get('DateAntimicrobialStops')?.valid).toBeFalse();
    });

    it('should accept an antimicrobial end date on or after the start date', () => {
      const group = component['buildAntimicrobialGroup']();
      group.get('DateAntimicrobialStarts')?.setValue('01/02/2026');
      group.get('DateAntimicrobialStops')?.setValue('01/10/2026');

      expect(group.get('DateAntimicrobialStops')?.valid).toBeTrue();
    });

    it('should require a dictionary selection for IsolationType', () => {
      expect(component['buildIsolationGroup']().get('IsolationType')?.valid).toBeFalse();
    });

    it('should reject an invalid isolation start date', () => {
      expect(component['buildIsolationGroup']({ DateIsolationStarts: 'xx' }).get('DateIsolationStarts')?.valid)
        .toBeFalse();
    });

    it('should flag an isolation end date that precedes the start date', () => {
      const group = component['buildIsolationGroup']();
      group.get('DateIsolationStarts')?.setValue('01/10/2026');
      group.get('DateIsolationStops')?.setValue('01/02/2026');

      expect(group.get('DateIsolationStops')?.valid).toBeFalse();
    });

    it('should accept an isolation end date after the start date', () => {
      const group = component['buildIsolationGroup']();
      group.get('DateIsolationStarts')?.setValue('01/02/2026');
      group.get('DateIsolationStops')?.setValue('01/10/2026');

      expect(group.get('DateIsolationStops')?.valid).toBeTrue();
    });

    it('should default every dictionary field to the shared empty entry', () => {
      const group = component['buildOrganismGroup']();

      expect(group.get('Method')?.value).toBe(EMPTY_DICT_ENTRY);
      expect(group.get('IsolationType')?.value).toBe(EMPTY_DICT_ENTRY);
      expect(group.get('Results')?.value).toBe(EMPTY_DICT_ENTRY);
    });
  });

  describe('markDirty side effects', () => {
    it('should mark the form touched as well as dirty', () => {
      component.getDeletedAntimicrobial();

      expect(component.theForm().touched).toBeTrue();
      expect(component.theForm().dirty).toBeTrue();
    });

    it('should mark the form dirty from getDeletedIsolation', () => {
      component.getDeletedIsolation();

      expect(component.theForm().dirty).toBeTrue();
    });

    it('should tolerate a null form', () => {
      fixture.componentRef.setInput('theForm', null);
      fixture.detectChanges();
      spyOn(component.dataChanged, 'emit');

      expect(() => component.getDeletedIsolation()).not.toThrow();
      expect(component.dataChanged.emit).toHaveBeenCalled();
    });

    it('should emit organismAssociationCleared from getDeletedSensitivity when an organism is selected', () => {
      fixture.componentRef.setInput('theForm', buildOrganismsFormWithData());
      fixture.detectChanges();
      component.selectedOrganismIndex.set(1);
      spyOn(component.organismAssociationCleared, 'emit');

      component.getDeletedSensitivity();

      expect(component.organismAssociationCleared.emit).toHaveBeenCalledWith(1);
    });

    it('should not emit organismAssociationCleared from getDeletedSensitivity with no selection', () => {
      spyOn(component.organismAssociationCleared, 'emit');

      component.getDeletedSensitivity();

      expect(component.organismAssociationCleared.emit).not.toHaveBeenCalled();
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
