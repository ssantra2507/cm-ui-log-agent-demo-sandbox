import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { RaceEthnicityComponent } from './race-ethnicity.component';
import { HCMService } from 'projects/cm-midas-api';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormArray, FormControl, FormGroup, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('RaceEthnicityComponent', () => {
  let component: RaceEthnicityComponent;
  let fixture: ComponentFixture<RaceEthnicityComponent>;
  let cmCaseManagementService: CmCaseManagementService;

  const mockHCMService = {
    getSDOHClassGroup: jasmine.createSpy('getSDOHClassGroup'),
  };

  const mockCmService = {
    updateGridSelection: jasmine.createSpy('updateGridSelection'),
    getIsTabSwitched: jasmine.createSpy('getIsTabSwitched'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RaceEthnicityComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: HCMService, useValue: mockHCMService },
        { provide: CmCaseManagementService, useValue: mockCmService },
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RaceEthnicityComponent);
    component = fixture.componentInstance;
    component.theForm = new FormArray([
      new FormGroup({
        Race: new FormControl({ OID: 1, Name: 'White', Code: 'W' }),
        RaceEthnicities: new FormArray([
          new FormGroup({
            RaceEthnicity: new FormControl({ OID: 0, Name: '', Code: '' }),
            RaceEthnicityName: new FormControl(''),
          }),
        ]),
      }),
    ]) as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should call initialConfig and set up tableData and tableParam', () => {
      component.ngOnInit();
      expect(component.tableData).toBeDefined();
      expect(component.tableData.length).toBe(2);
      expect(component.tableParam).toBeDefined();
      expect(component.tableParam.id).toBe('SDOHRaceEthnicityGroups');
    });
  });

  describe('INITIAL STATE', () => {
    it('should have isDataChanged as false', () => {
      expect(component.isDataChanged).toBeFalse();
    });

    it('should have checkData as true', () => {
      expect(component.checkData).toBeTrue();
    });

    it('should have currentindex as null', () => {
      expect(component.currentindex).toBeNull();
    });

    it('should have disableEthnicity as false', () => {
      expect(component.disableEthnicity).toBeFalse();
    });
  });

  describe('removeItem', () => {
    it('should remove items from FormArray except the last one', () => {
      const fa = new FormArray([
        new FormControl('a'),
        new FormControl('b'),
        new FormControl('c'),
      ]) as UntypedFormArray;
      component.removeItem(fa, 3);
      expect(fa.length).toBe(1);
    });

    it('should not remove any items when length is 1', () => {
      const fa = new FormArray([new FormControl('a')]) as UntypedFormArray;
      component.removeItem(fa, 1);
      expect(fa.length).toBe(1);
    });

    it('should not remove any items when length is 0', () => {
      const fa = new FormArray([]) as UntypedFormArray;
      component.removeItem(fa, 0);
      expect(fa.length).toBe(0);
    });
  });

  describe('updateSelectedIndex', () => {
    it('should call cmcasemanagement.updateGridSelection with index and gridName', () => {
      component.updateSelectedIndex(2, 'SDOHRaceEthnicityGroups');
      expect(mockCmService.updateGridSelection).toHaveBeenCalledWith(2, 'SDOHRaceEthnicityGroups');
    });
  });

  describe('getSelectedRowIndex', () => {
    it('should set selectedIndex and race from the selected row', () => {
      component.getSelectedRowIndex(0);
      expect(component.selectedIndex).toBe(0);
      expect(component.race).toBe(1);
    });
  });

  describe('validationError', () => {
    it('should call Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const result = component.validationError(new FormControl(''));
      expect(spy).toHaveBeenCalled();
      expect(result).toBeFalsy();
    });
  });

  describe('getNewRow', () => {
    it('should set disableEthnicity to true', () => {
      component.getNewRow();
      expect(component.disableEthnicity).toBeTrue();
    });
  });

  describe('getControls', () => {
    it('should return controls from a FormArray', () => {
      const form = new FormGroup({
        items: new FormArray([new FormControl('a'), new FormControl('b')]),
      });
      const result = component.getControls(form, 'items');
      expect(result.length).toBe(2);
    });

    it('should return undefined when field does not exist', () => {
      const form = new FormGroup({});
      const result = component.getControls(form, 'nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('validateRace', () => {
    it('should set duplicateValue for duplicate race OIDs', () => {
      component.theForm = new FormArray([
        new FormGroup({ Race: new FormControl({ OID: 1, Name: 'White', Code: 'W' }), RaceEthnicities: new FormArray([]) }),
        new FormGroup({ Race: new FormControl({ OID: 1, Name: 'White', Code: 'W' }), RaceEthnicities: new FormArray([]) }),
      ]) as any;
      component.selectedIndex = 0;
      component.validateRace('Race');
      expect(component.duplicateValue.length).toBeGreaterThan(0);
    });

    it('should not set duplicateValue when no duplicates', () => {
      component.theForm = new FormArray([
        new FormGroup({ Race: new FormControl({ OID: 1, Name: 'White', Code: 'W' }), RaceEthnicities: new FormArray([]) }),
        new FormGroup({ Race: new FormControl({ OID: 2, Name: 'Black', Code: 'B' }), RaceEthnicities: new FormArray([]) }),
      ]) as any;
      component.selectedIndex = 0;
      component.validateRace('Race');
      expect(component.duplicateValue.length).toBe(0);
    });
  });
});
