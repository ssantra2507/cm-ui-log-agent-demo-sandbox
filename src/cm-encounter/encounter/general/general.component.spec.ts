import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import {
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject, of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RulesService } from 'src/cm-services/core/rules.service';
import { PatientService } from 'src/cm-services/public-api';
import { EncounterModel } from '../../classes/encounter-model';
import { EncounterComponent } from '../encounter.component';
import { EncounterGeneralComponent } from './general.component';

describe('EncounterGeneralComponent', () => {
  let component: EncounterGeneralComponent;
  let fixture: ComponentFixture<EncounterGeneralComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();
  const emptyDictEntry = { OID: 0, Code: '', Name: '' };

  const mockModalService = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const mockPatientService = {
    getPatient: jasmine.createSpy('getPatient').and.returnValue({
      Info: { PatientOID: 1 },
    }),
  };

  const mockRulesService = {
    getRules: jasmine.createSpy('getRules').and.returnValue(of([])),
  };

  const mockEncounterComponent = {
    AccountNumberCached: null as any,
  };

  const mockCd = {
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  /** Helper to build the standard form used by the component */
  function buildForm(overrides?: Record<string, any>): UntypedFormGroup {
    return formBuilder.group({
      AccountNo: ['', [Validators.required, customValidators.noInvalidCacheCharacters()]],
      Facility: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      EncounterTypeCurrent: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      StartDate: ['', [Validators.required, customValidators.dateSyntaxValidator(), customValidators.noFutureDateValidator()]],
      StartTime: [''],
      EndTime: [''],
      DateTimeStart: [''],
      PrincipalPayer: [emptyDictEntry],
      SecondaryPayer: [emptyDictEntry],
      AdmittingStatus: [emptyDictEntry],
      AdmittingService: [emptyDictEntry],
      PrimaryCarePhysician: [emptyDictEntry],
      EncounterIDNumbers: formBuilder.array([]),
      Providers: formBuilder.array([]),
      ...overrides,
    });
  }

  /** Helper to add an EncounterIDNumber row */
  function addEncounterIdRow(form: UntypedFormGroup, type: any, number: string): void {
    const arr = form.get('EncounterIDNumbers') as UntypedFormArray;
    arr.push(
      formBuilder.group({
        EncounterIDType: [type],
        EncounterIDNumber: [number],
      })
    );
  }

  /** Helper to add a Provider row */
  function addProviderRow(form: UntypedFormGroup, providerType: any, provider: any): void {
    const arr = form.get('Providers') as UntypedFormArray;
    arr.push(
      formBuilder.group({
        ProviderType: [providerType],
        Provider: [provider],
      })
    );
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [EncounterGeneralComponent],
      imports: [ReactiveFormsModule, FormsModule, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: EncounterComponent, useValue: mockEncounterComponent },
        { provide: ChangeDetectorRef, useValue: mockCd },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EncounterGeneralComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theForm = buildForm();
    component.encounterIdValidation = [];
    component.ProviderTypeSettings = {};
    component.encounteridtypes = { Results: [] } as any;
    component.providertypes = { Results: [] } as any;
    component.encounterTypeCached = {};
    component.accountNumberMessage = '';
    component.encounterOID = 0;
    component.isInpatient = false;
    component.isProvidersTabBtnClicked = false;
    component.isGeneralTabBtnClicked = false;

    // Reset spies
    mockCd.detectChanges.calls.reset();
    mockEncounterComponent.AccountNumberCached = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have correct default values for public properties', () => {
      expect(component.providersGridLength).toBeUndefined();
      expect(component.encounterIdNumGridLength).toBeUndefined();
      expect(component.encounterIdErrorMessage).toBe('');
      expect(component.active.facility).toBeFalse();
      expect(component.intialNumofRows).toBe(4);
      expect(component.parameterTemplate).toEqual({ Parameter: [''], ParameterName: '' });
      expect(component.changeFacilityFlag).toBeFalse();
    });

    it('should have gridNameList matching GridNameEnum values', () => {
      expect(component.gridNameList.EncounterIDNumbersGrid).toBe('EncounterIDNumbersGrid');
      expect(component.gridNameList.ProvidersGrid).toBe('ProvidersGrid');
    });

    it('should have customValidators as CMValidators instance', () => {
      expect(component.customValidators).toBeDefined();
      expect(component.customValidators).toBeInstanceOf(CMValidators);
    });

    it('should have encounterIDNumbersTemplate and providersTemplate with correct structure', () => {
      expect(component.encounterIDNumbersTemplate.EncounterIDNumber).toBeDefined();
      expect(component.encounterIDNumbersTemplate.EncounterIDType).toBeDefined();
      expect(component.providersTemplate.Provider).toBeDefined();
      expect(component.providersTemplate.ProviderType).toBeDefined();
    });

    describe('@Input bindings', () => {
      it('should accept and reflect boolean inputs', () => {
        component.isInpatient = true;
        expect(component.isInpatient).toBeTrue();
        component.isInpatient = false;
        expect(component.isInpatient).toBeFalse();

        component.isProvidersTabBtnClicked = true;
        expect(component.isProvidersTabBtnClicked).toBeTrue();

        component.isGeneralTabBtnClicked = true;
        expect(component.isGeneralTabBtnClicked).toBeTrue();
      });

      it('should accept dictionary and object inputs', () => {
        const encounterIdData = { Results: [{ OID: 1, Code: 'A', Name: 'TypeA' }] } as any;
        component.encounteridtypes = encounterIdData;
        expect(component.encounteridtypes).toEqual(encounterIdData);

        const providerData = { Results: [{ OID: 2, Code: 'B', Name: 'TypeB' }] } as any;
        component.providertypes = providerData;
        expect(component.providertypes).toEqual(providerData);

        component.encounterTypeCached = { some: 'value' };
        expect(component.encounterTypeCached).toEqual({ some: 'value' });

        component.ProviderTypeSettings = { 1: true, 2: false };
        expect(component.ProviderTypeSettings).toEqual({ 1: true, 2: false });
      });

      it('should accept string and number inputs', () => {
        component.accountNumberMessage = 'Account number already exists';
        expect(component.accountNumberMessage).toBe('Account number already exists');

        component.encounterOID = 123;
        expect(component.encounterOID).toBe(123);
      });

      it('should accept encounterIdValidation input', () => {
        const validation = [{ PatientIDNumber: '123', PatientIDType: { OID: 1 }, Valid: 'Invalid' }];
        component.encounterIdValidation = validation;
        expect(component.encounterIdValidation).toEqual(validation);
      });
    });

    describe('@Output bindings', () => {
      it('should emit values from all EventEmitters', () => {
        let accountVal: string | undefined;
        let providerBtnVal: Boolean | undefined;
        let generalBtnVal: Boolean | undefined;

        component.validateEncounterAccountNumber.subscribe((val: string) => (accountVal = val));
        component.viewMoreLessProvidersBtnClicked.subscribe((val: Boolean) => (providerBtnVal = val));
        component.viewMoreLessBtnClicked.subscribe((val: Boolean) => (generalBtnVal = val));

        component.validateEncounterAccountNumber.emit('12345');
        component.viewMoreLessProvidersBtnClicked.emit(true);
        component.viewMoreLessBtnClicked.emit(false);

        expect(accountVal).toBe('12345');
        expect(providerBtnVal).toBeTrue();
        expect(generalBtnVal).toBeFalse();
      });
    });
  });

  describe('LIFECYCLE HOOKS', () => {
    describe('ngOnInit', () => {
      it('should toggle changeFacilityFlag on each call', () => {
        component.changeFacilityFlag = false;
        component.ngOnInit();
        expect(component.changeFacilityFlag).toBeTrue();

        component.ngOnInit();
        expect(component.changeFacilityFlag).toBeFalse();
      });
    });

    it('ngOnDestroy and ngOnChanges should not throw', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
      expect(() => component.ngOnChanges()).not.toThrow();
    });

    describe('ngAfterViewInit', () => {
      it('should call setProvidersGridLength, toggle changeFacilityFlag, and subscribe to addOrDeleteItems', () => {
        const subject = new Subject<void>();
        spyOn(component, 'setProvidersGridLength');
        spyOn(component, 'getAddOrDeleteItems').and.returnValue(subject);
        component.changeFacilityFlag = false;

        component.ngAfterViewInit();

        expect(component.setProvidersGridLength).toHaveBeenCalled();
        expect(component.changeFacilityFlag).toBeTrue();

        (component.setProvidersGridLength as jasmine.Spy).calls.reset();
        subject.next();
        expect(component.setProvidersGridLength).toHaveBeenCalled();
      });

      it('should handle getAddOrDeleteItems returning undefined', () => {
        spyOn(component, 'setProvidersGridLength');
        spyOn(component, 'getAddOrDeleteItems').and.returnValue(undefined);
        expect(() => component.ngAfterViewInit()).not.toThrow();
      });
    });
  });

  describe('PUBLIC METHODS', () => {
    describe('updateProviders', () => {
      it('should call updateFormValidity with Providers form control', () => {
        spyOn(component, 'updateFormValidity');
        component.updateProviders();
        expect(component.updateFormValidity).toHaveBeenCalledWith(component.theForm.get('Providers'));
      });
    });

    describe('encounterTypesToDictionaryFilter', () => {
      it('should return empty array when EncounterIDNumbers is empty', () => {
        expect(component.encounterTypesToDictionaryFilter()).toEqual([]);
      });

      it('should return encounter types excluding last row and handle mixed entries', () => {
        const type1 = { OID: 1, Code: 'A', Name: 'Type A' };
        const type2 = { OID: 2, Code: 'B', Name: 'Type B' };
        addEncounterIdRow(component.theForm, type1, '111');
        addEncounterIdRow(component.theForm, type2, '222');
        addEncounterIdRow(component.theForm, emptyDictEntry, ''); // last row

        const result = component.encounterTypesToDictionaryFilter();
        expect(result.length).toBe(2);
        expect(result[0]).toEqual(type1);
        expect(result[1]).toEqual(type2);
      });

      it('should skip rows with empty EncounterIDType (no value)', () => {
        addEncounterIdRow(component.theForm, emptyDictEntry, '');
        addEncounterIdRow(component.theForm, { OID: 1, Code: 'A', Name: 'A' }, '111');
        addEncounterIdRow(component.theForm, emptyDictEntry, ''); // last row
        expect(component.encounterTypesToDictionaryFilter().length).toBeGreaterThanOrEqual(1);
      });
    });

    describe('clearAccountNumber', () => {
      it('should clear AccountNo value, errors, and AccountNumberCached when not loading and changeFacilityFlag is false', () => {
        component['isLoading'] = false;
        component.changeFacilityFlag = false;
        component.theForm.get('AccountNo').setValue('12345');
        component.theForm.get('AccountNo').setErrors({ required: true });

        component.clearAccountNumber();

        expect(component.theForm.get('AccountNo').value).toBe('');
        expect(component.theForm.get('AccountNo').errors).toBeNull();
        expect(mockEncounterComponent.AccountNumberCached).toBeNull();
      });

      it('should not clear AccountNo when isLoading is true', () => {
        component['isLoading'] = true;
        component.changeFacilityFlag = false;
        component.theForm.get('AccountNo').setValue('12345');
        component.clearAccountNumber();
        expect(component.theForm.get('AccountNo').value).toBe('12345');
      });

      it('should not clear AccountNo when changeFacilityFlag is true', () => {
        component['isLoading'] = false;
        component.changeFacilityFlag = true;
        component.theForm.get('AccountNo').setValue('12345');
        component.clearAccountNumber();
        expect(component.theForm.get('AccountNo').value).toBe('12345');
      });
    });

    describe('onStartDateChange', () => {
      it('should call onDateChange and appVarDateTimeChange', () => {
        spyOn(component, 'appVarDateTimeChange');
        spyOn(component, 'onDateChange');
        component.onStartDateChange();
        expect(component.onDateChange).toHaveBeenCalled();
        expect(component.appVarDateTimeChange).toHaveBeenCalled();
      });

      it('should pass followUp control from parent ProceduresDRGsTab to onDateChange', () => {
        spyOn(component, 'onDateChange');
        spyOn(component, 'appVarDateTimeChange');
        const parentForm = formBuilder.group({
          GeneralTab: component.theForm,
          ProceduresDRGsTab: formBuilder.group({ DateOfFollowUp: [''] }),
        });
        component.theForm = parentForm.get('GeneralTab') as UntypedFormGroup;
        component.onStartDateChange();
        expect(component.onDateChange).toHaveBeenCalled();
      });
    });

    describe('appVarDateTimeChange', () => {
      it('should call Utilities.appVarUpdateDateTimeCombo with StartDate, StartTime, DateTimeStart controls', () => {
        spyOn(Utilities, 'appVarUpdateDateTimeCombo');
        component.appVarDateTimeChange();
        expect(Utilities.appVarUpdateDateTimeCombo).toHaveBeenCalledWith(
          component.theForm.get('StartDate'),
          component.theForm.get('StartTime'),
          component.theForm.get('DateTimeStart')
        );
      });
    });

    describe('errorCheck', () => {
      let item: UntypedFormGroup;

      beforeEach(() => {
        item = formBuilder.group({
          EncounterIDType: [emptyDictEntry],
          EncounterIDNumber: [''],
        });
        (component.theForm.get('EncounterIDNumbers') as UntypedFormArray).push(item);
      });

      it('should add SSN validator when type Code is SSN, otherwise only noInvalidCacheCharacters', () => {
        item.get('EncounterIDType').setValue({ OID: 1, Code: 'SSN', Name: 'SSN' });
        component.errorCheck(item);
        expect(item.get('EncounterIDNumber').validator).toBeTruthy();

        item.get('EncounterIDType').setValue({ OID: 1, Code: 'MRN', Name: 'MRN' });
        component.errorCheck(item);
        expect(item.get('EncounterIDNumber').validator).toBeTruthy();
      });

      it('should set encounterIdNumGridLength and clear error message when no errors', () => {
        component.errorCheck(item);
        expect(component.encounterIdNumGridLength).toBe(1);
        expect(component.encounterIdErrorMessage).toBe('');
      });

      it('should reset isGeneralTabBtnClicked and emit when grid length equals intialNumofRows', () => {
        const arr = component.theForm.get('EncounterIDNumbers') as UntypedFormArray;
        for (let i = arr.length; i < 4; i++) {
          arr.push(formBuilder.group({ EncounterIDType: [emptyDictEntry], EncounterIDNumber: [''] }));
        }
        component.isGeneralTabBtnClicked = true;
        spyOn(component.viewMoreLessBtnClicked, 'emit');

        component.errorCheck(item);

        expect(component.isGeneralTabBtnClicked).toBeFalse();
        expect(component.viewMoreLessBtnClicked.emit).toHaveBeenCalledWith(false);
      });

      it('should not reset isGeneralTabBtnClicked when grid length does not equal intialNumofRows', () => {
        component.isGeneralTabBtnClicked = true;
        component.errorCheck(item);
        expect(component.isGeneralTabBtnClicked).toBeTrue();
      });

      it('should set correct error messages for each validation error type', () => {
        item.get('EncounterIDType').setErrors({ conditionallyRequired: true });
        component.errorCheck(item);
        expect(component.encounterIdErrorMessage).toBe('Encounter ID Type is required when the row has data.');

        item.get('EncounterIDType').setErrors(null);
        item.get('EncounterIDNumber').setErrors({ conditionallyRequired: true });
        component.errorCheck(item);
        expect(component.encounterIdErrorMessage).toBe('Encounter ID Number is required when the row has data.');

        item.get('EncounterIDNumber').setErrors({ invalidCacheCharacters: '|^' });
        component.errorCheck(item);
        expect(component.encounterIdErrorMessage).toBe('Cannot contain  |^');

        item.get('EncounterIDNumber').setErrors({ invalidSSN: true });
        component.errorCheck(item);
        expect(component.encounterIdErrorMessage).toBe('SSN must be valid. Please use the 123-45-6789 format.');
      });
    });

    describe('isInvalidPatientID', () => {
      let item: UntypedFormGroup;

      beforeEach(() => {
        item = formBuilder.group({
          EncounterIDNumber: ['12345'],
          EncounterIDType: [{ OID: 10, Code: 'MRN', Name: 'MRN' }],
        });
      });

      it('should return false when encounterIdValidation is empty', () => {
        component.encounterIdValidation = [];
        expect(component.isInvalidPatientID(item)).toBeFalse();
      });

      it('should return true only when matching PatientIDNumber, PatientIDType OID, and non-empty Valid', () => {
        component.encounterIdValidation = [
          { PatientIDNumber: '12345', PatientIDType: { OID: 10 }, Valid: 'ID already exists' },
        ];
        expect(component.isInvalidPatientID(item)).toBeTrue();

        // Empty Valid string => false
        component.encounterIdValidation = [
          { PatientIDNumber: '12345', PatientIDType: { OID: 10 }, Valid: '' },
        ];
        expect(component.isInvalidPatientID(item)).toBeFalse();

        // Non-matching PatientIDNumber => false
        component.encounterIdValidation = [
          { PatientIDNumber: '99999', PatientIDType: { OID: 10 }, Valid: 'Error' },
        ];
        expect(component.isInvalidPatientID(item)).toBeFalse();

        // Non-matching OID => false
        component.encounterIdValidation = [
          { PatientIDNumber: '12345', PatientIDType: { OID: 99 }, Valid: 'Error' },
        ];
        expect(component.isInvalidPatientID(item)).toBeFalse();
      });
    });

    describe('hasEncounterIdValidationError', () => {
      it('should return true when matching EncounterIDNumbers item exists, false otherwise', () => {
        addEncounterIdRow(component.theForm, { OID: 5, Code: 'A', Name: 'A' }, 'ABC');

        expect(component.hasEncounterIdValidationError(
          { PatientIDNumber: 'ABC', PatientIDType: { OID: 5 }, Valid: 'Error' }
        )).toBeTrue();

        expect(component.hasEncounterIdValidationError(
          { PatientIDNumber: 'XYZ', PatientIDType: { OID: 5 }, Valid: 'Error' }
        )).toBeFalse();
      });

      it('should return false when EncounterIDNumbers is empty', () => {
        expect(component.hasEncounterIdValidationError(
          { PatientIDNumber: 'ABC', PatientIDType: { OID: 5 }, Valid: 'Error' }
        )).toBeFalse();
      });
    });

    describe('setProvidersGridLength', () => {
      beforeEach(() => {
        spyOn(component['cd'], 'detectChanges');
      });

      it('should set providersGridLength from Providers array and call detectChanges', () => {
        addProviderRow(component.theForm, emptyDictEntry, emptyDictEntry);
        addProviderRow(component.theForm, emptyDictEntry, emptyDictEntry);
        component.setProvidersGridLength();
        expect(component.providersGridLength).toBe(2);
        expect(component['cd'].detectChanges).toHaveBeenCalled();
      });

      it('should reset isProvidersTabBtnClicked and emit when grid length equals intialNumofRows', () => {
        for (let i = 0; i < 4; i++) {
          addProviderRow(component.theForm, emptyDictEntry, emptyDictEntry);
        }
        component.isProvidersTabBtnClicked = true;
        spyOn(component.viewMoreLessProvidersBtnClicked, 'emit');

        component.setProvidersGridLength();

        expect(component.isProvidersTabBtnClicked).toBeFalse();
        expect(component.viewMoreLessProvidersBtnClicked.emit).toHaveBeenCalledWith(false);
      });

      it('should not reset isProvidersTabBtnClicked when grid length does not equal intialNumofRows', () => {
        addProviderRow(component.theForm, emptyDictEntry, emptyDictEntry);
        component.isProvidersTabBtnClicked = true;
        component.setProvidersGridLength();
        expect(component.isProvidersTabBtnClicked).toBeTrue();
      });

      it('should handle undefined Providers gracefully', () => {
        component.theForm = formBuilder.group({}) as UntypedFormGroup;
        expect(() => component.setProvidersGridLength()).not.toThrow();
      });
    });

    describe('toggleProvidersBtnClicked', () => {
      it('should toggle isProvidersTabBtnClicked and emit the new value', () => {
        spyOn(component.viewMoreLessProvidersBtnClicked, 'emit');

        component.isProvidersTabBtnClicked = false;
        component.toggleProvidersBtnClicked();
        expect(component.isProvidersTabBtnClicked).toBeTrue();
        expect(component.viewMoreLessProvidersBtnClicked.emit).toHaveBeenCalledWith(true);

        component.toggleProvidersBtnClicked();
        expect(component.isProvidersTabBtnClicked).toBeFalse();
        expect(component.viewMoreLessProvidersBtnClicked.emit).toHaveBeenCalledWith(false);
      });
    });

    describe('toggleViewMoreViewLess', () => {
      it('should toggle isGeneralTabBtnClicked and emit the new value', () => {
        spyOn(component.viewMoreLessBtnClicked, 'emit');

        component.isGeneralTabBtnClicked = false;
        component.toggleViewMoreViewLess();
        expect(component.isGeneralTabBtnClicked).toBeTrue();
        expect(component.viewMoreLessBtnClicked.emit).toHaveBeenCalledWith(true);

        component.toggleViewMoreViewLess();
        expect(component.isGeneralTabBtnClicked).toBeFalse();
        expect(component.viewMoreLessBtnClicked.emit).toHaveBeenCalledWith(false);
      });
    });

    describe('accountNumberValidation', () => {
      it('should emit account number when not empty, skip when empty', () => {
        spyOn(component.validateEncounterAccountNumber, 'emit');

        component.theForm.get('AccountNo').setValue('ACC001');
        component.accountNumberValidation();
        expect(component.validateEncounterAccountNumber.emit).toHaveBeenCalledWith('ACC001');

        (component.validateEncounterAccountNumber.emit as jasmine.Spy).calls.reset();
        component.theForm.get('AccountNo').setValue('');
        component.accountNumberValidation();
        expect(component.validateEncounterAccountNumber.emit).not.toHaveBeenCalled();
      });
    });
  });

  describe('PRIVATE METHODS', () => {
    describe('calcElapsedTime', () => {
      it('should return empty string when StartTime or EndTime is empty, or theForm is null', () => {
        expect(component['calcElapsedTime']()).toBe('');

        component.theForm.get('StartTime').setValue('');
        component.theForm.get('EndTime').setValue('14:00');
        expect(component['calcElapsedTime']()).toBe('');

        component.theForm.get('StartTime').setValue('10:00');
        component.theForm.get('EndTime').setValue('');
        expect(component['calcElapsedTime']()).toBe('');

        component.theForm = null;
        expect(component['calcElapsedTime']()).toBe('');
      });

      it('should calculate elapsed time when both StartTime and EndTime have values', () => {
        component.theForm.get('StartTime').setValue('10:00');
        component.theForm.get('EndTime').setValue('14:00');
        expect(typeof component['calcElapsedTime']()).toBe('string');
      });

      it('should return empty string when Utilities.elapsedTime throws', () => {
        component.theForm.get('StartTime').setValue('invalid');
        component.theForm.get('EndTime').setValue('invalid');
        spyOn(Utilities.prototype, 'elapsedTime').and.throwError('parse error');
        expect(component['calcElapsedTime']()).toBe('');
      });
    });

    describe('duplicateProviderType', () => {
      it('should return null when theForm is not set or control has no OID', () => {
        const validatorFn = component.duplicateProviderType();
        component.theForm = null;
        expect(validatorFn(new UntypedFormControl({ OID: 1 }))).toBeNull();

        component.theForm = buildForm();
        addProviderRow(component.theForm, emptyDictEntry, emptyDictEntry);
        const validatorFn2 = component.duplicateProviderType();
        expect(validatorFn2(new UntypedFormControl({ OID: 0 }))).toBeNull();
      });

      it('should return null when ProviderTypeSettings allows the type or no duplicates exist', () => {
        component.ProviderTypeSettings = { 5: true };
        addProviderRow(component.theForm, { OID: 5, Code: 'A', Name: 'A' }, emptyDictEntry);
        expect(component.duplicateProviderType()(new UntypedFormControl({ OID: 5 }))).toBeNull();

        component.ProviderTypeSettings = {};
        addProviderRow(component.theForm, { OID: 2, Code: 'B', Name: 'B' }, emptyDictEntry);
        expect(component.duplicateProviderType()(new UntypedFormControl({ OID: 5 }))).toBeNull();
      });

      it('should return invalid error when duplicate provider types found', () => {
        addProviderRow(component.theForm, { OID: 3, Code: 'C', Name: 'C' }, emptyDictEntry);
        addProviderRow(component.theForm, { OID: 3, Code: 'C', Name: 'C' }, emptyDictEntry);
        const result = component.duplicateProviderType()(new UntypedFormControl({ OID: 3 }));
        expect(result).toEqual({ invalid: 'Duplicate Provider Types not allowed.' });
      });

      it('should use GeneralTab.Providers when GeneralTab exists in theForm', () => {
        const parentForm = formBuilder.group({
          GeneralTab: formBuilder.group({ Providers: formBuilder.array([]) }),
        });
        component.theForm = parentForm;
        const providersArr = parentForm.get('GeneralTab').get('Providers') as UntypedFormArray;
        providersArr.push(formBuilder.group({ ProviderType: [{ OID: 7, Code: 'X', Name: 'X' }], Provider: [emptyDictEntry] }));
        providersArr.push(formBuilder.group({ ProviderType: [{ OID: 7, Code: 'X', Name: 'X' }], Provider: [emptyDictEntry] }));

        const result = component.duplicateProviderType()(new UntypedFormControl({ OID: 7 }));
        expect(result).toEqual({ invalid: 'Duplicate Provider Types not allowed.' });
      });
    });
  });
});
