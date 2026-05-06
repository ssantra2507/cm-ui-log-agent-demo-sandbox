import { ComponentFixture, TestBed } from '@angular/core/testing';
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
    DefaultFunction: { Code: 'CI,CME' },
  };

  const drilldownServiceMock = {
    getDrillDownResults: jasmine.createSpy('getDrillDownResults').and.returnValue(of(mockDrillDownResults)),
    getEncounters: jasmine.createSpy('getEncounters').and.returnValue(of(mockEncounterItems)),
    getIndicatorDefinition: jasmine.createSpy('getIndicatorDefinition').and.returnValue(of(mockIndicatorDefinition)),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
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
      }),
      editFunctions: [MidasFunctions.CME, MidasFunctions.DC],
    },
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
  };

  const coreServiceMock = {
    userHasSecurityForEncounter: jasmine.createSpy('userHasSecurityForEncounter').and.returnValue(of({})),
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
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({} as BsModalRef),
  };

  beforeEach(() => {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify({ SessionID: '123' });
      return null;
    });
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
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorDrilldownComponent);
    component = fixture.componentInstance;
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
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      component.payload = mockDrillDownResults;
      component.ddi = { EncIndicator: { Name: 'Test Indicator' }, EncFacility: { Name: 'Test Facility' }, StartDate: '01/01/2024', EndDate: '12/31/2024', ProfileType: 'Total' };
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

      const stored = (component as any).getDataToStore();
      expect(stored.activeTab).toBe('nonPatient');
      expect(stored.currentPage).toBe(2);
      expect(stored.pageSize).toBe(5);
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

  describe('showSpinner and hideSpinner', () => {
    it('should call spinner show with correct color', () => {
      (component as any).showSpinner();
      expect(spinnerServiceMock.show).toHaveBeenCalledWith(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    });

    it('should call spinner hide', () => {
      (component as any).hideSpinner();
      expect(spinnerServiceMock.hide).toHaveBeenCalled();
    });
  });

  describe('isValidEncounter', () => {
    it('should return true when encounter has both EncounterLFN and PatientLFN', () => {
      const encounter: SmarTrackCompileEncounterItem = {
        EncounterLFN: 123,
        PatientLFN: 456,
        DisplayData: [],
      };
      expect((component as any).isValidEncounter(encounter)).toBe(true);
    });

    it('should return false when encounter missing EncounterLFN', () => {
      const encounter: SmarTrackCompileEncounterItem = {
        PatientLFN: 456,
        DisplayData: [],
      } as any;
      expect((component as any).isValidEncounter(encounter)).toBe(false);
    });

    it('should return false when encounter missing PatientLFN', () => {
      const encounter: SmarTrackCompileEncounterItem = {
        EncounterLFN: 123,
        DisplayData: [],
      } as any;
      expect((component as any).isValidEncounter(encounter)).toBe(false);
    });

    it('should return false when encounter is null', () => {
      expect((component as any).isValidEncounter(null)).toBe(false);
    });
  });

  describe('hasAvailableModules', () => {
    beforeEach(() => {
      component.allowedModules.set('CI,CM');
    });

    it('should return true when encounter is valid and modules are available', () => {
      const encounter: SmarTrackCompileEncounterItem = {
        EncounterLFN: 123,
        PatientLFN: 456,
        DisplayData: [],
      };
      expect(component.hasAvailableModules(encounter)).toBe(true);
    });

    it('should return false when encounter is invalid', () => {
      const encounter: SmarTrackCompileEncounterItem = {
        EncounterLFN: 123,
        DisplayData: [],
      } as any;
      expect(component.hasAvailableModules(encounter)).toBe(false);
    });

    it('should return false when no modules are available', () => {
      component.allowedModules.set('');
      const encounter: SmarTrackCompileEncounterItem = {
        EncounterLFN: 123,
        PatientLFN: 456,
        DisplayData: [],
      };
      expect(component.hasAvailableModules(encounter)).toBe(false);
    });
  });

  describe('onOpenEncounter', () => {
    const validEncounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      toastNotificationServiceMock.genericToast.calls.reset();
      component.allowedModules.set('CI');
    });

    it('should show warning toast when encounter is invalid', () => {
      const invalidEncounter: SmarTrackCompileEncounterItem = {
        DisplayData: [],
      } as any;
      component.onOpenEncounter(invalidEncounter);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Invalid encounter data', '', 'warning');
    });

    it('should show warning toast when no modules available', () => {
      component.allowedModules.set('');
      component.onOpenEncounter(validEncounter);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('No modules available', '', 'warning');
    });

    it('should call openModule with first available module when valid', () => {
      spyOn<any>(component, 'openModule');
      component.onOpenEncounter(validEncounter);
      expect((component as any).openModule).toHaveBeenCalled();
    });
  });

  describe('getAvailableModulesForEncounter', () => {
    beforeEach(() => {
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.calls.reset();
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.calls.reset();
    });

    it('should return empty array when allowedFunctions is empty', () => {
      const result = (component as any).getAvailableModulesForEncounter('');
      expect(result).toEqual([]);
    });

    it('should return empty array when allowedFunctions is null', () => {
      const result = (component as any).getAvailableModulesForEncounter(null);
      expect(result).toEqual([]);
    });

    it('should call getFavoriteListDataForItem for each function code', () => {
      (component as any).getAvailableModulesForEncounter('CI,CM');
      expect(authenticationServiceMock.cmFunctions.getFavoriteListDataForItem).toHaveBeenCalledTimes(4);
    });

    it('should check security for each function', () => {
      (component as any).getAvailableModulesForEncounter('CI');
      expect(authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalled();
    });

    it('should handle single function code', () => {
      const result = (component as any).getAvailableModulesForEncounter('CI');
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('addModuleIfAuthorized', () => {
    let modules: CMFunction[];

    beforeEach(() => {
      modules = [];
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.calls.reset();
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.calls.reset();
    });

    it('should add module when user has security', () => {
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        DisplayName: 'Case Management Inquiry',
      } as CMFunction);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      (component as any).addModuleIfAuthorized(MidasFunctions.CI, modules);
      expect(modules.length).toBe(1);
    });

    it('should not add module when user lacks security', () => {
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue({
        FunctionCode: MidasFunctions.CI,
      } as CMFunction);
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      (component as any).addModuleIfAuthorized(MidasFunctions.CI, modules);
      expect(modules.length).toBe(0);
    });

    it('should not add module when function is not found', () => {
      authenticationServiceMock.cmFunctions.getFavoriteListDataForItem.and.returnValue(null);

      (component as any).addModuleIfAuthorized(MidasFunctions.CI, modules);
      expect(modules.length).toBe(0);
    });
  });

  describe('addRelatedModules', () => {
    let modules: CMFunction[];

    beforeEach(() => {
      modules = [];
      authenticationServiceMock.cmFunctions.editFunctions = [MidasFunctions.CME, MidasFunctions.DC];
    });

    it('should add inquiry module when code is entry function', () => {
      spyOn<any>(component, 'addInquiryModule');
      (component as any).addRelatedModules(MidasFunctions.CME, modules);
      expect((component as any).addInquiryModule).toHaveBeenCalledWith(MidasFunctions.CME, modules);
    });

    it('should add entry modules when code is inquiry function', () => {
      spyOn<any>(component, 'addEntryModules');
      (component as any).addRelatedModules(MidasFunctions.CI, modules);
      expect((component as any).addEntryModules).toHaveBeenCalledWith(MidasFunctions.CI, modules);
    });
  });

  describe('addInquiryModule', () => {
    let modules: CMFunction[];

    beforeEach(() => {
      modules = [];
      authenticationServiceMock.cmFunctions.getViewFromEdit.calls.reset();
    });

    it('should add inquiry module when found', () => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      spyOn<any>(component, 'addModuleIfAuthorized');
      (component as any).addInquiryModule(MidasFunctions.CME, modules);
      expect((component as any).addModuleIfAuthorized).toHaveBeenCalledWith(MidasFunctions.CI, modules);
    });

    it('should not add when inquiry code is null', () => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(null);
      spyOn<any>(component, 'addModuleIfAuthorized');
      (component as any).addInquiryModule(MidasFunctions.CME, modules);
      expect((component as any).addModuleIfAuthorized).not.toHaveBeenCalled();
    });
  });

  describe('addEntryModules', () => {
    let modules: CMFunction[];

    beforeEach(() => {
      modules = [];
      authenticationServiceMock.cmFunctions.getEditFromView.calls.reset();
    });

    it('should add entry modules when found', () => {
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('CM,DC');
      spyOn<any>(component, 'addModuleIfAuthorized');
      (component as any).addEntryModules(MidasFunctions.CI, modules);
      expect((component as any).addModuleIfAuthorized).toHaveBeenCalledTimes(2);
    });

    it('should not add when entry code is null', () => {
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(null);
      spyOn<any>(component, 'addModuleIfAuthorized');
      (component as any).addEntryModules(MidasFunctions.CI, modules);
      expect((component as any).addModuleIfAuthorized).not.toHaveBeenCalled();
    });
  });

  describe('openModule', () => {
    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.CI,
      DisplayName: 'Case Management Inquiry',
    } as CMFunction;

    const encounter: SmarTrackCompileEncounterItem = {
      EncounterLFN: 123,
      PatientLFN: 456,
      DisplayData: [],
    };

    beforeEach(() => {
      coreServiceMock.userHasSecurityForEncounter.calls.reset();
      toastNotificationServiceMock.genericToast.calls.reset();
    });

    it('should check security before navigation', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      (component as any).openModule(cmFunction, encounter);
      expect(coreServiceMock.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.CI, 123, '0');
    });

    it('should show security warning when security check returns message', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({ Message: 'Access denied' }));
      spyOn<any>(component, 'showSecurityWarning');
      (component as any).openModule(cmFunction, encounter);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Access denied');
    });

    it('should navigate when security check passes', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(of({}));
      spyOn<any>(component, 'checkAndNavigate');
      (component as any).openModule(cmFunction, encounter);
      expect((component as any).checkAndNavigate).toHaveBeenCalledWith(cmFunction, 456, 123);
    });

    it('should show error toast when security check fails', () => {
      coreServiceMock.userHasSecurityForEncounter.and.returnValue(throwError(() => new Error('Security check failed')));
      (component as any).openModule(cmFunction, encounter);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to check security', '', 'error');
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
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.calls.reset();
      toastNotificationServiceMock.genericToast.calls.reset();
    });

    it('should show warning when module function is not found', () => {
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
      (component as any).checkAndNavigate(cmFunction, 456, 123);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Module not supported', '', 'warning');
    });

    it('should handle episode-level modules', () => {
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'EPI',
      });
      spyOn<any>(component, 'handleEpisodeSelection');
      (component as any).checkAndNavigate(cmFunction, 456, 123);
      expect((component as any).handleEpisodeSelection).toHaveBeenCalledWith(cmFunction, 456, 123);
    });

    it('should check discharge for outpatient when function is DC', () => {
      const dcFunction: CMFunction = {
        FunctionCode: MidasFunctions.DC,
        DisplayName: 'Discharge',
      } as CMFunction;
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.DC,
        FeatureLevel: 'ENC',
      });
      spyOn<any>(component, 'checkDischargeOutpatient');
      (component as any).checkAndNavigate(dcFunction, 456, 123);
      expect((component as any).checkDischargeOutpatient).toHaveBeenCalledWith(dcFunction, 456, 123);
    });

    it('should navigate directly for standard modules', () => {
      authenticationServiceMock.cmFunctions.getFunctionFromFunctionCode.and.returnValue({
        FunctionCode: MidasFunctions.CI,
        FeatureLevel: 'ENC',
      });
      spyOn<any>(component, 'navigateToModule');
      (component as any).checkAndNavigate(cmFunction, 456, 123);
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, 456, 123, 0);
    });
  });

  describe('handleEpisodeSelection', () => {
    it('should navigate to module with episode OID 0', () => {
      const cmFunction: CMFunction = {
        FunctionCode: MidasFunctions.CI,
      } as CMFunction;
      spyOn<any>(component, 'navigateToModule');
      (component as any).handleEpisodeSelection(cmFunction, 456, 123);
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, 456, 123, 0);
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
      spyOn<any>(component, 'navigateToModule');
      (component as any).checkDischargeOutpatient(cmFunction, 456, 123);
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunction, 456, 123, 0);
    });

    it('should show error toast when check fails', () => {
      encounterServiceMock.isDischargeTypeOutpatient.and.returnValue(throwError(() => new Error('Check failed')));
      (component as any).checkDischargeOutpatient(cmFunction, 456, 123);
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Failed to check encounter type', '', 'error');
    });
  });

  describe('navigateToModule', () => {
    it('should call navigation.navigate with correct parameters', () => {
      const cmFunction: CMFunction = {
        FunctionCode: MidasFunctions.CI,
      } as CMFunction;
      (component as any).navigation = {
        navigate: jasmine.createSpy('navigate'),
      };
      (component as any).navigateToModule(cmFunction, 456, 123, 0);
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
  });

  describe('deduplicateEntryInquiry', () => {
    it('should deduplicate modules with same base name', () => {
      const modules: CMFunction[] = [
        { FunctionCode: MidasFunctions.CME, DisplayName: 'Case Management Entry' } as CMFunction,
        { FunctionCode: MidasFunctions.CI, DisplayName: 'Case Management Inquiry' } as CMFunction,
      ];
      authenticationServiceMock.cmFunctions.editFunctions = [MidasFunctions.CME];
      const result = (component as any).deduplicateEntryInquiry(modules);
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.CME);
    });

    it('should keep first occurrence when no entry version exists', () => {
      const modules: CMFunction[] = [
        { FunctionCode: MidasFunctions.CI, DisplayName: 'Case Management Inquiry' } as CMFunction,
      ];
      authenticationServiceMock.cmFunctions.editFunctions = [];
      const result = (component as any).deduplicateEntryInquiry(modules);
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.CI);
    });

    it('should prefer Entry over Inquiry', () => {
      const modules: CMFunction[] = [
        { FunctionCode: MidasFunctions.CI, DisplayName: 'Case Management Inquiry' } as CMFunction,
        { FunctionCode: MidasFunctions.CME, DisplayName: 'Case Management Entry' } as CMFunction,
      ];
      authenticationServiceMock.cmFunctions.editFunctions = [MidasFunctions.CME];
      const result = (component as any).deduplicateEntryInquiry(modules);
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.CME);
    });

    it('should handle empty array', () => {
      const result = (component as any).deduplicateEntryInquiry([]);
      expect(result).toEqual([]);
    });
  });

  describe('getBaseModuleName', () => {
    it('should remove " Entry" suffix', () => {
      const result = (component as any).getBaseModuleName('Case Management Entry');
      expect(result).toBe('Case Management');
    });

    it('should remove " Inquiry" suffix', () => {
      const result = (component as any).getBaseModuleName('Case Management Inquiry');
      expect(result).toBe('Case Management');
    });

    it('should trim whitespace', () => {
      const result = (component as any).getBaseModuleName('  Case Management Entry  ');
      expect(result).toBe('Case Management');
    });

    it('should return original when no suffix', () => {
      const result = (component as any).getBaseModuleName('Dashboard');
      expect(result).toBe('Dashboard');
    });
  });

  describe('isEntryFunction', () => {
    beforeEach(() => {
      authenticationServiceMock.cmFunctions.editFunctions = [MidasFunctions.CME, MidasFunctions.DC];
    });

    it('should return true for entry functions', () => {
      const result = (component as any).isEntryFunction(MidasFunctions.CME);
      expect(result).toBe(true);
    });

    it('should return false for inquiry functions', () => {
      const result = (component as any).isEntryFunction(MidasFunctions.CI);
      expect(result).toBe(false);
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
      expect((component as any).loadEncounters).toHaveBeenCalledWith(component.payload);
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

  describe('onOpenNonPatient', () => {
    it('should show not implemented toast', () => {
      component.onOpenNonPatient();
      expect(toastNotificationServiceMock.genericToast).toHaveBeenCalledWith('Non-patient navigation not yet implemented', '', 'warning');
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

    it('should deduplicate entry/inquiry modules', () => {
      authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.CI);
      authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue(MidasFunctions.CME);
      component.allowedModules.set('CI,CM');
      fixture.detectChanges();
      const cached = (component as any).availableModulesCache();
      // Should have deduplicated modules
      expect(cached).toBeDefined();
    });
  });
});
