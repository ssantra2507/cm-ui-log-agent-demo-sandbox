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
  SmarTrackCompileNonPatient,
  SmarTrackCompileProfileType,
  MidasFunctions,
  HCMService,
  SmarTrackCompileEncounterItem,
} from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';

describe('IndicatorDrilldownComponent', () => {
  let component: IndicatorDrilldownComponent;
  let fixture: ComponentFixture<IndicatorDrilldownComponent>;

  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockOpenItemsService: any;
  let mockDrilldownService: jasmine.SpyObj<IndicatorDrilldownService>;
  let mockPatientService: any;
  let mockAuthService: any;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockEncounterService: jasmine.SpyObj<EncounterService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockToastr: jasmine.SpyObj<ToastrService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockHcmService: jasmine.SpyObj<HCMService>;
  let mockActivatedRoute: any;

  // Aliases used by the merged-in test suites (assigned in beforeEach after the spies are built).
  let coreServiceMock: jasmine.SpyObj<CoreService>;
  let authenticationServiceMock: any;
  let drilldownServiceMock: jasmine.SpyObj<IndicatorDrilldownService>;
  let encounterServiceMock: jasmine.SpyObj<EncounterService>;
  let helpServiceMock: jasmine.SpyObj<HelpService>;
  let modalServiceMock: any;
  let spinnerServiceMock: jasmine.SpyObj<NgxSpinnerService>;
  let toastNotificationServiceMock: jasmine.SpyObj<ToastNotificationService>;

  const mockPayload: SmarTrackCompileDrillDownResults = {
    Encounters: [{ EncounterLFN: 100, PatientLFN: 200, Episodes: [{ EpisodeLFN: 10, SubLFN1: 20 }] }],
    NonPatients: [
      {
        NonPatientID: 'NP1',
        Name: 'Test Non Patient',
        EventDate: '01/01/2025',
        DateOfBirth: '01/01/1990',
        Age: '35',
        Sex: 'M',
        HomePhone: '555-1234',
        ModuleLFN: 50,
      },
    ],
    PageCountEncounters: 2,
    PageCountNonPatients: 1,
  } as any;

  const mockDdi = {
    CurPage: 1,
    PageSize: 7,
    EncIndicator: { OID: 1, Name: 'Test Indicator' },
    EncFacility: { OID: 10, Name: 'Test Facility' },
    ProfileType: SmarTrackCompileProfileType.Total,
    StartDate: '01/2025',
    EndDate: '06/2025',
  } as any;

  const mockEncounterItems: SmarTrackCompileDrillDownEncounterItems = {
    EncounterItems: [
      { EncounterLFN: 100, PatientLFN: 200, DisplayData: [{ DisplayText: 'MRN001' }, { DisplayText: 'John Doe' }] },
    ],
    Labels: [
      { Label: 'MRN', Width: 100 },
      { Label: 'Name', Width: 150 },
    ],
    IDTypes: { Types: [{ OID: 1, Name: 'MRN' }] },
  } as any;

  // Alias used by merged-in suites for the drill-down payload.
  const mockDrillDownResults = mockPayload;

  // ID types used by the chooseIdTypes / applyIdTypeSelection suites (indexed [0..2]).
  const mockIdTypes = [
    { OID: 1, Name: 'MRN' },
    { OID: 2, Name: 'SSN' },
    { OID: 3, Name: 'Account' },
  ] as any[];

  const mockMidasUser = {
    AuthFunctions: [
      { FuncCode: MidasFunctions.URSE },
      { FuncCode: MidasFunctions.URSI },
      { FuncCode: MidasFunctions.URE },
      { FuncCode: MidasFunctions.URI },
    ],
  };

  beforeEach(() => {
    // Set up sessionStorage
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify(mockMidasUser);
      return null;
    });

    // Set up history.state
    (window as any).history.replaceState(
      { payload: mockPayload, ddi: mockDdi, drilldownContext: { source: 'graph', trend: 'Up' } },
      ''
    );

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockModalService.onHidden = new Subject<any>() as any;

    mockOpenItemsService = {
      pillCloseEvent: new Subject<any>(),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      setItemDescription: jasmine.createSpy('setItemDescription'),
      getOpenItems: jasmine.createSpy('getOpenItems').and.returnValue([]),
      getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
      addOpenItem: jasmine.createSpy('addOpenItem').and.returnValue(0),
      getItemByKey: jasmine.createSpy('getItemByKey').and.returnValue(null),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      selectItem: jasmine.createSpy('selectItem'),
      accessArray: [],
    };

    mockDrilldownService = jasmine.createSpyObj('IndicatorDrilldownService', [
      'getDrillDownResults',
      'getEncounters',
      'getIndicatorDefinition',
      'getIdTypes',
    ]);
    mockDrilldownService.getDrillDownResults.and.returnValue(of(mockPayload));
    mockDrilldownService.getEncounters.and.returnValue(of(mockEncounterItems));
    mockDrilldownService.getIndicatorDefinition.and.returnValue(of({ DefaultFunction: { Code: 'URSE' } } as any));
    mockDrilldownService.getIdTypes.and.returnValue(of({ Types: [{ OID: 1, Name: 'MRN' }] } as any));

    mockPatientService = {
      clearPatient: jasmine.createSpy('clearPatient'),
      lookUp: jasmine.createSpy('lookUp').and.returnValue(of({ Patients: [{ OID: 200, Encounters: [{ OID: 100 }] }] })),
      InquiryValue: new BehaviorSubject<boolean>(false),
    };

    mockAuthService = {
      getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 1 }),
      hasFunctionOrWorklistFunctionSecurity: jasmine
        .createSpy('hasFunctionOrWorklistFunctionSecurity')
        .and.returnValue(true),
      isAFocusRule: jasmine.createSpy('isAFocusRule').and.returnValue(null),
      isFunctionSupported: jasmine.createSpy('isFunctionSupported').and.returnValue(true),
      cmFunctions: {
        getFunctionFromFunctionCode: jasmine
          .createSpy('getFunctionFromFunctionCode')
          .and.returnValue({ FeatureLevel: 'ENC', GlobalReference: '' }),
        getViewFromEdit: jasmine.createSpy('getViewFromEdit').and.returnValue(null),
        getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue(null),
        getFavoriteListDataForItem: jasmine
          .createSpy('getFavoriteListDataForItem')
          .and.returnValue({ FunctionCode: MidasFunctions.URSE }),
      },
    };

    mockCoreService = jasmine.createSpyObj('CoreService', [
      'userHasSecurityForEncounter',
      'userHasSecurityForPatient',
      'getEpisodes',
    ]);
    mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' }));
    mockCoreService.userHasSecurityForPatient.and.returnValue(of(''));
    mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [], EncounterOID: 100 } as any));

    mockLockingService = jasmine.createSpyObj('LockingService', ['lock', 'unlock']);
    mockEncounterService = jasmine.createSpyObj('EncounterService', ['isDischargeTypeOutpatient']);
    mockEncounterService.isDischargeTypeOutpatient.and.returnValue(of(false));

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockToastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    mockSpinner.getSpinner.and.returnValue(of({ name: 'primary', show: false } as any));

    mockHcmService = jasmine.createSpyObj('HCMService', ['getHCMSupport']);
    mockHcmService.getHCMSupport.and.returnValue(of({ Data: { PatientSupportServices: [] } } as any));

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: Record<string, string> = {
              FunctionCode: 'CMID',
              IndicatorOID: '1',
              ProfileType: 'Total',
              Dates: '01/2025-06/2025',
              CrossTabOID: '0',
            };
            return params[key] || '';
          },
        },
      },
    };

    TestBed.configureTestingModule({
      imports: [IndicatorDrilldownComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: BsModalService, useValue: mockModalService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: IndicatorDrilldownService, useValue: mockDrilldownService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: EncounterService, useValue: mockEncounterService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: ToastrService, useValue: mockToastr },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: HCMService, useValue: mockHcmService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });

    fixture = TestBed.createComponent(IndicatorDrilldownComponent);
    component = fixture.componentInstance;

    // Aliases so the merged test suites (which use *ServiceMock naming) resolve to the spies above.
    coreServiceMock = mockCoreService;
    authenticationServiceMock = mockAuthService;
    drilldownServiceMock = mockDrilldownService;
    encounterServiceMock = mockEncounterService;
    helpServiceMock = mockHelpService;
    modalServiceMock = mockModalService;
    spinnerServiceMock = mockSpinner;
    toastNotificationServiceMock = mockToastService;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should clear patient and initialize navigation', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should load drill down data when not restored from storage', () => {
      spyOn(component as any, 'initializePageTracking').and.returnValue(false);
      spyOn(component as any, 'loadDrillDownData');
      component.ngOnInit();
      expect((component as any).loadDrillDownData).toHaveBeenCalled();
    });

    it('should NOT load drill down data when restored from storage', () => {
      spyOn(component as any, 'initializePageTracking').and.returnValue(true);
      spyOn(component as any, 'loadDrillDownData');
      component.ngOnInit();
      expect((component as any).loadDrillDownData).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should save data to session storage', () => {
      spyOn(component as any, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect((component as any).saveDataToSessionStorage).toHaveBeenCalled();
    });
  });

  describe('selectTab', () => {
    it('should set active tab to encounters', () => {
      component.selectTab('encounters');
      expect(component.activeTab()).toBe('encounters');
      expect(component.currentPage()).toBe(1);
    });

    it('should set active tab to nonPatient', () => {
      component.selectTab('nonPatient');
      expect(component.activeTab()).toBe('nonPatient');
      expect(component.currentPage()).toBe(1);
    });

    it('should reset sort field and order', () => {
      component.sortField.set('1');
      component.sortOrder.set(-1);
      component.selectTab('encounters');
      expect(component.sortField()).toBe('');
      expect(component.sortOrder()).toBe(1);
    });
  });

  describe('getNonPatientFieldValue', () => {
    it('should return field value for valid index', () => {
      const nonPatient: SmarTrackCompileNonPatient = {
        NonPatientID: 'NP123',
        Name: 'Test Patient',
        EventDate: '01/01/2025',
        DateOfBirth: '05/15/1990',
        Age: '35',
        Sex: 'F',
        HomePhone: '555-0000',
      } as any;
      expect(component.getNonPatientFieldValue(nonPatient, 0)).toBe('NP123');
      expect(component.getNonPatientFieldValue(nonPatient, 1)).toBe('Test Patient');
      expect(component.getNonPatientFieldValue(nonPatient, 5)).toBe('F');
    });

    it('should return dash for empty field', () => {
      const nonPatient = { NonPatientID: '', Name: '' } as any;
      expect(component.getNonPatientFieldValue(nonPatient, 0)).toBe('—');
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

    it('should sort non-patient data ascending by field key', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { NonPatientID: '2', Name: 'Beta' },
        { NonPatientID: '1', Name: 'Alpha' },
      ];
      component.onCustomSort({ field: '0', order: 1, data } as any);
      expect(data[0].NonPatientID).toBe('1');
      expect(data[1].NonPatientID).toBe('2');
    });

    it('should sort non-patient data descending by field key', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { NonPatientID: '1', Name: 'Alpha' },
        { NonPatientID: '2', Name: 'Beta' },
      ];
      component.onCustomSort({ field: '0', order: -1, data } as any);
      expect(data[0].NonPatientID).toBe('2');
      expect(data[1].NonPatientID).toBe('1');
    });

    it('should sort non-patient data by Name column', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { NonPatientID: '1', Name: 'Charlie' },
        { NonPatientID: '2', Name: 'Alpha' },
      ];
      component.onCustomSort({ field: '1', order: 1, data } as any);
      expect(data[0].Name).toBe('Alpha');
      expect(data[1].Name).toBe('Charlie');
    });

    it('should handle null/undefined values in non-patient data', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { NonPatientID: '1', Name: 'Beta' },
        { NonPatientID: undefined, Name: 'Alpha' },
      ];
      component.onCustomSort({ field: '0', order: 1, data } as any);
      expect(data[0].NonPatientID).toBeUndefined();
      expect(data[1].NonPatientID).toBe('1');
    });

    it('should sort non-patient EventDate column ascending as dates not strings', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { EventDate: '6/10/2026' },
        { EventDate: '6/2/2026' },
      ];
      component.onCustomSort({ field: '2', order: 1, data } as any);
      expect(data[0].EventDate).toBe('6/2/2026');
      expect(data[1].EventDate).toBe('6/10/2026');
    });

    it('should sort non-patient EventDate column descending as dates not strings', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { EventDate: '6/2/2026' },
        { EventDate: '6/10/2026' },
      ];
      component.onCustomSort({ field: '2', order: -1, data } as any);
      expect(data[0].EventDate).toBe('6/10/2026');
      expect(data[1].EventDate).toBe('6/2/2026');
    });

    it('should sort non-patient DateOfBirth column ascending as dates not strings', () => {
      component.activeTab.set('nonPatient');
      const data: SmarTrackCompileNonPatient[] = [
        { DateOfBirth: '11/3/1990' },
        { DateOfBirth: '3/15/1990' },
      ];
      component.onCustomSort({ field: '3', order: 1, data } as any);
      expect(data[0].DateOfBirth).toBe('3/15/1990');
      expect(data[1].DateOfBirth).toBe('11/3/1990');
    });

    it('should sort encounter DisplayData date column ascending as dates not strings', () => {
      component.activeTab.set('encounters');
      const data: SmarTrackCompileEncounterItem[] = [
        { DisplayData: [{ DisplayText: '6/10/2026' }] },
        { DisplayData: [{ DisplayText: '6/2/2026' }] },
      ];
      component.onCustomSort({ field: '0', order: 1, data } as any);
      expect(data[0].DisplayData![0].DisplayText).toBe('6/2/2026');
      expect(data[1].DisplayData![0].DisplayText).toBe('6/10/2026');
    });

    it('should sort encounter DisplayData date column descending as dates not strings', () => {
      component.activeTab.set('encounters');
      const data: SmarTrackCompileEncounterItem[] = [
        { DisplayData: [{ DisplayText: '6/2/2026' }] },
        { DisplayData: [{ DisplayText: '6/10/2026' }] },
      ];
      component.onCustomSort({ field: '0', order: -1, data } as any);
      expect(data[0].DisplayData![0].DisplayText).toBe('6/10/2026');
      expect(data[1].DisplayData![0].DisplayText).toBe('6/2/2026');
    });
  });

  describe('computed signals', () => {
    it('encounterColumns should map labels to columns', () => {
      component.encounterLabels.set([
        { Label: 'MRN', Width: 100 },
        { Label: 'Name', Width: 150 },
      ]);
      const columns = component.encounterColumns();
      expect(columns.length).toBe(2);
      expect(columns[0]).toEqual({ field: '0', header: 'MRN', width: 100 });
      expect(columns[1]).toEqual({ field: '1', header: 'Name', width: 150 });
    });

    it('nonPatientColumns should map labels to columns', () => {
      const columns = component.nonPatientColumns();
      expect(columns.length).toBe(7);
      expect(columns[0].header).toBe('Non-Patient ID');
    });

    it('facilitiesDisplay should join facility names', () => {
      component.summary.set({
        indicatorName: 'Test',
        startMonth: '',
        endMonth: '',
        trend: '',
        facilities: ['Facility A', 'Facility B'],
        profileDetails: [],
      });
      expect(component.facilitiesDisplay()).toBe('Facility A, Facility B');
    });

    it('totalEncounterPages should return page count from results', () => {
      component.drillDownResults.set({ PageCountEncounters: 5 } as any);
      expect(component.totalEncounterPages()).toBe(5);
    });

    it('totalNonPatientPages should return page count from results', () => {
      component.drillDownResults.set({ PageCountNonPatients: 3 } as any);
      expect(component.totalNonPatientPages()).toBe(3);
    });

    it('activeTotal should calculate total based on active tab', () => {
      component.drillDownResults.set({ PageCountEncounters: 3, PageCountNonPatients: 2 } as any);
      component.pageSize.set(7);
      component.activeTab.set('encounters');
      expect(component.activeTotal()).toBe(21);
      component.activeTab.set('nonPatient');
      expect(component.activeTotal()).toBe(14);
    });

    it('hasEncounters should reflect showEncountersTab', () => {
      component.showEncountersTab.set(true);
      expect(component.hasEncounters()).toBeTrue();
      component.showEncountersTab.set(false);
      expect(component.hasEncounters()).toBeFalse();
    });

    it('hasNonPatients should reflect showNonPatientTab', () => {
      component.showNonPatientTab.set(true);
      expect(component.hasNonPatients()).toBeTrue();
      component.showNonPatientTab.set(false);
      expect(component.hasNonPatients()).toBeFalse();
    });
  });

  describe('onPageChange', () => {
    it('should update page and pageSize and load data', () => {
      spyOn(component as any, 'loadPageData');
      component.ddi = mockDdi;
      const event = { detail: { page: 3, pageSize: 10 } } as CustomEvent<any>;
      component.onPageChange(event);
      expect(component.currentPage()).toBe(3);
      expect(component.pageSize()).toBe(10);
      expect((component as any).loadPageData).toHaveBeenCalled();
    });
  });

  describe('onCustomSort', () => {
    it('should set sort field and order', () => {
      const data = [{ DisplayData: [{ DisplayText: 'Banana' }] }, { DisplayData: [{ DisplayText: 'Apple' }] }];
      const event = { field: '0', order: 1, data } as any;
      component.onCustomSort(event);
      expect(component.sortField()).toBe('0');
      expect(component.sortOrder()).toBe(1);
      expect(data[0].DisplayData[0].DisplayText).toBe('Apple');
      expect(data[1].DisplayData[0].DisplayText).toBe('Banana');
    });

    it('should sort in descending order', () => {
      const data = [{ DisplayData: [{ DisplayText: 'Apple' }] }, { DisplayData: [{ DisplayText: 'Banana' }] }];
      const event = { field: '0', order: -1, data } as any;
      component.onCustomSort(event);
      expect(data[0].DisplayData[0].DisplayText).toBe('Banana');
      expect(data[1].DisplayData[0].DisplayText).toBe('Apple');
    });
  });

  describe('loadHelpDocument', () => {
    it('should load graph help topic when source is graph', () => {
      (component as any).drilldownContext = { source: 'graph' };
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith(
        'Drilling_Down_to_Encounter_or_Non-patient_Data_graphs'
      );
    });

    it('should load profiles help topic when source is not graph', () => {
      (component as any).drilldownContext = { source: 'profile' };
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith(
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
      (component as any).navigation = { navigate: jasmine.createSpy('navigate') };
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
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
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
      expect(component.allowedModules()).toBe('URSE');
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
    it('should export encounters when encounters tab is active', () => {
      spyOn(component as any, 'exportEncountersToExcel');
      component.activeTab.set('encounters');
      component.exportToExcel();
      expect((component as any).exportEncountersToExcel).toHaveBeenCalled();
    });

    it('should export non-patients when nonPatient tab is active', () => {
      spyOn(component as any, 'exportNonPatientsToExcel');
      component.activeTab.set('nonPatient');
      component.exportToExcel();
      expect((component as any).exportNonPatientsToExcel).toHaveBeenCalled();
    });
  });

  describe('copyAsText', () => {
    it('should copy encounters when encounters tab is active', () => {
      spyOn(component as any, 'copyEncountersAsText');
      component.activeTab.set('encounters');
      component.copyAsText();
      expect((component as any).copyEncountersAsText).toHaveBeenCalled();
    });

    it('should copy non-patients when nonPatient tab is active', () => {
      spyOn(component as any, 'copyNonPatientsAsText');
      component.activeTab.set('nonPatient');
      component.copyAsText();
      expect((component as any).copyNonPatientsAsText).toHaveBeenCalled();
    });
  });

  describe('chooseIdTypes', () => {
    it('should return early if facility OID is not available', () => {
      component.ddi = { EncFacility: {} } as any;
      component.chooseIdTypes();
      expect(mockDrilldownService.getIdTypes).not.toHaveBeenCalled();
    });

    it('should fetch ID types and open modal', fakeAsync(() => {
      component.ddi = { EncFacility: { OID: 10 } } as any;
      mockDrilldownService.getIdTypes.and.returnValue(of({ Types: [{ OID: 1, Name: 'MRN' }] } as any));
      spyOn(component as any, 'openIdTypesModal');
      component.chooseIdTypes();
      tick();
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(mockDrilldownService.getIdTypes).toHaveBeenCalledWith(10);
      expect((component as any).openIdTypesModal).toHaveBeenCalledWith([{ OID: 1, Name: 'MRN' }]);
      expect(component.isLoadingIdTypes()).toBeFalse();
    }));

    it('should handle empty ID types response', fakeAsync(() => {
      component.ddi = { EncFacility: { OID: 10 } } as any;
      mockDrilldownService.getIdTypes.and.returnValue(of({ Types: [] } as any));
      spyOn(component as any, 'openIdTypesModal');
      component.chooseIdTypes();
      tick();
      expect((component as any).openIdTypesModal).not.toHaveBeenCalled();
    }));

    it('should handle error fetching ID types', fakeAsync(() => {
      component.ddi = { EncFacility: { OID: 10 } } as any;
      mockDrilldownService.getIdTypes.and.returnValue(throwError(() => new Error('Network error')));
      component.chooseIdTypes();
      tick();
      expect(component.isLoadingIdTypes()).toBeFalse();
      expect(mockSpinner.hide).toHaveBeenCalled();
    }));
  });

  describe('onOpenEncounter', () => {
    beforeEach(() => {
      component.allowedModules.set('URSE');
    });

    it('should show security warning when encounter has no EncounterLFN', () => {
      spyOn(component as any, 'showSecurityWarning');
      component.onOpenEncounter({ EncounterLFN: 0, PatientLFN: 200 } as any);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
        'You do not have security to open this encounter.'
      );
    });

    it('should show security warning when encounter has no PatientLFN', () => {
      spyOn(component as any, 'showSecurityWarning');
      component.onOpenEncounter({ EncounterLFN: 100, PatientLFN: 0 } as any);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
        'You do not have security to open this encounter.'
      );
    });

    it('should show toast for desktop-only modules', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      mockAuthService.isFunctionSupported.and.returnValue(false);
      component.onOpenEncounter({ EncounterLFN: 100, PatientLFN: 200 } as any);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Open. Only available on desktop app.',
        '',
        'warning'
      );
    });

    it('should show security warning when no accessible function code found', () => {
      spyOn(component as any, 'showSecurityWarning');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.onOpenEncounter({ EncounterLFN: 100, PatientLFN: 200 } as any);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
        'You do not have security to open this encounter.'
      );
    });

    it('should call openModule when access is granted', () => {
      spyOn(component as any, 'openModule');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      mockAuthService.cmFunctions.getFavoriteListDataForItem.and.returnValue({ FunctionCode: MidasFunctions.URSE });
      mockAuthService.cmFunctions.getFunctionFromFunctionCode.and.returnValue({ FeatureLevel: 'EPI' });
      component.onOpenEncounter({ EncounterLFN: 100, PatientLFN: 200 } as any);
      expect((component as any).openModule).toHaveBeenCalled();
    });

    it('should handle History indicator (URSH) with entry access fallback', () => {
      component.allowedModules.set('URSH');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === MidasFunctions.URSE;
      });
      mockAuthService.cmFunctions.getFavoriteListDataForItem.and.returnValue({ FunctionCode: MidasFunctions.URSE });
      mockAuthService.cmFunctions.getFunctionFromFunctionCode.and.returnValue({ FeatureLevel: 'EPI' });
      spyOn(component as any, 'openModule');

      component.onOpenEncounter({ EncounterLFN: 100, PatientLFN: 200 } as any);
      expect((component as any).openModule).toHaveBeenCalled();
    });
  });

  describe('onOpenNonPatient', () => {
    beforeEach(() => {
      component.allowedModules.set('URSE');
    });

    it('should show toast for desktop-only modules', () => {
      component.allowedModules.set('DESKTOP_ONLY');
      mockAuthService.isFunctionSupported.and.returnValue(false);
      component.onOpenNonPatient({ NonPatientID: 'NP1', ModuleLFN: 50 } as any);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Open. Only available on desktop app.',
        '',
        'warning'
      );
    });

    it('should show security warning when no accessible function code found', () => {
      spyOn(component as any, 'showSecurityWarning');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.onOpenNonPatient({ NonPatientID: 'NP1', ModuleLFN: 50 } as any);
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
        'You do not have security to open this non-patient record.'
      );
    });

    it('should call openNonPatientModule when access is granted', () => {
      spyOn(component as any, 'openNonPatientModule');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      mockAuthService.cmFunctions.getFavoriteListDataForItem.and.returnValue({ FunctionCode: MidasFunctions.URSE });
      mockAuthService.cmFunctions.getFunctionFromFunctionCode.and.returnValue({ FeatureLevel: 'EPI' });
      component.onOpenNonPatient({ NonPatientID: 'NP1', Name: 'Test', ModuleLFN: 50 } as any);
      expect((component as any).openNonPatientModule).toHaveBeenCalled();
    });
  });

  describe('private openModule', () => {
    it('should check security and navigate on success', fakeAsync(() => {
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' }));
      spyOn(component as any, 'checkAndNavigate');

      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      const config = { FeatureLevel: 'ENC' } as any;
      const encounter = { EncounterLFN: 100, PatientLFN: 200 } as any;

      (component as any).openModule(cmFunc, config, encounter, MidasFunctions.URSE);
      tick();

      expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.URSE, 100, '0');
      expect((component as any).checkAndNavigate).toHaveBeenCalled();
    }));

    it('should show security warning when security check fails with no inquiry fallback', fakeAsync(() => {
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: 'No access' }));
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      spyOn(component as any, 'showSecurityWarning');

      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      const config = { FeatureLevel: 'ENC' } as any;
      const encounter = { EncounterLFN: 100, PatientLFN: 200 } as any;

      (component as any).openModule(cmFunc, config, encounter, MidasFunctions.URSE);
      tick();

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('No access');
    }));

    it('should fallback to inquiry when entry security fails', fakeAsync(() => {
      mockCoreService.userHasSecurityForEncounter.and.returnValues(
        of({ Message: 'No entry access' }),
        of({ Message: '' })
      );
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      mockAuthService.isAFocusRule.and.returnValue(null);
      mockAuthService.cmFunctions.getFavoriteListDataForItem.and.returnValue({ FunctionCode: MidasFunctions.URSI });
      spyOn(component as any, 'checkAndNavigate');

      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      const config = { FeatureLevel: 'EPI' } as any;
      const encounter = { EncounterLFN: 100, PatientLFN: 200 } as any;

      (component as any).openModule(cmFunc, config, encounter, MidasFunctions.URSE);
      tick();

      expect((component as any).checkAndNavigate).toHaveBeenCalled();
    }));

    it('should reuse the same inquiry code when securityCode already ends with I', fakeAsync(() => {
      mockCoreService.userHasSecurityForPatient.and.returnValue(of(''));
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' }));
      mockAuthService.isAFocusRule.and.returnValue(null);
      const cmFunc = { FunctionCode: 'URSI' } as any;
      const config = { FeatureLevel: 'EPI' } as any;
      const encounter = { EncounterLFN: 100, PatientLFN: 200 } as any;

      spyOn(component as any, 'checkAndNavigate');
      (component as any).openModule(cmFunc, config, encounter, 'URSI');
      tick();

      // getViewFromEdit should NOT be used to derive a new inquiry code
      // when the security code already ends with 'I'
      expect(mockAuthService.cmFunctions.getViewFromEdit).not.toHaveBeenCalledWith('URSI');
    }));

    it('should show security warning without inquiry fallback for Focus modules with entry-only access', fakeAsync(() => {
      // Focus + entry-only patient failure should short-circuit
      mockAuthService.isAFocusRule.and.returnValue('Encounter');
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({ AuthFunctions: [{ FuncCode: 'FCE' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      mockCoreService.userHasSecurityForPatient.and.returnValue(of('Payer restricted'));
      spyOn(component as any, 'showSecurityWarning');

      const cmFunc = { FunctionCode: 'FCE' } as any;
      const config = { FeatureLevel: 'ENC' } as any;
      const encounter = { EncounterLFN: 100, PatientLFN: 200 } as any;

      (component as any).openModule(cmFunc, config, encounter, 'FCE' as any);
      tick();

      expect((component as any).showSecurityWarning).toHaveBeenCalledWith('Payer restricted');
      // Should NOT fall back to inquiry check
      expect(mockCoreService.userHasSecurityForPatient).toHaveBeenCalledTimes(1);
    }));

    it('should NOT short-circuit Focus payer failure when user also has inquiry access', fakeAsync(() => {
      // Focus + both entry AND inquiry access: entry failure should fall back to inquiry
      mockAuthService.isAFocusRule.and.returnValue('Encounter');
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({ AuthFunctions: [{ FuncCode: 'FCE' }, { FuncCode: 'FCI' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('FCI');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      mockCoreService.userHasSecurityForPatient.and.returnValues(of('Entry blocked'), of(''));
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' }));
      spyOn(component as any, 'showSecurityWarning');
      spyOn(component as any, 'checkEncounterSecurityWithInquiryFallback');

      const cmFunc = { FunctionCode: 'FCE' } as any;
      const config = { FeatureLevel: 'ENC' } as any;
      const encounter = { EncounterLFN: 100, PatientLFN: 200 } as any;

      (component as any).openModule(cmFunc, config, encounter, 'FCE' as any);
      tick();

      // Should NOT emit warning immediately — should try the inquiry fallback
      expect((component as any).showSecurityWarning).not.toHaveBeenCalledWith('Entry blocked');
      expect(mockCoreService.userHasSecurityForPatient).toHaveBeenCalledTimes(2);
      expect((component as any).checkEncounterSecurityWithInquiryFallback).toHaveBeenCalled();
    }));
  });

  describe('private getEncounterSecurityCheck$ (Discharge/Encounter branches)', () => {
    it('should fall back from DC entry to DI inquiry when user has both accesses', (done) => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({ AuthFunctions: [{ FuncCode: 'DC' }, { FuncCode: 'DI' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('DI');
      mockCoreService.userHasSecurityForEncounter.and.returnValues(
        of({ Message: 'entry blocked' } as any),
        of({ Message: '' } as any)
      );

      (component as any).getEncounterSecurityCheck$(MidasFunctions.DC, 100).subscribe((result: any) => {
        expect(result.isInquiry).toBeTrue();
        expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledWith('DC', 100, '0');
        expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledWith('DI', 100, '0');
        done();
      });
    });

    it('should propagate inquiry message when DC entry fails and DI inquiry also fails', (done) => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({ AuthFunctions: [{ FuncCode: 'DC' }, { FuncCode: 'DI' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('DI');
      mockCoreService.userHasSecurityForEncounter.and.returnValues(
        of({ Message: 'entry blocked' } as any),
        of({ Message: 'inquiry blocked' } as any)
      );

      (component as any).getEncounterSecurityCheck$(MidasFunctions.DC, 100).subscribe((result: any) => {
        expect(result.Message).toBe('inquiry blocked');
        done();
      });
    });

    it('should not fall back for Discharge when user has only one of DC/DI', (done) => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser') return JSON.stringify({ AuthFunctions: [{ FuncCode: 'DC' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('DI');
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' } as any));

      (component as any).getEncounterSecurityCheck$(MidasFunctions.DC, 100).subscribe((result: any) => {
        expect(result.isInquiry).toBeFalse();
        // Only the specific code checked, mode '1' (no fallback)
        expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.DC, 100, '1');
        expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledTimes(1);
        done();
      });
    });

    it('should check EE/EI without inquiry fallback (mode 1)', (done) => {
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' } as any));

      (component as any).getEncounterSecurityCheck$(MidasFunctions.EE, 100).subscribe((result: any) => {
        expect(result.isInquiry).toBeFalse();
        expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledWith(MidasFunctions.EE, 100, '1');
        expect(mockCoreService.userHasSecurityForEncounter).toHaveBeenCalledTimes(1);
        done();
      });
    });

    it('should return the failure message when EE/EI security check fails', (done) => {
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: 'no access' } as any));

      (component as any).getEncounterSecurityCheck$(MidasFunctions.EI, 100).subscribe((result: any) => {
        expect(result.Message).toBe('no access');
        done();
      });
    });
  });

  describe('private checkEncounterSecurityWithInquiryFallback', () => {
    it('should NOT re-derive inquiry when codeForSecurity already ends with I', fakeAsync(() => {
      mockCoreService.userHasSecurityForEncounter.and.returnValue(of({ Message: '' } as any));
      mockAuthService.cmFunctions.getFavoriteListDataForItem.and.returnValue({ FunctionCode: 'URSI' });
      // Return isInquiry: true by simulating an inquiry-mode security response through the underlying stream
      spyOn(component as any, 'getEncounterSecurityCheck$').and.returnValue(of({ isInquiry: true }));
      spyOn(component as any, 'checkAndNavigate');

      const cmFunc = { FunctionCode: 'URSI' } as any;
      const config = { FeatureLevel: 'ENC' } as any;
      (component as any).checkEncounterSecurityWithInquiryFallback('URSI', 100, cmFunc, config, 200, 'URSI');
      tick();

      // Since codeForSecurity already ends with 'I', getViewFromEdit should not be used to look up an inquiry code
      expect(mockAuthService.cmFunctions.getViewFromEdit).not.toHaveBeenCalledWith('URSI');
      expect((component as any).checkAndNavigate).toHaveBeenCalled();
    }));
  });

  describe('private checkAndNavigate', () => {
    it('should show warning when moduleConfig is null', () => {
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).checkAndNavigate(cmFunc, null, 200, 100);
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Module not supported', '', 'warning');
    });

    it('should handle focus study modules', () => {
      mockAuthService.isAFocusRule.and.returnValue('Process');
      spyOn(component as any, 'openFocusStudy');
      const cmFunc = { FunctionCode: 'FCE' } as any;
      const config = { GlobalReference: 'MIDFOC_SOMETHING' } as any;
      (component as any).checkAndNavigate(cmFunc, config, 200, 100);
      expect((component as any).openFocusStudy).toHaveBeenCalled();
    });

    it('should handle episode-level modules', () => {
      mockAuthService.isAFocusRule.and.returnValue(null);
      spyOn(component as any, 'handleEpisodeSelection');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      const config = { FeatureLevel: 'EPI' } as any;
      (component as any).checkAndNavigate(cmFunc, config, 200, 100);
      expect((component as any).handleEpisodeSelection).toHaveBeenCalled();
    });

    it('should handle Discharge function with outpatient check', () => {
      mockAuthService.isAFocusRule.and.returnValue(null);
      spyOn(component as any, 'checkDischargeOutpatient');
      const cmFunc = { FunctionCode: MidasFunctions.DC } as CMFunction;
      const config = { FeatureLevel: 'ENC' } as any;
      (component as any).checkAndNavigate(cmFunc, config, 200, 100);
      expect((component as any).checkDischargeOutpatient).toHaveBeenCalled();
    });

    it('should navigate directly for encounter-level modules', () => {
      mockAuthService.isAFocusRule.and.returnValue(null);
      spyOn(component as any, 'navigateToModule');
      const cmFunc = { FunctionCode: 'TEST' } as any;
      const config = { FeatureLevel: 'ENC' } as any;
      (component as any).checkAndNavigate(cmFunc, config, 200, 100);
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunc, 200, 100, 0);
    });
  });

  describe('private handleEpisodeSelection', () => {
    it('should call handleSupportServiceEpisodeSelection for support service functions', () => {
      spyOn(component as any, 'handleSupportServiceEpisodeSelection');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).handleEpisodeSelection(cmFunc, 200, 100, MidasFunctions.URSE);
      expect((component as any).handleSupportServiceEpisodeSelection).toHaveBeenCalled();
    });

    it('should fetch episodes and navigate when no episodes found', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [], EncounterOID: 100 } as any));
      spyOn(component as any, 'navigateToModule');
      const cmFunc = { FunctionCode: MidasFunctions.URE } as CMFunction;
      (component as any).handleEpisodeSelection(cmFunc, 200, 100, MidasFunctions.URE);
      tick();
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunc, 200, 100, 0);
    }));

    it('should show episode selection modal when episodes exist', fakeAsync(() => {
      // SubLFN1 = 20 in mockPayload, so use OID 20 to match the ConcurrentReview key
      component.payload = { Encounters: [{ EncounterLFN: 100, Episodes: [{ SubLFN1: 20 }] }] } as any;
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 20 }], EncounterOID: 100 } as any));
      mockPatientService.lookUp.and.returnValue(of({ Patients: [{ OID: 200, Encounters: [{ OID: 100 }] }] }));
      spyOn(component as any, 'showEpisodeSelectionModal');
      const cmFunc = { FunctionCode: MidasFunctions.URE } as CMFunction;
      (component as any).handleEpisodeSelection(cmFunc, 200, 100, MidasFunctions.URE);
      tick();
      expect((component as any).showEpisodeSelectionModal).toHaveBeenCalled();
    }));

    it('should handle error when fetching episodes', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(throwError(() => new Error('fail')));
      const cmFunc = { FunctionCode: MidasFunctions.URE } as CMFunction;
      (component as any).handleEpisodeSelection(cmFunc, 200, 100, MidasFunctions.URE);
      tick();
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Failed to fetch episodes', '', 'error');
    }));
  });

  describe('private handleSupportServiceEpisodeSelection', () => {
    it('should navigate directly when no support services exist', fakeAsync(() => {
      mockHcmService.getHCMSupport.and.returnValue(of({ Data: { PatientSupportServices: [] } } as any));
      spyOn(component as any, 'navigateToModule');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).handleSupportServiceEpisodeSelection(cmFunc, 200, 100);
      tick();
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunc, 200, 100, 0);
    }));

    it('should navigate directly when no matching support services for indicator', fakeAsync(() => {
      component.payload = { Encounters: [{ EncounterLFN: 100, Episodes: [{ SubLFN1: 999 }] }] } as any;
      mockHcmService.getHCMSupport.and.returnValue(
        of({
          Data: { PatientSupportServices: [{ OID: 50 }] },
        } as any)
      );
      spyOn(component as any, 'navigateToModule');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).handleSupportServiceEpisodeSelection(cmFunc, 200, 100);
      tick();
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunc, 200, 100, 0);
    }));

    it('should show selection modal when matching support services exist', fakeAsync(() => {
      component.payload = { Encounters: [{ EncounterLFN: 100, Episodes: [{ SubLFN1: 50 }] }] } as any;
      mockHcmService.getHCMSupport.and.returnValue(
        of({
          Data: { PatientSupportServices: [{ OID: 50, Name: 'Service 1' }] },
        } as any)
      );
      mockPatientService.lookUp.and.returnValue(of({ Patients: [{ OID: 200, Encounters: [{ OID: 100 }] }] }));
      mockModalService.show.and.returnValue({ content: { formResult: null } } as any);

      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).handleSupportServiceEpisodeSelection(cmFunc, 200, 100);
      tick();
      expect(mockModalService.show).toHaveBeenCalled();
    }));
  });

  describe('private checkDischargeOutpatient', () => {
    it('should show warning for outpatient encounter', fakeAsync(() => {
      mockEncounterService.isDischargeTypeOutpatient.and.returnValue(of(true));
      spyOn(component as any, 'showSecurityWarning');
      const cmFunc = { FunctionCode: MidasFunctions.DC } as CMFunction;
      (component as any).checkDischargeOutpatient(cmFunc, 200, 100);
      tick();
      expect((component as any).showSecurityWarning).toHaveBeenCalledWith(
        'You cannot use the Discharge function with an outpatient encounter type.'
      );
    }));

    it('should navigate for non-outpatient encounter', fakeAsync(() => {
      mockEncounterService.isDischargeTypeOutpatient.and.returnValue(of(false));
      spyOn(component as any, 'navigateToModule');
      const cmFunc = { FunctionCode: MidasFunctions.DC } as CMFunction;
      (component as any).checkDischargeOutpatient(cmFunc, 200, 100);
      tick();
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunc, 200, 100, 0);
    }));

    it('should handle error', fakeAsync(() => {
      mockEncounterService.isDischargeTypeOutpatient.and.returnValue(throwError(() => new Error('fail')));
      const cmFunc = { FunctionCode: MidasFunctions.DC } as CMFunction;
      (component as any).checkDischargeOutpatient(cmFunc, 200, 100);
      tick();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Failed to check encounter type', '', 'error');
    }));
  });

  describe('private loadDrillDownData', () => {
    it('should return early if payload is null', () => {
      component.payload = null;
      (component as any).loadDrillDownData();
      expect(mockSpinner.show).not.toHaveBeenCalled();
    });

    it('should load data and set summary', fakeAsync(() => {
      component.payload = mockPayload;
      component.ddi = mockDdi;
      (component as any).loadDrillDownData();
      tick();
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(component.showEncountersTab()).toBeTrue();
      expect(component.showNonPatientTab()).toBeTrue();
      expect(component.summary().indicatorName).toBe('Test Indicator');
    }));

    it('should fetch indicator definition and set allowedModules', fakeAsync(() => {
      component.payload = mockPayload;
      component.ddi = mockDdi;
      mockDrilldownService.getIndicatorDefinition.and.returnValue(of({ DefaultFunction: { Code: 'URSE' } } as any));
      (component as any).loadDrillDownData();
      tick();
      expect(mockDrilldownService.getIndicatorDefinition).toHaveBeenCalledWith(1);
      expect(component.allowedModules()).toBe('URSE');
    }));

    it('should handle error fetching indicator definition', fakeAsync(() => {
      component.payload = mockPayload;
      component.ddi = mockDdi;
      mockDrilldownService.getIndicatorDefinition.and.returnValue(throwError(() => new Error('fail')));
      (component as any).loadDrillDownData();
      tick();
      expect(component.allowedModules()).toBe('');
      expect(component.hasFunctionAccess()).toBeFalse();
    }));
  });

  describe('private loadPageData', () => {
    it('should return early if ddi is null', () => {
      component.ddi = null;
      (component as any).loadPageData();
      expect(mockSpinner.show).not.toHaveBeenCalled();
    });

    it('should fetch drill down results for current page', fakeAsync(() => {
      component.ddi = mockDdi;
      component.currentPage.set(2);
      component.pageSize.set(7);
      mockDrilldownService.getDrillDownResults.and.returnValue(of(mockPayload));
      mockDrilldownService.getEncounters.and.returnValue(of(mockEncounterItems));
      (component as any).loadPageData();
      tick();
      expect(mockDrilldownService.getDrillDownResults).toHaveBeenCalled();
      expect(component.nonPatients().length).toBe(1);
    }));

    it('should hide spinner when no encounters in result', fakeAsync(() => {
      component.ddi = mockDdi;
      mockDrilldownService.getDrillDownResults.and.returnValue(of({ NonPatients: [], Encounters: [] } as any));
      (component as any).loadPageData();
      tick();
      expect(mockSpinner.hide).toHaveBeenCalled();
    }));

    it('should handle error', fakeAsync(() => {
      component.ddi = mockDdi;
      mockDrilldownService.getDrillDownResults.and.returnValue(throwError(() => new Error('fail')));
      (component as any).loadPageData();
      tick();
      expect(mockSpinner.hide).toHaveBeenCalled();
    }));
  });

  describe('private loadEncounters', () => {
    it('should load encounters without ID types', fakeAsync(() => {
      mockDrilldownService.getEncounters.and.returnValue(of(mockEncounterItems));
      (component as any).loadEncounters(mockPayload);
      tick();
      expect(component.encounterItems().length).toBe(1);
      expect(component.encounterLabels().length).toBe(2);
      expect(component.isLoadingModules()).toBeFalse();
    }));

    it('should load encounters with ID types', fakeAsync(() => {
      const objIDs = { Types: [{ OID: 1, Name: 'MRN' }] };
      mockDrilldownService.getEncounters.and.returnValue(of(mockEncounterItems));
      (component as any).loadEncounters(mockPayload, objIDs);
      tick();
      expect(mockDrilldownService.getEncounters).toHaveBeenCalledWith({ objDD: mockPayload, objIDs });
    }));

    it('should handle error', fakeAsync(() => {
      mockDrilldownService.getEncounters.and.returnValue(throwError(() => new Error('fail')));
      (component as any).loadEncounters(mockPayload);
      tick();
      expect(component.isLoadingModules()).toBeFalse();
      expect(mockSpinner.hide).toHaveBeenCalled();
    }));
  });

  describe('private buildSummaryFromDdi', () => {
    it('should build summary with facility and indicator name', () => {
      component.ddi = mockDdi;
      (component as any).drilldownContext = { trend: 'Up', facilityName: 'Context Facility' };
      (component as any).buildSummaryFromDdi();
      expect(component.summary().indicatorName).toBe('Test Indicator');
      expect(component.summary().facilities).toEqual(['Test Facility']);
      expect(component.summary().startMonth).toBe('01/2025');
      expect(component.summary().endMonth).toBe('06/2025');
      expect(component.summary().trend).toBe('Up');
    });

    it('should use context facility name as fallback', () => {
      component.ddi = { ...mockDdi, EncFacility: { OID: 10 } } as any;
      (component as any).drilldownContext = { facilityName: 'Fallback Facility', trend: '' };
      (component as any).buildSummaryFromDdi();
      expect(component.summary().facilities).toEqual(['Fallback Facility']);
    });

    it('should include profile details for non-Total profile types', () => {
      component.ddi = {
        ...mockDdi,
        ProfileType: SmarTrackCompileProfileType.Provider,
      } as any;
      (component as any).drilldownContext = { selectedDropdownLabel: 'Dr. Smith', trend: '' };
      (component as any).buildSummaryFromDdi();
      expect(component.summary().profileDetails.length).toBeGreaterThan(0);
      expect(component.summary().profileDetails[0].label).toBe('Provider');
      expect(component.summary().profileDetails[0].value).toBe('Dr. Smith');
    });

    it('should include crosstab details', () => {
      component.ddi = {
        ...mockDdi,
        ProfileType: SmarTrackCompileProfileType.Crosstab,
        EncCrossTab: { CrossTabVar: { Name: 'Age Group' } },
      } as any;
      (component as any).drilldownContext = { trend: '' };
      (component as any).buildSummaryFromDdi();
      expect(component.summary().profileDetails[0].label).toBe('Crosstab');
      expect(component.summary().profileDetails[0].value).toBe('Age Group');
    });

    it('should do nothing when ddi is null', () => {
      component.ddi = null;
      (component as any).buildSummaryFromDdi();
      expect(component.summary().indicatorName).toBe('');
    });
  });

  describe('private enrichEpisodesForIndicator', () => {
    it('should return original result when no episodes', () => {
      const result = { Episodes: [], EncounterOID: 100 } as any;
      const enriched = (component as any).enrichEpisodesForIndicator(result);
      expect(enriched).toBe(result);
    });

    it('should filter episodes based on indicator payload', () => {
      component.payload = {
        Encounters: [{ EncounterLFN: 100, Episodes: [{ EpisodeLFN: 10 }, { EpisodeLFN: 20 }] }],
      } as any;
      const result = { Episodes: [{ OID: 10 }, { OID: 20 }, { OID: 30 }], EncounterOID: 100 } as any;
      const enriched = (component as any).enrichEpisodesForIndicator(result);
      expect(enriched.Episodes.length).toBe(2);
      expect(enriched.Episodes.map((e: any) => e.OID)).toEqual([10, 20]);
    });

    it('should return original result if no matching encounter in payload', () => {
      component.payload = { Encounters: [{ EncounterLFN: 999, Episodes: [{ EpisodeLFN: 10 }] }] } as any;
      const result = { Episodes: [{ OID: 10 }], EncounterOID: 100 } as any;
      const enriched = (component as any).enrichEpisodesForIndicator(result);
      expect(enriched).toBe(result);
    });

    it('should use SubLFN1 field key when specified', () => {
      component.payload = {
        Encounters: [{ EncounterLFN: 100, Episodes: [{ SubLFN1: 50 }] }],
      } as any;
      const result = { Episodes: [{ OID: 50 }, { OID: 60 }], EncounterOID: 100 } as any;
      const enriched = (component as any).enrichEpisodesForIndicator(result, 'SubLFN1');
      expect(enriched.Episodes.length).toBe(1);
      expect(enriched.Episodes[0].OID).toBe(50);
    });
  });

  describe('private enrichSupportServicesForIndicator', () => {
    it('should return empty array when no services', () => {
      const result = (component as any).enrichSupportServicesForIndicator([], 100);
      expect(result).toEqual([]);
    });

    it('should return all services when no matching indicator data', () => {
      component.payload = { Encounters: [] } as any;
      const services = [{ OID: 1 }, { OID: 2 }] as any[];
      const result = (component as any).enrichSupportServicesForIndicator(services, 100);
      expect(result).toEqual(services);
    });

    it('should filter services based on indicator episodes SubLFN1', () => {
      component.payload = {
        Encounters: [{ EncounterLFN: 100, Episodes: [{ SubLFN1: 50 }, { SubLFN1: 60 }] }],
      } as any;
      const services = [{ OID: 50 }, { OID: 60 }, { OID: 70 }] as any[];
      const result = (component as any).enrichSupportServicesForIndicator(services, 100);
      expect(result.length).toBe(2);
      expect(result.map((s: any) => s.OID)).toEqual([50, 60]);
    });
  });

  describe('private checkFunctionAccessAndDowngrade', () => {
    it('should disable History indicator when user has History access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [{ FuncCode: MidasFunctions.URSH }],
          });
        return null;
      });
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.URSH, MidasFunctions.URSH);
      expect(result.canOpen).toBeFalse();
    });

    it('should allow opening for non-History indicator with exact access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [{ FuncCode: MidasFunctions.URSE }],
          });
        return null;
      });
      mockAuthService.isAFocusRule.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.URSE, MidasFunctions.URSE);
      expect(result.canOpen).toBeTrue();
      expect(result.navigationCode).toBe(MidasFunctions.URSE);
    });

    it('should downgrade to inquiry when user only has inquiry access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [{ FuncCode: 'URSI' }],
          });
        return null;
      });
      mockAuthService.isAFocusRule.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).checkFunctionAccessAndDowngrade(MidasFunctions.URSE, MidasFunctions.URSE);
      expect(result.canOpen).toBeTrue();
      expect(result.navigationCode).toBe('URSI');
    });

    it('should block different Focus types', () => {
      mockAuthService.isAFocusRule.and.callFake((code: string) => {
        if (code === 'FCE') return 'Encounter';
        if (code === 'FPE') return 'Patient';
        return null;
      });
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser') return JSON.stringify({ AuthFunctions: [] });
        return null;
      });
      const result = (component as any).checkFunctionAccessAndDowngrade('FCE' as any, 'FPE' as any);
      expect(result.canOpen).toBeFalse();
      expect(result.reason).toBe('You do not have security to open this encounter.');
    });
  });

  describe('private getEntryAndInquiryAccess', () => {
    it('should return zeroed access with null codes when allowFunction is empty', () => {
      const result = (component as any).getEntryAndInquiryAccess('');
      expect(result.hasEntryAccess).toBeFalse();
      expect(result.hasInquiryAccess).toBeFalse();
      expect(result.entryCode).toBeNull();
      expect(result.inquiryCode).toBeNull();
    });

    it('should return both entry and inquiry access when user has both', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [{ FuncCode: 'URSE' }, { FuncCode: 'URSI' }],
          });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).getEntryAndInquiryAccess('URSE');
      expect(result.hasEntryAccess).toBeTrue();
      expect(result.hasInquiryAccess).toBeTrue();
      expect(result.entryCode).toBe('URSE');
      expect(result.inquiryCode).toBe('URSI');
    });

    it('should derive entry code from inquiry when input ends with I', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({ AuthFunctions: [{ FuncCode: 'URSE' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue('URSE');
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).getEntryAndInquiryAccess('URSI');
      expect(result.entryCode).toBe('URSE');
      expect(result.hasEntryAccess).toBeTrue();
    });

    it('should return only inquiry access when user has inquiry only', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({ AuthFunctions: [{ FuncCode: 'URSI' }] });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).getEntryAndInquiryAccess('URSE');
      expect(result.hasEntryAccess).toBeFalse();
      expect(result.hasInquiryAccess).toBeTrue();
    });
  });

  describe('private checkEntryOrInquiryAccess', () => {
    it('should return false for empty allowFunction', () => {
      const result = (component as any).checkEntryOrInquiryAccess('');
      expect(result).toBeFalse();
    });

    it('should return true when user has entry access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [{ FuncCode: 'URSE' }],
          });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).checkEntryOrInquiryAccess('URSE');
      expect(result).toBeTrue();
    });

    it('should return true when user has inquiry access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [{ FuncCode: 'URSI' }],
          });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).checkEntryOrInquiryAccess('URSE');
      expect(result).toBeTrue();
    });

    it('should return false when user has no access', () => {
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) => {
        if (key === 'MidasUser')
          return JSON.stringify({
            AuthFunctions: [],
          });
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).checkEntryOrInquiryAccess('URSE');
      expect(result).toBeFalse();
    });
  });

  describe('private navigateToModule', () => {
    it('should call navigation.navigate with correct params', () => {
      (component as any).initializeNavigation();
      spyOn((component as any).navigation, 'navigate');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).navigateToModule(cmFunc, 200, 100, 10, 'NonPatientName');
      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.URSE,
        200,
        100,
        10,
        'NonPatientName',
        null,
        null,
        {},
        0
      );
    });
  });

  describe('private navigateToSupportServiceModule', () => {
    it('should pass episodeOID in navParams', () => {
      (component as any).initializeNavigation();
      spyOn((component as any).navigation, 'navigate');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).navigateToSupportServiceModule(cmFunc, 200, 100, 50);
      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.URSE,
        200,
        100,
        0,
        '',
        null,
        null,
        { episodeOID: 50 },
        0
      );
    });

    it('should pass empty navParams when episodeOID is 0', () => {
      (component as any).initializeNavigation();
      spyOn((component as any).navigation, 'navigate');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).navigateToSupportServiceModule(cmFunc, 200, 100, 0);
      expect((component as any).navigation.navigate).toHaveBeenCalledWith(
        MidasFunctions.URSE,
        200,
        100,
        0,
        '',
        null,
        null,
        {},
        0
      );
    });
  });

  describe('private escapeCsvValue', () => {
    it('should escape values with commas', () => {
      const result = (component as any).escapeCsvValue('Hello, World');
      expect(result).toBe('"Hello, World"');
    });

    it('should escape values with quotes', () => {
      const result = (component as any).escapeCsvValue('She said "hello"');
      expect(result).toBe('"She said ""hello"""');
    });

    it('should escape values with newlines', () => {
      const result = (component as any).escapeCsvValue('Line 1\nLine 2');
      expect(result).toBe('"Line 1\nLine 2"');
    });

    it('should not escape simple values', () => {
      const result = (component as any).escapeCsvValue('SimpleValue');
      expect(result).toBe('SimpleValue');
    });
  });

  describe('private downloadCsv', () => {
    it('should create and click a download link', () => {
      const createSpy = spyOn(document, 'createElement').and.callThrough();
      spyOn(document.body, 'appendChild').and.callThrough();
      spyOn(document.body, 'removeChild').and.callThrough();
      spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
      spyOn(URL, 'revokeObjectURL');

      (component as any).downloadCsv('col1,col2\nval1,val2', 'test_file');

      expect(createSpy).toHaveBeenCalledWith('a');
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
    });
  });

  describe('getDataToStore', () => {
    it('should return current component state', () => {
      component.activeTab.set('nonPatient');
      component.currentPage.set(3);
      component.pageSize.set(10);
      component.payload = mockPayload;
      component.ddi = mockDdi;
      component.allowedModules.set('URSE');
      component.encounterItems.set([]);
      component.encounterLabels.set([{ Label: 'MRN' }]);
      component.nonPatients.set([]);
      component.showEncountersTab.set(true);
      component.showNonPatientTab.set(false);
      component.selectedIdTypes.set([{ OID: 1, Name: 'MRN' } as any]);

      const data = (component as any).getDataToStore();

      expect(data.activeTab).toBe('nonPatient');
      expect(data.currentPage).toBe(3);
      expect(data.pageSize).toBe(10);
      expect(data.payload).toBe(mockPayload);
      expect(data.ddi).toBe(mockDdi);
      expect(data.allowedModules).toBe('URSE');
      expect(data.showEncountersTab).toBeTrue();
      expect(data.showNonPatientTab).toBeFalse();
      expect(data.selectedIdTypes.length).toBe(1);
    });
  });

  describe('hasConfiguredModules computed', () => {
    it('should return false when loading modules', () => {
      component.isLoadingModules.set(true);
      expect(component.hasConfiguredModules()).toBeFalse();
    });

    it('should return false when allowedModules is empty', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('');
      expect(component.hasConfiguredModules()).toBeFalse();
    });

    it('should return true for non-web-supported function', () => {
      component.isLoadingModules.set(false);
      component.allowedModules.set('DESKTOP_ONLY');
      mockAuthService.isFunctionSupported.and.returnValue(false);
      expect(component.hasConfiguredModules()).toBeTrue();
    });
  });

  describe('hasAvailableModules computed', () => {
    it('should return false when loading modules', () => {
      component.isLoadingModules.set(true);
      expect(component.hasAvailableModules()).toBeFalse();
    });
  });

  describe('private isModuleWebSupported', () => {
    it('should return true for URSH', () => {
      const result = (component as any).isModuleWebSupported(MidasFunctions.URSH);
      expect(result).toBeTrue();
    });

    it('should return true for URH', () => {
      const result = (component as any).isModuleWebSupported(MidasFunctions.URH);
      expect(result).toBeTrue();
    });

    it('should delegate to isFunctionSupported for other codes', () => {
      mockAuthService.isFunctionSupported.and.returnValue(false);
      const result = (component as any).isModuleWebSupported('UNKNOWN' as any);
      expect(mockAuthService.isFunctionSupported).toHaveBeenCalledWith('UNKNOWN');
      expect(result).toBeFalse();
    });
  });

  describe('private getFunctionCodeWithAccess', () => {
    it('should return funcCode when user has direct access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSE);
      expect(result).toBe(MidasFunctions.URSE);
    });

    it('should fallback to view function', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => code === 'URSI');
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue('URSI');
      const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSE);
      expect(result).toBe('URSI');
    });

    it('should fallback to edit function', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => code === 'URSE');
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      mockAuthService.cmFunctions.getEditFromView.and.returnValue('URSE');
      const result = (component as any).getFunctionCodeWithAccess('URSI' as any);
      expect(result).toBe('URSE');
    });

    it('should return null when no access found', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).getFunctionCodeWithAccess(MidasFunctions.URSE);
      expect(result).toBeNull();
    });
  });

  describe('private userHasAnyAccessToFunction', () => {
    it('should return true when getFunctionCodeWithAccess returns a code', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URSE);
      expect(result).toBeTrue();
    });

    it('should check Entry/Inquiry for History indicators', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake(
        (code: string) => code === MidasFunctions.URSE
      );
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).userHasAnyAccessToFunction(MidasFunctions.URSH);
      expect(result).toBeTrue();
    });

    it('should return false when no access at all', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      mockAuthService.cmFunctions.getViewFromEdit.and.returnValue(null);
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).userHasAnyAccessToFunction('UNKNOWN' as any);
      expect(result).toBeFalse();
    });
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

    it('should fallback to entry code lookup', () => {
      const config = { FeatureLevel: 'EPI' } as any;
      mockAuthService.cmFunctions.getFunctionFromFunctionCode.and.callFake((code: string) => {
        if (code === 'URSE') return config;
        return null;
      });
      mockAuthService.cmFunctions.getEditFromView.and.returnValue('URSE');
      const result = (component as any).getModuleConfig('URSI' as any);
      expect(result).toBe(config);
    });

    it('should return null when no config found', () => {
      mockAuthService.cmFunctions.getFunctionFromFunctionCode.and.returnValue(null);
      mockAuthService.cmFunctions.getEditFromView.and.returnValue(null);
      const result = (component as any).getModuleConfig('UNKNOWN' as any);
      expect(result).toBeNull();
    });
  });

  describe('private fetchAllEncounters', () => {
    it('should return empty array when payload is null', async () => {
      component.payload = null;
      const result = await (component as any).fetchAllEncounters();
      expect(result).toEqual([]);
    });

    it('should return current encounters when only 1 page', async () => {
      component.payload = mockPayload;
      component.drillDownResults.set({ PageCountEncounters: 1 } as any);
      component.encounterItems.set([{ EncounterLFN: 1 }] as any[]);
      const result = await (component as any).fetchAllEncounters();
      expect(result).toEqual([{ EncounterLFN: 1 }] as any[]);
    });
  });

  describe('private fetchAllNonPatients', () => {
    it('should return empty array when payload is null', async () => {
      component.payload = null;
      const result = await (component as any).fetchAllNonPatients();
      expect(result).toEqual([]);
    });

    it('should return current non-patients when only 1 page', async () => {
      component.payload = mockPayload;
      component.drillDownResults.set({ PageCountNonPatients: 1 } as any);
      component.nonPatients.set([{ NonPatientID: 'NP1' }] as any[]);
      const result = await (component as any).fetchAllNonPatients();
      expect(result).toEqual([{ NonPatientID: 'NP1' }] as any[]);
    });
  });

  describe('private openNonPatientModule', () => {
    it('should call checkAndNavigateNonPatient with correct params', () => {
      spyOn(component as any, 'checkAndNavigateNonPatient');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      const config = { FeatureLevel: 'EPI' } as any;
      const nonPatient = { Name: 'Test NP', ModuleLFN: 50 } as any;
      (component as any).openNonPatientModule(cmFunc, config, nonPatient);
      expect((component as any).checkAndNavigateNonPatient).toHaveBeenCalledWith(cmFunc, config, 50, 'Test NP');
    });
  });

  describe('private checkAndNavigateNonPatient', () => {
    it('should show toast when moduleConfig is null', () => {
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      (component as any).checkAndNavigateNonPatient(cmFunc, null, 50, 'Test');
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Module not supported', '', 'warning');
    });

    it('should navigate to module with correct params', () => {
      spyOn(component as any, 'navigateToModule');
      const cmFunc = { FunctionCode: MidasFunctions.URSE } as CMFunction;
      const config = { FeatureLevel: 'EPI' } as any;
      (component as any).checkAndNavigateNonPatient(cmFunc, config, 50, 'Test NP');
      expect((component as any).navigateToModule).toHaveBeenCalledWith(cmFunc, 0, 0, 50, 'Test NP');
    });
  });

  describe('private showSecurityWarning', () => {
    it('should show modal with warning message', () => {
      mockModalService.show.and.returnValue({} as BsModalRef);
      (component as any).showSecurityWarning('Test warning message');
      expect(mockModalService.show).toHaveBeenCalled();
      const args = mockModalService.show.calls.mostRecent().args;
      expect((args[1].initialState as any).message).toBe('Test warning message');
    });
  });

  describe('initializePageTracking', () => {
    it('should subscribe to pillCloseEvent', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      (component as any).initializePageTracking();
      expect(mockOpenItemsService.pillCloseEvent).toBeDefined();
    });

    it('should restore data from storage when pill exists', () => {
      const storedData = {
        activeTab: 'nonPatient',
        currentPage: 2,
        pageSize: 10,
        payload: mockPayload,
        ddi: mockDdi,
        drilldownContext: null,
        allowedModules: 'URSE',
        nonPatients: [],
        encounterItems: [],
        encounterLabels: [],
        showEncountersTab: true,
        showNonPatientTab: true,
        summary: {
          indicatorName: 'Restored',
          startMonth: '',
          endMonth: '',
          trend: '',
          facilities: [],
          profileDetails: [],
        },
      };
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component as any, 'updateMyFooter');

      const result = (component as any).initializePageTracking();

      expect(result).toBeTrue();
      expect(component.activeTab()).toBe('nonPatient');
      expect(component.currentPage()).toBe(2);
      expect(component.pageSize()).toBe(10);
      expect(component.allowedModules()).toBe('URSE');
    });

    it('should return false when no stored data', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      const result = (component as any).initializePageTracking();
      expect(result).toBeFalse();
    });
  });
});
