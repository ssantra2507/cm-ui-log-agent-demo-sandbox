import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { OpenComponent, PillParameter } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { ScheduledReportsState } from 'src/cm-model/scheduled-reports';
import { closePillEventData, OpenitemsService } from 'src/cm-services/app/openitems.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';
import { SidebarReportDetail } from 'src/cm-model/scheduled-reports';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ScheduledReportTabComponent } from '../scheduled-report-tab/scheduled-report-tab.component';
import { EditScheduleSidebarComponent, EditScheduleData } from '../scheduled-report-tab/edit-schedule-sidebar/edit-schedule-sidebar.component';

export interface ScheduledReportMaintenancePillState extends PillEntity {
  functionCode: string;
  scheduledReports?: ScheduledReportsState | null;
  editSidebarOpen?: boolean;
  editSidebarData?: EditScheduleData | null;
  editComponentState?: ScheduleReportState | null;
}

@Component({
  selector: 'cm-scheduled-report-maintenance',
  standalone: true,
  imports: [CommonModule, CmCoreModule, ScheduledReportTabComponent, EditScheduleSidebarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './scheduled-report-maintenance.component.html',
  styleUrl: './scheduled-report-maintenance.component.scss',
})
export class ScheduledReportMaintenanceComponent
  extends OpenComponent<ScheduledReportMaintenancePillState>
  implements OnInit, OnDestroy
{
  @ViewChild('scheduledReportTab') scheduledReportTab?: ScheduledReportTabComponent;
  @ViewChild('editSidebar') editSidebar?: EditScheduleSidebarComponent;

  private route = inject(ActivatedRoute);
  private helpService = inject(HelpService);
  private sidebarService = inject(SidebarCommentsService);
  private patientService = inject(PatientService);
  private scheduledReportService = inject(ScheduledReportService);

  functionCode = signal<string>('');
  showEditSidebar = signal(false);
  editSidebarData = signal<EditScheduleData | null>(null);
  editRestoredState = signal<ScheduleReportState | null>(null);
  private cachedScheduledReportsState: ScheduledReportsState | null = null;
  private restoreTimerId: ReturnType<typeof setTimeout> | null = null;

  maintenanceDateRangeOptions: ISymplDropdownOption[] = [
    { key: 'Next 7 days', text: 'Next 7 days' },
    { key: 'Next 15 days', text: 'Next 15 days' },
    { key: 'Next 30 days', text: 'Next 30 days' },
    { key: 'Next 90 days', text: 'Next 90 days' },
    { key: 'Next 6 months', text: 'Next 6 months' },
    { key: 'Next year', text: 'Next year' },
    { key: 'Custom range', text: 'Custom range' },
  ];

  constructor(
    protected openItemsService: OpenitemsService,
    protected modalService: BsModalService,
    protected router: Router
  ) {
    super(openItemsService, modalService, router);
  }

  ngOnInit(): void {
    this.functionCode.set(this.route.snapshot.params.FunctionCode || MidasFunctions.RSMAI);
    this.initializePill();
    this.patientService.clearPatient();
    this.subSink.sink = this.sidebarService.scheduleCloseRequest$.subscribe(() => {
      if (this.showEditSidebar()) {
        this.closeEditSidebar();
      }
    });
  }

  private initializePill(): void {
    const pillParams: PillParameter = {
      Name: 'Scheduled Report Maintenance',
      Description: '',
      Route: `/reporting/scheduled-report-maintenance/${this.functionCode()}`,
      componentKey: this.functionCode(),
    };
    const foundPill = this.getOrInitializePill(pillParams);

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.assignDataFromStorage(storedData);
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.closePill();
      }
    });
  }

  private closePill(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  private assignDataFromStorage(data: ScheduledReportMaintenancePillState): void {
    if (data?.functionCode) {
      this.functionCode.set(data.functionCode);
    }
    if (data?.scheduledReports) {
      this.cachedScheduledReportsState = data.scheduledReports;
      this.restoreTimerId = setTimeout(() => {
        this.restoreTimerId = null;
        this.scheduledReportTab?.restoreState(this.cachedScheduledReportsState);
      });
    }
    if (data?.editSidebarOpen && data?.editSidebarData) {
      this.editSidebarData.set(data.editSidebarData);
      this.editRestoredState.set(data.editComponentState ?? null);
      this.showEditSidebar.set(true);
    }
  }

  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('Scheduled_Report_Maintenance');
  }

  onEditReport(event: { report: SidebarReportDetail; editMode: RecurrenceScopeMode; recurrenceData: RecurrencePatternDefn | null; recipientList: RecipientDetail[]; selectedOids: string[] }): void {
    // Clear any stored state so fresh API data always patches when opening a new edit
    this.editRestoredState.set(null);
    this.editSidebarData.set({ report: event.report, editMode: event.editMode, recurrenceData: event.recurrenceData, recipientList: event.recipientList, selectedOids: event.selectedOids });
    this.showEditSidebar.set(true);
    this.sidebarService.setScheduleSidebarStatus(true);
  }

  closeEditSidebar(): void {
    const lockID = this.editSidebarData()?.report.lockID ?? 0;
    this.scheduledReportService.releaseLock(lockID);
    this.editSidebarData.set(null);
    this.editRestoredState.set(null);
    this.showEditSidebar.set(false);
    this.sidebarService.setScheduleSidebarStatus(false);
  }

  onEditSaved(): void {
    this.scheduledReportTab?.reloadAfterEdit();
  }

  onScheduledReportsStateChanged(state: ScheduledReportsState): void {
    this.cachedScheduledReportsState = state;
  }

  override ngOnDestroy(): void {
    if (this.restoreTimerId !== null) {
      clearTimeout(this.restoreTimerId);
      this.restoreTimerId = null;
    }
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): ScheduledReportMaintenancePillState {
    const tabState = this.scheduledReportTab && typeof this.scheduledReportTab.getStateForStorage === 'function'
      ? this.scheduledReportTab.getStateForStorage()
      : null;
    return {
      functionCode: this.functionCode(),
      scheduledReports: tabState ?? this.cachedScheduledReportsState,
      editSidebarOpen: this.showEditSidebar(),
      editSidebarData: this.editSidebarData(),
      editComponentState: this.editSidebar?.getScheduleComponentState() ?? this.editRestoredState(),
    };
  }
}
