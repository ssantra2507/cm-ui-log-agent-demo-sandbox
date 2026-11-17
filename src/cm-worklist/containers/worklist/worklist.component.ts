import { DatePipe } from '@angular/common';
import {
  AfterContentChecked,
  AfterContentInit,
  AfterViewChecked,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { NgModel } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService, ModalOptions } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { SelectItem } from 'primeng/api';
import { Table } from 'primeng/table';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Navigation } from 'src/cm-core/classes/navigation';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FrozenColumnDefinitions, WorklistColumns, WorklistUtilities } from 'src/cm-core/classes/worklist';
/* Components */
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { FocuslookupComponent } from 'src/cm-core/modal/focuslookup/focuslookup.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { SelectfocusComponent } from 'src/cm-core/modal/selectfocus/selectfocus.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLog,
  AccessLogAction,
  DictTerm,
  EpisodeLUParameters,
  EpisodeLUResults,
  EpisodeLUResultsEpisode,
  FunctionLevel,
  HCMService,
  HCMSupport,
  HCMSupportHCMExtendSupportScreen,
  MidasFunctions,
  PatLUParams,
  PatLUResultsEncounter,
  PatLUResultsPatient,
  SmarTrackWorklist,
  SmarTrackWorklistAdmissionHistory,
  SmarTrackWorklistColumn,
  SmarTrackWorklistColumnSettings,
  SmarTrackWorklistColumnType,
  SmarTrackWorklistRuleWithDefn,
  SmarTrackWorklistUIUXCasesWrapper,
  SmarTrackWorklistUIUXRuleInfo,
  SmarTrackWorklistUIUXSpecialInstructions,
} from 'projects/cm-midas-api';
import { CareManagementFunctions, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
/* Tools */
import { CMComponent, GetDefaultAccessLog, MidasUser, Paging } from 'src/cm-model/public-api';
/* Services */
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  WorklistService,
} from 'src/cm-services/public-api';
import { MicrobiologyService } from 'src/cm-services/microbiology/microbiology.service';
import { iif, Observable, of } from 'rxjs';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { BatchPayload, WorklistStorageEntity } from 'src/cm-model/worklist';
import { delay, filter, switchMap, take, takeWhile, tap } from 'rxjs/operators';
import { SupportSiteEpisodeselectComponent } from 'src/cm-core/modal/support-site-episode/supportSiteEpisode.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ReadmissionhistoryComponent } from '../readmissionhistory/readmissionhistory.component';
import { SpecialinstructionsComponent } from '../specialinstructions/specialinstructions.component';
import { WorklistConfigComponent } from '../worklist-config/worklist-config.component';
import { WorklistOptionsComponent } from '../worklist-options/worklist-options.component';

/** Prime NG Column Reorder Event Interface */
interface ColReorderEvent {
  columns: SmarTrackWorklistColumn[];
  dragIndex: number;
  dropIndex: number;
}
interface statusOptions {
  OID: string | number;
  Name: string;
}

/** component declarator for the worklist component */
@Component({
  standalone: false,
  selector: 'app-worklist',
  templateUrl: './worklist.component.html',
  styleUrls: ['./worklist.component.scss'],
  providers: [DatePipe],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Export class for worklist component */
export class WorklistComponent
  extends OpenComponent<WorklistStorageEntity>
  implements OnInit, AfterContentChecked, OnDestroy, AfterContentInit, AfterViewChecked
{
  /** worklist table view child which allows us to get at the PrimeNG control elements */
  @ViewChild('wlTable') wlTable: Table;
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;

  /** Accessor to use enum in HTML */
  SmarTrackWorklistColumnType = SmarTrackWorklistColumnType;
  /** Handle for readmission history panel */
  readmitHistoryRef: BsModalRef;
  /** Handle for worklist config panel */
  worklistConfigRef: BsModalRef;
  /** Handle for worklist options panel */
  worklistOptionsRef: BsModalRef;
  /** Handle for worklist options panel */
  specialInstructionsRef: BsModalRef;
  /** Handle for episode selection panel */
  episodeSelectRef: BsModalRef;
  /** Handle for focus selection panel  */
  focusLookupRef: BsModalRef;
  /** Handle for patient/encounter selection panel  */
  patientLookupRef: BsModalRef;
  /** ModalLoading tracks whether or not a modal is currently loading */
  modalLoading: boolean;
  /** RowClicked tracks when a row is clicked */
  rowClicked: boolean;
  /** Handle for message panel */
  messageRef: BsModalRef;

  /** object containing user information and preferences */
  midasUser: MidasUser;
  /** Status enumeration */
  statuses = [
    { Code: '', Name: 'New', OID: 0 },
    { Code: 'CMP', Name: 'Complete', OID: 1 },
    { Code: 'DEL', Name: 'Delete', OID: 2 },
    { Code: 'PND', Name: 'Pending', OID: 4 },
  ];
  /** Selected Reviewer */
  selectedReviewer: DictTerm;
  /** Assigned Reviewer */
  selectedAssignedTo: DictTerm;
  /** Review Date */
  reviewDate: string;
  /** Selected Rules */
  selectedRules: SmarTrackWorklistRuleWithDefn[];
  /** JSON object representing active rules - Rules that are actually selected in worklist options */
  activeRulesObject: {};
  /** Selected Location */
  selectedLocation: DictTerm;
  /** Flag indicating whether incomplete entries are to be included */
  incomplete: boolean;
  /** Flag indicating whether completed entries are to be included */
  includecompleted: true;
  /** Worklists is dynamic in nature, as such we're leaving it as type of an array of any. */
  worklists: SmarTrackWorklist[];
  /** columnSettings is the column configuration from the database. */
  columnSettings: SmarTrackWorklistColumnSettings;
  /** Episode Array */
  episodes: EpisodeLUResultsEpisode[];
  /** Paging setup */
  paging = {} as Paging;
  /** Selected area */
  selectedArea: number = null;
  /** worklist load error is text which shows when there's a loading error on the page */
  worklistloaderror: string = null;
  /** Calculated height of the worklist */
  worklistHeight: number;
  /** Calculated height of the scroll for the p-table */
  scrollHeight: number;
  /** elementWidths - JSON object of element names and their widths */
  elementWidths: {} = new Object();
  /** Error test for review date */
  reviewDateErrorText: string[];
  /** special instructions */
  specialInstructions: string[] = [];
  /** rules info */
  rulesInfo: SmarTrackWorklistUIUXRuleInfo[];
  /** track if special menu is open */
  specialMenuOpen = false;
  /**  Selected Patient: The patient that has been selected by the user in the form.  */
  selectedPatient: PatLUResultsPatient = null;

  /** selectedEncounter: The encounter that has been selected by the user in the form. */
  selectedEncounter: PatLUResultsEncounter = null;

  /** columns is the column object used for defining the list of columns in the worklist */
  cols: FrozenColumnDefinitions = { frozen: [], unfrozen: [] };

  /** column lookup class instantiation */
  columnlookup = new WorklistColumns();

  /** utility class instantiation */
  wlUtilities = new WorklistUtilities();

  /** frozen column width */
  frozenWidth = '250px';
  /** encounter from search result */
  encounterOID = null as number;
  /** patient from search result */
  patientOID = null as number;
  /** episode from search result */
  episodeOID = null as number;
  /** functionCode user is requesting */
  functioncode: MidasFunctions;

  /** Default reviewer */
  defaultReviewer: DictTerm;

  /** isLoaded is a boolean flag to determine if the page is loaded or not */
  isLoaded = false;

  /** tooltip is a string that defaults to empty but is used when a user doesn't have access to a function */
  tooltip = '';

  /** Care Management Functions class */
  cmFunctions: CareManagementFunctions;

  /** index of the currently selected row */
  currentRow = 0;

  /** index of the previously selected row */
  previousRow = 0;

  /** current open item as dictionary object */
  openItemsDictionaryObj = [] as { OID: string; Name: string }[];

  /** current open item oids */
  openItemsOIDS: string[] = [];

  /** this determines if we should clear the selected reviewer in the options modal */
  clearOptionsSelectedReviewer: boolean;

  /** isDirty Flag - Boolean flag to determine if any data has been changed  */
  isDirty = false;

  /** accessLog used for audit logs */
  accessLog: AccessLog = GetDefaultAccessLog();

  /** accessLogID returned by auditlog */
  accessLogID: number;

  /** closeEvent used for access logs to know, if we are closing browser or logging out */
  closeEvent: string;

  /**  current scroll position */
  private scrollPosition: number = 0;
  private scrollPositionleft: number = 0;

  public cptCopyright$ = this.commonPropertiesService.getModuleCPTCopyrightNotice();

  /** work list scrollable element */

  private scrollElement;
  public headerExpanded: boolean;

  /** isInquiryMode is a boolean to determine if we're in inquiry mode or not */
  isInquiryMode = false;

  /** handler to store data on refresh */
  @HostListener('window:pagehide') pagehideHandler() {
    this.saveDataToSessionStorage();
    this.closeEvent = 'CloseBrowser';
    // AB#1778958: no exit on pagehide - a refresh restores the pill with this row, which closes it later
  }

  /** Constructor for current instance
   * @param accessLogService is the audit log service
   * @param authenticationService is the Authentication Service
   * @param encounterService is the encounter service
   * @param helpService is the instance of Help Service.
   * @param lockingService is the locking Service
   * @param modalService is the Modal Service
   * @param openItemsService is the Open Items Service
   * @param patientService is the Patient Service
   * @param worklistService is the Worklist Service
   * @param router is the Router
   * @param route is the currently activated route
   * @param toastr is the Toastr Service
   * @param datePipe is the Date Pipe
   * @param spinner is the NGX Spinner Service
   * @param commonPropertiesService is the instance of commonPropertiesService
   */

  constructor(
    private accessLogService: AccessLogService,
    private authenticationService: AuthenticationService,
    private coreService: CoreService,
    private encounterService: EncounterService,
    protected helpService: HelpService,
    private lockingService: LockingService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    private patientService: PatientService,
    public worklistService: WorklistService,
    protected router: Router,
    private route: ActivatedRoute,
    private toastr: ToastrService,
    private datePipe: DatePipe,
    private spinner: NgxSpinnerService,
    private cdr: ChangeDetectorRef,
    private utils: Utilities,
    private commonPropertiesService: CommonPropertiesService,
    private hcmApiService: HCMService,
    protected toastService: ToastNotificationService,
    private microbiologyService: MicrobiologyService
  ) {
    super(openItemsService, modalService, router);
  }
  ngAfterViewChecked(): void {
    const frozenBody: HTMLElement | null = document.querySelector('.p-datatable .p-datatable-wrapper');

    const scrollableArea: HTMLElement | null = document.querySelector('.p-datatable .p-datatable-wrapper');

    if (frozenBody && scrollableArea) {
      if (scrollableArea.clientWidth < scrollableArea.scrollWidth) {
        if (frozenBody.style.maxHeight === scrollableArea.style.maxHeight) {
          frozenBody.style.maxHeight = Number(frozenBody.style.maxHeight.replace('px', '')) - 15 + 'px';
        }
      }
    }
  }

  /** ngOnInit - Initialize current instance */
  ngOnInit() {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.cmFunctions = new CareManagementFunctions();
    this.midasUser = this.authenticationService.getUser();

    // Clear patients to close header
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();

    const openItemIndex = this.route.snapshot.paramMap.get('ItemIndex');

    this.gatherOpenItemsOIDS();

    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ OpenItemsIndex: openItemIndex });
      if (!openItemIndex) {
        this.subSink.sink = this.getDefaultReviewer()
          .pipe(
            tap(() => {
              if (
                this.selectedReviewer &&
                this.openItemsDictionaryObj.findIndex((item) => item?.OID === this.selectedReviewer.OID.toString()) > -1
              ) {
                this.clearOptionsSelectedReviewer = true;
              }
            }),
            delay(200),
            take(1)
          )
          .subscribe(() => {
            this.openWorklistOptions(true, this.clearOptionsSelectedReviewer);
          });
      } else {
        if (this.selectedArea !== null) {
          this.openPatientHeader(this.selectedArea);
        }
        if (this.completePageData()) {
          if (!this.completeWorklistData()) {
            this.getWorklistContent();
          }
        }
      }
    }

    this.subSink.sink = this.openItemsService.notifyPillEvent.subscribe((openItems: CMComponent[]) => {
      if (openItems) {
        this.gatherOpenItemsOIDS();
      }
    });
  }

  /** ngAfterContentInit - After Content Init sets isLoaded so that the on Change event for the selected reviewer doesn't fire a load. */
  ngAfterContentInit() {
    this.setWorkListScroll();
  }

  /**
   * Attach scroll event to the table scrollable element
   */
  private setWorkListScroll(): void {
    const checkScrollableElement = setInterval(() => {
      const scrollElement = this.wlTable?.el.nativeElement.children[0]?.children;
      this.scrollElement = this.wlTable?.wrapperViewChild.nativeElement;
      if (scrollElement?.length > 0) {
        clearInterval(checkScrollableElement);
        const events = 'scroll wheel DOMMouseScroll mousewheel keyup'.split(' ');
        events.forEach((event) =>
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          this.wlTable.wrapperViewChild.nativeElement.addEventListener(event, this.onWorkListScroll)
        );
        this.isLoaded = true;
        this.scrollElement?.scrollTo(this.scrollPositionleft, this.scrollPosition);
      }
    }, 100);
  }

  /**
   * Scroll event handler
   * @param event
   * @returns
   */
  onWorkListScroll = (event): void => {
    let scrollElement = event.target as Element;

    if (scrollElement?.scrollTop >= 0) {
      if (event?.deltaY > 0 && scrollElement.scrollTop === 0) {
        if (this.scrollElement?.scrollHeight > 0) {
          this.scrollPosition = this.scrollElement.scrollHeight - this.scrollElement.clientHeight;
        }
      } else {
        this.scrollPosition = scrollElement.scrollTop;
      }
    }
    if (scrollElement?.scrollLeft >= 0) {
      if (event?.deltaY > 0 && scrollElement.scrollLeft === 0) {
        if (this.scrollElement?.scrollLeft > 0) {
          this.scrollPositionleft = this.scrollElement.scrollLeft - this.scrollElement.clientLeft;
        }
      } else {
        this.scrollPositionleft = scrollElement.scrollLeft;
      }
    }
  };

  /** ngAfterContentChecked - Lifecycle Method hook to resize worklist cells  */
  ngAfterContentChecked() {
    this.getWorklistHeight();
    this.cdr.detectChanges();
  }

  /** ngOnDestroy - Destroy current instance */
  ngOnDestroy() {
    // Store data in session to restore when coming back to this page, unless logging out.
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    } else {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog);
    }

    // Remove patient from patient service
    this.patientService.clearPatient();

    // Hide Modals
    this.closeAllModals();

    super.ngOnDestroy();
  }

  /** completePageData - Checks to see if all data needed to load worklists is present
   * @return boolean where true means that the page data is complete.
   */
  completePageData(): boolean {
    if (
      this.selectedReviewer &&
      this.selectedAssignedTo &&
      this.reviewDate &&
      this.selectedLocation &&
      this.selectedRules
    ) {
      return true;
    } else {
      return false;
    }
  }

  /** completeWorklistData - Checks to see if all data needed to display worklists is present
   * @return boolean where if the worklist data is complete, then the value is true.
   */
  completeWorklistData(): boolean {
    return this.worklists && this.paging && !this.worklistloaderror;
  }

  private gatherOpenItemsOIDS(): void {
    this.openItemsDictionaryObj = this.openItemsService.getItemsAsDictionaryObject(true);
    if (this.openItemsDictionaryObj) {
      this.openItemsOIDS = this.openItemsDictionaryObj.map((ck) => ck?.OID);
    }
  }

  /** getDefaultReviewer - gets the default reviewier, first from cached user preferences, then from DB.
   * @returns reference to http service for obtaining default reviewer
   */
  getDefaultReviewer(): Observable<DictTerm> {
    return iif(
      () => (this.midasUser?.Preferences?.DefaultReviewer ? true : false),
      of(this.midasUser?.Preferences?.DefaultReviewer),
      this.worklistService.getDefaultReviewer()
    ).pipe(
      tap((response) => {
        this.defaultReviewer = response;
        this.selectedReviewer = this.defaultReviewer?.OID !== 0 ? this.defaultReviewer : this.selectedReviewer;
      })
    );
  }

  /** Load Worklist Rules, save the form first if changes were made.
   * @return list of rules
   */
  loadWorklistRules(): void {
    // Comes in here from either the dictionary on WorklistsFor or from checking/unchecking the includeCompleted checkbox above the worklist on the right.
    if (this.isDirty) {
      // Mirrors variable setup in loadWorklist
      const reviewerOID = this.selectedReviewer?.OID;
      const assignedToOID = this.selectedAssignedTo?.OID || reviewerOID;
      const locationOID = this.selectedLocation?.OID;

      this.subSink.sink = this.worklistService
        .saveWorklistBatch(reviewerOID, assignedToOID, this.reviewDate, locationOID, this.getBatchPayload())
        .subscribe(
          (successful) => {
            if (successful) {
              this.isDirty = false;
              this.saveToast(true);
              // auditlog
              this.accessLogAdd(AccessLogAction.Modify, this.accessLog);
              this.cdr.detectChanges();
              this.executeWorklistRulesLoad();
            }
          },
          (err) => {
            this.saveToast(false);
            console.log(err);
          }
        );
    } else {
      this.executeWorklistRulesLoad();
    }
  }

  /** Load Worklist Rules
   * @return list of rules
   */
  executeWorklistRulesLoad(): void {
    const tRevOID = this.selectedReviewer?.OID;
    if (this.selectedReviewer && tRevOID !== 0) {
      let tAssOID = tRevOID;
      // we're resetting assigned to on all calls which require us to find the default rules.
      if (this.selectedAssignedTo.OID === 0) {
        this.selectedAssignedTo = this.selectedReviewer;
      }
      tAssOID = this.selectedAssignedTo?.OID;
      if (!this.reviewDate) {
        this.reviewDate = this.datePipe.transform(new Date(), 'MM/dd/yyyy');
      }
      const tRevDate = this.reviewDate;
      const tLocOID = this.selectedLocation?.OID;

      if (!this.midasUser) {
        console.log('Error: No User information available for Worklist');
      }

      this.subSink.sink = this.worklistService.getRulesList(tRevOID, tRevDate, tAssOID, tLocOID).subscribe(
        (rulesList) => {
          if (rulesList) {
            if (this.selectedRules?.length === 0) {
              this.selectedRules = rulesList?.Rules;
            }
            this.getWorklistContent();
          } else {
            this.worklistloaderror = 'No active worklists.';
          }
        },
        (err) => console.log(err)
      );
    }
  }

  /** getWorklistContent prepares system to query database for actual worklist rows */
  getWorklistContent(): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    const reviewDate = this.reviewDate;
    const reviewerOID = this.selectedReviewer.OID;
    const assignedToOID = this.selectedAssignedTo?.OID || reviewerOID;
    const locationOID = this.selectedLocation?.OID || 0;

    this.incomplete = !(this.includecompleted === true); // the checkbox value when unchecked is undefined.
    const tIncomplete = this.incomplete;
    // Cache returns 0 as default reviewer if there isn't one.
    if (this.selectedReviewer.OID !== 0) {
      this.updateMyFooter({
        componentKey: 'STW|' + this.selectedReviewer.OID,
        description: this.selectedReviewer.Name.replace(',', ', '),
      });

      this.subSink.sink = this.worklistService
        .getWorklistContent(reviewerOID, assignedToOID, reviewDate, locationOID, tIncomplete, this.selectedRules)
        .subscribe(
          (response) => {
            this.spinner.hide();
            this.loadWorklist(response);
          },
          (err) => {
            this.spinner.hide();
            console.log(err);
            this.cols.unfrozen = null;
            this.cols.frozen = null;
            this.worklists = null;
            this.currentRow = 0;
            this.previousRow = 0;
            this.paging = { TotalBatches: 0, TotalCases: 0, WorkID: null, BatchNumber: null, SelectedBatch: null };
            this.worklistloaderror = 'No results found.';
          }
        );
    }
  }

  /** Load Worklist - Used to prepare database rows for display in UI
   * @param worklistData - any - JSON object containing worklist rows from database
   * @param fromOptions - boolean - Defaults to false - Used to determine whether the load is coming from the Worklist Options or not. Changes error display if needed
   * @return reference to http service for obtaining worklist
   */
  loadWorklist(worklistData: SmarTrackWorklistUIUXCasesWrapper, fromOptions = false): void {
    if (worklistData.Worklists) {
      // TODO Until we are completely in Angular we are sending .Net column headings back.
      this.columnSettings = { ...worklistData.ColumnSettings };
      this.prepColumns(worklistData);
      this.worklists = this.initializeHideNextReview(this.fillStatus(worklistData.Worklists));
      this.currentRow = 0;
      this.previousRow = 0;

      this.populateReviewError();
      this.paging = {
        TotalBatches: worklistData.TotalBatches,
        TotalCases: worklistData.TotalCases,
        WorkID: worklistData.WorkID,
        BatchNumber: worklistData.BatchNumber,
        SelectedBatch: null,
      };
      if (worklistData.RuleInfo) {
        this.rulesInfo = worklistData.RuleInfo;
      } else {
        this.rulesInfo = [];
      }

      // set Special Instructions to local var.
      if (worklistData.SpecialInstructions) {
        this.setSpecialInstructions(worklistData.Worklists, worklistData.RuleInfo, worklistData.SpecialInstructions);
      } else {
        // special instructions is not returned if it's empty
        this.specialInstructions = [];
      }

      // audit log
      if (!this.accessLogID) {
        this.accessLogAdd(AccessLogAction.Access, this.accessLog);
      }

      this.worklistloaderror = null;
      this.openPatientHeader(0);
    } else {
      this.cols.unfrozen = null;
      this.cols.frozen = null;
      this.worklists = null;
      this.currentRow = 0;
      this.previousRow = 0;
      this.paging = { TotalBatches: 0, TotalCases: 0, WorkID: null, BatchNumber: null, SelectedBatch: null };
      if (fromOptions) {
        this.toastService.genericToast('No worklist information to display', '', 'warning');
      } else {
        this.worklistloaderror = 'No results found.';
      }
    }
    this.cdr.detectChanges();
  }

  /** Prep Columns will prepare the columns object which is used for drawing the PrimeNg Table
   * @param worklistResult is the result object from the worklist REST service call.
   */
  prepColumns(worklistResult: SmarTrackWorklistUIUXCasesWrapper) {
    let nFrozenCols = 1;
    const storedFrozenCols = this.commonPropertiesService.getMidasCareManagementWLFP();
    if (storedFrozenCols) {
      nFrozenCols = storedFrozenCols;
    }
    if (nFrozenCols > worklistResult.ColumnSettings.Columns.length - 2) {
      nFrozenCols = worklistResult.ColumnSettings.Columns.length;
    }
    if (nFrozenCols < 1) {
      nFrozenCols = 1;
    }
    let nFrozenColWidth = 0;
    const pColumns = worklistResult.ColumnSettings.Columns;
    for (let i = pColumns.length - 1; i >= 0; i--) {
      if (pColumns[i].ColumnType === SmarTrackWorklistColumnType.NextReview && pColumns[i].Width < 123) {
        pColumns[i].Width = 126;
      }
      if (pColumns[i].ColumnType === SmarTrackWorklistColumnType.AdmitStatus && pColumns[i].Width < 100) {
        pColumns[i].Width = 100;
      }
      if (!pColumns[i].Visible) {
        pColumns.splice(i, 1);
      }
      if (i < nFrozenCols) {
        nFrozenColWidth += pColumns[i].Width;
      }
    }
    this.cols.frozen = pColumns.slice(0, nFrozenCols);
    this.cols.unfrozen = pColumns.slice(nFrozenCols, pColumns.length);
    this.frozenWidth = nFrozenColWidth + 'px';
  }

  /** track when columns are resized and adjust the source data to match.
   * @param event is not used.  It is there for later if needed.
   */
  trackColResize() {
    // "Any" type enforced by PrimeNG.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const st: any = {};
    this.wlTable.saveColumnWidths(st);
    for (let i = 0; i < this.cols.frozen.length; i++) {
      this.cols.frozen[i].Width = +st.columnWidths.split(',')[i];
    }
    for (let i = 0; i < this.cols.unfrozen.length; i++) {
      this.cols.unfrozen[i].Width = +st.columnWidths.split(',')[i + this.cols.frozen.length];
    }
    this.getFrozenWidth();
    // this.wlTable.reset();
  }

  /** track when columns are reordered
   * @param event Shares unfrozen columns
   */
  trackColReorder(event: ColReorderEvent) {
    this.cols.unfrozen = event.columns;
  }

  /** getFrozenWidth sets the Frozen Width according to the widths of the existing columns which are frozen. */
  getFrozenWidth() {
    let nFrozenColWidth = 0;
    if (this.cols?.frozen) {
      for (const frozenCol of this.cols.frozen) {
        nFrozenColWidth += frozenCol.Width;
      }
    }
    this.frozenWidth = nFrozenColWidth + 'px';
  }

  /** updateFrozenWidth updates the widths of the frozen area
   * @param cols is the column width definitions that we're using for identifying a frozen width
   */
  updateFrozenWidth(cols: FrozenColumnDefinitions) {
    this.cols = cols;
    this.getFrozenWidth();
    // this.wlTable.reset();
  }

  /** Trigger Batch Load. Maybe Save Worklist First
   * @param BatchNumber is the batchnumber to be loaded
   */
  triggerBatchLoad(BatchNumber: number): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    // If the isDirty flag is set, a save must precede a load.

    if (this.isDirty) {
      // Mirrors variable setup in loadWorklist
      const reviewerOID = this.selectedReviewer?.OID;
      const assignedToOID = this.selectedAssignedTo?.OID || reviewerOID;
      const locationOID = this.selectedLocation?.OID;

      this.subSink.sink = this.worklistService
        .saveWorklistBatch(reviewerOID, assignedToOID, this.reviewDate, locationOID, this.getBatchPayload())
        .subscribe(
          (successful) => {
            this.spinner.hide();
            if (successful) {
              this.isDirty = false;
              this.saveToast(true);
              this.loadBatch(BatchNumber);
            }
          },
          (err) => {
            this.spinner.hide();
            this.saveToast(false);
            console.log(err);
          }
        );
    } else {
      this.loadBatch(BatchNumber);
    }
  }

  /** Load Batch
   * @param BatchNumber is the batchnumber to be loaded
   */
  loadBatch(BatchNumber: number): void {
    this.subSink.sink = this.worklistService.getWorklistBatch(this.paging.WorkID, BatchNumber).subscribe(
      (response) => {
        this.spinner.hide();
        this.worklists = this.fillStatus(response.Worklists);
        this.worklists = this.initializeHideNextReview(this.worklists);
        this.currentRow = 0;
        this.previousRow = 0;
        this.populateReviewError();
        this.paging.BatchNumber = response.BatchNumber;
        if (response.RuleInfo) {
          this.rulesInfo = response.RuleInfo;
        } else {
          this.rulesInfo = [];
        }
        // set Special Instructions to local var.
        if (response.SpecialInstructions) {
          this.setSpecialInstructions(response.Worklists, response.RuleInfo, response.SpecialInstructions);
        } else {
          this.specialInstructions = [];
        }
        // open Patient Header, if applicable
        if (this.worklists?.length > 0) {
          this.openPatientHeader(0);
        }
        this.resetScrollBar();
        this.getWorklistHeight();
        // Reset scroll position for page navigation.
        this.scrollPosition = 0;
        this.scrollPositionleft = 0;
        this.setWorkListScroll();
      },
      (err) => {
        this.spinner.hide();
        console.log(err);
      }
    );
  }

  /** Load batch by page
   * @param batchnumber is the batchnuber to be loaded
   */
  loadBatchByPage(BatchNumber: number) {
    if (Number.isInteger(BatchNumber) && BatchNumber >= 1 && BatchNumber <= this.paging.TotalBatches) {
      this.triggerBatchLoad(BatchNumber);
    }
  }

  /** Initialize and hide next review
   * @param worklists is the array of worklists to be hidden
   * @return worklist array
   */
  initializeHideNextReview(worklists) {
    // TODO - This logic needs to be reworked as HideNextReview and NextReview do not exist in a SmarTrackWorklist.
    if (worklists) {
      for (const worklist of worklists) {
        worklist.HideNextReview = true;
        if (worklist.NextReview != null) {
          worklist.HideNextReview = false;
        }
      }
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      worklists = worklists.filter((worklist) => worklist.PatientName);
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return worklists;
  }

  /**
   * setSpecialInstructions - sets the special instructions for each of the patient rules
   * @param worklists - worklists
   * @param ruleInfo - rule info data
   * @param specialInstructionsInfo - special instructions data
   */
  setSpecialInstructions(worklists, ruleInfo, specialInstructionsInfo: SmarTrackWorklistUIUXSpecialInstructions[]) {
    // If we don't have a worklist array, a ruleInfo array, AND a specialInstructions array, we cannot set Special Instructions.
    this.specialInstructions = [];
    if (worklists && ruleInfo && specialInstructionsInfo) {
      for (let i = 0; i < worklists.length; i++) {
        if (worklists[i].PatientOID !== null && ruleInfo[i].Patient === worklists[i].PatientOID) {
          for (const specialInstructionInfo of specialInstructionsInfo) {
            if (ruleInfo[i].RuleCode) {
              if (specialInstructionInfo.RuleCode === ruleInfo[i].RuleCode) {
                this.specialInstructions[i] = specialInstructionInfo.Instruction;
                break;
              }
            } else {
              if (['URE', 'URSE', 'CDIE', 'CMGRE'].indexOf(ruleInfo[i].Rule) >= 0) {
                // Special Case Rules per DB - URE, URSE, CDIE, CMGRE
                if (specialInstructionInfo.Rule === ruleInfo[i].Rule) {
                  this.specialInstructions[i] = specialInstructionInfo.Instruction;
                  break;
                }
              }
            }
          }
        }
      }
    }
  }

  /** hasSpecialInstructions
   * @param index is the row to be evaluated
   * @return boolean returns true if there are special instructions for the rule
   */
  hasSpecialInstructions(index: number) {
    if (this.specialInstructions) {
      if (this.specialInstructions[index] !== undefined && this.specialInstructions[index] !== null) {
        return true;
      }
    }
    return false;
  }

  /** menuButtonClick - toggle the menu propagation */
  menuButtonClick() {
    this.specialMenuOpen = !this.specialMenuOpen;
  }

  /** openSpecialInstructions -  pop up the modal with the special instructions for the rule
   * @param index is the row to be evaluated
   */
  openSpecialInstructions(index: number) {
    this.specialMenuOpen = true;
    let pSpecialInstructionText = '';
    if (this.specialInstructions && this.specialInstructions[index]) {
      pSpecialInstructionText = this.specialInstructions[index];
    }

    const modalOptions = Utilities.getModalOptions<SpecialinstructionsComponent>(
      {
        title: this.worklists[index].WorklistText,
        textContent: pSpecialInstructionText,
        titlePrefix: 'Special Instructions',
      },
      'specialInstructions-modal'
    );
    this.specialInstructionsRef = this.showModalForComponent(SpecialinstructionsComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.specialInstructionsRef?.content?.formclosed) {
        this.specialMenuOpen = false;
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** wlRowClick processes the row click function.
   * @param index is the index for the worklist item.
   */
  wlRowClick(index: number, columnType: string, headerClicked = false) {
    if (!this.rowClicked) {
      this.rowClicked = true;
      setTimeout(() => {
        this.rowClicked = false;
      }, 1000);
      this.setCurrentRow(index);
      if (!this.specialMenuOpen) {
        let loadEpisode = false;
        if (
          columnType !== SmarTrackWorklistColumnType.AdmitStatus &&
          columnType !== SmarTrackWorklistColumnType.NextReview &&
          columnType !== SmarTrackWorklistColumnType.Notes &&
          (this.currentRow === this.previousRow || headerClicked)
        ) {
          loadEpisode = true;
        }
        let functionCode = this.worklists[index].Rule as MidasFunctions;
        const viewFunc: MidasFunctions | string =
          this.authenticationService?.cmFunctions?.getViewFromEdit(functionCode);
        const edtFunc: MidasFunctions | string = this.authenticationService?.cmFunctions?.getEditFromView(functionCode);
        let wlFuncCode: MidasFunctions | string = functionCode;
        let hasWlAccess: boolean = false;
        // The below logic added to addres the Security where User Security function is different from Worklist Rule Access Function
        // For ex: If User has access to Inquiry functionality(For ex QAI), but the Worklist Rule Access Function is Entry(QAE), then User should
        // be able to access the Worklist item in Inquiry mode provided user has Entry/Inquiry facility access.
        if (this.authenticationService.hasFunctionOrWorklistFunctionSecurity(functionCode, true, true)) {
          wlFuncCode = functionCode;
        } else if (
          viewFunc !== '' &&
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity(viewFunc as MidasFunctions, true, true)
        ) {
          wlFuncCode = viewFunc;
        } else if (
          edtFunc !== '' &&
          this.authenticationService.hasFunctionOrWorklistFunctionSecurity(edtFunc as MidasFunctions, true, true)
        ) {
          wlFuncCode = edtFunc;
        }

        const encounterOID = this.worklists[index]?.EncounterOID;

        if (encounterOID) {
          // Cache Server Method UserHasSecurityForEncounter takes additional optional parameter 'pModuleType' as string with default value of ''
          // and this value will be "1" for Smartrack Worklist functionaliry and "0" for Indicator drill down functionality (which will be used in future)
          this.subSink.sink = this.coreService
            .userHasSecurityForEncounter(wlFuncCode as MidasFunctions, encounterOID, '1')
            .subscribe((securityResponse) => {
              if (securityResponse?.Message) {
                let modalOptions = Utilities.getModalOptions<MessageComponent>(
                  {
                    title: 'Unable to Open Item',
                    message: securityResponse?.Message,
                    icon: MessageIcon.warning,
                    responseButtons: [
                      { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
                    ],
                  },
                  'message-dialog'
                );
                this.messageRef = this.modalService.show(MessageComponent, modalOptions);
              } else {
                hasWlAccess = true;
                this.openPatientHeader(index, loadEpisode, wlFuncCode, hasWlAccess);
              }
            });
        } else {
          hasWlAccess = true;
          this.openPatientHeader(index, loadEpisode, wlFuncCode, hasWlAccess);
        }
      }
    }
  }

  /**
   * Headers click
   * @param event click event
   * @param index index of worklist item
   * @param columnType column type
   */
  headerClick(event, index, columnType) {
    event.stopPropagation();
    this.wlRowClick(index, columnType, true);
  }

  /**
   * Sets current row
   * @param index is the index for the worklist item
   */
  setCurrentRow(index: number) {
    this.previousRow = this.currentRow;
    this.currentRow = index;
  }

  /** Instance Select prepares system to launch correct instance selection (or loads form) for a given worklist row.
   * @param index - number - is the row index to be evaluated
   * *@param worklistFunc: MidasFunctions- Function code for which has access (access checked from both Workkst/system tabs and also checking from userHasSecurityFromEncounter for that functioncode
   * @return list of episodes (if appropriate)
   */
  selectInstance(index: number, worklistFunc: MidasFunctions | string, nonPatientID: string) {
    const patientOID = this.worklists[index]?.PatientOID || 0;
    const nonPatientName = nonPatientID ? this.worklists[index]?.PatientName : null;
    const encounterOID = this.worklists[index]?.EncounterOID || 0;
    const pRule = worklistFunc ? worklistFunc : (this.worklists[index]?.Rule as MidasFunctions);
    const userOID = this.midasUser?.OID;
    //Episode OID for HCM Worklists will be OID2 - Episode ID
    // For microbiology worklists (MICE/MICI), the result OID is also stored in OID2
    const isMicrobiologyRule = pRule === MidasFunctions.MICE || pRule === MidasFunctions.MICI;
    const episodeOID = this.worklistService?.isHCM(this.activeRulesObject[this.worklists[index]?.RuleOID]) || isMicrobiologyRule
      ? this.worklists[index]?.OID2
      : this.worklists[index]?.EpisodeOID;
    this.worklistService.loadHCMFromWorklist = true;

    /**Set review by object - This object is using from concurrent review*/
    this.worklistService.selectedReviewer = {
      OID: this.selectedReviewer?.OID,
      Code: this.selectedReviewer?.Code,
      Name: this.selectedReviewer?.Name,
    };
    /**Ends */

    /**Set selected location  object - This object is using from concurrent review*/
    this.worklistService.selectedLocation = this.selectedLocation;
    /**Ends */
    // const dbAccessReference = this.cmFunctions?.getFunctionFromFunctionCode(pRule)?.GlobalReference;
    const dbAccessReference = this.cmFunctions?.getFunctionFromFunctionCode(pRule as MidasFunctions).GlobalReference;
    //Manually set ruleTriggerTargetFile for HCM Worklists
    // Note: This may need to be expanded upon for additional standardized worklist names when other HCM Modules are implemented.
    const ruleTriggerTargetFile = this.worklistService?.isHCM(this.activeRulesObject[this.worklists[index]?.RuleOID])
      ? 'MIDUR'
      : this.activeRulesObject[this.worklists[index]?.RuleOID]?.TargetFile || '';
    const dbFilePrefix = ruleTriggerTargetFile?.split('(')[0];
    // Rule's "Appear more than once" setting. Undefined when the rule has no loaded definition (e.g. HCM).
    const worklistDupsOK: boolean = this.activeRulesObject[this.worklists[index]?.RuleOID]?.WorklistDupsOK;
    const accessFocusType = this.authenticationService?.isAFocusRule(pRule as MidasFunctions);
    if (!accessFocusType) {
      // Access Function is not Focus
      this.launchLookupOrEpisode(
        pRule as MidasFunctions,
        patientOID,
        encounterOID,
        episodeOID,
        null,
        userOID,
        dbAccessReference,
        dbFilePrefix,
        nonPatientID,
        nonPatientName,
        nonPatientName ? { NonPatientName: nonPatientName } : {},
        worklistDupsOK
      );
    } else {
      // Access Function is Focus
      if (dbFilePrefix === 'MIDFOC') {
        // Trigger Function is Focus
        const focusOID = Number(ruleTriggerTargetFile?.split('(')[1].split(',')[0]);
        const getParams = {
          BasicInfoOnly: true,
          FormOID: focusOID,
        };
        this.subSink.sink = this.coreService?.requestUserFormGet(getParams).subscribe((formData) => {
          const formItem = formData;
          if (accessFocusType === formItem?.Type) {
            // Focus Access and Trigger are at the same level. Open the form or episode select.
            const addlParams = {
              MatchString: '',
              Level: formItem?.Type as FunctionLevel,
              InquiryMode: pRule === 'FCI' || pRule === 'FPRI',
              NonPatientName: nonPatientName,
              MatchingAccessFunction: accessFocusType === formItem?.Type,
            };

            this.launchLookupOrEpisode(
              pRule as MidasFunctions,
              patientOID,
              encounterOID,
              episodeOID,
              { OID: focusOID, Name: formItem?.Name },
              userOID,
              dbAccessReference,
              dbFilePrefix,
              nonPatientID,
              nonPatientName,
              addlParams,
              worklistDupsOK
            );
          } else {
            // Access and Trigger Focus levels are different. Open Focus Lookup to get focus form.
            this.openFocusLookup(pRule, patientOID, encounterOID);
          }
        });
      } else {
        // Access function is focus, but trigger is not. Open Focus Lookup to get focus form
        this.openFocusLookup(pRule, patientOID, encounterOID);
      }
    }
  }

  /** launchLookupOrEpisode checks access function for all necessary OIDs and either launches the correct lookup or launches the episode directly
   * @param pRule - string - Access Function for entry
   * @param patientOID - number - Internal OID for patient
   * @param encounterOID - number - Internal OID for encounter
   * @param episodeOID - number - Internal OID for episode/instance
   * @param focusDefn - {} - JSON object containing focus definition or null
   * @param sessionID - number - Internal OID for session
   * @param userOID - number - Internal OID for user
   * @param dbAccessReference - string - string version of access global array for database for access function
   * @param dbFilePrefix - string - access global string for database for trigger function
   * @param nonPatientID - any - ID Value for non-patients
   * @param nonPatientName - any - Name Value for non-patients
   * @param worklistDupsOK - boolean - Rule's "Appear more than once" setting; checked loads the form, unchecked opens the episode modal
   */
  launchLookupOrEpisode(
    pRule: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    focusDefn: { Name: string; OID: number },
    userOID: number,
    dbAccessReference: string[],
    dbFilePrefix: string,
    nonPatientID: string,
    nonPatientName: string,
    addlParams: EpisodeLUParameters,
    worklistDupsOK?: boolean
  ) {
    const dbAccessReferenceArray = dbAccessReference;
    // .Net hardcodes nonPatientOID as the third->end characters of the nonPatient ID
    const nonPatientOID = nonPatientID ? Number.parseInt(nonPatientID.substring(2) || nonPatientID, 10) : null;
    const featureLevel = this.cmFunctions.getFunctionFromFunctionCode(pRule)?.FeatureLevel;
    // "Appear more than once" drives the choice for patients and non-patients alike. When the rule does not
    // carry the setting, fall back to checking that the trigger matches the access function and the row has
    // its EpisodeOID (evaluated before the non-patient branch below swaps in the non-patient OID).
    const dbAccessReferenceArrayCondition =
      worklistDupsOK ?? !!(dbAccessReferenceArray?.find((data) => data === dbFilePrefix) && episodeOID);
    switch (featureLevel) {
      case FeatureLevel.Patient:
        if (patientOID > 0) {
          this.loadFeatureOrGetEpisodes(
            dbAccessReferenceArrayCondition,
            pRule,
            patientOID,
            0,
            episodeOID,
            focusDefn,
            userOID,
            null,
            null,
            addlParams
          );
        } else {
          // Something has gone horribly wrong. Can this even happen?
        }
        break;
      case FeatureLevel.Encounter:
        if (patientOID > 0) {
          if (encounterOID > 0) {
            // For microbiology worklists (MICE/MICI), fetch micro results and show episode selection
            const isMicrobiologyRule = pRule === MidasFunctions.MICE || pRule === MidasFunctions.MICI;
            if (isMicrobiologyRule) {
              this.subSink.sink = this.microbiologyService.getMicroResults(encounterOID).subscribe({
                next: (response) => {
                  const results = response?.Results || [];
                  if (results.length > 0) {
                    const episodeLUResults: EpisodeLUResults = {
                      FunctionCode: pRule,
                      PatientOID: patientOID,
                      EncounterOID: encounterOID,
                      Caption: 'Microbiology results',
                      ColumnHeaders: ['Collect date/time', 'Test', 'Culture source', 'Organism', 'Status', 'Last update', 'Review status', 'Attach/Import'],
                      Episodes: results.map((r) => ({
                        OID: r.OID,
                        Fields: [
                          r.CollectDate ? `${r.CollectDate} ${r.CollectTime || ''}`.trim() : '',
                          r.DiagnosticTest?.Name || '',
                          r.CultureSource?.Name || '',
                          r.Organisms?.map((o) => o.Organism?.Name).filter(Boolean).join(', ') || '',
                          r.ResultStatus || '',
                          r.LastUpdateDate ? `${r.LastUpdateDate} ${r.LastUpdateTime || ''}`.trim() : '',
                          r.ResultReviewStatus?.Name || '',
                          r.AttachImportFlag || '',
                        ],
                        IsSecured: false,
                      } as EpisodeLUResultsEpisode)),
                    };
                    // Fetch patient info for episode lookup
                    const tPayload: PatLUParams = {
                      FunctionCode: pRule,
                      MaxToReturn: 100,
                      PatientOID: patientOID,
                      UserOID: userOID,
                    };
                    this.subSink.sink = this.patientService.lookUp(tPayload).subscribe((patResponse) => {
                      this.selectedPatient = patResponse.Patients[0];
                      if (encounterOID && this.selectedPatient?.Encounters) {
                        this.selectedEncounter = this.selectedPatient?.Encounters.find((data) => data.OID === encounterOID);
                      }
                      this.openEpisodeLookup(episodeLUResults, this.selectedEncounter, null, focusDefn);
                    });
                  } else {
                    // No results found, create new
                    this.loadFeature(patientOID, encounterOID, 0, focusDefn, pRule, '');
                  }
                },
                error: () => {
                  this.toastService.genericToast('Unable to get microbiology results.', '', 'warning');
                },
              });
            } else if (dbAccessReferenceArrayCondition) {
              this.loadFeature(patientOID, encounterOID, episodeOID, focusDefn, pRule, null);
            } else {
              // For support service, need to check support service entries.
              if (pRule === MidasFunctions.URSE) {
                if (episodeOID !== 0) {
                  const navParam = {
                    episodeOID,
                  };
                  this.loadFeature(patientOID, encounterOID, 0, focusDefn, pRule, null, navParam);
                } else {
                  this.subSink.sink = this.hcmApiService
                    ?.getHCMSupport(encounterOID, episodeOID, false)
                    .subscribe((epiresponse: HCMSupportHCMExtendSupportScreen) => {
                      if (
                        epiresponse?.Data?.PatientSupportServices &&
                        epiresponse?.Data?.PatientSupportServices.length > 0
                      ) {
                        const tPayload: PatLUParams = {
                          FunctionCode: this.functioncode,
                          MaxToReturn: 100,
                          PatientOID: patientOID,
                          UserOID: userOID,
                        };
                        this.subSink.sink = this.patientService.lookUp(tPayload).subscribe((response) => {
                          this.selectedPatient = response.Patients[0];
                          if (encounterOID && this.selectedPatient?.Encounters) {
                            this.selectedEncounter = this.selectedPatient?.Encounters.find(
                              (data) => data.OID === encounterOID
                            );
                          }

                          this.openSupportServiceEpisodes(
                            pRule,
                            epiresponse?.Data,
                            patientOID,
                            encounterOID,
                            focusDefn
                          );
                        });
                      } else {
                        this.loadFeature(patientOID, encounterOID, episodeOID, focusDefn, pRule, null);
                      }
                    });
                }
              } else {
                this.getEpisodes(
                  pRule,
                  encounterOID,
                  patientOID,
                  userOID,
                  episodeOID,
                  nonPatientID,
                  nonPatientName,
                  focusDefn,
                  addlParams
                );
              }
            }
          } else {
            this.openEncounterLookup(patientOID, pRule);
          }
        } else {
          // Something has gone horribly wrong. Can this even happen?
        }
        break;
      case FeatureLevel.Episode:
        if (patientOID > 0) {
          if (encounterOID > 0) {
            // Medical Records (MRE/MRI) always requires the episode selection popup so the user can
            // choose which medical record structure to open. Unlike other episode-level modules,
            // a single encounter may contain multiple focus structures, so direct navigation is
            // never appropriate — always fetch episodes and present the selection modal.
            if (
              dbAccessReferenceArrayCondition &&
              pRule !== MidasFunctions.MRE &&
              pRule !== MidasFunctions.MRI
            ) {
              // The same trigger is launching the access function, and we have all information. Load the form directly.
              this.loadFeatureOrGetEpisodes(
                dbAccessReferenceArrayCondition,
                pRule,
                patientOID,
                encounterOID,
                episodeOID,
                focusDefn,
                userOID,
                nonPatientID,
                nonPatientName,
                addlParams
              );
            } else {
              this.getEpisodes(
                pRule,
                encounterOID,
                patientOID,
                userOID,
                episodeOID,
                nonPatientID,
                nonPatientName,
                focusDefn,
                addlParams
              );
            }
          } else if (encounterOID === 0) {
            if (
              pRule === MidasFunctions.FPE ||
              pRule === MidasFunctions.FCI ||
              pRule === MidasFunctions.FEE ||
              pRule === MidasFunctions.FPRE ||
              pRule === MidasFunctions.FPRI
            ) {
              this.getEpisodes(
                pRule,
                encounterOID,
                patientOID,
                userOID,
                episodeOID,
                nonPatientID,
                nonPatientName,
                focusDefn,
                addlParams
              );
            } else {
              this.openEncounterLookup(patientOID, pRule);
            }
          }
        } else {
          // In a non patient situation, the non patient OID is the episode OID. In Focus Process this is not true.
          if (pRule !== 'FPRE' && pRule !== 'FPRI') {
            episodeOID = nonPatientOID;
          }
          // Same decision as patients: a single-episode row loads the form, otherwise pick from the episode modal.
          this.loadFeatureOrGetEpisodes(
            dbAccessReferenceArrayCondition,
            pRule,
            0,
            0,
            episodeOID,
            focusDefn,
            userOID,
            nonPatientID,
            nonPatientName,
            addlParams
          );
        }
        break;
      case FeatureLevel.Employee:
        if (patientOID > 0) {
          // EmployeeOID already rides the patientOID slot (the worklist row resolves it server-side).
          // Workers Comp's case OID rides the episodeOID slot (nonPatientOID, per legacy SmarTrackWorklist.vb:4440);
          // Employee Health has no record OID in its route, so episodeOID stays 0 for EMHE/EMHI.
          const employeeEpisodeOID = pRule === MidasFunctions.WKCPE || pRule === MidasFunctions.WKCPI ? nonPatientOID : 0;
          if (dbAccessReferenceArrayCondition) {
            this.loadFeature(patientOID, 0, employeeEpisodeOID, focusDefn, pRule, nonPatientName);
          } else {
            this.getEpisodes(
              pRule,
              0,
              patientOID,
              userOID,
              employeeEpisodeOID,
              nonPatientID,
              nonPatientName,
              focusDefn,
              addlParams
            );
          }
        } else {
          this.openMessage('Unable to Open Item', 'The selected employee could not be found.', MessageIcon.warning, [
            { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ]);
        }
        break;
      default:
        this.openMessage(
          'Unable to Open Item',
          'Worklist definition is incorrectly set up for opening this entry.',
          MessageIcon.warning,
          [{ text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close }]
        );
    }
  }

  /** loadFeatureOrGetEpisodes is the shared worklist decision for patient and non-patient rows alike.
   * @param canLoadDirectly - boolean - True when the row identifies a single episode ("Appear more than once" checked)
   * @param pRule - string - Access Function for entry
   * @param patientOID - number - Internal OID for patient (0 for non-patients)
   * @param encounterOID - number - Internal OID for encounter (or 0)
   * @param episodeOID - number - Internal OID for episode/instance
   * @param focusDefn - {} - JSON object containing focus definition or null
   * @param userOID - number - Internal OID for user
   * @param nonPatientID - string - ID Value for non-patients
   * @param nonPatientName - string - Name Value for non-patients
   * @param addlParams - {} - Additional parameters for the episode lookup
   */
  private loadFeatureOrGetEpisodes(
    canLoadDirectly: boolean,
    pRule: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    focusDefn: { Name: string; OID: number },
    userOID: number,
    nonPatientID: string,
    nonPatientName: string,
    addlParams: EpisodeLUParameters
  ) {
    if (canLoadDirectly) {
      // The same trigger is launching the access function, and we have all information. Load the form directly.
      this.loadFeature(patientOID, encounterOID, episodeOID, focusDefn, pRule, nonPatientName);
    } else {
      this.getEpisodes(
        pRule,
        encounterOID,
        patientOID,
        userOID,
        episodeOID,
        nonPatientID,
        nonPatientName,
        focusDefn,
        addlParams
      );
    }
  }

  openSupportServiceEpisodes(functioncode, episodeData: HCMSupport, patientOID, encounterOID, focusDefn) {
    const modalOptions = Utilities.getModalOptions<SupportSiteEpisodeselectComponent>(
      {
        functionCode: functioncode,
        episoderesult: episodeData?.PatientSupportServices,
        patient: this.selectedPatient,
        encounter: this.selectedEncounter,
      },
      'select-support-service-entry-modal'
    );
    this.episodeSelectRef = this.modalService.show(SupportSiteEpisodeselectComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      finishedSubscriber.unsubscribe();
      if (this.episodeSelectRef?.content?.formResult) {
        this.lockingService.removeLock(episodeData.LockID);
        if (this.episodeSelectRef?.content?.formResult === 'NEW') {
          this.loadFeature(patientOID, encounterOID, 0, focusDefn, functioncode, null);
        } else {
          const navParam = {
            episodeOID: this.episodeSelectRef?.content?.formResult?.OID,
          };
          this.loadFeature(patientOID, encounterOID, 0, focusDefn, functioncode, null, navParam);
        }
      }
    });
  }

  /** openEncounterLookup is used to find an encounter using the patient lookup but suppressing most of the patient lookup controls.
   * @param patientOID - number - OID for the patient
   * @param accessFunction - string - Access Function code to populate encounter lookup and drive to next function.
   */
  openEncounterLookup(patientOID: number, accessFunction: MidasFunctions) {
    // Need to go into patient lookup to establish encounter
    this.markTraversal();
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      {
        cmFunction: { FunctionCode: accessFunction },
        enteringPatientOID: patientOID,
      },
      'encounter-lookup-modal'
    );
    this.patientLookupRef = this.modalService.show(PatientlookupComponent, modalOptions);
  }

  /**
   * openFocusLookup configures the lookup and opens the modal to allow a user to select a Focus form
   * @param accessFunction - string - The access function configured in the worklist rule
   * @param patientOID - number - The OID for the patient, or 0.
   * @param encounterOID - number - The OID for the encounter, or 0.
   */
  openFocusLookup(accessFunction: string, patientOID: number, encounterOID: number) {
    let userFocusPermissions = '';
    let isInquiry = false;
    switch (accessFunction) {
      case 'FEE':
        userFocusPermissions = 'E,';
        break;
      case 'FPE':
        userFocusPermissions = 'P,';
        break;
      case 'FCI':
        userFocusPermissions = 'E,P,';
        isInquiry = true;
        break;
      case 'FPRE':
        userFocusPermissions = 'PR,';
        break;
      case 'FPRI':
        userFocusPermissions = 'PR,';
        isInquiry = true;
        break;
    }
    const patientInfo = this.patientService.getPatient()?.Info;
    let selectedPatient;
    let selectedPatientText;
    if (patientOID > 0) {
      selectedPatient = { OID: patientOID, Name: patientInfo.Name };
      selectedPatientText = patientInfo.Name + ' - DOB ' + patientInfo.DOB;
    }
    let selectedEncounter;
    if (encounterOID > 0) {
      selectedEncounter = {
        OID: encounterOID,
        StartDate: patientInfo.EncStartDate + ' ' + (patientInfo?.EncStartTime || ''),
      };
    }
    this.markTraversal();
    const modalOptions = Utilities.getModalOptions<FocuslookupComponent>(
      {
        uiFunctionCode: 'WKLST',
        userFocusPermissions,
        isInquiry,
        selectedPatient,
        selectedPatientText,
        selectedEncounter,
      },
      'focus-lookup-modal'
    );
    this.focusLookupRef = this.showModalForComponent(FocuslookupComponent, modalOptions);
  }

  /** getEpisodes goes to the database and pulls the episodes for the given parameter arguments
   * @param pRule - string - The function code for the access function
   * @param encounterOID - number - The OID for the selected encounter (or 0)
   * @param sessionID - number - The active session
   * @param patientOID - number - The OID for the selected patient (or 0)
   * @param userOID - number - The logged in user's OID
   * @param episodeOID - number - The OID for the selected episode (or 0 for new)
   * @param nonPatientID - The ID for a non patient
   * @param nonPatientName - The name for a non patient
   * @param focusDefn - {} - The name and OID for the focus form selected, if a focus form.
   * @param addlParams - {} - Additional parameters as needed.
   */
  getEpisodes(
    pRule: MidasFunctions,
    encounterOID: number,
    patientOID: number,
    userOID: number,
    episodeOID: number,
    nonPatientID,
    nonPatientName,
    focusDefn: { Name: string; OID: number },
    addlParams: EpisodeLUParameters
  ) {
    // Medical Records (MRE/MRI) requires Level: Encounter in addlParams for the episode lookup API
    // to return episode results. Without it the server returns metadata but no Episodes array.
    if (pRule === MidasFunctions.MRE || pRule === MidasFunctions.MRI) {
      addlParams = { ...addlParams, Level: FunctionLevel.Encounter };
    }
    return this.coreService
      .getEpisodes(pRule, encounterOID, patientOID, userOID, focusDefn?.OID, false, addlParams)
      .subscribe(
        (epResponse) => {
          if (epResponse.Episodes && epResponse.Episodes.length > 0) {
            // use later for the form which will allow users to open different events.
            this.episodes = epResponse.Episodes;
            const isMicrobiologyRule = pRule === MidasFunctions.MICE || pRule === MidasFunctions.MICI;
            if (nonPatientID) {
              const nonPatient = {
                OID: episodeOID,
                Name: nonPatientName,
                NonPatientName: nonPatientName,
              } as DictTerm;
              this.openEpisodeLookup(epResponse, null, nonPatient, focusDefn);
            } else if (
              episodeOID &&
              !isMicrobiologyRule &&
              // addlParams?.MatchingAccessFunction && <--- This is necessary. Cannot open a feature if the trigger is patient and the access is encounter. Could refactor, but logic is needed
              this.episodes.find((data) => data.OID === episodeOID) &&
              // Medical Records (MRE/MRI) must always present the episode selection popup so the user
              // can choose which medical record structure to open for the encounter.
              pRule !== MidasFunctions.MRE &&
              pRule !== MidasFunctions.MRI
            ) {
              this.loadFeature(patientOID, encounterOID, episodeOID, focusDefn, pRule, '');
            } else {
              const tPayload: PatLUParams = {
                FunctionCode: this.functioncode,
                MaxToReturn: 100,
                PatientOID: patientOID,
                UserOID: userOID,
              };
              this.subSink.sink = this.patientService.lookUp(tPayload).subscribe((response) => {
                this.selectedPatient = response.Patients[0];
                if (encounterOID && this.selectedPatient?.Encounters) {
                  this.selectedEncounter = this.selectedPatient?.Encounters.find((data) => data.OID === encounterOID);
                }
                this.openEpisodeLookup(epResponse, this.selectedEncounter, null, focusDefn);
              });
            }
          } else {
            // No episodes found, create a new episode.
            this.loadFeature(patientOID, encounterOID, 0, focusDefn, pRule, nonPatientName);
          }
        },
        (err) => {
          console.log(err);
          this.toastService.genericToast('Unable to get episode information.', '', 'warning');
        }
      );
  }

  /** Open Patient Header
   * @param index is the index in the worklist array
   * @param loadEpisode : boolean - Defaults to false
   * @param wlFunctionCode: MidasFunctions- Functioncode which is retrieved from  System and worklist access and also from checking the securityfor Encounter
   * @param hasWorklistAccess: boolean
   * @return reference to http service that obtains patient information
   */
  private openPatientHeader(
    index: number,
    loadEpisode: boolean = false,
    wlFunctionCode?: MidasFunctions | string,
    hasWorklistAccess?: boolean
  ) {
    this.selectedArea = index;
    const patientOID = this.worklists[index].PatientOID;
    const encounterOID = this.worklists[index].EncounterOID;
    const rule = wlFunctionCode;

    const nonPatientID: string =
      rule === 'FPRE' || rule === 'FPRI' ? this.worklists[index].OID2.toString() : this.worklists[index].NonPatientID;
    const thePat = patientOID ? this.patientService.getPatient() : null;
    let updatePatientInfo = true;

    if (thePat) {
      if (thePat.Info.EncounterOID === encounterOID && thePat.Info.PatientOID === patientOID) {
        updatePatientInfo = false;
      }
    } else if (nonPatientID) {
      this.patientService.clearPatient();
      this.patientService.setNonPatient(this.worklists[index].PatientName, rule === 'FPRE' || rule === 'FPRI');
      updatePatientInfo = false;
    }
    if (updatePatientInfo) {
      return this.patientService.getPatDemo(patientOID, encounterOID).subscribe(
        (response) => {
          this.patientService.setPatient(response);
          if (loadEpisode && hasWorklistAccess) {
            this.selectInstance(index, wlFunctionCode, null);
          }
        },
        (err) => {
          console.log(err);
          this.toastService.genericToast('Could Not Load Entry', '', 'error');
        }
      );
    } else if (loadEpisode && hasWorklistAccess) {
      if (thePat) {
        this.selectInstance(index, wlFunctionCode, null);
      } else if (nonPatientID) {
        // .Net hardcodes nonPatientOID as the third-end characters of the nonPatient ID
        const nonPatientOID = Number.parseInt(nonPatientID.substring(2) || nonPatientID, 10);
        if (nonPatientOID !== 0) {
          /* Focus Process will need to be handled at some point */
          if (rule === 'FPRE' || rule === 'FPRI') {
            this.subSink.sink = this.coreService
              .doesFocusEpisodeExist(this.worklists[index].OID2, this.worklists[index].EpisodeOID)
              .subscribe((response) => {
                if (!response) {
                  const errorMessage = this.wlUtilities.getMissingEpisodeError(
                    rule,
                    this.worklists[index]?.PatientName
                  );
                  this.openMessage('Unable to Open Item', errorMessage, MessageIcon.warning, [
                    {
                      text: 'Close',
                      value: 'Close',
                      buttonType: MessageButtonType.primary,
                      action: MessageAction.close,
                    },
                  ]);
                } else {
                  this.selectInstance(index, wlFunctionCode, nonPatientID);
                }
              });
          } else {
            switch (rule) {
              case 'PRE':
              case 'PRI':
              case 'RE':
              case 'RI':
              case 'CME':
              case 'CMI':
              case 'EMHE':
              case 'EMHI':
              case 'WKCPE':
              case 'WKCPI': {
                // (SD 1569173)
                // Set the dictionary enum directly - this is only necessary for non-patient worklists.
                //  OIDs are not unique across both dictionaries and data modules (e.g. '36' is for 'Patient Relation' module and 'Risk Outcomes' dictionary)
                //  so we don't want to rely on the order the enums are defined in the DictionaryEnum
                const dictionary =
                  rule === 'PRE' || rule === 'PRI'
                    ? DictionaryEnum.PatientRelations
                    : rule === 'RE' || rule === 'RI'
                    ? DictionaryEnum.RiskManagement
                    : rule === 'CME' || rule === 'CMI'
                    ? DictionaryEnum.ClaimsManagement
                    : rule === 'EMHE' || rule === 'EMHI'
                    ? DictionaryEnum.EmployeeHealth
                    : DictionaryEnum.WorkersCompensation;
                this.subSink.sink = this.coreService.doesDictionaryOIDExist(dictionary, nonPatientOID).subscribe(
                  (response) => {
                    if (!response) {
                      // Error!
                      const errorMessage = this.wlUtilities.getMissingEpisodeError(
                        rule,
                        this.worklists[index]?.PatientName
                      );
                      this.openMessage('Unable to Open Item', errorMessage, MessageIcon.warning, [
                        {
                          text: 'Close',
                          value: 'Close',
                          buttonType: MessageButtonType.primary,
                          action: MessageAction.close,
                        },
                      ]);
                    } else {
                      this.selectInstance(index, wlFunctionCode, nonPatientID);
                    }
                  },
                  () => {
                    console.error('Episode Exist Check failed. Continuing.');
                    this.selectInstance(index, wlFunctionCode, nonPatientID);
                  }
                );
                break;
              }
              default:
                this.openMessage(
                  'Cannot Open Item',
                  'Worklist definition is incorrectly set up for opening a Non-Patient entry.',
                  MessageIcon.warning,
                  [
                    {
                      text: 'Close',
                      value: 'Close',
                      buttonType: MessageButtonType.primary,
                      action: MessageAction.close,
                    },
                  ]
                );
                break;
            }
          }
        } else {
          this.selectInstance(index, wlFunctionCode, nonPatientID);
        }
      }
    }
    // Store data in session when selecting a patient so that when we reselect the worklist we've got the latest selection.
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }
    this.cdr.detectChanges();
  }

  /** Fill Status
   * @param worklists is the array of worklists
   * @return worklist array
   */
  fillStatus(worklists: SmarTrackWorklist[]): SmarTrackWorklist[] {
    if (worklists) {
      for (const worklist of worklists) {
        if (!worklist.Status) {
          worklist.Status = { OID: 0, Code: '', Name: 'New' };
        } else {
          worklist.Status.Name = this.utils.toPascalCase(worklist.Status.Name);
        }
        this.displayStatus(worklist);
      }
    }
    return worklists;
  }

  /** Display Status
   * @param theworklist is the worklist of which the status is to be displayed
   */
  displayStatus(theworklist) {
    /* IF the worklist starts with: "HCM Concurrent Review" ? or "HCM Support:" ? or "CCM Referral:" ? or "HCM CDI Review:" ? THEN
      IF the status in that cell is not COMPLETE THEN
      IF the status in that cell on load is TO BE DELETED then it will return DELETED to that cell.
      ELSE the system will create a list on the fly including DELETE, PENDING, and <blank>
      ELSE
      If the user has permission and the Rule in play is not "FP" ?, AND EITHER TraverseToEpisode is true
      OR the WorkListText is not equal to the Rule Italicize the value in box
        If the status is COMPLETE than the next review date cannot be entered
        The status box becomes a combo box with ListItems1 bound to it (COMPLETE, PENDING, <blank>)
      */

    theworklist.statuslist = [];

    for (const status of this.statuses) {
      if (
        theworklist.WorklistText.startsWith('HCM Concurrent Review') ||
        theworklist.WorklistText.startsWith('HCM Support:') ||
        theworklist.WorklistText.startsWith('CCM Referral:') ||
        theworklist.WorklistText.startsWith('HCM CDI Review:')
      ) {
        // For HCM, Only allow NEW and DELETE
        if (status.OID === 0 || status.OID === 2) {
          theworklist?.statuslist?.push(status);
        }
        //Add pending status to the status dropdown select list,if the worklist is status is not new.
        if (theworklist?.Status?.OID !== 0 && status.OID === 4) {
          theworklist.statuslist.push(status);
        }
        //Add complete status to the status dropdown select list, if the worklist status is already complete,
        //so the combo box can resolve its label instead of showing the raw OID.
        if (theworklist?.Status?.OID === 1 && status.OID === 1) {
          theworklist.statuslist.push(status);
        }
      } else if (status.OID !== 2) {
        theworklist.statuslist.push(status);
      }
    }
  }

  /** Handle resize event
   * @param event is the event to be handled
   * @return boolean flag (always true)
   */
  onResize(event, elementName = '') {
    // onResize  Forces the DOM to update.
    if (elementName !== '') {
      this.elementWidths[elementName] = event.newWidth;
    }
    return true;
  }

  /** Get Selected Area Class
   * @param index : number - is the index in the worklist array
   * @param type : string - indicates the kind of area
   * @return class name for area
   */
  getSelectedAreaClass(index: number, type: string) {
    let returnValue = '';
    if (!this.worklists[index]) {
      return returnValue;
    }
    if (this.selectedArea === null) {
      return returnValue;
    }
    if (this.selectedArea === index && type === 'header') {
      returnValue = 'worklist-selected-range top';
    } else if (
      this.selectedArea === index ||
      this.wlUtilities.matchingPatients(this.worklists[index], this.worklists[this.selectedArea]) ||
      this.wlUtilities.matchingNonPatients(this.worklists[index], this.worklists[this.selectedArea])
    ) {
      if (this.worklists.length === index + 1) {
        returnValue = 'worklist-selected-range bottom';
      } else {
        returnValue =
          this.wlUtilities.matchingPatients(this.worklists[index], this.worklists[index + 1]) ||
          this.wlUtilities.matchingNonPatients(this.worklists[index], this.worklists[index + 1])
            ? 'worklist-selected-range mid'
            : 'worklist-selected-range bottom';
      }
    }
    if (type !== 'header') {
      if (this.worklists[index].RuleOID && !this.activeRulesObject[this.worklists[index].RuleOID]?.DefaultFunction) {
        returnValue += ' noAccess';
        this.tooltip = 'There is no Entry type associated with this Worklist Item.';
      } else if (!this.worklistRuleAvailable(this.worklists[index].RuleOID)) {
        returnValue += ' noAccess';
        this.tooltip = 'Cannot Open. Only available on desktop app.';
      } else if (
        !this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
          this.getDefaultFunctionCode(this.worklists[index].RuleOID),
          true,
          true
        )
      ) {
        returnValue += ' noAccess';
        this.tooltip = 'No security to access this item';
      }
    } else {
      this.tooltip = '';
    }
    return returnValue.trim();
  }

  /** Get Worklist Height
   * @return height of worklist area
   */
  getWorklistHeight() {
    this.patientService.headerSectionValue.pipe(take(2)).subscribe((data) => {
      this.cdr.detectChanges();
      if (data) {
        this.headerExpanded = true;
      } else {
        this.headerExpanded = false;
      }
    });
  }

  /** Open Worklist Options
   * @param paramRerouteOnClose - Boolean - Determines whether or not to reroute the worklist options when they are closed (is user coming from fresh worklist nav)
   * @param clearOptionsSelectedReviewer - Boolean - Determines whether or not the selected reviewer should appear in the options lookup
   * @param saveWorklist - Boolean - Determines whether or not the user should save the worklist inside the options prior to the load worklist call.
   */
  openWorklistOptions(
    paramRerouteOnClose: boolean,
    clearOptionsSelectedReviewer: boolean = false,
    saveWorklist: boolean = false
  ) {
    // Only allow dictionary seed if it is different than the fully selected object.
    let tReviewer = this.selectedReviewer; // no default reviewer comes in as {OID:0}
    if (clearOptionsSelectedReviewer) {
      tReviewer = undefined;
    }

    if (this.selectedReviewer?.OID === 0) {
      tReviewer = { OID: 0, Name: '', Code: '' };
    }

    let tAssignedTo = tReviewer;
    if (this.selectedAssignedTo) {
      tAssignedTo = this.selectedAssignedTo;
    }

    let tLocation = this.selectedLocation;
    if (!this.selectedLocation) {
      tLocation = { OID: 0, Name: '', Code: '' };
    } // needed to force the changed event to work.

    let saveParams;
    let batchPayload;
    if (saveWorklist) {
      saveParams = {
        selectedReviewer: this.selectedReviewer,
        selectedAssignedTo: tAssignedTo,
        selectedLocation: tLocation,
        reviewDate: this.reviewDate,
      };
      batchPayload = this.getBatchPayload();
    }
    const modalOptions = Utilities.getModalOptions<WorklistOptionsComponent>(
      {
        reviewer: tReviewer,
        assignedto: tAssignedTo,
        defaultReviewDate: this.reviewDate,
        includecompleted: this.includecompleted,
        location: tLocation,
        optionsupdated: false,
        shown: true,
        rerouteOnClose: paramRerouteOnClose,
        saveParams,
        batchPayload,
      },
      'modal-lg-wl worklist-options-modal'
    );
    this.worklistOptionsRef = this.showModalForComponent(WorklistOptionsComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.worklistOptionsRef?.content) {
        if (!this.worklistOptionsRef.content.shown) {
          finishedSubscriber.unsubscribe();
          if (this.worklistOptionsRef.content.rerouteOnClose) {
            this.openItemsService.hideLastObsoletePill();
            this.router.navigate([this.getReturnRoute()]);
          }
        }
        if (this.worklistOptionsRef.content.optionsupdated && this.worklistOptionsRef.content.reviewer) {
          this.selectedReviewer = this.worklistOptionsRef.content.reviewer;
          this.selectedAssignedTo = this.worklistOptionsRef.content.assignedto;
          this.selectedLocation = this.worklistOptionsRef.content.location;
          this.selectedRules = this.worklistOptionsRef.content.savedRules;
          const activeRules = this.worklistOptionsRef.content.rules.filter((rule: SelectItem) => !rule.value.Deselect);
          this.activeRulesObject = {};
          for (const rule of activeRules) {
            if (rule.value) {
              this.activeRulesObject[rule.value.OID] = rule.value.Definition || rule.value.Name;
            }
          }

          this.reviewDate = this.worklistOptionsRef.content.reviewdate;
          this.includecompleted = this.worklistOptionsRef.content.includecompleted;
          if (this.worklistOptionsRef.content.saveParams === 1) {
            // Successfully saved the last worklist batch in the options modal.
            this.isDirty = false;
            this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
          }
          // worklist results have been loaded into the content worklist.
          const result = this.worklistOptionsRef.content.worklistresult;
          result.SpecialInstructions = this.worklistOptionsRef.content.specialInstructionsResult;
          result.RuleInfo = this.worklistOptionsRef.content.ruleInfoResult;
          if (result?.Worklists) {
            this.updateMyFooter({
              componentKey: 'STW|' + this.selectedReviewer.OID,
              description: this.selectedReviewer.Name.replace(',', ', '),
            });
          }
          this.loadWorklist(result, true);
        }
      }
    });
  }

  /** Open Worklist Configuration Modal
   * @return flag indicating whether modal panel could be opened
   */
  openWorklistConfig() {
    let msgError = '';
    if (this.worklistloaderror) {
      msgError = 'No worklist is currently loaded to configure.';
    } else if (this.openItemsService.countOpenItemsByName('Worklist') > 1) {
      msgError = 'Cannot configure Worklist when multiple Worklists are open.';
    }

    if (msgError !== '') {
      this.openMessage('Cannot Configure Worklist', msgError, MessageIcon.warning, [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]);
      return false;
    }

    const modalOptions = Utilities.getModalOptions<WorklistConfigComponent>(
      {
        optionsupdated: false,
        shown: true,
      },
      'worklist-config-modal'
    );
    this.worklistConfigRef = this.showModalForComponent(WorklistConfigComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (!this.worklistConfigRef?.content.shown) {
        finishedSubscriber.unsubscribe();
      }
      if (this.worklistConfigRef?.content.optionsupdated) {
        this.loadWorklistRules();
      }
    });
  }

  /** Open Episode Lookup opens up the Episode Selection Modal Dialog.
   * @param episodeResult - PatLUEpisodes - the result from the getEpisodes call in the Worklist service
   * @param PatEncounter - any - an Encounter object which shows the Encounter Start Date and Encounter OID
   * @param NonPatientName - any - The nonPatientName text string
   * @param focusDefn - any - A JSON object with the focus OID/Name/Description in it
   */
  openEpisodeLookup(
    episodeResult: EpisodeLUResults,
    PatEncounter: PatLUResultsEncounter,
    NonPatientName = null,
    focusDefn: { Name: string; OID: number }
  ) {
    if (!this.episodeSelectRef) {
      if (focusDefn?.OID) {
        const modalOptions = Utilities.getModalOptions<SelectfocusComponent>(
          {
            functioncode: episodeResult.FunctionCode,
            focusDefn,
            focusResults: episodeResult,
            selectedPatient: this.selectedPatient,
            selectedEncounter: episodeResult.FunctionCode === 'FEE' ? this.selectedEncounter : null,
          },
          'select-focus-modal'
        );
        this.episodeSelectRef = this.modalService.show(SelectfocusComponent, modalOptions);
        const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
          finishedSubscriber.unsubscribe();
          if (this.episodeSelectRef?.content?.formResult) {
            const episodeOID = this.episodeSelectRef.content.formResult.initParams?.EpisodeOID || 0;
            const nonPatientName = NonPatientName ? NonPatientName.Name : null;
            this.loadFeature(
              episodeResult.PatientOID || 0,
              episodeResult.EncounterOID,
              this.episodeSelectRef.content.formResult === 'NEW' ? 0 : episodeOID,
              focusDefn,
              episodeResult.FunctionCode,
              nonPatientName,
              this.episodeSelectRef.content.formResult
            );
          }
          // Clear reference for next call
          this.episodeSelectRef = null;
        });
      } else {
        const modalOptions = Utilities.getModalOptions<EpisodeselectComponent>(
          {
            episoderesult: episodeResult,
            encounter: PatEncounter,
            patient: this.selectedPatient,
            nonpatient: NonPatientName,
            toggleformsflag: NonPatientName === null ? false : true,
          },
          'episode-search-form'
        );
        this.episodeSelectRef = this.showModalForComponent(EpisodeselectComponent, modalOptions);
        const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
          finishedSubscriber.unsubscribe();
          const selectedEpisode = this.episodeSelectRef.content.formResult;
          const isNew = selectedEpisode === 'NEW';
          const formResult = isNew ? 0 : selectedEpisode?.OID;
          this.episodeSelectRef = null;
          if (formResult || formResult === 0) {
            const nonPatientName = NonPatientName ? NonPatientName.Name : null;
            // Medical Records (MRE/MRI) needs FocusOID passed as formOID for proper routing
            if (
              episodeResult.FunctionCode === MidasFunctions.MRE ||
              episodeResult.FunctionCode === MidasFunctions.MRI
            ) {
              this.markTraversal();
              const nv = new Navigation(
                this.toastr,
                this.toastService,
                this.router,
                this.authenticationService,
                this.modalService,
                this.openItemsService,
                this.lockingService,
                this.encounterService
              );
              nv.navigate(
                episodeResult.FunctionCode,
                episodeResult.PatientOID || 0,
                episodeResult.EncounterOID,
                formResult,
                nonPatientName,
                null,
                null,
                {},
                isNew ? 0 : (selectedEpisode as EpisodeLUResultsEpisode).FocusOID ?? 0
              );
            } else {
              // Non Patient has no patientOID, so it is 0.
              this.loadFeature(
                episodeResult.PatientOID || 0,
                episodeResult.EncounterOID,
                formResult,
                focusDefn,
                episodeResult.FunctionCode,
                nonPatientName
              );
            }
          } else {
            this.worklistService.loadHCMFromWorklist = false;
          }
          // Clear reference for next call
          this.episodeSelectRef = null;
        });
      }
    }
  }

  /** Load Feature opens the appropriate form for the episode linked from the worklist entry.
   * @param patientOID : number - the patient identifier
   * @param encounterOID : number - the encounter identifier
   * @param episodeOID : number - the episode (event) identifier
   * @param focusDefn : JSON object - a JSON object containing the focus form name and OID
   * @param functionCode : string - the code for the function to use to open the form, eq. RE for Risk Event Data Entry
   * @param nonPatientName - string - The nonPatientName text string
   * @param initializedFocusForm : JSON object - a JSON object containing response from initializing a Focus instance
   */
  loadFeature(
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    focusDefn: { Name: string; OID: number },
    functionCode: MidasFunctions,
    nonPatientName: string,
    initializedFocusForm: {} = null
  ) {
    // this is a selected existing episode.
    this.encounterOID = encounterOID;
    this.patientOID = patientOID;
    this.episodeOID = episodeOID;
    this.functioncode = functionCode;

    // alert the open items service that the next time the pill registration call is made, it will be a traversal from worklist.
    this.markTraversal();
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );

    if (focusDefn && initializedFocusForm === null) {
      const initParams = {
        PatientOID: patientOID,
        EncounterOID: encounterOID,
        FormOID: focusDefn.OID,
        EpisodeOID: episodeOID,
        ProviderOID: 0,
        OrganizationOID: 0,
        SessionID: this.midasUser.SessionID,
        WorkID: 0,
        InquiryMode: functionCode === 'FCI' || functionCode === 'FPRI',
      };

      this.subSink.sink = this.coreService.requestUserFormInit(initParams).subscribe(
        (initResponse) => {
          if (initResponse) {
            initializedFocusForm = { initParams, initResponse };
            nv.navigate(
              this.functioncode,
              this.patientOID,
              this.encounterOID,
              this.episodeOID,
              nonPatientName,
              this.episodeSelectRef,
              null,
              initializedFocusForm,
              focusDefn.OID
            );
          }
        },
        (err) => console.log(err)
      );
    } else {
      nv.navigate(
        this.functioncode,
        this.patientOID,
        this.encounterOID,
        this.episodeOID,
        nonPatientName,
        this.episodeSelectRef,
        null,
        initializedFocusForm,
        focusDefn?.OID
      );
    }
  }

  /** isDateModified - returns boolean if the date is modified
   * @return a boolean value if the date has been modified as true, otherwise false.
   */
  isDateModified() {
    if (this.reviewDate) {
      const today = this.datePipe.transform(new Date(), 'MM/dd/yyyy');
      const parsedReviewDate = this.datePipe.transform(this.reviewDate, 'MM/dd/yyyy');
      return today !== parsedReviewDate;
    }
    return false;
  }

  /** formattedDate - returns formatted date in MM/dd/yyyy format
   * @return returns formatted date in MM/dd/yyyy format
   */
  formattedDate() {
    if (this.reviewDate) {
      return this.datePipe.transform(this.reviewDate, 'MM/dd/yyyy');
    }
    return null;
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const route = parameters.OpenItemsIndex ? '/worklist/' + parameters.OpenItemsIndex : '/worklist';
    const pillParams = { Name: 'Worklist', Description: '', Route: route, componentKey: 'STW|' };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      this.selectedReviewer = storedData.selectedReviewer;
      this.selectedAssignedTo = storedData.selectedAssignedTo;
      this.reviewDate = storedData.reviewDate;
      this.currentRow = storedData.currentRow;
      this.previousRow = storedData.previousRow;
      this.selectedRules = storedData.selectedRules;
      this.activeRulesObject = storedData.activeRulesObject;
      this.selectedLocation = storedData.selectedLocation;
      this.incomplete = storedData.incomplete;
      this.includecompleted = storedData.includecompleted;
      this.worklists = storedData.worklists;
      this.worklists.forEach((wl) => (wl.Notes = wl.Notes === '#Null#' ? '' : wl.Notes)); // Handle special case where Notes is '#NULL#' string
      this.cols = storedData.cols;
      this.episodes = storedData.episodes;
      this.paging = storedData.paging;
      this.selectedArea = storedData.selectedArea;
      this.worklistloaderror = storedData.worklistloaderror;
      this.worklistHeight = storedData.worklistHeight;
      this.defaultReviewer = storedData.defaultReviewer;
      this.reviewDateErrorText = storedData.reviewDateErrorText;
      this.frozenWidth = storedData.frozenWidth;
      this.specialInstructions = storedData.specialinstructions;
      this.rulesInfo = storedData.rulesInfo;
      this.isDirty = storedData.isDirty;
      this.columnSettings = storedData.columnSetings;
      this.accessLogID = storedData.accessLogID;
      this.scrollPosition = storedData.scrollPosition;
      this.scrollPositionleft = storedData.scrollPositionleft;
    } else {
      this.openItemsService.setItemRoute(this.footerItemIndex, '/worklist/' + this.footerItemIndex);
    }
    if (this.selectedReviewer) {
      this.updateMyFooter({
        componentKey: 'STW|' + this.selectedReviewer.OID,
        description: this.selectedReviewer.Name.replace(',', ', '),
      });
    } else if (this.defaultReviewer) {
      this.updateMyFooter({
        componentKey: 'STW|' + this.defaultReviewer.OID,
        description: this.defaultReviewer.Name.replace(',', ', '),
      });
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
  }

  protected getDataToStore() {
    return {
      selectedReviewer: this.selectedReviewer,
      selectedAssignedTo: this.selectedAssignedTo,
      reviewDate: this.reviewDate,
      currentRow: this.currentRow,
      previousRow: this.previousRow,
      selectedRules: this.selectedRules,
      activeRulesObject: this.activeRulesObject,
      selectedLocation: this.selectedLocation,
      incomplete: this.incomplete,
      includecompleted: this.includecompleted,
      worklists: this.worklists,
      episodes: this.episodes,
      paging: this.paging,
      selectedArea: this.selectedArea,
      worklistloaderror: this.worklistloaderror,
      worklistHeight: this.worklistHeight,
      defaultReviewer: this.defaultReviewer,
      reviewDateErrorText: this.reviewDateErrorText,
      cols: this.cols,
      frozenWidth: this.frozenWidth,
      specialinstructions: this.specialInstructions,
      rulesInfo: this.rulesInfo,
      isDirty: this.isDirty,
      columnSetings: this.columnSettings,
      accessLogID: this.accessLogID,
      scrollPosition: this.scrollPosition,
      scrollPositionleft: this.scrollPositionleft,
    };
  }

  /** Open message box with info about editing status
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param buttons is the array of texts and values for the other buttons, if any
   */
  openMessage(titleText: string, messageText: string, iconType: MessageIcon, buttons = []) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef?.content?.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** Determine whether there is an error message to be shown for the reviewDate
   *  Sets reviewDateErrorText[index to either '' (when there is no error)
   *  or to a string that indicates the nature of the error
   * @param Item : string - determines whether we are using the first cm-date element, or the second one.
   * @param i : number - selects which table row we are on.
   * @param event : the change event
   */
  reviewDateCheck(item: string, i: number, event: string) {
    const control = this.searchForm.control.get(item + 'date' + i);
    const errorMsg = Utilities.validationError(control);
    if (errorMsg) {
      this.reviewDateErrorText[i] = errorMsg as string;
    } else {
      this.reviewDateErrorText[i] = '';
      if (event) {
        this.setStatusPending(i);
      }
    }
  }

  /** Populate review date error array */
  populateReviewError() {
    let texts = '';
    if (this.worklists) {
      let separator = '';
      for (let ii = 1; ii < this.worklists.length; ii++) {
        texts = texts + separator + '';
        separator = '|';
      }
    }
    this.reviewDateErrorText = texts.split('|');
  }

  /** disableControl will disable an input control (e.g. select or custom control) if the user does not have access to the rule functions for that row.
   * @param index : number - The index of the row of the worklist grid
   * @returns boolean - true if the control should be disabled
   */
  disableControl(index: number): boolean {
    return (
      !this.worklistRuleAvailable(this.worklists[index].RuleOID) ||
      !this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        this.getDefaultFunctionCode(this.worklists[index].RuleOID),
        true,
        true,
        false
      )
    );
  }

  /** Show Readmission History Configuration Modal
   * @param pPatientOID patientOID
   * @param pEncounterOID encounterOID
   * @param pPatientName patient name
   */
  protected openReadmissionHistory(pPatientOID: number, pEncounterOID: number, pPatientName: string): void {
    if (this.midasUser) {
      this.subSink.sink = this.worklistService
        .getAdmissionHistory(pPatientOID, pEncounterOID)
        .pipe(
          take(1),
          filter((admissions) => (admissions ? true : false)),
          tap((admissions) => this.showReadmissionHistoryModal(pPatientOID, pEncounterOID, pPatientName, admissions)),
          switchMap(() =>
            this.modalService.onHidden.pipe(takeWhile(() => (this.readmitHistoryRef?.content?.shown ? true : false)))
          )
        )
        .subscribe();
    }
  }

  /** showReadmissionHistoryModal - initialize and show readmission History modal*/
  private showReadmissionHistoryModal(
    pPatientOID: number,
    pEncounterOID: number,
    pPatientName: string,
    admissions: SmarTrackWorklistAdmissionHistory
  ): void {
    const modalOptions = Utilities.getModalOptions<ReadmissionhistoryComponent>(
      {
        patientOID: pPatientOID,
        encounterOID: pEncounterOID,
        patientName: pPatientName,
        admissions: admissions.Admissions,
      },
      'reAdmissionHistory--modal'
    );
    this.readmitHistoryRef = this.showModalForComponent(ReadmissionhistoryComponent, modalOptions);
  }

  /** Wrapper function to make sure Modals fit singleton pattern
   * @param component - The component to show in the modal
   * @param modalOptions - The options to configure the modal display
   * @returns BsModalRef or null
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  showModalForComponent<T>(component: T | any, modalOptions: ModalOptions): BsModalRef {
    let modalReference: BsModalRef = null;
    if (!this.modalLoading) {
      modalReference = this.modalService.show(component, modalOptions);
      this.modalLoading = true;
      setTimeout(() => (this.modalLoading = false), 5000);
    }
    return modalReference;
  }

  /** Status Setter from Date - Sets Status flag when date is changed
   * @param index - The Index of the row of the worklist for which this change is being made
   */
  setStatusPending(index: number): void {
    // Statuses array holds status values - index 3 is PENDING. Spread to make JSON object a copy.
    //No need to change status if worklist in HCM COncurrent review and status is  completed.
    if (this.worklists[index]?.WorklistText !== 'HCM Concurrent Review' && this.worklists[index]?.Status?.OID !== 1) {
      this.worklists[index].Status = { ...this.statuses[3] };
      this.setisDirty(index);
    }
  }

  /** Entry Setter from Status - Updates  Status flag when date is changed
   * @param index - The Index of the row of the worklist for which this change is being made
   */
  updateStatus(index: number): void {
    this.worklists[index].Status.OID = Number(this.worklists[index].Status.OID);
    this.worklists[index].Status.Name = this.statuses[this.worklists[index].Status.OID]?.Name;
    this.worklists[index].Status.Code = this.statuses[this.worklists[index].Status.OID]?.Code;
    if (this.worklists[index].Status.OID === 1) {
      // User has marked the entry COMPLETE
      this.worklists[index].NextReviewDate = null;
    }
    this.setisDirty(index);
  }
  /** isDirty Flag Setter - Sets isDirty flag for worklist and particular entries.
   * @param index - The Index of the row of the worklist for which this change is being made
   */
  setisDirty(index: number): void {
    this.isDirty = true;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
    // Set dirty state of footer pill
    this.worklists[index].WorklistChanged = true;
  }

  /** getBatchPayload returns global data in JSON format for saving batches
   * @returns JSON object with batch payload
   */
  getBatchPayload(): BatchPayload {
    let worklistsclonecopy: SmarTrackWorklist[] = structuredClone(this.worklists);
    worklistsclonecopy.forEach((worklist) => {
      worklist.Notes = !worklist.Notes && worklist.WorklistChanged ? '#Null#' : worklist.Notes;
    });
    return {
      BatchNumber: this.paging.BatchNumber,
      ColumnSettings: this.columnSettings,
      TotalBatches: this.paging.TotalBatches,
      TotalCases: this.paging.TotalCases,
      WorkID: this.paging.WorkID,
      Worklists: worklistsclonecopy,
    };
  }

  /** Toast related to saving
   * @param successful - Boolean. True if a successful save
   */
  saveToast(successful: boolean) {
    // Generic Config
    if (successful) {
      this.toastService.genericToast('Worklist saved for ' + this.selectedReviewer.Name, '', 'success');
      // Set dirty state of footer pill
      this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
    } else {
      this.toastService.genericToast('Worklist could not be saved for ' + this.selectedReviewer.Name, '', 'error');
    }
  }

  /** resetScrollBar resets the scrollbar on the worklist table to the top of the screen. This is necessary because p-table (primeng) doesn't update it correctly.
   * @param toggleDelay - number - The amount of time in milliseconds for the scrollbars to wait to toggle off and on. Defaults to zero.
   */
  resetScrollBar(toggleDelay: number = 0) {
    if (this.wlTable) {
      setTimeout(() => (this.wlTable.scrollable = false), toggleDelay);
      setTimeout(() => (this.wlTable.scrollable = true), toggleDelay + 10);
    }
  }

  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.FunctionCode = 'STW';
    if (action === AccessLogAction.Modify) {
      // AB#1778958: a save is its own finished row (AccessLogService closes it as it is written); it was an exit
      // that consumed the page's Access row, whose id the response then replaced
      accessLog.EntryLog = true;
      accessLog.DataSaved = true;
      accessLog.OID = null;
    }

    // AB#1778958: not on subSink - the close is posted as the page is torn down
    this.accessLogService.addAuditLog(accessLog).subscribe(
      (response) => {
        if (action === AccessLogAction.Access && !this.accessLogID) {
          this.accessLogID = response;
        }
      },
      (err) => console.log(err)
    );
  }

  /** worklistRuleAvailable determines whether a worklist rule is supported by Angular or not.
   * @param oid - Object ID of Rule as found within 'activeRulesObject[]' array
   * @returns boolean - True if Angular supports the rule.
   */
  worklistRuleAvailable(oid: number): boolean {
    try {
      if (this.activeRulesObject[oid]) {
        return this.worklistService.isHCM(this.activeRulesObject[oid])
          ? true
          : this.worklistService.checkRule(this.activeRulesObject[oid]);
      }
    } catch (_err) {
      return false;
    }
    return false;
  }

  /** getDefaultFunctionCode returns worklist's default function code, if applicable.
   *  Note: HCM Worklists have hard-coded access functions per module.
   *        This may need to be expanded upon for additional standardized worklist names when other HCM Modules are implemented.
   * @param oid - Object ID of Rule as found within 'activeRulesObject[]' array
   * @returns string - MidasFunctions value
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getDefaultFunctionCode(oid: number): any {
    return this.worklistService.isHCM(this.activeRulesObject[oid])
      ? MidasFunctions.URE
      : this.activeRulesObject[oid]?.DefaultFunction?.Code;
  }

  /** closeForm is called when closing the worklist from the pill. */
  closeForm() {
    // If the isDirty flag is set, a save must precede a close.
    if (this.isDirty) {
      // Mirrors variable setup in loadWorklist
      const reviewerOID = this.selectedReviewer?.OID;
      const assignedToOID = this.selectedAssignedTo?.OID || reviewerOID;
      const locationOID = this.selectedLocation?.OID;

      this.subSink.sink = this.worklistService
        .saveWorklistBatch(reviewerOID, assignedToOID, this.reviewDate, locationOID, this.getBatchPayload())
        .subscribe(
          (successful) => {
            this.spinner.hide();
            if (successful) {
              this.isDirty = false;
              this.saveToast(true);
              this.cleanupPage();
            }
          },
          (err) => {
            this.spinner.hide();
            this.saveToast(false);
            console.log(err);
          }
        );
    } else {
      this.cleanupPage();
    }
  }

  /** cleanupPage - Remove traces of page and navigate to previously opened pill */
  cleanupPage() {
    // Close pill and remove pill tracking data from session
    this.purgeSelf();
    // Remove patient from patient service
    this.patientService.clearPatient();
    // Log a 'Cancel' event to the Access Log
    this.accessLogAdd(AccessLogAction.Cancel, this.accessLog);
    // Navigate to previously accessed pill
    this.router.navigate([this.getReturnRoute()]);
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Worklist_SmartTrackWorklist');
  }

  /** Formats Patient Name for display purposes
   * @param worklist is the worklist item
   * @returns formatted patient name based on patient or non-patient
   */
  private getFormattedPatientName(worklist: SmarTrackWorklist): string {
    // Add space between names for patients only.  Non-patients should appear as-is to allow copy/paste into lookup.
    return worklist.NonPatientID ? worklist.PatientName : worklist.PatientName?.replace(',', ', ');
  }
  identify(data: statusOptions) {
    return data?.OID;
  }

  blockedKeys = ['~', '^', '\\']; // Only actual characters you want to block

  blockKeys(index: number, event: KeyboardEvent) {
    const key = event?.key;
    const input = event?.target as HTMLInputElement;
    const caretPos = input?.selectionStart ?? 0;
    const text = input?.value;
    if (this.blockedKeys.includes(event?.key)) {
      event.preventDefault();
    }

    // Case 1: Backspace deleting a char - Case 2: Delete deleting a char - Case 3: Any new char enter
    if ((key === 'Backspace' && caretPos >= 0) || (key === 'Delete' && caretPos < text.length) || key.length === 1) {
      this.setisDirty(index);
    }
  }

  onPaste(index: number, event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (/[~^\\]/.test(text)) {
      event.preventDefault();
    } else {
      this.setisDirty(index);
    }
  }

  onDrop(index: number, event: DragEvent) {
    const text = event.dataTransfer?.getData('text') ?? '';
    if (/[~^\\]/.test(text)) {
      event.preventDefault();
    } else {
      this.setisDirty(index);
    }
  }
}
