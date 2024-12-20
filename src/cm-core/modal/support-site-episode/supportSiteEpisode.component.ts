import { Component, OnInit, ViewChild } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import {
  EpisodeLUResultsEpisode,
  HCMSupportPatientSupportServices,
  PatLUResultsEncounter,
  PatLUResultsPatient,
} from 'projects/cm-midas-api';
import { from } from 'linq-to-typescript';
import { AuthenticationService } from 'src/cm-services/public-api';

/** component declarion for Episode Select Component */
@Component({
  selector: 'cm-core-support-site-episodeselect',
  templateUrl: './supportSiteEpisode.component.html',
  styleUrls: ['./supportSiteEpisode.component.scss'],
})

/** Episode Select Component - a modal form which is used to select an episode for a patient event. */
export class SupportSiteEpisodeselectComponent implements OnInit {
  /** Patient: The patient that has been selected to be evaluated for episodes.  REQUIRED input parameter */
  patient: PatLUResultsPatient = null;
  /** Encounter: The encounter that has been selected to be evaluated for episodes.  REQUIRED input parameter */
  encounter: PatLUResultsEncounter = null;
  /** Episode Result: The pre-fetched episode list to select from.  REQUIRED input parameter */
  episoderesult: Array<HCMSupportPatientSupportServices> = [];
  functionCode = '';
  selectTitle;
  colHeaders = ['Date Entered', 'Type', 'Agency', 'Agnecy Status', 'Referral Status', 'Worklist Data'];
  mappingKeys = ['DateEntered', 'ServiceType', 'Agency', 'AgencyStatus', 'ReferralStatus', 'DateOfService'];

  /** Selected Episode is the episode that is selected from the list. */
  selectedepisode: EpisodeLUResultsEpisode = null;
  toggleformsflag;

  /** isInquiryMode: Boolean set during load to determine if select component functions in inquiry mode. Default to true to hide information until desired  */
  isInquiryMode = false;
  /** isQualityReviewMode: Boolean set during load to determine if select component function is QualityReview. Default to false to show the Add Button and hide if Quality review for both Entry or Inquiry  */
  public isQualityReviewMode = false;
  /** To hold Patient Information like First, Last name from EpisodeResult.TitleText */
  public patientLabel: string = '';
  /** To hold Encounter Start date information  */
  public encounterLabel: string = '';
  /** Flag to indicate if the Search by QM Number for Quality Review Entry/Inquiry */
  public isSearchyByQMNo: boolean = false;

  selectedPatient;
  /** Flag to indicate if we are opening a concurrent review */
  public isConcurrentReviewModule: boolean = false;

  /** flag to identify if user is allowed to launch lookup in place of entry given sub-level securities */
  allowLookup: boolean;
  /** formResult is the result of the saved form, it is either an episode JSON object, null if not closed,
   * false if closed without saving or 'NEW' if a new event is chosen.
   */
  formResult: EpisodeLUResultsEpisode | string = null;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('supportSiteEpisode') supportSiteEpisodeWrapper: Table;

  /** class constructor
   * @param authenticationService is the service that manages authentication
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   */
  constructor(private authenticationService: AuthenticationService, public modalRef: BsModalRef) {}

  /** initialize the form */
  ngOnInit() {
    // Set isInquiryMode boolean as a display switch.
    this.isInquiryMode = from(this.authenticationService.cmFunctions.getViewFunctions()).any(
      (f) => f === this.functionCode
    );
    this.selectTitle = this.isInquiryMode
      ? 'Open an existing support entry'
      : 'Open an existing support entry or add new entry.';
  }

  /**  closes the form without saving  */
  close() {
    this.modalRef.hide();
  }

  getModalValue(value): string {
    return (typeof value === 'object' ? value?.Name : value) as string;
  }
  /** returns the Patient Info like Patient Name, Encounter Start for Episode Selection screen
   * For Quality Review Entry/Inquiry, Search by QM number will have Patient(first and last name) and encounter start Information in the episoderesult.TitleText
   * So we need to build that info from episoderesult.TitleText to display it in the proper UI format'
    For normal search by Patient name, this information is available in the Episode Response
   */
  public getPatientInfo(): string {
    this.patientLabel = this.patient?.Name;
    this.encounterLabel =
      this.encounter?.StartDate && this.encounter?.StartDate !== 'Blocked'
        ? '- Encounter Start' + ' ' + this.encounter?.StartDate
        : '';
    // //Sample TitleText that comes from episoderesult: ' - Gold,Monica 12/1/2020 8.00 AM'
    // if (this.isQualityReviewMode && this.isSearchyByQMNo && this.episoderesult?.TitleText) {
    //   const patientInfo = this.episoderesult.TitleText.replace(' -', '').split(' ');
    //   if (patientInfo) {
    //     if (patientInfo[1] !== undefined && patientInfo[1].toString() !== '') {
    //       this.patientLabel = patientInfo[1].toString();
    //     }
    //     if (patientInfo[2] !== undefined && patientInfo[2].toString()) {
    //       this.patientLabel += ' - ' + ' Encounter Start ' + patientInfo[2].toString();
    //     }
    //     if (patientInfo[3] !== undefined && patientInfo[3].toString()) {
    //       this.patientLabel += '  ' + patientInfo[3].toString();
    //     }
    //     if (patientInfo[4] !== undefined && patientInfo[4].toString()) {
    //       this.patientLabel += '  ' + patientInfo[4].toString();
    //     }
    //   }
    // }
    return this.patientLabel;
  }
  /**  openEpisode closes the form after saving.  */
  openEpisode() {
    this.formResult = this.selectedepisode;
    this.modalRef.hide();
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
        // if (this.padEpisodeNo) {
        //   styleString = 'readonlyitem-content text-nowrap';
        // }
      }
    }
    return styleString;
  }

  /** Return Episode Style
   * @param isSecured - Boolean indicating episode is secured by sub-level securities
   * @param numberOfEpisodes - Number of episodes
   * @returns string for stylesheet
   */
  // returnEpisodeStyle(isSecured: boolean = false, numberOfEpisodes: number): string {
  //   let styleString = 'episode-table-data tooltip-bottom';
  //   styleString += isSecured && !this.allowLookup ? ' secured-episode' : '';
  //   styleString += numberOfEpisodes === 1 ? ' one-episode' : '';
  //   return styleString;
  // }

  /** returnPlacement
   * @param index
   * @returns Placement for the tooltip
   */
  returnPlacement(index: number): string {
    return index <= 1 ? 'right' : 'top';
  }

  /** getEpisodeTooltip returns tooltip message given applicable access restrictions
   * @param isSecured - Boolean indicating episode is secured by sub-level securities
   * @param fields is the array of field data from EpisodeLUResultsEpisode
   * @returns string for tooltip
   */
  getEpisodeTooltip(isSecured: boolean): string {
    if (isSecured && !this.allowLookup) {
      return 'No security to open this Event';
    }
  }

  /** getTableHeight return height of table given clientHeight
   * NOTE: This appears to cause issues with generating component via unit testing
   * @returns string
   */
  public getTableHeight(): string {
    console.log(this.supportSiteEpisodeWrapper?.el?.nativeElement?.parentElement?.clientHeight);
    return (this.supportSiteEpisodeWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }

  /** returns information that a new episode has been selected. */
  newEpisode() {
    this.formResult = 'NEW';
    this.modalRef.hide();
  }
}
