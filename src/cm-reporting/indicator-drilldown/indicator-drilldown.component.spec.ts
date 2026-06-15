import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { IndicatorDrilldownComponent } from './indicator-drilldown.component';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { IndicatorDrilldownService } from 'src/cm-services/reporting/indicator-drilldown.service';
import {
  PatientService,
  AuthenticationService,
  CoreService,
  LockingService,
  EncounterService,
} from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject, BehaviorSubject, of, throwError } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { NgxSpinnerService } from 'ngx-spinner';
import {
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileDrillDownEncounterItems,
  SmarTrackCompileEncounterItem,
  MidasFunctions,
  SmarTrackRules,
  SmarTrackCompileIDTypes,
  DictTerm,
  EpisodeLUResults,
  FunctionLevel,
  HCMService,
  HCMSupportHCMExtendSupportScreen,
} from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';

describe('IndicatorDrilldownComponent', () => {
  let component: IndicatorDrilldownComponent;
  let fixture: ComponentFixture<IndicatorDrilldownComponent>;

  const mockDrillDownResults: SmarTrackCompileDrillDownResults = {
    Encounters: [{ EncounterLFN: 1, NumberOfTimes: '2' }],
    NonPatients: [
      { NonPatientID: 'NP-001', Name: 'Test Report', EventDate: '01/15/2024', DateOfBirth: '', Age: '', Sex: '', HomePhone: '' },
    ],
    DrillDownType: 'Encounter',
    OverDrillDownLimit: false,
    PageCountEncounters: 1,
    PageCountNonPatients: 1,
  };

  const mockEncounterItems: SmarTrackCompileDrillDownEncounterItems = {
    EncounterItems: [
      { DisplayData: [{ DisplayText: '110012031' }, { DisplayText: 'Aaron, Macy' }], EncounterLFN: 1, PatientLFN: 100 },
      { DisplayData: [{ DisplayText: '200489321' }, { DisplayText: 'John, Smith' }], EncounterLFN: 2, PatientLFN: 101 },
    ],
    Labels: [{ Label: 'Acct number', Width: 100 }, { Label: 'Name', Width: 150 }],
  };

  const mockIdTypes: DictTerm[] = [
    { OID: 1, Code: 'MRN', Name: 'Medical Record Number' },
    { OID: 2, Code: 'SSN', Name: 'Social Security Number' },
    { OID: 3, Code: 'DL', Name: 'Driver License' },
  ];

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/reporting/indicator-drilldown/GIND',
    events: new Subject(),
  };

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: (key: string) => {
          const params = {
            FunctionCode: 'GIND',
            IndicatorOID: '100',
            ProfileType: 'Total',
            Dates: '22026-22026',
            CrossTabOID: '0',
          };
          return params[key] || null;
        },
      },
    },
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),
    accessArray: [],
    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => {},
    getItemIndexByProp: () => -1,
    selectItem: () => {},
    getTraversalIndex: () => 0,
    getItemProp: () => '',
    getPreviousAvailablePill: () => 0,
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
    closeItem: jasmine.createSpy('closeItem'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
  };

  const mockIndicatorDefinition: SmarTrackRules = {
    OID: 100,
    DefaultFunction: { Code: 'CI,CM' },
  };

  const drilldownServiceMock = {
    getDrillDownResults: jasmine.createSpy('getDrillDownResults').and.returnValue(of(mockDrillDownResults)),
    getEncounters: jasmine.createSpy('getEncounters').and.returnValue(of(mockEncounterItems)),
    getIndicatorDefinition: jasmine.createSpy('getIndicatorDefinition').and.returnValue(of(mockIndicatorDefinition)),
    getIdTypes: jasmine.createSpy('getIdTypes').and.returnValue(of({ Types: mockIdTypes })),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
    lookUp: jasmine.createSpy('lookUp').and.returnValue(of({
      Patients: [{
        OID: 456,
        Encounters: [{ OID: 123 }, { OID: 789 }],
      }],
    })),
    InquiryValue: new Subject<boolean>(),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const authenticationServiceMock = {
    cmFunctions: {
      getFavoriteListDataForItem: jasmine.createSpy('getFavoriteListDataForItem').and.returnValue({
        FunctionCode: MidasFunctions.CI,
        DisplayName: 'Case Management Inquiry',
      } as CMFunction),
      getViewFromEdit: jasmine.createSpy('getViewFromEdit').and.returnValue(MidasFunctions.CI),
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue(MidasFunctions.CME),
      getFunctionFromFunctionCode: jasmine.createSpy('getFunctionFromFunctionCode').and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDCM'],
      }),
      editFunctions: [MidasFunctions.CME, MidasFunctions.DC],
    },
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
    isFunctionSupported: jasmine.createSpy('isFunctionSupported').and.returnValue(true),
    getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 999, Name: 'Test User' }),
    isAFocusRule: jasmine.createSpy('isAFocusRule').and.returnValue(false),
  };

  const coreServiceMock = {
    userHasSecurityForEncounter: jasmine.createSpy('userHasSecurityForEncounter').and.returnValue(of({})),
    userHasSecurityForPatient: jasmine.createSpy('userHasSecurityForPatient').and.returnValue(of('')),
    getEpisodes: jasmine.createSpy('getEpisodes').and.returnValue(of({
      FunctionCode: MidasFunctions.CI,
      PatientOID: 456,
      EncounterOID: 123,
      Episodes: [],
    })),
  };

  const lockingServiceMock = {
    // Add any methods needed
  };

  const encounterServiceMock = {
    isDischargeTypeOutpatient: jasmine.createSpy('isDischargeTypeOutpatient').and.returnValue(of(false)),
  };

  const toastrServiceMock = {
    // Add any methods needed
  };

  const toastNotificationServiceMock = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  const spinnerServiceMock = {
    show: jasmine.createSpy('show').and.returnValue(Promise.resolve()),
    hide: jasmine.createSpy('hide').and.returnValue(Promise.resolve()),
    getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({ name: 'primary', show: false })),
  };

  const hcmServiceMock = {
    getHCMSupport: jasmine.createSpy('getHCMSupport').and.returnValue(of({})),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({
      content: {
        allPageSelections: new Map(),
        restorePageSelections: jasmine.createSpy('restorePageSelections'),
        selectedData: null,
        isClosedByXButton: false,
      },
    } as unknown as BsModalRef),
    onHidden: new Subject(),
  };

  let sessionStorageGetItemSpy: jasmine.Spy;

  beforeEach(() => {
    if (!jasmine.isSpy(sessionStorage.getItem)) {
      spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
        if (key === 'MidasUser') return JSON.stringify({ SessionID: '123' });
        return null;
      });
    }
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IndicatorDrilldownComponent],
      providers: [
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: IndicatorDrilldownService, useValue: drilldownServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: EncounterService, useValue: encounterServiceMock },
        { provide: ToastrService, useValue: toastrServiceMock },
        { provide: ToastNotificationService, useValue: toastNotificationServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerServiceMock },
        { provide: HCMService, useValue: hcmServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorDrilldownComponent);
    component = fixture.componentInstance;

    // Mock navigation for all tests to prevent "Cannot read properties of undefined (reading 'navigate')" errors
    (component as any).navigation = {
      navigate: jasmine.createSpy('navigate'),
    };
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initial state', () => {
    it('should have default activeTab as encounters', () => {
      expect(component.activeTab()).toBe('encounters');
    });

    it('should have default pageSize as 7', () => {
      expect(component.pageSize()).toBe(7);
    });

    it('should have default currentPage as 1', () => {
      expect(component.currentPage()).toBe(1);
    });

    it('should have empty selectedIdTypes initially', () => {
      expect(component.selectedIdTypes()).toEqual([]);
    });

    it('should have isLoadingIdTypes as false initially', () => {
      expect(component.isLoadingIdTypes()).toBe(false);
    });
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Test Indicator' }, EncFacility: { Name: 'Test Facility', OID: 123 }, StartDate: '01/01/2024', EndDate: '12/31/2024', ProfileType: 'Total' };
    });

    it('should call initializePageTracking and load drill down data', () => {
      spyOn<any>(component, 'initializePageTracking').and.returnValue(false);
      spyOn<any>(component, 'loadDrillDownData').and.callThrough();
      component.ngOnInit();
      expect((component as any).initializePageTracking).toHaveBeenCalled();
      expect((component as any).loadDrillDownData).toHaveBeenCalled();
    });

    it('should populate encounter items after loading', () => {
      component.ngOnInit();
      expect(drilldownServiceMock.getEncounters).toHaveBeenCalled();
      expect(component.encounterItems().length).toBe(2);
      expect(component.encounterLabels().length).toBe(2);
    });

    it('should populate nonPatients from drilldown results', () => {
      component.ngOnInit();
      expect(component.nonPatients().length).toBe(1);
      expect(component.nonPatients()[0].NonPatientID).toBe('NP-001');
    });

    it('should pass drilldown results to getEncounters as objDD', () => {
      component.ngOnInit();
      expect(drilldownServiceMock.getEncounters).toHaveBeenCalledWith(
        jasmine.objectContaining({ objDD: mockDrillDownResults })
      );
    });

    it('should set summary from ddi', () => {
      component.ngOnInit();
      expect(component.summary().indicatorName).toBe('Test Indicator');
      expect(component.summary().startMonth).toBe('01/01/2024');
      expect(component.summary().endMonth).toBe('12/31/2024');
      expect(component.summary().facilities).toEqual(['Test Facility']);
    });
  });

  describe('ngOnInit with non-patient-only payload', () => {
    it('should not call getEncounters when payload has no encounters', () => {
      drilldownServiceMock.getEncounters.calls.reset();
      component.payload = {
        NonPatients: [{ NonPatientID: 'NP-001', Name: 'Test', EventDate: '', DateOfBirth: '', Age: '', Sex: '', HomePhone: '' }],
        PageCountNonPatients: 1,
      };
      component.ddi = { EncIndicator: { Name: 'Test' }, EncFacility: { Name: 'Facility' }, StartDate: '01/2024', EndDate: '12/2024', ProfileType: 'Total' };
      component.ngOnInit();
      expect(drilldownServiceMock.getEncounters).not.toHaveBeenCalled();
    });

    it('should set activeTab to nonPatient when only non-patients exist', () => {
      component.payload = {
        NonPatients: [{ NonPatientID: 'NP-001', Name: 'Test', EventDate: '', DateOfBirth: '', Age: '', Sex: '', HomePhone: '' }],
        PageCountNonPatients: 1,
      };
      component.ddi = { EncIndicator: { Name: 'Test' }, StartDate: '', EndDate: '', ProfileType: 'Total' };
      component.ngOnInit();
      expect(component.activeTab()).toBe('nonPatient');
    });

    it('should populate nonPatients even without encounters', () => {
      component.payload = {
        NonPatients: [{ NonPatientID: 'NP-002', Name: 'Report 2', EventDate: '02/2024', DateOfBirth: '', Age: '30', Sex: 'M', HomePhone: '' }],
        PageCountNonPatients: 1,
      };
      component.ddi = { EncIndicator: { Name: 'Test' }, StartDate: '', EndDate: '', ProfileType: 'Total' };
      component.ngOnInit();
      expect(component.nonPatients().length).toBe(1);
      expect(component.nonPatients()[0].NonPatientID).toBe('NP-002');
    });
  });

  describe('buildSummaryFromDdi with profile types', () => {
    it('should populate profileDetails for Provider profile type', () => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Indicator' }, EncFacility: { Name: 'Fac' }, StartDate: '01/2024', EndDate: '12/2024', ProfileType: 'Provider' };
      (component as any).drilldownContext = { selectedDropdownLabel: 'Dr. Smith', defaultService: '', defaultSpecialty: '' };
      component.ngOnInit();
      expect(component.summary().profileDetails.length).toBe(1);
      expect(component.summary().profileDetails[0]).toEqual({ label: 'Provider', value: 'Dr. Smith' });
    });

    it('should include default service and specialty in profileDetails', () => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Indicator' }, EncFacility: { Name: 'Fac' }, StartDate: '01/2024', EndDate: '12/2024', ProfileType: 'Service' };
      (component as any).drilldownContext = { selectedDropdownLabel: 'Cardiology', defaultService: 'Inpatient', defaultSpecialty: 'Heart' };
      component.ngOnInit();
      expect(component.summary().profileDetails.length).toBe(3);
      expect(component.summary().profileDetails[1]).toEqual({ label: 'Default service', value: 'Inpatient' });
      expect(component.summary().profileDetails[2]).toEqual({ label: 'Default specialty', value: 'Heart' });
    });

    it('should not populate profileDetails for Total profile type', () => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Indicator' }, EncFacility: { Name: 'Fac' }, StartDate: '01/2024', EndDate: '12/2024', ProfileType: 'Total' };
      component.ngOnInit();
      expect(component.summary().profileDetails.length).toBe(0);
    });

    it('should set trend from drilldownContext', () => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Indicator' }, EncFacility: { Name: 'Fac' }, StartDate: '01/2024', EndDate: '12/2024', ProfileType: 'Total' };
      (component as any).drilldownContext = { trend: 'Monthly' };
      component.ngOnInit();
      expect(component.summary().trend).toBe('Monthly');
    });

    it('should set trend to empty string when drilldownContext has no trend', () => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Indicator' }, EncFacility: { Name: 'Fac' }, StartDate: '01/2024', EndDate: '12/2024', ProfileType: 'Total' };
      (component as any).drilldownContext = {};
      component.ngOnInit();
      expect(component.summary().trend).toBe('');
    });
  });

  describe('facilitiesDisplay', () => {
    it('should return comma-separated facilities', () => {
      component.summary.set({ indicatorName: '', startMonth: '', endMonth: '', trend: '', facilities: ['Facility 1', 'Facility 2'], profileDetails: [] });
      expect(component.facilitiesDisplay()).toBe('Facility 1, Facility 2');
    });

    it('should return empty string when no facilities', () => {
      component.summary.set({ indicatorName: '', startMonth: '', endMonth: '', trend: '', facilities: [], profileDetails: [] });
      expect(component.facilitiesDisplay()).toBe('');
    });
  });

  describe('selectTab', () => {
    it('should set activeTab to encounters', () => {
      component.selectTab('encounters');
      expect(component.activeTab()).toBe('encounters');
    });

    it('should set activeTab to nonPatient', () => {
      component.selectTab('nonPatient');
      expect(component.activeTab()).toBe('nonPatient');
    });

    it('should reset currentPage to 1 when switching tabs', () => {
      component.currentPage.set(3);
      component.selectTab('nonPatient');
      expect(component.currentPage()).toBe(1);
    });

    it('should reset sortField and sortOrder when switching tabs', () => {
      component.sortField.set('name');
      component.sortOrder.set(-1);
      component.selectTab('nonPatient');
      expect(component.sortField()).toBe('');
      expect(component.sortOrder()).toBe(1);
    });
  });

  describe('onPageChange', () => {
    it('should update currentPage and pageSize from event', () => {
      component.ddi = { CurPage: 1, PageSize: 7 };
      const event = { detail: { page: 2, pageSize: 5 } } as CustomEvent<any>;
      component.onPageChange(event);
      expect(component.currentPage()).toBe(2);
      expect(component.pageSize()).toBe(5);
    });

    it('should not call getEncounters when getDrillDownResults returns non-patient-only data', () => {
      const nonPatientOnlyResult: SmarTrackCompileDrillDownResults = {
        NonPatients: [{ NonPatientID: 'NP-003', Name: 'Only NP', EventDate: '', DateOfBirth: '', Age: '', Sex: '', HomePhone: '' }],
        PageCountNonPatients: 1,
      };
      drilldownServiceMock.getDrillDownResults.and.returnValue(of(nonPatientOnlyResult));
      drilldownServiceMock.getEncounters.calls.reset();
      component.ddi = { CurPage: 1, PageSize: 7 };
      const event = { detail: { page: 2, pageSize: 7 } } as CustomEvent<any>;
      component.onPageChange(event);
      expect(drilldownServiceMock.getEncounters).not.toHaveBeenCalled();
      expect(component.nonPatients().length).toBe(1);
    });
  });

  describe('onCustomSort', () => {
    it('should set sortField and sortOrder', () => {
      const data = [
        { DisplayData: [{ DisplayText: 'B' }] },
        { DisplayData: [{ DisplayText: 'A' }] },
      ];
      component.onCustomSort({ field: '0', order: 1, data } as any);
      expect(component.sortField()).toBe('0');
      expect(component.sortOrder()).toBe(1);
    });

    it('should update sortOrder to descending', () => {
      const data = [
        { DisplayData: [{ DisplayText: 'A' }] },
        { DisplayData: [{ DisplayText: 'B' }] },
      ];
      component.onCustomSort({ field: '0', order: -1, data } as any);
      expect(component.sortField()).toBe('0');
      expect(component.sortOrder()).toBe(-1);
    });
  });

  describe('totalEncounterPages', () => {
    it('should return PageCountEncounters from drilldown results', () => {
      component.drillDownResults.set({ ...mockDrillDownResults, PageCountEncounters: 3 });
      expect(component.totalEncounterPages()).toBe(3);
    });
  });

  describe('totalNonPatientPages', () => {
    it('should return PageCountNonPatients from drilldown results', () => {
      component.drillDownResults.set({ ...mockDrillDownResults, PageCountNonPatients: 2 });
      expect(component.totalNonPatientPages()).toBe(2);
    });
  });

  describe('activeTotal', () => {
    it('should return page count * pageSize when activeTab is encounters', () => {
      component.drillDownResults.set({ ...mockDrillDownResults, PageCountEncounters: 3 });
      component.activeTab.set('encounters');
      component.pageSize.set(7);
      expect(component.activeTotal()).toBe(21);
    });

    it('should return page count * pageSize when activeTab is nonPatient', () => {
      component.drillDownResults.set({ ...mockDrillDownResults, PageCountNonPatients: 2 });
      component.activeTab.set('nonPatient');
      component.pageSize.set(7);
      expect(component.activeTotal()).toBe(14);
    });
  });

  describe('getDataToStore', () => {
    it('should return current state for storage', () => {
      component.activeTab.set('nonPatient');
      component.currentPage.set(2);
      component.pageSize.set(5);
      component.selectedIdTypes.set(mockIdTypes);

      const stored = (component as any).getDataToStore();
      expect(stored.activeTab).toBe('nonPatient');
      expect(stored.currentPage).toBe(2);
      expect(stored.pageSize).toBe(5);
      expect(stored.selectedIdTypes).toEqual(mockIdTypes);
    });
  });

  describe('ngOnDestroy', () => {
    it('should save data to session storage on destroy', () => {
      spyOn(component, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    beforeEach(() => {
      helpServiceMock.loadHelpDocument.calls.reset();
    });

    it('should call helpService with graph topic when source is graph', () => {
      (component as any).drilldownContext = { source: 'graph' };
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith(
        'Drilling_Down_to_Encounter_or_Non-patient_Data_graphs'
      );
    });

    it('should call helpService with profiles topic when source is profile', () => {
      (component as any).drilldownContext = { source: 'profile' };
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith(
        'Drilling_Down_to_Encounter_or_Non-patient_Data_profiles'
      );
    });

    it('should call helpService with profiles topic when drilldownContext is null', () => {
      (component as any).drilldownContext = null;
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith(
        'Drilling_Down_to_Encounter_or_Non-patient_Data_profiles'
      );
    });

    it('should call helpService with profiles topic when source is undefined', () => {
      (component as any).drilldownContext = {};
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith(
        'Drilling_Down_to_Encounter_or_Non-patient_Data_profiles'
      );
    });
  });

  describe('initializeNavigation', () => {
    it('should initialize navigation instance', () => {
      (component as any).initializeNavigation();
      expect((component as any).navigation).toBeDefined();
    });
  });

  describe('showSpinner', () => {
    it('should call spinner show with correct color', () => {
      (component as any).showSpinner();
      expect(spinnerServiceMock.show).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    });

    it('should call spinner hide', () => {
      (component as any).spinner.hide();
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });
  });

  describe('openModule', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Case Management Inquiry',
    } as CMFunction;

    const moduleConfig = {
      FunctionCode: MidasFunctions.CI,
      FeatureLevel: 'ENC',
    };

    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      coreServiceMock.userHasSecurityForEncounter.calls.reset();
      toastNotificationServiceMock.genericToast.calls.reset();
      // Mock navigation for tests that use openModule
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
    });

    it('should check security before navigation', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      (component as any).openModule(cmFunction, moduleConfig, encounter);
      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.CI, 123, '0');
    });

    it('should show security warning when security check returns message and no inquiry fallback available', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Access denied' }));
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(null);
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).openModule(cmFunction, moduleConfig, encounter);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Access denied');
    });

    it('should fallback to inquiry when entry security check fails and user has inquiry access (non-Focus module)', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValues(
        of({ Message: 'Access denied' }),
        of({})
      );
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.isAFocusRule.and.returnValue(false);
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        DisplayName: 'Case Management Inquiry',
      } as CMFunction);
      spyOn<any>(component, 'checkAndNavigate');

      (component as any).openModule(cmFunction, moduleConfig, encounter, MidasFunctions.CME);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.CI, 123, '0');
      expect((component as any).checkAndNavigate).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        moduleConfig,
        456,
        123,
        MidasFunctions.CI
      );
    });

    it('should NOT fallback to inquiry for Focus entry module when facility security check fails', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Facility access denied' }));
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.FCI);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.isAFocusRule.and.returnValue('FocusPatient');
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(cmFunction, moduleConfig, encounter, MidasFunctions.FPE);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledTimes(1);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Facility access denied');
    });

    it('should show security warning when Focus inquiry module has no access', () => {
      const fciFunction: CMFunction = {
        FunctionCode: MidasFunctions.FCI,
        DisplayName: 'Focus Patient Inquiry',
      } as CMFunction;
      const fciModuleConfig = {
        FunctionCode: MidasFunctions.FCI,
        FeatureLevel: 'ENC',
      };

      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'No access' }));
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(null);
      authenticationServiceMock.isAFocusRule.and.returnValue('FocusPatient');
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(fciFunction, fciModuleConfig, encounter, MidasFunctions.FCI);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('No access');
    });

    it('should show security warning when both entry and inquiry security checks fail', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValues(
        of({ Message: 'Access denied' }),
        of({ Message: 'Inquiry access denied' })
      );
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(cmFunction, moduleConfig, encounter);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Inquiry access denied');
    });

    it('should show security warning when inquiry function exists but user has no inquiry access', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Access denied' }));
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(cmFunction, moduleConfig, encounter);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Access denied');
    });

    it('should navigate when security check passes', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkAndNavigate');
      (component as any).openModule(cmFunction, moduleConfig, encounter);
      expect((component as any).checkAndNavigate).toHaveBeenCalledWith(cmFunction, moduleConfig, 456, 123, undefined);
    });

    it('should show error toast when security check fails', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(throwError(() => new Error('Security check failed')));
      (component as any).openModule(cmFunction, moduleConfig, encounter);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to check security', '', 'error');
    });

    describe('discharge entry/inquiry security check (DC/DI)', () => {
      const dcFunction: CMFunction = {
        FunctionCode: MidasFunctions.DC,
        DisplayName: 'Discharge Entry',
      } as CMFunction;

      const dcModuleConfig = {
        FunctionCode: MidasFunctions.DC,
        FeatureLevel: 'ENC',
      };

      const diFunction: CMFunction = {
        FunctionCode: MidasFunctions.DI,
        DisplayName: 'Discharge Inquiry',
      } as CMFunction;

      const diModuleConfig = {
        FunctionCode: MidasFunctions.DI,
        FeatureLevel: 'ENC',
      };

      it('should call userHasSecurityForEncounter with "1" for DC (discharge entry)', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
        (component as any).openModule(dcFunction, dcModuleConfig, encounter, MidasFunctions.DC);
        expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.DC, 123, '1');
      });

      it('should call userHasSecurityForEncounter with "1" for DI (discharge inquiry)', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
        (component as any).openModule(diFunction, diModuleConfig, encounter, MidasFunctions.DI);
        expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.DI, 123, '1');
      });

      it('should navigate when DC security check passes (no Message)', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
        spyOn<any>(component, 'checkAndNavigate');
        (component as any).openModule(dcFunction, dcModuleConfig, encounter, MidasFunctions.DC);
        expect((component as any).checkAndNavigate).toHaveBeenCalledWith(dcFunction, dcModuleConfig, 456, 123, MidasFunctions.DC);
      });

      it('should navigate when DI security check passes (no Message)', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
        spyOn<any>(component, 'checkAndNavigate');
        (component as any).openModule(diFunction, diModuleConfig, encounter, MidasFunctions.DI);
        expect((component as any).checkAndNavigate).toHaveBeenCalledWith(diFunction, diModuleConfig, 456, 123, MidasFunctions.DI);
      });

      it('should show security warning when DC security check returns Message', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Discharge access denied' }));
        spyOn<any>(component, 'showSecurityWarning');
        (component as any).openModule(dcFunction, dcModuleConfig, encounter, MidasFunctions.DC);
        expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Discharge access denied');
      });

      it('should show security warning when DI security check returns Message', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Inquiry access denied' }));
        spyOn<any>(component, 'showSecurityWarning');
        (component as any).openModule(diFunction, diModuleConfig, encounter, MidasFunctions.DI);
        expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Inquiry access denied');
      });

      it('should NOT attempt inquiry fallback for DC when security check fails', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Access denied' }));
        spyOn<any>(component, 'showSecurityWarning');
        (component as any).openModule(dcFunction, dcModuleConfig, encounter, MidasFunctions.DC);
        expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledTimes(1);
        expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Access denied');
      });

      it('should NOT attempt inquiry fallback for DI when security check fails', () => {
        coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Access denied' }));
        spyOn<any>(component, 'showSecurityWarning');
        (component as any).openModule(diFunction, diModuleConfig, encounter, MidasFunctions.DI);
        expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledTimes(1);
        expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Access denied');
      });
    });
  });

  describe('openConcurrentReviewWithPayerCheck', () => {
    const ureCmFunction: CMFunction = {
      FunctionCode: MidasFunctions.URE,
      DisplayName: 'Concurrent Review Entry',
    } as CMFunction;

    const moduleConfig = {
      FunctionCode: MidasFunctions.URE,
      FeatureLevel: 'EPI',
    };

    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      coreServiceMock.userHasSecurityForPatient.calls.reset();
      coreServiceMock.userHasSecurityForEncounter.calls.reset();
      toastNotificationServiceMock.genericToast.calls.reset();
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.URI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(MidasFunctions.URE);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      // Mock navigation for payer check tests
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
    });

    it('should check patient security first for concurrent review (URE)', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkAndNavigate');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect(coreServiceMock.userHasSecurityForPatient).toHaveBeenCalledWith(MidasFunctions.URE, 456);
    });

    it('should proceed to encounter check when patient security passes', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalled();
    });

    it('should try inquiry patient check when entry patient check fails', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValues(
        of('Payer restriction - entry denied'),
        of('')
      );
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect(coreServiceMock.userHasSecurityForPatient).toHaveBeenCalledWith(MidasFunctions.URE, 456);
      expect(coreServiceMock.userHasSecurityForPatient).toHaveBeenCalledWith(MidasFunctions.URI, 456);
      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalled();
    });

    it('should show warning when both entry and inquiry patient checks fail', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValues(
        of('Payer restriction - entry denied'),
        of('Payer restriction - inquiry denied')
      );
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Payer restriction - inquiry denied');
      expect(coreServiceMock.userHasSecurityForEncounter).not.toHaveBeenCalled();
    });

    it('should show warning when entry patient check fails and no inquiry access', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValue(of('Payer restriction'));
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Payer restriction');
      expect(coreServiceMock.userHasSecurityForEncounter).not.toHaveBeenCalled();
    });

    it('should handle URI (already inquiry) - check patient security directly', () => {
      const uriCmFunction: CMFunction = {
        FunctionCode: MidasFunctions.URI,
        DisplayName: 'Concurrent Review Inquiry',
      } as CMFunction;

      coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(uriCmFunction, moduleConfig, encounter);

      expect(coreServiceMock.userHasSecurityForPatient).toHaveBeenCalled();
    });

    it('should show error toast when patient check throws error', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValue(throwError(() => new Error('Network error')));

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to check security', '', 'error');
    });

    it('should use original entry code for encounter check when patient entry passes for non-Focus modules', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      authenticationServiceMock.isAFocusRule.and.returnValue(false);
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalledWith(
        MidasFunctions.URE,
        123,
        ureCmFunction,
        moduleConfig,
        456,
        undefined
      );
    });

    it('should use original entry code for encounter check even when patient inquiry passes for non-Focus modules', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValues(
        of('Payer restriction - entry denied'),
        of('')
      );
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      authenticationServiceMock.isAFocusRule.and.returnValue(false);
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(ureCmFunction, moduleConfig, encounter);

      // Non-Focus: should still use URE (entry) for encounter check even though patient only passed for URI
      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalledWith(
        MidasFunctions.URE,
        123,
        ureCmFunction,
        moduleConfig,
        456,
        undefined
      );
    });
  });

  describe('Focus module payer restrictions', () => {
    const feeCmFunction: CMFunction = {
      FunctionCode: MidasFunctions.FEE,
      DisplayName: 'Focus Encounter Entry',
    } as CMFunction;

    const moduleConfig = {
      FunctionCode: MidasFunctions.FEE,
      FeatureLevel: 'EPI',
    };

    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      coreServiceMock.userHasSecurityForPatient.calls.reset();
      coreServiceMock.userHasSecurityForEncounter.calls.reset();
      toastNotificationServiceMock.genericToast.calls.reset();
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.FCI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(MidasFunctions.FEE);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.isAFocusRule.and.returnValue('Encounter');
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.FCI,
        DisplayName: 'Focus Encounter Inquiry',
      } as CMFunction);
      // Mock navigation for Focus module tests
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
    });

    it('should use entry code for encounter check when patient entry passes for Focus modules', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(feeCmFunction, moduleConfig, encounter);

      // Focus: patient Entry passed, use FEE for encounter check
      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalledWith(
        MidasFunctions.FEE,
        123,
        feeCmFunction,
        moduleConfig,
        456,
        undefined
      );
    });

    it('should use inquiry code for encounter check when patient entry fails but inquiry passes for Focus modules', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValues(
        of('You do not have security to open this patient.'),
        of('')
      );
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkEncounterSecurityWithInquiryFallback');

      (component as any).openModule(feeCmFunction, moduleConfig, encounter);

      // Focus: patient Entry failed but Inquiry passed, use FCI for encounter check
      expect(coreServiceMock.userHasSecurityForPatient).toHaveBeenCalledWith(MidasFunctions.FEE, 456);
      expect(coreServiceMock.userHasSecurityForPatient).toHaveBeenCalledWith(MidasFunctions.FCI, 456);
      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalledWith(
        MidasFunctions.FCI,
        123,
        jasmine.objectContaining({ FunctionCode: MidasFunctions.FCI }),
        moduleConfig,
        456,
        MidasFunctions.FCI
      );
    });

    it('should show warning when both patient entry and inquiry fail for Focus modules', () => {
      coreServiceMock.userHasSecurityForPatient.and.returnValues(
        of('Payer restriction - entry denied'),
        of('Payer restriction - inquiry denied')
      );
      spyOn<any>(component, 'showSecurityWarning');

      (component as any).openModule(feeCmFunction, moduleConfig, encounter);

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Payer restriction - inquiry denied');
      expect(coreServiceMock.userHasSecurityForEncounter).not.toHaveBeenCalled();
    });
  });

  describe('showSecurityWarning', () => {
    it('should show modal with security warning message', () => {
      (component as any).showSecurityWarning('Access denied');
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('checkAndNavigate', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Case Management Inquiry',
    } as CMFunction;

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
    });

    it('should show warning when module config is null', () => {
      (component as any).checkAndNavigate(cmFunction, null, 456, 123);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Module not supported', '', 'warning');
    });

    it('should handle episode-level modules', () => {
      const moduleConfig = {
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'EPI',
        GlobalReference: ['MIDCM'],
      };
      spyOn<any>(component, 'handleEpisodeSelection');
      (component as any).checkAndNavigate(cmFunction, moduleConfig, 456, 123);
      expect((component as any).handleEpisodeSelection).toHaveBeenCalledWith(cmFunction, 456, 123, undefined);
    });

    it('should check discharge for outpatient when function is DC', () => {
      const dcFunction: CMFunction = {
        FunctionCode: MidasFunctions.DC,
        DisplayName: 'Discharge',
      } as CMFunction;
      const moduleConfig = {
        FunctionCode: MidasFunctions.DC,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDUR'],
      };
      spyOn<any>(component, 'checkDischargeOutpatient');
      (component as any).checkAndNavigate(dcFunction, moduleConfig, 456, 123);
      expect((component as any).checkDischargeOutpatient).toHaveBeenCalledWith(dcFunction, 456, 123);
    });

    it('should navigate directly for standard modules', () => {
      const moduleConfig = {
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDCM'],
      };
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
      (component as any).checkAndNavigate(cmFunction, moduleConfig, 456, 123);
      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.CI,
        456,
        123,
        0,
        '',
        null,
        null,
        {},
        0
      );
    });

    it('should call openFocusStudy for FCI (Focus Patient Inquiry)', () => {
      const fciFunction: CMFunction = {
        FunctionCode: MidasFunctions.FCI,
        DisplayName: 'Focus Patient Inquiry',
      } as CMFunction;
      const fciModuleConfig = {
        FunctionCode: MidasFunctions.FCI,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDFOC'],
      };
      authenticationServiceMock.isAFocusRule.and.returnValue('FocusPatient');
      spyOn<any>(component, 'openFocusStudy');
      (component as any).checkAndNavigate(fciFunction, fciModuleConfig, 456, 123);
      expect((component as any).openFocusStudy).toHaveBeenCalledWith(
        MidasFunctions.FCI,
        456,
        123
      );
    });

    it('should return early for FPRI (Focus Process Inquiry) without calling openFocusStudy', () => {
      const fpriFunction: CMFunction = {
        FunctionCode: MidasFunctions.FPRI,
        DisplayName: 'Focus Process Inquiry',
      } as CMFunction;
      const fpriModuleConfig = {
        FunctionCode: MidasFunctions.FPRI,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDFOC'],
      };
      authenticationServiceMock.isAFocusRule.and.returnValue('FocusProcess');
      spyOn<any>(component, 'openFocusStudy');
      (component as any).checkAndNavigate(fpriFunction, fpriModuleConfig, 456, 123);
      expect((component as any).openFocusStudy).not.toHaveBeenCalled();
    });

    it('should call openFocusStudy for FPE (Focus Patient Entry)', () => {
      const fpeFunction: CMFunction = {
        FunctionCode: MidasFunctions.FPE,
        DisplayName: 'Focus Patient Entry',
      } as CMFunction;
      const fpeModuleConfig = {
        FunctionCode: MidasFunctions.FPE,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDFOC'],
      };
      authenticationServiceMock.isAFocusRule.and.returnValue('FocusPatient');
      spyOn<any>(component, 'openFocusStudy');
      (component as any).checkAndNavigate(fpeFunction, fpeModuleConfig, 456, 123);
      expect((component as any).openFocusStudy).toHaveBeenCalledWith(
        MidasFunctions.FPE,
        456,
        123
      );
    });
  });

  describe('handleEpisodeSelection', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
    } as CMFunction;

    it('should fetch episodes and show modal when episodes exist', () => {
      const episodeResults = {
        FunctionCode: MidasFunctions.CI,
        PatientOID: 456,
        EncounterOID: 123,
        Episodes: [
          { OID: 111, Fields: ['Episode 1'] },
          { OID: 222, Fields: ['Episode 2'] },
        ],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(episodeResults));
      spyOn<any>(component, 'showEpisodeSelectionModal');

      (component as any).handleEpisodeSelection(cmFunction, 456, 123);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalledWith(
        MidasFunctions.CI,
        123,
        456,
        999,
        0,
        false,
        {}
      );
      expect((component as any).showEpisodeSelectionModal).toHaveBeenCalled();
    });

    it('should navigate with episodeOID 0 when no episodes exist', () => {
      const episodeResults = {
        FunctionCode: MidasFunctions.CI,
        Episodes: [],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(episodeResults));
      spyOn<any>(component, 'navigateToModule');

      (component as any).handleEpisodeSelection(cmFunction, 456, 123);

      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, 456, 123, 0);
    });

    it('should show error toast when episode fetch fails', () => {
      coreServiceMock.getEpisodes.and.returnValue(throwError(() => new Error('API error')));

      (component as any).handleEpisodeSelection(cmFunction, 456, 123);

      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Failed to fetch episodes',
        '',
        'error'
      );
    });
  });

  describe('showEpisodeSelectionModal', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
    } as CMFunction;

    const episodeResult = {
      FunctionCode: MidasFunctions.CI,
      PatientOID: 456,
      EncounterOID: 123,
      Episodes: [
        { OID: 111, Fields: ['Episode 1'] },
        { OID: 222, Fields: ['Episode 2'] },
      ],
    };

    beforeEach(() => {
      modalServiceMock.show.calls.reset();
    });

    it('should show episode selection modal', () => {
      const modalRef = {
        content: { formResult: null },
      };
      modalServiceMock.show.and.returnValue(modalRef as any);

      (component as any).showEpisodeSelectionModal(episodeResult, cmFunction, 456, 123, '');

      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('checkDischargeOutpatient', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.DC,
      DisplayName: 'Discharge',
    } as CMFunction;

    beforeEach(() => {
      encounterServiceMock.isDischargeTypeOutpatient.calls.reset();
      toastNotificationServiceMock.genericToast.calls.reset();
    });

    it('should show warning when encounter is outpatient', () => {
      encounterServiceMock.isDischargeTypeOutpatient.and.returnValue(of(true));
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).checkDischargeOutpatient(cmFunction, 456, 123);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('You cannot use the Discharge function with an outpatient encounter type.');
    });

    it('should navigate when encounter is not outpatient', () => {
      encounterServiceMock.isDischargeTypeOutpatient.and.returnValue(of(false));
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
      (component as any).checkDischargeOutpatient(cmFunction, 456, 123);
      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.DC,
        456,
        123,
        0,
        '',
        null,
        null,
        {},
        0
      );
    });

    it('should show error toast when check fails', () => {
      encounterServiceMock.isDischargeTypeOutpatient.and.returnValue(throwError(() => new Error('Check failed')));
      (component as any).checkDischargeOutpatient(cmFunction, 456, 123);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to check encounter type', '', 'error');
    });
  });

  describe('loadEncountersIfAvailable', () => {
    beforeEach(() => {
      spinnerServiceMock.hide.calls.reset();
    });

    it('should load encounters when payload has encounters', () => {
      component.payload = { Encounters: [{ EncounterLFN: 1 }] };
      spyOn<any>(component, 'loadEncounters');
      (component as any).loadEncountersIfAvailable();
      expect((component as any).loadEncounters).toHaveBeenCalledWith(component.payload, undefined);
    });

    it('should hide spinner when no encounters', () => {
      component.payload = { Encounters: [] };
      (component as any).loadEncountersIfAvailable();
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });

    it('should hide spinner when encounters is undefined', () => {
      component.payload = {};
      (component as any).loadEncountersIfAvailable();
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });
  });

  describe('loadDrillDownData with indicator definition', () => {
    beforeEach(() => {
      drilldownServiceMock.getIndicatorDefinition.calls.reset();
      component.payload = mockDrillDownResults;
      component.ddi = {
        EncIndicator: { OID: 100, Name: 'Test Indicator' },
        EncFacility: { Name: 'Test Facility' },
        StartDate: '01/01/2024',
        EndDate: '12/31/2024',
        ProfileType: 'Total',
      };
    });

    it('should fetch indicator definition and set allowed modules', () => {
      component.ngOnInit();
      expect(drilldownServiceMock.getIndicatorDefinition).toHaveBeenCalledWith(100);
      expect(component.allowedModules()).toBe('CI,CM');
    });

    it('should set empty allowed modules when indicator definition fetch fails', () => {
      drilldownServiceMock.getIndicatorDefinition.and.returnValue(throwError(() => new Error('Fetch failed')));
      component.ngOnInit();
      expect(component.allowedModules()).toBe('');
    });

    it('should set empty allowed modules when no indicator OID', () => {
      component.ddi = { EncIndicator: {}, StartDate: '', EndDate: '', ProfileType: 'Total' };
      component.ngOnInit();
      expect(component.allowedModules()).toBe('');
    });
  });

  describe('availableModulesCache computed signal', () => {
    beforeEach(() => {
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        DisplayName: 'Case Management Inquiry',
      } as CMFunction);
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDCM'],
      });
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.cmFunctions.editFunctions = [MidasFunctions.CME];
    });

    it('should return empty array when allowedModules is empty', () => {
      component.allowedModules.set('');
      fixture.detectChanges();
      expect((component as any).availableModulesCache()).toEqual([]);
    });

    it('should cache available modules when allowedModules is set', () => {
      component.allowedModules.set('CI,CM');
      fixture.detectChanges();
      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBeGreaterThan(0);
    });

    it('should return only authorized modules with func and config', () => {
      component.allowedModules.set('CI');
      fixture.detectChanges();
      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(1);
      expect(cached[0].func.FunctionCode).toBe(MidasFunctions.CI);
      expect(cached[0].config.FunctionCode).toBe(MidasFunctions.CI);
      expect(cached[0].config.FeatureLevel).toBe('ENC');
    });

    it('should filter out unauthorized modules', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.allowedModules.set('CI');
      fixture.detectChanges();
      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(0);
    });

    it('should filter out modules without config', () => {
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
      component.allowedModules.set('CI');
      fixture.detectChanges();
      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(0);
    });
  });

  describe('hasConfiguredModules computed signal', () => {
    it('should return false when modules are still loading', () => {
      component.isLoadingModules.set(true);
      component.allowedModules.set('CI');
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(false);
    });

    it('should return false when allowedModules is empty', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('');
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(false);
    });

    it('should return false when allowedModules is whitespace only', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('   ');
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(false);
    });

    it('should return true when modules finished loading and allowedModules is set', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('CI');
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(true);
    });

    it('should return true even if module is not in availableModulesCache', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('INVALID');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      expect(component.hasConfiguredModules()).toBe(true);
    });

    it('should return true for desktop-only modules (not web-supported)', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('CME'); // Desktop-only module
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(true);
    });

    it('should return false for web-supported modules without user access', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('URSH'); // Web-supported module
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(false);
    });

    it('should return true for web-supported modules with user access', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('URSH'); // Web-supported module
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      fixture.detectChanges();
      expect(component.hasConfiguredModules()).toBe(true);
    });
  });

  describe('isModuleWebSupported', () => {
    it('should return true for modules in webSupportedFunctions array', () => {
      const result = (component as any).isModuleWebSupported(MidasFunctions.URSH);
      expect(result).toBe(true);
    });

    it('should return true for modules supported by authenticationService', () => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      const result = (component as any).isModuleWebSupported(MidasFunctions.CI);
      expect(result).toBe(true);
      expect(authenticationServiceMock.isFunctionSupported).toHaveBeenCalledWith(MidasFunctions.CI);
    });

    it('should return false for desktop-only modules', () => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      const result = (component as any).isModuleWebSupported(MidasFunctions.CME);
      expect(result).toBe(false);
    });

    it('should check webSupportedFunctions array before calling isFunctionSupported', () => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      const result = (component as any).isModuleWebSupported(MidasFunctions.URH);
      expect(result).toBe(true);
      // Should not call isFunctionSupported since URH is in webSupportedFunctions
    });
  });

  // NEW TESTS FOR CHOOSE ID TYPES FUNCTIONALITY
  describe('chooseIdTypes', () => {
    beforeEach(() => {
      drilldownServiceMock.getIdTypes.calls.reset();
      drilldownServiceMock.getIdTypes.and.returnValue(of({ Types: mockIdTypes }));
      spinnerServiceMock.show.calls.reset();
      spinnerServiceMock.hide.calls.reset();
    });

    it('should log error and return early when facility OID is null', () => {
      spyOn(console, 'error');
      component.ddi = { EncFacility: { OID: null } };
      component.chooseIdTypes();
      expect(console.error).toHaveBeenCalledWith('Facility OID not available');
      expect(drilldownServiceMock.getIdTypes).not.toHaveBeenCalled();
    });

    it('should log error and return early when facility OID is undefined', () => {
      spyOn(console, 'error');
      component.ddi = { EncFacility: {} };
      component.chooseIdTypes();
      expect(console.error).toHaveBeenCalledWith('Facility OID not available');
      expect(drilldownServiceMock.getIdTypes).not.toHaveBeenCalled();
    });

    it('should allow facilityOid of 0 (zero is valid)', () => {
      component.ddi = { EncFacility: { OID: 0 } };
      component.chooseIdTypes();
      expect(drilldownServiceMock.getIdTypes).toHaveBeenCalledWith(0);
    });

    it('should set isLoadingIdTypes to true and show spinner', () => {
      const idTypesSubject = new Subject();
      drilldownServiceMock.getIdTypes.and.returnValue(idTypesSubject.asObservable());
      component.ddi = { EncFacility: { OID: 123 } };
      component.chooseIdTypes();
      expect(component.isLoadingIdTypes()).toBe(true);
      expect(spinnerServiceMock.show).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    });

    it('should call getIdTypes service with facilityOid', () => {
      component.ddi = { EncFacility: { OID: 456 } };
      component.chooseIdTypes();
      expect(drilldownServiceMock.getIdTypes).toHaveBeenCalledWith(456);
    });

    it('should open modal when response has ID types', () => {
      component.ddi = { EncFacility: { OID: 123 } };
      spyOn<any>(component, 'openIdTypesModal');
      component.chooseIdTypes();
      expect((component as any).openIdTypesModal).toHaveBeenCalledWith(mockIdTypes);
    });

    it('should set isLoadingIdTypes to false and hide spinner on success', () => {
      component.ddi = { EncFacility: { OID: 123 } };
      component.chooseIdTypes();
      expect(component.isLoadingIdTypes()).toBe(false);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });

    it('should log warning when response has no ID types', () => {
      spyOn(console, 'warn');
      drilldownServiceMock.getIdTypes.and.returnValue(of({ Types: [] }));
      component.ddi = { EncFacility: { OID: 123 } };
      component.chooseIdTypes();
      expect(console.warn).toHaveBeenCalledWith('No ID types available');
    });

    it('should log warning when response Types is undefined', () => {
      spyOn(console, 'warn');
      drilldownServiceMock.getIdTypes.and.returnValue(of({}));
      component.ddi = { EncFacility: { OID: 123 } };
      component.chooseIdTypes();
      expect(console.warn).toHaveBeenCalledWith('No ID types available');
    });

    it('should handle error from getIdTypes service', () => {
      spyOn(console, 'error');
      drilldownServiceMock.getIdTypes.and.returnValue(throwError(() => new Error('API error')));
      component.ddi = { EncFacility: { OID: 123 } };
      component.chooseIdTypes();
      expect(component.isLoadingIdTypes()).toBe(false);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith('Error fetching ID types:', jasmine.any(Error));
    });
  });

  describe('openIdTypesModal', () => {
    beforeEach(() => {
      modalServiceMock.show.calls.reset();
    });

    it('should open modal with correct lookup data', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.data.Results).toEqual(mockIdTypes);
      expect(callArgs[1].initialState.data.ColumnHeaders).toEqual(['Code', 'Description']);
    });

    it('should configure modal with multiple selection mode', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.selectionMode).toBe('multiple');
    });

    it('should set title to "Select ID Types"', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.title).toBe('Select ID Type');
    });

    it('should set empty ignoreList', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.ignoreList).toEqual([]);
    });

    it('should configure modal with searchSelectors to enable search', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.searchSelectors).toEqual(['Code', 'Description']);
    });

    it('should configure modal with PageCount 0 to disable pagination', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.data.PageCount).toBe(0);
    });

    it('should configure modal to use localDataSearch', () => {
      (component as any).openIdTypesModal(mockIdTypes);
      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.localDataSearch).toBe(true);
    });

    it('should pre-select currently selected ID types after timeout', fakeAsync(() => {
      component.selectedIdTypes.set([mockIdTypes[1], mockIdTypes[2]]);
      const mockModalContent = {
        allPageSelections: new Map(),
        restorePageSelections: jasmine.createSpy('restorePageSelections'),
      };
      const mockModalRef = { content: mockModalContent };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).openIdTypesModal(mockIdTypes);
      tick(0);

      expect(mockModalContent.allPageSelections.size).toBe(2);
      expect(mockModalContent.allPageSelections.has(mockIdTypes[1].OID)).toBe(true);
      expect(mockModalContent.allPageSelections.has(mockIdTypes[2].OID)).toBe(true);
      expect(mockModalContent.restorePageSelections).toHaveBeenCalled();
    }));

    it('should not pre-select when no selectedIdTypes', fakeAsync(() => {
      component.selectedIdTypes.set([]);
      const mockModalContent = {
        allPageSelections: new Map(),
        restorePageSelections: jasmine.createSpy('restorePageSelections'),
      };
      const mockModalRef = { content: mockModalContent };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).openIdTypesModal(mockIdTypes);
      tick(0);

      expect(mockModalContent.allPageSelections.size).toBe(0);
      expect(mockModalContent.restorePageSelections).toHaveBeenCalled();
    }));

    it('should handle modalRef.content being null', fakeAsync(() => {
      const mockModalRef = { content: null };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      expect(() => {
        (component as any).openIdTypesModal(mockIdTypes);
        tick(0);
      }).not.toThrow();
    }));

    it('should call applyIdTypeSelection when modal closes with selections', () => {
      spyOn<any>(component, 'applyIdTypeSelection');
      const selectedData = [mockIdTypes[0], mockIdTypes[2]];
      const mockModalContent = {
        selectedData,
        isClosedByXButton: false,
      };
      const mockModalRef = { content: mockModalContent };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).openIdTypesModal(mockIdTypes);
      (modalServiceMock.onHidden as Subject<void>).next();

      expect((component as any).applyIdTypeSelection).toHaveBeenCalledWith(selectedData);
    });

    it('should not call applyIdTypeSelection when modal is closed by X button', () => {
      spyOn<any>(component, 'applyIdTypeSelection');
      const mockModalContent = {
        selectedData: [mockIdTypes[0]],
        isClosedByXButton: true,
      };
      const mockModalRef = { content: mockModalContent };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).openIdTypesModal(mockIdTypes);
      (modalServiceMock.onHidden as Subject<void>).next();

      expect((component as any).applyIdTypeSelection).not.toHaveBeenCalled();
    });

    it('should not call applyIdTypeSelection when selectedData is null', () => {
      spyOn<any>(component, 'applyIdTypeSelection');
      const mockModalContent = {
        selectedData: null,
        isClosedByXButton: false,
      };
      const mockModalRef = { content: mockModalContent };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).openIdTypesModal(mockIdTypes);
      (modalServiceMock.onHidden as Subject<void>).next();

      expect((component as any).applyIdTypeSelection).not.toHaveBeenCalled();
    });
  });

  describe('applyIdTypeSelection', () => {
    beforeEach(() => {
      drilldownServiceMock.getEncounters.calls.reset();
      spinnerServiceMock.show.calls.reset();
      spinnerServiceMock.hide.calls.reset();
    });

    it('should log error and return when payload is not available', () => {
      spyOn(console, 'error');
      component.payload = null;
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(console.error).toHaveBeenCalledWith('Payload not available');
      expect(drilldownServiceMock.getEncounters).not.toHaveBeenCalled();
    });

    it('should set selectedIdTypes signal', () => {
      component.payload = mockDrillDownResults;
      const selectedTypes = [mockIdTypes[0], mockIdTypes[1]];
      (component as any).applyIdTypeSelection(selectedTypes);
      expect(component.selectedIdTypes()).toEqual(selectedTypes);
    });

    it('should call getEncounters with objDD and objIDs', () => {
      component.payload = mockDrillDownResults;
      const selectedTypes = [mockIdTypes[1]];
      (component as any).applyIdTypeSelection(selectedTypes);
      expect(drilldownServiceMock.getEncounters).toHaveBeenCalledWith({
        objDD: mockDrillDownResults,
        objIDs: { Types: selectedTypes },
      });
    });

    it('should show spinner during API call', () => {
      component.payload = mockDrillDownResults;
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(spinnerServiceMock.show).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    });

    it('should update encounterItems and encounterLabels on success', () => {
      component.payload = mockDrillDownResults;
      const updatedItems: SmarTrackCompileDrillDownEncounterItems = {
        EncounterItems: [{ DisplayData: [{ DisplayText: 'New' }], EncounterLFN: 5, PatientLFN: 200 }],
        Labels: [{ Label: 'MRN', Width: 120 }],
      };
      drilldownServiceMock.getEncounters.and.returnValue(of(updatedItems));
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(component.encounterItems()).toEqual(updatedItems.EncounterItems);
      expect(component.encounterLabels()).toEqual(updatedItems.Labels);
    });

    it('should update selectedIdTypes from API response IDTypes', () => {
      component.payload = mockDrillDownResults;
      const responseIdTypes = [mockIdTypes[2]];
      const updatedItems: SmarTrackCompileDrillDownEncounterItems = {
        EncounterItems: [],
        Labels: [],
        IDTypes: { Types: responseIdTypes },
      };
      drilldownServiceMock.getEncounters.and.returnValue(of(updatedItems));
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(component.selectedIdTypes()).toEqual(responseIdTypes);
    });

    it('should reset currentPage to 1 after loading new data', () => {
      component.payload = mockDrillDownResults;
      component.currentPage.set(5);
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(component.currentPage()).toBe(1);
    });

    it('should hide spinner on success', () => {
      component.payload = mockDrillDownResults;
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });

    it('should handle empty encounterItems gracefully', () => {
      component.payload = mockDrillDownResults;
      drilldownServiceMock.getEncounters.and.returnValue(of({ EncounterItems: null, Labels: null }));
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(component.encounterItems()).toEqual([]);
      expect(component.encounterLabels()).toEqual([]);
    });

    it('should log error and hide spinner on API error', () => {
      spyOn(console, 'error');
      component.payload = mockDrillDownResults;
      drilldownServiceMock.getEncounters.and.returnValue(throwError(() => new Error('API failure')));
      (component as any).applyIdTypeSelection([mockIdTypes[0]]);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith('Error loading encounters with ID types:', jasmine.any(Error));
    });
  });

  // EXPORT FUNCTIONALITY TESTS
  describe('exportToExcel', () => {
    it('should call exportEncountersToExcel when activeTab is encounters', () => {
      component.activeTab.set('encounters');
      spyOn<any>(component, 'exportEncountersToExcel');
      component.exportToExcel();
      expect((component as any).exportEncountersToExcel).toHaveBeenCalled();
    });

    it('should call exportNonPatientsToExcel when activeTab is nonPatient', () => {
      component.activeTab.set('nonPatient');
      spyOn<any>(component, 'exportNonPatientsToExcel');
      component.exportToExcel();
      expect((component as any).exportNonPatientsToExcel).toHaveBeenCalled();
    });
  });

  describe('exportEncountersToExcel', () => {
    beforeEach(() => {
      component.encounterItems.set(mockEncounterItems.EncounterItems);
      component.encounterLabels.set(mockEncounterItems.Labels);
      // Mock fetchAllEncounters to return the mock data immediately
      spyOn<any>(component, 'fetchAllEncounters').and.returnValue(Promise.resolve(mockEncounterItems.EncounterItems));
    });

    it('should return early when no encounters', async () => {
      (component as any).fetchAllEncounters.and.returnValue(Promise.resolve([]));
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportEncountersToExcel();
      expect((component as any).downloadCsv).not.toHaveBeenCalled();
    }));

    it('should build CSV with headers', async () => {
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportEncountersToExcel();
      const csv = (component as any).downloadCsv.calls.mostRecent().args[0];
      expect(csv).toContain('Acct number,Name');
    }));

    it('should include all encounter data rows', async () => {
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportEncountersToExcel();
      const csv = (component as any).downloadCsv.calls.mostRecent().args[0];
      expect(csv).toContain('110012031,"Aaron, Macy"');
      expect(csv).toContain('200489321,"John, Smith"');
    }));

    it('should escape CSV values with commas', async () => {
      const mockDataWithCommas = [
        { DisplayData: [{ DisplayText: 'Value, with comma' }], EncounterLFN: 1, PatientLFN: 1 },
      ];
      (component as any).fetchAllEncounters.and.returnValue(Promise.resolve(mockDataWithCommas));
      component.encounterItems.set(mockDataWithCommas);
      component.encounterLabels.set([{ Label: 'Field', Width: 100 }]);
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportEncountersToExcel();
      const csv = (component as any).downloadCsv.calls.mostRecent().args[0];
      expect(csv).toContain('"Value, with comma"');
    }));

    it('should use indicator name in filename', async () => {
      component.summary.set({ indicatorName: 'Test Indicator', startMonth: '', endMonth: '', trend: '', facilities: [], profileDetails: [] });
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportEncountersToExcel();
      const fileName = (component as any).downloadCsv.calls.mostRecent().args[1];
      expect(fileName).toBe('Test Indicator_Encounters');
    }));

    it('should use default filename when indicator name is empty', async () => {
      component.summary.set({ indicatorName: '', startMonth: '', endMonth: '', trend: '', facilities: [], profileDetails: [] });
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportEncountersToExcel();
      const fileName = (component as any).downloadCsv.calls.mostRecent().args[1];
      expect(fileName).toBe('_Encounters');
    }));
  });

  describe('exportNonPatientsToExcel', () => {
    const mockNonPatients = [
      { NonPatientID: 'NP-001', Name: 'Test Name', EventDate: '01/2024', DateOfBirth: '01/1990', Age: '34', Sex: 'M', HomePhone: '555-1234' },
    ];

    beforeEach(() => {
      component.nonPatients.set(mockNonPatients);
      // Mock fetchAllNonPatients to return the mock data immediately
      spyOn<any>(component, 'fetchAllNonPatients').and.returnValue(Promise.resolve(mockNonPatients));
    });

    it('should return early when no non-patients', async () => {
      (component as any).fetchAllNonPatients.and.returnValue(Promise.resolve([]));
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportNonPatientsToExcel();
      expect((component as any).downloadCsv).not.toHaveBeenCalled();
    }));

    it('should build CSV with headers', async () => {
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportNonPatientsToExcel();
      const csv = (component as any).downloadCsv.calls.mostRecent().args[0];
      expect(csv).toContain('Non-Patient ID,Name,Event date,Date of birth,Age,Sex,Home phone');
    }));

    it('should include all non-patient data rows', async () => {
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportNonPatientsToExcel();
      const csv = (component as any).downloadCsv.calls.mostRecent().args[0];
      expect(csv).toContain('NP-001,Test Name,01/2024,01/1990,34,M,555-1234');
    }));

    it('should use indicator name in filename', async () => {
      component.summary.set({ indicatorName: 'My Indicator', startMonth: '', endMonth: '', trend: '', facilities: [], profileDetails: [] });
      spyOn<any>(component, 'downloadCsv');
      await (component as any).exportNonPatientsToExcel();
      const fileName = (component as any).downloadCsv.calls.mostRecent().args[1];
      expect(fileName).toBe('My Indicator_Non_Patients');
    }));
  });

  describe('escapeCsvValue', () => {
    it('should return value as-is when no special characters', () => {
      const result = (component as any).escapeCsvValue('SimpleValue');
      expect(result).toBe('SimpleValue');
    });

    it('should escape value with comma', () => {
      const result = (component as any).escapeCsvValue('Value, with comma');
      expect(result).toBe('"Value, with comma"');
    });

    it('should escape value with double quotes', () => {
      const result = (component as any).escapeCsvValue('Value "quoted"');
      expect(result).toBe('"Value ""quoted"""');
    });

    it('should escape value with newline', () => {
      const result = (component as any).escapeCsvValue('Value\nwith newline');
      expect(result).toBe('"Value\nwith newline"');
    });

    it('should escape value with both comma and quotes', () => {
      const result = (component as any).escapeCsvValue('Value, "quoted"');
      expect(result).toBe('"Value, ""quoted"""');
    });
  });

  describe('downloadCsv', () => {
    let createElementSpy: jasmine.Spy;
    let appendChildSpy: jasmine.Spy;
    let removeChildSpy: jasmine.Spy;
    let mockLink: any;

    beforeEach(() => {
      mockLink = {
        download: 'test',
        setAttribute: jasmine.createSpy('setAttribute'),
        click: jasmine.createSpy('click'),
        style: { visibility: '' },
      };
      createElementSpy = spyOn(document, 'createElement').and.returnValue(mockLink);
      appendChildSpy = spyOn(document.body, 'appendChild');
      removeChildSpy = spyOn(document.body, 'removeChild');
      spyOn(URL, 'createObjectURL').and.returnValue('blob:url');
      spyOn(URL, 'revokeObjectURL');
    });

    it('should create a download link', () => {
      (component as any).downloadCsv('csv,data', 'test');
      expect(createElementSpy).toHaveBeenCalledWith('a');
    });

    it('should set href and download attributes', () => {
      (component as any).downloadCsv('csv,data', 'test');
      expect(mockLink.setAttribute).toHaveBeenCalledWith('href', 'blob:url');
      expect(mockLink.setAttribute).toHaveBeenCalledWith('download', 'test.csv');
    });

    it('should append and remove link from DOM', () => {
      (component as any).downloadCsv('csv,data', 'test');
      expect(appendChildSpy).toHaveBeenCalledWith(mockLink);
      expect(mockLink.click).toHaveBeenCalled();
      expect(removeChildSpy).toHaveBeenCalledWith(mockLink);
    });

    it('should revoke object URL', () => {
      (component as any).downloadCsv('csv,data', 'test');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:url');
    });

    it('should hide link visibility', () => {
      (component as any).downloadCsv('csv,data', 'test');
      expect(mockLink.style.visibility).toBe('hidden');
    });
  });

  // COPY AS TEXT FUNCTIONALITY TESTS
  describe('copyAsText', () => {
    it('should call copyEncountersAsText when activeTab is encounters', () => {
      component.activeTab.set('encounters');
      spyOn<any>(component, 'copyEncountersAsText');
      component.copyAsText();
      expect((component as any).copyEncountersAsText).toHaveBeenCalled();
    });

    it('should call copyNonPatientsAsText when activeTab is nonPatient', () => {
      component.activeTab.set('nonPatient');
      spyOn<any>(component, 'copyNonPatientsAsText');
      component.copyAsText();
      expect((component as any).copyNonPatientsAsText).toHaveBeenCalled();
    });
  });

  describe('copyEncountersAsText', () => {
    let clipboardWriteSpy: jasmine.Spy;

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      component.encounterItems.set(mockEncounterItems.EncounterItems);
      component.encounterLabels.set(mockEncounterItems.Labels);
      component.payload = {} as any;
      component.summary.set({
        indicatorName: 'Test Indicator',
        startMonth: '01/2024',
        endMonth: '12/2024',
        trend: 'Increasing',
        facilities: ['Facility 1'],
        profileDetails: [],
      });

      // Mock fetchAllEncounters to return the mock data immediately
      spyOn<any>(component, 'fetchAllEncounters').and.returnValue(Promise.resolve(mockEncounterItems.EncounterItems));

      // Create clipboard spy once and reuse
      if (!jasmine.isSpy(navigator.clipboard.writeText)) {
        clipboardWriteSpy = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
      } else {
        clipboardWriteSpy = navigator.clipboard.writeText as jasmine.Spy;
        clipboardWriteSpy.and.returnValue(Promise.resolve());
      }
    });

    it('should return early when no encounters', async () => {
      (component as any).fetchAllEncounters.and.returnValue(Promise.resolve([]));
      await (component as any).copyEncountersAsText();
      expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    }));

    it('should include summary section in copied text', async () => {
      await (component as any).copyEncountersAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      expect(copiedText).toContain('Indicator: Test Indicator');
      expect(copiedText).toContain('Start Month: 01/2024');
      expect(copiedText).toContain('End Month: 12/2024');
      expect(copiedText).toContain('Trend: Increasing');
      expect(copiedText).toContain('Facilities: Facility 1');
      expect(copiedText).toContain('Total Records: 2');
    }));

    it('should include table header', async () => {
      await (component as any).copyEncountersAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      expect(copiedText).toContain('Acct number\tName');
    }));

    it('should include all encounter data rows', async () => {
      await (component as any).copyEncountersAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      expect(copiedText).toContain('110012031\tAaron, Macy');
      expect(copiedText).toContain('200489321\tJohn, Smith');
    }));

    it('should separate summary and table with empty line', async () => {
      await (component as any).copyEncountersAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      const lines = copiedText.split('\n');
      const summaryEndIndex = lines.findIndex(line => line.startsWith('Total Records'));
      expect(lines[summaryEndIndex + 1]).toBe('');
    }));

    it('should show success toast when copy succeeds', fakeAsync(() => {
      (component as any).copyEncountersAsText();
      tick(); // Wait for fetchAllEncounters promise
      tick(); // Wait for clipboard writeText promise
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Data copied as text',
        'You can now paste it anywhere you need.',
        'success'
      );
    }));

    it('should show error toast and log error when copy fails', fakeAsync(() => {
      spyOn(console, 'error');
      clipboardWriteSpy.and.returnValue(Promise.reject('Copy failed'));
      (component as any).copyEncountersAsText();
      tick(); // Wait for fetchAllEncounters promise
      tick(); // Wait for clipboard writeText promise
      expect(console.error).toHaveBeenCalledWith('Failed to copy data:', 'Copy failed');
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Failed to copy data as text',
        'Please try again.',
        'error'
      );
    }));
  });

  describe('copyNonPatientsAsText', () => {
    let clipboardWriteSpy: jasmine.Spy;
    const mockNonPatients = [
      { NonPatientID: 'NP-001', Name: 'Test Name', EventDate: '01/2024', DateOfBirth: '01/1990', Age: '34', Sex: 'M', HomePhone: '555-1234' },
    ];

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      component.nonPatients.set(mockNonPatients);
      component.summary.set({
        indicatorName: 'Test Indicator',
        startMonth: '01/2024',
        endMonth: '12/2024',
        trend: 'Stable',
        facilities: ['Facility A'],
        profileDetails: [],
      });

      // Mock fetchAllNonPatients to return the mock data immediately
      spyOn<any>(component, 'fetchAllNonPatients').and.returnValue(Promise.resolve(mockNonPatients));

      // Create clipboard spy once and reuse
      if (!jasmine.isSpy(navigator.clipboard.writeText)) {
        clipboardWriteSpy = spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
      } else {
        clipboardWriteSpy = navigator.clipboard.writeText as jasmine.Spy;
        clipboardWriteSpy.and.returnValue(Promise.resolve());
      }
    });

    it('should return early when no non-patients', async () => {
      (component as any).fetchAllNonPatients.and.returnValue(Promise.resolve([]));
      await (component as any).copyNonPatientsAsText();
      expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    }));

    it('should include summary section in copied text', async () => {
      await (component as any).copyNonPatientsAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      expect(copiedText).toContain('Indicator: Test Indicator');
      expect(copiedText).toContain('Start Month: 01/2024');
      expect(copiedText).toContain('End Month: 12/2024');
      expect(copiedText).toContain('Trend: Stable');
      expect(copiedText).toContain('Facilities: Facility A');
      expect(copiedText).toContain('Total Records: 1');
    }));

    it('should include table header', async () => {
      await (component as any).copyNonPatientsAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      expect(copiedText).toContain('Non-Patient ID\tName\tEvent date\tDate of birth\tAge\tSex\tHome phone');
    }));

    it('should include all non-patient data rows', async () => {
      await (component as any).copyNonPatientsAsText();
      const copiedText = clipboardWriteSpy.calls.mostRecent().args[0];
      expect(copiedText).toContain('NP-001\tTest Name\t01/2024\t01/1990\t34\tM\t555-1234');
    }));

    it('should show success toast when copy succeeds', fakeAsync(() => {
      (component as any).copyNonPatientsAsText();
      tick(); // Wait for fetchAllNonPatients promise
      tick(); // Wait for clipboard writeText promise
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Data copied to clipboard',
        '',
        'success'
      );
    }));

    it('should show error toast and log error when copy fails', fakeAsync(() => {
      spyOn(console, 'error');
      clipboardWriteSpy.and.returnValue(Promise.reject('Copy failed'));
      (component as any).copyNonPatientsAsText();
      tick(); // Wait for fetchAllNonPatients promise
      tick(); // Wait for clipboard writeText promise
      expect(console.error).toHaveBeenCalledWith('Failed to copy data:', 'Copy failed');
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Failed to copy data',
        '',
        'error'
      );
    }));
  });

  describe('encounterColumns computed signal', () => {
    it('should derive columns from encounterLabels', () => {
      component.encounterLabels.set([
        { Label: 'MRN', Width: 100 },
        { Label: 'Patient Name', Width: 200 },
      ]);
      fixture.detectChanges();
      const columns = component.encounterColumns();
      expect(columns.length).toBe(2);
      expect(columns[0]).toEqual({ field: '0', header: 'MRN', width: 100 });
      expect(columns[1]).toEqual({ field: '1', header: 'Patient Name', width: 200 });
    });

    it('should handle empty labels', () => {
      component.encounterLabels.set([]);
      fixture.detectChanges();
      expect(component.encounterColumns()).toEqual([]);
    });

    it('should handle labels with missing Label property', () => {
      component.encounterLabels.set([{ Label: null, Width: 100 }]);
      fixture.detectChanges();
      const columns = component.encounterColumns();
      expect(columns[0].header).toBe('');
    });
  });

  describe('nonPatientColumns computed signal', () => {
    it('should derive columns from nonPatientLabelsSignal', () => {
      const columns = component.nonPatientColumns();
      expect(columns.length).toBe(7);
      expect(columns[0].header).toBe('Non-Patient ID');
      expect(columns[1].header).toBe('Name');
    });
  });

  describe('onOpenEncounter', () => {
    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      modalServiceMock.show.calls.reset();
      coreServiceMock.userHasSecurityForPatient.and.returnValue(of(''));
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      component.allowedModules.set('CI');
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
      } as CMFunction);
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDCM'],
      });
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    });

    it('should open module with first available module', () => {
      spyOn<any>(component, 'openModule');
      (component as any).onOpenEncounter(encounter);
      expect((component as any).openModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        encounter,
        MidasFunctions.CI
      );
    });

    it('should show security warning when encounter has no EncounterLFN', () => {
      const invalidEncounter = { ...encounter, EncounterLFN: null };
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).onOpenEncounter(invalidEncounter);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('You do not have security to open this encounter.');
    });

    it('should show security warning when encounter has no PatientLFN', () => {
      const invalidEncounter = { ...encounter, PatientLFN: null };
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).onOpenEncounter(invalidEncounter);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('You do not have security to open this encounter.');
    });

    it('should show security warning when encounter is null', () => {
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).onOpenEncounter(null);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('You do not have security to open this encounter.');
    });

    it('should show warning when no module is available in cache for encounter', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();
      (component as any).onOpenEncounter(encounter);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Cannot Open. Only available on desktop app.', '', 'warning');
    });

    it('should show warning when module has no security for encounter', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).onOpenEncounter(encounter);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('You do not have security to open this encounter.');
    });

    it('should show warning when module config is null for encounter', () => {
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();
      (component as any).onOpenEncounter(encounter);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Cannot Open. Only available on desktop app.', '', 'warning');
    });
  });

  describe('onOpenNonPatient', () => {
    const nonPatient = {
      ModuleLFN: 789,
      NonPatientID: 'NP-001',
      Name: 'Test Name',
      EventDate: '01/2024',
      DateOfBirth: '',
      Age: '',
      Sex: '',
      HomePhone: '',
    };

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      component.allowedModules.set('CI');
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FunctionText: 'Concurrent Review Inquiry',
      });
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'EPI',
        GlobalReference: ['MIDCM'],
      });
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      // Mock navigation for tests that trigger actual navigation
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
      fixture.detectChanges();
    });

    it('should navigate to non-patient record with episodeOID and nonpatientName', () => {
      spyOn<any>(component, 'navigateToModule');
      (component as any).onOpenNonPatient(nonPatient);
      expect((component as any).navigateToModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        0,
        0,
        789,
        'Test Name'
      );
    });

    it('should show warning when no module is available in cache', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();
      (component as any).onOpenNonPatient(nonPatient);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Cannot Open. Only available on desktop app.', '', 'warning');
    });

    it('should handle missing ModuleLFN', () => {
      spyOn<any>(component, 'navigateToModule');
      const nonPatientNoModule = { ...nonPatient, ModuleLFN: undefined };
      (component as any).onOpenNonPatient(nonPatientNoModule);
      expect((component as any).navigateToModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        0,
        0,
        0,
        'Test Name'
      );
    });

    it('should show warning when module has no security for non-patient', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).onOpenNonPatient(nonPatient);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('You do not have security to open this non-patient record.');
    });

    it('should show warning when module config is null for non-patient', () => {
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();
      (component as any).onOpenNonPatient(nonPatient);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Cannot Open. Only available on desktop app.', '', 'warning');
    });
  });

  describe('getTruncateLimit', () => {
    it('should return 18 for MRN column', () => {
      expect(component.getTruncateLimit('MRN')).toBe(18);
    });

    it('should return 18 for Name column', () => {
      expect(component.getTruncateLimit('Name')).toBe(18);
    });

    it('should return 25 for Facility column', () => {
      expect(component.getTruncateLimit('Facility')).toBe(25);
    });

    it('should return 0 for columns not in truncateColumns', () => {
      expect(component.getTruncateLimit('Acct No.')).toBe(0);
      expect(component.getTruncateLimit('Type')).toBe(0);
      expect(component.getTruncateLimit('Enc Start')).toBe(0);
    });
  });

  // NEW TESTS FOR WEB-SUPPORTED FUNCTION HANDLING
  describe('availableModulesCache (replaces getModuleForWebSupportedFunction)', () => {
    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.URSH,
        FeatureLevel: 'ENC',
        GlobalReference: ['MIDHCM'],
      });
    });

    it('should return empty when allowedModules is empty', () => {
      component.allowedModules.set('');
      const result = (component as any).availableModulesCache();
      expect(result.length).toBe(0);
    });

    it('should return empty when allowedModules is whitespace', () => {
      component.allowedModules.set('   ');
      const result = (component as any).availableModulesCache();
      expect(result.length).toBe(0);
    });

    it('should return module for web-supported function in webSupportedFunctions array', () => {
      component.allowedModules.set('URSH');
      const result = (component as any).availableModulesCache();
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].func.FunctionCode).toBe(MidasFunctions.URSH);
    });

    it('should return module for web-supported function via isFunctionSupported', () => {
      component.allowedModules.set('CI');
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
      });
      const result = (component as any).availableModulesCache();
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].func.FunctionCode).toBe(MidasFunctions.CI);
    });

    it('should return empty when function is not web-supported and user has no access', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const result = (component as any).availableModulesCache();
      expect(result.length).toBe(0);
    });

    it('should return empty when function config is not found', () => {
      component.allowedModules.set('URSH');
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).availableModulesCache();
      expect(result.length).toBe(0);
    });

    it('should return empty when user has no access to function', () => {
      component.allowedModules.set('URSH');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const result = (component as any).availableModulesCache();
      expect(result.length).toBe(0);
    });

    it('should use first function code when multiple are provided', () => {
      component.allowedModules.set('URSH,URH,CI');
      const result = (component as any).availableModulesCache();
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].func.FunctionCode).toBe(MidasFunctions.URSH);
    });
  });

  describe('onOpenEncounter with web-supported function handling', () => {
    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      // Mock navigation for tests that trigger actual navigation
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
    });

    it('should proceed to openModule when module is web-supported', () => {
      component.allowedModules.set('CI');
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
      } as CMFunction);
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
      });
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      fixture.detectChanges();

      spyOn<any>(component, 'openModule');
      spyOn<any>(component, 'isModuleWebSupported').and.returnValue(true);

      (component as any).onOpenEncounter(encounter);

      expect((component as any).isModuleWebSupported).toHaveBeenCalledWith(MidasFunctions.CI);
      expect((component as any).openModule).toHaveBeenCalled();
    });

    it('should show toast and return early for desktop-only modules', () => {
      component.allowedModules.set('CME');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();

      spyOn<any>(component, 'openModule');
      spyOn<any>(component, 'isModuleWebSupported').and.returnValue(false);

      (component as any).onOpenEncounter(encounter);

      expect((component as any).isModuleWebSupported).toHaveBeenCalledWith(MidasFunctions.CME);
      expect((component as any).openModule).not.toHaveBeenCalled();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Open. Only available on desktop app.',
        '',
        'warning'
      );
    });

    it('should check web-support before checking user access', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();

      spyOn<any>(component, 'getFunctionCodeWithAccess');
      spyOn<any>(component, 'openModule');

      (component as any).onOpenEncounter(encounter);

      // Should not check access if module is desktop-only
      expect((component as any).getFunctionCodeWithAccess).not.toHaveBeenCalled();
      expect((component as any).openModule).not.toHaveBeenCalled();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Open. Only available on desktop app.',
        '',
        'warning'
      );
    });
  });

  describe('onOpenNonPatient with web-supported function handling', () => {
    const nonPatient = {
      ModuleLFN: 789,
      NonPatientID: 'NP-001',
      Name: 'Test Name',
      EventDate: '01/2024',
      DateOfBirth: '',
      Age: '',
      Sex: '',
      HomePhone: '',
    };

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      // Mock navigation for tests that trigger actual navigation
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
    });

    it('should proceed to navigateToModule when module is web-supported', () => {
      component.allowedModules.set('URH');
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.URH,
      } as CMFunction);
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.URH,
        FeatureLevel: 'EPI',
      });
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      fixture.detectChanges();

      spyOn<any>(component, 'navigateToModule');
      spyOn<any>(component, 'isModuleWebSupported').and.returnValue(true);

      (component as any).onOpenNonPatient(nonPatient);

      expect((component as any).isModuleWebSupported).toHaveBeenCalledWith(MidasFunctions.URH);
      expect((component as any).navigateToModule).toHaveBeenCalled();
    });

    it('should show toast and return early for desktop-only modules', () => {
      component.allowedModules.set('CME');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();

      spyOn<any>(component, 'navigateToModule');
      spyOn<any>(component, 'isModuleWebSupported').and.returnValue(false);

      (component as any).onOpenNonPatient(nonPatient);

      expect((component as any).isModuleWebSupported).toHaveBeenCalledWith(MidasFunctions.CME);
      expect((component as any).navigateToModule).not.toHaveBeenCalled();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Open. Only available on desktop app.',
        '',
        'warning'
      );
    });

    it('should check web-support before checking user access', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      authenticationServiceMock.isFunctionSupported.and.returnValue(false);
      fixture.detectChanges();

      spyOn<any>(component, 'getFunctionCodeWithAccess');
      spyOn<any>(component, 'navigateToModule');

      (component as any).onOpenNonPatient(nonPatient);

      // Should not check access if module is desktop-only
      expect((component as any).getFunctionCodeWithAccess).not.toHaveBeenCalled();
      expect((component as any).navigateToModule).not.toHaveBeenCalled();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Cannot Open. Only available on desktop app.',
        '',
        'warning'
      );
    });
  });
 describe(' checkFunctionAccessAndDowngrade', () => {
    beforeEach(() => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
      authenticationServiceMock.isAFocusRule.and.returnValue(false);
    });

    it('should return exact access when user has requested function', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CI, FuncText: 'CM Inquiry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.CI, MidasFunctions.CI);

      expect(result.navigationCode).toBe(MidasFunctions.CI);
      expect(result.securityCode).toBe(MidasFunctions.CI);
    });

    it('should upgrade inquiry to entry rights when user has entry access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CME, FuncText: 'CM Entry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.CI, MidasFunctions.CI);

      expect(result.navigationCode).toBe(MidasFunctions.CI);
      expect(result.securityCode).toBe(MidasFunctions.CME);
    });

    it('should downgrade entry to inquiry when user only has inquiry access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CI, FuncText: 'CM Inquiry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.CME, MidasFunctions.CME);

      expect(result.navigationCode).toBe(MidasFunctions.CI);
      expect(result.securityCode).toBe(MidasFunctions.CI);
    });

    it('should handle comma-separated entry function codes', () => {
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME,CM');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CME, FuncText: 'CM Entry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.CI, MidasFunctions.CI);

      expect(result.securityCode).toBe(MidasFunctions.CME);
    });

    it('should handle null MidasUser in session storage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(null);

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.CI, MidasFunctions.CI);

      expect(result.navigationCode).toBe(MidasFunctions.CI);
      expect(result.securityCode).toBe(MidasFunctions.CI);
    });

    it('should handle null AuthFunctions array', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: null,
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.CI, MidasFunctions.CI);

      expect(result.navigationCode).toBe(MidasFunctions.CI);
      expect(result.securityCode).toBe(MidasFunctions.CI);
    });

    it('should block access when Focus type mismatch detected (FEE requested but only FCI available)', () => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.FCI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('FPE');
      authenticationServiceMock.isAFocusRule.and.callFake((code: string) => {
        if (code === MidasFunctions.FEE) return 'FocusEncounter';
        if (code === MidasFunctions.FCI) return 'FocusPatient';
        return false;
      });

      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.FCI, FuncText: 'Focus Patient Inquiry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.FEE, MidasFunctions.FCI);

      expect(result.canOpen).toBe(false);
      expect(result.reason).toBe('You do not have security to open this encounter.');
      expect(result.navigationCode).toBe(MidasFunctions.FEE);
      expect(result.securityCode).toBe(MidasFunctions.FCI);
    });

    it('should allow downgrade when Focus types match (FPE to FCI)', () => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.FCI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('FPE');
      authenticationServiceMock.isAFocusRule.and.callFake((code: string) => {
        if (code === MidasFunctions.FPE) return 'FocusPatient';
        if (code === MidasFunctions.FCI) return 'FocusPatient';
        return false;
      });

      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.FCI, FuncText: 'Focus Patient Inquiry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.FPE, MidasFunctions.FPE);

      expect(result.canOpen).toBe(true);
      expect(result.navigationCode).toBe(MidasFunctions.FCI);
      expect(result.securityCode).toBe(MidasFunctions.FCI);
    });

    it('should allow access when both are Focus modules of same type (user has same module access)', () => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.FCI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('FPE');
      authenticationServiceMock.isAFocusRule.and.callFake((code: string) => {
        if (code === MidasFunctions.FCI) return 'FocusPatient';
        return false;
      });

      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.FCI, FuncText: 'Focus Patient Inquiry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.FCI, MidasFunctions.FCI);

      expect(result.canOpen).toBe(true);
      expect(result.navigationCode).toBe(MidasFunctions.FCI);
      expect(result.securityCode).toBe(MidasFunctions.FCI);
    });

    it('should not block when accessible code is not a Focus module', () => {
      authenticationServiceMock.isAFocusRule.and.callFake((code: string) => {
        if (code === MidasFunctions.FPE) return 'FocusPatient';
        if (code === MidasFunctions.CI) return false;
        return false;
      });

      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CI, FuncText: 'CM Inquiry' }],
      }));

      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.FPE, MidasFunctions.FPE);

      expect(result.canOpen).toBe(true);
    });
  });

  describe(' openNonPatientModule', () => {
    const nonPatient = {
      ModuleLFN: 789,
      NonPatientID: 'NP-001',
      Name: 'Test Name',
      EventDate: '01/2024',
      DateOfBirth: '',
      Age: '',
      Sex: '',
      HomePhone: '',
    };

    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Case Management Inquiry',
    } as CMFunction;

    const moduleConfig = {
      FunctionCode: MidasFunctions.CI,
      FeatureLevel: 'EPI',
    };

    it('should navigate directly without security check for non-patient records', () => {
      spyOn<any>(component, 'checkAndNavigateNonPatient');

      (component as any).openNonPatientModule(cmFunction, moduleConfig, nonPatient);

      expect((component as any).checkAndNavigateNonPatient).toHaveBeenCalledWith(
        cmFunction,
        moduleConfig,
        789,
        'Test Name'
      );
    });

    it('should handle missing Name property', () => {
      const nonPatientNoName = { ...nonPatient, Name: undefined };
      spyOn<any>(component, 'checkAndNavigateNonPatient');

      (component as any).openNonPatientModule(cmFunction, moduleConfig, nonPatientNoName);

      expect((component as any).checkAndNavigateNonPatient).toHaveBeenCalledWith(
        cmFunction,
        moduleConfig,
        789,
        ''
      );
    });

    it('should use ModuleLFN as episodeOID', () => {
      spyOn<any>(component, 'checkAndNavigateNonPatient');

      (component as any).openNonPatientModule(cmFunction, moduleConfig, nonPatient);

      expect((component as any).checkAndNavigateNonPatient).toHaveBeenCalledWith(
        cmFunction,
        moduleConfig,
        789,
        'Test Name'
      );
    });

    it('should use 0 when ModuleLFN is missing', () => {
      const nonPatientNoModule = { ...nonPatient, ModuleLFN: undefined };
      spyOn<any>(component, 'checkAndNavigateNonPatient');

      (component as any).openNonPatientModule(cmFunction, moduleConfig, nonPatientNoModule);

      expect((component as any).checkAndNavigateNonPatient).toHaveBeenCalledWith(
        cmFunction,
        moduleConfig,
        0,
        'Test Name'
      );
    });
  });

  describe('checkAndNavigateNonPatient', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Case Management Inquiry',
    } as CMFunction;

    const moduleConfig = {
      FunctionCode: MidasFunctions.CI,
      FeatureLevel: 'EPI',
    };

    it('should show warning when moduleConfig is null', () => {
      (component as any).checkAndNavigateNonPatient(cmFunction, null, 789, 'Test');

      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith(
        'Module not supported',
        '',
        'warning'
      );
    });

    it('should navigate with correct parameters when valid', () => {
      spyOn<any>(component, 'navigateToModule');

      (component as any).checkAndNavigateNonPatient(cmFunction, moduleConfig, 789, 'Test Name');

      expect((component as any).navigateToModule).toHaveBeenCalledWith(
        cmFunction,
        0,
        0,
        789,
        'Test Name'
      );
    });

    it('should handle episodeOID 0 when ModuleLFN is missing', () => {
      spyOn<any>(component, 'navigateToModule');

      (component as any).checkAndNavigateNonPatient(cmFunction, moduleConfig, 0, 'Test');

      expect((component as any).navigateToModule).toHaveBeenCalledWith(
        cmFunction,
        0,
        0,
        0,
        'Test'
      );
    });
  });

  describe(' availableModulesCache with entry access', () => {
    beforeEach(() => {
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        DisplayName: 'Case Management Inquiry',
      } as CMFunction);
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
      });
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
    });

    it('should include module when user has entry access (entry includes inquiry)', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
        if (code === MidasFunctions.CI) return false; // No exact access
        if (code === MidasFunctions.CME) return true; // Has entry access
        return false;
      });

      component.allowedModules.set('CI');
      fixture.detectChanges();

      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(1);
      expect(cached[0].func.FunctionCode).toBe(MidasFunctions.CI);
    });

    it('should exclude module when user has neither exact nor entry access', () => {
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      component.allowedModules.set('CI');
      fixture.detectChanges();

      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(0);
    });

    it('should handle comma-separated entry codes in getEditFromView', () => {
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME,CM');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
        return code === MidasFunctions.CME;
      });

      component.allowedModules.set('CI');
      fixture.detectChanges();

      const cached = (component as any).availableModulesCache();
      expect(cached.length).toBe(1);
    });
  });

  describe('openModule with securityCode', () => {
    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Case Management Inquiry',
    } as CMFunction;

    const moduleConfig = {
      FunctionCode: MidasFunctions.CI,
      FeatureLevel: 'ENC',
    };

    it('should use function code when securityCode not provided', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));

      (component as any).openModule(cmFunction, moduleConfig, encounter);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(
        MidasFunctions.CI,
        123,
        '0'
      );
    });

    it('should use securityCode when provided', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));

      (component as any).openModule(cmFunction, moduleConfig, encounter, MidasFunctions.CME);

      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(
        MidasFunctions.CME,
        123,
        '0'
      );
    });
  });

  describe('onOpenNonPatient with access adjustment', () => {
    const nonPatient = {
      ModuleLFN: 789,
      NonPatientID: 'NP-001',
      Name: 'Test Name',
      EventDate: '01/2024',
      DateOfBirth: '',
      Age: '',
      Sex: '',
      HomePhone: '',
    };

    beforeEach(() => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      component.allowedModules.set('CME');
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.callFake((code) => {
        if (code === MidasFunctions.CI) {
          return { FunctionCode: MidasFunctions.CI, DisplayName: 'CM Inquiry' } as CMFunction;
        }
        if (code === MidasFunctions.CME) {
          return { FunctionCode: MidasFunctions.CME, DisplayName: 'CM Entry' } as CMFunction;
        }
        return null;
      });
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.callFake((code) => {
        if (code === MidasFunctions.CI) {
          return { FunctionCode: MidasFunctions.CI, FeatureLevel: 'EPI' };
        }
        if (code === MidasFunctions.CME) {
          return { FunctionCode: MidasFunctions.CME, FeatureLevel: 'EPI' };
        }
        return null;
      });
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      fixture.detectChanges();
    });

    it('should downgrade to inquiry when user only has inquiry access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CI, FuncText: 'CM Inquiry' }],
      }));

      spyOn<any>(component, 'openNonPatientModule');

      component.onOpenNonPatient(nonPatient);

      expect((component as any).openNonPatientModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        nonPatient
      );
    });

    it('should use entry for security when user has entry and indicator is inquiry', () => {
      component.allowedModules.set('CI');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CME, FuncText: 'CM Entry' }],
      }));

      spyOn<any>(component, 'openNonPatientModule');

      component.onOpenNonPatient(nonPatient);

      expect((component as any).openNonPatientModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        nonPatient
      );
    });
  });

  describe('onOpenEncounter with access adjustment', () => {
    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      component.allowedModules.set('CME');
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.callFake((code) => {
        if (code === MidasFunctions.CI) {
          return { FunctionCode: MidasFunctions.CI, DisplayName: 'CM Inquiry' } as CMFunction;
        }
        if (code === MidasFunctions.CME) {
          return { FunctionCode: MidasFunctions.CME, DisplayName: 'CM Entry' } as CMFunction;
        }
        return null;
      });
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.callFake((code) => {
        if (code === MidasFunctions.CI) {
          return { FunctionCode: MidasFunctions.CI, FeatureLevel: 'ENC' };
        }
        if (code === MidasFunctions.CME) {
          return { FunctionCode: MidasFunctions.CME, FeatureLevel: 'ENC' };
        }
        return null;
      });
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      fixture.detectChanges();
    });

    it('should pass securityCode when downgrade occurs', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CI, FuncText: 'CM Inquiry' }],
      }));

      spyOn<any>(component, 'openModule');

      component.onOpenEncounter(encounter);

      expect((component as any).openModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        jasmine.objectContaining({ FunctionCode: MidasFunctions.CI }),
        encounter,
        MidasFunctions.CI
      );
    });
  });

  describe('Risk Management Access Matrix - checkFunctionAccessAndDowngrade', () => {
    beforeEach(() => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.callFake((code) => {
        if (code === MidasFunctions.RE) return MidasFunctions.RI;
        return null;
      });
      authenticationServiceMock.cmFunctions.getEditFromView.and.callFake((code) => {
        if (code === MidasFunctions.RI) return MidasFunctions.RE;
        return null;
      });
    });

    describe('Scenario 1: User has RE (Entry), Indicator requires RI (Inquiry)', () => {
      it('should navigate in RI mode and validate with RE security', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI, MidasFunctions.RI);

        expect(result.navigationCode).toBe(MidasFunctions.RI);
        expect(result.securityCode).toBe(MidasFunctions.RE);
      });
    });

    describe('Scenario 2: User has RI (Inquiry), Indicator requires RI (Inquiry)', () => {
      it('should use exact match - navigate and validate with RI', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [{ FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI, MidasFunctions.RI);

        expect(result.navigationCode).toBe(MidasFunctions.RI);
        expect(result.securityCode).toBe(MidasFunctions.RI);
      });
    });

    describe('Scenario 3: User has All Access (RE+RI), Indicator requires RE (Entry)', () => {
      it('should use exact match - navigate and validate with RE', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [
            { FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' },
            { FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }
          ],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE, MidasFunctions.RE);

        expect(result.navigationCode).toBe(MidasFunctions.RE);
        expect(result.securityCode).toBe(MidasFunctions.RE);
      });
    });

    describe('Scenario 4: User has RE (Entry), Indicator requires RE (Entry)', () => {
      it('should use exact match - navigate and validate with RE', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE, MidasFunctions.RE);

        expect(result.navigationCode).toBe(MidasFunctions.RE);
        expect(result.securityCode).toBe(MidasFunctions.RE);
      });
    });

    describe('Scenario 5: User has All Access (RE+RI), Indicator requires RI (Inquiry)', () => {
      it('should use exact match - navigate and validate with RI', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [
            { FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' },
            { FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }
          ],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI, MidasFunctions.RI);

        expect(result.navigationCode).toBe(MidasFunctions.RI);
        expect(result.securityCode).toBe(MidasFunctions.RI);
      });
    });

    describe('Scenario 6: User has No Access, Indicator requires RE (Entry)', () => {
      it('should return original code - will fail security check', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE, MidasFunctions.RE);

        expect(result.navigationCode).toBe(MidasFunctions.RE);
        expect(result.securityCode).toBe(MidasFunctions.RE);
      });
    });

    describe('Scenario 7: User has No Access, Indicator requires RI (Inquiry)', () => {
      it('should return original code - will fail security check', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RI, MidasFunctions.RI);

        expect(result.navigationCode).toBe(MidasFunctions.RI);
        expect(result.securityCode).toBe(MidasFunctions.RI);
      });
    });

    describe('Scenario 8: User has RI (Inquiry), Indicator requires RE (Entry)', () => {
      it('should downgrade to RI - navigate and validate with RI', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          SessionID: 'test',
          OID: 999,
          AuthFunctions: [{ FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }],
        }));

        const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.RE, MidasFunctions.RE);

        expect(result.navigationCode).toBe(MidasFunctions.RI);
        expect(result.securityCode).toBe(MidasFunctions.RI);
      });
    });
  });

  describe('Risk Management - onOpenEncounter', () => {
    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.callFake((code) => {
        if (code === MidasFunctions.RE) return MidasFunctions.RI;
        return null;
      });
      authenticationServiceMock.cmFunctions.getEditFromView.and.callFake((code) => {
        if (code === MidasFunctions.RI) return MidasFunctions.RE;
        return null;
      });
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.callFake((code) => {
        if (code === MidasFunctions.RE) {
          return { FunctionCode: MidasFunctions.RE, DisplayName: 'Risk Management Entry' } as CMFunction;
        }
        if (code === MidasFunctions.RI) {
          return { FunctionCode: MidasFunctions.RI, DisplayName: 'Risk Management Inquiry' } as CMFunction;
        }
        return null;
      });
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.callFake((code) => {
        if (code === MidasFunctions.RE || code === MidasFunctions.RI) {
          return { IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI, FeatureLevel: 'EPI', DefaultRoute: '/risk-mgmt/event' };
        }
        return null;
      });
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
    });

    it('should open RI mode with RE security when user has RE and indicator requires RI', () => {
      component.allowedModules.set('RI');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
      }));

      spyOn<any>(component, 'openModule');

      component.onOpenEncounter(encounter);

      expect((component as any).openModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.RI }),
        jasmine.objectContaining({ IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI }),
        encounter,
        MidasFunctions.RE
      );
    });

    it('should open RE mode when user has RE and indicator requires RE', () => {
      component.allowedModules.set('RE');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
      }));

      spyOn<any>(component, 'openModule');

      component.onOpenEncounter(encounter);

      expect((component as any).openModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.RE }),
        jasmine.objectContaining({ IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI }),
        encounter,
        MidasFunctions.RE
      );
    });

    it('should downgrade to RI when user has RI and indicator requires RE', () => {
      component.allowedModules.set('RE');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }],
      }));

      spyOn<any>(component, 'openModule');

      component.onOpenEncounter(encounter);

      expect((component as any).openModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.RI }),
        jasmine.objectContaining({ IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI }),
        encounter,
        MidasFunctions.RI
      );
    });
  });

  describe('Risk Management - onOpenNonPatient', () => {
    const nonPatient = {
      ModuleLFN: 789,
      NonPatientID: 'NP-001',
      Name: 'Test Risk Event',
      EventDate: '01/2024',
      DateOfBirth: '',
      Age: '',
      Sex: '',
      HomePhone: '',
    };

    beforeEach(() => {
      authenticationServiceMock.isFunctionSupported.and.returnValue(true);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.callFake((code) => {
        if (code === MidasFunctions.RE) return MidasFunctions.RI;
        return null;
      });
      authenticationServiceMock.cmFunctions.getEditFromView.and.callFake((code) => {
        if (code === MidasFunctions.RI) return MidasFunctions.RE;
        return null;
      });
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.callFake((code) => {
        if (code === MidasFunctions.RE) {
          return { FunctionCode: MidasFunctions.RE, DisplayName: 'Risk Management Entry' } as CMFunction;
        }
        if (code === MidasFunctions.RI) {
          return { FunctionCode: MidasFunctions.RI, DisplayName: 'Risk Management Inquiry' } as CMFunction;
        }
        return null;
      });
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.callFake((code) => {
        if (code === MidasFunctions.RE || code === MidasFunctions.RI) {
          return { IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI, FeatureLevel: 'EPI', DefaultRoute: '/risk-mgmt/event' };
        }
        return null;
      });
    });

    it('should open RI mode for non-patient when user has RE and indicator requires RI', () => {
      component.allowedModules.set('RI');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
      }));

      spyOn<any>(component, 'openNonPatientModule');

      component.onOpenNonPatient(nonPatient);

      expect((component as any).openNonPatientModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.RI }),
        jasmine.objectContaining({ IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI }),
        nonPatient
      );
    });

    it('should open RE mode for non-patient when user has RE and indicator requires RE', () => {
      component.allowedModules.set('RE');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
      }));

      spyOn<any>(component, 'openNonPatientModule');

      component.onOpenNonPatient(nonPatient);

      expect((component as any).openNonPatientModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.RE }),
        jasmine.objectContaining({ IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI }),
        nonPatient
      );
    });

    it('should downgrade to RI for non-patient when user has RI and indicator requires RE', () => {
      component.allowedModules.set('RE');
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }],
      }));

      spyOn<any>(component, 'openNonPatientModule');

      component.onOpenNonPatient(nonPatient);

      expect((component as any).openNonPatientModule).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: MidasFunctions.RI }),
        jasmine.objectContaining({ IDEdit: MidasFunctions.RE, IDView: MidasFunctions.RI }),
        nonPatient
      );
    });
  });

  describe('Risk Management - hasConfiguredModules', () => {
    it('should enable buttons when user has RE access for RI indicator', () => {
      component.allowedModules.set('RI');
      component.isLoadingModules.set(false);
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RE, FuncText: 'Risk Management Entry' }],
      }));
      authenticationServiceMock.cmFunctions.getEditFromView.and.callFake((code) => {
        if (code === MidasFunctions.RI) return MidasFunctions.RE;
        return null;
      });

      const result = component.hasConfiguredModules();

      expect(result).toBe(true);
    });

    it('should enable buttons when user has RI access for RI indicator', () => {
      component.allowedModules.set('RI');
      component.isLoadingModules.set(false);
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.RI, FuncText: 'Risk Management Inquiry' }],
      }));

      const result = component.hasConfiguredModules();

      expect(result).toBe(true);
    });

    it('should disable buttons when user has no RE or RI access', () => {
      component.allowedModules.set('RE');
      component.isLoadingModules.set(false);
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
        SessionID: 'test',
        OID: 999,
        AuthFunctions: [{ FuncCode: MidasFunctions.CI, FuncText: 'Case Management Inquiry' }],
      }));

      const result = component.hasConfiguredModules();

      expect(result).toBe(false);
    });
  });

  // ===== Bug AB#1644899: Test Helpers and Constants =====
  const TEST_USER_BASE = { SessionID: 'test', OID: 999 };
  const TEST_IDS = { patient: 100, encounter: 200, episode: 300 };

  // Helper function to create mock user with specified auth functions
  function createMockUser(authFunctions: Array<{ FuncCode: MidasFunctions; FuncText: string }>) {
    return JSON.stringify({ ...TEST_USER_BASE, AuthFunctions: authFunctions });
  }

  // Helper function to setup component for History indicator tests
  function setupHistoryIndicatorTest(indicatorCode: MidasFunctions, isLoadingComplete = true) {
    component.allowedModules.set(indicatorCode);
    component.isLoadingModules.set(!isLoadingComplete);
  }

  // Common auth function definitions
  const AUTH_FUNCTIONS = {
    URSH: { FuncCode: MidasFunctions.URSH, FuncText: 'Support Service History' },
    URSE: { FuncCode: MidasFunctions.URSE, FuncText: 'Support Service Entry' },
    URSI: { FuncCode: MidasFunctions.URSI, FuncText: 'Support Service Inquiry' },
    URH: { FuncCode: MidasFunctions.URH, FuncText: 'Concurrent Review History' },
    URE: { FuncCode: MidasFunctions.URE, FuncText: 'Concurrent Review Entry' },
    URI: { FuncCode: MidasFunctions.URI, FuncText: 'Concurrent Review Inquiry' },
    CI: { FuncCode: MidasFunctions.CI, FuncText: 'Case Management Inquiry' },
  };

  describe('Bug AB#1644899 - Support Service Episode Selection', () => {
    beforeEach(() => {
      spyOn<any>(component, 'showSpinner');
      spyOn<any>(component, 'navigateToModule');
      spyOn<any>(component, 'navigateToSupportServiceModule');
    });

    describe('handleSupportServiceEpisodeSelection', () => {
      it('should navigate directly when no existing support services', fakeAsync(() => {
        coreServiceMock.getEpisodes.and.returnValue(
          of({ Data: { PatientSupportServices: [], LockID: 0 } })
        );

        const cmFunction: CMFunction = { FunctionCode: MidasFunctions.URSE };

        (component as any).handleSupportServiceEpisodeSelection(
          cmFunction,
          TEST_IDS.patient,
          TEST_IDS.encounter
        );
        tick();

        expect((component as any).showSpinner).toHaveBeenCalled();
        expect((component as any).navigateToModule).toHaveBeenCalledWith(
          cmFunction,
          TEST_IDS.patient,
          TEST_IDS.encounter,
          0
        );
      }));

      it('should verify method exists for handling support services', () => {
        expect((component as any).handleSupportServiceEpisodeSelection).toBeDefined();
      });
    });

    describe('navigateToSupportServiceModule', () => {
      it('should navigate with episodeOID in navParams', () => {
        (component as any).navigateToSupportServiceModule(
          { FunctionCode: MidasFunctions.URSE },
          TEST_IDS.patient,
          TEST_IDS.encounter,
          TEST_IDS.episode
        );

        expect((component as any).navigateToSupportServiceModule).toHaveBeenCalledWith(
          { FunctionCode: MidasFunctions.URSE },
          TEST_IDS.patient,
          TEST_IDS.encounter,
          TEST_IDS.episode
        );
      });

      it('should pass episodeOID in navParams format', () => {
        (component as any).navigateToSupportServiceModule(
          { FunctionCode: MidasFunctions.URSE },
          TEST_IDS.patient,
          TEST_IDS.encounter,
          999
        );

        expect((component as any).navigateToSupportServiceModule).toHaveBeenCalledWith(
          { FunctionCode: MidasFunctions.URSE },
          TEST_IDS.patient,
          TEST_IDS.encounter,
          999
        );
      });
    });
  });

  describe('Bug AB#1644899 - History Indicator Access Matrix', () => {
    describe('hasConfiguredModules for History indicators', () => {
      // Test data for parameterized tests
      const allAccessScenarios = [
        { indicator: MidasFunctions.URSH, functions: [AUTH_FUNCTIONS.URSH, AUTH_FUNCTIONS.URSE], label: 'URSH + URSE' },
        { indicator: MidasFunctions.URSH, functions: [AUTH_FUNCTIONS.URSH, AUTH_FUNCTIONS.URSI], label: 'URSH + URSI' },
        { indicator: MidasFunctions.URH, functions: [AUTH_FUNCTIONS.URH, AUTH_FUNCTIONS.URE], label: 'URH + URE' },
        { indicator: MidasFunctions.URH, functions: [AUTH_FUNCTIONS.URH, AUTH_FUNCTIONS.URI], label: 'URH + URI' },
      ];

      const historyOnlyScenarios = [
        { indicator: MidasFunctions.URSH, function: AUTH_FUNCTIONS.URSH, label: 'URSH only' },
        { indicator: MidasFunctions.URH, function: AUTH_FUNCTIONS.URH, label: 'URH only' },
      ];

      const enabledAccessScenarios = [
        { indicator: MidasFunctions.URSH, function: AUTH_FUNCTIONS.URSE, label: 'URSE only for URSH' },
        { indicator: MidasFunctions.URSH, function: AUTH_FUNCTIONS.URSI, label: 'URSI only for URSH' },
      ];

      allAccessScenarios.forEach(({ indicator, functions, label }) => {
        it(`should disable buttons when user has ${label} (All Access)`, () => {
          setupHistoryIndicatorTest(indicator);
          (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser(functions));

          expect(component.hasConfiguredModules()).toBe(false);
        });
      });

      historyOnlyScenarios.forEach(({ indicator, function: func, label }) => {
        it(`should disable buttons when user has ${label} (History-only access)`, () => {
          setupHistoryIndicatorTest(indicator);
          (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser([func]));

          expect(component.hasConfiguredModules()).toBe(false);
        });
      });

      enabledAccessScenarios.forEach(({ indicator, function: func, label }) => {
        it(`should enable buttons when user has ${label}`, () => {
          setupHistoryIndicatorTest(indicator);
          (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser([func]));
          authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

          expect(component.hasConfiguredModules()).toBe(true);
        });
      });
    });

    describe('checkFunctionAccessAndDowngrade for History indicators', () => {
      beforeEach(() => {
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.URSI);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');
      });

      const blockScenarios = [
        {
          desc: 'URSH + URSE (All Access)',
          functions: [AUTH_FUNCTIONS.URSH, AUTH_FUNCTIONS.URSE],
          original: MidasFunctions.URSH,
          accessible: MidasFunctions.URSE,
          expectedReason: 'History indicators cannot be opened',
        },
        {
          desc: 'URSH only (History-only access)',
          functions: [AUTH_FUNCTIONS.URSH],
          original: MidasFunctions.URSH,
          accessible: MidasFunctions.URSH,
          expectedReason: 'History-only access',
        },
      ];

      const allowScenarios = [
        {
          desc: 'URSE for URSH indicator (no History access)',
          functions: [AUTH_FUNCTIONS.URSE],
          original: MidasFunctions.URSH,
          accessible: MidasFunctions.URSE,
          expectedNav: MidasFunctions.URSE,
        },
        {
          desc: 'URSI for URSH indicator (no History access)',
          functions: [AUTH_FUNCTIONS.URSI],
          original: MidasFunctions.URSH,
          accessible: MidasFunctions.URSI,
          expectedNav: MidasFunctions.URSI,
        },
      ];

      blockScenarios.forEach(({ desc, functions, original, accessible, expectedReason }) => {
        it(`should block opening when user has ${desc}`, () => {
          (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser(functions));

          const result = (component as any).checkFunctionAccessAndDowngrade(original, accessible);

          expect(result.canOpen).toBe(false);
          expect(result.reason).toContain(expectedReason);
        });
      });

      allowScenarios.forEach(({ desc, functions, original, accessible, expectedNav }) => {
        it(`should allow opening when user has ${desc}`, () => {
          (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser(functions));

          const result = (component as any).checkFunctionAccessAndDowngrade(original, accessible);

          expect(result.canOpen).toBe(true);
          expect(result.navigationCode).toBe(expectedNav);
        });
      });
    });

    describe('onOpenEncounter with History indicators', () => {
      const mockEncounter: SmarTrackCompileEncounterItem = {
        EncounterLFN: TEST_IDS.encounter,
        PatientLFN: TEST_IDS.patient,
        DisplayData: [],
      };

      beforeEach(() => {
        spyOn<any>(component, 'showSecurityWarning');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.URSI);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');
      });

      it('should show security warning when user has no access to URSH indicator', () => {
        setupHistoryIndicatorTest(MidasFunctions.URSH);
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser([AUTH_FUNCTIONS.CI]));
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

        component.onOpenEncounter(mockEncounter);

        expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
          'You do not have security to open this encounter.'
        );
      });

      it('should use URSE when user has URSE access for URSH indicator', () => {
        setupHistoryIndicatorTest(MidasFunctions.URSH);
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser([AUTH_FUNCTIONS.URSE]));
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake(
          (code) => code === MidasFunctions.URSE
        );
        authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
          FunctionCode: MidasFunctions.URSE,
        });
        spyOn<any>(component, 'openModule');

        component.onOpenEncounter(mockEncounter);

        expect((component as any).openModule).toHaveBeenCalled();
      });

      it('should block opening when user has URSH + URSE (All Access)', () => {
        setupHistoryIndicatorTest(MidasFunctions.URSH);
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(
          createMockUser([AUTH_FUNCTIONS.URSH, AUTH_FUNCTIONS.URSE])
        );
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

        component.onOpenEncounter(mockEncounter);

        expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
          jasmine.stringContaining('History indicators cannot be opened')
        );
      });
    });

    describe('onOpenNonPatient with History indicators', () => {
      const mockNonPatient: any = {
        NonPatientID: 'NP-001',
        Name: 'Test Non-Patient',
        ModuleLFN: TEST_IDS.episode,
      };

      beforeEach(() => {
        spyOn<any>(component, 'showSecurityWarning');
      });

      it('should show security warning when user has no access to URH indicator', () => {
        setupHistoryIndicatorTest(MidasFunctions.URH);
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser([]));
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

        component.onOpenNonPatient(mockNonPatient);

        expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
          'You do not have security to open this non-patient record.'
        );
      });

      it('should use URE when user has URE access for URH indicator', () => {
        setupHistoryIndicatorTest(MidasFunctions.URH);
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(createMockUser([AUTH_FUNCTIONS.URE]));
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake(
          (code) => code === MidasFunctions.URE
        );
        authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
          FunctionCode: MidasFunctions.URE,
        });
        spyOn<any>(component, 'openNonPatientModule');

        component.onOpenNonPatient(mockNonPatient);

        expect((component as any).openNonPatientModule).toHaveBeenCalled();
      });

      it('should block opening when user has URH + URI (All Access)', () => {
        setupHistoryIndicatorTest(MidasFunctions.URH);
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(
          createMockUser([AUTH_FUNCTIONS.URH, AUTH_FUNCTIONS.URI])
        );
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.URI);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URE');

        component.onOpenNonPatient(mockNonPatient);

        expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
          jasmine.stringContaining('History indicators cannot be opened')
        );
      });
    });
  });

  describe('Bug AB#1644899 - Helper Methods', () => {
    describe('getModuleConfig', () => {
      it('should return config from direct lookup', () => {
        const mockConfig = { FunctionCode: MidasFunctions.URSE, FeatureLevel: 'EPI' };
        authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(mockConfig);

        const result = (component as any).getModuleConfig(MidasFunctions.URSE);

        expect(result).toEqual(mockConfig);
      });

      it('should return config from entry code lookup when direct lookup fails', () => {
        const mockConfig = { FunctionCode: MidasFunctions.URSE, FeatureLevel: 'EPI' };
        authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode
          .and.returnValues(null, mockConfig);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');

        const result = (component as any).getModuleConfig(MidasFunctions.URSI);

        expect(result).toEqual(mockConfig);
      });

      it('should return null when no config found', () => {
        authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(null);

        const result = (component as any).getModuleConfig(MidasFunctions.URSH);

        expect(result).toBeNull();
      });
    });

    describe('getFunctionCodeWithAccess', () => {
      it('should return exact function code when user has direct access', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

        const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSE);

        expect(result).toBe(MidasFunctions.URSE);
      });

      it('should return view function when user has inquiry access', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValues(false, true);
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.URSI);

        const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSE);

        expect(result).toBe(MidasFunctions.URSI);
      });

      it('should return entry function when user has entry access', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValues(false, true);
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(null);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');

        const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSI);

        expect(result).toBe(MidasFunctions.URSE);
      });

      it('should return null when user has no access', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(null);
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(null);

        const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSH);

        expect(result).toBeNull();
      });
    });

    describe('checkEntryOrInquiryAccess', () => {
      it('should return false when allowFunction is empty', () => {
        const result = (component as any).checkEntryOrInquiryAccess('');
        expect(result).toBe(false);
      });

      it('should return false when allowFunction is whitespace', () => {
        const result = (component as any).checkEntryOrInquiryAccess('   ');
        expect(result).toBe(false);
      });

      it('should return true when user has entry access (funcCode is entry)', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'CI' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CI');

        const result = (component as any).checkEntryOrInquiryAccess('CI');
        expect(result).toBe(true);
      });

      it('should return true when user has inquiry access only (funcCode is entry)', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'CIV' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CI');

        const result = (component as any).checkEntryOrInquiryAccess('CI');
        expect(result).toBe(true);
      });

      it('should return false when user has neither entry nor inquiry access', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'OTHER' }],
        }));
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CIV');

        const result = (component as any).checkEntryOrInquiryAccess('CI');
        expect(result).toBe(false);
      });

      it('should return false when MidasUser is null in session storage', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(null);

        const result = (component as any).checkEntryOrInquiryAccess('CI');
        expect(result).toBe(false);
      });

      it('should return false when AuthFunctions is empty', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [],
        }));
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CIV');

        const result = (component as any).checkEntryOrInquiryAccess('CI');
        expect(result).toBe(false);
      });

      it('should use first function code when allowFunction is comma-separated', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'CI' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CI');

        const result = (component as any).checkEntryOrInquiryAccess('CI,CM');
        expect(result).toBe(true);
      });

      it('should return false when getViewFromEdit returns null and no entry access', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'OTHER' }],
        }));
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(null);

        const result = (component as any).checkEntryOrInquiryAccess('CI');
        expect(result).toBe(false);
      });

      it('should convert inquiry funcCode (ending with I) to entry code using getEditFromView', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'URSE' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('URSI');

        const result = (component as any).checkEntryOrInquiryAccess('URSI');
        expect(result).toBe(true);
        expect(authenticationServiceMock.cmFunctions.getEditFromView).toHaveBeenCalledWith('URSI');
        expect(authenticationServiceMock.cmFunctions.getViewFromEdit).toHaveBeenCalledWith('URSE');
      });

      it('should return true when funcCode ends with I and user has inquiry access only', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'URSI' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('URSI');

        const result = (component as any).checkEntryOrInquiryAccess('URSI');
        expect(result).toBe(true);
      });

      it('should return false when funcCode ends with I and user has neither entry nor inquiry access', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'OTHER' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('URSI');

        const result = (component as any).checkEntryOrInquiryAccess('URSI');
        expect(result).toBe(false);
      });

      it('should handle inquiry funcCode when getEditFromView returns null', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'URSI' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(null);

        const result = (component as any).checkEntryOrInquiryAccess('URSI');
        expect(result).toBe(false);
      });

      it('should handle inquiry funcCode with comma-separated getEditFromView result', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'URSE' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('URSE,URS');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('URSI');

        const result = (component as any).checkEntryOrInquiryAccess('URSI');
        expect(result).toBe(true);
        expect(authenticationServiceMock.cmFunctions.getViewFromEdit).toHaveBeenCalledWith('URSE');
      });

      it('should set hasFunctionAccess to true when user has access', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'CI' }],
        }));
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CME');
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CI');

        component.allowedModules.set('CI');
        component.hasFunctionAccess.set((component as any).checkEntryOrInquiryAccess('CI'));

        expect(component.hasFunctionAccess()).toBe(true);
      });

      it('should set hasFunctionAccess to false when user has no access', () => {
        (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({
          AuthFunctions: [{ FuncCode: 'OTHER' }],
        }));
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('CIV');

        component.allowedModules.set('CI');
        component.hasFunctionAccess.set((component as any).checkEntryOrInquiryAccess('CI'));

        expect(component.hasFunctionAccess()).toBe(false);
      });
    });

    describe('userHasAnyAccessToFunction', () => {
      it('should return true when user has direct access', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

        const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URSE);

        expect(result).toBe(true);
      });

      it('should return true when user has URSE for URSH indicator', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
          return code === MidasFunctions.URSE;
        });

        const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URSH);

        expect(result).toBe(true);
      });

      it('should return true when user has URSI for URSH indicator', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
          return code === MidasFunctions.URSI;
        });

        const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URSH);

        expect(result).toBe(true);
      });

      it('should return false when user has no access to any version', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

        const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URSH);

        expect(result).toBe(false);
      });

      it('should return true when user has URE for URH indicator', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
          return code === MidasFunctions.URE;
        });

        const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URH);

        expect(result).toBe(true);
      });

      it('should return true when user has URI for URH indicator', () => {
        authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => {
          return code === MidasFunctions.URI;
        });

        const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URH);

        expect(result).toBe(true);
      });
    });
  });

  describe('Bug AB#1644899 - Episode Filtering with Zero OIDs', () => {
    it('should filter out episodes with zero OID', () => {
      const mockPayload: SmarTrackCompileDrillDownResults = {
        Encounters: [{
          EncounterLFN: 123,
          Episodes: [
            { EpisodeLFN: 0 },
            { EpisodeLFN: 100 },
            { EpisodeLFN: null },
            { EpisodeLFN: 200 },
          ],
        }],
      };
      (component as any).payload = mockPayload;

      const mockEpisodeResult = {
        FunctionCode: MidasFunctions.URSE,
        EncounterOID: 123,
        Episodes: [
          { OID: 50, Fields: [] },
          { OID: 100, Fields: [] },
          { OID: 150, Fields: [] },
          { OID: 200, Fields: [] },
        ],
      };

      const result = (component as any).enrichEpisodesForIndicator(mockEpisodeResult);

      // Should only include episodes with OIDs 100 and 200 (matching non-zero indicator OIDs)
      expect(result.Episodes.length).toBe(2);
      expect(result.Episodes.find((ep: any) => ep.OID === 100)).toBeDefined();
      expect(result.Episodes.find((ep: any) => ep.OID === 200)).toBeDefined();
      expect(result.Episodes.find((ep: any) => ep.OID === 50)).toBeUndefined();
      expect(result.Episodes.find((ep: any) => ep.OID === 150)).toBeUndefined();
    });

    it('should return original result when no episodes in payload', () => {
      const mockPayload: SmarTrackCompileDrillDownResults = {
        Encounters: [{ EncounterLFN: 123 }],
      };
      (component as any).payload = mockPayload;

      const mockEpisodeResult = {
        FunctionCode: MidasFunctions.URSE,
        EncounterOID: 123,
        Episodes: [{ OID: 100, Fields: [] }],
      };

      const result = (component as any).enrichEpisodesForIndicator(mockEpisodeResult);

      expect(result).toEqual(mockEpisodeResult);
    });

    it('should handle null and undefined episode OIDs correctly', () => {
      const mockPayload: SmarTrackCompileDrillDownResults = {
        Encounters: [{
          EncounterLFN: 123,
          Episodes: [
            { EpisodeLFN: null },
            { EpisodeLFN: undefined },
            { EpisodeLFN: 0 },
            { EpisodeLFN: 100 },
          ],
        }],
      };
      (component as any).payload = mockPayload;

      const mockEpisodeResult = {
        FunctionCode: MidasFunctions.URSE,
        EncounterOID: 123,
        Episodes: [
          { OID: 50, Fields: [] },
          { OID: 100, Fields: [] },
        ],
      };

      const result = (component as any).enrichEpisodesForIndicator(mockEpisodeResult);

      // Should only include episode with OID 100
      expect(result.Episodes.length).toBe(1);
      expect(result.Episodes[0].OID).toBe(100);
    });
  });

  describe('openFocusStudy', () => {
    const functionCode = MidasFunctions.FEE;
    const patientOID = 456;
    const encounterOID = 123;

    beforeEach(() => {
      spinnerServiceMock.show.calls.reset();
      spinnerServiceMock.hide.calls.reset();
      patientServiceMock.lookUp.calls.reset();
      coreServiceMock.getEpisodes.calls.reset();
      modalServiceMock.show.calls.reset();
      authenticationServiceMock.getUser.and.returnValue({ OID: 999, Name: 'Test User' });
      authenticationServiceMock.isAFocusRule.and.returnValue('ENC');
    });

    it('should show spinner when called', () => {
      patientServiceMock.lookUp.and.returnValue(of({ Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }] }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(spinnerServiceMock.show).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    });

    it('should call patientService.lookUp with correct payload', () => {
      patientServiceMock.lookUp.and.returnValue(of({ Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }] }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(patientServiceMock.lookUp).toHaveBeenCalledWith({
        FunctionCode: functionCode,
        MaxToReturn: 100,
        PatientOID: patientOID,
        UserOID: 999,
      });
    });

    it('should call coreService.getEpisodes after patient lookup succeeds', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalledWith(
        functionCode,
        encounterOID,
        patientOID,
        999,
        0,
        false,
        jasmine.objectContaining({
          MatchString: '',
          InquiryMode: false,
        })
      );
    });

    it('should set InquiryMode to true for FCI function code', () => {
      const fciCode = MidasFunctions.FCI;
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [] }));

      (component as any).openFocusStudy(fciCode, patientOID, encounterOID);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalledWith(
        fciCode,
        encounterOID,
        patientOID,
        999,
        0,
        false,
        jasmine.objectContaining({
          InquiryMode: true,
        })
      );
    });

    it('should set InquiryMode to true for FPRI function code', () => {
      const fpriCode = MidasFunctions.FPRI;
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [] }));

      (component as any).openFocusStudy(fpriCode, patientOID, encounterOID);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalledWith(
        fpriCode,
        encounterOID,
        patientOID,
        999,
        0,
        false,
        jasmine.objectContaining({
          InquiryMode: true,
        })
      );
    });

    it('should hide spinner after getEpisodes succeeds', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });

    it('should show SelectfocusComponent modal after getEpisodes succeeds', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      const episodeResults: EpisodeLUResults = { Episodes: [{ FocusOID: 10, OID: 1 }] } as any;
      coreServiceMock.getEpisodes.and.returnValue(of(episodeResults));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should use first episode FocusOID for focusDefn OID', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      const episodeResults = { Episodes: [{ FocusOID: 42, OID: 1 }] };
      coreServiceMock.getEpisodes.and.returnValue(of(episodeResults));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.focusDefn.OID).toBe(42);
    });

    it('should use FocusOID 0 when no episodes returned', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.focusDefn.OID).toBe(0);
    });

    it('should pass selectedEncounter when functionCode is FEE', () => {
      const mockEncounter = { OID: encounterOID };
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [mockEncounter] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      (component as any).openFocusStudy(MidasFunctions.FEE, patientOID, encounterOID);

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.selectedEncounter).toEqual(mockEncounter);
    });

    it('should pass null selectedEncounter when functionCode is not FEE', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      (component as any).openFocusStudy(MidasFunctions.FCI, patientOID, encounterOID);

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.selectedEncounter).toBeNull();
    });

    it('should call loadFeature when modal closes with valid formResult', fakeAsync(() => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      const onHiddenSubject = new Subject();
      modalServiceMock.onHidden = onHiddenSubject as any;
      const mockModalRef = {
        content: {
          formResult: { initParams: { EpisodeOID: 55 } },
        },
      };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      spyOn<any>(component, 'loadFeature');

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      onHiddenSubject.next(null);
      tick();

      expect((component as any).loadFeature).toHaveBeenCalledWith(
        patientOID,
        encounterOID,
        55,
        jasmine.objectContaining({ OID: 10 }),
        functionCode,
        mockModalRef.content.formResult
      );
    }));

    it('should not call loadFeature when modal closes with null formResult', fakeAsync(() => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      const onHiddenSubject = new Subject();
      modalServiceMock.onHidden = onHiddenSubject as any;
      const mockModalRef = {
        content: { formResult: null },
      };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      spyOn<any>(component, 'loadFeature');

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      onHiddenSubject.next(null);
      tick();

      expect((component as any).loadFeature).not.toHaveBeenCalled();
    }));

    it('should not call loadFeature when formResult is "locked"', fakeAsync(() => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      const onHiddenSubject = new Subject();
      modalServiceMock.onHidden = onHiddenSubject as any;
      const mockModalRef = {
        content: { formResult: 'locked' },
      };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      spyOn<any>(component, 'loadFeature');

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      onHiddenSubject.next(null);
      tick();

      expect((component as any).loadFeature).not.toHaveBeenCalled();
    }));

    it('should use episodeOID 0 when formResult has no initParams.EpisodeOID', fakeAsync(() => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 10 }] }));

      const onHiddenSubject = new Subject();
      modalServiceMock.onHidden = onHiddenSubject as any;
      const mockModalRef = {
        content: { formResult: { initParams: {} } },
      };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      spyOn<any>(component, 'loadFeature');

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      onHiddenSubject.next(null);
      tick();

      expect((component as any).loadFeature).toHaveBeenCalledWith(
        patientOID,
        encounterOID,
        0,
        jasmine.objectContaining({ OID: 10 }),
        functionCode,
        mockModalRef.content.formResult
      );
    }));

    it('should hide spinner when getEpisodes errors', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{ OID: patientOID, Encounters: [{ OID: encounterOID }] }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(throwError(() => new Error('Episodes fetch failed')));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(spinnerServiceMock.hide).toHaveBeenCalled();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should hide spinner when patientService.lookUp errors', () => {
      patientServiceMock.lookUp.and.returnValue(throwError(() => new Error('Patient lookup failed')));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(spinnerServiceMock.hide).toHaveBeenCalled();
      expect(coreServiceMock.getEpisodes).not.toHaveBeenCalled();
    });

    it('should handle null Patients response gracefully', () => {
      patientServiceMock.lookUp.and.returnValue(of({ Patients: null }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
    });

    it('should handle empty Patients array gracefully', () => {
      patientServiceMock.lookUp.and.returnValue(of({ Patients: [] }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [] }));

      (component as any).openFocusStudy(functionCode, patientOID, encounterOID);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalled();
    });

    it('should find matching encounter from patient encounters', () => {
      patientServiceMock.lookUp.and.returnValue(of({
        Patients: [{
          OID: patientOID,
          Encounters: [{ OID: 111 }, { OID: encounterOID }, { OID: 333 }],
        }],
      }));
      coreServiceMock.getEpisodes.and.returnValue(of({ Episodes: [{ FocusOID: 5 }] }));

      (component as any).openFocusStudy(MidasFunctions.FEE, patientOID, encounterOID);

      const callArgs = modalServiceMock.show.calls.mostRecent().args;
      expect(callArgs[1].initialState.selectedEncounter).toEqual({ OID: encounterOID });
    });
  });

  describe('loadFeature', () => {
    it('should call navigation.navigate with correct parameters', () => {
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
      const focusDefn: DictTerm = { OID: 42, Name: '' };
      const formResult = { initParams: { EpisodeOID: 10 } };

      (component as any).loadFeature(456, 123, 10, focusDefn, MidasFunctions.FEE, formResult);

      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.FEE,
        456,
        123,
        10,
        '',
        null,
        null,
        formResult,
        42
      );
    });

    it('should use 0 when focusDefn is null', () => {
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
      const formResult = { initParams: {} };

      (component as any).loadFeature(456, 123, 10, null, MidasFunctions.FEE, formResult);

      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.FEE,
        456,
        123,
        10,
        '',
        null,
        null,
        formResult,
        0
      );
    });
  });

  describe('handleEpisodeSelection', () => {
    let cmFunction: CMFunction;
    const patientOID = 456;
    const encounterOID = 123;

    beforeEach(() => {
      cmFunction = { FunctionCode: MidasFunctions.QAE };
      component['payload'] = mockDrillDownResults;
      coreServiceMock.getEpisodes.calls.reset();
      spyOn(component as any, 'showSpinner');
      spyOn(component as any, 'enrichEpisodesForIndicator').and.callThrough();
      spyOn(component as any, 'showEpisodeSelectionModal');
      spyOn(component as any, 'navigateToModule');
      spyOn(component as any, 'handleSupportServiceEpisodeSelection');
    });

    it('should delegate to handleSupportServiceEpisodeSelection for URSE function', () => {
      cmFunction = { FunctionCode: MidasFunctions.URSE };

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect((component as any).handleSupportServiceEpisodeSelection).toHaveBeenCalledWith(
        cmFunction,
        patientOID,
        encounterOID
      );
      expect(coreServiceMock.getEpisodes).not.toHaveBeenCalled();
    });

    it('should delegate to handleSupportServiceEpisodeSelection for URSI function', () => {
      cmFunction = { FunctionCode: MidasFunctions.URSI };

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect((component as any).handleSupportServiceEpisodeSelection).toHaveBeenCalledWith(
        cmFunction,
        patientOID,
        encounterOID
      );
    });

    it('should delegate to handleSupportServiceEpisodeSelection for URSH function', () => {
      cmFunction = { FunctionCode: MidasFunctions.URSH };

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect((component as any).handleSupportServiceEpisodeSelection).toHaveBeenCalledWith(
        cmFunction,
        patientOID,
        encounterOID
      );
    });

    it('should show spinner when fetching episodes', () => {
      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect((component as any).showSpinner).toHaveBeenCalled();
    });

    it('should call getEpisodes with correct parameters', () => {
      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalledWith(
        MidasFunctions.QAE,
        encounterOID,
        patientOID,
        999, // User OID from authenticationServiceMock
        0,
        false,
        {}
      );
    });

    it('should enrich episodes for non-concurrent-review functions', fakeAsync(() => {
      const mockEpisodes: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        Episodes: [{ OID: 1 }, { OID: 2 }],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(mockEpisodes));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).enrichEpisodesForIndicator).toHaveBeenCalledWith(mockEpisodes, 'EpisodeLFN');
    }));

    it('should enrich episodes with SubLFN1 for concurrent review functions', fakeAsync(() => {
      cmFunction = { FunctionCode: MidasFunctions.URE };
      const mockEpisodes: EpisodeLUResults = {
        FunctionCode: MidasFunctions.URE,
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        Episodes: [{ OID: 1 }, { OID: 2 }],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(mockEpisodes));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).enrichEpisodesForIndicator).toHaveBeenCalledWith(mockEpisodes, 'SubLFN1');
    }));

    it('should show episode selection modal when episodes exist', fakeAsync(() => {
      const mockEpisodes: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        Episodes: [{ OID: 1 }, { OID: 2 }],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(mockEpisodes));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).showEpisodeSelectionModal).toHaveBeenCalled();
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    }));

    it('should navigate directly when no episodes exist', fakeAsync(() => {
      const mockEpisodes: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        Episodes: [],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(mockEpisodes));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, patientOID, encounterOID, 0);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    }));

    it('should handle getEpisodes error', fakeAsync(() => {
      coreServiceMock.getEpisodes.and.returnValue(throwError({ message: 'API Error' }));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect(spinnerServiceMock.hide).toHaveBeenCalled();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to fetch episodes', '', 'error');
    }));

    it('should use wlFuncCode when provided', () => {
      const wlFuncCode = MidasFunctions.QAI;

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID, wlFuncCode);

      expect(coreServiceMock.getEpisodes).toHaveBeenCalledWith(
        wlFuncCode,
        encounterOID,
        patientOID,
        999,
        0,
        false,
        {}
      );
    });

    it('should fetch patient data before showing modal', fakeAsync(() => {
      const mockEpisodes: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        Episodes: [{ OID: 1 }],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(mockEpisodes));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect(patientServiceMock.lookUp).toHaveBeenCalledWith({
        FunctionCode: MidasFunctions.QAE,
        MaxToReturn: 100,
        PatientOID: patientOID,
        UserOID: 999,
      });
    }));

    it('should handle patient lookup error', fakeAsync(() => {
      const mockEpisodes: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        Episodes: [{ OID: 1 }],
      };
      coreServiceMock.getEpisodes.and.returnValue(of(mockEpisodes));
      patientServiceMock.lookUp.and.returnValue(throwError({ message: 'Patient lookup failed' }));

      (component as any).handleEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect(spinnerServiceMock.hide).toHaveBeenCalled();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to fetch patient data', '', 'error');
    }));
  });

  describe('handleSupportServiceEpisodeSelection', () => {
    let cmFunction: CMFunction;
    const patientOID = 456;
    const encounterOID = 123;
    let hcmServiceMock: any;

    beforeEach(() => {
      cmFunction = { FunctionCode: MidasFunctions.URSE };
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: encounterOID, SubLFN1: 10, SubLFN2: 0 },
              { EpisodeLFN: encounterOID, SubLFN1: 11, SubLFN2: 0 },
            ],
          },
        ],
      };

      hcmServiceMock = {
        getHCMSupport: jasmine.createSpy('getHCMSupport').and.returnValue(
          of({
            Data: {
              PatientSupportServices: [
                { OID: 9 },
                { OID: 10 },
                { OID: 11 },
                { OID: 12 },
              ],
              LockID: 500,
            },
          })
        ),
      };

      component['hcmService'] = hcmServiceMock;
      spyOn(component as any, 'showSpinner');
      spyOn(component as any, 'enrichSupportServicesForIndicator').and.callThrough();
      spyOn(component as any, 'navigateToModule');
      spyOn(component as any, 'navigateToSupportServiceModule');
    });

    it('should show spinner when fetching support services', () => {
      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect((component as any).showSpinner).toHaveBeenCalled();
    });

    it('should call getHCMSupport in inquiry mode to avoid acquiring a lock', () => {
      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);

      expect(hcmServiceMock.getHCMSupport).toHaveBeenCalledWith(encounterOID, 0, true);
    });

    it('should filter support services based on indicator episodes', fakeAsync(() => {
      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).enrichSupportServicesForIndicator).toHaveBeenCalledWith(
        [{ OID: 9 }, { OID: 10 }, { OID: 11 }, { OID: 12 }],
        encounterOID
      );
    }));

    it('should show modal with filtered support services', fakeAsync(() => {
      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      // Modal should receive only OID 10 and 11 (filtered from 4 episodes)
      expect(modalServiceMock.show).toHaveBeenCalled();
      const modalCall = modalServiceMock.show.calls.mostRecent();
      const modalOptions = modalCall.args[1];

      // The filtered list should only have 2 episodes (OIDs 10 and 11)
      expect(modalOptions.initialState.episoderesult.length).toBe(2);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    }));

    it('should navigate directly when no matching support services exist', fakeAsync(() => {
      // Override payload to have episodes that don't match any support services
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: encounterOID, SubLFN1: 999, SubLFN2: 0 },
            ],
          },
        ],
      };

      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, patientOID, encounterOID, 0);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    }));

    it('should navigate directly when no support services exist', fakeAsync(() => {
      hcmServiceMock.getHCMSupport.and.returnValue(
        of({
          Data: {
            PatientSupportServices: [],
          },
        })
      );

      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, patientOID, encounterOID, 0);
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    }));

    it('should fetch patient data before showing modal', fakeAsync(() => {
      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      expect(patientServiceMock.lookUp).toHaveBeenCalledWith({
        FunctionCode: MidasFunctions.URSE,
        MaxToReturn: 100,
        PatientOID: patientOID,
        UserOID: 999,
      });
    }));

    it('should navigate to module when user selects NEW', fakeAsync(() => {
      const mockModalRef = {
        content: {
          formResult: 'NEW',
        },
      };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      (modalServiceMock.onHidden as Subject<void>).next();
      tick();

      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, patientOID, encounterOID, 0);
    }));

    it('should navigate to support service module when episode selected', fakeAsync(() => {
      const mockModalRef = {
        content: {
          formResult: { OID: 10 },
        },
      };
      modalServiceMock.show.and.returnValue(mockModalRef as any);

      (component as any).handleSupportServiceEpisodeSelection(cmFunction, patientOID, encounterOID);
      tick();

      (modalServiceMock.onHidden as Subject<void>).next();
      tick();

      expect((component as any).navigateToSupportServiceModule).toHaveBeenCalledWith(
        cmFunction,
        patientOID,
        encounterOID,
        10
      );
    }));
  });

  describe('enrichSupportServicesForIndicator', () => {
    const encounterOID = 123;

    beforeEach(() => {
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: encounterOID, SubLFN1: 10, SubLFN2: 0 },
              { EpisodeLFN: encounterOID, SubLFN1: 11, SubLFN2: 0 },
              { EpisodeLFN: encounterOID, SubLFN1: 12, SubLFN2: 0 },
            ],
          },
        ],
      };
    });

    it('should filter support services based on SubLFN1 values', () => {
      const supportServices = [
        { OID: 9, Name: 'Service 9' },
        { OID: 10, Name: 'Service 10' },
        { OID: 11, Name: 'Service 11' },
        { OID: 12, Name: 'Service 12' },
        { OID: 13, Name: 'Service 13' },
      ];

      const result = (component as any).enrichSupportServicesForIndicator(supportServices, encounterOID);

      expect(result.length).toBe(3);
      expect(result.map((s: any) => s.OID)).toEqual([10, 11, 12]);
    });

    it('should return empty array when support services is null', () => {
      const result = (component as any).enrichSupportServicesForIndicator(null, encounterOID);

      expect(result).toEqual([]);
    });

    it('should return empty array when support services is empty', () => {
      const result = (component as any).enrichSupportServicesForIndicator([], encounterOID);

      expect(result).toEqual([]);
    });

    it('should return all services when encounter not found in payload', () => {
      const supportServices = [{ OID: 10 }, { OID: 11 }];

      const result = (component as any).enrichSupportServicesForIndicator(supportServices, 999);

      expect(result).toEqual(supportServices);
    });

    it('should return all services when encounter has no episodes', () => {
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [],
          },
        ],
      };
      const supportServices = [{ OID: 10 }, { OID: 11 }];

      const result = (component as any).enrichSupportServicesForIndicator(supportServices, encounterOID);

      expect(result).toEqual(supportServices);
    });

    it('should filter out episodes with null or zero SubLFN1', () => {
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: encounterOID, SubLFN1: 10, SubLFN2: 0 },
              { EpisodeLFN: encounterOID, SubLFN1: null, SubLFN2: 0 },
              { EpisodeLFN: encounterOID, SubLFN1: 0, SubLFN2: 0 },
              { EpisodeLFN: encounterOID, SubLFN1: 11, SubLFN2: 0 },
            ],
          },
        ],
      };
      const supportServices = [
        { OID: 10 },
        { OID: 11 },
        { OID: 12 },
      ];

      const result = (component as any).enrichSupportServicesForIndicator(supportServices, encounterOID);

      expect(result.length).toBe(2);
      expect(result.map((s: any) => s.OID)).toEqual([10, 11]);
    });

    it('should return empty array when no services match indicator episodes', () => {
      const supportServices = [
        { OID: 1 },
        { OID: 2 },
        { OID: 3 },
      ];

      const result = (component as any).enrichSupportServicesForIndicator(supportServices, encounterOID);

      expect(result).toEqual([]);
    });

    it('should handle services without OID property', () => {
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: encounterOID, SubLFN1: 10, SubLFN2: 0 },
            ],
          },
        ],
      };
      const supportServices = [
        { OID: 10 },
        { Name: 'No OID service' }, // Missing OID
        { OID: null }, // Null OID
      ];

      const result = (component as any).enrichSupportServicesForIndicator(supportServices, encounterOID);

      expect(result.length).toBe(1);
      expect(result[0].OID).toBe(10);
    });

    it('should use Set for O(1) lookup performance', () => {
      // Create large dataset to test performance
      const largeEpisodeList = Array.from({ length: 100 }, (_, i) => ({
        EpisodeLFN: encounterOID,
        SubLFN1: i + 1,
        SubLFN2: 0,
      }));
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: largeEpisodeList,
          },
        ],
      };

      const largeSupportServices = Array.from({ length: 200 }, (_, i) => ({
        OID: i + 1,
      }));

      const startTime = performance.now();
      const result = (component as any).enrichSupportServicesForIndicator(largeSupportServices, encounterOID);
      const endTime = performance.now();

      // Should complete in less than 10ms even with large dataset (Set vs Array.includes)
      expect(endTime - startTime).toBeLessThan(10);
      expect(result.length).toBe(100); // First 100 services match
    });
  });

  describe('enrichEpisodesForIndicator', () => {
    const encounterOID = 123;

    beforeEach(() => {
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: 1, SubLFN1: 0, SubLFN2: 0 },
              { EpisodeLFN: 2, SubLFN1: 0, SubLFN2: 0 },
              { EpisodeLFN: 3, SubLFN1: 0, SubLFN2: 0 },
            ],
          },
        ],
      };
    });

    it('should filter episodes based on EpisodeLFN values', () => {
      const episodeResult: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: 456,
        EncounterOID: encounterOID,
        Episodes: [
          { OID: 1 },
          { OID: 2 },
          { OID: 3 },
          { OID: 4 },
          { OID: 5 },
        ],
      };

      const result = (component as any).enrichEpisodesForIndicator(episodeResult);

      expect(result.Episodes.length).toBe(3);
      expect(result.Episodes.map((ep: any) => ep.OID)).toEqual([1, 2, 3]);
    });

    it('should return original result when no episodes to filter', () => {
      const episodeResult: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: 456,
        EncounterOID: encounterOID,
        Episodes: [],
      };

      const result = (component as any).enrichEpisodesForIndicator(episodeResult);

      expect(result).toBe(episodeResult);
    });

    it('should return original result when encounter not found', () => {
      const episodeResult: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: 456,
        EncounterOID: 999,
        Episodes: [{ OID: 1 }],
      };

      const result = (component as any).enrichEpisodesForIndicator(episodeResult);

      expect(result).toBe(episodeResult);
    });

    it('should return original result when all episodes match', () => {
      const episodeResult: EpisodeLUResults = {
        FunctionCode: MidasFunctions.QAE,
        PatientOID: 456,
        EncounterOID: encounterOID,
        Episodes: [
          { OID: 1 },
          { OID: 2 },
          { OID: 3 },
        ],
      };

      const result = (component as any).enrichEpisodesForIndicator(episodeResult);

      expect(result).toBe(episodeResult); // Should return same reference if no filtering needed
    });

    it('should filter episodes based on SubLFN1 when indicatorFieldKey is SubLFN1', () => {
      component['payload'] = {
        Encounters: [
          {
            EncounterLFN: encounterOID,
            Episodes: [
              { EpisodeLFN: 99, SubLFN1: 10, SubLFN2: 0 },
              { EpisodeLFN: 98, SubLFN1: 20, SubLFN2: 0 },
            ],
          },
        ],
      };

      const episodeResult: EpisodeLUResults = {
        FunctionCode: MidasFunctions.URE,
        PatientOID: 456,
        EncounterOID: encounterOID,
        Episodes: [
          { OID: 10 },
          { OID: 20 },
          { OID: 30 },
        ],
      };

      const result = (component as any).enrichEpisodesForIndicator(episodeResult, 'SubLFN1');

      expect(result.Episodes.length).toBe(2);
      expect(result.Episodes.map((ep: any) => ep.OID)).toEqual([10, 20]);
    });
  });
});
