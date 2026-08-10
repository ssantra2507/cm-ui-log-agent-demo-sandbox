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
import { EditScheduleData } from '../scheduled-report-tab/edit-schedule-sidebar/edit-schedule-sidebar.component';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';

describe('ScheduledReportMaintenanceComponent', () => {
  let component: ScheduledReportMaintenanceComponent;
  let fixture: ComponentFixture<ScheduledReportMaintenanceComponent>;
  let mockOpenitemsService: any;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;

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

  const makeEditEvent = (overrides: Partial<EditScheduleData> = {}): EditScheduleData => ({
    report: { oid: '1001', reportName: 'TEST', userReportName: 'TEST', reportType: 'ReporTrack', reportStyle: 2, scheduledStart: new Date(), compiledServerDate: null, compiledLocalDate: null, recurrencePatternOID: '6837', compress: false, lockID: 42, processingStarted: null, items: [], recipientOID: '1', recipientName: 'Alice', reportGroupComplete: false, reportGroupIdentifier: '', isSchedReportInFuture: false, resultDataFile: '' },
    editMode: 'this-occurrence' as RecurrenceScopeMode,
    recurrenceData: null,
    recipientList: [],
    selectedOids: ['1001'],
    ...overrides,
  });

  describe('onEditReport', () => {
    it('should set editSidebarData and show sidebar', () => {
      fixture.detectChanges();
      component.onEditReport(makeEditEvent());
      expect(component.editSidebarData()).not.toBeNull();
      expect(component.showEditSidebar()).toBeTrue();
    });

    it('should clear editRestoredState when opening a new edit', () => {
      fixture.detectChanges();
      component.editRestoredState.set({ reportName: 'Old State', currentView: 'settings' });
      component.onEditReport(makeEditEvent());
      expect(component.editRestoredState()).toBeNull();
    });
  });

  describe('closeEditSidebar', () => {
    it('should hide sidebar and clear editSidebarData', () => {
      fixture.detectChanges();
      component.onEditReport(makeEditEvent());
      component.closeEditSidebar();
      expect(component.showEditSidebar()).toBeFalse();
      expect(component.editSidebarData()).toBeNull();
    });

    it('should clear editRestoredState on close', () => {
      fixture.detectChanges();
      component.editRestoredState.set({ reportName: 'Stored', currentView: 'settings' });
      component.closeEditSidebar();
      expect(component.editRestoredState()).toBeNull();
    });
  });

  describe('edit sidebar state persistence (pill switch)', () => {
    it('should restore editSidebarData and show sidebar when stored data has editSidebarData', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const editData: EditScheduleData = makeEditEvent();
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        editSidebarData: editData,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.editSidebarData()).toEqual(editData);
      expect(component.showEditSidebar()).toBeTrue();
    }));

    it('should restore editRestoredState when stored data has editRestoredState', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const restoredState: ScheduleReportState = { reportName: 'My Changes', startDate: '08/01/2026', currentView: 'settings' };
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        editSidebarData: makeEditEvent(),
        editRestoredState: restoredState,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.editRestoredState()).toEqual(restoredState);
    }));

    it('should not show sidebar when stored data has no editSidebarData', fakeAsync(() => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      const storedState: ScheduledReportMaintenancePillState = {
        functionCode: 'RSMAI',
        scheduledReports: mockScheduledReportsState,
      };
      spyOn(component, 'getStoredData').and.returnValue(storedState);

      fixture.detectChanges();
      tick(0);

      expect(component.showEditSidebar()).toBeFalse();
      expect(component.editSidebarData()).toBeNull();
    }));

    it('should include editSidebarData in getDataToStore when sidebar is open', () => {
      fixture.detectChanges();
      const editData: EditScheduleData = makeEditEvent();
      component.onEditReport(editData);
      (component as any).editSidebar = undefined;

      const state = (component as any).getDataToStore();
      expect(state.editSidebarData).toEqual(editData);
    });

    it('should not include editSidebarData in getDataToStore when sidebar is closed', () => {
      fixture.detectChanges();
      component.closeEditSidebar();

      const state = (component as any).getDataToStore();
      expect(state.editSidebarData).toBeNull();
    });

    it('should capture editRestoredState from editSidebar.getScheduleComponentState in getDataToStore', () => {
      fixture.detectChanges();
      const capturedState: ScheduleReportState = { reportName: 'Live State', startDate: '08/05/2026', currentView: 'settings' };
      component.onEditReport(makeEditEvent());
      (component as any).editSidebar = { getScheduleComponentState: () => capturedState };

      const state = (component as any).getDataToStore();
      expect(state.editRestoredState).toEqual(capturedState);
    });
  });
});
