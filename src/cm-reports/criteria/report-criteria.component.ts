import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackReportParameter, ReporTrackWebReport } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportSelectComponent } from '../select/reportselect.component';

/** component declarion for Episode Select Component */
@Component({
  selector: 'cm-report-criteria',
  templateUrl: './report-criteria.component.html',
  styleUrls: ['./report-criteria.component.scss'],
})
export class ReportCriteriaComponent implements OnInit {
  // Web Report Name
  public reportName: string;
  // Existing Web Report if passed in via reportselect component
  public existingReport: ReporTrackWebReport;
  // Array of ReporTrackReportParameters (passed from reportselect component when launching modal)
  public parameters: Array<ReporTrackReportParameter>;
  // Array of DATA parameters
  public dataParameters: Array<ReporTrackReportParameter>;
  // Array of INDICATOR parameters
  public indParameters: Array<ReporTrackReportParameter>;

  constructor(
    private modalRef: BsModalRef,
    private router: Router,
    protected helpService: HelpService,
    public modalService: BsModalService
  ) {}

  /** initialize the form */
  ngOnInit(): void {
    this.reportName = this.existingReport?.Name;
    // Separate DATA parameters from INDICATOR parameters for displaying on separate tabs
    this.dataParameters = this.parameters.filter((p) => p.ParameterType === 'Data');
    this.indParameters = this.parameters.filter((p) => p.ParameterType === 'Indicator');
  }

  /** Opens web report viewer */
  public openReportViewer(): void {
    this.modalRef.hide();

    // TO DO: Determine how to properly define non-mandatory parameters where no input entered
    //  If no entry is provided it should be treated like REMOVING the criteria
    //  However, first attempts at simply deleting the parameter caused viewer to err

    // Launch Report Viewer
    this.router.navigate([`/reports/viewer/${this.existingReport.OID}`], {
      state: { parameters: this.parameters },
    });
  }

  /**  closes the form without saving and direct user back to report selection  */
  public close(): void {
    this.modalRef.hide();
    const modalOptions = Utilities.getModalOptions<ReportSelectComponent>({ readonly: true }, 'select-report-modal');
    this.modalService.show(ReportSelectComponent, modalOptions);
  }

  /**
   * Loads Help Documentation
   */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
