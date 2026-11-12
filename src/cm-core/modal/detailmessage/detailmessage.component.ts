import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CoreService } from 'src/cm-services/core/core.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DictTerm } from 'projects/cm-midas-api';
import { QMService } from 'src/cm-services/public-api';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';

/** class declarator for DetailMessageComponent */
@Component({
  standalone: false,
  selector: 'cm-core-detailmessage',
  templateUrl: './detailmessage.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./detailmessage.component.scss'],
})

/** class declarator for DetailMessageComponent */
export class DetailMessageComponent extends CleanUpComponent implements OnInit {
  /** the title of the form */
  title = 'Form Title';
  /** the sub title */
  subTitle = '';
  /** detailText is the text that shows in the modal dialog */
  detailText = '';
  /** dictionaryEntry is the dictionary entry to pull entry info for, if this is used for text that requires a dictionary lookup. */
  dictionaryEntry: DictTerm = null;
  /** patientOID is the patient OID if required for this modal */
  patientOID: number;
  /** purpose defines the purpose of this detail message modal */
  purpose: string;
  /** this represents the OID of surgical procedure */
  public iSurgOID: number;
  public formclosed = null;
  public showHelpButton = true;
  public helpTopic = '';
  /** constructor method for the message dialog
   * @param modalRef is the NGX Bootstrap Modal dialog object
   * @param coreService is the core service for the Care Management application
   * @param qmService is the instance of QM Service
   * @param helpService is the instance of Help Service.
   */
  constructor(
    public modalRef: BsModalRef,
    private coreService: CoreService,
    private helpService: HelpService,
    private qmService: QMService
  ) {
    super();
  }

  /** ngOnInit method for DetailMessageComponent */
  ngOnInit() {
    if (this.purpose === 'Payer') {
      this.loadPayerInformation();
    }

    if (this.purpose === 'ProcedureCriteria') {
      this.loadProcedureInformation();
    }
  }

  /** loadPayerInformation is called when detail message is being used to display payer information, to gather data from server */
  private loadPayerInformation(): void {
    if (!this.dictionaryEntry) {
      this.detailText = 'Failed to load payer information.';
    } else {
      this.title = 'Payer Info for ' + this.dictionaryEntry.Name;
      this.subSink.sink = this.coreService.loadPayerRequirement(this.patientOID, this.dictionaryEntry.OID).subscribe(
        (response) => {
          if (response?.Requirements) {
            this.detailText = response.Requirements;
          }
        },
        () => (this.detailText = 'Failed to load payer information.')
      );
    }
  }

  /** loadProcedureInformation is called when the detail message is being used to display procedure inforamtion */
  private loadProcedureInformation(): void {
    if (this.qmService?.isSurgeOID) {
      this.title = 'Procedure Criteria';
      this.subSink.sink = this.qmService.getAppropCriteria(this.iSurgOID).subscribe(
        (response) => {
          if (response) {
            this.detailText = response;
          }
        },
        () => (this.detailText = 'Failed to load procedure information.')
      );
    }
  }

  /** close - closes the form without saving  */
  close() {
    this.modalRef.hide();
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument(this.helpTopic);
  }
}
