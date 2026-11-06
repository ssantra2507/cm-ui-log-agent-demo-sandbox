import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { AuthenticationService, WorklistService } from 'src/cm-services/public-api';
import { MidasUser } from 'src/cm-model/public-api';
import { isEmpty } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { SmarTrackWorklistAdmission } from 'projects/cm-midas-api';

type col = { field: string; header: string; height: number; class?: string };

/** component declarator for the readmissionhistory component */
@Component({
  standalone: false,
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'readmissionhistory',
  templateUrl: './readmissionhistory.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./readmissionhistory.component.scss'],
})

/** Export class for Readmission component */
export class ReadmissionhistoryComponent implements OnInit {
  /** the title of the page */
  title = 'Readmission History - ';
  /** shown indicates if the form is shown or hidden. */
  shown = false;
  /** encounter from Worklist */
  encounterOID: number;
  /** patient from Worklist */
  patientOID: number;
  /** patient name from Worklist */
  patientName: string;
  /** Message if no Admission History records found */
  admissionHistoryloaderror: string;
  /** object containing user information and preferences */
  midasUser: MidasUser;
  /** admission history object */
  admissions: SmarTrackWorklistAdmission[];
  /** columns array descriptor for ngprime table */
  cols: col[];
  /** frozen columns array descriptor for ngprime table */
  frozenCols: col[];
  /** Flag used to expand td with overflow content */
  viewDiagnosis = false;
  /** allowing function access from template */
  isEmpty = isEmpty;

  /** Constructor for current instance
   * @param modalRef - BSModalRef is the reference to the bootstrap modal object to access data from inside the component
   * @param authenticationService - AuthenticationService is used to handle authentication management and REST calls
   * @param worklistService - WorklistService is the Worklist Service used to access worklist related REST calls
   * @param helpService is the instance of Help Service.
   */

  constructor(
    public modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private worklistService: WorklistService,
    protected helpService: HelpService
  ) {}

  /** ngOnInit - Initialize current instance */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.title = this.title + this.patientName;
    this.getAdmissionHistory();
    const tdHeight = 30;
    const tdClass = 'admissionHistoryTD';
    this.cols = [
      { field: 'AdmitDate', header: 'Admit Date', height: tdHeight, class: tdClass },
      { field: 'Facility', header: 'Facility', height: tdHeight, class: tdClass },
      { field: 'DischargeDate', header: 'Discharge Date', height: tdHeight, class: tdClass },
      { field: 'LengthOfStay', header: 'Length of Stay', height: tdHeight, class: tdClass },
      { field: 'EncounterType', header: 'Encounter Type', height: tdHeight, class: tdClass },
      { field: 'PrincipalPayer', header: 'Principal Payer', height: tdHeight, class: tdClass },
      { field: 'AttendingPhysician', header: 'Attending Physician', height: tdHeight, class: tdClass },
      { field: 'DischargeDisposition', header: 'Discharge Disposition', height: tdHeight, class: tdClass },
      { field: 'PrincipalDiagnosis', header: 'Principal Diagnosis', height: tdHeight, class: tdClass },
      { field: 'PrincipalProcedure', header: 'Principal Procedure', height: tdHeight, class: tdClass },
      { field: 'FederalDRG', header: 'Federal DRG', height: tdHeight, class: tdClass },
    ];
    this.frozenCols = [{ field: '', header: '', height: tdHeight }];
  }

  /** closes the form */
  close() {
    this.shown = false;
    this.modalRef.hide();
  }

  /** Load Admission History
   * @return reference to http service for obtaining worklist
   */
  getAdmissionHistory() {
    if (!this.midasUser) {
      return false;
    }
    return this.worklistService.getAdmissionHistory(this.patientOID, this.encounterOID).subscribe(
      (admissions) => {
        if (admissions) {
          this.admissions = admissions.Admissions;
        } else {
          this.admissionHistoryloaderror = 'No Admission History found.';
        }
      },
      (err) => console.log(err)
    );
  }

  /** Get Worklist Height
   * @return height of worklist area
   */
  getWorklistHeight() {
    // return document.querySelector('.PrincipalDiagnosis').clientHeight;
    return '30px';
  }

  /** resetViewDiagnosis - expands a TD to show overflow content
   * if td doesn't have overflow - no visual action is shown
   * it resets only the current row
   * it also expands associated frozen headers/<th>
   * it obtains the new height of the clicked TD and set it up to the associated TH -
   * uses a timeout to wait for dom changes to be triggered
   * @param $event event that triggered clicked
   * @param rowIndex row that was clicked
   */
  resetViewDiagnosis($event, rowIndex) {
    this.cols[rowIndex].height = 30;
    if (this.cols[rowIndex].class === 'admissionHistoryTD') {
      this.cols[rowIndex].class = 'viewAdmissionHistoryTD';
    } else {
      this.cols[rowIndex].class = 'admissionHistoryTD';
    }
    // this.viewDiagnosis = !this.viewDiagnosis;

    setTimeout(() => {
      // let offsetHeight = $event.target.clientHeight;
      let offsetHeight = $event.target.offsetHeight; // Height + padding with borders

      // element height plus margin-top/bottom
      const compStyle = window.getComputedStyle($event.target);
      offsetHeight += parseInt(compStyle.getPropertyValue('margin-top'), 10);
      offsetHeight += parseInt(compStyle.getPropertyValue('margin-bottom'), 10);
      this.cols[rowIndex].height = offsetHeight;
    }, 50);
  }

  /** setDash - If a field is empty return a "-"
   * @param fieldValue value to check
   */
  setDash(fieldValue: string) {
    if (this.isEmpty(fieldValue)) {
      return '-';
    } else {
      return fieldValue;
    }
  }

  /** getFieldLength - If a field is empty return a "-"
   * @param fieldValue value to check
   */
  getFieldLength(fieldValue: string) {
    if (this.isEmpty(fieldValue)) {
      return 0;
    } else {
      return fieldValue.length;
    }
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Worklist_SmartTrackWorklist');
  }
}
