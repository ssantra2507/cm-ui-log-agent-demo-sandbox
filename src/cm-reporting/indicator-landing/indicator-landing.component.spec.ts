import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { IndicatorLandingComponent } from './indicator-landing.component';
import { ReactiveFormsModule, FormBuilder, FormArray, FormControl } from '@angular/forms';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { Router, ActivatedRoute } from '@angular/router';

import {
  AuthenticationService,
  PatientService,
  OpenitemsService,
  LockingService,
  AccessLogService,
  DictionaryService,
} from 'src/cm-services/public-api';

import { CoreService, DocumentListService, IndicatorProfileService } from 'projects/cm-midas-api/';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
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
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';

describe('IndicatorLandingComponent', () => {
  let component: IndicatorLandingComponent;
  let fixture: ComponentFixture<IndicatorLandingComponent>;
  let graphSidebarSubject: BehaviorSubject<boolean>;
  let profileSidebarSubject: BehaviorSubject<boolean>;

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/test-url',
    events: of({}),
  };

  const paramMapSubject = new Subject<any>();

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: () => 'TEST',
      },
    },
    paramMap: paramMapSubject.asObservable(),
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    notifyPillEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),

    accessArray: [],

    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => {},
    getItemIndexByProp: () => -1,
    getItemByProp: () => null,
    selectItem: () => {},
    getTraversalIndex: () => 0,
    getItemProp: () => '',
    getPreviousAvailablePill: () => 0,
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(true),
    closeItem: jasmine.createSpy('closeItem'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
  };

  const coreServiceMock = {
    context$: new BehaviorSubject({}),
    moduleContext$: new BehaviorSubject({}),
    userContext$: new BehaviorSubject({}),
    contextChanged$: new BehaviorSubject({}),
    getSiteParameter: () => of({}),
    dictItemGet: () => of([]),
    userHasSecurityForFacility: () => of(true),
  };

  const uiControlCompServiceMock = {
    UIControlValueChanges: new BehaviorSubject(['']),
  };

  const rulesServiceMock = {
    formsaveclickedStatus: new BehaviorSubject(false),
    getInterQualValue: () => of({}),
  };

  beforeEach(() => {
    graphSidebarSubject = new BehaviorSubject<boolean>(false);
    profileSidebarSubject = new BehaviorSubject<boolean>(false);
    routerMock.navigate.calls.reset();
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify({ SessionID: '123' });
      return null;
    });
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        IndicatorLandingComponent, // standalone
        ReactiveFormsModule,
      ],
      providers: [
        FormBuilder,

        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },

        { provide: AuthenticationService, useValue: { getUser: () => ({ OID: 1 }), isUserLoggedIn: () => false } },
        {
          provide: PatientService,
          useValue: { clearPatient: () => {}, getPatient: jasmine.createSpy('getPatient').and.returnValue(null) },
        },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: LockingService, useValue: {} },
        {
          provide: AccessLogService,
          useValue: {
            setAccessLogAction: jasmine.createSpy().and.callFake((_action: unknown, _oid: unknown, log: unknown) => log),
            addAuditLog: jasmine.createSpy().and.returnValue(of(1)),
          },
        },
        {
          provide: CMValidators,
          useValue: {
            monthYearSyntaxValidator: () => () => null,
            // Real duplicate detection so the FormArray duplicate validator behaves like production.
            noDuplicateValidator: (keyValue: string) => (control: any) => {
              const value = control?.value;
              if (!Array.isArray(value)) return null;
              const seen = new Set<unknown>();
              for (const item of value) {
                const oid = item?.[keyValue]?.OID;
                if (oid === undefined || oid === '') continue;
                if (seen.has(oid)) return { duplicates: true };
                seen.add(oid);
              }
              return null;
            },
            monthRangeValidator: () => null,
            maxTwelveMonthRangeWhenComparisonValidator: () => null,
            dictionaryRequiredValidator: () => () => null,
          },
        },

        {
          provide: CoreService,
          useValue: coreServiceMock,
        },

        {
          provide: DictionaryService,
          useValue: {
            getDictionary: () =>
              of({
                Results: {
                  Dict: [],
                },
              }),
          },
        },

        {
          provide: IndicatorProfileService,
          useValue: {
            smartMenuUpdateCount: () => of(0),
            indicatorsMaintainedForSingleFacility: () => of(false),
            smarTrackCompileIndicatorsGet: () => of([]),
            indicatorManualGet: () => of({}),
            indicatorManualSet: () => of({}),
          },
        },

        {
          provide: DashboardService,
          useValue: {
            graphPayload$: {
              next: jasmine.createSpy(),
            },
          },
        },

        {
          provide: ToastNotificationService,
          useValue: {
            genericToast: jasmine.createSpy('genericToast'),
            successToast: jasmine.createSpy('successToast'),
          },
        },
        { provide: ToastrService, useValue: {} },
        {
          provide: FieldRulesService,
          useValue: {
            showRules$: new BehaviorSubject(false),
            setShowRules: jasmine.createSpy('setShowRules'),
          },
        },
        {
          provide: LoaderService,
          useValue: {
            isLoading: new BehaviorSubject(false),
            show: jasmine.createSpy(),
            hide: jasmine.createSpy(),
          },
        },
        {
          provide: RulesService,
          useValue: rulesServiceMock,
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
                MIND: 1,
              },
            }),
          },
        },
        {
          provide: DocumentService,
          useValue: {
            getDocuments: () => of([]),
          },
        },
        {
          provide: DocumentListService,
          useValue: {
            getDocumentList: () => of([]),
          },
        },
        {
          provide: SidebarCommentsService,
          useValue: {
            getCrossTabSidebarStatus: () => of(false),
            setCrossTabSidebarStatus: jasmine.createSpy('setCrossTabSidebarStatus'),
            crossTabDetails: new BehaviorSubject(null),
            setCrossTabDetails: jasmine.createSpy('setCrossTabDetails'),
            getCrossTabDetails: () => of(null),
            crossTabCloseRequest$: new Subject<void>(),
            scheduleCloseRequest$: new Subject<void>(),
            crossTabCheckedCount: signal(0),
            showCrossTabSidebar: new BehaviorSubject(false),
            requestCloseCrossTabSidebar: jasmine.createSpy('requestCloseCrossTabSidebar'),
            getGraphScheduleSidebarStatus: () => graphSidebarSubject.asObservable(),
            getProfileScheduleSidebarStatus: () => profileSidebarSubject.asObservable(),
            setGraphScheduleSidebarStatus: jasmine
              .createSpy('setGraphScheduleSidebarStatus')
              .and.callFake((v: boolean) => graphSidebarSubject.next(v)),
            setProfileScheduleSidebarStatus: jasmine
              .createSpy('setProfileScheduleSidebarStatus')
              .and.callFake((v: boolean) => profileSidebarSubject.next(v)),
            setScheduleSidebarStatus: jasmine.createSpy('setScheduleSidebarStatus'),
          },
        },
        { provide: BsModalService, useValue: {} },
        {
          provide: ScheduleReportingService,
          useValue: {
            serverTimeGet: () => of(null),
            reporTrackReportIsNameUnique: () => of(true),
            userDefnCheckMailID: () => of(true),
            reporTrackReportStart: () => of({}),
          },
        },
        {
          provide: NgxSpinnerService,
          useValue: {
            show: jasmine.createSpy(),
            hide: jasmine.createSpy(),
            getSpinner: jasmine.createSpy().and.returnValue(of({})),
          },
        },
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
      endMonth: '',
    });

    component.onViewGraph();

    expect(graphTab?.invalid).toBeTrue();
  });

  // ---------------------------
  // SELECT ALL TOGGLE
  // ---------------------------

  xit('should disable facility lookup when select all checked', fakeAsync(() => {
    component.onSelectAllToggle({
      checked: true,
      tab: 'GraphTab',
      type: 'facility',
    });

    tick(100);

    expect(component.disableLookupMap.GraphTab.facility).toBeTrue();
  }));

  it('should enable facility lookup when select all unchecked', () => {
    component.onSelectAllToggle({
      checked: false,
      tab: 'GraphTab',
      type: 'facility',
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

  xit('should reset and close schedule sidebar when GraphTab mandatory field changes', fakeAsync(() => {
    // Arrange
    component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
    graphSidebarSubject.next(true);

    // Act: change a mandatory GraphTab field
    component.theForm.get('GraphTab.startMonth')?.setValue('01/2020');
    // debounce in component is 150ms
    tick(200);

    // Assert
    expect(component.graphScheduleReportComponent.resetState).toHaveBeenCalled();
    expect(component.showGraphScheduleSidebar()).toBeFalse();
  }));

  xit('should reset and close schedule sidebar when ProfileTab mandatory field changes', fakeAsync(() => {
    // Arrange
    component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
    profileSidebarSubject.next(true);

    // Act: change a mandatory ProfileTab field
    component.theForm.get('ProfileTab.profile')?.setValue({ OID: 123, Name: 'P' } as any);
    tick(200);

    // Assert
    expect(component.profileScheduleReportComponent.resetState).toHaveBeenCalled();
    expect(component.showProfileScheduleSidebar()).toBeFalse();
  }));

  // ---------------------------
  // setActiveTab BRANCHES
  // ---------------------------

  it('should set activeTab to ManualEntryTab when only manualEntry access', () => {
    component['tabAccess'] = {
      graphs: false,
      profiles: false,
      manualEntry: true,
      reportDataTransfer: false,
      isScheduleButtonHidden: false,
    };
    component.setActiveTab();
    expect(component.activeTab).toBe('ManualEntryTab');
  });

  it('should set activeTab to ProfileTab when only profiles access', () => {
    component['tabAccess'] = {
      graphs: false,
      profiles: true,
      manualEntry: false,
      reportDataTransfer: false,
      isScheduleButtonHidden: false,
    };
    component.setActiveTab();
    expect(component.activeTab).toBe('ProfileTab');
  });

  it('should set activeTab to null when no access', () => {
    component['tabAccess'] = {
      graphs: false,
      profiles: false,
      manualEntry: false,
      reportDataTransfer: false,
      isScheduleButtonHidden: false,
    };
    component.setActiveTab();
    expect(component.activeTab).toBeNull();
  });

  it('should set activeTab to ProfileTab when functionCode is RIND and profiles access exists', () => {
    component['_functionCode'] = 'RIND' as any;
    component['tabAccess'] = { graphs: false, profiles: true, manualEntry: false, reportDataTransfer: false, isScheduleButtonHidden: false };
    component.setActiveTab();
    expect(component.activeTab).toBe('ProfileTab');
  });

  it('should fall through to GraphTab when functionCode is RIND but profiles access is denied', () => {
    component['functionCode'] = 'RIND' as any;
    component['tabAccess'] = { graphs: true, profiles: false, manualEntry: false, reportDataTransfer: false, isScheduleButtonHidden: false };
    component.setActiveTab();
    expect(component.activeTab).toBe('GraphTab');
  });

  it('should switch to GraphTab when functionCode changes to GIND', () => {
    component.activeTab = 'ProfileTab';
    component['_functionCode'] = 'GIND' as any;
    component['tabAccess'] = { graphs: true, profiles: true, manualEntry: false, reportDataTransfer: false, isScheduleButtonHidden: false };

    component.setActiveTab();

    expect(component['_functionCode']).toBe('GIND' as any);
    expect(component.activeTab).toBe('GraphTab');
  });

  it('should switch to ProfileTab when functionCode changes to RIND', () => {
    component.activeTab = 'GraphTab';
    component['_functionCode'] = 'RIND' as any;
    component['tabAccess'] = { graphs: false, profiles: true, manualEntry: false, reportDataTransfer: false, isScheduleButtonHidden: false };

    component.setActiveTab();

    expect(component['_functionCode']).toBe('RIND' as any);
    expect(component.activeTab).toBe('ProfileTab');
  });

  it('should not change activeTab when paramMap emits the same functionCode', () => {
    component.activeTab = 'ProfileTab';
    component['functionCode'] = 'RIND' as any;

    paramMapSubject.next({ get: () => 'RIND' });

    expect(component.activeTab).toBe('ProfileTab');
  });

  it('should update addlParams.FunctionCode when functionCode changes', () => {
    component['_functionCode'] = 'RIND' as any;
    component.addlParams.FunctionCode = 'RIND' as any;

    component['_functionCode'] = 'GIND' as any;
    component.addlParams.FunctionCode = 'GIND' as any;

    expect(component.addlParams.FunctionCode).toBe('GIND' as any);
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

  it('should block onViewGraph when indicators has duplicate error', () => {
    const graphTab = component.theForm.get('GraphTab');
    const indicators = graphTab?.get('indicators');
    indicators?.setErrors({ duplicates: true });

    component.onViewGraph();

    // Should return early without navigating
    expect(component.submittedIGForm).toBeTrue();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('should block onViewGraph when facilities has duplicate error', () => {
    const graphTab = component.theForm.get('GraphTab');
    const facilities = graphTab?.get('facilities');
    facilities?.setErrors({ duplicates: true });

    component.onViewGraph();

    // Should return early without navigating
    expect(component.submittedIGForm).toBeTrue();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('should block onViewGraph even when select all checkbox is checked and duplicates exist', () => {
    const graphTab = component.theForm.get('GraphTab');
    graphTab?.get('selectAllFacilitiesCheckBox')?.setValue(true);
    const facilities = graphTab?.get('facilities');
    facilities?.setErrors({ duplicates: true });

    component.onViewGraph();

    // Should return early due to duplicate error, not navigate
    expect(component.submittedIGForm).toBeTrue();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('should block onViewGraph with required error when select all facilities is checked then unchecked leaving facilities empty', () => {
    const graphTab = component.theForm.get('GraphTab');
    const selectAllCtrl = graphTab?.get('selectAllFacilitiesCheckBox');
    const facilitiesCtrl = graphTab?.get('facilities');

    // Simulate checking "select all" (facilities validation passes while checked)
    selectAllCtrl?.setValue(true);
    facilitiesCtrl?.updateValueAndValidity();
    expect(facilitiesCtrl?.valid).toBeTrue();

    // Simulate unchecking "select all" while facilities array remains empty
    selectAllCtrl?.setValue(false);

    component.onViewGraph();

    // facilitiesCtrl should be revalidated and show required error, blocking navigation
    expect(facilitiesCtrl?.hasError('required')).toBeTrue();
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

  it('should block viewProfile when facilities has duplicate error', () => {
    const profileTab = component.theForm.get('ProfileTab');
    const facilities = profileTab?.get('facilities');
    facilities?.setErrors({ duplicates: true });

    component.viewProfile();

    // Should return early without proceeding
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should block viewProfile when provider has duplicate error', () => {
    const profileTab = component.theForm.get('ProfileTab');
    const provider = profileTab?.get('provider');
    provider?.setErrors({ duplicates: true });

    component.viewProfile();

    // Should return early without proceeding
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should block viewProfile when specialty has duplicate error', () => {
    const profileTab = component.theForm.get('ProfileTab');
    const specialty = profileTab?.get('specialty');
    specialty?.setErrors({ duplicates: true });

    component.viewProfile();

    // Should return early without proceeding
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should block viewProfile when services has duplicate error', () => {
    const profileTab = component.theForm.get('ProfileTab');
    const services = profileTab?.get('services');
    services?.setErrors({ duplicates: true });

    component.viewProfile();

    // Should return early without proceeding
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should block viewProfile when providerGroups has duplicate error', () => {
    const profileTab = component.theForm.get('ProfileTab');
    const providerGroups = profileTab?.get('providerGroups');
    providerGroups?.setErrors({ duplicates: true });

    component.viewProfile();

    // Should return early without proceeding
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should block viewProfile even when select all checkbox is checked and duplicates exist', () => {
    const profileTab = component.theForm.get('ProfileTab');
    profileTab?.get('selectAllFacilitiesCheckBox')?.setValue(true);
    const facilities = profileTab?.get('facilities');
    facilities?.setErrors({ duplicates: true });

    component.viewProfile();

    // Should return early due to duplicate error, not proceed
    expect(component.submittedIPForm).toBeTrue();
  });

  it('should check crosstab validation when sidebar is visible', () => {
    component.showCrossTabSidebar.set(true);
    component.crosstabSidebarComponent = {
      hasValidationErrors: jasmine.createSpy('hasValidationErrors').and.returnValue(true),
      focusOnFirstError: jasmine.createSpy('focusOnFirstError'),
    } as any;

    component.viewProfile();

    expect(component.crosstabSidebarComponent.hasValidationErrors).toHaveBeenCalled();
    expect(component.crosstabSidebarComponent.focusOnFirstError).toHaveBeenCalled();
  });

  it('should proceed when crosstab sidebar has no validation errors', () => {
    component.showCrossTabSidebar.set(true);
    component.crosstabSidebarComponent = {
      hasValidationErrors: jasmine.createSpy('hasValidationErrors').and.returnValue(false),
      focusOnFirstError: jasmine.createSpy('focusOnFirstError'),
    } as any;

    component.viewProfile();

    expect(component.crosstabSidebarComponent.hasValidationErrors).toHaveBeenCalled();
    expect(component.crosstabSidebarComponent.focusOnFirstError).not.toHaveBeenCalled();
  });

  it('should call crosstab validation when sidebar is visible', () => {
    component.showCrossTabSidebar.set(true);
    component.crosstabSidebarComponent = {
      hasValidationErrors: jasmine.createSpy('hasValidationErrors').and.returnValue(false),
      focusOnFirstError: jasmine.createSpy('focusOnFirstError'),
    } as any;

    component.viewProfile();

    expect(component.crosstabSidebarComponent.hasValidationErrors).toHaveBeenCalled();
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
  // conditionalFacilityValidator
  // ---------------------------

  it('should return required error when select all is unchecked and facilities array is empty', () => {
    const graphTab = component.theForm.get('GraphTab');
    graphTab?.get('selectAllFacilitiesCheckBox')?.setValue(false);
    const validator = component.conditionalFacilityValidator('facility');
    const fa = graphTab?.get('facilities') as FormArray;
    const result = validator(fa);
    expect(result).toEqual({ required: true });
  });

  it('should return null when select all is checked even if facilities array is empty', () => {
    const graphTab = component.theForm.get('GraphTab');
    graphTab?.get('selectAllFacilitiesCheckBox')?.setValue(true);
    const validator = component.conditionalFacilityValidator('facility');
    const fa = graphTab?.get('facilities') as FormArray;
    const result = validator(fa);
    expect(result).toBeNull();
  });

  it('should return required error when select all is unchecked again after being checked', () => {
    const graphTab = component.theForm.get('GraphTab');
    const validator = component.conditionalFacilityValidator('facility');
    const fa = graphTab?.get('facilities') as FormArray;

    graphTab?.get('selectAllFacilitiesCheckBox')?.setValue(true);
    expect(validator(fa)).toBeNull();

    graphTab?.get('selectAllFacilitiesCheckBox')?.setValue(false);
    expect(validator(fa)).toEqual({ required: true });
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
      type: 'provider',
    });

    expect(component.disableLookupMap.ProfileTab.provider).toBeTrue();
  });

  it('should enable provider lookup when select all unchecked', () => {
    component.onSelectAllToggle({
      checked: false,
      tab: 'ProfileTab',
      type: 'provider',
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
    expect(component.trendOptions.map((o) => o.key)).toEqual([
      'Monthly',
      'Quarterly',
      'Semiannually',
      'Annually',
      'Period',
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

  // ─── getSiteParameters ────────────────────────────────────────────────────

  describe('getSiteParameters', () => {
    it('should not call apiCoreService when already loaded', () => {
      const getSiteParamSpy = jasmine.createSpy('getSiteParameter').and.returnValue(of(''));
      component['apiCoreService'] = { getSiteParameter: getSiteParamSpy } as any;
      component['siteParametersLoaded'] = true;

      component.getSiteParameters();

      expect(getSiteParamSpy).not.toHaveBeenCalled();
    });

    it('should set spHasValue true when site parameter has a non-empty value', () => {
      component['siteParametersLoaded'] = false;
      component['apiCoreService'] = { getSiteParameter: () => of('January') } as any;

      component.getSiteParameters();

      expect(component.spHasValue).toBeTrue();
    });

    it('should set spHasValue false when site parameter is empty', () => {
      component['siteParametersLoaded'] = false;
      component['apiCoreService'] = { getSiteParameter: () => of('') } as any;

      component.getSiteParameters();

      expect(component.spHasValue).toBeFalse();
    });

    it('should apply fiscal year rule after loading', () => {
      component['siteParametersLoaded'] = false;
      component.spHasValue = false;
      component['apiCoreService'] = { getSiteParameter: () => of('January') } as any;
      component.theForm.get('GraphTab.trend')?.setValue('Quarterly');

      component.getSiteParameters();

      expect(component.theForm.get('GraphTab.referenceByFiscalYear')?.enabled).toBeTrue();
    });
  });

  // ─── closeForm ────────────────────────────────────────────────────────────

  describe('closeForm', () => {
    it('should set pageCleanup and navigate to return route when not dirty', () => {
      spyOn(component as any, 'isManualEntryDirty').and.returnValue(false);
      spyOn(component as any, 'purgeSelf');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/home');
      routerMock.navigate.calls.reset();

      component.closeForm();

      expect(component['pageCleanup']).toBeTrue();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should show the cancel warning and not close when dirty', () => {
      spyOn(component as any, 'isManualEntryDirty').and.returnValue(true);
      const performClose = spyOn(component as any, 'performClose');
      const onHidden = new Subject<void>();
      const showSpy = jasmine.createSpy('show').and.returnValue({ content: { value: undefined }, onHidden } as any);
      component['modalService'] = { show: showSpy } as any;

      component.closeForm();

      expect(showSpy).toHaveBeenCalled();
      expect(performClose).not.toHaveBeenCalled();
    });

    it('should discard changes and close when user selects Discard', () => {
      spyOn(component as any, 'isManualEntryDirty').and.returnValue(true);
      const performClose = spyOn(component as any, 'performClose');
      const clearForm = spyOn(component as any, 'clearManualEntryForm');
      const resetDataEntry = jasmine.createSpy('resetDataEntry');
      component.manualEntryTabComponent = { resetDataEntry } as any;

      const onHidden = new Subject<void>();
      const modalRef = { content: { value: 'Discard' }, onHidden } as any;
      component['modalService'] = { show: jasmine.createSpy('show').and.returnValue(modalRef) } as any;

      component.closeForm();
      onHidden.next();

      expect(resetDataEntry).toHaveBeenCalledWith(true);
      expect(clearForm).toHaveBeenCalled();
      expect(performClose).toHaveBeenCalled();
    });

    it('should save changes and close when user selects Save', () => {
      spyOn(component as any, 'isManualEntryDirty').and.returnValue(true);
      const performClose = spyOn(component as any, 'performClose');
      const onSave = spyOn(component, 'onManualEntrySave');
      spyOn(component as any, 'updateMyFooter');
      component.activeTab = 'GraphTab';

      const onHidden = new Subject<void>();
      const modalRef = { content: { value: 'Save' }, onHidden } as any;
      component['modalService'] = { show: jasmine.createSpy('show').and.returnValue(modalRef) } as any;

      component.closeForm();
      onHidden.next();

      expect(component.activeTab).toBe('ManualEntryTab');
      expect(onSave).toHaveBeenCalledWith(true);
      expect(performClose).not.toHaveBeenCalled();
    });

    it('should switch selection back to Manual Entry tab when user cancels the discard prompt', () => {
      spyOn(component as any, 'isManualEntryDirty').and.returnValue(true);
      const performClose = spyOn(component as any, 'performClose');
      const updateFooter = spyOn(component as any, 'updateMyFooter');
      component.activeTab = 'GraphTab';

      const onHidden = new Subject<void>();
      const modalRef = { content: { value: 'Cancel' }, onHidden } as any;
      component['modalService'] = { show: jasmine.createSpy('show').and.returnValue(modalRef) } as any;

      component.closeForm();
      onHidden.next();

      expect(component.activeTab).toBe('ManualEntryTab');
      expect(updateFooter).toHaveBeenCalledWith({ description: 'Manual Entry' });
      expect(performClose).not.toHaveBeenCalled();
    });
  });

  // ─── isManualEntryDirty ───────────────────────────────────────────────────

  describe('isManualEntryDirty', () => {
    it('should return true when the header form group is dirty', () => {
      component.manualEntryTabComponent = { isDataEntryDirty: () => false } as any;
      component.theForm.get('ManualEntryTab')?.markAsDirty();

      expect(component['isManualEntryDirty']()).toBeTrue();
    });

    it('should delegate to the child grids when the child is instantiated', () => {
      component.theForm.get('ManualEntryTab')?.markAsPristine();
      component.manualEntryTabComponent = { isDataEntryDirty: () => true } as any;

      expect(component['isManualEntryDirty']()).toBeTrue();
    });

    it('should fall back to the pill isDirty flag when the child is not instantiated', () => {
      component.theForm.get('ManualEntryTab')?.markAsPristine();
      component.manualEntryTabComponent = undefined as any;
      component['manualEntrySaved'] = false;
      const openItems = TestBed.inject(OpenitemsService) as any;
      spyOn(openItems, 'getItemProp').and.returnValue(true);

      expect(component['isManualEntryDirty']()).toBeTrue();
    });

    it('should be clean when child absent and pill was already saved', () => {
      component.theForm.get('ManualEntryTab')?.markAsPristine();
      component.manualEntryTabComponent = undefined as any;
      component['manualEntrySaved'] = true;
      const openItems = TestBed.inject(OpenitemsService) as any;
      spyOn(openItems, 'getItemProp').and.returnValue(true);

      expect(component['isManualEntryDirty']()).toBeFalse();
    });
  });

  // ─── ngOnDestroy ──────────────────────────────────────────────────────────

  describe('ngOnDestroy cleanup', () => {
    it('should call sidebarService cleanup when pageCleanup is true', () => {
      const sidebarService = TestBed.inject(SidebarCommentsService) as any;
      component['pageCleanup'] = true;
      (sidebarService.setCrossTabDetails as jasmine.Spy).calls.reset();
      (sidebarService.setCrossTabSidebarStatus as jasmine.Spy).calls.reset();

      fixture.destroy();

      expect(sidebarService.setCrossTabDetails).toHaveBeenCalledWith(null);
      expect(sidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not call sidebarService cleanup when pageCleanup is false', () => {
      const sidebarService = TestBed.inject(SidebarCommentsService) as any;
      component['pageCleanup'] = false;
      (sidebarService.setCrossTabDetails as jasmine.Spy).calls.reset();

      fixture.destroy();

      expect(sidebarService.setCrossTabDetails).not.toHaveBeenCalled();
    });
  });

  // ─── loadHelpDocument ─────────────────────────────────────────────────────

  describe('loadHelpDocument', () => {
    let helpSpy: jasmine.Spy;

    beforeEach(() => {
      helpSpy = jasmine.createSpy('loadHelpDocument');
      component['helpService'] = { loadHelpDocument: helpSpy } as any;
    });

    it('should load Indicators document for GraphTab', () => {
      component.activeTab = 'GraphTab';
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('Indicators');
    });

    it('should load Indicators_Profile document for ProfileTab', () => {
      component.activeTab = 'ProfileTab';
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('Indicators_Profile');
    });

    it('should load empty string for ManualEntryTab', () => {
      component.activeTab = 'ManualEntryTab';
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('Manual_Entry');
    });
  });

  // ─── fetchItemCount ───────────────────────────────────────────────────────

  describe('fetchItemCount', () => {
    it('should resolve with count from dictionary service', async () => {
      component['dictionaryService'] = {
        getDictionary: () => of({ Results: { Dict: [1, 2, 3] } }),
      } as any;

      const count = await component.fetchItemCount('GraphTab', 'facility');
      expect(count).toBe(3);
    });

    it('should return cached count when already counting', async () => {
      component['isCountingMap'].GraphTab.facility = true;
      component.allCountCacheMap.GraphTab.facility = 7;

      const count = await component.fetchItemCount('GraphTab', 'facility');
      expect(count).toBe(7);
    });

    it('should reject on dictionary service error', async () => {
      component['dictionaryService'] = {
        getDictionary: () => throwError(() => new Error('Service error')),
      } as any;
      component['isCountingMap'].GraphTab.facility = false;

      await expectAsync(component.fetchItemCount('GraphTab', 'facility')).toBeRejected();
    });
  });

  // ─── onViewGraph – valid form paths ──────────────────────────────────────

  describe('onViewGraph - valid form paths', () => {
    beforeEach(() => {
      routerMock.navigate.calls.reset();
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.get('startMonth')?.setValue('01/2024');
      graphTab?.get('endMonth')?.setValue('12/2024');
      const indicators = graphTab?.get('indicators') as FormArray;
      indicators.at(0).patchValue({ SmarTrackRules: { OID: 1, Name: 'Ind 1', Code: 'I1' } });
      const facilities = graphTab?.get('facilities') as FormArray;
      facilities.at(0).patchValue({ facility: { OID: 10, Name: 'Fac A', Code: 'FA' } });
    });

    it('should navigate when GraphTab is valid with selected facilities', () => {
      component.onViewGraph();
      expect(routerMock.navigate).toHaveBeenCalled();
    });

    it('should navigate when selectAll is checked and dict returns facilities', () => {
      component.theForm.get('GraphTab')?.get('selectAllFacilitiesCheckBox')?.setValue(true);
      component['dictionaryService'] = {
        getDictionary: () => of({ Results: { Dict: [{ OID: 10, Code: 'FA', Description: 'Fac A' }] } }),
      } as any;

      component.onViewGraph();
      expect(routerMock.navigate).toHaveBeenCalled();
    });

    it('should not navigate when no facilities are selected and select-all is unchecked', () => {
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.get('selectAllFacilitiesCheckBox')?.setValue(false);
      // Clear the facility seeded by beforeEach so the required validator fails.
      const facilities = graphTab?.get('facilities') as FormArray;
      facilities.at(0).patchValue({ facility: { OID: 0, Name: '', Code: '' } });

      component.onViewGraph();

      expect(routerMock.navigate).not.toHaveBeenCalled();
    });
  });

  // ─── onProfileTypeChange – save/restore per type ─────────────────────────

  describe('onProfileTypeChange - save and restore', () => {
    it('should save Service checkbox when leaving Service', () => {
      component.theForm.get('ProfileTab')?.get('selectAllServicesCheckBox')?.setValue(true);
      component.onProfileTypeChange({ previousType: 'Service', newType: 'Specialty' });
      expect(component['profileTypeStorage'].Service.selectAllServicesCheckBox).toBeTrue();
    });

    it('should save Specialty checkbox when leaving Specialty', () => {
      component.theForm.get('ProfileTab')?.get('selectAllSpecialitiesCheckBox')?.setValue(true);
      component.onProfileTypeChange({ previousType: 'Specialty', newType: 'Service' });
      expect(component['profileTypeStorage'].Specialty.selectAllSpecialitiesCheckBox).toBeTrue();
    });

    it('should save Provider checkboxes when leaving Provider', () => {
      component.theForm.get('ProfileTab')?.get('includeAllProvidersCheckBox')?.setValue(true);
      component.onProfileTypeChange({ previousType: 'Provider', newType: 'Total' });
      expect(component['profileTypeStorage'].Provider.includeAllProvidersCheckBox).toBeTrue();
    });

    it('should save Provider Group checkbox when leaving Provider Group', () => {
      component.theForm.get('ProfileTab')?.get('selectAllProviderGroupsCheckBox')?.setValue(true);
      component.onProfileTypeChange({ previousType: 'Provider Group', newType: 'Total' });
      expect(component['profileTypeStorage']['Provider Group'].selectAllProviderGroupsCheckBox).toBeTrue();
    });

    it('should restore Service checkbox when switching to Service', () => {
      component['profileTypeStorage'].Service.selectAllServicesCheckBox = true;
      component.onProfileTypeChange({ previousType: 'Specialty', newType: 'Service' });
      expect(component.theForm.get('ProfileTab')?.get('selectAllServicesCheckBox')?.value).toBeTrue();
    });

    it('should restore Specialty checkbox when switching to Specialty', () => {
      component['profileTypeStorage'].Specialty.selectAllSpecialitiesCheckBox = true;
      component.onProfileTypeChange({ previousType: 'Service', newType: 'Specialty' });
      expect(component.theForm.get('ProfileTab')?.get('selectAllSpecialitiesCheckBox')?.value).toBeTrue();
    });

    it('should restore Provider checkbox when switching to Provider', () => {
      component['profileTypeStorage'].Provider.includeAllProvidersCheckBox = true;
      component['profileTypeStorage'].Provider.selectAllServicesCheckBox = true;
      component.onProfileTypeChange({ previousType: 'Service', newType: 'Provider' });
      expect(component.theForm.get('ProfileTab')?.get('includeAllProvidersCheckBox')?.value).toBeTrue();
    });

    it('should restore Provider Group checkbox when switching to Provider Group', () => {
      component['profileTypeStorage']['Provider Group'].selectAllProviderGroupsCheckBox = true;
      component.onProfileTypeChange({ previousType: 'Service', newType: 'Provider Group' });
      expect(component.theForm.get('ProfileTab')?.get('selectAllProviderGroupsCheckBox')?.value).toBeTrue();
    });

    it('should restore multiSelectData.Services for Service type', () => {
      component['profileTypeStorage'].Service.services = [{ OID: 1 }] as any;
      component.onProfileTypeChange({ previousType: 'Provider', newType: 'Service' });
      expect(component.multiSelectData.Services.length).toBe(1);
    });

    it('should restore multiSelectData.specialties for Specialty type', () => {
      component['profileTypeStorage'].Specialty.specialty = [{ OID: 5 }] as any;
      component.onProfileTypeChange({ previousType: 'Service', newType: 'Specialty' });
      expect(component.multiSelectData.specialties.length).toBe(1);
    });

    it('should restore multiSelectData for Provider type', () => {
      component['profileTypeStorage'].Provider.provider = [{ OID: 3 }] as any;
      component.onProfileTypeChange({ previousType: 'Service', newType: 'Provider' });
      expect(component.multiSelectData.provider.length).toBe(1);
    });
  });

  // ─── assignDataFromStorage ────────────────────────────────────────────────

  describe('assignDataFromStorage', () => {
    it('should return early when theData is null', () => {
      expect(() => component['assignDataFromStorage']({ theData: null } as any)).not.toThrow();
    });

    it('should restore graphData trend and submittedIGForm', () => {
      component['assignDataFromStorage']({
        theData: {
          graphData: {
            startMonth: '01/2024',
            endMonth: '12/2024',
            trend: 'Quarterly',
            numberOfComparisonYears: '',
            indicators: [],
            facilities: [],
            selectAllFacilitiesCheckBox: false,
            submittedIGForm: true,
          },
        },
      } as any);

      expect(component.theForm.get('GraphTab.trend')?.value).toBe('Quarterly');
      expect(component.submittedIGForm).toBeTrue();
    });

    it('should set disableAllFacilityCheck true when mbSingleFacility is true', () => {
      component['assignDataFromStorage']({
        theData: {},
        restrictionData: { mbSingleFacility: true, mbHasSecurityForAllFacilities: false },
      } as any);
      expect(component.disableAllFacilityCheck).toBeTrue();
    });

    it('should set disableAllFacilityCheck true when no security for all facilities', () => {
      component['assignDataFromStorage']({
        theData: {},
        restrictionData: { mbSingleFacility: false, mbHasSecurityForAllFacilities: false },
      } as any);
      expect(component.disableAllFacilityCheck).toBeTrue();
    });

    it('should set disableAllFacilityCheck false when has security', () => {
      component['assignDataFromStorage']({
        theData: {},
        restrictionData: { mbSingleFacility: false, mbHasSecurityForAllFacilities: true },
      } as any);
      expect(component.disableAllFacilityCheck).toBeFalse();
    });

    it('should restore spHasValue and siteParametersLoaded', () => {
      component['assignDataFromStorage']({
        theData: {},
        spHasValue: true,
        siteParametersLoaded: true,
      } as any);
      expect(component.spHasValue).toBeTrue();
      expect(component['siteParametersLoaded']).toBeTrue();
    });

    it('should restore profileData submittedIPForm', () => {
      component['assignDataFromStorage']({
        theData: {
          profileData: {
            startMonth: '',
            endMonth: '',
            trend: 'Monthly',
            numberOfComparisonYears: '',
            referenceByFiscalYear: false,
            profileType: 'Total',
            profile: '',
            includeAllProvidersCheckBox: false,
            selectAllSpecialitiesCheckBox: false,
            selectAllServicesCheckBox: false,
            selectAllProviderGroupsCheckBox: false,
            selectAllFacilitiesCheckBox: false,
            facilities: [],
            provider: [],
            specialty: [],
            services: [],
            providerGroups: [],
            submittedIPForm: true,
          },
        },
      } as any);
      expect(component.submittedIPForm).toBeTrue();
    });

    it('should update footer description for GraphTab activeTab', () => {
      spyOn(component as any, 'updateMyFooter');
      component['assignDataFromStorage']({
        theData: {},
        activeTab: 'GraphTab',
      } as any);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ description: 'Graph' });
    });

    it('should update footer description for ProfileTab activeTab', () => {
      spyOn(component as any, 'updateMyFooter');
      component['assignDataFromStorage']({
        theData: {},
        activeTab: 'ProfileTab',
      } as any);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ description: 'Profile' });
    });
  });

  // ─── checkAllFacilityRestrictions ─────────────────────────────────────────────

  describe('checkAllFacilityRestrictions', () => {
    it('should return early when all restrictions already loaded', () => {
      component['facilityRestrictionsLoaded'] = true;
      component['facilityRestrictionsLoadedManualEntry'] = true;
      const spy = spyOn(component['indicatorService'], 'indicatorsMaintainedForSingleFacility');

      component['checkAllFacilityRestrictions']();

      expect(spy).not.toHaveBeenCalled();
    });

    it('should make ONE API call for single facility and apply to all tabs', () => {
      component['facilityRestrictionsLoaded'] = false;
      component['facilityRestrictionsLoadedManualEntry'] = false;
      component['tabAccess'] = { manualEntry: true } as any;

      let apiCallCount = 0;
      component['indicatorService'] = {
        indicatorsMaintainedForSingleFacility: () => {
          apiCallCount++;
          return of(true); // Single facility site
        },
      } as any;

      component['checkAllFacilityRestrictions']();

      // ONE API call should set restrictions for BOTH Graph/Profile AND Manual Entry
      expect(apiCallCount).toBe(1);
      expect(component.restrictionData.mbSingleFacility).toBeTrue();
      expect(component.restrictionDataManualEntry.mbSingleFacility).toBeTrue();
      expect(component['facilityRestrictionsLoaded']).toBeTrue();
      expect(component['facilityRestrictionsLoadedManualEntry']).toBeTrue();
    });

    it('should check Reporting security for Graph/Profile and Entry security for Manual Entry in parallel', () => {
      component['facilityRestrictionsLoaded'] = false;
      component['facilityRestrictionsLoadedManualEntry'] = false;
      component['tabAccess'] = { manualEntry: true } as any;

      const securityChecks: string[] = [];
      component['indicatorService'] = {
        indicatorsMaintainedForSingleFacility: () => of(false), // Multi-facility site
      } as any;
      component['coreService'] = {
        userHasSecurityForFacility: (type: string) => {
          securityChecks.push(type);
          return of(true);
        },
      } as any;

      component['checkAllFacilityRestrictions']();

      // Both security types should be checked in parallel
      expect(securityChecks).toContain('Reporting');
      expect(securityChecks).toContain('Entry');
      expect(component.restrictionData.mbHasSecurityForAllFacilities).toBeTrue();
      expect(component.restrictionDataManualEntry.mbHasSecurityForAllFacilities).toBeTrue();
    });

    it('should only check Graph/Profile when Manual Entry tab not accessible', () => {
      component['facilityRestrictionsLoaded'] = false;
      component['facilityRestrictionsLoadedManualEntry'] = false;
      component['tabAccess'] = { manualEntry: false } as any;

      const securityChecks: string[] = [];
      component['indicatorService'] = {
        indicatorsMaintainedForSingleFacility: () => of(false),
      } as any;
      component['coreService'] = {
        userHasSecurityForFacility: (type: string) => {
          securityChecks.push(type);
          return of(true);
        },
      } as any;

      component['checkAllFacilityRestrictions']();

      // Only Reporting security checked, not Entry
      expect(securityChecks).toContain('Reporting');
      expect(securityChecks).not.toContain('Entry');
      expect(component['facilityRestrictionsLoaded']).toBeTrue();
      expect(component['facilityRestrictionsLoadedManualEntry']).toBeFalse();
    });

    it('should only check Manual Entry when Graph/Profile already loaded', () => {
      component['facilityRestrictionsLoaded'] = true; // Already loaded
      component['facilityRestrictionsLoadedManualEntry'] = false;
      component['tabAccess'] = { manualEntry: true } as any;

      const securityChecks: string[] = [];
      component['indicatorService'] = {
        indicatorsMaintainedForSingleFacility: () => of(false),
      } as any;
      component['coreService'] = {
        userHasSecurityForFacility: (type: string) => {
          securityChecks.push(type);
          return of(true);
        },
      } as any;

      component['checkAllFacilityRestrictions']();

      // Only Entry security checked, not Reporting
      expect(securityChecks).not.toContain('Reporting');
      expect(securityChecks).toContain('Entry');
      expect(component['facilityRestrictionsLoadedManualEntry']).toBeTrue();
    });
  });

  // ─── setAndDisableSelectAllFacilitiesGraphProfile ─────────────────────────────────────

  describe('setAndDisableSelectAllFacilitiesGraphProfile', () => {
    it('should set and disable ProfileTab facility checkbox', () => {
      component.setAndDisableSelectAllFacilitiesGraphProfile();

      const profileCheckbox = component.theForm.get('ProfileTab.selectAllFacilitiesCheckBox');

      expect(profileCheckbox?.value).toBeTrue();
      expect(profileCheckbox?.disabled).toBeTrue();
    });
  });

  // ─── setAndDisableSelectAllFacilitiesManualEntry ─────────────────────────────────────

  describe('setAndDisableSelectAllFacilitiesManualEntry', () => {
    it('should set and disable ManualEntryTab facility checkbox', () => {
      component.setAndDisableSelectAllFacilitiesManualEntry();

      const meCheckbox = component.theForm.get('ManualEntryTab.selectAllFacilitiesCheckBox');

      expect(meCheckbox?.value).toBeTrue();
      expect(meCheckbox?.disabled).toBeTrue();
    });
  });

  // ─── dictionaryRequiredValidator – ProfileTab bypass ─────────────────────

  describe('dictionaryRequiredValidator - ProfileTab bypass', () => {
    it('should return null when selectAllFacilitiesCheckBox is checked', () => {
      component.theForm.get('ProfileTab')?.get('selectAllFacilitiesCheckBox')?.setValue(true);
      const validator = component.dictionaryRequiredValidator('facility');
      const result = validator(component.theForm.get('ProfileTab')?.get('facilities') as any);
      expect(result).toBeNull();
    });

    it('should return null for specialty when profileType is Provider', () => {
      component.theForm.get('ProfileTab')?.get('profileType')?.setValue('Provider');
      const validator = component.dictionaryRequiredValidator('specialty');
      const result = validator(component.theForm.get('ProfileTab')?.get('specialty') as any);
      expect(result).toBeNull();
    });

    it('should return null for service when profileType is Provider', () => {
      component.theForm.get('ProfileTab')?.get('profileType')?.setValue('Provider');
      const validator = component.dictionaryRequiredValidator('service');
      const result = validator(component.theForm.get('ProfileTab')?.get('services') as any);
      expect(result).toBeNull();
    });

    it('should return null when includeAllProvidersCheckBox is checked', () => {
      component.theForm.get('ProfileTab')?.get('includeAllProvidersCheckBox')?.setValue(true);
      const validator = component.dictionaryRequiredValidator('provider');
      const result = validator(component.theForm.get('ProfileTab')?.get('provider') as any);
      expect(result).toBeNull();
    });
  });

  // ─── selectedTabWithInfo – SmartMenu ─────────────────────────────────────

  describe('selectedTabWithInfo - SmartMenu integration', () => {
    it('should call SmartMenuUpdateCount when switching to Profile and not yet updated', () => {
      const smartMenuSpy = jasmine.createSpy('smartMenuUpdateCount').and.returnValue(of(5));
      component['indicatorService'] = { smartMenuUpdateCount: smartMenuSpy } as any;
      component.isSmartMenuCountUpdatedRIND = false;

      component.selectedTabWithInfo({ detail: { name: 'Profile' } });

      expect(smartMenuSpy).toHaveBeenCalledWith('RIND');
      expect(component.isSmartMenuCountUpdatedRIND).toBeTrue();
      expect(component.iSmartBtnCount).toBe(5);
    });

    it('should not call SmartMenuUpdateCount when already updated', () => {
      const smartMenuSpy = jasmine.createSpy('smartMenuUpdateCount');
      component['indicatorService'] = { smartMenuUpdateCount: smartMenuSpy } as any;
      component.isSmartMenuCountUpdatedRIND = true;

      component.selectedTabWithInfo({ detail: { name: 'Profile' } });

      expect(smartMenuSpy).not.toHaveBeenCalled();
    });
  });

  // ─── onSelectAllToggle – cached count ────────────────────────────────────

  describe('onSelectAllToggle - cached count path', () => {
    xit('should use cached count without fetching from service', () => {
      component.allCountCacheMap.GraphTab.facility = 25;

      component.onSelectAllToggle({ checked: true, tab: 'GraphTab', type: 'facility' });

      const placeholder = component.placeholderSubjectMap.GraphTab.facility?.getValue();
      expect(placeholder).toContain('25');
    });

    it('should clear placeholder when unchecked', () => {
      component.placeholderSubjectMap.GraphTab.facility?.next('All facilities selected (10)');

      component.onSelectAllToggle({ checked: false, tab: 'GraphTab', type: 'facility' });

      expect(component.placeholderSubjectMap.GraphTab.facility?.getValue()).toBe('');
    });
  });

  // ─── saveForm (no-op) ─────────────────────────────────────────────────────

  describe('saveForm', () => {
    it('should execute without throwing', () => {
      expect(() => component.saveForm()).not.toThrow();
    });
  });

  // ─── getIndicatorTabAccess ────────────────────────────────────────────────

  describe('getIndicatorTabAccess', () => {
    it('should return true when auth value is >= 0', () => {
      expect(component['getIndicatorTabAccess']('GIND')).toBeTrue();
    });

    it('should return false when auth value is negative', () => {
      component['commonPropertiesService'] = {
        getMidasUser: () => ({ AuthFunctionsObj: { GIND: -1 } }),
        getModuleCPTCopyrightNotice: () => of(''),
      } as any;
      expect(component['getIndicatorTabAccess']('GIND')).toBeFalse();
    });
  });

  // ─── getDataToStore / buildDataForStore ───────────────────────────────────

  describe('getDataToStore', () => {
    it('should return storage entity with expected shape', () => {
      const stored = component['getDataToStore']();
      expect(stored.activeTab).toBeDefined();
      expect(stored.theData).toBeDefined();
      expect(stored.restrictionData).toBeDefined();
    });

    it('should include spHasValue in stored data', () => {
      component.spHasValue = true;
      const stored = component['getDataToStore']();
      expect(stored.spHasValue).toBeTrue();
    });
  });

  // ─── getTabReferences ─────────────────────────────────────────────────────

  describe('getTabReferences', () => {
    it('should return ByField and ByTab maps', () => {
      const refs = component['getTabReferences']();
      expect(refs.ByField).toBeDefined();
      expect(refs.ByTab).toBeDefined();
      expect(refs.ByField['GraphTab.startMonth']).toBe('graph');
    });
  });

  // ─── onSelectAllToggle – all DictItemTypes ────────────────────────────────

  describe('onSelectAllToggle - all types', () => {
    const types: Array<'provider' | 'specialty' | 'service' | 'providerGroup'> = [
      'provider',
      'specialty',
      'service',
      'providerGroup',
    ];

    types.forEach((type) => {
      it(`should disable ProfileTab.${type} lookup when checked`, () => {
        component.onSelectAllToggle({ checked: true, tab: 'ProfileTab', type });
        expect(component.disableLookupMap.ProfileTab[type]).toBeTrue();
      });

      it(`should enable ProfileTab.${type} lookup when unchecked`, () => {
        component.disableLookupMap.ProfileTab[type] = true;
        component.onSelectAllToggle({ checked: false, tab: 'ProfileTab', type });
        expect(component.disableLookupMap.ProfileTab[type]).toBeFalse();
      });
    });
  });

  // ─── applyFiscalYearRule via onTrendChange ────────────────────────────────

  describe('applyFiscalYearRule - ProfileTab', () => {
    it('should disable referenceByFiscalYear on ProfileTab for Period trend', () => {
      component.onTrendChange({ tab: 'ProfileTab', value: 'Period' });
      expect(component.theForm.get('ProfileTab.referenceByFiscalYear')?.disabled).toBeTrue();
    });

    it('should disable referenceByFiscalYear on ProfileTab for Monthly trend', () => {
      component.onTrendChange({ tab: 'ProfileTab', value: 'Monthly' });
      expect(component.theForm.get('ProfileTab.referenceByFiscalYear')?.disabled).toBeTrue();
    });

    it('should enable referenceByFiscalYear on ProfileTab when spHasValue and Quarterly', () => {
      component.spHasValue = true;
      component.onTrendChange({ tab: 'ProfileTab', value: 'Quarterly' });
      expect(component.theForm.get('ProfileTab.referenceByFiscalYear')?.enabled).toBeTrue();
    });
  });

  // ─── Schedule sidebar auto-close on form invalidation ──────────────────────

  describe('schedule sidebar auto-close', () => {
    it('should close ProfileTab schedule sidebar when a schedule-relevant field changes', fakeAsync(() => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(true);
      // Baseline captured before the edit so the post-change snapshot differs.
      component['profileScheduleBaseline'] = component['snapshotScheduleRelevant']('ProfileTab');
      const closeSpy = spyOn(component, 'closeProfileScheduleSidebar').and.callThrough();

      component.theForm.get('ProfileTab.startMonth')?.setValue('05/2024');
      tick(150); // debounce in component is 150ms

      expect(closeSpy).toHaveBeenCalled();
    }));

    it('should close GraphTab schedule sidebar when a schedule-relevant field changes', fakeAsync(() => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(true);
      component['graphScheduleBaseline'] = component['snapshotScheduleRelevant']('GraphTab');
      const closeSpy = spyOn(component, 'closeGraphScheduleSidebar').and.callThrough();

      component.theForm.get('GraphTab.startMonth')?.setValue('05/2024');
      tick(150); // debounce in component is 150ms

      expect(closeSpy).toHaveBeenCalled();
    }));

    it('should not close the profile sidebar when it is already closed', () => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(false);
      spyOn(component, 'isProfileFormValid').and.returnValue(false);
      const closeSpy = spyOn(component, 'closeProfileScheduleSidebar').and.callThrough();

      component.theForm.get('ProfileTab.startMonth')?.setValue('');

      expect(closeSpy).not.toHaveBeenCalled();
    });

    it('should not close the sidebar when active tab form is still valid', () => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(true);
      spyOn(component, 'isProfileFormValid').and.returnValue(true);
      const closeSpy = spyOn(component, 'closeProfileScheduleSidebar').and.callThrough();

      component.theForm.get('ProfileTab.startMonth')?.setValue('01/2026');

      expect(closeSpy).not.toHaveBeenCalled();
    });

    it('should not close profile sidebar when active tab is ManualEntry', () => {
      component.activeTab = 'ManualEntryTab';
      profileSidebarSubject.next(false);
      graphSidebarSubject.next(false);
      const profileCloseSpy = spyOn(component, 'closeProfileScheduleSidebar').and.callThrough();
      const graphCloseSpy = spyOn(component, 'closeGraphScheduleSidebar').and.callThrough();

      component.theForm.get('GraphTab.startMonth')?.setValue('01/2026');

      expect(profileCloseSpy).not.toHaveBeenCalled();
      expect(graphCloseSpy).not.toHaveBeenCalled();
    });

    it('should close graph sidebar when numberOfComparisonYears changes to an invalid value', fakeAsync(() => {
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      graphSidebarSubject.next(true);

      component.theForm.get('GraphTab.numberOfComparisonYears')?.setValue('0');
      tick(200);

      expect(component.graphScheduleReportComponent.resetState).toHaveBeenCalled();
      expect(component.showGraphScheduleSidebar()).toBeFalse();
    }));

    it('should close profile sidebar when numberOfComparisonYears changes to an invalid value', fakeAsync(() => {
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      profileSidebarSubject.next(true);

      component.theForm.get('ProfileTab.numberOfComparisonYears')?.setValue('0');
      tick(200);

      expect(component.profileScheduleReportComponent.resetState).toHaveBeenCalled();
      expect(component.showProfileScheduleSidebar()).toBeFalse();
    }));

    it('should close graph sidebar when a facility FormArray value changes', fakeAsync(() => {
      // Verifies the tab-group watcher catches FormArray changes that the old per-control
      // watcher missed because dictionarymultr replaces the array instance on rebuild.
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      graphSidebarSubject.next(true);

      const facilities = component.theForm.get('GraphTab.facilities') as FormArray;
      facilities.at(0).patchValue({ facility: { OID: 5, Name: 'Changed Fac', Code: 'CF' } });
      tick(200);

      expect(component.graphScheduleReportComponent.resetState).toHaveBeenCalled();
      expect(component.showGraphScheduleSidebar()).toBeFalse();
    }));

    it('should close profile sidebar when a facility FormArray value changes', fakeAsync(() => {
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      profileSidebarSubject.next(true);

      const facilities = component.theForm.get('ProfileTab.facilities') as FormArray;
      facilities.at(0).patchValue({ facility: { OID: 5, Name: 'Changed Fac', Code: 'CF' } });
      tick(200);

      expect(component.profileScheduleReportComponent.resetState).toHaveBeenCalled();
      expect(component.showProfileScheduleSidebar()).toBeFalse();
    }));
  });

  // ─── Schedule sidebar – no spurious close on multiselect lookup interaction ─

  describe('schedule sidebar spurious-close prevention', () => {
    const fillGraphValid = () => {
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.patchValue({ startMonth: '01/2024', endMonth: '12/2024' });
      (graphTab?.get('indicators') as FormArray).at(0).patchValue({ SmarTrackRules: { OID: 1, Name: 'I', Code: 'I' } });
      (graphTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });
    };

    it('snapshotScheduleRelevant should drop empty dictionary rows so a new empty row is not a change', () => {
      fillGraphValid();
      const before = component['snapshotScheduleRelevant']('GraphTab');
      (component.theForm.get('GraphTab.facilities') as FormArray).push(new FormControl({ OID: 0, Code: '', Name: '' }));
      const after = component['snapshotScheduleRelevant']('GraphTab');
      expect(after).toEqual(before);
    });

    it('snapshotScheduleRelevant should reflect a real selection change', () => {
      fillGraphValid();
      const before = component['snapshotScheduleRelevant']('GraphTab');
      (component.theForm.get('GraphTab.facilities') as FormArray)
        .at(0)
        .patchValue({ facility: { OID: 99, Name: 'X', Code: 'X' } });
      const after = component['snapshotScheduleRelevant']('GraphTab');
      expect(after).not.toEqual(before);
    });

    it('should NOT close the graph sidebar when an empty multiselect row is added (focusing a new row)', fakeAsync(() => {
      fillGraphValid();
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      graphSidebarSubject.next(true);
      component['graphScheduleBaseline'] = component['snapshotScheduleRelevant']('GraphTab');

      (component.theForm.get('GraphTab.facilities') as FormArray).push(new FormControl({ OID: 0, Code: '', Name: '' }));
      tick(200);

      expect(component.showGraphScheduleSidebar()).toBeTrue();
    }));

    it('should close the graph sidebar when a real selection differs from the captured baseline', fakeAsync(() => {
      fillGraphValid();
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      graphSidebarSubject.next(true);
      component['graphScheduleBaseline'] = component['snapshotScheduleRelevant']('GraphTab');

      (component.theForm.get('GraphTab.facilities') as FormArray)
        .at(0)
        .patchValue({ facility: { OID: 99, Name: 'X', Code: 'X' } });
      tick(200);

      expect(component.showGraphScheduleSidebar()).toBeFalse();
    }));

    xit('should NOT close the profile sidebar when an empty multiselect row is added', fakeAsync(() => {
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({ startMonth: '01/2024', endMonth: '12/2024', profile: { OID: 5, Name: 'P', Code: 'P' } });
      (profileTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      profileSidebarSubject.next(true);
      component['profileScheduleBaseline'] = component['snapshotScheduleRelevant']('ProfileTab');

      (profileTab?.get('provider') as FormArray).push(new FormControl({ OID: 0, Code: '', Name: '' }));
      tick(200);

      expect(component.showProfileScheduleSidebar()).toBeTrue();
    }));

    it('should capture the graph baseline when opening the sidebar', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(false);
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      fillGraphValid();

      component.openScheduleSidebar();

      expect(component['graphScheduleBaseline']).toBe(component['snapshotScheduleRelevant']('GraphTab'));
    });
  });

  // ─── showWithSidebar ──────────────────────────────────────────────────────

  describe('showWithSidebar', () => {
    it('should return true when graph sidebar open and on GraphTab', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(true);
      expect(component.showWithSidebar()).toBeTrue();
    });

    it('should return true when profile sidebar open and on ProfileTab', () => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(true);
      expect(component.showWithSidebar()).toBeTrue();
    });

    it('should return true when cross-tab sidebar open and on ProfileTab', () => {
      component.activeTab = 'ProfileTab';
      component.showCrossTabSidebar.set(true);
      expect(component.showWithSidebar()).toBeTrue();
    });

    it('should return false when graph sidebar open but on ProfileTab', () => {
      component.activeTab = 'ProfileTab';
      graphSidebarSubject.next(true);
      profileSidebarSubject.next(false);
      component.showCrossTabSidebar.set(false);
      expect(component.showWithSidebar()).toBeFalse();
    });

    it('should return false when profile sidebar open but on GraphTab', () => {
      component.activeTab = 'GraphTab';
      profileSidebarSubject.next(true);
      graphSidebarSubject.next(false);
      component.showCrossTabSidebar.set(false);
      expect(component.showWithSidebar()).toBeFalse();
    });

    it('should return false when all sidebars closed', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(false);
      profileSidebarSubject.next(false);
      component.showCrossTabSidebar.set(false);
      expect(component.showWithSidebar()).toBeFalse();
    });
  });

  // ─── closeGraphScheduleSidebar ────────────────────────────────────────────

  describe('closeGraphScheduleSidebar', () => {
    let sidebarService: any;

    beforeEach(() => {
      sidebarService = TestBed.inject(SidebarCommentsService) as any;
      (sidebarService.setGraphScheduleSidebarStatus as jasmine.Spy).calls.reset();
      (sidebarService.setScheduleSidebarStatus as jasmine.Spy).calls.reset();
    });

    it('should call resetState on the graph schedule component', () => {
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      component.closeGraphScheduleSidebar();
      expect(component.graphScheduleReportComponent.resetState).toHaveBeenCalled();
    });

    it('should call setGraphScheduleSidebarStatus(false)', () => {
      component.closeGraphScheduleSidebar();
      expect(sidebarService.setGraphScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should set combined status to the current profile sidebar status', () => {
      profileSidebarSubject.next(true);
      component.closeGraphScheduleSidebar();
      expect(sidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should set combined status false when profile sidebar is also closed', () => {
      profileSidebarSubject.next(false);
      component.closeGraphScheduleSidebar();
      expect(sidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not throw when graphScheduleReportComponent is undefined', () => {
      component.graphScheduleReportComponent = undefined as any;
      expect(() => component.closeGraphScheduleSidebar()).not.toThrow();
    });
  });

  // ─── closeProfileScheduleSidebar ──────────────────────────────────────────

  describe('closeProfileScheduleSidebar', () => {
    let sidebarService: any;

    beforeEach(() => {
      sidebarService = TestBed.inject(SidebarCommentsService) as any;
      (sidebarService.setProfileScheduleSidebarStatus as jasmine.Spy).calls.reset();
      (sidebarService.setScheduleSidebarStatus as jasmine.Spy).calls.reset();
    });

    it('should call resetState on the profile schedule component', () => {
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      component.closeProfileScheduleSidebar();
      expect(component.profileScheduleReportComponent.resetState).toHaveBeenCalled();
    });

    it('should call setProfileScheduleSidebarStatus(false)', () => {
      component.closeProfileScheduleSidebar();
      expect(sidebarService.setProfileScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should set combined status to the current graph sidebar status', () => {
      graphSidebarSubject.next(true);
      component.closeProfileScheduleSidebar();
      expect(sidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should set combined status false when graph sidebar is also closed', () => {
      graphSidebarSubject.next(false);
      component.closeProfileScheduleSidebar();
      expect(sidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ─── closeScheduleSidebar (combined) ─────────────────────────────────────

  describe('closeScheduleSidebar', () => {
    let sidebarService: any;

    beforeEach(() => {
      sidebarService = TestBed.inject(SidebarCommentsService) as any;
      (sidebarService.setGraphScheduleSidebarStatus as jasmine.Spy).calls.reset();
      (sidebarService.setProfileScheduleSidebarStatus as jasmine.Spy).calls.reset();
      (sidebarService.setScheduleSidebarStatus as jasmine.Spy).calls.reset();
    });

    it('should reset both schedule components', () => {
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      component.closeScheduleSidebar();
      expect(component.graphScheduleReportComponent.resetState).toHaveBeenCalled();
      expect(component.profileScheduleReportComponent.resetState).toHaveBeenCalled();
    });

    it('should close both graph and profile sidebars', () => {
      component.closeScheduleSidebar();
      expect(sidebarService.setGraphScheduleSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarService.setProfileScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should set combined schedule status to false', () => {
      component.closeScheduleSidebar();
      expect(sidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ─── openScheduleSidebar ─────────────────────────────────────────────────

  describe('openScheduleSidebar', () => {
    let sidebarService: any;

    beforeEach(() => {
      sidebarService = TestBed.inject(SidebarCommentsService) as any;
      (sidebarService.setGraphScheduleSidebarStatus as jasmine.Spy).calls.reset();
      (sidebarService.setProfileScheduleSidebarStatus as jasmine.Spy).calls.reset();
      (sidebarService.setScheduleSidebarStatus as jasmine.Spy).calls.reset();
    });

    it('should open the graph sidebar when on GraphTab and it is currently closed', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(false);
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.patchValue({ startMonth: '01/2024', endMonth: '12/2024' });
      (graphTab?.get('indicators') as FormArray).at(0).patchValue({ SmarTrackRules: { OID: 1, Name: 'I', Code: 'I' } });
      (graphTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });

      component.openScheduleSidebar();

      expect(sidebarService.setGraphScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should close the graph sidebar when on GraphTab and it is currently open (toggle)', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(true);
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;

      component.openScheduleSidebar();

      expect(sidebarService.setGraphScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should open the profile sidebar when on ProfileTab and it is currently closed', () => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(false);
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({
        startMonth: '01/2024',
        endMonth: '12/2024',
        profile: { OID: 5, Name: 'Test Profile', Code: 'TP' },
      });
      (profileTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });

      component.openScheduleSidebar();

      expect(sidebarService.setProfileScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should close the profile sidebar when on ProfileTab and it is currently open (toggle)', () => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(true);
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;

      component.openScheduleSidebar();

      expect(sidebarService.setProfileScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should reset graph component state when opening from closed state on GraphTab', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(false);
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.patchValue({ startMonth: '01/2024', endMonth: '12/2024' });
      (graphTab?.get('indicators') as FormArray).at(0).patchValue({ SmarTrackRules: { OID: 1, Name: 'I', Code: 'I' } });
      (graphTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });

      component.openScheduleSidebar();

      expect(component.graphScheduleReportComponent.resetState).toHaveBeenCalled();
    });

    it('should close cross-tab sidebar before opening schedule sidebar', () => {
      component.activeTab = 'GraphTab';
      component.showCrossTabSidebar.set(true);
      graphSidebarSubject.next(false);

      component.openScheduleSidebar();

      expect(sidebarService.setCrossTabSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not open graph sidebar when numberOfComparisonYears is invalid (value 0)', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(false);
      component.graphScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.patchValue({ startMonth: '01/2024', endMonth: '12/2024', numberOfComparisonYears: '0' });
      (graphTab?.get('indicators') as FormArray).at(0).patchValue({ SmarTrackRules: { OID: 1, Name: 'I', Code: 'I' } });
      (graphTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });

      component.openScheduleSidebar();

      expect(sidebarService.setGraphScheduleSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('should not open profile sidebar when numberOfComparisonYears is invalid (value 0)', () => {
      component.activeTab = 'ProfileTab';
      profileSidebarSubject.next(false);
      component.profileScheduleReportComponent = { resetState: jasmine.createSpy('resetState') } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({
        startMonth: '01/2024',
        endMonth: '12/2024',
        profile: { OID: 5, Name: 'Test', Code: 'T' },
        numberOfComparisonYears: '0',
      });
      (profileTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });

      component.openScheduleSidebar();

      expect(sidebarService.setProfileScheduleSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('should set submittedIGForm true even when blocked by invalid numberOfComparisonYears', () => {
      component.activeTab = 'GraphTab';
      graphSidebarSubject.next(false);
      component.submittedIGForm = false;
      component.theForm.get('GraphTab')?.patchValue({ numberOfComparisonYears: '0' });

      component.openScheduleSidebar();

      expect(component.submittedIGForm).toBeTrue();
    });
  });

  // ─── isGraphFormValid / isProfileFormValid ────────────────────────────────

  describe('isGraphFormValid', () => {
    beforeEach(() => {
      const graphTab = component.theForm.get('GraphTab');
      graphTab?.patchValue({ startMonth: '01/2024', endMonth: '12/2024' });
      (graphTab?.get('indicators') as FormArray).at(0).patchValue({ SmarTrackRules: { OID: 1, Name: 'I', Code: 'I' } });
      (graphTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });
    });

    it('should return true when numberOfComparisonYears is empty (field is optional)', () => {
      component.theForm.get('GraphTab')?.patchValue({ numberOfComparisonYears: '' });
      expect(component.isGraphFormValid()).toBeTrue();
    });

    it('should return true when numberOfComparisonYears is a valid value (e.g. 5)', () => {
      component.theForm.get('GraphTab')?.patchValue({ numberOfComparisonYears: '5' });
      expect(component.isGraphFormValid()).toBeTrue();
    });

    it('should return false when numberOfComparisonYears is 0 (fails pattern validator)', () => {
      component.theForm.get('GraphTab')?.patchValue({ numberOfComparisonYears: '0' });
      expect(component.isGraphFormValid()).toBeFalse();
    });

    it('should return false when indicators has a duplicate error', () => {
      component.theForm.get('GraphTab.indicators')?.setErrors({ duplicates: true });
      expect(component.isGraphFormValid()).toBeFalse();
    });

    it('should return false when facilities has a duplicate error', () => {
      component.theForm.get('GraphTab.facilities')?.setErrors({ duplicates: true });
      expect(component.isGraphFormValid()).toBeFalse();
    });

    it('should return false when startMonth is invalid (non-empty but bad syntax)', () => {
      component.theForm.get('GraphTab.startMonth')?.setErrors({ invalidDate: true });
      expect(component.isGraphFormValid()).toBeFalse();
    });

    it('should return false when endMonth is invalid (non-empty but bad syntax)', () => {
      component.theForm.get('GraphTab.endMonth')?.setErrors({ invalidDate: true });
      expect(component.isGraphFormValid()).toBeFalse();
    });
  });

  describe('isProfileFormValid', () => {
    beforeEach(() => {
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({
        startMonth: '01/2024',
        endMonth: '12/2024',
        profile: { OID: 5, Name: 'Test Profile', Code: 'TP' },
      });
      (profileTab?.get('facilities') as FormArray).at(0).patchValue({ facility: { OID: 10, Name: 'F', Code: 'F' } });
    });

    it('should return false when Profile is cleared to an empty DictItem (OID 0)', () => {
      component.theForm.get('ProfileTab')?.patchValue({ profile: { OID: 0, Name: '', Code: '' } });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should return true when numberOfComparisonYears is empty (field is optional)', () => {
      component.theForm.get('ProfileTab')?.patchValue({ numberOfComparisonYears: '' });
      expect(component.isProfileFormValid()).toBeTrue();
    });

    it('should return true when numberOfComparisonYears is a valid value (e.g. 3)', () => {
      component.theForm.get('ProfileTab')?.patchValue({ numberOfComparisonYears: '3' });
      expect(component.isProfileFormValid()).toBeTrue();
    });

    it('should return false when numberOfComparisonYears is 0 (fails pattern validator)', () => {
      component.theForm.get('ProfileTab')?.patchValue({ numberOfComparisonYears: '0' });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should return false when facilities has a duplicate error (facilities always visible)', () => {
      component.theForm.get('ProfileTab.facilities')?.setErrors({ duplicates: true });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should return false when the array for the current profile type has a duplicate error', () => {
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Service' });
      component.theForm.get('ProfileTab.services')?.setErrors({ duplicates: true });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should NOT be blocked by a stale duplicate on a hidden array after switching to Total', () => {
      // Duplicate happened under the Service profile type; user then switched to Total, which
      // only shows facilities — the leftover services error must not block the schedule sidebar.
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Service' });
      component.theForm.get('ProfileTab.services')?.setErrors({ duplicates: true });
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Total' });
      expect(component.isProfileFormValid()).toBeTrue();
    });

    it('should return false for Provider type when the specialty array has a duplicate error', () => {
      // Provider also shows the default specialty/services selectors, so their duplicates must block.
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Provider' });
      component.theForm.get('ProfileTab.specialty')?.setErrors({ duplicates: true });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should return false for Provider type when the services array has a duplicate error', () => {
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Provider' });
      component.theForm.get('ProfileTab.services')?.setErrors({ duplicates: true });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should return false when startMonth is invalid (non-empty but bad syntax)', () => {
      component.theForm.get('ProfileTab.startMonth')?.setErrors({ invalidDate: true });
      expect(component.isProfileFormValid()).toBeFalse();
    });

    it('should return false when endMonth is invalid (non-empty but bad syntax)', () => {
      component.theForm.get('ProfileTab.endMonth')?.setErrors({ invalidDate: true });
      expect(component.isProfileFormValid()).toBeFalse();
    });
  });

  // ─── getDataToStore – schedule fields ────────────────────────────────────

  describe('getDataToStore – schedule sidebar state', () => {
    it('should store graphScheduleSidebarOpen as false by default', () => {
      const stored = component['getDataToStore']();
      expect(stored.graphScheduleSidebarOpen).toBeFalse();
    });

    it('should store profileScheduleSidebarOpen as false by default', () => {
      const stored = component['getDataToStore']();
      expect(stored.profileScheduleSidebarOpen).toBeFalse();
    });

    it('should store graphScheduleSidebarOpen as true when intended open', () => {
      component['graphScheduleIntendedOpen'].set(true);
      const stored = component['getDataToStore']();
      expect(stored.graphScheduleSidebarOpen).toBeTrue();
    });

    it('should store profileScheduleSidebarOpen as true when intended open', () => {
      component['profileScheduleIntendedOpen'].set(true);
      const stored = component['getDataToStore']();
      expect(stored.profileScheduleSidebarOpen).toBeTrue();
    });

    it('should capture graphScheduleComponentState from schedule component when open', () => {
      const fakeState = { reportName: 'My Graph Report', currentView: 'general' as const };
      component.graphScheduleReportComponent = {
        getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(fakeState),
        reportNameCtrl: { value: 'My Graph Report' },
      } as any;

      const stored = component['getDataToStore']();

      expect(stored.graphScheduleComponentState).toEqual(fakeState);
    });
  });

  // ─── assignDataFromStorage – schedule restore ─────────────────────────────

  describe('assignDataFromStorage – schedule sidebar restore', () => {
    it('should set pendingGraphScheduleOpen when graphScheduleSidebarOpen is true', () => {
      component['assignDataFromStorage']({
        theData: {},
        graphScheduleSidebarOpen: true,
        graphSchedulePayload: null,
        graphScheduleComponentState: null,
      } as any);
      expect(component['pendingGraphScheduleOpen']).toBeTrue();
    });

    it('should set pendingProfileScheduleOpen when profileScheduleSidebarOpen is true', () => {
      component['assignDataFromStorage']({
        theData: {},
        profileScheduleSidebarOpen: true,
        profileSchedulePayload: null,
        profileScheduleComponentState: null,
      } as any);
      expect(component['pendingProfileScheduleOpen']).toBeTrue();
    });

    it('should not set pendingGraphScheduleOpen when graphScheduleSidebarOpen is false', () => {
      component['pendingGraphScheduleOpen'] = false;
      component['assignDataFromStorage']({
        theData: {},
        graphScheduleSidebarOpen: false,
      } as any);
      expect(component['pendingGraphScheduleOpen']).toBeFalse();
    });

    it('should restore graphScheduleRestoredState from stored component state', () => {
      const fakeState = { reportName: 'Restored Report', currentView: 'general' as const };
      component['assignDataFromStorage']({
        theData: {},
        graphScheduleSidebarOpen: true,
        graphSchedulePayload: null,
        graphScheduleComponentState: fakeState,
      } as any);
      expect(component.graphScheduleRestoredState).toEqual(fakeState);
    });

    it('should restore profileScheduleRestoredState from stored component state', () => {
      const fakeState = { reportName: 'Profile Report', currentView: 'settings' as const };
      component['assignDataFromStorage']({
        theData: {},
        profileScheduleSidebarOpen: true,
        profileSchedulePayload: null,
        profileScheduleComponentState: fakeState,
      } as any);
      expect(component.profileScheduleRestoredState).toEqual(fakeState);
    });
  });

  // ─── profilePayloadLoading signal ─────────────────────────────────────────

  describe('profilePayloadLoading', () => {
    it('should be false by default', () => {
      expect(component.profilePayloadLoading()).toBeFalse();
    });

    it('should be true while the async indicator fetch is in-flight', () => {
      const indicatorSubject = new Subject<any>();
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => indicatorSubject.asObservable(),
      } as any;
      spyOn(component, 'isProfileFormValid').and.returnValue(true);
      component['profileTabComponent'] = { selectedProfileOID: 99 } as any;
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Total' });

      component['buildProfilePayloadForSchedule']();

      expect(component.profilePayloadLoading()).toBeTrue();

      indicatorSubject.complete();
    });

    it('should return to false after a successful API response', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
      } as any;
      spyOn(component, 'isProfileFormValid').and.returnValue(true);
      component['profileTabComponent'] = { selectedProfileOID: 99 } as any;
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Total' });

      component['buildProfilePayloadForSchedule']();
      tick();

      expect(component.profilePayloadLoading()).toBeFalse();
    }));

    it('should return to false after an API error', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => throwError(() => new Error('API fail')),
      } as any;
      spyOn(component, 'isProfileFormValid').and.returnValue(true);
      component['profileTabComponent'] = { selectedProfileOID: 99 } as any;
      component.theForm.get('ProfileTab')?.patchValue({ profileType: 'Total' });

      component['buildProfilePayloadForSchedule']();
      tick();

      expect(component.profilePayloadLoading()).toBeFalse();
    }));

    it('should not set profilePayloadLoading when profile form is invalid', () => {
      spyOn(component, 'isProfileFormValid').and.returnValue(false);

      component['buildProfilePayloadForSchedule']();

      expect(component.profilePayloadLoading()).toBeFalse();
    });

    it('should not set profilePayloadLoading when profileOID is missing', () => {
      spyOn(component, 'isProfileFormValid').and.returnValue(true);
      component['profileTabComponent'] = { selectedProfileOID: null } as any;

      component['buildProfilePayloadForSchedule']();

      expect(component.profilePayloadLoading()).toBeFalse();
    });
  });

  // ─── buildProfilePayloadForSchedule - type-specific ServiceParam/SpecialityParam/
  //     ProviderParam/ProviderGrpParam (schedule-only payload, mirrors legacy
  //     IndicatorProfiles.vb GetTypeData) ─────────────────────────────────────
  describe('buildProfilePayloadForSchedule - type params', () => {
    beforeEach(() => {
      spyOn(component, 'isProfileFormValid').and.returnValue(true);
      component['profileTabComponent'] = { selectedProfileOID: 99 } as any;
    });

    it('should set ServiceParam from selected services when Service type is not select-all', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
      } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({ profileType: 'Service', selectAllServicesCheckBox: false });
      (profileTab?.get('services') as FormArray).at(0).patchValue({ service: { OID: 5, Name: 'Lab', Code: 'LAB' } });

      component['buildProfilePayloadForSchedule']();
      tick();

      expect(component.scheduleProfilePayload?.ServiceParam).toEqual({
        AllServices: false,
        Services: [{ Service: { OID: 5, Name: 'Lab', Code: 'LAB' }, ServiceCode: 'LAB' }],
      });
    }));

    it('should set ServiceParam.AllServices true and use server items when select-all services is checked', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
        smarTrackCompileAllServicesGet: () =>
          of({ AllServices: true, Services: [{ Service: { OID: 7, Name: 'Rad' }, ServiceCode: 'RAD' }] }),
      } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({ profileType: 'Service', selectAllServicesCheckBox: true });

      component['buildProfilePayloadForSchedule']();
      tick();

      expect(component.scheduleProfilePayload?.ServiceParam).toEqual({
        AllServices: true,
        Services: [{ Service: { OID: 7, Name: 'Rad', Code: 'RAD' }, ServiceCode: 'RAD' }],
      });
    }));

    it('should set SpecialityParam from selected specialties when Specialty type is not select-all', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
      } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({ profileType: 'Specialty', selectAllSpecialitiesCheckBox: false });
      (profileTab?.get('specialty') as FormArray)
        .at(0)
        .patchValue({ specialty: { OID: 3, Name: 'Cardiology', Code: 'CARD' } });

      component['buildProfilePayloadForSchedule']();
      tick();

      expect(component.scheduleProfilePayload?.SpecialityParam).toEqual({
        AllSpecialties: false,
        Specialties: [{ Specialty: { OID: 3, Name: 'Cardiology', Code: 'CARD' }, SpecialtyCode: 'CARD' }],
      });
    }));

    it('should set ProviderGrpParam from selected provider groups when Provider Group type is not select-all', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
      } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({ profileType: 'Provider Group', selectAllProviderGroupsCheckBox: false });
      (profileTab?.get('providerGroups') as FormArray)
        .at(0)
        .patchValue({ providerGroup: { OID: 9, Name: 'Surgeons', Code: 'SURG' } });

      component['buildProfilePayloadForSchedule']();
      tick();

      expect(component.scheduleProfilePayload?.ProviderGrpParam).toEqual({
        AllProviderGroups: false,
        ProviderGroups: [{ ProviderGroup: { OID: 9, Name: 'Surgeons', Code: 'SURG' }, ProviderGroupCode: 'SURG' }],
      });
    }));

    it('should set ProviderParam plus the specialty/service filter rows for a specific-provider selection', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
        smarTrackCompileProviderDataGet: () =>
          of({ Providers: [{ Provider: { OID: 11, Name: 'Dr Smith' }, ProviderCode: 'SMITH' }] }),
      } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({
        profileType: 'Provider',
        includeAllProvidersCheckBox: false,
        selectAllServicesCheckBox: false,
        selectAllSpecialitiesCheckBox: false,
      });
      (profileTab?.get('provider') as FormArray).at(0).patchValue({ provider: { OID: 11, Name: 'Dr Smith', Code: 'SMITH' } });
      (profileTab?.get('specialty') as FormArray)
        .at(0)
        .patchValue({ specialty: { OID: 3, Name: 'Cardiology', Code: 'CARD' } });
      (profileTab?.get('services') as FormArray).at(0).patchValue({ service: { OID: 5, Name: 'Lab', Code: 'LAB' } });

      component['buildProfilePayloadForSchedule']();
      tick();

      const payload = component.scheduleProfilePayload;
      expect(payload?.ProviderParam).toEqual({
        AllProviders: false,
        Providers: [{ Provider: { OID: 11, Name: 'Dr Smith', Code: 'SMITH' }, ProviderCode: 'SMITH' }],
      });
      expect(payload?.SpecialityParam).toEqual(
        jasmine.objectContaining({
          AllSpecialties: false,
          Specialties: jasmine.arrayContaining([
            jasmine.objectContaining({ Specialty: { OID: 3, Name: 'Cardiology', Code: 'CARD' } })
          ])
        })
      );
      expect(payload?.ServiceParam).toEqual(
        jasmine.objectContaining({
          AllServices: false,
          Services: jasmine.arrayContaining([
            jasmine.objectContaining({ Service: { OID: 5, Name: 'Lab', Code: 'LAB' } })
          ])
        })
      );
    }));

    // Regression test for the fix: "Include all providers" cascades selectAllServices/
    // SpecialitiesCheckBox to true (see profile-tab.component.ts handleProviderSelection),
    // so AllServices/AllSpecialties must follow those flags rather than being hardcoded false.
    it('should propagate AllServices/AllSpecialties true when all providers are included', fakeAsync(() => {
      component['indicatorService'] = {
        smarTrackCompileIndicatorsGet: () => of({ Indicators: [], TargetValue: false }),
        smarTrackCompileAllProvidersGet: () =>
          of({ Providers: [{ Provider: { OID: 11, Name: 'Dr Smith' }, ProviderCode: 'SMITH' }] }),
      } as any;
      const profileTab = component.theForm.get('ProfileTab');
      profileTab?.patchValue({
        profileType: 'Provider',
        includeAllProvidersCheckBox: true,
        selectAllServicesCheckBox: true,
        selectAllSpecialitiesCheckBox: true,
      });

      component['buildProfilePayloadForSchedule']();
      tick();

      const payload = component.scheduleProfilePayload;
      expect(payload?.ProviderParam?.AllProviders).toBeTrue();
      expect(payload?.SpecialityParam?.AllSpecialties).toBeTrue();
      expect(payload?.ServiceParam?.AllServices).toBeTrue();
    }));
  });

  // ---------------------------
  // MANUAL ENTRY TAB
  // ---------------------------

  describe('Manual Entry Tab', () => {
    it('should have ManualEntryTab form group', () => {
      expect(component.theForm.get('ManualEntryTab')).toBeTruthy();
    });

    it('should initialize submittedMEForm to false', () => {
      expect(component.submittedMEForm).toBeFalse();
    });

    it('should set activeTab to ManualEntryTab via selectedTabWithInfo', () => {
      component.selectedTabWithInfo({ detail: { name: 'Manual Entry' } });
      expect(component.activeTab).toBe('ManualEntryTab');
    });

    // ---------------------------
    // onManualEntrySave
    // ---------------------------

    describe('onManualEntrySave', () => {
      it('should set submittedMEForm to true', () => {
        component.activeTab = 'ManualEntryTab';
        component.onManualEntrySave();
        expect(component.submittedMEForm).toBeTrue();
      });

      it('should mark ManualEntryTab as touched', () => {
        component.activeTab = 'ManualEntryTab';
        component.onManualEntrySave();
        const meTab = component.theForm.get('ManualEntryTab');
        expect(meTab?.touched).toBeTrue();
      });

      it('should not proceed when ManualEntryTab form is invalid', () => {
        component.activeTab = 'ManualEntryTab';
        component.theForm.get('ManualEntryTab')?.patchValue({ indicator: '', startMonth: '' });
        component.onManualEntrySave();
        expect(component.isManualEntryFormValid()).toBeFalse();
      });

      it('should block save when a category dictionary has duplicate entries', () => {
        component.activeTab = 'ManualEntryTab';
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: { OID: 1, Name: 'I', Code: 'I' },
          startMonth: '1/2026',
          selectAllFacilitiesCheckBox: true,
        });
        component.manualEntryTabComponent = {
          showDataEntry: true,
          hasProviderValueChanges: jasmine.createSpy('hasProviderValueChanges').and.returnValue(false),
          getModel: jasmine.createSpy('getModel'),
          focusFirstDuplicateTab: jasmine.createSpy('focusFirstDuplicateTab'),
        } as any;
        // A duplicate on any category FormArray must keep the save blocked.
        component.theForm.get('ManualEntryTab.Services')?.setErrors({ duplicates: true });

        component.onManualEntrySave();

        expect(component.manualEntryTabComponent.getModel).not.toHaveBeenCalled();
      });

      it('should register Services/Specialties/Providers FormArrays with a duplicate validator', () => {
        const meTab = component.theForm.get('ManualEntryTab');
        const arrays: Array<[string, string]> = [
          ['Services', 'Service'],
          ['Specialties', 'Specialty'],
          ['Providers', 'Provider'],
        ];
        arrays.forEach(([name, key]) => {
          const control = meTab?.get(name) as FormArray;
          expect(control).toBeTruthy();
          control.push(new FormControl({ [key]: { OID: 7 } }));
          control.push(new FormControl({ [key]: { OID: 7 } }));
          control.updateValueAndValidity();
          expect(control.hasError('duplicates')).toBeTrue();
        });
      });
    });

    // ---------------------------
    // isManualEntryFormValid
    // ---------------------------

    describe('isManualEntryFormValid', () => {
      it('should return false when indicator is missing', () => {
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: '',
          startMonth: '1/2026',
          selectAllFacilitiesCheckBox: true,
        });
        expect(component.isManualEntryFormValid()).toBeFalse();
      });

      it('should return false when startMonth is empty', () => {
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: { OID: 1, Name: 'I', Code: 'I' },
          startMonth: '',
          selectAllFacilitiesCheckBox: true,
        });
        expect(component.isManualEntryFormValid()).toBeFalse();
      });

      it('should return false when no facility and allFacilities unchecked', () => {
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: { OID: 1, Name: 'I', Code: 'I' },
          startMonth: '1/2026',
          facility: null,
          selectAllFacilitiesCheckBox: false,
        });
        expect(component.isManualEntryFormValid()).toBeFalse();
      });

      it('should return true when allFacilities is checked', () => {
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: { OID: 1, Name: 'I', Code: 'I' },
          startMonth: '1/2026',
          selectAllFacilitiesCheckBox: true,
        });
        expect(component.isManualEntryFormValid()).toBeTrue();
      });

      it('should return true when facility is selected', () => {
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: { OID: 1, Name: 'I', Code: 'I' },
          startMonth: '1/2026',
          facility: { OID: 10, Name: 'F', Code: 'F' },
          selectAllFacilitiesCheckBox: false,
        });
        expect(component.isManualEntryFormValid()).toBeTrue();
      });
    });

    // ---------------------------
    // clearManualEntryForm
    // ---------------------------

    describe('clearManualEntryForm', () => {
      beforeEach(() => {
        component.manualEntryTabComponent = {
          resetDataEntry: jasmine.createSpy('resetDataEntry'),
        } as any;
      });

      it('should reset submittedMEForm to false', () => {
        component.submittedMEForm = true;
        component.clearManualEntryForm();
        expect(component.submittedMEForm).toBeFalse();
      });

      it('should call resetDataEntry with suppress=true', () => {
        component.clearManualEntryForm();
        expect(component.manualEntryTabComponent.resetDataEntry).toHaveBeenCalledWith(true);
      });

      it('should reset form values to defaults', () => {
        component.theForm.get('ManualEntryTab')?.patchValue({
          indicator: { OID: 1, Name: 'I', Code: 'I' },
          facility: { OID: 10, Name: 'F', Code: 'F' },
          selectAllFacilitiesCheckBox: true,
        });

        component.clearManualEntryForm();

        const meTab = component.theForm.get('ManualEntryTab');
        expect(meTab?.get('indicator')?.value).toBe('');
        expect(meTab?.get('selectAllFacilitiesCheckBox')?.value).toBeFalse();
        expect(meTab?.get('facility')?.value).toBe('');
      });

      it('should set default startMonth to 6 months before current', () => {
        component.clearManualEntryForm();
        const meTab = component.theForm.get('ManualEntryTab');
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        const expected = `${sixMonthsAgo.getMonth() + 1}/${sixMonthsAgo.getFullYear()}`;
        expect(meTab?.get('startMonth')?.value).toBe(expected);
      });

      it('should mark form as untouched and pristine', () => {
        const meTab = component.theForm.get('ManualEntryTab');
        meTab?.markAsTouched();
        meTab?.markAsDirty();

        component.clearManualEntryForm();

        expect(meTab?.untouched).toBeTrue();
        expect(meTab?.pristine).toBeTrue();
      });
    });

    // ---------------------------
    // onManualEntryEnterValues
    // ---------------------------

    describe('onManualEntryEnterValues', () => {
      it('should exist and not throw', () => {
        expect(() => component.onManualEntryEnterValues()).not.toThrow();
      });
    });
  });
});
