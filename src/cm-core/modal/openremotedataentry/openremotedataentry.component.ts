import { Component, OnInit, ViewChild } from '@angular/core';
import { NgModel } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { PatLUResultsPatient } from 'projects/cm-midas-api';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { FocusService } from 'src/cm-services/core/focus.service';
import {
  AuthenticationService,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { Navigation } from '../../classes/navigation';
import { Utilities } from '../../classes/utilities';

/**
 * Focus Lookup component represents the page that comes up from the top level menu and allows the user to search for
 * a focus study.  This will allow bringing up module forms.
 */
@Component({
  selector: 'cm-core-openremotedataentry',
  templateUrl: './openremotedataentry.component.html',
  styleUrls: ['./openremotedataentry.component.scss'],
})
/**
 * FocuslookupComponent serves as the main class for the Focus Lookup Component.
 */
export class remotedataentrylookupComponent extends CleanUpComponent implements OnInit {
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** the title of the form */
  title = '';
  closeFormRef: BsModalRef;
  /** selectedPatient - When coming to focus lookup from worklist, a patient may be selected */
  selectedPatient: PatLUResultsPatient;
  /** selectedPatientText - When coming to focus lookup from worklist, text to show. */
  selectedPatientText: string;
  /** UI Function Code (CM Focus combines multiple database Function Codes in new UI) */
  uiFunctionCode: string;
  /** User Focus Permissions */
  userFocusPermissions: string = '';
  /** isInquiry Determines whether or not the loaded form is in inquiry mode */
  isInquiry = false;
  /** selectedEncounter - When coming to focus lookup from worklist, an encounter may be selected */
  selectedEncounter: {};
  //flag to save the record
  saveRemoteData = true;
  /** used for patient or non-patient radio buttons */
  formtype = 'Patient';
  /** used for identifying if this function is encounter level or patient level */
  formLevel: 'Patient' | 'Encounter' = 'Patient';
  /** show new non patient entry */
  showNewNonPatientEntry = true;
  /** flag to show add to patient type buttons */
  showAddToPatientTypeButtons = true;
  /** flag to show new patient button */
  showButtonNewPatient = false;
  /** flag to show new encounter button */
  showButtonNewEncounter = false;
  /**  Facility: Used as a search parameter  */
  focus = '';
  /**  Focus ID: Used as a search parameter  */
  focusId = '';
  /** nv - navigation Variable for navigating to other features */
  nv: Navigation;
  /** Parameters to pass though navigation */
  navParams = {};
  /** Boolean going to form */
  addRemoteDataEntryButton = false;
  /** FocusType - A string indicating whether this is an encounter or patient focus selection */
  focusType = '';
  cmFunction: CMFunction;

  /** class constructor
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param patientservice - Patient Service
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param toastr - Toaster Service
   * @param router - Router
   * @param modalService - Modal Service
   * @param openitemsService - Open Items Service
   * @param helpService is the instance of Help Service
   * @param coreService - Core Service for Focus Lookup
   * @param loaderService is the instance of Loader Service
   */
  constructor(
    public modalRef: BsModalRef,
    private toastr: ToastrService,
    private router: Router,
    private patientservice: PatientService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private focusService: FocusService,
    private coreService: CoreService,
    private encounterService: EncounterService,
    protected helpService: HelpService
  ) {
    super();
    this.nv = new Navigation(
      this.toastr,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
  }

  /** ngOnInit - initializes the form   */
  ngOnInit(): void {
    const user = this.authservice.getUser();
    switch (this.cmFunction.FunctionCode) {
      case 'RDEDR':
        this.title = 'Risk Remote Data Entry Definition';
        break;
      case 'RDEDP':
        this.title = 'Pat Rel Remote Data Entry Definition';
        break;
      case 'RDEEHE':
        this.title = 'Employee Health Remote Data Entry Definition';
        break;
      case 'RDEP': {
        this.title = 'Remote Data Entry Parameter';
        break;
      }
    }
    /* The below line of code is added to the userFocusPermissions which is a FilterParameter to the Focus
       Dictionary FocusCriteriaDefn_27.This will filter out the Focus lookups by User Security permissions */
    this.userFocusPermissions = `${this.userFocusPermissions}^${user.OID}`;
  }

  /**  close - closes the modal  */
  close() {
    if (this.addRemoteDataEntryButton === true) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: 'Would you like to save your latest changes before closing this form?',
          icon: MessageIcon.warning,
          cancelbuttontext: 'Cancel',
          responseButtons: [
            { text: 'YES', value: 'Save' },
            { text: 'NO', value: 'Discard' },
          ],
        },
        'message-dialog'
      );
      this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
      const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
        if (this.closeFormRef.content.formclosed) {
          finishedSubscriber.unsubscribe();
          if (this.closeFormRef.content.value === 'Save') {
            this.modalRef.hide();
          }
          if (this.closeFormRef.content.value === 'Discard') {
            this.modalRef.hide();
          }
        }
      });
    } else {
      this.modalRef.hide();
    }
  }
  /**Add new data */
  addRemoteData() {
    this.addRemoteDataEntryButton = true;
    this.focus = '';
  }

  /**On Input keystroke  */
  enterinputValue(event) {
    if (event.length !== 0 && this.addRemoteDataEntryButton === true) {
      this.saveRemoteData = false;
    } else {
      this.saveRemoteData = true;
    }
  }

  /**Save the data */
  saveRemotedataentry() {
    if (this.focus.includes('^') || this.focus.includes('~')) {
      this.toastr.warning('Enter the valid character.', '', { positionClass: 'toast-top-center' });
    } else {
      this.toastr.success('Successfully saved.', '', { positionClass: 'toast-top-center' });
      this.modalRef.hide();
    }
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
