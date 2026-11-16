import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { SociodemographicInfoComponent } from './sociodemographic-info.component';
import { HCMService } from 'projects/cm-midas-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BehaviorSubject, of, EMPTY } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { Idle } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrService } from 'ngx-toastr';
import {
  AuthService,
  Configuration,
  BASE_PATH,
  DictionaryService as ApiDictionaryService,
  NeonatalService as ApiNeonatalService,
  QMService as ApiQMService,
} from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { HomeService } from 'src/cm-services/public-api';
import { FavoritesService } from 'src/cm-services/public-api';
import { Subject } from 'rxjs';

describe('SociodemographicInfoComponent', () => {
  let component: SociodemographicInfoComponent;
  let fixture: ComponentFixture<SociodemographicInfoComponent>;
  let inlineErrorSubject: BehaviorSubject<boolean>;

  const mockHCMService = {
    getSDOHClassGroup: jasmine.createSpy('getSDOHClassGroup').and.returnValue(
      of({ SDOHClass: { Name: 'TestClass' }, SDOHGroup: { Name: 'TestGroup' } })
    ),
  };

  function buildForm(): FormGroup {
    return new FormGroup({
      SDOHSex: new FormControl(''),
      SDOHSexOther: new FormControl(''),
      SDOHSexualOrientation: new FormControl(''),
      SDOHSexualOrientationOther: new FormControl(''),
      SDOHGenderIdentity: new FormControl(''),
      SDOHGenderIdentityOther: new FormControl(''),
      SDOHTerms: new FormArray([
        new FormGroup({
          Term: new FormControl({ OID: 0, Name: '', Code: '' }),
          SDOHClassName: new FormControl(''),
          SDOHGroupName: new FormControl(''),
          SDOHTermDate: new FormControl(''),
          Notes: new FormControl(''),
        }),
      ]),
    });
  }

  beforeEach(async () => {
    inlineErrorSubject = new BehaviorSubject<boolean>(false);
    mockHCMService.getSDOHClassGroup.calls.reset();

    await TestBed.configureTestingModule({
      imports: [SociodemographicInfoComponent, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: HCMService, useValue: mockHCMService },
        { provide: CommonPropertiesService, useValue: { inlineError: inlineErrorSubject } },
        { provide: CoreService, useValue: {} },
        { provide: ApiCoreService, useValue: {} },
        {
          provide: Idle,
          useValue: {
            setTimeout: jasmine.createSpy('setTimeout'),
            setInterrupts: jasmine.createSpy('setInterrupts'),
            onIdleStart: new Subject<void>(),
            onIdleEnd: new Subject<void>(),
            onTimeout: new Subject<void>(),
          },
        },
        { provide: Keepalive, useValue: {} },
        { provide: ToastrService, useValue: {} },
        { provide: BASE_PATH, useValue: '' },
        { provide: Configuration, useValue: new Configuration() },
        { provide: HomeService, useValue: {} },
        { provide: FavoritesService, useValue: {} },
        AuthService,
        CMValidators,
        // LockingService now depends on the generated QMService and NeonatalService, which are @Injectable()
        // (not providedIn:'root'), so they must be provided here (same fix as favoritelookup.component.spec.ts).
        ApiQMService,
        ApiNeonatalService,
        ApiDictionaryService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SociodemographicInfoComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have SDOHSex as false', () => {
      expect(component.SDOHSex).toBeFalse();
    });

    it('should have SDOHSexualOrientation as false', () => {
      expect(component.SDOHSexualOrientation).toBeFalse();
    });

    it('should have SDOHGenderIdentity as false', () => {
      expect(component.SDOHGenderIdentity).toBeFalse();
    });

    it('should have empty tableData array', () => {
      expect(component.tableData).toEqual([]);
    });

    it('should have selectedIndex undefined', () => {
      expect(component.selectedIndex).toBeUndefined();
    });

    it('should have term undefined', () => {
      expect(component.term).toBeUndefined();
    });

    it('should have @Output selectedindexfromassesment defined', () => {
      expect(component.selectedindexfromassesment).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should set up tableData with 5 columns', () => {
      component.ngOnInit();
      expect(component.tableData.length).toBe(5);
    });

    it('should set up tableParam with id SDOHTerms', () => {
      component.ngOnInit();
      expect(component.tableParam).toBeDefined();
      expect(component.tableParam.id).toBe('SDOHTerms');
    });

    it('should set genderOptionList with 4 options', () => {
      component.ngOnInit();
      expect(component.genderOptionList.length).toBe(4);
      expect(component.genderOptionList[0].key).toBe('M');
      expect(component.genderOptionList[1].key).toBe('F');
      expect(component.genderOptionList[2].key).toBe('U');
      expect(component.genderOptionList[3].key).toBe('O');
    });

    it('should call updatedValue when SDOHSex is "O"', () => {
      component.theForm.get('SDOHSex').setValue('O');
      const spy = spyOn(component, 'updatedValue');
      component.ngOnInit();
      expect(spy).toHaveBeenCalledWith(jasmine.objectContaining({ detail: 'O' }), 'SDOHSex');
    });

    it('should NOT call updatedValue when SDOHSex is not "O"', () => {
      component.theForm.get('SDOHSex').setValue('M');
      const spy = spyOn(component, 'updatedValue');
      component.ngOnInit();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should set selectedIndex and call getClassAndGroup when customGridState.SDOHTerms.Status is truthy', () => {
      component.customGridState = {
        SDOHTerms: { ID: 0, Status: true },
      } as any;
      const spy = spyOn(component, 'getClassAndGroup');
      component.ngOnInit();
      expect(component.selectedIndex).toBe(0);
      expect(spy).toHaveBeenCalled();
    });

    it('should NOT set selectedIndex when customGridState is undefined', () => {
      component.customGridState = undefined;
      component.ngOnInit();
      // selectedIndex will not be set from customGridState path
      expect(component.selectedIndex).toBeUndefined();
    });

    it('should NOT set selectedIndex when customGridState.SDOHTerms.Status is false', () => {
      component.customGridState = {
        SDOHTerms: { ID: 2, Status: false },
      } as any;
      component.ngOnInit();
      expect(component.selectedIndex).toBeUndefined();
    });
  });

  describe('checkNoteValid', () => {
    it('should set Notes error when inline error is true and form is VALID', () => {
      component.selectedIndex = 0;
      component.ngOnInit();
      // Form is VALID by default since all controls have no validators
      inlineErrorSubject.next(true);
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      const notes = (fa[0] as FormGroup).get('Notes');
      expect(notes.errors).toEqual({ incorrect: true });
    });

    it('should clear Notes error when inline error is false and form is INVALID', () => {
      component.selectedIndex = 0;
      component.ngOnInit();
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      const notes = (fa[0] as FormGroup).get('Notes');
      // Make the form INVALID by setting an error on Notes
      notes.setErrors({ incorrect: true });
      // Now emit false - should clear the error
      inlineErrorSubject.next(false);
      expect(notes.errors).toBeNull();
    });

    it('should not modify Notes when data is false and form is VALID', () => {
      component.selectedIndex = 0;
      component.ngOnInit();
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      const notes = (fa[0] as FormGroup).get('Notes');
      // Form is VALID and data is false => neither branch
      inlineErrorSubject.next(false);
      expect(notes.errors).toBeNull();
    });

    it('should not modify Notes when data is true and form is INVALID', () => {
      component.selectedIndex = 0;
      component.ngOnInit();
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      // Make form INVALID via another control
      component.theForm.get('SDOHSex').setErrors({ required: true });
      inlineErrorSubject.next(true);
      const notes = (fa[0] as FormGroup).get('Notes');
      // Notes should not have the 'incorrect' error set by checkNoteValid
      expect(notes.errors).toBeNull();
    });
  });

  // AB#1804621 - inlineError is a root BehaviorSubject; an unreleased subscription kept every closed DP form alive.
  describe('ngOnDestroy (AB#1804621)', () => {
    it('should release the inlineError subscription', () => {
      component.ngOnInit();
      const before = inlineErrorSubject.observers.length;

      component.ngOnDestroy();

      expect(inlineErrorSubject.observers.length).toBe(before - 1);
    });

    it('should not touch the form when inlineError emits after destroy', () => {
      component.selectedIndex = 0;
      component.ngOnInit();
      component.ngOnDestroy();

      inlineErrorSubject.next(true);

      const notes = (component.getControls(component.theForm, 'SDOHTerms')[0] as FormGroup).get('Notes');
      expect(notes.errors).toBeNull();
    });
  });

  describe('updatedValue', () => {
    it('should set field value from event.detail', () => {
      component.updatedValue({ detail: 'M' }, 'SDOHSex');
      expect(component.theForm.get('SDOHSex').value).toBe('M');
      expect(component.SDOHSex).toBeFalse();
    });

    it('should set field flag to true when detail is "O"', () => {
      component.updatedValue({ detail: 'O' }, 'SDOHSex');
      expect(component.SDOHSex).toBeTrue();
    });

    it('should set validators on SDOHSexOther when detail is "O"', () => {
      component.updatedValue({ detail: 'O' }, 'SDOHSex');
      expect(component.theForm.get('SDOHSexOther').validator).toBeTruthy();
    });

    it('should clear SDOHSexOther and mark dirty when isSDOHSex=true, detail="O", and value changed', () => {
      component.theForm.get('SDOHSex').setValue('M');
      component.theForm.get('SDOHSexOther').setValue('previous');
      component.updatedValue({ detail: 'O' }, 'SDOHSex', true);
      expect(component.theForm.get('SDOHSexOther').value).toBe('');
      expect(component.theForm.get('SDOHSex').dirty).toBeTrue();
      expect(component.theForm.get('SDOHSex').touched).toBeTrue();
    });

    it('should NOT clear SDOHSexOther when isSDOHSex=true, detail="O", and value is the same', () => {
      component.theForm.get('SDOHSex').setValue('O');
      component.theForm.get('SDOHSexOther').setValue('existing');
      component.updatedValue({ detail: 'O' }, 'SDOHSex', true);
      expect(component.theForm.get('SDOHSexOther').value).toBe('existing');
    });

    it('should clear validators and mark dirty when isSDOHSex=true, detail!="O", and value changed', () => {
      component.theForm.get('SDOHSex').setValue('O');
      component.updatedValue({ detail: 'F' }, 'SDOHSex', true);
      expect(component.SDOHSex).toBeFalse();
      expect(component.theForm.get('SDOHSex').dirty).toBeTrue();
      expect(component.theForm.get('SDOHSex').touched).toBeTrue();
    });

    it('should NOT mark dirty when isSDOHSex=true, detail!="O", and value is the same', () => {
      component.theForm.get('SDOHSex').setValue('F');
      component.updatedValue({ detail: 'F' }, 'SDOHSex', true);
      expect(component.theForm.get('SDOHSex').dirty).toBeFalse();
    });

    it('should set field flag to true when event.Name is "Other"', () => {
      component.updatedValue({ Name: 'Other' }, 'SDOHGenderIdentity');
      expect(component.SDOHGenderIdentity).toBeTrue();
    });

    it('should set validators on fieldNameOther when event.Name is "Other"', () => {
      component.updatedValue({ Name: 'Other' }, 'SDOHGenderIdentity');
      expect(component.theForm.get('SDOHGenderIdentityOther').validator).toBeTruthy();
    });

    it('should clear Other field value when event.Name is not "Other"', () => {
      component.theForm.get('SDOHGenderIdentityOther').setValue('custom');
      component.updatedValue({ Name: 'Male' }, 'SDOHGenderIdentity');
      expect(component.theForm.get('SDOHGenderIdentityOther').value).toBe('');
    });

    it('should clear validators on Other field when event.Name is not "Other"', () => {
      component.theForm.get('SDOHSexualOrientationOther').setValidators(() => ({ required: true }));
      component.updatedValue({ Name: 'Straight' }, 'SDOHSexualOrientation');
      expect(component.theForm.get('SDOHSexualOrientationOther').validator).toBeNull();
    });

    it('should reset field flag to false before processing event', () => {
      component.SDOHSex = true;
      component.updatedValue({ detail: 'M' }, 'SDOHSex');
      expect(component.SDOHSex).toBeFalse();
    });
  });

  describe('hasError', () => {
    it('should delegate to Utilities.hasError', () => {
      const spy = spyOn(Utilities, 'hasError').and.returnValue(false);
      const control = new FormControl('');
      const result = component.hasError(control);
      expect(spy).toHaveBeenCalledWith(control, component.saveClicked);
      expect(result).toBeFalse();
    });

    it('should return true when Utilities.hasError returns true', () => {
      spyOn(Utilities, 'hasError').and.returnValue(true);
      expect(component.hasError(new FormControl(''))).toBeTrue();
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Required');
      const control = new FormControl('');
      const result = component.validationError(control);
      expect(spy).toHaveBeenCalledWith(control);
      expect(result).toBe('Required');
    });

    it('should return false when Utilities.validationError returns false', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      expect(component.validationError(new FormControl(''))).toBeFalse();
    });
  });

  describe('getSelectedRowIndex', () => {
    it('should set selectedIndex and term OID from selected row', () => {
      component.getSelectedRowIndex(0);
      expect(component.selectedIndex).toBe(0);
      expect(component.term).toBe(0);
    });

    it('should update term OID when Term has a valid OID', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Term').setValue({ OID: 42, Name: 'Test', Code: 'T' });
      component.getSelectedRowIndex(0);
      expect(component.term).toBe(42);
    });
  });

  describe('getClassAndGroup', () => {
    beforeEach(() => {
      component.selectedIndex = 0;
    });

    it('should clear class and group when Term OID is 0 and no note/date', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('SDOHClassName').setValue('OldClass');
      (fa[0] as FormGroup).get('SDOHGroupName').setValue('OldGroup');
      component.getClassAndGroup();
      expect((fa[0] as FormGroup).get('SDOHClassName').value).toBe('');
      expect((fa[0] as FormGroup).get('SDOHGroupName').value).toBe('');
    });

    it('should set validators on Term when OID is 0 and note has value', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Notes').setValue('Some note');
      component.getClassAndGroup();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.validator).toBeTruthy();
    });

    it('should set validators on Term when OID is 0 and termDate has value', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('SDOHTermDate').setValue('2024-01-01');
      component.getClassAndGroup();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.validator).toBeTruthy();
    });

    it('should call hcmService.getSDOHClassGroup when OID !== 0 and OID !== this.term', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Term').setValue({ OID: 5, Name: 'Test', Code: 'T' });
      component.term = 3; // different from OID 5
      mockHCMService.getSDOHClassGroup.and.returnValue(
        of({ SDOHClass: { Name: 'NewClass' }, SDOHGroup: { Name: 'NewGroup' } })
      );
      component.getClassAndGroup();
      expect(mockHCMService.getSDOHClassGroup).toHaveBeenCalledWith(5);
      expect((fa[0] as FormGroup).get('SDOHClassName').value).toBe('NewClass');
      expect((fa[0] as FormGroup).get('SDOHGroupName').value).toBe('NewGroup');
    });

    it('should NOT update class/group when hcmService returns falsy response', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Term').setValue({ OID: 5, Name: 'Test', Code: 'T' });
      (fa[0] as FormGroup).get('SDOHClassName').setValue('Existing');
      component.term = 3;
      mockHCMService.getSDOHClassGroup.and.returnValue(of(null));
      component.getClassAndGroup();
      expect((fa[0] as FormGroup).get('SDOHClassName').value).toBe('Existing');
    });

    it('should NOT call hcmService when OID equals this.term', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Term').setValue({ OID: 5, Name: 'Test', Code: 'T' });
      component.term = 5; // same as OID
      mockHCMService.getSDOHClassGroup.calls.reset();
      component.getClassAndGroup();
      expect(mockHCMService.getSDOHClassGroup).not.toHaveBeenCalled();
    });
  });

  describe('updateSelectedIndex', () => {
    it('should emit selectedindexfromassesment with index and gridName', () => {
      const emitSpy = spyOn(component.selectedindexfromassesment, 'emit');
      component.updateSelectedIndex(1, 'SDOHTerms');
      expect(emitSpy).toHaveBeenCalledWith({ selectedIndex: 1, gridname: 'SDOHTerms' });
    });
  });

  describe('getControls', () => {
    it('should return controls from a FormArray', () => {
      const result = component.getControls(component.theForm, 'SDOHTerms');
      expect(result.length).toBe(1);
    });

    it('should return undefined for non-existent field', () => {
      const result = component.getControls(component.theForm, 'nonexistent');
      expect(result).toBeUndefined();
    });

    it('should return undefined when form is null', () => {
      const result = component.getControls(null, 'SDOHTerms');
      expect(result).toBeUndefined();
    });
  });

  describe('validateTerms', () => {
    beforeEach(() => {
      component.selectedIndex = 0;
    });

    it('should set required validator when notes has value', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Notes').setValue('Some note');
      component.validateTerms();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.validator).toBeTruthy();
    });

    it('should set required validator when termDate has value', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('SDOHTermDate').setValue('2024-01-01');
      component.validateTerms();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.validator).toBeTruthy();
    });

    it('should clear validators when both notes and date are empty strings', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Notes').setValue('');
      (fa[0] as FormGroup).get('SDOHTermDate').setValue('');
      component.validateTerms();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.errors).toBeNull();
    });

    it('should clear validators when both notes and date are null', () => {
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Notes').setValue(null);
      (fa[0] as FormGroup).get('SDOHTermDate').setValue(null);
      component.validateTerms();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.errors).toBeNull();
    });
  });

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls', () => {
      const spy = spyOn(Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('saveDatatoStore', () => {
    it('should return object with searchValue', () => {
      component.ngOnInit();
      component.tableParam.searchData.searchValue = 'test';
      const result = component.saveDatatoStore();
      expect(result.searchValue).toBe('test');
    });

    it('should return empty searchValue when no search has been performed', () => {
      component.ngOnInit();
      const result = component.saveDatatoStore();
      expect(result.searchValue).toBe('');
    });
  });

  describe('updateDataFromStore', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should update tableParam searchValue from stored data', () => {
      component.updateDataFromStore({ searchValue: 'stored' } as any);
      expect(component.tableParam.searchData.searchValue).toBe('stored');
    });

    it('should not update searchValue when stored data has empty searchValue', () => {
      component.tableParam.searchData.searchValue = 'existing';
      component.updateDataFromStore({ searchValue: '' } as any);
      expect(component.tableParam.searchData.searchValue).toBe('existing');
    });
  });

  describe('initialConfig (via ngOnInit)', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should configure tableData column headers correctly', () => {
      expect(component.tableData[0].tableHeader.headerName).toBe('SDOH term');
      expect(component.tableData[1].tableHeader.headerName).toBe('SDOH group');
      expect(component.tableData[2].tableHeader.headerName).toBe('SDOH class');
      expect(component.tableData[3].tableHeader.headerName).toBe('Date entered');
      expect(component.tableData[4].tableHeader.headerName).toBe('Notes');
    });

    it('should set formControl names on tableData', () => {
      expect(component.tableData[0].formControl).toBe('Term');
      expect(component.tableData[1].formControl).toBe('SDOHGroupName');
      expect(component.tableData[2].formControl).toBe('SDOHClassName');
      expect(component.tableData[3].formControl).toBe('SDOHTermDate');
      expect(component.tableData[4].formControl).toBe('Notes');
    });

    it('should set isSearchable on first 4 columns only', () => {
      expect(component.tableData[0].isSearchable).toBeTrue();
      expect(component.tableData[1].isSearchable).toBeTrue();
      expect(component.tableData[2].isSearchable).toBeTrue();
      expect(component.tableData[3].isSearchable).toBeTrue();
      expect(component.tableData[4].isSearchable).toBeUndefined();
    });

    it('should configure tableParam with correct properties', () => {
      expect(component.tableParam.cssClass).toBe('color-table');
      expect(component.tableParam.dataKey).toBe('value.FieldID');
      expect(component.tableParam.scrollHeight).toBe(240);
      expect(component.tableParam.lazy).toBeTrue();
      expect(component.tableParam.addText).toBe('Add term');
      expect(component.tableParam.editText).toBe('Edit term');
      expect(component.tableParam.deleteTitle).toBe('SDOH term?');
      expect(component.tableParam.SelectionRequired).toBeTrue();
      expect(component.tableParam.isExpandInError).toBeTrue();
    });

    it('should configure searchData in tableParam', () => {
      expect(component.tableParam.searchData.searchValue).toBe('');
      expect(component.tableParam.searchData.searchPlaceholder).toBe('Filter entries');
    });

    it('should configure headerConfigSort with 4 entries', () => {
      expect(component.tableParam.headerConfigSort.length).toBe(4);
      expect(component.tableParam.headerConfigSort[0].field).toBe('Term');
      expect(component.tableParam.headerConfigSort[0].isDictionary).toBeTrue();
      expect(component.tableParam.headerConfigSort[3].dataType).toBe('date');
    });
  });
});
