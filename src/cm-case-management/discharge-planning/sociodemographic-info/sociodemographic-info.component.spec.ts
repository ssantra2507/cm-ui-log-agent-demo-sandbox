import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { SociodemographicInfoComponent } from './sociodemographic-info.component';
import { HCMService } from 'projects/cm-midas-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormArray, FormControl, FormGroup, UntypedFormArray } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { Idle } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrService } from 'ngx-toastr';
import { AuthService, Configuration, BASE_PATH } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { HomeService } from 'src/cm-services/public-api';
import { FavoritesService } from 'src/cm-services/public-api';

describe('SociodemographicInfoComponent', () => {
  let component: SociodemographicInfoComponent;
  let fixture: ComponentFixture<SociodemographicInfoComponent>;
  let inlineErrorSubject: BehaviorSubject<boolean>;

  const mockHCMService = {
    getSDOHClassGroup: jasmine.createSpy('getSDOHClassGroup').and.returnValue(
      of({ SDOHClass: { Name: 'TestClass' }, SDOHGroup: { Name: 'TestGroup' } })
    ),
  };

  beforeEach(async () => {
    inlineErrorSubject = new BehaviorSubject<boolean>(false);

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
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SociodemographicInfoComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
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
  });

  it('should create', () => {
    expect(component).toBeTruthy();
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
      expect(component.genderOptionList[3].key).toBe('O');
    });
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

    it('should set field flag to true when event.Name is "Other"', () => {
      component.updatedValue({ Name: 'Other' }, 'SDOHGenderIdentity');
      expect(component.SDOHGenderIdentity).toBeTrue();
    });

    it('should clear Other field and validators when event.Name is not "Other"', () => {
      component.theForm.get('SDOHGenderIdentityOther').setValue('custom');
      component.updatedValue({ Name: 'Male' }, 'SDOHGenderIdentity');
      expect(component.theForm.get('SDOHGenderIdentityOther').value).toBe('');
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue(false);
      const result = component.validationError(new FormControl(''));
      expect(spy).toHaveBeenCalled();
      expect(result).toBeFalsy();
    });
  });

  describe('hasError', () => {
    it('should delegate to Utilities.hasError', () => {
      const spy = spyOn(Utilities, 'hasError').and.returnValue(false);
      const result = component.hasError(new FormControl(''));
      expect(spy).toHaveBeenCalled();
      expect(result).toBeFalse();
    });
  });

  describe('getSelectedRowIndex', () => {
    it('should set selectedIndex and term from selected row', () => {
      component.getSelectedRowIndex(0);
      expect(component.selectedIndex).toBe(0);
      expect(component.term).toBe(0);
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
  });

  describe('updateSelectedIndex', () => {
    it('should emit selectedindexfromassesment with index and gridName', () => {
      const emitSpy = spyOn(component.selectedindexfromassesment, 'emit');
      component.updateSelectedIndex(1, 'SDOHTerms');
      expect(emitSpy).toHaveBeenCalledWith({ selectedIndex: 1, gridname: 'SDOHTerms' });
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
  });

  describe('updateDataFromStore', () => {
    it('should update tableParam searchValue from stored data', () => {
      component.ngOnInit();
      component.updateDataFromStore({ searchValue: 'stored' } as any);
      expect(component.tableParam.searchData.searchValue).toBe('stored');
    });

    it('should not update searchValue when stored data has empty searchValue', () => {
      component.ngOnInit();
      component.tableParam.searchData.searchValue = 'existing';
      component.updateDataFromStore({ searchValue: '' } as any);
      expect(component.tableParam.searchData.searchValue).toBe('existing');
    });
  });

  describe('getClassAndGroup', () => {
    it('should clear class and group when Term OID is 0 and no note/date', () => {
      component.selectedIndex = 0;
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('SDOHClassName').setValue('OldClass');
      (fa[0] as FormGroup).get('SDOHGroupName').setValue('OldGroup');

      component.getClassAndGroup();

      expect((fa[0] as FormGroup).get('SDOHClassName').value).toBe('');
      expect((fa[0] as FormGroup).get('SDOHGroupName').value).toBe('');
    });
  });

  describe('validateTerms', () => {
    it('should set required validator when notes has value', () => {
      component.selectedIndex = 0;
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Notes').setValue('Some note');
      component.validateTerms();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.errors).toBeTruthy();
    });

    it('should clear validators when both notes and date are empty', () => {
      component.selectedIndex = 0;
      const fa = component.getControls(component.theForm, 'SDOHTerms');
      (fa[0] as FormGroup).get('Notes').setValue('');
      (fa[0] as FormGroup).get('SDOHTermDate').setValue('');
      component.validateTerms();
      const term = (fa[0] as FormGroup).get('Term');
      expect(term.errors).toBeNull();
    });
  });
});
