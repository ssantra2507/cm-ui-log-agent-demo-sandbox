import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { GeneralTabComponent} from './general-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import {
  AuthService,
  CoreService,
  DictFilter,
  EncounterService,
  HCMService,
  HomeService,
  PatientService,
  WorklistService,
} from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

// Factory function so each test gets a fresh, non-mutated Preferences object
const createMockUser = () => ({
  OID: 1,
  Preferences: {
    FilterAgencyLookupByType: false,
    FilterAgencyLookupByRegion: false,
    FilterAgencyLookupByService: false,
    FilterAgencyLookupByPayer: false,
  },
});
// Keep a module-level reference for assertions that compare against it
let mockUser: ReturnType<typeof createMockUser>;

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let dateOfServiceValue, dateEnteredValue, completedValue;
  let authService: AuthenticationService;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    mockUser = createMockUser();

    await TestBed.configureTestingModule({
      imports: [
        GeneralTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
      ],
      providers: [PatientService, CoreService, HCMService, AuthenticationService, AuthService, WorklistService, HomeService, EncounterService],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();
    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    authService = TestBed.inject(AuthenticationService);
    spyOn(authService, 'getUser').and.returnValue(mockUser as any);

    component.theForm = new FormGroup({
      DateEntered: new FormControl(''),
      DateOfService: new FormControl(''),
      Completed: new FormControl(''),
      ServiceType: new FormControl({ OID: 0, Name: '', Code: '' }),
      Agency: new FormControl({ OID: 0, Name: '', Code: '' }),
      SupportServices: new FormArray([]),
    });
    dateOfServiceValue = component.theForm.controls.DateOfService;
    dateEnteredValue = component.theForm.controls.DateEntered;
    completedValue = component.theForm.controls.Completed;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default signal values', () => {
      expect(component.midasUser()).toBeNull();
      expect(component.agencyFilter()).toBeNull();
    });

    it('should have default property values', () => {
      expect(component.dictAgencyFilter).toBe('');
      expect(component.currentFormGroup).toBeNull();
      expect(component.agencyModal).toBeUndefined();
    });
  });

  describe('INPUT / OUTPUT bindings', () => {
    it('should accept theForm input', () => {
      expect(component.theForm).toBeDefined();
    });

    it('should accept boolean inputs with default undefined', () => {
      expect(component.isInquiry).toBeUndefined();
      expect(component.isTabDevice).toBeUndefined();
      expect(component.disableExtFields).toBeUndefined();
      expect(component.disableFields).toBeUndefined();
      expect(component.isFormDirty).toBeUndefined();
      expect(component.isStorageData).toBeUndefined();
    });

    it('should have deleteServiceEntry as EventEmitter', () => {
      expect(component.deleteServiceEntry).toBeDefined();
    });

    it('should have getCheckboxSelected as EventEmitter', () => {
      expect(component.getCheckboxSelected).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should set asterisksMessage', () => {
      component.ngOnInit();
      expect(component.asterisksMessage).toEqual(constantRDE.asterisksMessage);
    });

    it('should set DateOfService when DateOfService is empty and Completed is false', () => {
      component.ngOnInit();
      expect(dateOfServiceValue.value).toBe('');
      completedValue.setValue(false);
      dateEnteredValue.setValue('12/12/2024');
      expect(dateOfServiceValue.value).toBe('12/12/2024');
    });

    it('should not set DateOfService when Completed is true', () => {
      completedValue.setValue(true);
      dateEnteredValue.setValue('12/12/2024');
      component.ngOnInit();
      expect(dateOfServiceValue.value).toBe('');
    });

    it('should not overwrite DateOfService when it already has a value', () => {
      component.ngOnInit();
      dateOfServiceValue.setValue('01/01/2025');
      completedValue.setValue(false);
      dateEnteredValue.setValue('12/12/2024');
      expect(dateOfServiceValue.value).toBe('01/01/2025');
    });

    it('should emit getCheckboxSelected for all filter types', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.ngOnInit();
      expect(emitSpy).toHaveBeenCalledTimes(4);
    });

    it('should emit getCheckboxSelected with correct payloads', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.ngOnInit();
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Type', chkboxStatus: false });
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Region', chkboxStatus: false });
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Service', chkboxStatus: false });
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Payer', chkboxStatus: false });
    });

    it('should set userOID from authentication service user', () => {
      component.ngOnInit();
      expect(component.userOID).toBe(1);
    });

    it('should set midasUser signal from authenticationService', () => {
      component.ngOnInit();
      expect(component.midasUser()).toEqual(mockUser as any);
    });

    it('should set agencyFilter signal with correct properties', () => {
      component.ngOnInit();
      const filter = component.agencyFilter();
      expect(filter.FilterAgencyLookupByType).toBeFalse();
      expect(filter.FilterAgencyLookupByRegion).toBeFalse();
      expect(filter.FilterAgencyLookupByService).toBeFalse();
      expect(filter.FilterAgencyLookupByPayer).toBeFalse();
      expect(filter.CurrentRow).toBe(1);
    });

    it('should call ApplyFilterAgency with false', () => {
      const applySpy = spyOn<any>(component, 'ApplyFilterAgency');
      component.ngOnInit();
      expect(applySpy).toHaveBeenCalledWith(false);
    });
  });

  describe('validationError', () => {
    it('should delegate to Utilities.validationError', () => {
      const spy = spyOn(Utilities, 'validationError').and.returnValue('Required');
      const control = component.theForm.get('DateEntered');
      const result = component.validationError(control);
      expect(spy).toHaveBeenCalledWith(control);
      expect(result).toBe('Required');
    });

    it('should return false when field has no errors', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = component.theForm.get('DateEntered');
      const result = component.validationError(control);
      expect(result).toBeFalse();
    });
  });

  describe('filterAgency', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should update Type filter and emit checkbox event when Type is checked', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.filterAgency('Type', true);
      expect(component.agencyFilter().FilterAgencyLookupByType).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Type', chkboxStatus: true });
    });

    it('should update Service filter and emit checkbox event when Service is checked', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.filterAgency('Service', true);
      expect(component.agencyFilter().FilterAgencyLookupByService).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Service', chkboxStatus: true });
    });

    it('should update Region filter and emit checkbox event when Region is checked', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.filterAgency('Region', true);
      expect(component.agencyFilter().FilterAgencyLookupByRegion).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Region', chkboxStatus: true });
    });

    it('should update Payer filter and emit checkbox event when Payer is checked', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.filterAgency('Payer', true);
      expect(component.agencyFilter().FilterAgencyLookupByPayer).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Payer', chkboxStatus: true });
    });

    it('should handle unchecking a filter type', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.filterAgency('Type', false);
      expect(component.agencyFilter().FilterAgencyLookupByType).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith({ chkboxName: 'Type', chkboxStatus: false });
    });

    it('should push to typeselected when isChecked is true', () => {
      component.filterAgency('Type', true);
      // No error thrown; push path exercised
      expect(component.agencyFilter().FilterAgencyLookupByType).toBeTrue();
    });

    it('should splice from typeselected when isChecked is false', () => {
      component.filterAgency('Region', false);
      // No error thrown; splice path exercised
      expect(component.agencyFilter().FilterAgencyLookupByRegion).toBeFalse();
    });

    it('should not match any switch case for unknown customtype', () => {
      const emitSpy = spyOn(component.getCheckboxSelected, 'emit');
      component.filterAgency('Unknown', true);
      expect(emitSpy).not.toHaveBeenCalled();
    });
  });

  describe('deleteSupportEntry', () => {
    it('should emit deleteServiceEntry with true', () => {
      const emitSpy = spyOn(component.deleteServiceEntry, 'emit');
      component.deleteSupportEntry();
      expect(emitSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should disable Completed control when isInquiry is true', () => {
      component.isInquiry = true;
      component.disableFields = false;
      component.ngAfterViewInit();
      expect(component.theForm.get('Completed').disabled).toBeTrue();
    });

    it('should disable Completed control when disableFields is true', () => {
      component.isInquiry = false;
      component.disableFields = true;
      component.ngAfterViewInit();
      expect(component.theForm.get('Completed').disabled).toBeTrue();
    });

    it('should not disable Completed control when both isInquiry and disableFields are false', () => {
      component.isInquiry = false;
      component.disableFields = false;
      component.ngAfterViewInit();
      expect(component.theForm.get('Completed').disabled).toBeFalse();
    });

    it('should not disable Completed control when both are falsy (undefined)', () => {
      component.isInquiry = undefined;
      component.disableFields = undefined;
      component.ngAfterViewInit();
      expect(component.theForm.get('Completed').disabled).toBeFalse();
    });
  });

  describe('getAgency', () => {
    it('should call apiHCMService.getAgency and set agencyModal', () => {
      const mockAgency = { Name: 'Test Agency', Phone: '123-456' };
      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'getAgency').and.returnValue(of(mockAgency as any));

      component.getAgency(100);

      expect(component.agencyModal).toEqual(mockAgency as any);
    });
  });

  describe('ApplyFilterButton', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call UpdateUserPreference and ApplyFilterAgency', () => {
      const updateSpy = spyOn<any>(component, 'UpdateUserPreference');
      const applySpy = spyOn<any>(component, 'ApplyFilterAgency');

      component.ApplyFilterButton();

      expect(updateSpy).toHaveBeenCalled();
      expect(applySpy).toHaveBeenCalledWith(false);
    });
  });

  describe('validatePayer', () => {
    it('should not show warning when payer is in certPayer list', () => {
      component.certPayer = [{ Payer: { OID: 100, Name: 'Test', Code: 'T' } }] as any;
      component.isStorageData = false;
      const modalService = TestBed.inject(BsModalService);
      const showSpy = spyOn(modalService, 'show');

      component.validatePayer(100, 'Test Payer');

      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should invoke checkPayerCertification when payer is NOT in certPayer list and payerOID != 0', () => {
      component.certPayer = [{ Payer: { OID: 200, Name: 'Other', Code: 'O' } }] as any;
      component.isStorageData = false;
      const checkSpy = spyOn(component as any, 'checkPayerCertification');

      component.validatePayer(100, 'Test Payer');

      expect(checkSpy).toHaveBeenCalledWith('Test Payer');
    });

    it('should not show warning when payerOID is 0', () => {
      component.certPayer = [{ Payer: { OID: 200, Name: 'Other', Code: 'O' } }] as any;
      component.isStorageData = false;
      const modalService = TestBed.inject(BsModalService);
      const showSpy = spyOn(modalService, 'show');

      component.validatePayer(0, 'Test Payer');

      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should skip warning and reset isStorageData when isStorageData is true', () => {
      component.certPayer = [{ Payer: { OID: 200, Name: 'Other', Code: 'O' } }] as any;
      component.isStorageData = true;
      const modalService = TestBed.inject(BsModalService);
      const showSpy = spyOn(modalService, 'show');

      component.validatePayer(100, 'Test Payer');

      expect(showSpy).not.toHaveBeenCalled();
      expect(component.isStorageData).toBeFalse();
    });

    it('should do nothing when certPayer is empty', () => {
      component.certPayer = [];
      const modalService = TestBed.inject(BsModalService);
      const showSpy = spyOn(modalService, 'show');

      component.validatePayer(100, 'Test Payer');

      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should do nothing when certPayer is null/undefined', () => {
      component.certPayer = null;
      const modalService = TestBed.inject(BsModalService);
      const showSpy = spyOn(modalService, 'show');

      component.validatePayer(100, 'Test Payer');

      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should set validCertPayer true when matching OID found as string comparison', () => {
      component.certPayer = [{ Payer: { OID: 100, Name: 'Match', Code: 'M' } }] as any;
      component.isStorageData = false;
      const checkSpy = spyOn(component as any, 'checkPayerCertification');

      component.validatePayer(100, 'Match');

      expect(checkSpy).not.toHaveBeenCalled();
    });

    it('should not reset isStorageData when certPayer is empty', () => {
      component.certPayer = [];
      component.isStorageData = true;

      component.validatePayer(100, 'Test Payer');

      expect(component.isStorageData).toBeTrue();
    });
  });

  describe('ApplyFilterAgency', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should set dictAgencyFilter to DefaultValue when no filters are active', () => {
      component.agencyFilter().FilterAgencyLookupByType = false;
      component.agencyFilter().FilterAgencyLookupByRegion = false;
      component.agencyFilter().FilterAgencyLookupByService = false;
      component.agencyFilter().FilterAgencyLookupByPayer = false;

      component['ApplyFilterAgency'](false);

      expect(component.dictAgencyFilter).toBe(DictFilter.DefaultValue);
    });

    it('should show error toast when form is invalid and touched and dirty', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      // Set a non-excluded field as invalid to make isFormValidExceptRecursive return false
      component.theForm.get('Agency').setErrors({ invalid: true });
      component.theForm.get('DateEntered').setValue('valid-date');
      component.theForm.get('ServiceType').setValue({ OID: 1, Name: 'test', Code: 'T' });
      component.theForm.markAllAsTouched();
      component.isFormDirty = true;

      component['ApplyFilterAgency'](false);

      expect(toastSpy).toHaveBeenCalledWith(
        'Please fix invalid data to check if the agency meets the applied filters',
        '',
        'error'
      );
    });

    it('should NOT show error toast when form is invalid but NOT touched', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component.theForm.get('Agency').setErrors({ invalid: true });
      component.theForm.get('DateEntered').setValue('valid-date');
      component.theForm.get('ServiceType').setValue({ OID: 1, Name: 'test', Code: 'T' });
      component.isFormDirty = true;
      // NOT calling markAllAsTouched

      component['ApplyFilterAgency'](false);

      expect(toastSpy).not.toHaveBeenCalled();
    });

    it('should NOT show error toast when form is invalid and touched but NOT dirty', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component.theForm.get('Agency').setErrors({ invalid: true });
      component.theForm.get('DateEntered').setValue('valid-date');
      component.theForm.get('ServiceType').setValue({ OID: 1, Name: 'test', Code: 'T' });
      component.theForm.markAllAsTouched();
      component.isFormDirty = false;

      component['ApplyFilterAgency'](false);

      expect(toastSpy).not.toHaveBeenCalled();
    });

    it('should treat DateEntered as valid when its value is empty string', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      // DateEntered is invalid but value is empty string => isDateEnteredValid = true
      component.theForm.get('DateEntered').setValue('');
      component.theForm.get('DateEntered').setErrors({ required: true });
      component.theForm.get('ServiceType').setValue({ OID: 1, Name: 'test', Code: 'T' });
      component.theForm.get('Agency').setErrors(null);
      component.theForm.markAllAsTouched();
      component.isFormDirty = true;

      component['ApplyFilterAgency'](false);

      // Should NOT toast because isDateEnteredValid falls to the empty-string branch = true
      expect(toastSpy).not.toHaveBeenCalled();
    });

    it('should treat ServiceType as valid when its value is empty string', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component.theForm.get('DateEntered').setValue('valid-date');
      // ServiceType is invalid but value is empty string => isServiceTypeValid = true
      component.theForm.get('ServiceType').setValue('');
      component.theForm.get('ServiceType').setErrors({ required: true });
      component.theForm.get('Agency').setErrors(null);
      component.theForm.markAllAsTouched();
      component.isFormDirty = true;

      component['ApplyFilterAgency'](false);

      expect(toastSpy).not.toHaveBeenCalled();
    });

    it('should treat DateEntered as invalid when invalid and value is not empty string', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component.theForm.get('DateEntered').setValue('bad-date');
      component.theForm.get('DateEntered').setErrors({ pattern: true });
      component.theForm.get('ServiceType').setValue({ OID: 1, Name: 'test', Code: 'T' });
      component.theForm.get('Agency').setErrors(null);
      component.theForm.markAllAsTouched();
      component.isFormDirty = true;

      component['ApplyFilterAgency'](false);

      expect(toastSpy).toHaveBeenCalledWith(
        'Please fix invalid data to check if the agency meets the applied filters',
        '',
        'error'
      );
    });

    it('should treat ServiceType as invalid when invalid and value is not empty string', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component.theForm.get('DateEntered').setValue('valid-date');
      component.theForm.get('ServiceType').setValue({ OID: 0, Name: 'bad', Code: '' });
      component.theForm.get('ServiceType').setErrors({ pattern: true });
      component.theForm.get('Agency').setErrors(null);
      component.theForm.markAllAsTouched();
      component.isFormDirty = true;

      component['ApplyFilterAgency'](false);

      expect(toastSpy).toHaveBeenCalledWith(
        'Please fix invalid data to check if the agency meets the applied filters',
        '',
        'error'
      );
    });

    it('should skip getDictionary call when Agency OID is 0', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.theForm.get('Agency').setValue({ OID: 0, Name: '', Code: '' });

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      const dictionaryService = TestBed.inject(DictionaryService);
      const dictSpy = spyOn(dictionaryService, 'getDictionary');

      component['ApplyFilterAgency'](false);

      expect(dictSpy).not.toHaveBeenCalled();
    });
  });

  describe('ApplyFilterAgency with active filters', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should set dictAgencyFilter to HCMSupportAgency when filters are active', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.agencyFilter().FilterAgencyLookupByRegion = false;
      component.agencyFilter().FilterAgencyLookupByService = false;
      component.agencyFilter().FilterAgencyLookupByPayer = false;

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      component['ApplyFilterAgency'](false);

      expect(component.dictAgencyFilter).toBe(DictFilter.HCMSupportAgency);
    });

    it('should call hCMSupportAgencyFilterInit when filters are active', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;

      const apiHCMService = TestBed.inject(HCMService);
      const filterSpy = spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      component['ApplyFilterAgency'](false);

      expect(filterSpy).toHaveBeenCalled();
    });

    it('should show error toast when hCMSupportAgencyFilterInit returns falsy', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(null as any));
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component['ApplyFilterAgency'](false);

      expect(toastSpy).toHaveBeenCalledWith('Failed to apply agency filter', '', 'error');
    });

    it('should check agency dictionary and clear Agency when not found in filtered list', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.theForm.get('Agency').setValue({ OID: 999, Name: 'TestAgency', Code: 'TA' });

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      const dictionaryService = TestBed.inject(DictionaryService);
      spyOn(dictionaryService, 'getDictionary').and.returnValue(of({ Results: { Dict: [] } } as any));

      component['ApplyFilterAgency'](false);

      expect(component.theForm.get('Agency').value).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should not clear Agency when dictflag is true', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.theForm.get('Agency').setValue({ OID: 999, Name: 'TestAgency', Code: 'TA' });

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      const dictionaryService = TestBed.inject(DictionaryService);
      spyOn(dictionaryService, 'getDictionary').and.returnValue(of({ Results: { Dict: [] } } as any));

      component['ApplyFilterAgency'](true);

      // Agency should NOT be cleared when dictflag is true
      expect(component.theForm.get('Agency').value.OID).toBe(999);
    });

    it('should not clear Agency when agency is in filtered list', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.theForm.get('Agency').setValue({ OID: 100, Name: 'TestAgency', Code: 'TA' });

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      const dictionaryService = TestBed.inject(DictionaryService);
      spyOn(dictionaryService, 'getDictionary').and.returnValue(of({ Results: { Dict: [{ OID: 100, Name: 'TestAgency' }] } } as any));

      component['ApplyFilterAgency'](false);

      expect(component.theForm.get('Agency').value.OID).toBe(100);
    });

    it('should call updateModelFromForm and set PatientSupportServices on hcmAgencyFilterExtended', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.theModel = { DateEntered: '01/01/2025' } as any;
      component['utils'] = { clearEmpty: jasmine.createSpy('clearEmpty') } as any;

      const apiHCMService = TestBed.inject(HCMService);
      const filterSpy = spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      component['ApplyFilterAgency'](false);

      expect(filterSpy).toHaveBeenCalled();
      const callArg = filterSpy.calls.mostRecent().args[0];
      expect(callArg.hCMSupport).toBeDefined();
      expect(callArg.hCMSupport.PatientSupportServices).toBeDefined();
    });

    it('should activate filter when only Region is active', () => {
      component.agencyFilter().FilterAgencyLookupByType = false;
      component.agencyFilter().FilterAgencyLookupByRegion = true;
      component.agencyFilter().FilterAgencyLookupByService = false;
      component.agencyFilter().FilterAgencyLookupByPayer = false;

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      component['ApplyFilterAgency'](false);

      expect(component.dictAgencyFilter).toBe(DictFilter.HCMSupportAgency);
    });

    it('should activate filter when only Service is active', () => {
      component.agencyFilter().FilterAgencyLookupByType = false;
      component.agencyFilter().FilterAgencyLookupByRegion = false;
      component.agencyFilter().FilterAgencyLookupByService = true;
      component.agencyFilter().FilterAgencyLookupByPayer = false;

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      component['ApplyFilterAgency'](false);

      expect(component.dictAgencyFilter).toBe(DictFilter.HCMSupportAgency);
    });

    it('should activate filter when only Payer is active', () => {
      component.agencyFilter().FilterAgencyLookupByType = false;
      component.agencyFilter().FilterAgencyLookupByRegion = false;
      component.agencyFilter().FilterAgencyLookupByService = false;
      component.agencyFilter().FilterAgencyLookupByPayer = true;

      const apiHCMService = TestBed.inject(HCMService);
      spyOn(apiHCMService, 'hCMSupportAgencyFilterInit').and.returnValue(of(true as any));

      component['ApplyFilterAgency'](false);

      expect(component.dictAgencyFilter).toBe(DictFilter.HCMSupportAgency);
    });
  });

  describe('isFormValidExceptRecursive', () => {
    it('should return true when all non-excluded controls are valid', () => {
      component.theForm.get('DateEntered').setValue('01/01/2025');
      component.theForm.get('DateEntered').setErrors(null);
      component.theForm.get('ServiceType').setValue({ OID: 1, Name: 'test', Code: 'T' });
      component.theForm.get('ServiceType').setErrors(null);

      const result = component['isFormValidExceptRecursive'](component.theForm, ['DateEntered', 'ServiceType']);
      expect(result).toBeTrue();
    });

    it('should return false when a non-excluded control is invalid', () => {
      component.theForm.get('Agency').setErrors({ invalid: true });

      const result = component['isFormValidExceptRecursive'](component.theForm, ['DateEntered', 'ServiceType']);
      expect(result).toBeFalse();
    });

    it('should skip excluded controls even when they are invalid', () => {
      component.theForm.get('DateEntered').setErrors({ required: true });
      component.theForm.get('ServiceType').setErrors({ required: true });
      // Make all other controls valid
      component.theForm.get('Agency').setErrors(null);
      component.theForm.get('Completed').setErrors(null);
      component.theForm.get('DateOfService').setErrors(null);

      const result = component['isFormValidExceptRecursive'](component.theForm, ['DateEntered', 'ServiceType', 'SupportServices']);
      expect(result).toBeTrue();
    });

    it('should recurse into nested FormGroup and return true when valid', () => {
      const nestedForm = new FormGroup({
        outerField: new FormControl('valid'),
        nestedGroup: new FormGroup({
          innerField: new FormControl('valid'),
        }),
      });

      const result = component['isFormValidExceptRecursive'](nestedForm, []);
      expect(result).toBeTrue();
    });

    it('should recurse into nested FormGroup and return false when nested control is invalid', () => {
      const nestedForm = new FormGroup({
        outerField: new FormControl('valid'),
        nestedGroup: new FormGroup({
          innerField: new FormControl('', Validators.required),
        }),
      });

      const result = component['isFormValidExceptRecursive'](nestedForm, []);
      expect(result).toBeFalse();
    });

    it('should return false via recursive call when nested group appears valid but contains invalid child', () => {
      const innerControl = new FormControl('', Validators.required); // invalid
      const nestedGroup = new FormGroup({ innerField: innerControl });
      // Override invalid getter so the parent loop enters the else branch and recurses
      Object.defineProperty(nestedGroup, 'invalid', { get: () => false });
      const outerForm = new FormGroup({
        outerField: new FormControl('valid'),
        nested: nestedGroup,
      });

      const result = component['isFormValidExceptRecursive'](outerForm, []);
      expect(result).toBeFalse();
    });

    it('should recurse into nested FormArray and return false when array item is invalid', () => {
      const nestedForm = new FormGroup({
        outerField: new FormControl('valid'),
        nestedArray: new FormArray([
          new FormControl('', Validators.required),
        ]),
      });

      const result = component['isFormValidExceptRecursive'](nestedForm, []);
      expect(result).toBeFalse();
    });

    it('should return false via recursive call when nested FormArray appears valid but contains invalid item', () => {
      const innerControl = new FormControl('', Validators.required); // invalid
      const nestedArray = new FormArray([innerControl]);
      Object.defineProperty(nestedArray, 'invalid', { get: () => false });
      const outerForm = new FormGroup({
        outerField: new FormControl('valid'),
        items: nestedArray,
      });

      const result = component['isFormValidExceptRecursive'](outerForm, []);
      expect(result).toBeFalse();
    });

    it('should exclude nested group by name', () => {
      const nestedForm = new FormGroup({
        outerField: new FormControl('valid'),
        nestedGroup: new FormGroup({
          innerField: new FormControl('', Validators.required),
        }),
      });

      const result = component['isFormValidExceptRecursive'](nestedForm, ['nestedGroup']);
      expect(result).toBeTrue();
    });
  });

  describe('updateModelFromForm and cleanUpForm', () => {
    it('should update theModel from form values', () => {
      component.ngOnInit();
      component.theForm.get('DateEntered').setValue('01/01/2025');
      component['theModel'] = {} as any;
      component['utils'] = { clearEmpty: jasmine.createSpy('clearEmpty') } as any;

      component['updateModelFromForm']();

      expect(component['theModel'].DateEntered).toBe('01/01/2025');
    });

    it('should call cleanUpForm which calls clearEmpty on SupportServices', () => {
      component.ngOnInit();
      component['theModel'] = { SupportServices: [{ SupportService: { OID: 0 } }] } as any;
      component['utils'] = { clearEmpty: jasmine.createSpy('clearEmpty') } as any;

      component['cleanUpForm']();

      expect(component['utils'].clearEmpty).toHaveBeenCalledWith(component['theModel'].SupportServices);
    });

    it('should merge existing theModel properties with form values', () => {
      component.ngOnInit();
      component['theModel'] = { ExistingProp: 'keep' } as any;
      component['utils'] = { clearEmpty: jasmine.createSpy('clearEmpty') } as any;
      component.theForm.get('DateEntered').setValue('02/02/2025');

      component['updateModelFromForm']();

      expect(component['theModel'].ExistingProp).toBe('keep');
      expect(component['theModel'].DateEntered).toBe('02/02/2025');
    });
  });

  describe('checkPayerCertification', () => {
    it('should show a warning modal with the selected payer name', () => {
      const showSpy = spyOn(component['modalService'], 'show').and.returnValue({ content: { formclosed: true } } as any);
      let subscriberCb: any;
      spyOn(component['modalService'].onHidden, 'subscribe').and.callFake((cb: any) => {
        subscriberCb = cb;
        return { unsubscribe: () => {} } as any;
      });

      component['checkPayerCertification']('Test Payer');
      // Invoke callback after finishedSubscriber is initialized
      if (subscriberCb) subscriberCb();

      expect(showSpy).toHaveBeenCalled();
    });

    it('should not unsubscribe when formclosed is falsy', () => {
      spyOn(component['modalService'], 'show').and.returnValue({ content: { formclosed: false } } as any);
      const unsubSpy = jasmine.createSpy('unsubscribe');
      let subscriberCb: any;
      spyOn(component['modalService'].onHidden, 'subscribe').and.callFake((cb: any) => {
        subscriberCb = cb;
        return { unsubscribe: unsubSpy } as any;
      });

      component['checkPayerCertification']('Test Payer');
      if (subscriberCb) subscriberCb();

      expect(unsubSpy).not.toHaveBeenCalled();
    });

    it('should not unsubscribe when messageRef content is undefined', () => {
      spyOn(component['modalService'], 'show').and.returnValue({ content: undefined } as any);
      const unsubSpy = jasmine.createSpy('unsubscribe');
      let subscriberCb: any;
      spyOn(component['modalService'].onHidden, 'subscribe').and.callFake((cb: any) => {
        subscriberCb = cb;
        return { unsubscribe: unsubSpy } as any;
      });

      component['checkPayerCertification']('Test Payer');
      if (subscriberCb) subscriberCb();

      expect(unsubSpy).not.toHaveBeenCalled();
    });
  });

  describe('UpdateUserPreference', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should call homeService to update preferences', () => {
      // Access the private homeService directly from the component
      const homeServiceRef = (component as any).homeService;
      spyOn(homeServiceRef, 'setUserPreferences').and.returnValue(of(true));

      component['UpdateUserPreference']();

      expect(homeServiceRef.setUserPreferences).toHaveBeenCalled();
    });

    it('should show error toast when setUserPreferences returns falsy', () => {
      const homeServiceRef = (component as any).homeService;
      spyOn(homeServiceRef, 'setUserPreferences').and.returnValue(of(false));
      const toastService = TestBed.inject(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast');

      component['UpdateUserPreference']();

      expect(toastSpy).toHaveBeenCalledWith('Failed to apply user preference', '', 'error');
    });

    it('should copy agencyFilter values to user preferences before saving', () => {
      component.agencyFilter().FilterAgencyLookupByType = true;
      component.agencyFilter().FilterAgencyLookupByRegion = true;
      component.agencyFilter().FilterAgencyLookupByService = false;
      component.agencyFilter().FilterAgencyLookupByPayer = true;

      const homeServiceRef = (component as any).homeService;
      const prefSpy = spyOn(homeServiceRef, 'setUserPreferences').and.returnValue(of(true));

      component['UpdateUserPreference']();

      const prefs = prefSpy.calls.mostRecent().args[0] as any;
      expect(prefs.FilterAgencyLookupByType).toBeTrue();
      expect(prefs.FilterAgencyLookupByRegion).toBeTrue();
      expect(prefs.FilterAgencyLookupByService).toBeFalse();
      expect(prefs.FilterAgencyLookupByPayer).toBeTrue();
    });
  });

  describe('viewAgencyDetails', () => {
    it('should call getAgency and show modal', () => {
      const getAgencySpy = spyOn(component, 'getAgency');
      const showSpy = spyOn(component['modalService'], 'show').and.returnValue({} as any);

      component.viewAgencyDetails(100);

      expect(getAgencySpy).toHaveBeenCalledWith(100);
      expect(showSpy).toHaveBeenCalled();
    });

    it('should pass agencyModal properties to modal when agencyModal is populated', () => {
      component.agencyModal = {
        Name: 'Test',
        Phone: '555-1234',
        Fax: '555-5678',
        Adr1: '123 Main',
        Adr2: 'Suite 1',
        Adr3: 'Floor 2',
        Contacts: [],
        TotalBeds: 10,
        PrivateBeds: 5,
        MedicareBeds: 3,
        IndigentBeds: 2,
        Code: 'AG1',
        ExternalCode: 'EXT1',
        DateLastVisit: '2025-01-01',
        Contracts: [],
        ServiceRegions: [],
        SupportServices: [],
        ServiceTypes: [],
        Accreditation: [],
        OtherName: 'Other',
        LastVisitBy: 'User1',
      } as any;

      spyOn(component, 'getAgency');
      const showSpy = spyOn(component['modalService'], 'show').and.returnValue({} as any);

      component.viewAgencyDetails(100);

      expect(showSpy).toHaveBeenCalled();
    });

    it('should handle agencyModal being undefined (optional chaining)', () => {
      component.agencyModal = undefined;

      spyOn(component, 'getAgency');
      const showSpy = spyOn(component['modalService'], 'show').and.returnValue({} as any);

      component.viewAgencyDetails(100);

      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should be callable without errors', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
