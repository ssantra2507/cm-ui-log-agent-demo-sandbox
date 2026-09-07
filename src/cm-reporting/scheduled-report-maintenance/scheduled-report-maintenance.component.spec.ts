/// <reference types="jasmine" />
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ScheduledReportsState } from 'src/cm-model/scheduled-reports';
import { ScheduledReportMaintenanceComponent, ScheduledReportMaintenancePillState } from './scheduled-report-maintenance.component';
import { ScheduledReportTabComponent } from '../scheduled-report-tab/scheduled-report-tab.component';
import { EditScheduleSidebarComponent, EditScheduleData } from '../scheduled-report-tab/edit-schedule-sidebar/edit-schedule-sidebar.component';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';

describe('ScheduledReportMaintenanceComponent', () => {
  let component: ScheduledReportMaintenanceComponent;
  let fixture: ComponentFixture<ScheduledReportMaintenanceComponent>;
  let mockOpenitemsService: any;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduledReportService>;

  const mockScheduledReportsState: ScheduledReportsState = {
    formValues: {
      dateRange: 'Last 30 days',
      includeAllReports: true,
      fromDate: '',
      toDate: '',
      fromDateTouched: false,
      fromDateDirty: false,
      toDateTouched: false,
      toDateDirty: false,
    },
    scheduledDateRange: 'Last 30 days',
    includeAllReports: true,
    customRange: null,
    reportsLoaded: true,
    dateRangeLabel: '06/01/2025 – 07/01/2025',
    viewMode: 'timeline',
    reports: [],
    reportCount: 0,
    timeline: null,
    calendar: null,
    table: null,
  };

  beforeEach(async () => {
    mockOpenitemsService = {
      pillCloseEvent: new Subject<any>(),
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{ Name: 'Home', Route: '/home' }]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      selectItem: jasmine.createSpy('selectItem'),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
      accessArray: [],
    };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient']);
    mockScheduledReportService = jasmine.createSpyObj('ScheduledReportService', ['releaseLock']);

    await TestBed.configureTestingModule({
      imports: [ScheduledReportMaintenanceComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: Router, useValue: mockRouter },
        { provide: HelpService, useValue: mockHelpService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: { FunctionCode: 'RSMAI' } } },
        },
      ],
    })
      .overrideComponent(ScheduledReportMaintenanceComponent, {
        remove: { imports: [ScheduledReportTabComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ScheduledReportMaintenanceComponent);
    component = fixture.componentInstance;
    // Mock the sessionStorage service that OpenComponent uses internally
    // to prevent errors during ngOnDestroy -> saveDataToSessionStorage on cleanup.
    (component as any).sessionStorage = { setItem: () => {}, removeItem: () => {}, getItemAsValue: () => null, getItemAsString: () => null };
  });

  it('should create the component', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should set functionCode from route params', () => {
      fixture.detectChanges();
      expect(component.functionCode()).toBe('RSMAI');
    });

    it('should default functionCode to RSMAI when route param is missing', async () => {
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [ScheduledReportMaintenanceComponent],
        schemas: [NO_ERRORS_SCHEMA],
        providers: [
          { provide: OpenitemsService, useValue: mockOpenitemsService },
          { provide: BsModalService, useValue: mockModalService },
          { provide: Router, useValue: mockRouter },
          { provide: HelpService, useValue: mockHelpService },
          { provide: PatientService, useValue: mockPatientService },
          {
            provide: ActivatedRoute,
            useValue: { snapshot: { params: {} } },
          },
        ],
      })
        .overrideComponent(ScheduledReportMaintenanceComponent, {
          remove: { imports: [ScheduledReportTabComponent] },
        })
        .compileComponents();

      const localFixture = TestBed.createComponent(ScheduledReportMaintenanceComponent);
      const localComponent = localFixture.componentInstance;
      (localComponent as any).sessionStorage = { setItem: () => {}, removeItem: () => {}, getItemAsValue: () => null, getItemAsString: () => null };
      localFixture.detectChanges();

      expect(localComponent.functionCode()).toBe('RSMAI');
      localFixture.destroy();
    });

    it('should clear the active patient context on init', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should register a new pill when no existing pill is found', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(-1);
      fixture.detectChanges();

      expect(mockOpenitemsService.registerItem).toHaveBeenCalledWith(
        'Scheduled Report Maintenance',
        '',
        '/reporting/scheduled-report-maintenance/RSMAI',
        'RSMAI'
      );
    });

    it('should select existing pill when pill is already open', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      fixture.detectChanges();

      expect(mockOpenitemsService.selectItem).toHaveBeenCalledWith(2);
      expect(mockOpenitemsService.registerItem).not.toHaveBeenCalled();
    });
  });

  describe('state persistence', () => {
    it('should return pill state from getDataToStore', () => {
      fixture.detectChanges();
      (component as any).scheduledReportTab = undefined;
      const state = (component as any).getDataToStore();

      expect(state.functionCode).toBe('RSMAI');
      expect(state.scheduledReports).toBeNull();
    });

    it('should return cached scheduled reports state when scheduledReportTab is unavailable', () => {
      fixture.detectChanges();
      (component as any).scheduledReportTab = undefined;
      component.onScheduledReportsStateChanged(mockScheduledReportsState);
      const state = (component as any).getDataToStore();

      expect(state.scheduledReports).toEqual(mockScheduledReportsState);
    });

    it('should use scheduledReportTab.getStateForStorage when tab is available', () => {
      fixture.detectChanges();
      const mockTabState = { ...mockScheduledReportsState, reportCount: 5 };
      (component as any).scheduledReportTab = {
        getStateForStorage: () => mockTabState,
        restoreState: jasmine.createSpy('restoreState'),
      };

      const state = (component as any).getDataToStore();
      expect(state.scheduledReports).toEqual(mockTabState);
    });
  });

  describe('state restoration', () => {
    it('should restore functionCode from stored data', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        scheduledReports: mockScheduledReportsState,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();

      const mockTab = { restoreState: jasmine.createSpy('restoreState'), getStateForStorage: () => null };
      (component as any).scheduledReportTab = mockTab;
      tick(0);

      expect(component.functionCode()).toBe('RSMAI');
    }));

    it('should call restoreState on scheduledReportTab when stored data has scheduledReports', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        scheduledReports: mockScheduledReportsState,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();

      const mockTab = { restoreState: jasmine.createSpy('restoreState'), getStateForStorage: () => null };
      (component as any).scheduledReportTab = mockTab;
      tick(0);

      expect(mockTab.restoreState).toHaveBeenCalledWith(mockScheduledReportsState);
    }));

    it('should not restore state when storedData is null', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue(null);

      fixture.detectChanges();
      expect(component.functionCode()).toBe('RSMAI');
    });
  });

  describe('onScheduledReportsStateChanged', () => {
    it('should cache the scheduled reports state', () => {
      fixture.detectChanges();
      component.onScheduledReportsStateChanged(mockScheduledReportsState);

      expect((component as any).cachedScheduledReportsState).toEqual(mockScheduledReportsState);
    });
  });

  describe('pill close', () => {
    it('should navigate away and purge pill when pillCloseEvent fires for this pill', () => {
      fixture.detectChanges();
      spyOn<any>(component, 'purgeSelf');

      mockOpenitemsService.pillCloseEvent.next({ id: component.footerItemIndex });

      expect((component as any).purgeSelf).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should not close when pillCloseEvent fires for a different pill', () => {
      fixture.detectChanges();
      spyOn<any>(component, 'purgeSelf');

      mockOpenitemsService.pillCloseEvent.next({ id: 999 });

      expect((component as any).purgeSelf).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should call saveDataToSessionStorage before destroying', () => {
      fixture.detectChanges();
      spyOn(component, 'saveDataToSessionStorage');

      component.ngOnDestroy();

      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });

    it('should unsubscribe subscriptions on destroy', () => {
      fixture.detectChanges();
      spyOn(component, 'saveDataToSessionStorage');
      const subSinkSpy = spyOn((component as any).subSink, 'unsubscribe');

      component.ngOnDestroy();

      expect(subSinkSpy).toHaveBeenCalled();
    });
  });

  describe('maintenanceDateRangeOptions', () => {
    it('should have maintenance-specific date range options including Next keys', () => {
      fixture.detectChanges();
      const options = component.maintenanceDateRangeOptions;
      expect(options.length).toBeGreaterThan(0);
      const keys = options.map((o: any) => o.key);
      expect(keys).toContain('Custom range');
      keys.filter((k: string) => k !== 'Custom range').forEach((k: string) => {
        expect(k.startsWith('Next')).toBe(true);
      });
    });
  });

  describe('template', () => {
    it('should render the page header', () => {
      fixture.detectChanges();
      const header = fixture.nativeElement.querySelector('.page-title');
      expect(header?.textContent?.trim()).toBe('Scheduled Report Maintenance');
    });

    it('should render cm-scheduled-report-tab with mode="maintenance"', () => {
      fixture.detectChanges();
      const tab = fixture.nativeElement.querySelector('cm-scheduled-report-tab');
      expect(tab).toBeTruthy();
      expect(tab.getAttribute('mode')).toBe('maintenance');
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with "Scheduled_Report_Maintenance"', () => {
      fixture.detectChanges();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Scheduled_Report_Maintenance');
    });
  });

  // ─── edit sidebar state management ───────────────────────────────────────

  const mockEditSidebarData: EditScheduleData = {
    report: {
      oid: '1001',
      reportName: 'TEST_REPORT',
      userReportName: 'Test Report',
      recurrencePatternOID: '6837',
      scheduledStart: new Date('2026-07-25T05:01:00'),
      processingStarted: null,
      compiledServerDate: null,
      compiledLocalDate: null,
      recipientName: 'Dinesh,V',
      recipientOID: '1603',
      reportType: 'IndGraph',
      reportStyle: 9,
      compress: false,
      lockID: 42,
      reportGroupComplete: false,
      reportGroupIdentifier: '',
      isSchedReportInFuture: false,
      resultDataFile: '',
      items: [{ oid: '1001', recipientName: 'Dinesh,V' }],
    },
    editMode: 'all-future' as RecurrenceScopeMode,
    recurrenceData: null,
    recipientList: [],
    selectedOids: ['1001'],
  };

  const mockScheduleReportState: ScheduleReportState = {
    startDate: '08/10/2026',
    startTime: '10:00 AM',
    setupRecurrence: true,
    recurrenceTab: 'weekly',
    currentView: 'settings',
  } as any;

  describe('onEditReport', () => {
    it('should set editSidebarData and show the edit sidebar', () => {
      fixture.detectChanges();
      component.onEditReport({
        report: mockEditSidebarData.report,
        editMode: 'all-future' as RecurrenceScopeMode,
        recurrenceData: null,
        recipientList: [],
        selectedOids: ['1001'],
      });

      expect(component.editSidebarData()).toEqual(mockEditSidebarData);
      expect(component.showEditSidebar()).toBe(true);
    });
  });

  describe('closeEditSidebar', () => {
    it('should hide sidebar and clear editSidebarData and editRestoredState', () => {
      fixture.detectChanges();
      component.showEditSidebar.set(true);
      component.editSidebarData.set(mockEditSidebarData);
      component.editRestoredState.set(mockScheduleReportState);

      component.closeEditSidebar();

      expect(component.showEditSidebar()).toBe(false);
      expect(component.editSidebarData()).toBeNull();
    });

    it('should clear editRestoredState when closing', () => {
      fixture.detectChanges();
      component.editSidebarData.set(mockEditSidebarData);
      component.editRestoredState.set(mockScheduleReportState);

      component.closeEditSidebar();

      expect(component.editRestoredState()).toBeNull();
    });

    it('should call releaseLock with the lockID from editSidebarData', () => {
      fixture.detectChanges();
      component.editSidebarData.set(mockEditSidebarData); // report.lockID = 42

      component.closeEditSidebar();

      expect(mockScheduledReportService.releaseLock).toHaveBeenCalledWith(42);
    });

    it('should call releaseLock with 0 when editSidebarData is null', () => {
      fixture.detectChanges();
      component.editSidebarData.set(null);

      component.closeEditSidebar();

      expect(mockScheduledReportService.releaseLock).toHaveBeenCalledWith(0);
    });
  });

  describe('getDataToStore — edit sidebar fields', () => {
    it('should include editSidebarOpen=true when sidebar is open', () => {
      fixture.detectChanges();
      component.showEditSidebar.set(true);
      component.editSidebarData.set(mockEditSidebarData);

      const state = (component as any).getDataToStore();

      expect(state.editSidebarOpen).toBe(true);
      expect(state.editSidebarData).toEqual(mockEditSidebarData);
    });

    it('should include editSidebarOpen=false when sidebar is closed', () => {
      fixture.detectChanges();
      component.showEditSidebar.set(false);
      component.editSidebarData.set(null);

      const state = (component as any).getDataToStore();

      expect(state.editSidebarOpen).toBe(false);
      expect(state.editSidebarData).toBeNull();
    });

    it('should capture live form state from editSidebar.getScheduleComponentState when sidebar is mounted', () => {
      fixture.detectChanges();
      component.showEditSidebar.set(true);
      component.editSidebarData.set(mockEditSidebarData);

      const mockEditSidebar = { getScheduleComponentState: jasmine.createSpy('getScheduleComponentState').and.returnValue(mockScheduleReportState) };
      (component as any).editSidebar = mockEditSidebar;

      const state = (component as any).getDataToStore();

      expect(mockEditSidebar.getScheduleComponentState).toHaveBeenCalled();
      expect(state.editComponentState).toEqual(mockScheduleReportState);
    });

    it('should fall back to editRestoredState when editSidebar is not mounted', () => {
      fixture.detectChanges();
      (component as any).editSidebar = undefined;
      component.editRestoredState.set(mockScheduleReportState);

      const state = (component as any).getDataToStore();

      expect(state.editComponentState).toEqual(mockScheduleReportState);
    });

    it('should store null editComponentState when sidebar is not mounted and no restored state', () => {
      fixture.detectChanges();
      (component as any).editSidebar = undefined;
      component.editRestoredState.set(null);

      const state = (component as any).getDataToStore();

      expect(state.editComponentState).toBeNull();
    });
  });

  describe('assignDataFromStorage — edit sidebar restore', () => {
    it('should reopen sidebar and set editSidebarData when editSidebarOpen is true', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        editSidebarOpen: true,
        editSidebarData: mockEditSidebarData,
        editComponentState: mockScheduleReportState,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.showEditSidebar()).toBe(true);
      expect(component.editSidebarData()).toEqual(mockEditSidebarData);
      expect(component.editRestoredState()).toEqual(mockScheduleReportState);
    }));

    it('should not reopen sidebar when editSidebarOpen is false', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        editSidebarOpen: false,
        editSidebarData: null,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.showEditSidebar()).toBe(false);
      expect(component.editSidebarData()).toBeNull();
    }));

    it('should not reopen sidebar when editSidebarData is missing even if open flag is true', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        editSidebarOpen: true,
        editSidebarData: null,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.showEditSidebar()).toBe(false);
    }));

    it('should set editRestoredState to null when no editComponentState in stored data', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        editSidebarOpen: true,
        editSidebarData: mockEditSidebarData,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.editRestoredState()).toBeNull();
    }));
  });

  describe('onEditSaved', () => {
    it('should call scheduledReportTab.reloadAfterEdit when edit is saved', () => {
      fixture.detectChanges();
      const mockTab = jasmine.createSpyObj('ScheduledReportTabComponent', ['reloadAfterEdit']);
      // Inject the mock tab via ViewChild reference
      (component as unknown as { scheduledReportTab: unknown }).scheduledReportTab = mockTab;

      component.onEditSaved();

      expect(mockTab.reloadAfterEdit).toHaveBeenCalledTimes(1);
    });

    it('should not throw when scheduledReportTab is undefined', () => {
      fixture.detectChanges();
      (component as unknown as { scheduledReportTab: unknown }).scheduledReportTab = undefined;

      expect(() => component.onEditSaved()).not.toThrow();
    });
  });
});
