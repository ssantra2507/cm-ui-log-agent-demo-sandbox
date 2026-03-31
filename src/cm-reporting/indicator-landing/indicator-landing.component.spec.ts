import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorLandingComponent } from './indicator-landing.component';
import { ReactiveFormsModule, FormBuilder, FormArray, FormControl } from '@angular/forms';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { Router, ActivatedRoute } from '@angular/router';

import {
  AuthenticationService,
  PatientService,
  OpenitemsService,
  LockingService,
  AccessLogService,
  DictionaryService
} from 'src/cm-services/public-api';

import { CoreService, DocumentListService, IndicatorProfileService } from 'projects/cm-midas-api/';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';


describe('IndicatorLandingComponent', () => {
  let component: IndicatorLandingComponent;
  let fixture: ComponentFixture<IndicatorLandingComponent>;

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/test-url',
    events: of({})
  };

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: () => 'TEST'
      }
    }
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),

    accessArray: [],

    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => { },
    getItemIndexByProp: () => -1,
    selectItem: () => { },
    getTraversalIndex: () => 0,
    getItemProp: () => '',
    getPreviousAvailablePill: () => 0,
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(true),
    closeItem: jasmine.createSpy('closeItem'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false)
  };


  const coreServiceMock = {
    context$: new BehaviorSubject({}),
    moduleContext$: new BehaviorSubject({}),
    userContext$: new BehaviorSubject({}),
    contextChanged$: new BehaviorSubject({}),
    getSiteParameter: () => of({})
  };


  const uiControlCompServiceMock = {
    UIControlValueChanges: new BehaviorSubject([''])
  };


  const rulesServiceMock = {
    formsaveclickedStatus: new BehaviorSubject(false),
    getInterQualValue: () => of({})
  };


  beforeEach(() => {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify({ SessionID: '123' });
      return null;
    });
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        IndicatorLandingComponent, // standalone
        ReactiveFormsModule
      ],
      providers: [
        FormBuilder,

        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },

        { provide: AuthenticationService, useValue: { getUser: () => ({ OID: 1 }), isUserLoggedIn: () => false } },
        { provide: PatientService, useValue: { clearPatient: () => { } } },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: LockingService, useValue: {} },
        { provide: AccessLogService, useValue: { setAccessLogAction: jasmine.createSpy().and.returnValue({}), addAccessLog: jasmine.createSpy().and.returnValue(of({})) } },
        {
          provide: CMValidators,
          useValue: {
            monthYearSyntaxValidator: () => () => null,
            noDuplicateValidator: () => () => null,
            monthRangeValidator: () => null,
            maxTwelveMonthRangeWhenComparisonValidator: () => null,
            dictionaryRequiredValidator: () => () => null
          }
        },

        {
          provide: CoreService,
          useValue:
            coreServiceMock
        },

        {
          provide: DictionaryService,
          useValue: {
            getDictionary: () =>
              of({
                Results: {
                  Dict: []
                }
              })
          }
        },

        {
          provide: IndicatorProfileService,
          useValue: {
            smartMenuUpdateCount: () => of(0),
            indicatorsMaintainedForSingleFacility: () => of(false)
          }
        },

        {
          provide: DashboardService,
          useValue: {
            graphPayload$: {
              next: jasmine.createSpy()
            }
          }
        },

        { provide: ToastNotificationService, useValue: {} },
        { provide: ToastrService, useValue: {} },
        {
          provide: FieldRulesService, useValue: {
            showRules$: new BehaviorSubject(false),
            setShowRules: jasmine.createSpy('setShowRules')
          }
        },
        {
          provide: LoaderService,
          useValue: {
            isLoading: new BehaviorSubject(false),
            show: jasmine.createSpy(),
            hide: jasmine.createSpy()
          }
        },
        {
          provide: RulesService,
          useValue: rulesServiceMock
        },
        { provide: UIControlComponentService, useValue: uiControlCompServiceMock },
        { provide: HelpService, useValue: {} },
        {
          provide: CommonPropertiesService,
          useValue: {
            getModuleCPTCopyrightNotice: () => of(''),
            getMidasUser: () => ({
              AuthFunctionsObj: {
                GIND: 1,
                RIND: 1,
                MIND: 1
              }
            })
          }
        },
        {
          provide: DocumentService,
          useValue: {
            getDocuments: () => of([])
          }
        },
        {
          provide: DocumentListService,
          useValue: {
            getDocumentList: () => of([])
          }
        },
        {
          provide: SidebarCommentsService,
          useValue: {
            getCrossTabSidebarStatus: () => of(false),
            setCrossTabSidebarStatus: jasmine.createSpy('setCrossTabSidebarStatus'),
            crossTabDetails: new BehaviorSubject(null),
            setCrossTabDetails: jasmine.createSpy('setCrossTabDetails'),
            getCrossTabDetails: () => of(null)
          }
        },
        { provide: BsModalService, useValue: {} },
        { provide: NgxSpinnerService, useValue: { show: jasmine.createSpy(), hide: jasmine.createSpy(), getSpinner: jasmine.createSpy().and.returnValue(of({})) } }
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();


    fixture = TestBed.createComponent(IndicatorLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });


  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form', () => {
    expect(component.theForm).toBeTruthy();
    expect(component.theForm.get('GraphTab')).toBeTruthy();
    expect(component.theForm.get('ProfileTab')).toBeTruthy();
  });

  // ---------------------------
  // TAB LOGIC
  // ---------------------------

  it('should set active tab to GraphTab when graphs access exists', () => {
    component.setActiveTab();
    expect(component.activeTab).toBe('GraphTab');
  });

  // ---------------------------
  // VALIDATION TEST
  // ---------------------------

  it('should mark GraphTab invalid when required fields missing', () => {
    const graphTab = component.theForm.get('GraphTab');
    graphTab?.patchValue({
      startMonth: '',
      endMonth: ''
    });

    component.onViewGraph();

    expect(graphTab?.invalid).toBeTrue();
  });

  // ---------------------------
  // SELECT ALL TOGGLE
  // ---------------------------

  it('should disable facility lookup when select all checked', () => {
    component.onSelectAllToggle({
      checked: true,
      tab: 'GraphTab',
      type: 'facility'
    });

    expect(component.disableLookupMap.GraphTab.facility).toBeTrue();
  });

  it('should enable facility lookup when select all unchecked', () => {
    component.onSelectAllToggle({
      checked: false,
      tab: 'GraphTab',
      type: 'facility'
    });

    expect(component.disableLookupMap.GraphTab.facility).toBeFalse();
  });

  // ---------------------------
  // RESET LOGIC
  // ---------------------------

  it('should reset active tab form', () => {
    component.activeTab = 'GraphTab';

    component.onReset();

    const graphTab = component.theForm.get('GraphTab');

    expect(graphTab?.pristine).toBeTrue();
  });

  it('should reset ProfileTab form and clear lookup maps', () => {
    component.activeTab = 'ProfileTab';
    component.disableAllFacilityCheck = false;
    component.disableLookupMap.ProfileTab.facility = true;

    component.onReset();

    const profileTab = component.theForm.get('ProfileTab');
    expect(profileTab?.pristine).toBeTrue();
    expect(component.disableLookupMap.ProfileTab.facility).toBeFalse();
    expect(component.disableLookupMap.ProfileTab.provider).toBeFalse();
  });

  it('should do nothing when activeTab is ManualEntryTab', () => {
    component.activeTab = 'ManualEntryTab';
    const graphTab = component.theForm.get('GraphTab');
    graphTab?.markAsDirty();

    component.onReset();

    expect(graphTab?.dirty).toBeTrue();
  });

  it('should clear submittedIGForm flag on GraphTab reset', () => {
    component.activeTab = 'GraphTab';
    component.submittedIGForm = true;

    component.onReset();

    expect(component.submittedIGForm).toBeFalse();
  });

  it('should clear submittedIPForm flag on ProfileTab reset', () => {
    component.activeTab = 'ProfileTab';
    component.disableAllFacilityCheck = false;
    component.submittedIPForm = true;

    component.onReset();

    expect(component.submittedIPForm).toBeFalse();
  });

  // ---------------------------
  // TAB SWITCHING
  // ---------------------------

  it('should set activeTab to ProfileTab via selectedTabWithInfo', () => {
    component.selectedTabWithInfo({ detail: { name: 'Profile' } });
    expect(component.activeTab).toBe('ProfileTab');
  });

  it('should set activeTab to GraphTab via selectedTabWithInfo', () => {
    component.selectedTabWithInfo({ detail: { name: 'Graph' } });
    expect(component.activeTab).toBe('GraphTab');
  });

  it('should set activeTab to null for unknown tab name', () => {
    component.selectedTabWithInfo({ detail: { name: 'Unknown' } });
    expect(component.activeTab).toBeNull();
  });

  it('should set activeTab to null when detail is missing', () => {
    component.selectedTabWithInfo({});
    expect(component.activeTab).toBeNull();
  });

  // ---------------------------
  // setActiveTab BRANCHES
  // ---------------------------

  it('should set activeTab to ManualEntryTab when only manualEntry access', () => {
    component['tabAccess'] = { graphs: false, profiles: false, manualEntry: true };
    component.setActiveTab();
    expect(component.activeTab).toBe('ManualEntryTab');
  });

  it('should set activeTab to ProfileTab when only profiles access', () => {
    component['tabAccess'] = { graphs: false, profiles: true, manualEntry: false };
    component.setActiveTab();
    expect(component.activeTab).toBe('ProfileTab');
  });

  it('should set activeTab to null when no access', () => {
    component['tabAccess'] = { graphs: false, profiles: false, manualEntry: false };
    component.setActiveTab();
    expect(component.activeTab).toBeNull();
  });

  // ---------------------------
  // TREND CHANGE
  // ---------------------------

  it('should update trend value on GraphTab', () => {
    component.onTrendChange({ tab: 'GraphTab', value: 'Quarterly' });

    const trendCtrl = component.theForm.get('GraphTab.trend');
    expect(trendCtrl?.value).toBe('Quarterly');
  });

  it('should update trend value on ProfileTab', () => {
    component.onTrendChange({ tab: 'ProfileTab', value: 'Annually' });

    const trendCtrl = component.theForm.get('ProfileTab.trend');
    expect(trendCtrl?.value).toBe('Annually');
  });

  it('should do nothing when tab is null', () => {
    const trendBefore = component.theForm.get('GraphTab.trend')?.value;
    component.onTrendChange({ tab: null as any, value: 'Quarterly' });
    expect(component.theForm.get('GraphTab.trend')?.value).toBe(trendBefore);
  });

  // ---------------------------
  // FISCAL YEAR RULE
  // ---------------------------

  it('should disable referenceByFiscalYear when trend is Monthly', () => {
    component.onTrendChange({ tab: 'GraphTab', value: 'Monthly' });

    const fyCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(fyCtrl?.disabled).toBeTrue();
    expect(fyCtrl?.value).toBeFalse();
  });

  it('should disable referenceByFiscalYear when trend is Period', () => {
    component.onTrendChange({ tab: 'GraphTab', value: 'Period' });

    const fyCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(fyCtrl?.disabled).toBeTrue();
  });

  it('should enable referenceByFiscalYear when trend is Quarterly and spHasValue is true', () => {
    component.spHasValue = true;
    component.onTrendChange({ tab: 'GraphTab', value: 'Quarterly' });

    const fyCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(fyCtrl?.enabled).toBeTrue();
  });

  it('should disable referenceByFiscalYear when spHasValue is false regardless of trend', () => {
    component.spHasValue = false;
    component.onTrendChange({ tab: 'GraphTab', value: 'Quarterly' });

    const fyCtrl = component.theForm.get('GraphTab.referenceByFiscalYear');
    expect(fyCtrl?.disabled).toBeTrue();
  });

  // ---------------------------
  // getTrendName
  // ---------------------------

  it('should return trend name when given a string', () => {
    expect(component.getTrendName('Monthly')).toBe('Monthly');
  });

  it('should return empty string when given non-string', () => {
    expect(component.getTrendName(123)).toBe('');
  });

  it('should return undefined when no argument', () => {
    expect(component.getTrendName()).toBeUndefined();
  });

  // ---------------------------
  // mapToDictItem
  // ---------------------------

  it('should map source object to DictItem', () => {
    const result = component.mapToDictItem({ OID: '42', Name: 'Test', Code: 'TST' });
    expect(result).toEqual({ OID: 42, Name: 'Test', Code: 'TST' });
  });

  // ---------------------------
  // GETTER: disableFacilityLookup
  // ---------------------------

  it('should return facility lookup state for both tabs', () => {
    component.disableLookupMap.GraphTab.facility = true;
    component.disableLookupMap.ProfileTab.facility = false;

    const result = component.disableFacilityLookup;

    expect(result.GraphTab).toBeTrue();
    expect(result.ProfileTab).toBeFalse();
  });

  // ---------------------------
  // GETTER: disableProfileLookup
  // ---------------------------

  it('should return profile lookup state from ProfileTab map', () => {
    component.disableLookupMap.ProfileTab = {
      facility: true,
      provider: false,
      specialty: true,
      service: false,
      providerGroup: true,
    };

    const result = component.disableProfileLookup;

    expect(result.ProfileFacility).toBeTrue();
    expect(result.ProfileProvider).toBeFalse();
    expect(result.ProfileSpecialty).toBeTrue();
    expect(result.ProfileService).toBeFalse();
    expect(result.ProfileProviderGroup).toBeTrue();
  });

  // ---------------------------
  // onViewGraph VALIDATION
  // ---------------------------

  it('should set submittedIGForm to true on onViewGraph', () => {
    component.submittedIGForm = false;
    component.onViewGraph();
    expect(component.submittedIGForm).toBeTrue();
  });

  it('should not navigate when GraphTab is invalid', () => {
    component.onViewGraph();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  // ---------------------------
  // viewProfile VALIDATION
  // ---------------------------

  it('should set submittedIPForm to true on viewProfile', () => {
    component.submittedIPForm = false;
    component.viewProfile();
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should mark ProfileTab as touched on viewProfile', () => {
    component.viewProfile();
    const profileTab = component.theForm.get('ProfileTab');
    expect(profileTab?.touched).toBeTrue();
  });

  it('should not proceed when ProfileTab is invalid', () => {
    component.theForm.get('ProfileTab')?.patchValue({ startMonth: '', endMonth: '' });
    component.viewProfile();
    expect(component.theForm.get('ProfileTab')?.invalid).toBeTrue();
  });

  it('should check crosstab validation when sidebar is visible', () => {
    component.showCrossTabSidebar = true;
    component.crosstabSidebarComponent = {
      hasValidationErrors: jasmine.createSpy('hasValidationErrors').and.returnValue(true),
      focusOnFirstError: jasmine.createSpy('focusOnFirstError')
    } as any;

    component.viewProfile();

    expect(component.crosstabSidebarComponent.hasValidationErrors).toHaveBeenCalled();
    expect(component.crosstabSidebarComponent.focusOnFirstError).toHaveBeenCalled();
  });

  it('should proceed when crosstab sidebar has no validation errors', () => {
    component.showCrossTabSidebar = true;
    component.crosstabSidebarComponent = {
      hasValidationErrors: jasmine.createSpy('hasValidationErrors').and.returnValue(false),
      focusOnFirstError: jasmine.createSpy('focusOnFirstError')
    } as any;

    component.viewProfile();

    expect(component.crosstabSidebarComponent.hasValidationErrors).toHaveBeenCalled();
    expect(component.crosstabSidebarComponent.focusOnFirstError).not.toHaveBeenCalled();
  });

  it('should skip crosstab validation when sidebar is not visible', () => {
    component.showCrossTabSidebar = false;
    component.crosstabSidebarComponent = {
      hasValidationErrors: jasmine.createSpy('hasValidationErrors'),
      focusOnFirstError: jasmine.createSpy('focusOnFirstError')
    } as any;

    component.viewProfile();

    expect(component.crosstabSidebarComponent.hasValidationErrors).not.toHaveBeenCalled();
  });

  // ---------------------------
  // resetFormArray
  // ---------------------------

  it('should reset FormArray to single empty entry', () => {
    const fa = component.theForm.get('GraphTab.indicators') as FormArray;
    component.resetFormArray(fa, 'indicator');
    expect(fa.length).toBe(1);
    expect(fa.pristine).toBeTrue();
  });

  it('should handle null FormArray gracefully', () => {
    expect(() => component.resetFormArray(null as any, 'facility')).not.toThrow();
  });

  // ---------------------------
  // dictionaryRequiredValidator
  // ---------------------------

  it('should return required error when array has no valid entries', () => {
    const validator = component.dictionaryRequiredValidator('facility');
    const fa = component.theForm.get('GraphTab.facilities') as FormArray;
    const result = validator(fa);
    expect(result).toEqual({ required: true });
  });

  it('should return null when array has a valid entry', () => {
    const validator = component.dictionaryRequiredValidator('facility');
    const fa = component.theForm.get('GraphTab.facilities') as FormArray;
    fa.at(0).patchValue({ facility: { OID: 1, Name: 'Test', Code: 'T' } });
    const result = validator(fa);
    expect(result).toBeNull();
  });

  it('should return required error for non-array value', () => {
    const validator = component.dictionaryRequiredValidator('facility');
    const control = new FormControl('not-an-array');
    const result = validator(control);
    expect(result).toEqual({ required: true });
  });

  // ---------------------------
  // onSelectAllToggle - provider type
  // ---------------------------

  it('should disable provider lookup when select all provider checked', () => {
    component.onSelectAllToggle({
      checked: true,
      tab: 'ProfileTab',
      type: 'provider'
    });

    expect(component.disableLookupMap.ProfileTab.provider).toBeTrue();
  });

  it('should enable provider lookup when select all unchecked', () => {
    component.onSelectAllToggle({
      checked: false,
      tab: 'ProfileTab',
      type: 'provider'
    });

    expect(component.disableLookupMap.ProfileTab.provider).toBeFalse();
  });

  // ---------------------------
  // onProfileTypeChange
  // ---------------------------

  it('should clear multiSelectData on profile type change', () => {
    component.multiSelectData.Services = [{ OID: 1 }] as any;
    component.onProfileTypeChange({ previousType: 'Service', newType: 'Specialty' });
    expect(component.multiSelectData.Services).toEqual([]);
  });

  it('should reset all select-all checkboxes on profile type change', () => {
    const profileTab = component.theForm.get('ProfileTab');
    profileTab?.get('selectAllServicesCheckBox')?.setValue(true);
    profileTab?.get('selectAllSpecialitiesCheckBox')?.setValue(true);

    component.onProfileTypeChange({ previousType: 'Service', newType: 'Specialty' });

    expect(profileTab?.get('selectAllServicesCheckBox')?.value).toBeFalse();
    expect(profileTab?.get('selectAllSpecialitiesCheckBox')?.value).toBeFalse();
  });

  it('should reset lookup disable state on profile type change', () => {
    component.disableLookupMap.ProfileTab.service = true;
    component.onProfileTypeChange({ previousType: 'Service', newType: 'Provider' });
    expect(component.disableLookupMap.ProfileTab.service).toBeFalse();
  });

  it('should do nothing when profileTab is not found', () => {
    spyOn(component.theForm, 'get').and.returnValue(null);
    expect(() => component.onProfileTypeChange({ previousType: 'Service', newType: 'Total' })).not.toThrow();
  });

  // ---------------------------
  // cleanUpForm
  // ---------------------------

  it('should call onReset when cleanUpForm is called', () => {
    spyOn(component, 'onReset');
    component.cleanUpForm();
    expect(component.onReset).toHaveBeenCalled();
  });

  // ---------------------------
  // ngDoCheck
  // ---------------------------

  it('should be a no-op', () => {
    expect(() => component.ngDoCheck()).not.toThrow();
  });

  // ---------------------------
  // trendOptions
  // ---------------------------

  it('should have 5 trend options', () => {
    expect(component.trendOptions.length).toBe(5);
    expect(component.trendOptions.map(o => o.key)).toEqual([
      'Monthly', 'Quarterly', 'Semiannually', 'Annually', 'Period'
    ]);
  });

  // ---------------------------
  // INITIAL STATE
  // ---------------------------

  it('should initialize disableAllFacilityCheck as false', () => {
    expect(component.disableAllFacilityCheck).toBeFalse();
  });

  it('should initialize submittedIGForm as false', () => {
    expect(component.submittedIGForm).toBeFalse();
  });

  it('should initialize submittedIPForm as false', () => {
    expect(component.submittedIPForm).toBeFalse();
  });

  it('should have default disableLookupMap values', () => {
    expect(component.disableLookupMap.GraphTab.facility).toBeFalse();
    expect(component.disableLookupMap.ProfileTab.facility).toBeFalse();
    expect(component.disableLookupMap.ProfileTab.provider).toBeFalse();
  });

  // ---------------------------
  // FORM STRUCTURE
  // ---------------------------

  it('should have GraphTab with all required controls', () => {
    const graphTab = component.theForm.get('GraphTab');
    expect(graphTab?.get('startMonth')).toBeTruthy();
    expect(graphTab?.get('endMonth')).toBeTruthy();
    expect(graphTab?.get('trend')).toBeTruthy();
    expect(graphTab?.get('numberOfComparisonYears')).toBeTruthy();
    expect(graphTab?.get('referenceByFiscalYear')).toBeTruthy();
    expect(graphTab?.get('selectAllFacilitiesCheckBox')).toBeTruthy();
    expect(graphTab?.get('indicators')).toBeTruthy();
    expect(graphTab?.get('facilities')).toBeTruthy();
  });

  it('should have ProfileTab with all required controls', () => {
    const profileTab = component.theForm.get('ProfileTab');
    expect(profileTab?.get('startMonth')).toBeTruthy();
    expect(profileTab?.get('endMonth')).toBeTruthy();
    expect(profileTab?.get('trend')).toBeTruthy();
    expect(profileTab?.get('profileType')).toBeTruthy();
    expect(profileTab?.get('profile')).toBeTruthy();
    expect(profileTab?.get('facilities')).toBeTruthy();
    expect(profileTab?.get('provider')).toBeTruthy();
    expect(profileTab?.get('specialty')).toBeTruthy();
    expect(profileTab?.get('services')).toBeTruthy();
    expect(profileTab?.get('providerGroups')).toBeTruthy();
  });

  it('should default GraphTab trend to Monthly', () => {
    expect(component.theForm.get('GraphTab.trend')?.value).toBe('Monthly');
  });

  it('should default ProfileTab profileType to Total', () => {
    expect(component.theForm.get('ProfileTab.profileType')?.value).toBe('Total');
  });

});