import { Component, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { from } from 'linq-to-typescript';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MidasUser } from 'src/cm-model/user';
import { Table } from 'primeng/table';
import {
  EpisodeLUResults,
  EpisodeLUResultsEpisode,
  MidasFunctions,
  PatLUResultsEncounter,
  PatLUResultsPatient,
} from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import moment from 'moment';
import { SubLevelSecurity } from 'src/cm-model/core';
import { fieldMarkupText } from '../../classes/utilities';



/** component declarion for Episode Select Component */
@Component({
  standalone: false,
  selector: 'cm-core-episodeselect',
  templateUrl: './episodeselect.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./episodeselect.component.scss'],
})

/** Episode Select Component - a modal form which is used to select an episode for a patient event. */
export class EpisodeselectComponent implements OnInit {
  /** Patient: The patient that has been selected to be evaluated for episodes.  REQUIRED input parameter */
  patient: PatLUResultsPatient = null;
  /** Encounter: The encounter that has been selected to be evaluated for episodes.  REQUIRED input parameter */
  encounter: PatLUResultsEncounter = null;
  /** Episode Result: The pre-fetched episode list to select from.  REQUIRED input parameter */
  episoderesult: EpisodeLUResults = { Caption: '' };

  /** Selected Episode is the episode that is selected from the list. */
  selectedepisode: EpisodeLUResultsEpisode = null;

  /** formResult is the result of the saved form, it is either an episode JSON object, null if not closed,
   * false if closed without saving or 'NEW' if a new event is chosen.
   */
  formResult: EpisodeLUResultsEpisode | string = null;

  /** Non-Patient object passed into the episode lookup. */
  nonpatient = null;

  /** flag for determining which form type user is on. */
  toggleformsflag: boolean;

  /** fieldMarkupText function to be local so that template can use it */
  fieldMarkupText = fieldMarkupText;

  /** flag to identify if user is allowed to launch lookup in place of entry given sub-level securities */
  allowLookup: boolean;

  /** flag to identify if list has both secured and non-secured episodes (for display purposes) */
  padEpisodeNo: boolean = false;

  /** sub-level security the current user holds for this function — drives whether episodes not last
   *  modified by the user are shown disabled (EntryView, "episode display, no data access") or hidden
   *  entirely (EntryOnly, "episode display blocked, no data access"). */
  subLevelSecurity: SubLevelSecurity;

  /** displayableEpisodes holds the episodes the table should render, computed once at the end of
   *  ngOnInit. Under "episode display blocked, no data access" (EntryOnly) the episodes the user did
   *  not last modify aren't just un-openable, they must not be displayed at all — unlike EntryView,
   *  where the list is shown in full and only opening other users' episodes is restricted. */
  displayableEpisodes: EpisodeLUResultsEpisode[] = [];

  /** isInquiryMode: Boolean set during load to determine if select component functions in inquiry mode. Default to true to hide information until desired  */
  isInquiryMode = true;
  /** isQualityReviewMode: Boolean set during load to determine if select component function is QualityReview. Default to false to show the Add Button and hide if Quality review for both Entry or Inquiry  */
  public isQualityReviewMode = false;
  /** hideAddButton: true when the legacy source never allows adding a new event from this picker.
   *  Covers Quality Review plus Infection Control's "IE-SURG" pseudo function code — legacy's
   *  EpisodeLookup.btnAdd_Click never resolves a real function record for it, so AllowAddEpisode is
   *  false and Add is effectively unavailable (PtLookup\PatientLookupSupport.vb:327-330).
   */
  public hideAddButton = false;
  /** To hold Patient Information like First, Last name from EpisodeResult.TitleText */
  public patientLabel: string = '';
  /** To hold Encounter Start date information  */
  public encounterLabel: string = '';
  /** Flag to indicate if the Search by QM Number for Quality Review Entry/Inquiry */
  public isSearchyByQMNo: boolean = false;
  /** Flag to indicate if we are opening a concurrent review */
  public isConcurrentReviewModule: boolean = false;

  public midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;

  /** grid wrapper view child used for the div to wrap the grid in */
  @ViewChild('episodes') episodesTableWrapper: Table;

  /** class constructor
   * @param authenticationService is the service that manages authentication
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   */
  constructor(private authenticationService: AuthenticationService, public modalRef: BsModalRef) {}

  /** initialize the form */
  ngOnInit() {
    // Determine if user should have ability to launch lookup if episode is secured by sub-level securities
    this.allowLookup = this.authenticationService.allowLookupForSecuredEntry(this.episoderesult.FunctionCode);
    this.subLevelSecurity = this.authenticationService.getSubLevelSecurityLevelForFunction(
      this.episoderesult.FunctionCode
    );
    // Determine if we're doing a concurrent review lookup so we can block opening future dates
    this.isConcurrentReviewModule = [MidasFunctions.URE, MidasFunctions.URI].includes(this.episoderesult.FunctionCode);
    // Select first episode in list that is not secured by sub-level security
    this.selectedepisode = this.episoderesult.Episodes?.find(
      (e) => !e.IsSecured && !this.episodeIsFutureConcurrentReview(e.Fields)
    );
    // Check if list has both secured and non-secured episodes (for display purposes). Not applicable
    // when secured episodes are hidden outright (EntryOnly) — there's nothing to pad against.
    if (
      this.subLevelSecurity !== SubLevelSecurity.EntryOnly &&
      this.selectedepisode &&
      this.episoderesult.Episodes?.find((e) => e.IsSecured)
    ) {
      this.padEpisodeNo = true;
    }

    // Set isInquiryMode boolean as a display switch.
    this.isInquiryMode = from(this.authenticationService.cmFunctions.getViewFunctions()).any(
      (f) => f === this.episoderesult.FunctionCode
    );
    // Set isQualityReviewMode boolean to hide 'Add' button. For Quality Review, Add button should not be there
    this.isQualityReviewMode =
      this.episoderesult.FunctionCode === MidasFunctions.QAR || this.episoderesult.FunctionCode === MidasFunctions.QARI || !this.findUserAccess();
    // "IE-SURG" is Infection Control's pseudo function code for its surgery-episode picker — legacy
    // never allows adding a new surgery case from here (see hideAddButton above).
    this.hideAddButton = this.isQualityReviewMode || this.episoderesult.FunctionCode === ('IE-SURG' as MidasFunctions);

    // If all episodes are secured, select first episode if user allowed read-only access
    if (!this.selectedepisode && this.allowLookup && this.episoderesult.Episodes) {
      this.selectedepisode = this.episoderesult.Episodes[0];
    }

    this.displayableEpisodes =
      this.subLevelSecurity === SubLevelSecurity.EntryOnly
        ? this.episoderesult.Episodes?.filter((e) => !e.IsSecured) ?? []
        : this.episoderesult.Episodes;
  }

  /** Whether the current user has an auth function matching this episode lookup's function code. */
  private findUserAccess(): boolean {
    return this.midasUser?.AuthFunctions?.some((m) => m.FuncCode === this.episoderesult.FunctionCode) ?? false;
  }

  /**  closes the form without saving  */
  close() {
    this.modalRef.hide();
  }

  /** returns the Header label for Episode Selection screen
   * For Quality Review Entry/Inquiry, or whenever the Add button itself is hidden (e.g. the
   * IE-SURG surgery-case picker, which only ever lists existing cases), header should not
   * display 'add a new Event'.
   */
  public getHeaderLabel(): string {
    if (this.isQualityReviewMode || this.isInquiryMode || this.hideAddButton) {
      return 'Open an existing Event';
    } else {
      return 'Open an existing Event or add a new Event';
    }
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
    // Sample TitleText that comes from episoderesult: ' - Gold,Monica 12/1/2020 8.00 AM'
    if (this.isQualityReviewMode && this.isSearchyByQMNo && this.episoderesult?.TitleText) {
      const patientInfo = this.episoderesult.TitleText.replace(' -', '').split(' ');
      if (patientInfo) {
        if (patientInfo[1] !== undefined && patientInfo[1].toString() !== '') {
          this.patientLabel = patientInfo[1].toString();
        }
        if (patientInfo[2] !== undefined && patientInfo[2].toString()) {
          this.patientLabel += ' - ' + ' Encounter Start ' + patientInfo[2].toString();
        }
        if (patientInfo[3] !== undefined && patientInfo[3].toString()) {
          this.patientLabel += '  ' + patientInfo[3].toString();
        }
        if (patientInfo[4] !== undefined && patientInfo[4].toString()) {
          this.patientLabel += '  ' + patientInfo[4].toString();
        }
      }
    }
    return this.patientLabel;
  }
  /**  openEpisode closes the form after saving.  */
  openEpisode() {
    this.formResult = this.selectedepisode;
    // Check for function code over-ride
    if (this.selectedepisode.IsSecured && this.allowLookup) {
      this.episoderesult.FunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
        this.episoderesult.FunctionCode
      );
    }
    this.modalRef.hide();
  }

  /** returns information that a new episode has been selected. */
  newEpisode() {
    this.formResult = 'NEW';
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
        if (this.padEpisodeNo) {
          styleString = 'readonlyitem-content text-nowrap';
        }
      }
    }
    return styleString;
  }

  /** Return Episode Style
   * @param isSecured - Boolean indicating episode is secured by sub-level securities
   * @param numberOfEpisodes - Number of episodes
   * @returns string for stylesheet
   */
  returnEpisodeStyle(isSecured: boolean = false, numberOfEpisodes: number): string {
    let styleString = 'episode-table-data tooltip-bottom';
    styleString += isSecured && !this.allowLookup ? ' secured-episode' : '';
    styleString += numberOfEpisodes === 1 ? ' one-episode' : '';
    return styleString;
  }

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
  getEpisodeTooltip(isSecured: boolean, fields: string[]): string {
    if (isSecured && !this.allowLookup) {
      return 'No security to open this Event';
    }
    if (this.episodeIsFutureConcurrentReview(fields)) {
      return 'You may not perform a review with a future review date.';
    }
  }

  /** episodeIsFutureConcurrentReview determines whether or not an HCM Concurrent Review episode is for a future Review Date
   * @param fields is the array of field data from EpisodeLUResultsEpisode
   * @returns boolean
   */
  episodeIsFutureConcurrentReview(fields: string[]): boolean {
    if (this.isConcurrentReviewModule) {
      const dateColumnIndex = this.episoderesult?.ColumnHeaders?.findIndex((fieldName) => fieldName === 'Review Date');
      if (fields) {
        const episodeDate = fields[dateColumnIndex];
        if (episodeDate) {
          // Return true if the episode review date is after current date.
          return moment(episodeDate).isAfter(moment());
        }
      }
    }
    return false;
  }

  /** getTableHeight return height of table given clientHeight
   * NOTE: This appears to cause issues with generating component via unit testing
   * @returns string
   */
  public getTableHeight(): string {
    return (this.episodesTableWrapper?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }
}
