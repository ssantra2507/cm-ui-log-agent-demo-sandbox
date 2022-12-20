import { Component, OnInit, AfterViewInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Listbox } from 'primeng/listbox';
import { ReporTrackWebReport, ReportsService } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportCriteriaComponent } from '../criteria/report-criteria.component';
import { ReportDefinitionComponent } from '../definition/report-definition.component';

/** component declarion for Episode Select Component */
@Component({
  selector: 'cm-reports-select',
  templateUrl: './reportselect.component.html',
  styleUrls: ['./reportselect.component.scss'],
})

/** Episode Select Component - a modal form which is used to select an episode for a patient event. */
export class ReportSelectComponent implements OnInit, AfterViewInit {
  // Listbox HTML Element
  @ViewChild('listbox') public listbox: Listbox;
  // Report selected from list
  public selectedReport: ReporTrackWebReport;
  // Array of ReporTrackWebReports
  public reports: Array<ReporTrackWebReport>;
  // Boolean determining if modal is in Manage Reports (false) or Run Report (true) view
  public readonly: boolean = true;
  // Boolean to filter report list by Web Report's IsSystem value
  public includeSystem: boolean = true;

  /** handle for modal panel */
  messageRef: BsModalRef;

  /** class constructor
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param router - Router used for navigation and/or accessing navigation URL
   * @param helpService is the instance of Help Service.
   * @param reportService is the instance of Report Service.
   */
  constructor(
    private modalRef: BsModalRef,
    private router: Router,
    protected helpService: HelpService,
    private reportService: ReportsService,
    public modalService: BsModalService
  ) {}

  /** initialize the form */
  async ngOnInit() {
    // Initialize 'includeSystem' filter to that of 'readonly' (note: this value can change within 'Run Report' view only)
    this.includeSystem = this.readonly;
    // Get list of web reports (based on user permissions)
    let response = await this.reportService.getWebReportList(this.includeSystem, true).toPromise();
    this.reports = response?.WebReports;
  }

  ngAfterViewInit() {
    window.setTimeout(() => {
      const element = this.listbox?.el?.nativeElement?.getElementsByClassName('p-listbox-filter');
      element[0]?.focus();
    }, 10);
  }

  public close(): void {
    this.modalRef.hide();
  }

  /** Toggles Filter for IsSystem Reports */
  async toggleIncludeSystem() {
    this.includeSystem = !this.includeSystem;
    // Update existing list of reports (based on user permissions)
    let response = await this.reportService.getWebReportList(this.includeSystem, true).toPromise();
    this.reports = response?.WebReports;
    // Update 'options' data source for DOM
    this.reports = [...this.reports];
    // Remove current selected report, if applicable
    if (this.selectedReport?.IsSystem) {
      this.selectedReport = null;
    }
  }

  /** Opens web report viewer
   *  @param existingReport is the selected rerport, if applicable.
   */
  public openReportViewer(existingReport: ReporTrackWebReport): void {
    this.modalRef.hide();
    // Get ReporTrack Report Selection Criteria
    this.reportService.getReporTrackReport(this.selectedReport.ReporTrackName).subscribe((response) => {
      // If any Parameters Prompt for Value, Launch Selection Criteria Modal
      if (response.Parameters?.findIndex((p) => p.PromptForValues) > -1) {
        const modalOptions = Utilities.getModalOptions<ReportCriteriaComponent>(
          { existingReport, parameters: response.Parameters },
          'select-report-modal'
        );
        this.modalService.show(ReportCriteriaComponent, modalOptions);
      } else {
        // Otherewise, launch viewer
        this.router.navigate([`/reports/viewer/${this.selectedReport.OID}`], {
          state: { parameters: response.Parameters },
        });
      }
    });
  }

  /** Launches Report Definition modal in either new or edit mode
   *  @param existingReport is the selected rerport, if applicable.
   */
  public reportDefinition(existingReport: ReporTrackWebReport): void {
    this.modalRef.hide();
    const modalOptions = Utilities.getModalOptions<ReportDefinitionComponent>(
      { reports: this.reports, existingReport },
      'report-definition-modal'
    );
    this.modalService.show(ReportDefinitionComponent, modalOptions);
  }

  /** Launches Delete Report modal */
  public deleteReport(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Delete',
        message: 'You are about to delete this report.<br/>Confirm this action.',
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        responseButtons: [{ text: 'Delete', value: 'Delete' }],
        cancelstyle: 'btn-light',
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.formsaved) {
          if (this.messageRef.content.value === 'Delete') {
            // Delete Web Report
            this.reportService.deleteWebReport(this.selectedReport.OID).subscribe((response) => {
              if (response) {
                // Remove from local list
                this.reports.splice(
                  this.reports.findIndex((r) => r.Name === this.selectedReport.Name),
                  1
                );
                // Update 'options' data source for DOM
                this.reports = [...this.reports];
                // Remove selection flag
                this.selectedReport = null;
              }
            });
          }
        }
      }
    });
  }

  /** Launches Schedule Report modal - FUTURE USER STORY */
  public scheduleReport(): void {
    console.log('Schedule: ' + this.selectedReport.OID);
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
