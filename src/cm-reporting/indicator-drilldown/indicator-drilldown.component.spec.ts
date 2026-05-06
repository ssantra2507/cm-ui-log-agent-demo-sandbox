import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IndicatorDrilldownComponent } from './indicator-drilldown.component';
import { Router, ActivatedRoute } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { IndicatorDrilldownService } from 'src/cm-services/reporting/indicator-drilldown.service';
import { PatientService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject, BehaviorSubject, of } from 'rxjs';
import {
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileDrillDownEncounterItems,
} from 'projects/cm-midas-api';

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

  const drilldownServiceMock = {
    getDrillDownResults: jasmine.createSpy('getDrillDownResults').and.returnValue(of(mockDrillDownResults)),
    getEncounters: jasmine.createSpy('getEncounters').and.returnValue(of(mockEncounterItems)),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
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
        { provide: BsModalService, useValue: {} },
        { provide: IndicatorDrilldownService, useValue: drilldownServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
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
});
