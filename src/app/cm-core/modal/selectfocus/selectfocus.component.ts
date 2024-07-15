import { Component, OnInit, ViewChild } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { HelpService } from 'src/app/cm-help/service/help.service';
import {
  DictTerm,
  EpisodeLUResults,
  PatLUResultsEncounter,
  PatLUResultsPatient,
  UserFormForm,
} from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, LockingService } from 'src/app/cm-services/public-api';
import { CleanUpComponent } from 'src/app/cm-core/classes/clean-up-component';
import { fieldMarkupText } from '../../classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../message/message.component';

type InitParams = {
  PatientOID: number;
  EncounterOID: number;
  FormOID: number;
  EpisodeOID: number;
  ProviderOID: number;
  OrganizationOID: number;
  WorkID: number;
  InquiryMode: boolean;
};

type FormResult = { initParams: InitParams; initResponse: UserFormForm };

/**
 * Select Focus component represents the page that comes up from the top level menu and allows the user to search for
 * a focus study.  This will allow bringing up module forms.
 */
@Component({
  selector: 'cm-core-selectfocus',
  templateUrl: './selectfocus.component.html',
  styleUrls: ['./selectfocus.component.scss'],
})
export class SelectfocusComponent extends CleanUpComponent implements OnInit {
  /** object containing message panel */
  messageRef: BsModalRef;
  /** the title of the modal */
  modalTitle = 'Select Focus';
  /** the title of the select box */
  selectTitle = 'Open an existing Focus';
  /** functioncode */
  functioncode = '';
  /** focusDefn is the focus definition if coming in from a Focus lookup or favorite. */
  focusDefn: DictTerm;
  /** selectedPatient is the patient selected in the Patient Lookup */
  selectedPatient: PatLUResultsPatient;
  /** selectedEncounter is the encounter selected in the Patient Lookup */
  selectedEncounter: PatLUResultsEncounter;
  /** Encounter */
  encounterStartDate = '';
  /** hasCurrentFocuses */
  hasCurrentFocuses = false;
  /** focusColumnHeaders */
  focusColumnHeaders = ['ID', 'Date', 'Type', 'Focus', 'Completed'];
  /** selectedFocus */
  selectedFocus;
  /** TitleText */
  titleText = '';
  /** focusResults */
  focusResults: EpisodeLUResults;
  /** Column Width Percentages */
  columnWidthPercentages: string[];
  /** loading */
  loading = false;
  /** encounter from search result */
  encounterOID: number = 0;
  /** patient from search result */
  patientOID: number = null;
  /** episode from search result */
  episodeOID = '';
  /** selected non-patient name is used for opening pages using this variable */
  nonpatientName = '';
  /** Parameters to pass though navigation */
  navParams = {};
  /** Inquiry Mode Boolean */
  isInquiryMode = false;
  /** Boolean opening focus */
  openingFocus = false;
  /** formResult is the result of the saved form, it is either an episode JSON object, null if not closed,
   * false if closed without saving or 0 if a new event is chosen.
   */
  formResult: FormResult | string = null;

  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;

  /** flag to identify if user is allowed to launch lookup in place of entry given sub-level securities */
  allowLookup: boolean;

  /** flag to identify if list has both secured and non-secured episodes (for display purposes) */
  padEpisodeNo: boolean = false;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('focuses') focusesTableWrapper: Table;

  /** Constructor for current instance.
   * @param modalRef is the modal reference housing this component
   * @param authenticationService is the authentication service
   * @param coreService is the Core Service
   * @param lockingService is the Locking Service for Lock Messages
   * @param modalService is the modal service for messages
   * @param helpService is the instance of Help Service
   */
  constructor(
    public modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private lockingService: LockingService,
    private modalService: BsModalService,
    protected helpService: HelpService
  ) {
    super();
  }

  /** ngOnInit - initializes the component */
  ngOnInit(): void {
    this.patientOID = this.selectedPatient.OID;

    if (this.selectedEncounter) {
      this.encounterOID = this.selectedEncounter.OID;
      const encounterStartDateText = this.setEncounterStartDate(this.selectedPatient, this.selectedEncounter);
      this.encounterStartDate =
        encounterStartDateText !== '<Blocked>' ? '- Encounter Start ' + encounterStartDateText : '';
    }

    this.loading = true;

    // Set Inquiry Mode
    this.isInquiryMode = this.functioncode === 'FCI';
    if (!this.isInquiryMode) {
      this.modalTitle += ' or Add';
      this.selectTitle += ' or add a new Focus';
    }

    this.hasCurrentFocuses = this.focusResults?.Episodes?.length > 0 ? true : false;
    // Select first episode in list that is not secured by sub-level security
    if (this.hasCurrentFocuses) {
      // Determine if user should have ability to launch lookup if episode is secured by sub-level securities
      this.allowLookup = this.authenticationService.allowLookupForSecuredEntry(this.focusResults.FunctionCode);
      this.selectFirstFocus();
      this.updateColumnWidthsToPercentage();
    } else {
      this.addFocus();
    }

    this.loading = false;
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
  }

  /** Add Focus Study */
  addFocus() {
    this.openFocus(0);
  }

  /** Open Focus
   * @param episodeOID - number. The episode OID or 0 for a new instance.
   */
  openFocus(episodeOID?) {
    this.openingFocus = true;

    // 0 is falsy, so the === check is needed.
    this.episodeOID = episodeOID || episodeOID === 0 ? episodeOID : this.selectedFocus?.OID || 0;

    // Check for sub-level securities redirection and update ENTRY to LOOKUP, if applicable
    if (this.episodeOID && this.selectedFocus?.IsSecured && this.allowLookup) {
      this.focusResults.FunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
        this.focusResults.FunctionCode
      );
      this.isInquiryMode = true;
    }

    const initParams: InitParams = {
      PatientOID: Number(this.patientOID),
      EncounterOID: Number(this.encounterOID),
      FormOID: this.focusDefn.OID,
      EpisodeOID: Number(this.episodeOID),
      ProviderOID: 0,
      OrganizationOID: 0,
      WorkID: 0,
      InquiryMode: this.isInquiryMode,
    };

    this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe(
      (initResponse) => {
        if (initResponse) {
          // If there is a lock and this is a new episode, read only access is not allowed.
          // Otherwise, continue and return form results to calling form.
          if (initResponse.LockID === 0 && initResponse.EpisodeOID === 0) {
            const lockMessage = this.lockingService.getFocusLockedMessage(initResponse.LockMessage);
            const lockTitle = this.lockingService.getFocusLockedTitle(initResponse.LockMessage);
            const modalOptions = Utilities.getModalOptions<MessageComponent>(
              {
                title: lockTitle,
                message: lockMessage,
                icon: MessageIcon.warning,
                responseButtons: [
                  { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
                ],
              },
              'message-dialog'
            );
            this.messageRef = this.modalService.show(MessageComponent, modalOptions);
            // return formResult flag to patientlookup component to conditionally unsubscribe from parent service
            this.formResult = 'locked';
          } else {
            this.formResult = { initParams, initResponse };
            this.close();
          }
          this.openingFocus = false;
        }
      },
      () => {
        this.openingFocus = false;
        this.formResult = null;
        this.close();
      }
    );
  }

  /** Set encounter
   * @param selectedPatient - selected Patient object
   * @param selectedEncounter - selected Encounter object
   */
  setEncounterStartDate(selectedPatient, selectedEncounter) {
    return selectedEncounter
      ? (selectedEncounter.StartDate as string)
      : (selectedPatient.Encounters[0]?.StartDate as string);
  }

  /**  sets the current patient on click.
   * @param event - the Event identifier for setting the current patient (from PrimeNg on Select)
   */
  setCurrentFocus() {
    this.episodeOID = this.selectedFocus.FocusOID + '';
  }

  /**  deselects the current patient */
  deSelectFocus() {
    this.episodeOID = null;
  }

  /** sets the column widths to a % instead of a base value */
  updateColumnWidthsToPercentage() {
    if (this.focusResults?.ColumnWidths) {
      let totWidths = this.focusResults.ColumnWidths.reduce((total, width) => total + width);

      this.columnWidthPercentages = [];
      for (const columnWidth of this.focusResults.ColumnWidths) {
        this.columnWidthPercentages.push(((100 * columnWidth) / totWidths).toPrecision(4).toString() + '%');
      }
    }
  }

  /** Select first episode in list that is not secured by sub-level security
   *  If all episodes are secured, select first episode if user allowed read-only access
   */
  selectFirstFocus() {
    this.selectedFocus = this.focusResults.Episodes?.find((e) => !e.IsSecured);
    // Check if list has both secured and non-secured episodes (for display purposes)
    if (this.selectedFocus && this.focusResults.Episodes?.find((e) => e.IsSecured)) {
      this.padEpisodeNo = true;
    }
    if (!this.selectedFocus && this.allowLookup && this.focusResults.Episodes) {
      this.selectedFocus = this.focusResults.Episodes[0];
    }
    this.episodeOID = this.selectedFocus?.FocusOID + '';
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('');
  }

  /** Return Privacy Style
   * @param index - Index of column
   * @param isSecured - Boolean indicating episode is secured by sub-level securities
   * @return - String of style classes
   */
  returnPrivacyStyle(index: number, isSecured: boolean): string {
    let styleString = '';
    // First column only, check read-only permissions
    if (index === 0 && this.allowLookup) {
      if (isSecured) {
        // assign read-only styling
        styleString = 'readonlyitem text-nowrap';
      } else {
        // pad data for non-secured episodes when results has both non-secured and read-only episodes
        if (this.padEpisodeNo) {
          styleString = 'readonlyitem-content text-nowrap';
        }
      }
    }
    return styleString;
  }

  /**
   * Return Episode Style
   *
   * @param numberOfEpisodes - Number of episodes
   *
   */
  returnEpisodeStyle(isSecured: boolean = false, numberOfEpisodes: number): string {
    let styleString = 'episode-table-data';
    styleString += isSecured && !this.allowLookup ? ' secured-episode' : '';
    styleString += numberOfEpisodes === 1 ? ' one-episode' : '';
    return styleString;
  }

  /**
   * returnPlacement
   *
   * @param index
   * @returns Placement for the tooltip
   */
  returnPlacement(index: number): string {
    return index <= 1 ? 'right' : 'top';
  }

  public getTableHeight(): string {
    return (this.focusesTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }
}
