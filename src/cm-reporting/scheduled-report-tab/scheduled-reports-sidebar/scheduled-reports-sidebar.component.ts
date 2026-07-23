import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { MidasFunctions, SmarTrackCompileInput, SmarTrackCompileProfileType } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { SchedReportGroupItem } from 'projects/cm-midas-api/model/schedReportGroupItem';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { SchedReportMaintRequest } from 'projects/cm-midas-api/model/schedReportMaintRequest';
import { ReportItem, SidebarReportDetail, SidebarStateSnapshot } from 'src/cm-model/scheduled-reports';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { ProfileViewContext } from 'src/cm-model/indicatorStorageEntity';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import {
  RecurrenceScopeMode,
  RecurrenceScopeModalComponent,
} from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { RecipientSelectionModalComponent } from '../recipient-selection-modal/recipient-selection-modal.component';
import { ReportQuickMenuComponent } from '../report-quick-menu/report-quick-menu.component';

@Component({
  selector: 'cm-scheduled-reports-sidebar',
  standalone: true,
  imports: [CommonModule, ReportQuickMenuComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [ScheduleReportingService, ApiCoreService],
  templateUrl: './scheduled-reports-sidebar.component.html',
  styleUrl: './scheduled-reports-sidebar.component.scss',
})
export class ScheduledReportsSidebarComponent implements OnDestroy {
  @Input() viewMode: 'week' | 'month' | 'quarter' = 'month';
  @Input() isMaintenanceMode: boolean = false;
  @Input() allReports: ReportItem[] = [];
  @Output() closed = new EventEmitter<void>();
  @Output() deleted = new EventEmitter<SidebarReportDetail>();
  @Output() reportsDeleted = new EventEmitter<string[]>();
  @Output() selectionCleared = new EventEmitter<void>();
  @Output() editReportClicked = new EventEmitter<{ report: SidebarReportDetail; editMode: RecurrenceScopeMode; recurrenceData: RecurrencePatternDefn | null; recipientList: RecipientDetail[] }>();
  @Output() sidebarOpened = new EventEmitter<void>();
  @ViewChild('sidebarBody') sidebarBody: ElementRef<HTMLDivElement> | undefined;

  showSidebar = false;
  sidebarDate: Date | null = null;
  sidebarReports: SidebarReportDetail[] = [];
  totalRecipientsCount = 0;
  groupReportLoadingOid: string | null = null;
  private groupInfoCache = new Map<string, SchedReportGroupItem[]>();
  private activeRecipientName: string | null = null;
  private lastFilterRecipientName: string | undefined;
  private lastFilterReportName: string | undefined;

  reportMenuItemsCache = new Map<string, Array<{ text: string; icon: string; key: string }>>();

  private buildMenuItems(report: SidebarReportDetail): Array<{ text: string; icon: string; key: string }> {
    const items: Array<{ text: string; icon: string; key: string }> = [
      { text: 'Open', icon: 'si-external-link', key: 'Open' },
    ];
    if (report.reportType === 'ReporTrack' && report.reportGroupIdentifier !== 'Owner' && report.reportStyle < 2) {
      items.push(
        { text: 'Export to excel', icon: 'si-file-spreadsheet', key: 'ExportExcel' },
        { text: 'Save as text file', icon: 'si-file-text', key: 'ExportText' }
      );
    }
    items.push({ text: 'Delete', icon: 'si-trash-2', key: 'Delete' });
    return items;
  }

  private rebuildMenuCache(): void {
    this.reportMenuItemsCache = new Map(this.sidebarReports.map((r) => [r.oid, this.buildMenuItems(r)]));
  }

  activeDelimiterReport: SidebarReportDetail | null = null;

  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;
  private messageRef: BsModalRef<MessageComponent> | null = null;
  private closeRequestSub: Subscription;
  private destroyRef = inject(DestroyRef);

  constructor(
    private scheduleReportingService: ScheduleReportingService,
    private scheduledReportService: ScheduledReportService,
    private environmentService: EnvironmentService,
    private modalService: BsModalService,
    private toastService: ToastNotificationService,
    private sidebarCommentsService: SidebarCommentsService,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private openItemsService: OpenitemsService,
    private dashboardService: DashboardService
  ) {
    this.closeRequestSub = this.sidebarCommentsService.scheduleCloseRequest$.subscribe(() => {
      if (this.showSidebar) {
        this.closeSidebar();
      }
    });
  }

  ngOnDestroy(): void {
    this.closeRequestSub.unsubscribe();
    document.body.classList.remove('timeline-sidebar-open');
    if (this.activePortal) {
      this.activePortal.host.appendChild(this.activePortal.menu);
      this.activePortal = null;
    }
  }

  trackByReportOid(index: number, report: SidebarReportDetail): string {
    return `${report.oid}_${report.items.map((i) => i.oid).join('_')}`;
  }

  openSidebar(date: Date, allReports: ReportItem[], recipientName?: string, reportName?: string): void {
    this.sidebarOpened.emit();
    this.lastFilterRecipientName = recipientName;
    this.lastFilterReportName = reportName;
    let dateReports: ReportItem[];
    if (this.viewMode === 'quarter') {
      const weekStart = this.getMonday(date);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      dateReports = allReports.filter((r) => r.date >= weekStart && r.date <= weekEnd);
    } else {
      dateReports = allReports.filter((r) => this.isSameDay(r.date, date));
    }

    // Strict filtering: only show reports that match the clicked context.
    // - recipientName clicked: only that recipient's reports.
    // - reportName clicked (report sub-row): only that report's reports.
    // - both: intersection.
    // - neither: all reports for the date (calendar cell click).
    let matchingReports: ReportItem[];
    if (recipientName && reportName) {
      matchingReports = dateReports.filter(
        (r) => r.recipientName === recipientName && (r.userReportName || r.reportName) === reportName
      );
      const timeKeys = new Set(
        matchingReports.map((r) => {
          const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
          const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
          return `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
        })
      );
      matchingReports = dateReports.filter((r) => {
        const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
        const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
        return timeKeys.has(`${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`);
      });
    } else if (recipientName) {
      const recipientReports = dateReports.filter((r) => r.recipientName === recipientName);
      const timeKeys = new Set(
        recipientReports.map((r) => {
          const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
          const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
          return `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
        })
      );
      matchingReports = dateReports.filter((r) => {
        const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
        const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
        return timeKeys.has(`${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`);
      });
    } else if (reportName) {
      matchingReports = dateReports.filter((r) => (r.userReportName || r.reportName) === reportName);
    } else {
      matchingReports = dateReports;
    }

    if (matchingReports.length === 0) return;

    this.sidebarDate = date;
    this.activeRecipientName = recipientName || null;
    this.sidebarReports = this.groupReportsByName(matchingReports).sort((a, b) =>
      (a.userReportName || a.reportName).localeCompare(b.userReportName || b.reportName)
    );
    this.rebuildMenuCache();
    this.recalculateTotalRecipientsCount();
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
    this.prefetchGroupInfo();
    this.scrollSidebarToTop();
  }

  private scrollSidebarToTop(): void {
    if (this.sidebarBody?.nativeElement) {
      this.sidebarBody.nativeElement.scrollTop = 0;
    }
  }

  openSidebarWithReports(date: Date, reports: ReportItem[], allReports: ReportItem[]): void {
    // Get date-filtered reports based on view mode
    let dateReports: ReportItem[];
    if (this.viewMode === 'quarter') {
      const weekStart = this.getMonday(date);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      dateReports = allReports.filter((r) => r.date >= weekStart && r.date <= weekEnd);
    } else {
      dateReports = allReports.filter((r) => this.isSameDay(r.date, date));
    }

    // Build time keys from the reports in the clicked cell
    const timeKeys = new Set(
      reports.map((r) => {
        const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
        const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
        return `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
      })
    );

    // Find all reports (across all recipients) that match any of the time keys
    const matchingReports = dateReports.filter((r) => {
      const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
      const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
      return timeKeys.has(`${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`);
    });

    if (matchingReports.length === 0) return;

    this.sidebarDate = date;
    this.activeRecipientName = null;
    this.sidebarReports = this.groupReportsByName(matchingReports).sort((a, b) =>
      (a.userReportName || a.reportName).localeCompare(b.userReportName || b.reportName)
    );
    this.rebuildMenuCache();
    this.recalculateTotalRecipientsCount();
    this.showSidebar = true;
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(true);
    this.prefetchGroupInfo();
  }

  closeSidebar(): void {
    if (!this.showSidebar) return;
    this.showSidebar = false;
    this.sidebarReports = [];
    this.reportMenuItemsCache.clear();
    this.totalRecipientsCount = 0;
    this.sidebarDate = null;
    this.groupInfoCache.clear();
    document.body.classList.remove('timeline-sidebar-open');
    this.sidebarCommentsService.setScheduleSidebarStatus(false);
    this.closed.emit();
  }


  editReport(report: SidebarReportDetail): void {
    const reportName = report.userReportName || report.reportName;
    this.scheduledReportService
      .initiateEditFlow(report.oid, reportName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result) {
          this.editReportClicked.emit({ report, editMode: result.mode, recurrenceData: result.recurrencePattern, recipientList: result.recipientList });
        }
      });
  }

  private prefetchGroupInfo(): void {
    for (const report of this.sidebarReports) {
      if (report.reportGroupIdentifier !== 'Owner') continue;
      if (this.groupInfoCache.has(report.oid)) continue;
      this.scheduledReportService
        .getSchedReportGroupInfo(report.oid)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (info) => {
            this.groupInfoCache.set(report.oid, info.Items || []);
          },
          error: (err: unknown) => {
            console.error('Failed to prefetch group report info:', err);
          },
        });
    }
  }

  onReportMenu(event: { detail: string }, report: SidebarReportDetail): void {
    const key = event?.detail;
    const reportName = report?.userReportName || report?.reportName || 'Report';
    const baseHref = window.location.href.split('#')[0];
    if (key === 'Open') {
      this.openReport(report);
    } else if (key === 'Delete') {
      this.confirmDelete(report);
    } else if (key === 'ExportExcel') {
      const url = `${baseHref}#/sched-report-download?schedOid=${encodeURIComponent(
        report.oid
      )}&format=excel&name=${encodeURIComponent(reportName)}`;
      window.open(url, '_blank');
    } else if (key === 'ExportText') {
      this.activeDelimiterReport = report;
    }
  }

  cancelDelimiter(): void {
    this.activeDelimiterReport = null;
  }

  downloadTextWithDelimiter(delimiter: string, report: SidebarReportDetail): void {
    const reportName = report?.userReportName || report?.reportName || 'Report';
    const baseHref = window.location.href.split('#')[0];
    const url = `${baseHref}#/sched-report-download?schedOid=${encodeURIComponent(
      report.oid
    )}&format=text&delimiter=${encodeURIComponent(delimiter)}&name=${encodeURIComponent(reportName)}`;
    window.open(url, '_blank');
    this.activeDelimiterReport = null;
  }

  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      if (this.activePortal) {
        this.activePortal.host.appendChild(this.activePortal.menu);
      }
      this.activePortal = { host, menu };
      document.body.appendChild(menu);
    }
  }

  unportalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    if (!host || !this.activePortal) return;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
  }

  openReport(report: SidebarReportDetail): void {
    if (report.reportGroupIdentifier === 'Owner') {
      this.openGroupReport(report);
      return;
    }
    // Indicator scheduled reports open in-app as pills.
    if (report.reportType === 'IndGraph') {
      this.openIndicatorGraphReport(report);
      return;
    }
    if (report.reportType === 'IndProfile') {
      this.openIndicatorProfileReport(report);
      return;
    }
    const reportName = report?.reportName || report?.userReportName;
    const baseHref = window.location.href.split('#')[0];
    // Only ReporTrack reports with style >= 2 (Word Document/Envelope/Labels/Listing)
    // open in the document viewer. All other types (tabular, worksheet, CSQL, Standard, Crystal)
    // render to PDF and open in the pdf-viewer.
    const isWordDocument = report.reportType === 'ReporTrack' && report.reportStyle >= 2;
    if (isWordDocument) {
      const url = `${baseHref}#/document-viewer?schedOid=${encodeURIComponent(report.oid)}&name=${encodeURIComponent(
        reportName
      )}&type=scheduled`;
      window.open(url, '_blank');
    } else {
      const url = `${baseHref}#/pdf-viewer?schedOid=${encodeURIComponent(report.oid)}&name=${encodeURIComponent(
        reportName
      )}`;
      window.open(url, '_blank');
    }
  }

  /**
   * Legacy IndicatorGraphForms flow: fetch the compiled GIND input from the scheduled
   * report, then hand off to the existing display-graph pill. Mirrors
   * IndicatorLandingComponent.onViewGraph() but skips form validation since the payload
   * was frozen at schedule time.
   */
  private openIndicatorGraphReport(report: SidebarReportDetail): void {
    const reportName = report?.userReportName || report?.reportName || 'Graph';
    this.scheduledReportService
      .getSchedIndicatorGraph(report.oid, report.reportName || '', report.reportType || 'IndGraph')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.ErrMessage) {
            this.toastService.genericToast('Open Failed', result.ErrMessage, 'error');
            return;
          }
          const gindInput = result?.IndicatorGraphResult?.[0];
          if (!gindInput) {
            this.toastService.genericToast('No Data', 'There is no data to graph.', 'warning');
            return;
          }

          // Close any open graph pills so the new scheduled graph re-initializes with fresh data.
          // Without this, an existing INDICATOR_GRAPH pill's session-stored payload would clobber
          // the newly-pushed graphPayload$ during display-graph's assignDataFromStorage restore.
          for (const key of ['INDICATOR_GRAPH', 'INDICATOR_GRAPH_CROSSTAB', 'INDICATOR_GRAPH_PROVIDER']) {
            const pill = this.openItemsService.getItemByProp('componentKey', key);
            if (pill && !pill.isHidden) this.openItemsService.removeItem(pill.id);
          }

          const buildPayload: SmarTrackCompile = {
            ...gindInput,
            CurrentTypeOID: 0,
            ProfileType: gindInput.ProfileType || ('Provider' as SmarTrackCompileProfileType),
            allFacilitiesSelected: gindInput.Facilities?.AllFacilities || false,
          } as SmarTrackCompile;

          const indicators = gindInput.Indicators ?? [];
          const pillParams: PillParameter = {
            Name: 'Graph',
            Description: indicators.length === 1 ? indicators[0].Name : reportName,
            Route: `/reporting/display-graph/${MidasFunctions.RSPRE}`,
            componentKey: 'INDICATOR_GRAPH',
          };
          this.openItemsService.registerItem(
            pillParams.Name,
            pillParams.Description,
            pillParams.Route,
            pillParams.componentKey
          );
          this.dashboardService.graphPayload$.next(buildPayload);
          this.router.navigate([pillParams.Route]);
        },
        error: () => {
          this.toastService.genericToast('Open Failed', 'Failed to load scheduled indicator graph.', 'error');
        },
      });
  }

  /**
   * Legacy RINDProfileView flow: fetch the compiled profile input, build the
   * dropdown items from the returned type-specific param (services / specialties /
   * providers / provider groups), and open the profile-details pill. Mirrors
   * IndicatorLandingComponent.viewProfile() but skips form validation.
   */
  private openIndicatorProfileReport(report: SidebarReportDetail): void {
    this.scheduledReportService
      .getSchedIndicatorProfile(report.oid, report.reportName || '', report.reportType || 'IndProfile')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result?.ErrMessage) {
            this.toastService.genericToast('Open Failed', result.ErrMessage, 'error');
            return;
          }
          const payload = result?.IndicatorProfileResult?.[0];
          if (!payload) {
            this.toastService.genericToast('No Data', 'There is no profile data to display.', 'warning');
            return;
          }

          const { viewContext, currentTypeOID } = this.buildProfileViewContext(payload);
          const navPayload: SmarTrackCompileInput = { ...payload, CurrentTypeOID: currentTypeOID };
          const profileOID = payload.Profile?.OID || 0;
          const ts = report.oid.replace(/\|\|/g, '_');

          const pillParams: PillParameter = {
            Name: 'Profile',
            Description: payload.Profile?.Name || '',
            Route: `/reporting/display-profile/${MidasFunctions.RSPRE}/${profileOID}/${ts}`,
            componentKey: `INDICATOR_PROFILE|${profileOID}|${ts}`,
          };
          if (!this.openItemsService.getItemByProp('componentKey', pillParams.componentKey)) {
            this.openItemsService.registerItem(
              pillParams.Name,
              pillParams.Description,
              pillParams.Route,
              pillParams.componentKey
            );
          }
          this.router.navigate([pillParams.Route], { state: { navParams: { payload: navPayload, viewContext } } });
        },
        error: () => {
          this.toastService.genericToast('Open Failed', 'Failed to load scheduled indicator profile.', 'error');
        },
      });
  }

  /**
   * Build the ProfileViewContext consumed by ProfileDetailsComponent. Mirrors the
   * viewContext assembly in IndicatorLandingComponent.viewProfile — chooses dropdown
   * items and label based on the profile type, and captures provider default
   * service/specialty when applicable. Returns the CurrentTypeOID separately so the
   * caller can apply it to a fresh payload without mutating the API response.
   */
  private buildProfileViewContext(payload: SmarTrackCompileInput): {
    viewContext: ProfileViewContext;
    currentTypeOID: number;
  } {
    const dropdownLabelMap: Record<string, string> = {
      [SmarTrackCompileProfileType.Service]: 'Service',
      [SmarTrackCompileProfileType.Specialty]: 'Specialty',
      [SmarTrackCompileProfileType.Provider]: 'Provider',
      [SmarTrackCompileProfileType.ProviderGroup]: 'Provider group',
    };

    let dropdownItems: { OID: number; Name: string; Code: string }[] = [];
    let providerDefaults: Record<number, { defaultService: string; defaultSpecialty: string }> | undefined;
    let defaultService = '';
    let defaultSpecialty = '';

    switch (payload.ProfileType) {
      case SmarTrackCompileProfileType.Service:
        dropdownItems = (payload.ServiceParam?.Services ?? []).map((s) => ({
          OID: Number(s.Service?.OID),
          Name: String(s.Service?.Name),
          Code: String(s.ServiceCode || ''),
        }));
        break;
      case SmarTrackCompileProfileType.Specialty:
        dropdownItems = (payload.SpecialityParam?.Specialties ?? []).map((s) => ({
          OID: Number(s.Specialty?.OID),
          Name: String(s.Specialty?.Name),
          Code: String(s.SpecialtyCode || ''),
        }));
        break;
      case SmarTrackCompileProfileType.Provider: {
        const providers = payload.ProviderParam?.Providers ?? [];
        const defaults: Record<number, { defaultService: string; defaultSpecialty: string }> = {};
        providers.forEach((p) => {
          defaults[Number(p.Provider?.OID)] = {
            defaultService: p.ProviderService?.Name || '',
            defaultSpecialty: p.ProviderSpecialty?.Name || '',
          };
        });
        providerDefaults = defaults;
        defaultService = providers[0]?.ProviderService?.Name || '';
        defaultSpecialty = providers[0]?.ProviderSpecialty?.Name || '';
        dropdownItems = providers.map((p) => ({
          OID: Number(p.Provider?.OID),
          Name: String(p.Provider?.Name),
          Code: String(p.ProviderCode || ''),
        }));
        break;
      }
      case SmarTrackCompileProfileType.ProviderGroup:
        dropdownItems = (payload.ProviderGrpParam?.ProviderGroups ?? []).map((g) => ({
          OID: Number(g.ProviderGroup?.OID),
          Name: String(g.ProviderGroup?.Name),
          Code: String(g.ProviderGroupCode || ''),
        }));
        break;
      default:
        dropdownItems = [];
    }

    const currentTypeOID = dropdownItems.length > 0 ? dropdownItems[0].OID : payload.CurrentTypeOID ?? 0;

    return {
      viewContext: {
        profileType: payload.ProfileType || SmarTrackCompileProfileType.Total,
        dropdownItems,
        dropdownLabel: dropdownLabelMap[payload.ProfileType as string] || '',
        providerDefaults,
        defaultService,
        defaultSpecialty,
      },
      currentTypeOID,
    };
  }

  private openGroupReport(report: SidebarReportDetail): void {
    const cached = this.groupInfoCache.get(report.oid);
    if (cached) {
      this.openGroupReportTabs(report, cached);
      return;
    }
    if (this.groupReportLoadingOid) return;
    this.groupReportLoadingOid = report.oid;
    this.scheduledReportService
      .getSchedReportGroupInfo(report.oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => {
          this.groupReportLoadingOid = null;
          const items = info.Items || [];
          this.groupInfoCache.set(report.oid, items);
          this.openGroupReportTabs(report, items);
        },
        error: (err: unknown) => {
          this.groupReportLoadingOid = null;
          console.error('Failed to get group report info:', err);
          this.toastService.genericToast('Open Failed', 'Failed to open group report', 'error');
        },
      });
  }

  private openGroupReportTabs(report: SidebarReportDetail, items: SchedReportGroupItem[]): void {
    if (!items.length) {
      this.toastService.genericToast('No Reports', 'No report files found in this group', 'warning');
      return;
    }
    const baseHref = window.location.href.split('#')[0];
    for (const item of items) {
      const name = encodeURIComponent(item.Name || 'Report');
      if (item.Type === 'document') {
        const url = `${baseHref}#/document-viewer?schedOid=${encodeURIComponent(
          report.oid
        )}&name=${name}&type=scheduled&index=${item.Index}`;
        window.open(url, '_blank');
      } else {
        const url = `${baseHref}#/pdf-viewer?schedGroupOid=${encodeURIComponent(report.oid)}&index=${
          item.Index
        }&name=${name}`;
        window.open(url, '_blank');
      }
    }
  }

  confirmDelete(report: SidebarReportDetail): void {
    // Check if multiple recipients
    if (report.items && report.items.length > 1) {
      // Show recipient selection modal, then continue for the chosen recipients.
      this.openRecipientSelectionModal(report);
    } else {
      // Single recipient - continue directly for that instance.
      this.continueDeleteForRecipients(report, [report.items?.[0]?.oid || report.oid]);
    }
  }

  /**
   * Continue a delete after the recipient(s) have been resolved. Maintenance mode
   * routes into the future-occurrence lookup (schedReportsInFuture → scope modal →
   * schedReportMaint); otherwise the standard delete confirmation.
   */
  private continueDeleteForRecipients(report: SidebarReportDetail, oidsToDelete: string[]): void {
    if (this.isMaintenanceMode) {
      this.startMaintenanceDelete(report, oidsToDelete);
    } else {
      this.showDeleteConfirmation(report, oidsToDelete);
    }
  }

  private openRecipientSelectionModal(report: SidebarReportDetail): void {
    const reportName = report?.userReportName || report?.reportName;
    const recipients = report.items.map((item) => ({
      oid: item.oid,
      recipientName: item.recipientName,
      selected: false,
    }));

    const modalOptions = {
      class: 'recipient-selection-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          reportName,
          reportDate: report.compiledLocalDate ?? report.scheduledStart,
          recipients,
        },
      },
    };

    const recipientModalRef = this.modalService.show(RecipientSelectionModalComponent, modalOptions);

    // Subscribe immediately, unsubscribe after first emission, call continuation synchronously
    const subscription = recipientModalRef.content.submitClicked.subscribe((selectedOids: string[]) => {
      subscription.unsubscribe();
      if (selectedOids.length > 0) {
        this.continueDeleteForRecipients(report, selectedOids);
      }
    });
  }

  /** Build the SchedReport payload describing an instance — the input to schedReportsInFuture. */
  private toSchedReport(report: SidebarReportDetail, oid: string): SchedReport {
    return {
      Compress: report.compress,
      LockID: report.lockID,
      OID: oid,
      ProcessingStarted: report.processingStarted ? this.formatApiDate(report.processingStarted) : undefined,
      RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
      ReportName: report.reportName,
      ReportType: report.reportType,
      ReportStyle: report.reportStyle,
      ScheduledStart: this.formatApiDate(report.scheduledStart),
      UserReportName: report.userReportName || report.reportName,
      ReportGroupComplete: report.reportGroupComplete,
      ReportGroupIdentifier: report.reportGroupIdentifier,
      IsSchedReportInFuture: report.isSchedReportInFuture,
    };
  }

  /**
   * Maintenance-mode delete: look up future occurrences via schedReportsInFuture for each
   * selected recipient instance, aggregate them, then branch on how many came back:
   *  - A single occurrence → skip the scope modal and confirm the delete directly.
   *  - Multiple occurrences → open the scope modal so the user can choose this occurrence
   *    only (first index of each instance) or all future occurrences (the whole set).
   *
   * @param report the report card being deleted.
   * @param selectedOids the recipient-instance OIDs chosen in the recipient-selection step.
   */
  private startMaintenanceDelete(report: SidebarReportDetail, selectedOids: string[]): void {
    const lookups = selectedOids.map((oid) =>
      this.scheduledReportService.getSchedReportsInFuture(this.toSchedReport(report, oid)).pipe(
        // Fall back to the instance itself when a lookup returns nothing or fails.
        map((occurrences) => (occurrences.length ? occurrences : [this.toSchedReport(report, oid)])),
        catchError((err: unknown) => {
          console.error('Failed to load future occurrences:', err);
          return of([this.toSchedReport(report, oid)]);
        })
      )
    );

    forkJoin(lookups)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((perInstance) => {
        const resolved = perInstance.flat();
        if (resolved.length === 1) {
          this.confirmSingleMaintenanceDelete(report, resolved[0]);
        } else {
          this.openFutureDeleteOverlay(report, perInstance);
        }
      });
  }

  /** Single future occurrence: confirm via the standard delete dialog, then delete just it. */
  private confirmSingleMaintenanceDelete(report: SidebarReportDetail, occurrence: SchedReport): void {
    const reportName = report?.reportName || report?.userReportName;
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `Are you sure you want to delete this scheduled report?<br><span class="sidebar-delete-label">Report Name :</span> ${reportName}<br>This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    const sub = messageRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
      if (messageRef?.content?.value === 'Delete') {
        this.deleteSchedReports(report, [occurrence]);
      }
    });
  }

  /**
   * Multiple future occurrences: open the recurrence-scope modal. The modal's radio
   * selection decides whether schedReportMaint receives just the current occurrence of
   * each selected instance ('this-occurrence') or every future occurrence ('all-future').
   *
   * @param occurrencesByInstance future occurrences grouped per selected recipient
   *   instance; index 0 within each group is that instance's current occurrence.
   */
  private openFutureDeleteOverlay(report: SidebarReportDetail, occurrencesByInstance: SchedReport[][]): void {
    const reportName = report.userReportName || report.reportName;
    const modalRef = this.modalService.show(RecurrenceScopeModalComponent, {
      class: 'recurrence-scope-modal',
      backdrop: true,
      keyboard: true,
      initialState: {
        modalData: {
          titleLabel: 'Delete Scheduled Report',
          itemName: reportName,
          thisOccurrenceLabel: 'Delete existing occurrence only',
          thisOccurrenceDescription:
            'Delete this single scheduled report. Future occurrences will remain unchanged.',
          allFutureLabel: 'Delete all future occurrences',
          allFutureDescription: 'Delete this and all future occurrences of the scheduled report.',
        },
      },
    });

    const sub = modalRef.content?.continueClicked.subscribe((mode: RecurrenceScopeMode) => {
      sub?.unsubscribe();
      const toDelete =
        mode === 'all-future'
          ? occurrencesByInstance.flat()
          : occurrencesByInstance.map((group) => group[0]);
      this.deleteSchedReports(report, toDelete);
    });
  }

  /** Delete a set of SchedReport occurrences via schedReportMaint and report the outcome. */
  private deleteSchedReports(report: SidebarReportDetail, occurrences: SchedReport[]): void {
    // Keep index-aligned with `occurrences` (and therefore `response.Items`) — do NOT
    // filter, or a missing OID would shift subsequent indices and misattribute results.
    const oidsToDelete = occurrences.map((o) => o.OID ?? '');
    const payload: SchedReportMaintRequest = {
      MOption: 2,
      SchobjList: occurrences.map((occurrence) => ({ SchedReport: [occurrence] })),
    };

    this.scheduleReportingService.schedReportMaint(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        const successfulOids: string[] = [];
        let hasFailure = false;

        response?.Items?.forEach((item, index) => {
          if (item.Result?.MessageError || item.Result?.MessageWarning) {
            hasFailure = true;
          } else if (oidsToDelete[index]) {
            successfulOids.push(oidsToDelete[index]);
          }
        });

        const reportName = report.userReportName || report.reportName;
        if (!hasFailure && successfulOids.length > 0) {
          this.toastService.genericToast('Delete Success', `Report "${reportName}" deleted successfully`, 'success');
        } else if (hasFailure) {
          this.toastService.genericToast('Delete Failed', `Couldn't delete "${reportName}". Please try again`, 'error');
        }

        if (successfulOids.length > 0) {
          // Emit the successfully deleted OIDs so timeline/calendar can refresh.
          this.reportsDeleted.emit(successfulOids);

          // Remove the card from the sidebar if all of its instances were deleted.
          const remainingItems = report.items.filter((item) => !successfulOids.includes(item.oid));
          if (remainingItems.length === 0) {
            this.sidebarReports = this.sidebarReports.filter((r) => r.oid !== report.oid);
            this.rebuildMenuCache();
            this.recalculateTotalRecipientsCount();
            this.deleted.emit(report);
            if (this.sidebarReports.length === 0) {
              this.closeSidebar();
            }
          }
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete report occurrences:', err);
        const reportName = report.userReportName || report.reportName;
        this.toastService.genericToast('Delete Failed', `Couldn't delete "${reportName}". Please try again`, 'error');
      },
    });
  }

  private showDeleteConfirmation(report: SidebarReportDetail, oidsToDelete: string[]): void {
    const reportName = report?.reportName || report?.userReportName;
    const compiledDate = report.compiledLocalDate ?? report.scheduledStart;
    const reportDate = compiledDate
      ? new Date(compiledDate).toLocaleString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      : '';

    const recipientCount = oidsToDelete.length;
    const totalRecipientCount = report.items?.length || 0;
    const isDeletingAll = recipientCount === totalRecipientCount;

    let confirmationMessage: string;

    if (isDeletingAll) {
      // Deleting all recipients
      confirmationMessage = 'Are you sure you want to delete report instances for all recipients?';
    } else {
      // Deleting selected recipients (1 or more)
      confirmationMessage = 'Are you sure you want to delete report instances for the selected recipient(s)?';
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete Scheduled Report',
        message: `${confirmationMessage}<br><span class="sidebar-delete-label">Report Name :</span> ${reportName} &nbsp;&nbsp; <span class="sidebar-delete-label">Date :</span> ${reportDate}<br>This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    // Subscribe to THIS modal's onHidden event, not the global modalService.onHidden
    const subscription = this.messageRef.onHidden?.subscribe(() => {
      if (this.messageRef?.content?.value === 'Delete') {
        this.deleteMultipleReportInstances(report, oidsToDelete);
      }
      subscription.unsubscribe();
    });
  }

  private deleteMultipleReportInstances(report: SidebarReportDetail, oidsToDelete: string[]): void {
    // Create a map of OID to recipient name for tracking results
    const oidToRecipientMap = new Map<string, string>();
    oidsToDelete.forEach((oid) => {
      const item = report.items.find((i) => i.oid === oid);
      if (item) {
        oidToRecipientMap.set(oid, item.recipientName);
      }
    });

    // Build payload with all OIDs in a single request
    const payload: SchedReportMaintRequest = {
      MOption: 2,
      SchobjList: oidsToDelete.map((oid) => ({
        SchedReport: [
          {
            Compress: report.compress,
            LockID: report.lockID,
            OID: oid,
            ProcessingStarted: report.processingStarted ? this.formatApiDate(report.processingStarted) : null,
            RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
            ReportName: report.reportName,
            ReportStyle: report.reportStyle,
            ScheduledStart: this.formatApiDate(report.scheduledStart),
            UserReportName: report.userReportName || report.reportName,
            ReportGroupComplete: report.reportGroupComplete,
            IsSchedReportInFuture: report.isSchedReportInFuture,
          },
        ],
      })),
    };

    this.scheduleReportingService.schedReportMaint(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        // Track successful and failed deletions with recipient names
        const successfulRecipients: string[] = [];
        const failedRecipients: string[] = [];
        const successfulOids: string[] = [];
        const failedOids: string[] = [];

        response?.Items?.forEach((item, index) => {
          const oid = oidsToDelete[index];
          const recipientName = oidToRecipientMap.get(oid) || 'Unknown';

          if (item.Result?.MessageError || item.Result?.MessageWarning) {
            failedOids.push(oid);
            failedRecipients.push(recipientName);
          } else {
            successfulOids.push(oid);
            successfulRecipients.push(recipientName);
          }
        });

        // Update card and UI immediately for successful deletions
        if (successfulOids.length > 0) {
          // Emit the successfully deleted OIDs so timeline can refresh
          this.reportsDeleted.emit(successfulOids);

          // Remove card from sidebar if all instances deleted
          if (successfulOids.length === report.items.length) {
            this.sidebarReports = this.sidebarReports.filter((r) => r.oid !== report.oid);
            this.rebuildMenuCache();
            this.recalculateTotalRecipientsCount();
            this.deleted.emit(report);
            if (this.sidebarReports.length === 0) {
              this.closeSidebar();
            }
          } else {
            // Partial deletion - update card's items array (only remove successful ones)
            const updatedItems = report.items.filter((item) => !successfulOids.includes(item.oid));
            const updatedRecipientName = updatedItems.map((i) => i.recipientName).join(', ');

            // Find the report in the array by matching the report reference
            const reportIndex = this.sidebarReports.findIndex((r) => r === report);
            if (reportIndex !== -1) {
              // Update the report object in place
              this.sidebarReports[reportIndex] = {
                ...this.sidebarReports[reportIndex],
                items: updatedItems,
                recipientName: updatedRecipientName,
              };
              // Create new array reference to ensure change detection
              this.sidebarReports = [...this.sidebarReports];
              this.rebuildMenuCache();
              // Manually trigger change detection
              this.cdr.detectChanges();
            }

            // If the originally-clicked recipient was deleted, clear the selection
            if (
              this.activeRecipientName &&
              !updatedItems.find((item) => item.recipientName === this.activeRecipientName)
            ) {
              this.activeRecipientName = null;
              this.selectionCleared.emit();
            }

            this.recalculateTotalRecipientsCount();
          }
        }

        // Show appropriate toast messages based on results (after UI updates)
        // Check if this was a direct deletion (single recipient, no modal) or modal selection
        const wasDirectDeletion = oidsToDelete.length === 1 && report.items.length === 1;

        if (failedRecipients.length === 0 && successfulRecipients.length > 0) {
          // All succeeded
          if (wasDirectDeletion) {
            // Direct deletion of single recipient - show generic message without name
            this.toastService.genericToast('Delete Success', 'Report instance deleted successfully', 'success');
          } else {
            // Multiple recipients were available - show message with recipient names
            const instanceText = successfulRecipients.length > 1 ? 'instances' : 'instance';
            this.toastService.genericToast(
              'Delete Success',
              `Report ${instanceText} deleted successfully ${successfulRecipients.join(', ')}`,
              'success'
            );
          }
        } else {
          // Partial success/failure - show specific recipient names
          if (successfulRecipients.length > 0) {
            const instanceText = successfulRecipients.length > 1 ? 'instances' : 'instance';
            this.toastService.genericToast(
              'Delete Success',
              `Report ${instanceText} deleted successfully ${successfulRecipients.join(', ')}`,
              'success'
            );
          }

          if (failedRecipients.length > 0) {
            console.error('Some deletions failed:', failedRecipients);
            this.toastService.genericToast(
              'Delete Failed',
              `Couldn't delete ${failedRecipients.join(', ')}. Please try again`,
              'error'
            );
          }
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete report instances:', err);
        // Show all recipient names in error
        const allRecipientNames = oidsToDelete
          .map((oid) => oidToRecipientMap.get(oid))
          .filter(Boolean)
          .join(', ');
        this.toastService.genericToast(
          'Delete Failed',
          `Couldn't delete ${allRecipientNames}. Please try again`,
          'error'
        );
      },
    });
  }

  private deleteReport(report: SidebarReportDetail): void {
    const targetItem = this.activeRecipientName
      ? report.items.find((item) => item.recipientName === this.activeRecipientName)
      : report.items[0];
    const deleteOid = targetItem?.oid || report.oid;

    const payload: SchedReportMaintRequest = {
      MOption: 2,
      SchobjList: [
        {
          SchedReport: [
            {
              Compress: report.compress,
              LockID: report.lockID,
              OID: deleteOid,
              ProcessingStarted: this.formatApiDate(report.processingStarted),
              RecurrencePatternOID: Number(report.recurrencePatternOID) || 0,
              ReportName: report.reportName,
              ReportStyle: report.reportStyle,
              ScheduledStart: this.formatApiDate(report.scheduledStart),
              UserReportName: report.userReportName || report.reportName,
              ReportGroupComplete: report.reportGroupComplete,
              IsSchedReportInFuture: report.isSchedReportInFuture,
            },
          ],
        },
      ],
    };

    this.scheduleReportingService.schedReportMaint(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        // Emit the deleted OIDs so timeline can refresh
        this.reportsDeleted.emit([deleteOid]);

        const deletedReport = { ...report, oid: deleteOid };
        this.sidebarReports = this.sidebarReports.filter((r) => r !== report);
        this.rebuildMenuCache();
        this.recalculateTotalRecipientsCount();
        this.deleted.emit(deletedReport);
        this.toastService.genericToast('Delete Success', 'The report has been successfully deleted', 'success');
        if (this.sidebarReports.length === 0) {
          this.closeSidebar();
        }
      },
      error: (err: unknown) => {
        console.error('Failed to delete scheduled report:', err);
      },
    });
  }

  getStateForStorage(): SidebarStateSnapshot {
    return {
      showSidebar: this.showSidebar,
      sidebarDate: this.sidebarDate,
      viewMode: this.viewMode,
      activeRecipientName: this.activeRecipientName,
      filterRecipientName: this.lastFilterRecipientName,
      filterReportName: this.lastFilterReportName,
    };
  }

  restoreState(state: SidebarStateSnapshot | null, allReports: ReportItem[]): void {
    if (!state || !state.showSidebar || !state.sidebarDate) return;
    const date = new Date(state.sidebarDate);
    this.viewMode = state.viewMode;
    this.openSidebar(date, allReports, state.filterRecipientName, state.filterReportName);

    // Ensure sidebar UI is visible even if filtering initially returns empty
    if (this.sidebarReports.length > 0) {
      this.showSidebar = true;
      document.body.classList.add('timeline-sidebar-open');
      this.sidebarCommentsService.setScheduleSidebarStatus(true);
      this.cdr.markForCheck();
    }
  }

  getSidebarDateLabel(): string {
    if (!this.sidebarDate) return '';
    if (this.viewMode === 'quarter') {
      const weekEnd = new Date(this.sidebarDate);
      weekEnd.setDate(weekEnd.getDate() + 6);
      return `${this.sidebarDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return this.sidebarDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  formatRecipientNames(names: string | undefined): string {
    if (!names) return '';
    return names.replace(/,(?! )/g, ', ');
  }

  private formatApiDate(d: Date | null): string {
    if (!d) return '';
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const year = d.getFullYear();
    const hours = d.getHours();
    const minutes = d.getMinutes();
    const isPm = hours >= 12;
    const h12 = hours % 12 || 12;
    return `${month}/${day}/${year},${h12}:${String(minutes).padStart(2, '0')} ${isPm ? 'PM' : 'AM'}`;
  }

  private getMonday(date: Date): Date {
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.getFullYear(), date.getMonth(), diff);
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  }

  /**
   * Build one sidebar card per report instance — no merging by recipient.
   * Keeping cards 1:1 with reports guarantees the delete API always has the
   * correct OID, and works identically across timeline and calendar views.
   */
  private recalculateTotalRecipientsCount(): void {
    // Get unique recipient names across all sidebar reports (single pass)
    this.totalRecipientsCount = new Set(
      this.sidebarReports.flatMap((r) => r.items?.map((i) => i.recipientName) ?? []).filter(Boolean)
    ).size;
  }

  private groupReportsByName(reports: ReportItem[]): SidebarReportDetail[] {
    const grouped = new Map<string, SidebarReportDetail>();
    for (const r of reports) {
      const compiledKey = Math.floor(r.scheduledStart.getTime() / 60000);
      const serverKey = r.processingStarted ? Math.floor(r.processingStarted.getTime() / 60000) : 0;
      const key = `${r.userReportName || r.reportName}|${r.reportType}|${compiledKey}|${serverKey}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.items.push({ oid: r.oid, recipientName: r.recipientName });
        if (!existing.recipientName.includes(r.recipientName)) {
          existing.recipientName += '   ' + r.recipientName;
        }
      } else {
        grouped.set(key, {
          oid: r.oid,
          items: [{ oid: r.oid, recipientName: r.recipientName }],
          reportName: r.reportName,
          userReportName: r.userReportName,
          recipientName: r.recipientName,
          recipientOID: r.recipientOID,
          scheduledStart: r.scheduledStart,
          processingStarted: r.processingStarted,
          compiledServerDate: r.compiledServerDate,
          compiledLocalDate: r.compiledLocalDate,
          reportType: r.reportType,
          recurrencePatternOID: r.recurrencePatternOID,
          reportStyle: r.reportStyle,
          compress: r.compress,
          lockID: r.lockID,
          reportGroupComplete: r.reportGroupComplete,
          reportGroupIdentifier: r.reportGroupIdentifier,
          isSchedReportInFuture: r.isSchedReportInFuture,
          resultDataFile: r.resultDataFile,
        });
      }
    }
    return Array.from(grouped.values());
  }
}
