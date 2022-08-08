import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, ReporTrackWebReport, ReportsService } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportSelectComponent } from '../select/reportselect.component';

/** component declarion for Episode Select Component */
@Component({
  selector: 'cm-report-definition',
  templateUrl: './report-definition.component.html',
  styleUrls: ['./report-definition.component.scss'],
})
export class ReportDefinitionComponent implements OnInit {
  // ReportTrack Report
  public reporTrackReport: DictTerm;
  // Web Report Name
  public reportName: string;
  // Array of ReporTrackWebReports (passed from reportselect component when launching modal)
  public reports: Array<ReporTrackWebReport>;
  // Existing Web Report if passed in via reportselect component
  public existingReport: ReporTrackWebReport;
  // Boolean flag identifying if modal is creating a new report or editing existing
  public editMode: Boolean = false;

  constructor(
    private modalRef: BsModalRef,
    private router: Router,
    protected helpService: HelpService,
    private reportService: ReportsService,
    public modalService: BsModalService
  ) {}

  /** initialize the form */
  async ngOnInit(): Promise<void> {
    if (this.existingReport) {
      this.editMode = true;
      this.reportName = this.existingReport.Name;
      this.reportService.getReporTrackReport(this.existingReport.ReporTrackName).subscribe((response) => {
        this.reporTrackReport = response;
      });
    }
    await this.reportService.initReporTrack().toPromise();
  }

  /**  closes the form without saving and direct user back to report selection  */
  public close(): void {
    this.modalRef.hide();
    const modalOptions = Utilities.getModalOptions<ReportSelectComponent>({ readonly: false }, 'select-report-modal');
    this.modalService.show(ReportSelectComponent, modalOptions);
  }

  /** isReportNameValid checks if ReportName duplicates any other Web Report Name
   *  @returns Boolean representing if report name is valid
   */
  public isReportNameValid(): Boolean {
    let valid = true;
    const report: ReporTrackWebReport = this.reports.find(
      (r) => r.Name.toUpperCase() === this.reportName?.toUpperCase()
    );
    // If a report with same name is in list
    if (report) {
      // If an existing report is being edited
      if (this.editMode) {
        // Exclude existing report name from validation
        valid = report?.Name.toUpperCase() === this.existingReport?.Name.toUpperCase() ? true : false;
      } else {
        // Otherwise, this is a NEW report
        valid = false;
      }
    }
    return valid;
  }

  /** openReportDesigner saves new Web Report to database (if applicable) and directs user to report designer*/
  public async openReportDesigner(): Promise<void> {
    this.modalRef.hide();
    //Save new web report, if applicable
    if (!this.editMode) {
      const webReport: ReporTrackWebReport = { Name: this.reportName, ReporTrackName: this.reporTrackReport.Name };
      const OID = await this.reportService.setWebReport(webReport).toPromise();
      //Launch designer
      this.router.navigate([`/reports/designer/${OID}`]);
    } else {
      //Launch designer
      this.router.navigate([`/reports/designer/${this.existingReport.OID}`]);
    }
  }

  /** Save Existing Report */
  public saveReport(): void {
    this.modalRef.hide();
    this.reportService.renameWebReport(this.existingReport.OID, this.reportName).subscribe();
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
