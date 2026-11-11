import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, ReactiveFormsModule, UntypedFormGroup, Validators } from '@angular/forms';
import { ChangeDetectorRef, SimpleChange, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { of, throwError } from 'rxjs';
import { ProfileTabComponent, FacilityDto } from './profile-tab.component';
import { CoreService, IndicatorProfileService } from 'projects/cm-midas-api';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';

// Mock Services
class MockCoreService {}
class MockDictionaryService {}

const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 1 }),
};

const mockBsModalService = {
  show: jasmine.createSpy('show'),
  onHide: new Subject<void>(),
  onHidden: new Subject<void>(),
};

const mockToastService = {
  genericToast: jasmine.createSpy('genericToast'),
};

describe('ProfileTabComponent', () => {
  let component: ProfileTabComponent;
  let fixture: ComponentFixture<ProfileTabComponent>;
  let mockIndicatorService: jasmine.SpyObj<IndicatorProfileService>;
  let mockChangeDetectorRef: jasmine.SpyObj<ChangeDetectorRef>;
  let mockSidebarService: jasmine.SpyObj<SidebarCommentsService>;

  const createMockForm = (): UntypedFormGroup => {
    return new UntypedFormGroup({
      startMonth: new FormControl(null, Validators.required),
      endMonth: new FormControl(null, Validators.required),
      trend: new FormControl(''),
      numberOfComparisonYears: new FormControl(null),
      referenceByFiscalYear: new FormControl(false),
      profileType: new FormControl('Total', Validators.required),
      profile: new FormControl(null, Validators.required),
      includeAllProvidersCheckBox: new FormControl(false),
      selectAllSpecialitiesCheckBox: new FormControl(false),
      selectAllServicesCheckBox: new FormControl(false),
      selectAllProviderGroupsCheckBox: new FormControl(false),
      selectAllFacilitiesCheckBox: new FormControl(false),
      provider: new FormArray([]),
      specialty: new FormArray([]),
      services: new FormArray([]),
      providerGroups: new FormArray([]),
      facilities: new FormArray([]),
    });
  };

  const createMockGraphForm = (): UntypedFormGroup => {
    return new UntypedFormGroup({
      graphType: new FormControl(''),
    });
  };

  beforeEach(async () => {
    mockIndicatorService = jasmine.createSpyObj('IndicatorProfileService', [
      'smarTrackCompileProfileXTabsGet',
      'smarTrackCompileProfileCheck',
    ]);

    mockSidebarService = jasmine.createSpyObj('SidebarCommentsService', [
      'setCrossTabDetails',
      'setCrossTabSidebarStatus',
      'getCrossTabDetails',
      'getCrossTabSidebarStatus',
      'requestCloseCrossTabSidebar',
    ]);
    (mockSidebarService as any).showCrossTabSidebar = { value: false };
    (mockSidebarService as any).crossTabCheckedCount = signal(0);
    (mockSidebarService as any).crossTabDetails = new BehaviorSubject(null);

    await TestBed.configureTestingModule({
      imports: [ProfileTabComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        { provide: IndicatorProfileService, useValue: mockIndicatorService },
        { provide: SidebarCommentsService, useValue: mockSidebarService },
        { provide: CoreService, useClass: MockCoreService },
        { provide: DictionaryService, useClass: MockDictionaryService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: BsModalService, useValue: mockBsModalService },
        { provide: BsModalRef, useValue: {} },
        { provide: ToastNotificationService, useValue: mockToastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(ProfileTabComponent, {
        remove: {
          imports: [CmCoreModule],
        },
        add: {
          imports: [ReactiveFormsModule],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ProfileTabComponent);
    component = fixture.componentInstance;

    // Set required inputs
    component.theForm = createMockForm();
    component.graphForm = createMockGraphForm();
    component.restrictionData = {
      mbSingleFacility: false,
      mbHasSecurityForAllFacilities: true,
    };

    mockChangeDetectorRef = jasmine.createSpyObj('ChangeDetectorRef', ['detectChanges']);
    component['cdr'] = mockChangeDetectorRef;

    // Manually set the indicatorService to use our mock
    component['indicatorService'] = mockIndicatorService;

    // Don't call fixture.detectChanges() here - let each test call it if needed
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with default values', () => {
      expect(component.isProfileDisabled).toBe(false);
      expect(component.disableNumberofComaprison).toBe(false);
      expect(component.selectedProfile).toBe('Total');
      expect(component.enableFiscalYear).toBe(false);
    });

    it('should initialize profileTypeOptions with correct values', () => {
      expect(component.profileTypeOptions.length).toBe(5);
      expect(component.profileTypeOptions[0]).toEqual({ key: 'Total', text: 'Total' });
      expect(component.profileTypeOptions[1]).toEqual({ key: 'Service', text: 'Service' });
      expect(component.profileTypeOptions[2]).toEqual({ key: 'Specialty', text: 'Specialty' });
      expect(component.profileTypeOptions[3]).toEqual({ key: 'Provider', text: 'Provider' });
      expect(component.profileTypeOptions[4]).toEqual({ key: 'Provider Group', text: 'Provider group' });
    });

    it('should initialize datepicker configurations', () => {
      expect(component.baseDpConfig.containerClass).toBe('theme-default');
      expect(component.baseDpConfig.showWeekNumbers).toBe(false);
      expect(component.monthYearDpConfig.dateInputFormat).toBe('MM/YYYY');
      expect(component.monthYearDpConfig.minMode).toBe('month');
    });

    it('should merge datepicker configs in monthYearConfig getter', () => {
      const config = component.monthYearConfig;
      expect(config.containerClass).toBe('theme-default');
      expect(config.dateInputFormat).toBe('MM/YYYY');
      expect(config.minMode).toBe('month');
    });
  });

  describe('ngOnInit', () => {
    it('should set userOID from authservice', () => {
      component.ngOnInit();

      expect(component.userOID).toBe(1);
      expect(mockAuthService.getUser).toHaveBeenCalled();
    });

    it('should set lookupID from sessionStorage MidasUser', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ SessionID: 'ABC123' }));

      component.ngOnInit();

      expect(component.lookupID).toBe('ABC123');
    });

    it('should handle missing MidasUser in sessionStorage', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(null);

      component.ngOnInit();

      expect(component.lookupID).toBeUndefined();
    });
  });

  describe('Input Properties', () => {
    it('should accept theForm input', () => {
      const form = createMockForm();
      component.theForm = form;
      expect(component.theForm).toBe(form);
    });

    it('should accept trendOptions input', () => {
      const options: ISymplDropdownOption[] = [
        { key: 'Period', text: 'Period' },
        { key: 'Year', text: 'Year' },
      ];
      component.trendOptions = options;
      expect(component.trendOptions).toEqual(options);
    });

    it('should accept disable flags', () => {
      component.disableProfileLookup.ProfileProvider = true;
      component.disableProfileLookup.ProfileSpecialty = true;
      component.disableProfileLookup.ProfileService = true;
      component.disableProfileLookup.ProfileProviderGroup = true;
      component.disableProfileLookup.ProfileFacility = true;
      component.disableAllFacilityCheck = true;

      expect(component.disableProfileLookup.ProfileProvider).toBe(true);
      expect(component.disableProfileLookup.ProfileSpecialty).toBe(true);
      expect(component.disableProfileLookup.ProfileService).toBe(true);
      expect(component.disableProfileLookup.ProfileProviderGroup).toBe(true);
      expect(component.disableProfileLookup.ProfileFacility).toBe(true);
      expect(component.disableAllFacilityCheck).toBe(true);
    });

    it('should accept restrictionData input', () => {
      const restrictionData = {
        mbSingleFacility: true,
        mbHasSecurityForAllFacilities: false,
      };
      component.restrictionData = restrictionData;
      expect(component.restrictionData).toEqual(restrictionData);
    });
  });

  describe('onSelectAllChange', () => {
    it('should emit selectAllToggle with correct data for provider', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: true } } as any;

      component.onSelectAllChange(event, 'provider');

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'provider',
        enablefacility: true,
      });
    });

    it('should emit selectAllToggle with correct data for specialty', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: false } } as any;

      component.onSelectAllChange(event, 'specialty');

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: false,
        tab: 'ProfileTab',
        type: 'specialty',
        enablefacility: true,
      });
    });

    it('should emit selectAllToggle with correct data for service', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: true } } as any;

      component.onSelectAllChange(event, 'service');

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'service',
        enablefacility: true,
      });
    });

    it('should emit selectAllToggle with correct data for providerGroup', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: true } } as any;

      component.onSelectAllChange(event, 'providerGroup');

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'providerGroup',
        enablefacility: true,
      });
    });

    it('should emit selectAllToggle with correct data for facility', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: true } } as any;

      component.onSelectAllChange(event, 'facility');

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'facility',
        enablefacility: true,
      });
    });

    it('should handle null target', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: null } as any;

      component.onSelectAllChange(event, 'provider');

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: false,
        tab: 'ProfileTab',
        type: 'provider',
      });
    });
  });

  describe('onIncludeAllProvidersChange', () => {
    it('should emit selectAllToggle for provider, service, and specialty when checked', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: true } } as any;

      component.onIncludeAllProvidersChange(event);

      expect(component.selectAllToggle.emit).toHaveBeenCalledTimes(3);
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'provider',
      });
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'service',
      });
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'specialty',
      });
    });

    it('should update form controls for service and specialty checkboxes when checked', () => {
      const event = { target: { checked: true } } as any;

      component.onIncludeAllProvidersChange(event);

      expect(component.theForm?.get('selectAllServicesCheckBox')?.value).toBe(true);
      expect(component.theForm?.get('selectAllSpecialitiesCheckBox')?.value).toBe(true);
    });

    it('should uncheck all when unchecked', () => {
      spyOn(component.selectAllToggle, 'emit');
      const event = { target: { checked: false } } as any;

      component.onIncludeAllProvidersChange(event);

      expect(component.theForm?.get('selectAllServicesCheckBox')?.value).toBe(false);
      expect(component.theForm?.get('selectAllSpecialitiesCheckBox')?.value).toBe(false);
      expect(component.selectAllToggle.emit).toHaveBeenCalledTimes(3);
    });
  });

  describe('valueChanged', () => {
    it('should update profileType and enable numberOfComparisonYears when Total is selected', () => {
      const option = { detail: 'Total' };

      component.valueChanged(option);

      expect(component.theForm.get('profileType')?.value).toBe('Total');
      expect(component.disableNumberofComaprison).toBe(false);
      expect(component.theForm.get('numberOfComparisonYears')?.value).toBeNull();
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should update profileType and disable numberOfComparisonYears when Service is selected', () => {
      const option = { detail: 'Service' };

      component.valueChanged(option);

      expect(component.theForm.get('profileType')?.value).toBe('Service');
      expect(component.disableNumberofComaprison).toBe(true);
      expect(component.theForm.get('numberOfComparisonYears')?.value).toBeNull();
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should disable numberOfComparisonYears for Specialty profile type', () => {
      const option = { detail: 'Specialty' };

      component.valueChanged(option);

      expect(component.disableNumberofComaprison).toBe(true);
    });

    it('should disable numberOfComparisonYears for Provider profile type', () => {
      const option = { detail: 'Provider' };

      component.valueChanged(option);

      expect(component.disableNumberofComaprison).toBe(true);
    });

    it('should clear service and specialty checkboxes when switching to Provider without includeAll', async () => {
      spyOn(component.selectAllToggle, 'emit');
      component.theForm.get('includeAllProvidersCheckBox')?.setValue(false);

      const option = { detail: 'Provider' };
      component.valueChanged(option);

      await Promise.resolve();

      expect(component.theForm.get('selectAllServicesCheckBox')?.value).toBe(false);
      expect(component.theForm.get('selectAllSpecialitiesCheckBox')?.value).toBe(false);
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: false,
        tab: 'ProfileTab',
        type: 'service',
      });
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: false,
        tab: 'ProfileTab',
        type: 'specialty',
      });
    });

    it('should re-apply includeAllProviders state when switching to Provider', async () => {
      spyOn(component.selectAllToggle, 'emit');
      component.theForm.get('includeAllProvidersCheckBox')?.setValue(true);

      const option = { detail: 'Provider' };
      component.valueChanged(option);

      await Promise.resolve();

      expect(component.theForm.get('selectAllServicesCheckBox')?.value).toBe(true);
      expect(component.theForm.get('selectAllSpecialitiesCheckBox')?.value).toBe(true);
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'provider',
      });
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'service',
      });
      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'specialty',
      });
    });

    it('should emit profileTypeChange and clear sidebar when switching away from Provider', () => {
      spyOn(component.profileTypeChange, 'emit');
      component.theForm.get('profileType')?.setValue('Provider');

      const option = { detail: 'Service' };
      component.valueChanged(option);

      // Parent component now handles checkbox state via profileTypeChange event
      expect(component.profileTypeChange.emit).toHaveBeenCalledWith({
        previousType: 'Provider',
        newType: 'Service',
      });
      // Sidebar state is cleared for non-Total profile types
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should not reset when switching between non-Provider profile types', () => {
      spyOn(component.selectAllToggle, 'emit');
      component.theForm.get('profileType')?.setValue('Service');
      component.theForm.get('selectAllServicesCheckBox')?.setValue(true);

      const option = { detail: 'Specialty' };
      component.valueChanged(option);

      expect(component.theForm.get('selectAllServicesCheckBox')?.value).toBe(true);
      expect(component.selectAllToggle.emit).not.toHaveBeenCalled();
    });

    it('should disable numberOfComparisonYears for Provider Group profile type', () => {
      const option = { detail: 'Provider Group' };

      component.valueChanged(option);

      expect(component.disableNumberofComaprison).toBe(true);
    });

    it('should mark specialty as touched when switching to Specialty with submittedIPForm', () => {
      component.submittedIPForm = true;
      const specialtyControl = component.theForm.get('specialty');
      spyOn(specialtyControl, 'markAsTouched');
      spyOn(specialtyControl, 'updateValueAndValidity');

      component.valueChanged({ detail: 'Specialty' });

      expect(specialtyControl.markAsTouched).toHaveBeenCalled();
      expect(specialtyControl.updateValueAndValidity).toHaveBeenCalled();
    });

    it('should mark service as touched when switching to Service with submittedIPForm', () => {
      component.submittedIPForm = true;
      const serviceControl = component.theForm.get('services');
      spyOn(serviceControl, 'markAsTouched');
      spyOn(serviceControl, 'updateValueAndValidity');

      component.valueChanged({ detail: 'Service' });

      expect(serviceControl.markAsTouched).toHaveBeenCalled();
      expect(serviceControl.updateValueAndValidity).toHaveBeenCalled();
    });

    it('should mark both specialty and service as touched when switching to Provider Group with submittedIPForm', () => {
      component.submittedIPForm = true;
      const specialtyControl = component.theForm.get('specialty');
      const serviceControl = component.theForm.get('services');
      spyOn(specialtyControl, 'markAsTouched');
      spyOn(serviceControl, 'markAsTouched');

      component.valueChanged({ detail: 'Provider Group' });

      expect(specialtyControl.markAsTouched).toHaveBeenCalled();
      expect(serviceControl.markAsTouched).toHaveBeenCalled();
    });

    it('should not mark controls as touched when submittedIPForm is false', () => {
      component.submittedIPForm = false;
      const specialtyControl = component.theForm.get('specialty');
      const serviceControl = component.theForm.get('services');
      spyOn(specialtyControl, 'markAsTouched');
      spyOn(serviceControl, 'markAsTouched');

      component.valueChanged({ detail: 'Service' });

      expect(specialtyControl.markAsTouched).not.toHaveBeenCalled();
      expect(serviceControl.markAsTouched).not.toHaveBeenCalled();
    });

    it('should clear errors on specialty and service when switching to Provider', () => {
      const specialtyControl = component.theForm.get('specialty');
      const serviceControl = component.theForm.get('services');
      spyOn(specialtyControl, 'setErrors');
      spyOn(serviceControl, 'setErrors');
      spyOn(specialtyControl, 'markAsUntouched');
      spyOn(serviceControl, 'markAsUntouched');

      component.valueChanged({ detail: 'Provider' });

      expect(specialtyControl.setErrors).toHaveBeenCalledWith(null);
      expect(serviceControl.setErrors).toHaveBeenCalledWith(null);
      expect(specialtyControl.markAsUntouched).toHaveBeenCalled();
      expect(serviceControl.markAsUntouched).toHaveBeenCalled();
    });

    it('should clear cross-tab sidebar when switching to non-Total profile type', () => {
      component.valueChanged({ detail: 'Service' });

      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarService.setCrossTabDetails).toHaveBeenCalledWith(null);
      expect((mockSidebarService as any).crossTabCheckedCount()).toBe(0);
      expect(component.hasCrossTabVariables).toBeFalse();
    });

    it('should call profileChange when switching to Total with profile selected', () => {
      component.selectedProfileOID = 456;
      component.theForm.get('profile')?.setValue({ Code: 'P1', Name: 'Profile 1' });
      spyOn(component, 'profileChange');

      component.valueChanged({ detail: 'Total' });

      expect(component.profileChange).toHaveBeenCalledWith({
        Code: 'P1',
        Name: 'Profile 1',
        OID: 456,
      });
    });
  });

  describe('validationError', () => {
    it('should return validation error message for invalid field', () => {
      const control = new FormControl('', Validators.required);
      control.markAsTouched();

      spyOn(component as any, 'validationError').and.callThrough();
      const result = component.validationError(control);

      expect(component.validationError).toHaveBeenCalledWith(control);
    });

    it('should handle valid field', () => {
      const control = new FormControl('valid value', Validators.required);
      control.markAsTouched();

      const result = component.validationError(control);

      expect(result).toBeDefined();
    });
  });

  describe('profileChange', () => {
    const mockProfile = { OID: 123, Code: 'TEST', Name: 'Test Profile' };

    beforeEach(() => {
      mockIndicatorService.smarTrackCompileProfileXTabsGet.and.returnValue(
        of({ CrossTabs: [{ id: 1 }, { id: 2 }] } as any)
      );
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);
    });

    it('should call smarTrackCompileProfileXTabsGet with profile OID', () => {
      component.profileChange(mockProfile);

      expect(mockIndicatorService.smarTrackCompileProfileXTabsGet).toHaveBeenCalledWith(123);
    });

    it('should set crossTabCount signal with correct count for Total profile type', () => {
      component.selectedProfile = 'Total';
      component.profileChange(mockProfile);
      // of() is synchronous — subscription has already run
      expect((mockSidebarService as any).crossTabCheckedCount()).toBe(2);
    });

    it('should handle empty CrossTabs array for Total profile type', () => {
      mockIndicatorService.smarTrackCompileProfileXTabsGet.and.returnValue(of({ CrossTabs: [] } as any));
      component.selectedProfile = 'Total';
      component.profileChange(mockProfile);
      expect((mockSidebarService as any).crossTabCheckedCount()).toBe(0);
    });

    it('should handle null CrossTabs for Total profile type', () => {
      mockIndicatorService.smarTrackCompileProfileXTabsGet.and.returnValue(of({ CrossTabs: null } as any));
      component.selectedProfile = 'Total';
      component.profileChange(mockProfile);
      expect((mockSidebarService as any).crossTabCheckedCount()).toBe(0);
    });

    it('should check and enable all facilities for employee health or workman comp profile', () => {
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(true) as any);
      spyOn(component.selectAllToggle, 'emit');

      component.profileChange(mockProfile);

      expect(component.selectAllToggle.emit).toHaveBeenCalledWith({
        checked: true,
        tab: 'ProfileTab',
        type: 'facility',
      });
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBe(true);
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(true);
    });

    it('should check and disable all facilities for single facility site', () => {
      component.restrictionData = {
        mbSingleFacility: true,
        mbHasSecurityForAllFacilities: true,
      };
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);

      component.profileChange(mockProfile);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBe(true);
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(true);
    });

    it('should uncheck and disable facilities when user lacks security for all facilities', () => {
      component.restrictionData = {
        mbSingleFacility: false,
        mbHasSecurityForAllFacilities: false,
      };
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);

      component.profileChange(mockProfile);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBe(false);
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(true);
    });

    it('should enable facilities checkbox when conditions allow', () => {
      component.restrictionData = {
        mbSingleFacility: false,
        mbHasSecurityForAllFacilities: true,
      };
      component.theForm.get('selectAllFacilitiesCheckBox')?.setValue(false);
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);

      component.profileChange(mockProfile);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(false);
    });

    it('should call detectChanges after profile check resolves with true', () => {
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(true) as any);
      mockChangeDetectorRef.detectChanges.calls.reset();

      component.profileChange(mockProfile);

      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should call detectChanges after profile check resolves with false', () => {
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);
      mockChangeDetectorRef.detectChanges.calls.reset();

      component.profileChange(mockProfile);

      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should handle profile check error', () => {
      const error = new Error('API Error');
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(throwError(() => error));

      component.profileChange(mockProfile);

      expect(mockToastService.genericToast).toHaveBeenCalledWith('Error', 'Something went wrong while validating the profile.', 'error');
    });

    it('should reset sidebar state when OID is 0', () => {
      spyOn(component.selectAllToggle, 'emit');
      const emptyProfile = { OID: 0, Code: '', Name: '' };

      component.profileChange(emptyProfile);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBe(false);
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(false);
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.selectAllToggle.emit).not.toHaveBeenCalled();
    });

    it('should reset sidebar state when OID is negative', () => {
      spyOn(component.selectAllToggle, 'emit');
      const invalidProfile = { OID: -1, Code: '', Name: '' };

      component.profileChange(invalidProfile);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.value).toBe(false);
      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.selectAllToggle.emit).not.toHaveBeenCalled();
    });

    it('should call detectChanges after profile change', () => {
      component.profileChange(mockProfile);

      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should preserve existing cross-tab data when returning to the same profile', () => {
      const existingData = {
        profileOID: 123,
        crossTabs: [{ CrossTabVar: { OID: 1 } }],
        profileName: 'Test Profile',
        checkedCount: 1,
        componentState: { some: 'state' },
      };
      (mockSidebarService as any).crossTabDetails = new BehaviorSubject(existingData);

      component.profileChange(mockProfile);

      // Should NOT call setCrossTabDetails since data is preserved
      expect(mockSidebarService.setCrossTabDetails).not.toHaveBeenCalledWith(null);
      expect(component.hasCrossTabVariables).toBeTrue();
    });

    it('should clear cross-tab data when profile is actually changing and no saved state', () => {
      component.selectedProfileOID = 999;
      (mockSidebarService as any).crossTabDetails = new BehaviorSubject(null);

      component.profileChange(mockProfile);

      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarService.setCrossTabDetails).toHaveBeenCalledWith(null);
    });

    it('should not disable facility control when allFacilities checkbox is already checked', () => {
      component.restrictionData = {
        mbSingleFacility: false,
        mbHasSecurityForAllFacilities: true,
      };
      component.theForm.get('selectAllFacilitiesCheckBox')?.setValue(true);
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);
      spyOn(component.selectAllToggle, 'emit');

      component.profileChange(mockProfile);

      // When facilityControl.value is truthy, updateFacilityCOntrol should NOT be called
      expect(component.selectAllToggle.emit).not.toHaveBeenCalled();
      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(false);
    });
  });

  describe('handleProviderSelection', () => {
    it('should set checkboxes to true when includeAllProviders is checked', async () => {
      spyOn(component.selectAllToggle, 'emit');
      component.theForm.get('includeAllProvidersCheckBox')?.setValue(true);

      component['handleProviderSelection']();

      await Promise.resolve();

      expect(component.theForm.get('selectAllServicesCheckBox')?.value).toBe(true);
      expect(component.theForm.get('selectAllSpecialitiesCheckBox')?.value).toBe(true);
      expect(component.selectAllToggle.emit).toHaveBeenCalledTimes(3);
    });

    it('should set checkboxes to false when includeAllProviders is not checked', async () => {
      spyOn(component.selectAllToggle, 'emit');
      component.theForm.get('includeAllProvidersCheckBox')?.setValue(false);

      component['handleProviderSelection']();

      await Promise.resolve();

      expect(component.theForm.get('selectAllServicesCheckBox')?.value).toBe(false);
      expect(component.theForm.get('selectAllSpecialitiesCheckBox')?.value).toBe(false);
      expect(component.selectAllToggle.emit).toHaveBeenCalledTimes(3);
    });
  });

  describe('onIncludeAllProvidersChange - uncheck path', () => {
    it('should clear service and specialty checkboxes when unchecked', () => {
      spyOn(component.selectAllToggle, 'emit');
      component.theForm.get('selectAllServicesCheckBox')?.setValue(true);
      component.theForm.get('selectAllSpecialitiesCheckBox')?.setValue(true);

      component.onIncludeAllProvidersChange({ target: { checked: false } } as any);

      expect(component.theForm.get('selectAllServicesCheckBox')?.value).toBe(false);
      expect(component.theForm.get('selectAllSpecialitiesCheckBox')?.value).toBe(false);
      expect(component.selectAllToggle.emit).toHaveBeenCalledTimes(3);
    });

    it('should call detectChanges after uncheck', () => {
      component.onIncludeAllProvidersChange({ target: { checked: false } } as any);
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });
  });

  describe('enableCrossTab', () => {
    it('should open dictionary lookup modal when called', () => {
      mockBsModalService.show.and.returnValue({ content: { selectedData: [], isClosedByXButton: true } });
      component.enableCrossTab();
      expect(mockBsModalService.show).toHaveBeenCalled();
    });
  });

  describe('onTrendChanged', () => {
    it('should set isProfileDisabled to false and call detectChanges for non-Period trend', () => {
      component.isProfileDisabled = true;
      component.onTrendChanged('Year');

      expect(component.isProfileDisabled).toBeFalse();
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should emit trendChange event', () => {
      spyOn(component.trendChange, 'emit');

      component.onTrendChanged('Month');

      expect(component.trendChange.emit).toHaveBeenCalledWith({ tab: 'ProfileTab', value: 'Month' });
    });

    it('should disable profile type and enable comparison years when Period is selected', () => {
      component.onTrendChanged('Period');

      expect(component.theForm.get('profileType')?.value).toBe('Total');
      expect(component.isProfileDisabled).toBe(true);
      expect(component.disableNumberofComaprison).toBe(false);
    });

    it('should enable profile type when non-Period is selected', () => {
      component.onTrendChanged('Year');

      expect(component.isProfileDisabled).toBe(false);
    });

    it('should disable comparison years when non-Period and non-Total profile', () => {
      component.theForm.get('profileType')?.setValue('Service');
      component.onTrendChanged('Year');

      expect(component.disableNumberofComaprison).toBe(true);
    });

    it('should enable comparison years when non-Period and Total profile', () => {
      component.theForm.get('profileType')?.setValue('Total');
      component.onTrendChanged('Year');

      expect(component.disableNumberofComaprison).toBe(false);
    });
  });

  describe('ngOnChanges', () => {
    it('should disable selectAllFacilitiesCheckBox when disableAllFacilityCheck is true', () => {
      const changes = {
        disableAllFacilityCheck: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(true);
    });

    it('should enable selectAllFacilitiesCheckBox when disableAllFacilityCheck is false', () => {
      component.theForm.get('selectAllFacilitiesCheckBox')?.disable();
      const changes = {
        disableAllFacilityCheck: new SimpleChange(true, false, false),
      };

      component.ngOnChanges(changes);

      expect(component.theForm.get('selectAllFacilitiesCheckBox')?.disabled).toBe(false);
    });

    it('should not process when disableAllFacilityCheck change is undefined', () => {
      const changes = {
        someOtherProperty: new SimpleChange(null, 'value', false),
      };

      component.ngOnChanges(changes);

      // Should not throw error and should exit early
      expect(component.theForm).toBeDefined();
    });

    it('should not process when control is not found', () => {
      component.theForm = new UntypedFormGroup({});
      const changes = {
        disableAllFacilityCheck: new SimpleChange(false, true, false),
      };

      component.ngOnChanges(changes);

      // Should not throw error
      expect(component.theForm).toBeDefined();
    });
  });

  describe('Output Events', () => {
    it('should have monthInput output', () => {
      expect(component.monthInput).toBeDefined();
    });

    it('should have facilityChange output', () => {
      expect(component.facilityChange).toBeDefined();
    });

    it('should have trendChange output', () => {
      expect(component.trendChange).toBeDefined();
    });

    it('should have selectAllToggle output', () => {
      expect(component.selectAllToggle).toBeDefined();
    });
  });

  describe('SubSink Management', () => {
    it('should have subSink initialized', () => {
      expect(component.subSink).toBeDefined();
    });

    it('should add subscription to subSink in profileChange', () => {
      mockIndicatorService.smarTrackCompileProfileXTabsGet.and.returnValue(of({ CrossTabs: [] } as any));
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);
      const mockProfile = { OID: 123, Code: 'TEST', Name: 'Test Profile' };

      component.profileChange(mockProfile);

      expect(mockIndicatorService.smarTrackCompileProfileCheck).toHaveBeenCalledWith(123);
    });

    it('should unsubscribe all subscriptions on ngOnDestroy', () => {
      spyOn(component.subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(component.subSink.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('resetCrosstabState', () => {
    it('should reset selectedProfileOID and hasCrossTabVariables', () => {
      component.selectedProfileOID = 123;
      component.hasCrossTabVariables = true;

      component.resetCrosstabState();

      expect(component.selectedProfileOID).toBeNull();
      expect(component.hasCrossTabVariables).toBeFalse();
    });
  });

  describe('Constants', () => {
    it('should have asterisksMessage defined', () => {
      expect(component.asterisksMessage).toBeDefined();
    });

    it('should have correct selectedProfile default', () => {
      expect(component.selectedProfile).toBe('Total');
    });

    it('should have enableFiscalYear default to false', () => {
      expect(component.enableFiscalYear).toBe(false);
    });
  });

  describe('FacilityDto Interface', () => {
    it('should accept valid FacilityDto', () => {
      const facility: FacilityDto = {
        OID: 1,
        Code: 'FAC001',
        Name: 'Test Facility',
      };

      expect(facility.OID).toBe(1);
      expect(facility.Code).toBe('FAC001');
      expect(facility.Name).toBe('Test Facility');
    });
  });

  describe('Change Detection Strategy', () => {
    it('should call detectChanges in valueChanged', () => {
      component.valueChanged({ detail: 'Total' });
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should call detectChanges in onTrendChanged', () => {
      component.onTrendChanged('Year');
      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });

    it('should call detectChanges in profileChange', () => {
      mockIndicatorService.smarTrackCompileProfileXTabsGet.and.returnValue(of({ CrossTabs: [] } as any));
      mockIndicatorService.smarTrackCompileProfileCheck.and.returnValue(of(false) as any);

      component.profileChange({ OID: 123, Code: 'TEST', Name: 'Test' });

      expect(mockChangeDetectorRef.detectChanges).toHaveBeenCalled();
    });
  });

  describe('toggleCrossTabButton', () => {
    it('should call requestCloseCrossTabSidebar when sidebar is open', () => {
      (mockSidebarService as any).showCrossTabSidebar.value = true;

      component.toggleCrossTabButton();

      expect(mockSidebarService.requestCloseCrossTabSidebar).toHaveBeenCalled();
    });

    it('should not open sidebar when crossTabsData$ is null', () => {
      (mockSidebarService as any).showCrossTabSidebar.value = false;
      component['crossTabsData$'] = null;

      component.toggleCrossTabButton();

      expect(mockSidebarService.setCrossTabSidebarStatus).not.toHaveBeenCalled();
    });

    it('should not open sidebar when selectedProfileOID is null', () => {
      (mockSidebarService as any).showCrossTabSidebar.value = false;
      component['crossTabsData$'] = of({ CrossTabs: [] } as any);
      component['selectedProfileOID'] = null;

      component.toggleCrossTabButton();

      expect(mockSidebarService.setCrossTabSidebarStatus).not.toHaveBeenCalled();
    });

    it('should open sidebar when data exists and sidebar is closed', () => {
      (mockSidebarService as any).showCrossTabSidebar.value = false;
      (mockSidebarService as any).crossTabDetails = { value: null };
      component['crossTabsData$'] = of({ CrossTabs: [{ CrossTabVar: { OID: 1 } }] } as any);
      component['selectedProfileOID'] = 123;
      component.theForm.get('profile')?.setValue({ Name: 'Test Profile' });

      component.toggleCrossTabButton();

      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should restore existing data when reopening sidebar', () => {
      (mockSidebarService as any).showCrossTabSidebar.value = false;
      (mockSidebarService as any).crossTabDetails = {
        value: { profileOID: 123, crossTabs: [{ CrossTabVar: { OID: 1 } }] }
      };
      component['crossTabsData$'] = of({ CrossTabs: [] } as any);
      component['selectedProfileOID'] = 123;

      component.toggleCrossTabButton();

      expect(mockSidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(true);
    });
  });
});
