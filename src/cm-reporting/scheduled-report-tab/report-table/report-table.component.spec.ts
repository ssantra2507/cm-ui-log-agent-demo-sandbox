import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ReportTableComponent } from './report-table.component';
import { ReportItem, TableStateSnapshot } from 'src/cm-model/scheduled-reports';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { IndicatorProfileService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';

const makeRecipient = (name: string, schedReportId = 'sr-1'): RecipientDetail => ({
  SchedReportID: schedReportId,
  Recipient: { OID: 1, Name: name },
  MailAlert: false,
});

const mockReport = (overrides: Partial<ReportItem> = {}): ReportItem => ({
  oid: 'oid-1',
  recipientId: 1,
  recipientName: 'Rodriguez, Emily',
  recipientOID: 'r-1',
  reportName: 'ptr-ar-2026',
  userReportName: 'Avoidable Days - HD',
  date: new Date('2026-01-02'),
  scheduledStart: new Date('2026-01-02T02:15:00'),
  processingStarted: new Date('2026-01-02T10:15:00'),
  compiledServerDate: new Date('2026-01-02T10:15:00'),
  compiledLocalDate: new Date('2026-01-02T10:15:00'),
  reportType: 'ReportTrack',
  recurrencePatternOID: 'rp-1',
  reportStyle: 1,
  compress: false,
  lockID: 0,
  reportGroupComplete: false,
  reportGroupIdentifier: '',
  isSchedReportInFuture: false,
  resultDataFile: '',
  recipientList: [],
  message: '',
  ...overrides,
});

describe('ReportTableComponent', () => {
  let component: ReportTableComponent;
  let fixture: ComponentFixture<ReportTableComponent>;
  let schedServiceSpy: jasmine.SpyObj<ScheduleReportingService>;
  let scheduledReportServiceSpy: jasmine.SpyObj<ScheduledReportService>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let commonPropertiesServiceSpy: jasmine.SpyObj<CommonPropertiesService>;
  let openItemsServiceSpy: jasmine.SpyObj<OpenitemsService>;
  let dashboardServiceSpy: jasmine.SpyObj<DashboardService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    schedServiceSpy = jasmine.createSpyObj('ScheduleReportingService', ['schedReportMaint']);
    schedServiceSpy.schedReportMaint.and.returnValue(of({ Items: [] }) as any);

    scheduledReportServiceSpy = jasmine.createSpyObj('ScheduledReportService', ['initiateEditFlow']);
    scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(null));

    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);

    // Services needed by ReportQuickMenuComponent (child component) and the shared
    // maintenance-mode delete flow (startMaintenanceDelete).
    scheduledReportServiceSpy = jasmine.createSpyObj('ScheduledReportService', [
      'getSchedIndicatorGraph',
      'getSchedIndicatorProfile',
      'startMaintenanceDelete',
      'initiateEditFlow',
      'hasFutureOccurrences',
      'buildDeleteSuccessMessage',
      'buildDeleteFailedMessage',
    ]);
    scheduledReportServiceSpy.startMaintenanceDelete.and.returnValue(of([]));
    scheduledReportServiceSpy.getSchedIndicatorGraph.and.returnValue(of({ ErrMessage: null }));
    scheduledReportServiceSpy.getSchedIndicatorProfile.and.returnValue(of({ ErrMessage: null }));
    scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(null));
    scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(false));
    // Message wording/count is centralized in ScheduledReportService; the component delegates to it.
    scheduledReportServiceSpy.buildDeleteSuccessMessage.and.returnValue('delete-success-message');
    scheduledReportServiceSpy.buildDeleteFailedMessage.and.returnValue('delete-failed-message');
    commonPropertiesServiceSpy = jasmine.createSpyObj('CommonPropertiesService', ['']);
    openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', ['getItemByProp', 'addItem']);
    dashboardServiceSpy = jasmine.createSpyObj('DashboardService', ['navigateToDashboard']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    const indicatorProfileServiceSpy = jasmine.createSpyObj('IndicatorProfileService', ['']);

    await TestBed.configureTestingModule({
      imports: [ReportTableComponent],
      providers: [
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: ScheduleReportingService, useValue: schedServiceSpy },
        { provide: ScheduledReportService, useValue: scheduledReportServiceSpy },
        { provide: CommonPropertiesService, useValue: commonPropertiesServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: DashboardService, useValue: dashboardServiceSpy },
        { provide: IndicatorProfileService, useValue: indicatorProfileServiceSpy },
        { provide: Router, useValue: routerSpy },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
      .overrideComponent(ReportTableComponent, {
        set: { providers: [{ provide: ScheduleReportingService, useValue: schedServiceSpy }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ReportTableComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('reports', [mockReport()]);
    fixture.componentRef.setInput('totalCount', 1);
    fixture.componentRef.setInput('pageCount', 1);
    fixture.componentRef.setInput('currentPage', 1);
    fixture.componentRef.setInput('pageSize', 10);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('exposes reports through tableData getter', () => {
    expect(component.tableData.length).toBe(1);
    expect(component.tableData[0].oid).toBe('oid-1');
  });

  it('columns() includes Recipient only when includeAllReports is true', () => {
    expect(component.columns().some((c) => c.field === 'recipient')).toBeFalse();
    fixture.componentRef.setInput('includeAllReports', true);
    fixture.detectChanges();
    expect(component.columns().some((c) => c.field === 'recipient')).toBeTrue();
  });

  describe('customSort', () => {
    it('sets sortField/sortOrder from event and emits stateChanged', () => {
      const spy = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(spy);
      component.customSort({ field: 'reportName', order: 1 });
      expect(component.sortField).toBe('reportName');
      expect(component.sortOrder).toBe(1);
      expect(spy).toHaveBeenCalled();
    });

    it('emits stateChanged even without field on the event', () => {
      const spy = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(spy);
      component.customSort({});
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('sorting', () => {
    it('sorts by userReportName ascending', () => {
      const reports = [
        mockReport({ oid: 'a', userReportName: 'Zebra' }),
        mockReport({ oid: 'b', userReportName: 'Apple' }),
      ];
      fixture.componentRef.setInput('reports', reports);
      component.customSort({ field: 'reportName', order: 1 });
      expect(component.tableData[0].oid).toBe('b');
    });

    it('sorts by scheduledStart descending', () => {
      const reports = [
        mockReport({ oid: 'a', scheduledStart: new Date('2026-01-01'), compiledLocalDate: null }),
        mockReport({ oid: 'b', scheduledStart: new Date('2026-02-01'), compiledLocalDate: null }),
      ];
      fixture.componentRef.setInput('reports', reports);
      component.customSort({ field: 'compiledDate', order: -1 });
      expect(component.tableData[0].oid).toBe('b');
    });

    it('returns reports unchanged when no sortField set', () => {
      const reports = [mockReport({ oid: 'a' }), mockReport({ oid: 'b' })];
      fixture.componentRef.setInput('reports', reports);
      expect(component.tableData.map((r) => r.oid)).toEqual(['a', 'b']);
    });
  });

  describe('onPageChange', () => {
    it('emits pageChange with the new page and stateChanged', () => {
      const pageSpy = jasmine.createSpy('pageChange');
      const stateSpy = jasmine.createSpy('stateChanged');
      component.pageChange.subscribe(pageSpy);
      component.stateChanged.subscribe(stateSpy);
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } }) as any);
      expect(pageSpy).toHaveBeenCalledWith(3);
      expect(stateSpy).toHaveBeenCalled();
    });

    it('resets an active sort to ascending when navigating to another page', () => {
      component.sortField = 'reportName';
      component.sortOrder = -1;
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(component.sortField).toBe('reportName');
      expect(component.sortOrder).toBe(1);
    });

    it('resets the PrimeNG table internal sort direction to ascending on page change', () => {
      const table = { sortField: 'reportName', sortOrder: -1 };
      spyOn(component as any, 'primeTable').and.returnValue(table);
      component.sortField = 'reportName';
      component.sortOrder = -1;
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(table.sortOrder).toBe(1);
      expect(table.sortField).toBe('reportName');
    });

    it('does not touch the PrimeNG table when no sort is active', () => {
      const table = { sortField: '', sortOrder: -1 };
      spyOn(component as any, 'primeTable').and.returnValue(table);
      component.sortField = '';
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(table.sortOrder).toBe(-1);
    });

    it('emits stateChanged reflecting the reset ascending sort on page change', () => {
      const stateSpy = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(stateSpy);
      component.sortField = 'reportName';
      component.sortOrder = -1;
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      const state = stateSpy.calls.mostRecent().args[0] as TableStateSnapshot;
      expect(state.sortColumn).toBe('reportName');
      expect(state.sortAsc).toBeTrue();
    });

    it('leaves sortOrder untouched on page change when no sort is active', () => {
      component.sortField = '';
      component.sortOrder = -1;
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(component.sortOrder).toBe(-1);
    });
  });

  describe('recipient overlay', () => {
    it('opens and closes the overlay', () => {
      const target = document.createElement('button');
      spyOn(target, 'getBoundingClientRect').and.returnValue({
        top: 100,
        bottom: 120,
        left: 100,
        right: 200,
        width: 100,
        height: 20,
        x: 100,
        y: 100,
        toJSON: () => ({}),
      } as DOMRect);
      const event = { stopPropagation: () => undefined, currentTarget: target } as unknown as MouseEvent;
      component.showRecipientOverlay('oid-1', event);
      expect(component.isRecipientOverlayOpen('oid-1')).toBeTrue();

      component.hideRecipientOverlay();
      expect(component.isRecipientOverlayOpen('oid-1')).toBeFalse();
    });

    it('onDocumentMousedown closes overlay when clicking outside', () => {
      component.hoveredRecipientOid.set('oid-1');
      const target = document.createElement('div');
      component.onDocumentMousedown({ target } as unknown as MouseEvent);
      expect(component.isRecipientOverlayOpen('oid-1')).toBeFalse();
    });

    it('onDocumentMousedown keeps overlay open when clicking the overlay itself', () => {
      component.hoveredRecipientOid.set('oid-1');
      const outer = document.createElement('div');
      outer.className = 'recipient-overlay';
      const inner = document.createElement('span');
      outer.appendChild(inner);
      component.onDocumentMousedown({ target: inner } as unknown as MouseEvent);
      expect(component.isRecipientOverlayOpen('oid-1')).toBeTrue();
    });
  });

  describe('getRecipientsForRow / getExtraRecipientsForOid', () => {
    it('returns recipient names from recipientList', () => {
      const report = mockReport({
        recipientList: [makeRecipient('Alice'), makeRecipient('Bob')],
      });
      expect(component.getRecipientsForRow(report)).toEqual(['Alice', 'Bob']);
    });

    it('filters out blank recipient names', () => {
      const report = mockReport({
        recipientList: [makeRecipient(''), makeRecipient('Bob')],
      });
      expect(component.getRecipientsForRow(report)).toEqual(['Bob']);
    });

    it('getExtraRecipientsForOid returns all but the first recipient of the matching row', () => {
      const report = mockReport({
        oid: 'oid-1',
        recipientList: [makeRecipient('Alice'), makeRecipient('Bob'), makeRecipient('Carol')],
      });
      fixture.componentRef.setInput('reports', [report]);
      expect(component.getExtraRecipientsForOid('oid-1')).toEqual(['Bob', 'Carol']);
    });

    it('getExtraRecipientsForOid returns [] when oid not found', () => {
      expect(component.getExtraRecipientsForOid('unknown')).toEqual([]);
    });
  });

  describe('date formatting', () => {
    it('formatServerDate returns empty string for null', () => {
      expect(component.formatServerDate(null)).toBe('');
    });

    it('formatServerDate returns formatted string when date present', () => {
      const result = component.formatServerDate(new Date(2026, 0, 2, 14, 15));
      expect(result).toContain('01/02/2026');
    });
  });

  describe('state persistence', () => {
    it('getStateForStorage returns current page/sort state', () => {
      component.sortField = 'reportName';
      component.sortOrder = -1;
      const state: TableStateSnapshot = component.getStateForStorage();
      expect(state.currentPage).toBe(1);
      expect(state.pageSize).toBe(10);
      expect(state.sortColumn).toBe('reportName');
      expect(state.sortAsc).toBeFalse();
    });

    it('restoreState applies sort column and direction', () => {
      component.restoreState({ currentPage: 2, pageSize: 25, sortColumn: 'reportName', sortAsc: false });
      expect(component.sortField).toBe('reportName');
      expect(component.sortOrder).toBe(-1);
    });

    it('restoreState is a no-op when passed null', () => {
      component.sortField = 'existing';
      component.sortOrder = 1;
      component.restoreState(null);
      expect(component.sortField).toBe('existing');
      expect(component.sortOrder).toBe(1);
    });

    it('restoreState syncs the PrimeNG table sort field and direction', () => {
      const table = { sortField: '', sortOrder: 1 };
      spyOn(component as any, 'primeTable').and.returnValue(table);
      component.restoreState({ currentPage: 2, pageSize: 25, sortColumn: 'reportName', sortAsc: false });
      expect(table.sortField).toBe('reportName');
      expect(table.sortOrder).toBe(-1);
    });
  });

  describe('openReport', () => {
    let windowOpenSpy: jasmine.Spy;

    beforeEach(() => {
      windowOpenSpy = spyOn(window, 'open');
    });

    // Note: Indicator reports (IndGraph/IndProfile) are now handled by cm-report-quick-menu component,
    // so those tests have been removed from this suite. See report-quick-menu.component.spec.ts for indicator report tests.

    it('should open document viewer for Word documents', () => {
      const report = mockReport({ reportType: 'ReporTrack', reportStyle: 2, oid: 'doc-001', reportName: 'WordDoc' });
      component.openReport(report);
      expect(windowOpenSpy).toHaveBeenCalled();
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('document-viewer');
      expect(url).toContain('schedOid=doc-001');
    });

    it('should open pdf viewer for tabular reports', () => {
      const report = mockReport({ reportType: 'ReporTrack', reportStyle: 1, oid: 'pdf-001', reportName: 'TabularReport' });
      component.openReport(report);
      expect(windowOpenSpy).toHaveBeenCalled();
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('pdf-viewer');
      expect(url).toContain('schedOid=pdf-001');
    });

    it('should use userReportName when available', () => {
      const report = mockReport({ reportType: 'ReporTrack', reportStyle: 1, oid: 'pdf-001', reportName: 'ptr-ar', userReportName: 'Custom Report' });
      component.openReport(report);
      expect(windowOpenSpy).toHaveBeenCalled();
      const url: string = windowOpenSpy.calls.mostRecent().args[0];
      expect(url).toContain('name=Custom%20Report');
    });
  });

  describe('delete workflow', () => {
    it('opens recipient selection modal when multiple recipients', () => {
      const modalRef = { content: { submitClicked: new Subject<string[]>() } } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);
      const report = mockReport({
        recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
      });
      component.onDeleteReport(report);
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('opens confirmation modal directly for single recipient', () => {
      const modalRef = { content: { value: 'Cancel' }, onHidden: new Subject<void>() } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);
      const report = mockReport({
        recipientList: [makeRecipient('Alice', 'sr-1')],
      });
      component.onDeleteReport(report);
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('strips the comma between date and time in the confirmation modal message', () => {
      const modalRef = { content: { value: 'Cancel' }, onHidden: new Subject<void>() } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);
      const report = mockReport({
        compiledLocalDate: new Date('2026-01-02T10:15:00'),
        recipientList: [makeRecipient('Alice', 'sr-1')],
      });

      component.onDeleteReport(report);

      const callArgs = modalServiceSpy.show.calls.mostRecent().args[1] as any;
      // toLocaleString('en-US') inserts a comma between date and time (e.g. "01/02/2026, 10:15 AM");
      // the component removes it so the label reads "01/02/2026 10:15 AM".
      expect(callArgs.initialState.message).toContain('01/02/2026 ');
      expect(callArgs.initialState.message).not.toContain('01/02/2026,');
    });

    it('shows the plain generic confirmation wording for a single-recipient row', () => {
      const modalRef = { content: { value: 'Cancel' }, onHidden: new Subject<void>() } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);
      const report = mockReport({
        recipientList: [makeRecipient('Alice', 'sr-1')],
      });

      component.onDeleteReport(report);

      const callArgs = modalServiceSpy.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain('Are you sure you want to delete this scheduled report?');
    });

    it('shows the selected-recipient(s) confirmation wording when a subset is chosen', () => {
      const submitClicked = new Subject<string[]>();
      const selectionModalRef = { content: { submitClicked } } as unknown as BsModalRef;
      const confirmModalRef = { content: { value: 'Cancel' }, onHidden: new Subject<void>() } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValues(selectionModalRef, confirmModalRef);
      const report = mockReport({
        recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
      });

      component.onDeleteReport(report);
      submitClicked.next(['sr-1']);

      const callArgs = modalServiceSpy.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain(
        'Are you sure you want to delete report instances for the selected recipient(s)?'
      );
    });

    it('shows the all-recipients confirmation wording when every recipient is chosen', () => {
      const submitClicked = new Subject<string[]>();
      const selectionModalRef = { content: { submitClicked } } as unknown as BsModalRef;
      const confirmModalRef = { content: { value: 'Cancel' }, onHidden: new Subject<void>() } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValues(selectionModalRef, confirmModalRef);
      const report = mockReport({
        recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
      });

      component.onDeleteReport(report);
      submitClicked.next(['sr-1', 'sr-2']);

      const callArgs = modalServiceSpy.show.calls.mostRecent().args[1] as any;
      expect(callArgs.initialState.message).toContain(
        'Are you sure you want to delete report instances for all recipients?'
      );
    });

    it('emits reportsDeleted after successful delete confirmation', fakeAsync(() => {
      const onHidden = new Subject<void>();
      const modalRef = {
        content: { value: 'Delete' },
        onHidden,
      } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);
      schedServiceSpy.schedReportMaint.and.returnValue(of({ Items: [{ Result: {} }] }) as any);

      const deleteSpy = jasmine.createSpy('reportsDeleted');
      component.reportsDeleted.subscribe(deleteSpy);

      const report = mockReport({
        oid: 'oid-1',
        recipientList: [makeRecipient('Alice', 'sr-1')],
      });
      component.onDeleteReport(report);
      tick();

      onHidden.next();
      tick();

      expect(schedServiceSpy.schedReportMaint).toHaveBeenCalled();
      expect(deleteSpy).toHaveBeenCalledWith(['sr-1']);
    }));

    it('does not delete when user cancels the confirmation modal', () => {
      const onHidden = new Subject<void>();
      const modalRef = {
        content: { value: 'Cancel' },
        onHidden,
      } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);

      const report = mockReport({
        recipientList: [makeRecipient('Alice', 'sr-1')],
      });
      component.onDeleteReport(report);
      onHidden.next();

      expect(schedServiceSpy.schedReportMaint).not.toHaveBeenCalled();
    });

    it('shows a success toast built by ScheduledReportService for a direct single-recipient deletion', fakeAsync(() => {
      const onHidden = new Subject<void>();
      const modalRef = { content: { value: 'Delete' }, onHidden } as unknown as BsModalRef;
      modalServiceSpy.show.and.returnValue(modalRef);
      schedServiceSpy.schedReportMaint.and.returnValue(of({ Items: [{ Result: {} }] }) as any);

      const report = mockReport({ oid: 'oid-1', recipientList: [makeRecipient('Alice', 'sr-1')] });
      component.onDeleteReport(report);
      tick();
      onHidden.next();
      tick();

      // Single scheduled occurrence scope (not all-future) with one distinct recipient; wording is
      // centralized in the service, so the component just delegates and shows the returned message.
      expect(scheduledReportServiceSpy.buildDeleteSuccessMessage).toHaveBeenCalledWith(
        report.userReportName,
        false,
        1
      );
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'delete-success-message',
        'success'
      );
    }));
  });

  // deleteReportInstances (private) — toast wording for multi-recipient and failure paths.
  describe('deleteReportInstances', () => {
    const callDelete = (
      report: ReportItem,
      allRecipients: Array<{ oid: string; recipientName: string }>,
      oidsToDelete: string[]
    ) => (component as any).deleteReportInstances(report, allRecipients, oidsToDelete);

    it('delegates the success message to ScheduledReportService with the distinct recipient count', () => {
      schedServiceSpy.schedReportMaint.and.returnValue(
        of({ Items: [{ Result: {} }, { Result: {} }] }) as any
      );
      const report = mockReport({ userReportName: 'Avoidable Days - HD' });
      const allRecipients = [
        { oid: 'sr-1', recipientName: 'Alice' },
        { oid: 'sr-2', recipientName: 'Bob' },
        { oid: 'sr-3', recipientName: 'Carol' },
      ];

      callDelete(report, allRecipients, ['sr-1', 'sr-2']);

      // Two distinct recipients succeeded; single scheduled occurrence scope (isAllFuture = false).
      expect(scheduledReportServiceSpy.buildDeleteSuccessMessage).toHaveBeenCalledWith(
        'Avoidable Days - HD',
        false,
        2
      );
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'delete-success-message',
        'success'
      );
    });

    it('delegates the failure message to ScheduledReportService when items report an error', () => {
      schedServiceSpy.schedReportMaint.and.returnValue(
        of({ Items: [{ Result: { MessageError: 'boom' } }, { Result: { MessageError: 'boom' } }] }) as any
      );
      const report = mockReport({ userReportName: 'Avoidable Days - HD' });
      const allRecipients = [
        { oid: 'sr-1', recipientName: 'Alice' },
        { oid: 'sr-2', recipientName: 'Bob' },
      ];

      callDelete(report, allRecipients, ['sr-1', 'sr-2']);

      expect(scheduledReportServiceSpy.buildDeleteFailedMessage).toHaveBeenCalledWith(
        'Avoidable Days - HD',
        ['Alice', 'Bob']
      );
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'Delete failed',
        'delete-failed-message',
        'error'
      );
    });

    it('delegates the failure message to ScheduledReportService when the request throws', () => {
      spyOn(console, 'error');
      schedServiceSpy.schedReportMaint.and.returnValue(throwError(() => new Error('server error')));
      const report = mockReport({ userReportName: 'Avoidable Days - HD' });
      const allRecipients = [
        { oid: 'sr-1', recipientName: 'Alice' },
        { oid: 'sr-2', recipientName: 'Bob' },
      ];

      callDelete(report, allRecipients, ['sr-1', 'sr-2']);

      expect(scheduledReportServiceSpy.buildDeleteFailedMessage).toHaveBeenCalledWith(
        'Avoidable Days - HD',
        ['Alice', 'Bob']
      );
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'Delete failed',
        'delete-failed-message',
        'error'
      );
    });
  });

  describe('delimiter functionality - delegated to ReportQuickMenuComponent', () => {
    describe('cancelDelimiter', () => {
      it('should clear activeDelimiterReport', () => {
        component.activeDelimiterReport = mockReport();
        component.cancelDelimiter();
        expect(component.activeDelimiterReport).toBeNull();
      });
    });

    describe('downloadTextWithDelimiter', () => {
      let windowOpenSpy: jasmine.Spy;

      beforeEach(() => {
        windowOpenSpy = spyOn(window, 'open');
      });

      it('should open new tab with text download URL using provided delimiter', () => {
        component.downloadTextWithDelimiter('\t', mockReport({ oid: 'r001', userReportName: 'MyReport' }));
        expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('sched-report-download'), '_blank');
        const url: string = windowOpenSpy.calls.mostRecent().args[0];
        expect(url).toContain('format=text');
        expect(url).toContain('schedOid=r001');
        expect(url).toContain('delimiter=%09'); // tab encoded
      });

      it('should encode comma delimiter in URL', () => {
        component.downloadTextWithDelimiter(',', mockReport());
        const url: string = windowOpenSpy.calls.mostRecent().args[0];
        expect(url).toContain('delimiter=%2C');
      });

      it('should encode space delimiter in URL', () => {
        component.downloadTextWithDelimiter(' ', mockReport());
        const url: string = windowOpenSpy.calls.mostRecent().args[0];
        expect(url).toContain('delimiter=%20');
      });

      it('should use custom delimiter when provided', () => {
        component.downloadTextWithDelimiter('|', mockReport());
        const url: string = windowOpenSpy.calls.mostRecent().args[0];
        expect(url).toContain('delimiter=%7C');
      });

      it('should clear activeDelimiterReport after download', () => {
        component.activeDelimiterReport = mockReport();
        component.downloadTextWithDelimiter('\t', mockReport());
        expect(component.activeDelimiterReport).toBeNull();
      });

      it('should fall back to reportName when userReportName is empty', () => {
        component.downloadTextWithDelimiter('\t', mockReport({ userReportName: '', reportName: 'Fallback' }));
        const url: string = windowOpenSpy.calls.mostRecent().args[0];
        expect(url).toContain('name=Fallback');
      });

      it('should use "Report" when both names are empty', () => {
        component.downloadTextWithDelimiter('\t', mockReport({ userReportName: '', reportName: '' }));
        const url: string = windowOpenSpy.calls.mostRecent().args[0];
        expect(url).toContain('name=Report');
      });
    });

    describe('onReportMenu', () => {
      it('should set activeDelimiterReport when key is ExportText', () => {
        const report = mockReport({ oid: 'r001' });
        component.onReportMenu({ detail: 'ExportText' }, report);
        expect(component.activeDelimiterReport).toBe(report);
      });
    });
  });

  // ── Truncation & tooltip ─────────────────────────────────────────────────

  describe('Report Name / Message truncation with tooltip', () => {
    const firstCellText = (): string => (fixture.nativeElement.querySelector('tbody tr td')?.textContent ?? '').trim();

    it('truncates the Report Name and renders a sympl-tooltip with the full text when over 25 chars', () => {
      const longName = 'Avoidable Days - Heart Disease Weekly Summary';
      fixture.componentRef.setInput('reports', [mockReport({ userReportName: longName })]);
      fixture.detectChanges();

      const cell = fixture.nativeElement.querySelector('tbody tr td') as HTMLElement;
      expect(cell.textContent).toContain(longName.slice(0, 25));
      expect(cell.textContent).toContain('...');

      const tooltip = cell.querySelector('sympl-tooltip');
      expect(tooltip).toBeTruthy();
      expect(tooltip?.getAttribute('text') ?? (tooltip as any)?.text).toBe(longName);
    });

    it('shows the Report Name in full with no tooltip when 25 chars or fewer', () => {
      fixture.componentRef.setInput('reports', [mockReport({ userReportName: 'Short Name' })]);
      fixture.detectChanges();

      const cell = fixture.nativeElement.querySelector('tbody tr td') as HTMLElement;
      expect(firstCellText()).toBe('Short Name');
      expect(cell.querySelector('sympl-tooltip')).toBeNull();
    });

    it('falls back to reportName in the Report Name cell when userReportName is empty', () => {
      fixture.componentRef.setInput('reports', [mockReport({ userReportName: '', reportName: 'ptr-ar-2026' })]);
      fixture.detectChanges();
      expect(firstCellText()).toBe('ptr-ar-2026');
    });

    it('truncates the Message and renders a sympl-tooltip with the full text when over 40 chars', () => {
      const longMessage = 'This report failed to compile because the source dataset was unavailable.';
      fixture.componentRef.setInput('isMaintenanceMode', true);
      fixture.componentRef.setInput('reports', [mockReport({ message: longMessage })]);
      fixture.detectChanges();

      const messageCell = fixture.nativeElement.querySelector('tbody tr td.message-cell') as HTMLElement;
      expect(messageCell).toBeTruthy();
      expect(messageCell.textContent).toContain(longMessage.slice(0, 40));
      expect(messageCell.textContent).toContain('...');

      const tooltip = messageCell.querySelector('sympl-tooltip');
      expect(tooltip).toBeTruthy();
      expect(tooltip?.getAttribute('text') ?? (tooltip as any)?.text).toBe(longMessage);
    });

    it('shows the Message in full with no tooltip when 40 chars or fewer', () => {
      fixture.componentRef.setInput('isMaintenanceMode', true);
      fixture.componentRef.setInput('reports', [mockReport({ message: 'Compiled OK' })]);
      fixture.detectChanges();

      const messageCell = fixture.nativeElement.querySelector('tbody tr td.message-cell') as HTMLElement;
      expect(messageCell.textContent?.trim()).toBe('Compiled OK');
      expect(messageCell.querySelector('sympl-tooltip')).toBeNull();
    });
  });

  // ── Maintenance Mode ─────────────────────────────────────────────────────

  describe('Maintenance Mode', () => {
    describe('isMaintenanceMode input', () => {
      it('should default to false', () => {
        expect(component.isMaintenanceMode()).toBe(false);
      });

      it('should accept true value', () => {
        fixture.componentRef.setInput('isMaintenanceMode', true);
        fixture.detectChanges();
        expect(component.isMaintenanceMode()).toBe(true);
      });
    });

    describe('editReport', () => {
      it('should be defined', () => {
        expect(component.editReport).toBeDefined();
      });

      it('should not throw when called', () => {
        const report = mockReport();
        expect(() => component.editReport(report)).not.toThrow();
      });

      it('should call initiateEditFlow directly when single recipient in recipientList', () => {
        const report = mockReport({
          oid: 'oid-1',
          recipientList: [makeRecipient('Alice', 'sr-1')],
        });
        component.editReport(report);
        expect(scheduledReportServiceSpy.initiateEditFlow).toHaveBeenCalledWith('sr-1', jasmine.any(String));
      });

      it('should fallback to report.oid when recipientList is empty', () => {
        const report = mockReport({ oid: 'oid-1', recipientList: [] });
        component.editReport(report);
        expect(scheduledReportServiceSpy.initiateEditFlow).toHaveBeenCalledWith('oid-1', jasmine.any(String));
      });

      it('should emit editReportClicked with selectedOids on single recipient', () => {
        const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(fakeResult));
        spyOn(component.editReportClicked, 'emit');
        const report = mockReport({ oid: 'oid-1', recipientList: [makeRecipient('Alice', 'sr-1')] });
        component.editReport(report);
        expect(component.editReportClicked.emit).toHaveBeenCalledWith(
          jasmine.objectContaining({ selectedOids: ['sr-1'] })
        );
      });

      it('should NOT emit editReportClicked when initiateEditFlow returns null', () => {
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(null));
        spyOn(component.editReportClicked, 'emit');
        const report = mockReport({ recipientList: [makeRecipient('Alice', 'sr-1')] });
        component.editReport(report);
        expect(component.editReportClicked.emit).not.toHaveBeenCalled();
      });

      it('should open recipient selection modal when multiple recipients in recipientList', () => {
        const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        expect(modalServiceSpy.show).toHaveBeenCalled();
      });

      it('should pass Edit submitLabel to modal when multiple recipients', () => {
        const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          userReportName: 'My Report',
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        const modalOptions = modalServiceSpy.show.calls.mostRecent().args[1] as any;
        expect(modalOptions.initialState.modalData.submitLabel).toBe('Edit');
      });

      it('should consult hasFutureOccurrences before opening the modal', () => {
        const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recurrencePatternOID: 'rp-9',
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        expect(scheduledReportServiceSpy.hasFutureOccurrences).toHaveBeenCalledWith('rp-9');
      });

      it('should cancel the previous recurrence lookup when editReport is invoked again before it resolves', () => {
        const pending = new Subject<boolean>();
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(pending.asObservable());
        const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });

        // First invocation — lookup is still pending (modal not opened yet).
        component.editReport(report);
        expect(modalServiceSpy.show).not.toHaveBeenCalled();

        // Second invocation must cancel the first; late emissions from the first are ignored.
        component.editReport(report);
        pending.next(true);
        pending.complete();

        // Only the second (live) lookup opens a modal — never two.
        expect(modalServiceSpy.show).toHaveBeenCalledTimes(1);
      });

      it('should include descriptionNote when the report has future occurrences', () => {
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(true));
        const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        const modalOptions = modalServiceSpy.show.calls.mostRecent().args[1] as any;
        expect(modalOptions.initialState.modalData.descriptionNote).toContain('Unselected recipients will be overridden');
      });

      it('should omit descriptionNote when the report has no future occurrences', () => {
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(false));
        const mockModalRef = { content: { submitClicked: of([]) }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        const modalOptions = modalServiceSpy.show.calls.mostRecent().args[1] as any;
        expect(modalOptions.initialState.modalData.descriptionNote).toBeUndefined();
      });

      it('should call initiateEditFlow with first selected OID from modal', () => {
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(false));
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(null));
        const submitClickedSubject = new Subject<string[]>();
        const mockModalRef = { content: { submitClicked: submitClickedSubject }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        submitClickedSubject.next(['sr-1', 'sr-2']);
        expect(scheduledReportServiceSpy.initiateEditFlow).toHaveBeenCalledWith('sr-1', jasmine.any(String));
      });

      it('should emit selectedOids with all modal-selected OIDs', () => {
        const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(false));
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(fakeResult));
        spyOn(component.editReportClicked, 'emit');
        const submitClickedSubject = new Subject<string[]>();
        const mockModalRef = { content: { submitClicked: submitClickedSubject }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [makeRecipient('Alice', 'sr-1'), makeRecipient('Bob', 'sr-2')],
        });
        component.editReport(report);
        submitClickedSubject.next(['sr-1', 'sr-2']);
        expect(component.editReportClicked.emit).toHaveBeenCalledWith(
          jasmine.objectContaining({ selectedOids: ['sr-1', 'sr-2'] })
        );
      });

      it('should build recipientList from report.recipientList for each selected OID', () => {
        const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(false));
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(fakeResult));
        spyOn(component.editReportClicked, 'emit');
        const submitClickedSubject = new Subject<string[]>();
        const mockModalRef = { content: { submitClicked: submitClickedSubject }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [
            { SchedReportID: 'sr-1', Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true },
            { SchedReportID: 'sr-2', Recipient: { OID: 99, Name: 'Bob' }, MailAlert: false },
          ],
        });
        component.editReport(report);
        submitClickedSubject.next(['sr-1', 'sr-2']);
        const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
        expect(emitted.recipientList.length).toBe(2);
        expect(emitted.recipientList[0]).toEqual(jasmine.objectContaining({ Recipient: jasmine.objectContaining({ OID: 42, Name: 'Alice' }), MailAlert: true }));
        expect(emitted.recipientList[1]).toEqual(jasmine.objectContaining({ Recipient: jasmine.objectContaining({ OID: 99, Name: 'Bob' }), MailAlert: false }));
      });

      it('should carry MailAlert true from recipientList into emitted recipientList', () => {
        const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(fakeResult));
        spyOn(component.editReportClicked, 'emit');
        const report = mockReport({
          recipientList: [{ SchedReportID: 'sr-1', Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true }],
        });
        component.editReport(report);
        const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
        expect(emitted.recipientList[0].MailAlert).toBeTrue();
      });

      it('should default MailAlert to false when SchedReportID not found in recipientList', () => {
        const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 0 };
        scheduledReportServiceSpy.hasFutureOccurrences.and.returnValue(of(false));
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(fakeResult));
        spyOn(component.editReportClicked, 'emit');
        const submitClickedSubject = new Subject<string[]>();
        const mockModalRef = { content: { submitClicked: submitClickedSubject }, onHidden: of(null) };
        modalServiceSpy.show.and.returnValue(mockModalRef as any);
        const report = mockReport({
          recipientList: [
            { SchedReportID: 'sr-1', Recipient: { OID: 42, Name: 'Alice' }, MailAlert: true },
            { SchedReportID: 'sr-2', Recipient: { OID: 99, Name: 'Bob' }, MailAlert: false },
          ],
        });
        component.editReport(report);
        submitClickedSubject.next(['sr-unknown']);
        const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
        expect(emitted.recipientList[0].MailAlert).toBeFalse();
      });

      it('should override report.lockID with lockID from initiateEditFlow result', () => {
        const fakeResult = { mode: 'this-occurrence' as any, recurrencePattern: {}, recipientList: [], lockID: 77 };
        scheduledReportServiceSpy.initiateEditFlow.and.returnValue(of(fakeResult));
        spyOn(component.editReportClicked, 'emit');
        const report = mockReport({ lockID: 0, recipientList: [makeRecipient('Alice', 'sr-1')] });
        component.editReport(report);
        const emitted = (component.editReportClicked.emit as jasmine.Spy).calls.mostRecent().args[0];
        expect(emitted.report.lockID).toBe(77);
      });
    });

    describe('delete delegates to ScheduledReportService.startMaintenanceDelete', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('isMaintenanceMode', true);
        fixture.detectChanges();
      });

      it('should call startMaintenanceDelete with the row and its recipient OID', () => {
        scheduledReportServiceSpy.startMaintenanceDelete.and.returnValue(of([]));
        const report = mockReport({ oid: 'oid-1', recipientList: [makeRecipient('Alice', 'sr-1')] });

        component.onDeleteReport(report);

        expect(scheduledReportServiceSpy.startMaintenanceDelete).toHaveBeenCalledWith(report, ['sr-1'], [
          { oid: 'sr-1', recipientName: 'Alice' },
        ]);
        // Standard confirmation modal is NOT used in maintenance mode; the service owns the flow.
        expect(modalServiceSpy.show).not.toHaveBeenCalled();
      });

      it('should emit reportsDeleted with the OIDs the service reports as deleted', () => {
        scheduledReportServiceSpy.startMaintenanceDelete.and.returnValue(of(['sr-1']));
        const deleteSpy = jasmine.createSpy('reportsDeleted');
        component.reportsDeleted.subscribe(deleteSpy);
        const report = mockReport({ recipientList: [makeRecipient('Alice', 'sr-1')] });

        component.onDeleteReport(report);

        expect(deleteSpy).toHaveBeenCalledWith(['sr-1']);
      });

      it('should not emit reportsDeleted when the service reports nothing deleted', () => {
        scheduledReportServiceSpy.startMaintenanceDelete.and.returnValue(of([]));
        const deleteSpy = jasmine.createSpy('reportsDeleted');
        component.reportsDeleted.subscribe(deleteSpy);
        const report = mockReport({ recipientList: [makeRecipient('Alice', 'sr-1')] });

        component.onDeleteReport(report);

        expect(deleteSpy).not.toHaveBeenCalled();
      });
    });
  });
});
