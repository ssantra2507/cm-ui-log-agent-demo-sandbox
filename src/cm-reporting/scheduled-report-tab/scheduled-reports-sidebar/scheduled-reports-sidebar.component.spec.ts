/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ScheduledReportsSidebarComponent } from './scheduled-reports-sidebar.component';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReportItem, SidebarReportDetail } from 'src/cm-model/report-timeline';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';

const mockDate = new Date('2025-05-21T12:23:00');

const mockReports: ReportItem[] = [
  {
    oid: '1001',
    recipientId: 1,
    recipientName: 'Nikhil,Arya',
    reportName: 'NT_TEST_New',
    userReportName: 'NT_TEST_NEW',
    date: new Date('2025-05-21'),
    scheduledStart: mockDate,
    processingStarted: null,
    reportType: 'IndProfile',
    recurrencePatternOID: '10',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
  },
  {
    oid: '1002',
    recipientId: 2,
    recipientName: 'nt,mv',
    reportName: 'NT_TEST_New',
    userReportName: 'NT_TEST_NEW',
    date: new Date('2025-05-21'),
    scheduledStart: mockDate,
    processingStarted: null,
    reportType: 'IndProfile',
    recurrencePatternOID: '10',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
  },
  {
    oid: '1003',
    recipientId: 2,
    recipientName: 'nt,mv',
    reportName: 'RYH_RptTackGroup',
    userReportName: 'RYH_RPTTACKGROUP',
    date: new Date('2025-05-28'),
    scheduledStart: new Date('2025-05-28T12:15:00'),
    processingStarted: null,
    reportType: 'ReporTrack',
    recurrencePatternOID: '20',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
  },
  {
    oid: '1004',
    recipientId: 3,
    recipientName: 'Rupesh,Yadav',
    reportName: 'RYH_RptTackGroup',
    userReportName: 'RYH_RPTTACKGROUP',
    date: new Date('2025-05-28'),
    scheduledStart: new Date('2025-05-28T12:15:00'),
    processingStarted: null,
    reportType: 'ReporTrack',
    recurrencePatternOID: '20',
    reportStyle: 0,
    compress: false,
    lockID: 0,
    reportGroupComplete: false,
    isSchedReportInFuture: false,
  },
];

describe('ScheduledReportsSidebarComponent', () => {
  let component: ScheduledReportsSidebarComponent;
  let fixture: ComponentFixture<ScheduledReportsSidebarComponent>;
  let mockScheduledReportService: jasmine.SpyObj<ScheduleReportingService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let onHiddenSubject: Subject<unknown>;

  beforeEach(async () => {
    mockScheduledReportService = jasmine.createSpyObj('ScheduleReportingService', ['schedReportMaint']);
    onHiddenSubject = new Subject();
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = onHiddenSubject;

    await TestBed.configureTestingModule({
      imports: [ScheduledReportsSidebarComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ScheduleReportingService, useValue: mockScheduledReportService },
        { provide: BsModalService, useValue: mockModalService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ScheduledReportsSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    document.body.classList.remove('timeline-sidebar-open');
  });

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  describe('Initial state', () => {
    it('should have showSidebar as false', () => {
      expect(component.showSidebar).toBe(false);
    });

    it('should have sidebarDate as null', () => {
      expect(component.sidebarDate).toBeNull();
    });

    it('should have empty sidebarReports', () => {
      expect(component.sidebarReports).toEqual([]);
    });

    it('should have default viewMode as month', () => {
      expect(component.viewMode).toBe('month');
    });
  });

  describe('openSidebar', () => {
    it('should open sidebar with reports matching the target date', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports);

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarDate).toEqual(targetDate);
      expect(component.sidebarReports.length).toBe(1);
    });

    it('should add timeline-sidebar-open class to body', () => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      expect(document.body.classList.contains('timeline-sidebar-open')).toBe(true);
    });

    it('should not open sidebar when no reports match the date', () => {
      component.openSidebar(new Date('2025-01-01'), mockReports);

      expect(component.showSidebar).toBe(false);
      expect(component.sidebarReports.length).toBe(0);
    });

    it('should filter by recipientName when provided', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports, 'nt,mv');

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].recipientName).toContain('nt,mv');
    });

    it('should include all recipients sharing the same report when filtering by recipientName', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports, 'Nikhil,Arya');

      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].recipientName).toContain('Nikhil,Arya');
      expect(component.sidebarReports[0].recipientName).toContain('nt,mv');
    });

    it('should filter by reportName when provided', () => {
      const targetDate = new Date('2025-05-28');
      component.openSidebar(targetDate, mockReports, undefined, 'RYH_RPTTACKGROUP');

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].userReportName).toBe('RYH_RPTTACKGROUP');
    });

    it('should use week range filtering in quarter viewMode', () => {
      component.viewMode = 'quarter';
      const targetDate = new Date('2025-05-19');
      component.openSidebar(targetDate, mockReports);

      expect(component.showSidebar).toBe(true);
      expect(component.sidebarReports.length).toBeGreaterThan(0);
    });

    it('should group reports with same name and scheduledStart into one card', () => {
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, mockReports);

      expect(component.sidebarReports.length).toBe(1);
      expect(component.sidebarReports[0].recipientName).toContain('Nikhil,Arya');
      expect(component.sidebarReports[0].recipientName).toContain('nt,mv');
    });

    it('should show separate cards for different reports on the same day', () => {
      const reportsOnSameDay: ReportItem[] = [
        { ...mockReports[0], date: new Date('2025-05-21') },
        {
          ...mockReports[2],
          date: new Date('2025-05-21'),
          scheduledStart: new Date('2025-05-21T12:15:00'),
        },
      ];
      const targetDate = new Date('2025-05-21');
      component.openSidebar(targetDate, reportsOnSameDay);

      expect(component.sidebarReports.length).toBe(2);
    });
  });

  describe('closeSidebar', () => {
    beforeEach(() => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
    });

    it('should set showSidebar to false', () => {
      component.closeSidebar();
      expect(component.showSidebar).toBe(false);
    });

    it('should clear sidebarReports', () => {
      component.closeSidebar();
      expect(component.sidebarReports).toEqual([]);
    });

    it('should set sidebarDate to null', () => {
      component.closeSidebar();
      expect(component.sidebarDate).toBeNull();
    });

    it('should remove timeline-sidebar-open class from body', () => {
      component.closeSidebar();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBe(false);
    });

    it('should emit closed event', () => {
      spyOn(component.closed, 'emit');
      component.closeSidebar();
      expect(component.closed.emit).toHaveBeenCalled();
    });
  });

  describe('confirmDelete', () => {
    const mockReport: SidebarReportDetail = {
      oid: '1001',
      items: [{ oid: '1001', recipientName: 'Nikhil,Arya' }],
      reportName: 'NT_TEST_New',
      userReportName: 'NT_TEST_NEW',
      recipientName: 'Nikhil,Arya',
      scheduledStart: mockDate,
      processingStarted: null,
      reportType: 'IndProfile',
      recurrencePatternOID: '10',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      isSchedReportInFuture: false,
    };

    it('should open confirmation modal', () => {
      component.confirmDelete(mockReport);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call deleteReport when user confirms Delete', () => {
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));
      component.openSidebar(new Date('2025-05-21'), mockReports);

      const modalRef = { content: { value: 'Delete' } } as BsModalRef<{ value: string }>;
      mockModalService.show.and.returnValue(modalRef as unknown as BsModalRef<MessageComponent>);

      component.confirmDelete(mockReport);
      onHiddenSubject.next(undefined);

      expect(mockScheduledReportService.schedReportMaint).toHaveBeenCalled();
    });

    it('should not call deleteReport when user cancels', () => {
      const modalRef = { content: { value: 'Cancel' } } as BsModalRef<{ value: string }>;
      mockModalService.show.and.returnValue(modalRef as unknown as BsModalRef<MessageComponent>);

      component.confirmDelete(mockReport);
      onHiddenSubject.next(undefined);

      expect(mockScheduledReportService.schedReportMaint).not.toHaveBeenCalled();
    });
  });

  describe('deleteReport (via confirmDelete)', () => {
    const mockReport: SidebarReportDetail = {
      oid: '1001',
      items: [{ oid: '1001', recipientName: 'Nikhil,Arya' }],
      reportName: 'NT_TEST_New',
      userReportName: 'NT_TEST_NEW',
      recipientName: 'Nikhil,Arya',
      scheduledStart: mockDate,
      processingStarted: null,
      reportType: 'IndProfile',
      recurrencePatternOID: '10',
      reportStyle: 0,
      compress: false,
      lockID: 0,
      reportGroupComplete: false,
      isSchedReportInFuture: false,
    };

    beforeEach(() => {
      component.openSidebar(new Date('2025-05-21'), mockReports);
      const modalRef = { content: { value: 'Delete' } } as BsModalRef<{ value: string }>;
      mockModalService.show.and.returnValue(modalRef as unknown as BsModalRef<MessageComponent>);
    });

    it('should remove deleted report from sidebarReports', () => {
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));
      component.confirmDelete(mockReport);
      onHiddenSubject.next(undefined);

      expect(component.sidebarReports.find((r) => r.oid === '1001')).toBeUndefined();
    });

    it('should emit deleted event on successful delete', () => {
      spyOn(component.deleted, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      component.confirmDelete(mockReport);
      onHiddenSubject.next(undefined);

      expect(component.deleted.emit).toHaveBeenCalledWith(mockReport);
    });

    it('should close sidebar when last report is deleted', () => {
      component.sidebarReports = [mockReport];
      spyOn(component.closed, 'emit');
      mockScheduledReportService.schedReportMaint.and.returnValue(of({} as any));

      component.confirmDelete(mockReport);
      onHiddenSubject.next(undefined);

      expect(component.showSidebar).toBe(false);
      expect(component.closed.emit).toHaveBeenCalled();
    });

    it('should log error on delete failure', () => {
      spyOn(console, 'error');
      mockScheduledReportService.schedReportMaint.and.returnValue(throwError(() => new Error('Server error')));

      component.confirmDelete(mockReport);
      onHiddenSubject.next(undefined);

      expect(console.error).toHaveBeenCalledWith('Failed to delete scheduled report:', jasmine.any(Error));
    });
  });

  describe('getSidebarDateLabel', () => {
    it('should return empty string when sidebarDate is null', () => {
      expect(component.getSidebarDateLabel()).toBe('');
    });

    it('should return full date format for month/week viewMode', () => {
      component.sidebarDate = new Date('2025-05-21');
      component.viewMode = 'month';
      const label = component.getSidebarDateLabel();
      expect(label).toContain('May');
      expect(label).toContain('21');
      expect(label).toContain('2025');
      expect(label).toContain('Wednesday');
    });

    it('should return week range format for quarter viewMode', () => {
      component.sidebarDate = new Date('2025-05-19');
      component.viewMode = 'quarter';
      const label = component.getSidebarDateLabel();
      expect(label).toContain('May');
      expect(label).toContain('-');
      expect(label).toContain('2025');
    });
  });

  describe('Template rendering', () => {
    it('should not render sidebar container when showSidebar is false', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.timeline-sidebar-container')).toBeNull();
    });

    describe('when sidebar is open', () => {
      let openFixture: ComponentFixture<ScheduledReportsSidebarComponent>;
      let openComponent: ScheduledReportsSidebarComponent;

      beforeEach(() => {
        openFixture = TestBed.createComponent(ScheduledReportsSidebarComponent);
        openComponent = openFixture.componentInstance;
        openComponent.showSidebar = true;
        openComponent.sidebarDate = new Date('2025-05-21');
        openComponent.sidebarReports = [
          {
            oid: '1001',
            items: [{ oid: '1001', recipientName: 'Nikhil,Arya' }, { oid: '1002', recipientName: 'nt,mv' }],
            reportName: 'NT_TEST_New',
            userReportName: 'NT_TEST_NEW',
            recipientName: 'Nikhil,Arya  nt,mv',
            scheduledStart: mockDate,
            processingStarted: null,
            reportType: 'IndProfile',
            recurrencePatternOID: '10',
            reportStyle: 0,
            compress: false,
            lockID: 0,
            reportGroupComplete: false,
            isSchedReportInFuture: false,
          },
        ];
        openFixture.detectChanges();
      });

      it('should render sidebar container', () => {
        const el: HTMLElement = openFixture.nativeElement;
        expect(el.querySelector('.timeline-sidebar-container')).not.toBeNull();
      });

      it('should display date label', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const dateLabel = el.querySelector('.sidebar-date-label');
        expect(dateLabel?.textContent).toContain('May');
        expect(dateLabel?.textContent).toContain('21');
      });

      it('should render report cards for each grouped report', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const cards = el.querySelectorAll('.sidebar-report-card');
        expect(cards.length).toBe(1);
      });

      it('should display report name in card', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const name = el.querySelector('.report-card-name');
        expect(name?.textContent?.trim()).toBe('NT_TEST_NEW');
      });

      it('should display report type badge', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const badge = el.querySelector('.report-type-badge');
        expect(badge?.textContent?.trim()).toBe('IndProfile');
      });

      it('should display recipients', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const recipients = el.querySelector('.recipients-names');
        expect(recipients?.textContent).toContain('Nikhil,Arya');
        expect(recipients?.textContent).toContain('nt,mv');
      });

      it('should have visible class on sidebar area', () => {
        const el: HTMLElement = openFixture.nativeElement;
        const area = el.querySelector('.timeline-sidebar-area');
        expect(area?.classList.contains('visible')).toBe(true);
      });
    });
  });
});
