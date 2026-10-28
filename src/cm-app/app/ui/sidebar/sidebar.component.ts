/* eslint-disable no-debugger */
import {
  AfterContentInit,
  ChangeDetectorRef,
  Component,
  ComponentRef,
  ElementRef,
  EventEmitter,
  HostListener,
  Inject,
  OnDestroy,
  OnInit,
  Output,
  Renderer2,
  ViewChild,
  ViewContainerRef,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  DictTerm,
  Dictionary,
  DictLookupResults,
  FunctionListItem,
  HomePageUpdate,
  HCMService,
  ReminderNoteUserNotes,
} from 'projects/cm-midas-api';
import { ReporTrackService } from 'projects/cm-midas-api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import {
  BehaviorSubject,
  EMPTY,
  Observable,
  Subscription,
  catchError,
  distinctUntilChanged,
  filter,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { MAX_WINDOW_WIDTH_IPAD, Utilities } from 'src/cm-core/classes/utilities';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { RemoteDataentryLookupComponent } from 'src/cm-core/modal/openremotedataentry/openremotedataentry.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { ProcesslookupComponent } from 'src/cm-core/modal/processlookup/processlookup.component';
import { RdeParameterLookupComponent } from 'src/cm-core/modal/rde-parameter-lookup/rde-parameter-lookup.component';
import { UserFieldsDefinitionComponent } from 'src/cm-core/modal/user-fields-definition/user-fields-definition.component';
import { CareManagementFunctions, CMFunction } from 'src/cm-model/classes/care-management-functions';
import { MidasUser, ReminderNote } from 'src/cm-model/user';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  DictionaryService,
  FavoritesService,
  OpenitemsService,
  HomeService,
} from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  FacilityAssignmentSidebarDetails,
  FacilityAssignmentUpdate,
  SidebarCommentsService,
  SysRuleFunctionRow,
  SysRuleFunctionsSidebarDetails,
  RescheduleReviewSidebarDetails,
  WorkAssignmentAssignableFacility,
  WorkAssignmentFacilityRow,
  WorkAssignmentField,
  WorkAssignmentNode,
  WorkAssignmentRuleRow,
  WorkAssignmentSidebarDetails,
} from 'src/cm-services/app/sidebar-comments.service';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SubSink } from 'subsink';
import { CommentsObj, DocumentObj, MessageBoardEntryObj, InterQualObj } from 'src/cm-model/sidebarComments';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DOCUMENT } from '@angular/common';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { MessageBoardEntryPanelComponent } from 'src/cm-system-management/message-board/message-board-entry-panel/message-board-entry-panel.component';
import { ToastrService } from 'ngx-toastr';
import { CoreService } from 'src/cm-services/core/core.service';
import { FavoritelookupComponent } from './favoritelookup/favoritelookup.component';
import {
  WorkAssignmentAddLevel,
  WorkAssignmentAddValuesComponent,
} from './work-assignment-add-values/work-assignment-add-values.component';

type UICMFunction = FunctionListItem & CMFunction;

/**
 * One line of the Work Assignment rule editor's value tree, flattened so the template can render an
 * arbitrarily nested structure without recursion. The API caps nesting at four levels.
 */
export interface WorkAssignmentTreeRow {
  /** Dot-separated child indices from the root, e.g. "0.2" — addresses the node for add and remove. */
  path: string;
  /** 1-based assignment-variable level, used to indent the row. */
  level: number;
  name: string;
  /** Prompt of the level below, when the rule has one. Drives the row's "Add" button. */
  childPrompt: string | null;
  /**
   * A sole child cannot be removed on its own — dropping it would leave its parent matching every
   * value at this level, which is a different rule. Remove the parent instead. Roots are always
   * removable.
   */
  removable: boolean;
}

/**
 * One top-level value with its whole subtree flattened underneath it. Each group renders as a single
 * card, so the hierarchy reads top-down without template recursion.
 */
export interface WorkAssignmentTreeGroup {
  /** Index of the root node, used as the @for track key. */
  path: string;
  /** The root row first, then its descendants depth-first. */
  rows: WorkAssignmentTreeRow[];
}

/**
 * Contents of a rule card's info popover on the Review Criteria Assignment drawer. Either the rule's
 * criteria fields, or a `message` standing in for them while loading / when there are none to show.
 */
export interface RuleInfoView {
  fields: { label: string; value: string }[];
  message: string;
}

/** Component declarator for the Sidebar Component */
@Component({
  standalone: false,
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
})

/** Export class for the Sidebar Component */
export class SidebarComponent implements OnInit, OnDestroy, AfterContentInit {
  /** Indicator that shows whether the sidebar toggle has been clicked */
  @Output() sidebarTogglerClicked = new EventEmitter<boolean>();

  /** Handle for modal panel */
  public bsModalRef: BsModalRef;

  /** Handle for modal panel subscriber */
  private finishedSubscriber: Subscription;

  /** Object to contain currently credentialled midasUser */
  private midasUser: MidasUser;

  /** Flag that indicates whether the Reminder Notes are in display mode or editmode */
  protected editReminderNotes: boolean;

  /** identifies whether or not  */
  protected isFavoritesCollapsed = false;

  /** identifies whether or not  */
  protected isNotesCollapsed = false;

  /** favorites list */
  protected favoriteList: Array<UICMFunction> = [];

  /** Care Management Functions class */
  public cmFunctions: CareManagementFunctions;
  /** Variable for getting initial innerwidth of the window */
  private windowWidth: number;

  /** Variable to toggle between favorites or comments */
  public showComments: boolean = true;
  public showDashboards: boolean = true;

  public showDocument: boolean = true;
  public documentDetails: DocumentObj;
  public showMessageBoard: boolean = false;
  public messageBoardDetails: MessageBoardEntryObj;

  /** Quality Management's Retrospective review (InterQual) sidebar section - the panel component
   * itself owns all its state via SidebarCommentsService.getInterQualDetails(), so this only
   * gates whether the section renders (mirrors showComments/showDocument). */
  public showInterQual: boolean = false;

  /** True while the InterQual panel's wrapping div is kept in the DOM. Stays true for
   * INTERQUAL_PANEL_TRANSITION_MS past showInterQual going false so the closing CSS transition
   * (interQualVisible dropping first) has time to play before [hidden] removes the div from
   * layout - otherwise the panel would vanish instantly with no closing animation. */
  public interQualRendered = false;
  /** Drives the actual open/close transition (opacity/slide). Kept one animation frame behind
   * interQualRendered on open so the browser paints the panel's hidden starting state before the
   * transition to visible begins - flipping [hidden] and the transition class in the same change
   * detection pass would make the enter transition jump straight to its end state instead of
   * animating.
   */
  public interQualVisible = false;
  private interQualHideTimer: ReturnType<typeof setTimeout> | null = null;
  /** Must match the CSS transition duration in sidebar.component.scss's
   * .qm-interqual-panel-transition rule. */
  private static readonly INTERQUAL_PANEL_TRANSITION_MS = 220;

  /** Anchor for dynamically loading cm-quality-management-interqual-review (see
   * loadInterQualPanel()) - it is never referenced statically in this template so that the
   * lazy-loaded CmQualityManagementModule chunk it lives in isn't pulled into this always-eager
   * component. */
  @ViewChild('interQualHost', { read: ViewContainerRef }) private interQualHost?: ViewContainerRef;

  private interQualPanelRef?: ComponentRef<unknown>;
  private interQualPanelLoading = false;


  public showAssignmentRules: boolean = false;
  public assignmentRulesDetails: import('src/cm-services/app/sidebar-comments.service').AssignmentRulesSidebarDetails | null = null;

  public showRescheduleReview: boolean = false;
  public rescheduleReviewDetails: import('src/cm-services/app/sidebar-comments.service').RescheduleReviewSidebarDetails | null = null;
  public rescheduleReviewForm: FormGroup;
  /** Drives display of the required-field message for the reschedule review form, same as CriticalEventScanComponent's submittedInvalid. */
  public rescheduleReviewSubmittedInvalid = false;
  public rulesForm: FormGroup;

  /** Matches the character-count convention used by cm-comment (e.g. CertificationComponent's payer/history comments). */
  public readonly rescheduleCommentsMaxLen = 32500;

  /** Live "{count}/{max} characters" counter for the Reschedule Review Comments textarea. */
  get rescheduleCommentsCounter(): string {
    const length: number = this.rescheduleReviewForm?.get('Comments')?.value?.length ?? 0;
    return `${length}/${this.rescheduleCommentsMaxLen} characters`;
  }

  // ── Facility Assignment drawer ──────────────────────────────────────────────
  //
  // Presentation only. The Assignment Definition tab owns the facility list, the dropdown options and
  // any save; this drawer renders the pushed `facilityAssignmentDetails` and reports every edit through
  // requestFacilityAssignmentUpdate.

  public showFacilityAssignment: boolean = false;
  public facilityAssignmentDetails: FacilityAssignmentSidebarDetails | null = null;

  /** How the open facility splits its work: on one encounter field, or on two. */
  public facilityAssignBy: number = 1;

  /** Dictionary number of the field assigned on first, null when none is chosen. */
  public facilityFirstAssignment: number | null = null;

  public facilitySecondAssignment: number | null = null;

  /**
   * Whether the user has been in and out of the Second Assignment dropdown without answering it.
   *
   * Choosing "Two Encounter Fields" makes the field mandatory, but the user has not failed to fill it in
   * merely by revealing it, so the field only reports being empty once they have left it that way. Reset
   * whenever the drawer moves to another facility, or the field stops applying.
   */
  public facilitySecondAssignmentTouched = false;

  /** The same, for the First Assignment dropdown, which every facility has to answer. */
  public facilityFirstAssignmentTouched = false;

  public readonly facilityAssignByOptions: { key: number; text: string }[] = [
    { key: 1, text: 'Single Encounter Field' },
    { key: 2, text: 'Two Encounter Fields' },
  ];

  /**
   * Height of an open assignment dropdown, in pixels. Below Alloy's 300px default so the panel fits
   * under the field inside the drawer instead of being cut off by it.
   */
  public readonly facilityAssignmentMenuHeight = 180;

  public showWorkAssignment: boolean = false;
  public workAssignmentDetails: WorkAssignmentSidebarDetails | null = null;

  /** The "Assign facility" callout is open. Drawer-local — the tab is not involved until Assign. */
  public showWorkAssignmentAssignCallout: boolean = false;

  /** Facilities ticked in the callout, held until Assign is pressed. */
  private readonly workAssignmentAssignSelection = new Set<number>();

  /** Step 1 shows a remove button per facility while this is on. */
  public workAssignmentUnassignMode: boolean = false;

  public showRescheduleDetails: boolean = false;
  public rescheduleDetails: import('src/cm-services/app/sidebar-comments.service').RescheduleDetailsSidebarDetails | null = null;
  public rescheduleForm: FormGroup;
  public activeRuleMenuIndex: number | null = null;
  public ruleMenuPosition: { top: number; right: number } = { top: 0, right: 0 };
  public ruleSaveAttempted = false;
  public dragRuleIndex: number | null = null;
  public dragOverRuleIndex: number | null = null;
  /** Cached rule-info popover contents, keyed by rule OID. */
  public ruleInfoMap: Map<number, RuleInfoView> = new Map();
  public activeRuleInfoIndex: number | null = null;


  /**
   * The Comments Template drawer is on screen. The form inside it belongs to
   * CommentTemplateDefnComponent; the sidebar only decides whether it is shown and popped out.
   */
  public showCommentTemplate: boolean = false;

  public showSysRuleFunctions: boolean = false;
  public sysRuleFunctionsDetails: SysRuleFunctionsSidebarDetails | null = null;
  lookupID: number;

  get sysRuleFunctionsPagedRows(): import('src/cm-services/app/sidebar-comments.service').SysRuleFunctionRow[] {
    return this.sysRuleFunctionsDetails?.functions ?? [];
  }

  private sysRuleCdRef = inject(ChangeDetectorRef);
  public commentsForm = new FormControl('', [this.customValidators?.noInvalidCacheCharacters()]);

  public commentsDetails: CommentsObj;
  public spellCheckerInit = false;

  /**
   * Whether the sheet must show the "<label> is required" message (CF-001).
   *
   * Opt-in per host via `commentsDetails.isMandatory` — no existing consumer sets it, so nothing changes
   * for them. Read off `commentsForm.value` rather than a validator so the message clears as the user
   * types and, critically, so `closeSideBar()` (which requires `commentsForm.valid`) still lets the user
   * out of the panel; blocking save is the host form's job, not this sheet's.
   */
  public get commentIsMissing(): boolean {
    if (!this.commentsDetails?.isMandatory) return false;
    if (this.commentsDetails?.isInquiryMode || this.commentsDetails?.disableFields) return false;
    return !((this.commentsForm?.value ?? '') as string).trim();
  }

  public sidebarState: boolean = false;
  public takeChange: boolean = true;

  private subSink = new SubSink();
  public elemDetails;
  docCommentValid: boolean;

  public homePageUpdate: HomePageUpdate;

  public accessRSSList = new BehaviorSubject('<div class="happytext">Loading...</div>');

  public dashboardSortByList: ISymplDropdownOption[] = [
    { key: 'nameAZ', text: 'Name (A to Z)' },
    { key: 'nameZA', text: 'Name (Z to A)' },
    { key: 'oidZA', text: 'Create date (Newest first)' },
    { key: 'oidAZ', text: 'Create date (Oldest first)' },
  ];

  // eslint-disable-next-line no-undef
  @ViewChild('listDashboards') listRefDashboards!: ElementRef<HTMLSymplListElement>;

  @ViewChild(MessageBoardEntryPanelComponent) messageBoardPanel?: MessageBoardEntryPanelComponent;

  /** Constructor for Sidebar Component
   * @param authenticationService is the authentication service
   * @param favoriteService is the service that maintains favorites
   * @param modalService is the service for modal pop-ups
   * @param router Router
   * @param reminderNoteService is the service for Reminder Notes
   * @param menuService the menu serivce
   * @param commonProperties is the instance of CommonPropertiesService
   * @param homeService is the Home Page service
   * @param dashboardService is the Dashboard service
   */
  constructor(
    public authenticationService: AuthenticationService,
    private favoriteService: FavoritesService,
    private modalService: BsModalService,
    private router: Router,
    private reminderNoteService: RemindernoteService,
    public menuService: MenuService,
    private commonProperties: CommonPropertiesService,
    protected helpService: HelpService,
    private openitemsService: OpenitemsService,
    private sidebarCommentStatus: SidebarCommentsService,
    protected customValidators: CMValidators,
    public elementRef: ElementRef,
    private renderer: Renderer2,
    private uiControlService: UIControlComponentService,
    private dictionaryService: DictionaryService,
    public homeService: HomeService,
    public dashboardService: DashboardService,
    private fb: FormBuilder,
    @Inject(DOCUMENT) private document: Document,
    private hcmService: HCMService,
    private reporTrackService: ReporTrackService,
    private toastService: ToastrService,
    private toastNotificationService: ToastNotificationService,
    private coreService: CoreService
  ) {}

  /** Initialize current instance */
  ngOnInit() {
    this.windowWidth = window.innerWidth;
    this.midasUser = this.authenticationService.getUser();
    if (this.midasUser && this.authenticationService.isAppModeCM()) {
      this.reminderNoteService.getAllReminderNotes();
    }
    this.editReminderNotes = false;
    this.cmFunctions = new CareManagementFunctions();
    // AB#1780622: getUserFavorites() (called from ngAfterContentInit, right after this method) can run
    // before AuthenticationService's own site-auth-type HTTP round trip resolves — Favorites renders on
    // shell init, not on a user action, so there's no later synchronous read to fall back on. Re-run it
    // once that round trip lands, so a Security Parameters favorite present at the first, too-early
    // pass still gets dropped once SSO is confirmed enabled.
    this.subSink.sink = this.authenticationService.siteAuthTypeResolved.subscribe(() => this.getUserFavorites());
    this.registerSidebarComments();
    this.registerSidebarDocument();
    this.registerSidebarMessageBoard();
    this.registerSidebarInterQual();
    this.registerSidebarDashboards();
    this.registerSidebarAssignmentRules();
    this.registerSidebarFacilityAssignment();
    this.registerSidebarWorkAssignment();
    this.registerSidebarCommentTemplate();
    this.registerSidebarRescheduleDetails();
    this.registerSidebarSysRuleFunctions();
    this.registerSidebarRescheduleReview();
    this.homeService.holdLatestHomePage.subscribe((response: HomePageUpdate) => this.setHomePageUpdate(response));
    this.renderer.listen(window, 'resize', () => {
      this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
      this.adjustCommentHeight();
    });
    this.subSink.sink = this.sidebarCommentStatus.doclistComments.pipe(distinctUntilChanged()).subscribe((data) => {
      this.docCommentValid = data;
    });
    this.homeService.holdLatestRSSFeeds.subscribe((latestRSSFeeds) => {
      this.accessRSSList.next(latestRSSFeeds);
    });
    // Subscription to reset dashboard list if save dashboard on change is canceled.
    this.subSink.sink = this.dashboardService.resetSidebarList$.subscribe((resetList) => {
      if (resetList) {
        // set selectedKey back to selectedDashboardOID, delay a bit for DOM to render
        setTimeout(() => {
          this.listRefDashboards.nativeElement.selectedKey = this.dashboardService.selectedDashboardOID;
        }, 100);
      }
    });
  }

  adjustCommentHeight() {
    if (this.elemDetails.hostElem) {
      this.renderer.setStyle(this.elemDetails.hostElem, 'top', `${this.elemDetails.elemHeight}px`);
      this.renderer.setStyle(this.elemDetails.hostElem, 'width', `${this.elemDetails.elemWidth}px`);
      this.renderer.setStyle(this.elemDetails.hostElem, 'opacity', 1);
    }
  }

  /** wait to resize content panes (Favorites, Reminder Notes) until after content is initialized. */
  ngAfterContentInit() {
    this.getUserFavorites();
  }

  /** Destroy current instance */
  ngOnDestroy() {
    // TODO: save current data in window
    if (this.bsModalRef) {
      this.bsModalRef.hide();
    }

    if (this.finishedSubscriber) {
      this.finishedSubscriber.unsubscribe();
    }

    this.subSink.unsubscribe();
    this.interQualPanelRef?.destroy();
    if (this.interQualHideTimer) {
      clearTimeout(this.interQualHideTimer);
    }
  }

  /** Determine whether a favorite item has sub-fields
   * @param functionItem is a favorite item (object)
   * @return boolean indicating whether item has subfields
   */
  functionItemHasSubFields(functionItem: FunctionListItem): boolean {
    return !!functionItem.Focus?.Name?.includes('~');
  }

  /** Get the name of a favorite item
   * @param functionItem is a favorite item (object)
   * @return name of the item
   */
  public getItemText(functionItem: FunctionListItem): string {
    if (functionItem?.ButtonText) {
      return functionItem.ButtonText.split('~').shift();
    } else {
      return '';
    }
  }

  /** Get sub-fields for favorite item
   * @param  functionItem is a favorite item (object)
   * @return array of sub-fields
   */
  getFunctionItemSubFields(functionItem: FunctionListItem): string[] {
    let subFieldArray = null as string[];
    if (functionItem.Focus?.Name) {
      subFieldArray = functionItem.Focus.Name.split('~');
      subFieldArray.shift();
      if (subFieldArray.length === 0) {
        subFieldArray = null;
      }
    }
    return subFieldArray;
  }

  /** Reminder Notes Edit Mode toggle */
  toggleReminderNotesMode() {
    this.editReminderNotes = !this.editReminderNotes;
  }

  /** Are there any Reminder Notes */
  areThereReminderNotes(): number {
    return this.reminderNoteService.areThereReminderNotes();
  }

  /** Get the Reminder Notes */
  getReminderNotes(): ReminderNoteUserNotes {
    return this.reminderNoteService.reminderNotes;
  }

  /** Determine whether the Delete Reminder Note button should be disabled */
  deleteNoteDisabled() {
    return this.reminderNoteService.deleteNoteDisabled();
  }

  /** Action for click on reminder selection box */
  reminderClick(ii: number, event: MouseEvent) {
    this.reminderNoteService.reminderClick(ii, event);
  }

  /** Open modal panel */
  openModal(): void {
    const modalOptions = Utilities.getModalOptions<FavoritelookupComponent>(
      {
        title: 'Edit Favorites',
      },
      'edit-favorites-modal'
    );
    this.bsModalRef = this.modalService.show(FavoritelookupComponent, modalOptions);

    this.finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      this.getUserFavorites();
    });
  }

  /** Determine whether the Favorites section in the side panel should be shown or not */
  FavoritesEnabled(): boolean {
    return this.commonProperties.getShowFavorites();
  }

  /** Determine whether the Reminders section in the side panel should be shown or not */
  RemindersEnabled(): boolean {
    return this.commonProperties.getShowReminderNotes();
  }

  /** Determine whether the Favorites section in the side panel should be shown or not */
  checkFavoritesEnabled() {
    return this.FavoritesEnabled();
  }

  /** Determine whether the Reminders section in the side panel should be shown or not */
  checkRemindersEnabled() {
    return this.RemindersEnabled();
  }

  /** getUserFavorites - gets user favorites which populates the list of favorites.
   * @returns array of favorite items
   */
  public getUserFavorites(): void {
    this.favoriteList = [];
    if (this.midasUser?.Favorites?.Items && this.cmFunctions) {
      /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items */
      this.midasUser.Favorites.Items = this.dictionaryService.updateFavoriteList(
        this.midasUser.Favorites.Items,
        'FunctionCode',
        'ButtonText'
      );
      for (let favoriteItem of this.midasUser.Favorites.Items) {
        const obj = this.getUserFavoriteObject(favoriteItem);
        if (obj !== null) {
          this.favoriteList.push(obj);
        }
      }
    } else {
      this.favoriteList = [];
    }
  }

  /** Builds favorite item object
   * @param midasItem is a midasUser.Favorites item
   * @param favoriteItemData is a care-management-function item
   * @return merged object item, if applicable
   */
  public getUserFavoriteObject(midasItem: FunctionListItem): UICMFunction {
    let favoriteItemData = this.cmFunctions.getFavoriteListDataForItem(midasItem.FunctionCode);
    let obj = Object.assign({}, midasItem, favoriteItemData);
    // Modify focus favorite items
    const focusName = this.favoriteService.getFocusName(midasItem);
    obj.ButtonText = this.favoriteService.getFavoriteText(obj.ButtonText, midasItem.FunctionCode, focusName);
    if (midasItem.Focus) {
      obj.Focus = midasItem.Focus;
    }
    if (this.favoriteList) {
      // Return object if item not already in favoriteList[] array
      for (let favoriteItem of this.favoriteList) {
        if (obj?.ButtonText === favoriteItem.ButtonText) {
          obj = null;
        }
      }
    }

    return obj;
  }
  /** Delete one Reminder Note from Database and Side Bar
   * @Param NoteOID is the OID number of the current reminder note
   */
  deleteReminderNote(NoteOID: number) {
    return this.reminderNoteService.deleteReminderNote(NoteOID);
  }

  /** Delete Reminder Note(s) */
  deleteReminder() {
    this.reminderNoteService.deleteReminder();
  }

  /** Add or Edit Reminder Note */
  AddEditReminderNote(NoteIndex: number) {
    const action = NoteIndex < 0 ? 'new' : 'edit';
    const route = '/remindernote/' + action + '/' + NoteIndex;
    this.router.navigate([route]);
    if (this.windowWidth < MAX_WINDOW_WIDTH_IPAD) {
      this.sidebarTogglerClicked.emit(false);
    }
  }
  /** get number of Sections enabled in side bar
   * @returns number of sections in side bar
   */
  public getNumberOfSections(): number {
    let sections = 0;
    if (this.FavoritesEnabled()) {
      sections++;
    }
    if (this.RemindersEnabled()) {
      sections++;
    }
    return sections;
  }

  /** toggle Favorites will toggle the content section */
  toggleFavorites() {
    this.isFavoritesCollapsed = !this.isFavoritesCollapsed;
  }

  /** toggle Notes will toggle the content section */
  toggleNotes() {
    this.isNotesCollapsed = !this.isNotesCollapsed;
  }

  /** toggleRNState will change the state of all the reminder notes based on their current state. */
  toggleRNState() {
    // check for the state of the reminder notes
    const rnState = this.getRNState();
    for (let note of this.getReminderNotes().Notes) {
      (note as ReminderNote).Select = !rnState;
    }
  }

  /** Get the Reminder Notes State
   * @return boolean value, true means all is selected, false means none are selected, null means some are selected.
   */
  getRNState(): boolean {
    const rNotes = this.getReminderNotes();
    if (!rNotes) {
      return null;
    }
    let isAllSelected = true;
    let isAllUnselected = true;
    for (let note of rNotes.Notes) {
      if ((note as ReminderNote).Select) {
        isAllUnselected = false;
      } else {
        isAllSelected = false;
      }
    }

    if (isAllSelected) {
      return true;
    } else if (isAllUnselected) {
      return false;
    } else {
      return null;
    }
  }

  /** clickEventHandler manages the methods executed by click events
   * @param method - The name of the method to execute
   * @param event - The event from the UI
   * @param args - An array of any arguments to pass to the method to execute
   */
  public clickEventHandler(method: string, event, args: UICMFunction): void {
    let isNewTabItem: boolean = true;
    if (this.windowWidth < MAX_WINDOW_WIDTH_IPAD) {
      this.sidebarTogglerClicked.emit(false);
    }
    isNewTabItem = this.menuService.checkFooterTabsItem(args);
    if (isNewTabItem) {
      const focusForm = args.Focus ? args.Focus : null;
      switch (method) {
        case 'routerLink': {
          this.router.navigateByUrl(args.ActionArgs[0]);
          break;
        }
        case 'openPatientLookup': {
          this.openPatientLookup(args, event, focusForm);
          break;
        }
        case 'openFocusStudy': {
          // Focus Study outlined in favorite
          if (focusForm) {
            if (args.FunctionCode === 'FPRE' || args.FunctionCode === 'FPRI') {
              // Process Focus Study
              this.openProcessFocusLookup(args);
            } else {
              // Patient or Encounter Focus Study
              this.openPatientLookup(args, event, focusForm);
            }
          } else {
            // No Focus Study outlined in favorite - update grouped Focus MidasFunctions codes before launching focus module
            args.FunctionCode =
              args.FunctionCode === 'FEE' ||
              args.FunctionCode === 'FPE' ||
              args.FunctionCode === 'FPRE' ||
              args.FunctionCode === 'ANGFE'
                ? 'ANGFE'
                : 'ANGFI';
            this.menuService.openDefaultRouteFunction(args);
          }
          break;
        }
        case 'openFormDefinitionLookup': {
          this.openFormDefinitionLookup(args, event, focusForm);
          break;
        }
        case 'openUserFieldDefinitionLookup': {
          this.openUserFieldDefinitionLookup(args);
          break;
        }
        case 'openRemoteDataEntryParameterLookup': {
          this.openRemoteDataEntryParameterLookup(args, event, focusForm);
          break;
        }
        case 'openDefaultRouteFunction': {
          this.menuService.openDefaultRouteFunction(args);
          break;
        }
        case 'openEmployeeLookup': {
          // Employee-keyed Risk forms (Workers Comp / Employee Health) - opens the employee lookup
          this.menuService.openEmployeeLookup(args, event);
          break;
        }
        case 'openSmartReport': {
          this.menuService.openSmartReport();
          break;
        }
        default: {
          // Mirrors the mega menu's dynamic dispatch (menu.service.ts buildMenuItem) so a favorite
          // whose ClickAction has no explicit case above still launches - and fails loudly if the
          // named MenuService method does not exist, rather than silently doing nothing.
          // ClickAction is server-supplied data, so Object.prototype members
          // (toString/valueOf/hasOwnProperty/constructor) are excluded: they are functions on every
          // object and would otherwise be dispatched as silent no-ops instead of surfacing the
          // warning toast. Real MenuService methods live on its prototype, so an own-property check
          // cannot be used here.
          const isObjectMember = method === 'constructor' || method in Object.prototype;
          const handler = isObjectMember ? undefined : this.menuService[method];
          if (typeof handler === 'function') {
            handler.call(this.menuService, args, event);
          } else {
            this.toastNotificationService.genericToast(`${method} is not a valid function.`, '', 'warning');
          }
          break;
        }
      }
    }
  }

  /** opens the patient lookup modal
   * @param pModel is the model or function code for the lookup to use.  eq. REG = Risk Event.  These are from the existing application.
   */
  openPatientLookup(cmFunction: CMFunction, event, focus?: DictTerm) {
    event.preventDefault();
    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      {
        cmFunction,
        focusDefn: focus,
      },
      'patient-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(PatientlookupComponent, modalOptions);
  }

  /** opens the process User Field Definition lookup modal
   * @param args - An array of any arguments to pass to the method to execute
   */
  openUserFieldDefinitionLookup(args: UICMFunction) {
    const modalOptions = Utilities.getModalOptions<UserFieldsDefinitionComponent>(
      { functioncode: args.FunctionCode },
      'userFieldDefinition-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(UserFieldsDefinitionComponent, modalOptions);
    return false;
  }

  /** opens the process focus study lookup modal
   * @param args - An array of any arguments to pass to the method to execute
   */
  openProcessFocusLookup(args: UICMFunction) {
    const modalOptions = Utilities.getModalOptions<ProcesslookupComponent>(
      { functioncode: args.FunctionCode, focusDefn: args.Focus },
      'patient-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(ProcesslookupComponent, modalOptions);
    return false;
  }

  /** opens the form definition lookup modal
   * @param cmFunction is the Care Management Functions object to use.
   */
  openFormDefinitionLookup(cmFunction: CMFunction, event, remote?: DictTerm) {
    event.preventDefault();
    const modalOptions = Utilities.getModalOptions<RemoteDataentryLookupComponent>(
      {
        cmFunction,
        remote,
      },
      'patient-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(RemoteDataentryLookupComponent, modalOptions);
    return false;
  }

  /** opens the RDE Parameter
   * @param args - An array of any arguments to pass to the method to execute
   */
  openRemoteDataEntryParameterLookup(cmFunction: CMFunction, event, remote?: DictTerm) {
    event.preventDefault();
    const modalOptions = Utilities.getModalOptions<RdeParameterLookupComponent>(
      {
        cmFunction,
        remote,
      },
      'rde-parameter-lookup-modal'
    );
    this.bsModalRef = this.modalService.show(RdeParameterLookupComponent, modalOptions);
    return false;
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('ReminderNoteDefinition_ReminderNote');
  }

  closeSideBar() {
    const commentPopOutElem = this.document.body?.querySelector('.side-bar-popout');
    if (commentPopOutElem) {
      this.renderer?.removeClass(commentPopOutElem, 'side-bar-popout');
      this.sidebarState = false;
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
        this.adjustCommentHeight();
      }, 100);
    } else {
      if (this.showComments && this.commentsForm?.valid) {
        this.sidebarCommentStatus?.setCommentSidebarStatus(false);
      }
      if (this.showDocument && !this.docCommentValid) {
        this.sidebarCommentStatus?.setDocumentSidebarStatus(false);
      }
      if (this.showMessageBoard) {
        this.sidebarCommentStatus?.setMessageBoardSidebarStatus(false);
      }
      if (this.showSysRuleFunctions) {
        this.sidebarCommentStatus?.setSysRuleFunctionsSidebarStatus(false);
        // SRF force-opened the sidebar container when a facility row was clicked.
        // Collapse it on close so the Favorites section doesn't appear underneath.
        this.authenticationService?.setSideBarState(false, false);
      }
    }
  }

  public commentValueChange(event: string) {
    if ((event && this.commentsDetails?.hasOldComments) || !this.commentsDetails?.hasOldComments) {
      this.sidebarCommentStatus.setCommentDetails(event);
      if (!this.spellCheckerInit) {
        Utilities.refreshKeyotiControls();
        this.spellCheckerInit = true;
      }
    }
  }

  public registerSidebarComments() {
    this.subSink.sink = this.sidebarCommentStatus
      .getCommentSidebarStatus()
      .pipe(
        switchMap((status: boolean) => {
          this.showComments = status;
          if (status) {
            const commentElem = this.document.body?.querySelector('.layout-container-div');
            this.renderer?.addClass(commentElem, 'sidebar-section-visible');
            return this.sidebarCommentStatus.getCommentDetails();
          } else {
            const commentSectionElem = this.document.body?.querySelector('.sidebar-section-visible');
            if (commentSectionElem) {
              this.renderer.removeClass(commentSectionElem, 'sidebar-section-visible');
            }
          }
          return EMPTY;
        }),
        filter((commentDetails: CommentsObj | string) => typeof commentDetails !== 'string'),
        tap((commentsDetails: CommentsObj) => {
          if (commentsDetails?.id === 'sidebarComment') this.commentsDetails = commentsDetails;
          this.commentsForm.setValue(commentsDetails?.commentsData ?? '');
          this.uiControlService?.setTemplateParams(commentsDetails);
        })
      )
      .subscribe();
  }
  public registerSidebarDocument() {
    this.subSink.sink = this.sidebarCommentStatus
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.showDocument = status;
          this.toggleSidebarVisibility(status);
        }),
        switchMap((status: boolean) => (status ? this.sidebarCommentStatus.getDocumentDetails() : EMPTY)),
        filter((details: DocumentObj) => details?.id === 'sidebarDocument'),
        tap((details: DocumentObj) => (this.documentDetails = details))
      )
      .subscribe();
  }

  public registerSidebarMessageBoard() {
    this.subSink.sink = this.sidebarCommentStatus
      .getMessageBoardSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.showMessageBoard = status;
          this.toggleSidebarVisibility(status);
        }),
        switchMap((status: boolean) =>
          status ? this.sidebarCommentStatus.getMessageBoardDetails() : EMPTY
        ),
        filter((details: MessageBoardEntryObj) => details?.id === 'sidebarMessageBoard'),
        tap((details: MessageBoardEntryObj) => (this.messageBoardDetails = details))
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentStatus.messageBoardCloseRequest$.subscribe(() => {
      if (this.showMessageBoard) {
        this.onMessageBoardClose();
      }
    })
  }

  public registerSidebarInterQual(): void {
    // toggleSidebarVisibility()/'sidebar-section-visible' is also what makes .side-bar's height
    // track the patient header (layout.component.scss's `.sidebar-section-visible .left-
    // container:has(cm-quality-management) + .side-bar` and friends) the same way it does for
    // Favorites - a prior attempt skipped this call to dodge Comments-only CSS
    // (.anchor/.error-section/.new-comment) that leaked in unscoped; that CSS is now scoped to
    // .comments-template-section instead, so this call is safe again.
    this.subSink.sink = this.sidebarCommentStatus.getInterQualSidebarStatus().subscribe((status: boolean) => {
      this.showInterQual = status;
      this.toggleSidebarVisibility(status);
      this.animateInterQualPanel(status);
    });
    // The panel's own open/close decision (whether a row click should just show the sidebar or
    // launch the CERMe modal first) lives inside InterqualReviewComponent, driven by this same
    // getInterQualDetails() stream - but that only works once the component exists. On the very
    // first click, it doesn't yet (it's lazy-loaded), and getInterQualDetails() is a plain
    // Subject, not a BehaviorSubject, so a payload emitted before anyone is subscribed is lost
    // for good, not just delayed. So this triggers the load and then re-delivers that specific
    // payload once the panel's own subscription is live.
    this.subSink.sink = this.sidebarCommentStatus.getInterQualDetails().subscribe((details) => {
      if (typeof details !== 'string' && details?.physicianGroup && !this.interQualPanelRef) {
        this.loadInterQualPanel(details);
      }
    });
  }

  public onMessageBoardSaved() {
    this.sidebarCommentStatus.notifyMessageBoardSaved();
    this.closeSideBar();
  }

  // Every close goes through the panel so its unsaved-changes prompt runs.
  public onMessageBoardClose() {
    if (this.messageBoardPanel) {
      this.messageBoardPanel.onCancel();
    } else {
      this.closeSideBar();
    }
  }

  public onMessageBoardCloseDeclined() {
    this.sidebarCommentStatus.notifyMessageBoardCloseDeclined();
  }

  /** Loads cm-quality-management-interqual-review the first time a row's Retrospective review is
   * opened. Dynamic import keeps CmQualityManagementModule's lazy chunk out of the eager bundle
   * this component (app-sidebar, always active) ships in - a static import/template reference
   * would pull it in for every page. Created once and left alive for the rest of the session,
   * same as Comments/Document (which are always instantiated, just hidden via [hidden]/@if).
   * @param details the payload that triggered the load - re-delivered below since the panel's own
   * constructor subscription wasn't live in time to receive the original emission.
   */
  private async loadInterQualPanel(details: InterQualObj): Promise<void> {
    if (this.interQualPanelLoading || this.interQualPanelRef || !this.interQualHost) {
      return;
    }
    this.interQualPanelLoading = true;
    const { InterqualReviewComponent } = await import(
      'src/cm-quality-management/quality-management/interqual/interqual-review.component'
    );
    this.interQualPanelRef = this.interQualHost.createComponent(InterqualReviewComponent);
    this.interQualPanelLoading = false;
    this.sidebarCommentStatus.setInterQualDetails(details);
  }

  /** Plays the InterQual panel's open/close transition. Opening renders the panel immediately in
   * its hidden starting state, then flips it visible on the next animation frame so the browser
   * has actually painted that starting state before the transition begins - without the extra
   * frame, unhiding and applying the "visible" class in the same change-detection pass skips
   * straight to the end state. Closing flips it invisible first and defers the actual [hidden]
   * (which would otherwise cut the fade-out off mid-transition) until the transition has had time
   * to finish.
   * @param open true to play the open transition, false to play the close transition
   */
  private animateInterQualPanel(open: boolean): void {
    if (this.interQualHideTimer) {
      clearTimeout(this.interQualHideTimer);
      this.interQualHideTimer = null;
    }
    if (open) {
      this.interQualRendered = true;
      this.interQualVisible = false;
      requestAnimationFrame(() => {
        this.interQualVisible = true;
      });
    } else {
      this.interQualVisible = false;
      this.interQualHideTimer = setTimeout(() => {
        this.interQualRendered = false;
        this.interQualHideTimer = null;
      }, SidebarComponent.INTERQUAL_PANEL_TRANSITION_MS);
    }
  }

  public registerSidebarSysRuleFunctions(): void {
    this.subSink.sink = this.sidebarCommentStatus
      .getSysRuleFunctionsSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.showSysRuleFunctions = status;
          this.toggleSidebarVisibility(status);
          if (status) {
            this.document.body.classList.add('srf-sidebar-open');
          } else {
            this.document.body.classList.remove('srf-sidebar-open');
          }
        }),
        switchMap((status: boolean) => (status ? this.sidebarCommentStatus.getSysRuleFunctionsDetails() : EMPTY as Observable<SysRuleFunctionsSidebarDetails | null>)),
        tap((details) => {
          this.sysRuleFunctionsDetails = details;
          this.syncSysRuleFunctionLookupState(this.sysRuleFunctionsDetails?.functions);
        })
      )
      .subscribe();
  }

  // closeSysRuleFunctionsSidebar() {
  //   this.sidebarCommentStatus.setSysRuleFunctionsSidebarStatus(false);
  // }

  private toggleSidebarVisibility(show: boolean): void {
    const elem = this.document.body?.querySelector(show ? '.layout-container-div' : '.sidebar-section-visible');
    if (elem) {
      this.renderer?.[show ? 'addClass' : 'removeClass'](elem, 'sidebar-section-visible');
    }
  }
  popOutCommentSection() {
    const commentElem = this.document.body?.querySelector('.layout-container-div');
    this.renderer?.addClass(commentElem, 'side-bar-popout');
    this.sidebarState = true;
    setTimeout(() => {
      this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
      this.adjustCommentHeight();
    }, 100);
  }


  public registerSidebarRescheduleDetails() {
    this.rescheduleForm = this.fb.group({
      ReviewDate: [{ value: '', disabled: true }],
      RescheduleDate: [''],
      ReschReason: [null],
      Comments: [''],
    });

    this.subSink.sink = this.sidebarCommentStatus
      .getRescheduleDetailsSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.showRescheduleDetails = status;
          this.toggleSidebarVisibility(status);
        }),
        switchMap((status: boolean) => (status ? this.sidebarCommentStatus.getRescheduleDetails() : EMPTY)),
        tap((details) => {
          this.rescheduleDetails = details;
          this.rescheduleForm.reset(
            {
              ReviewDate: details?.reviewDate ?? '',
              RescheduleDate: details?.rescheduleDate ?? '',
              ReschReason: details?.reschReason ?? null,
              Comments: details?.comments ?? '',
            },
            { emitEvent: false }
          );
        })
      )
      .subscribe();

    // Push edits (Reschedule Date / Reason / Comments) back to the Reschedule Reviews tab.
    this.subSink.sink = this.rescheduleForm.valueChanges.subscribe(() => this.onRescheduleFieldChange());
  }

  onRescheduleFieldChange(): void {
    if (!this.rescheduleDetails) {
      return;
    }
    this.sidebarCommentStatus.requestRescheduleDetailUpdate({
      index: this.rescheduleDetails.index,
      rescheduleDate: this.rescheduleForm.get('RescheduleDate')?.value ?? '',
      reschReason: this.rescheduleForm.get('ReschReason')?.value ?? null,
      comments: this.rescheduleForm.get('Comments')?.value ?? '',
    });
  }

  closeRescheduleDetails() {
    this.sidebarCommentStatus.setRescheduleDetailsSidebarStatus(false);
  }

  public registerSidebarRescheduleReview() {
    // Rescheduled Date is mandatory - Reschedule cannot be saved without one, and it still may not
    // be in the past. dateSyntaxValidator catches a malformed value first - noPastDateValidator runs
    // `new Date(value)` and silently passes an unparseable string (Invalid Date comparisons are
    // always false), same as the date fields in CertificationComponent.
    this.rescheduleReviewForm = this.fb.group({
      ReviewDate: [{ value: null, disabled: true }],
      RescheduledDate: [
        null,
        [
          Validators.required,
          this.customValidators?.dateSyntaxValidator('Rescheduled date'),
          this.customValidators?.noPastDateValidator(),
        ],
      ],
      RescheduledReason: [null],
      // Comments go to Cache, so the invalid-character guard applies here as it does in the
      // Comments drawer.
      Comments: [null, [this.customValidators?.noInvalidCacheCharacters()]],
    });

    this.subSink.sink = this.sidebarCommentStatus
      .getRescheduleReviewSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          // The drawer force-opens the sidebar container, so collapse it again on every close path —
          // otherwise the Favorites section shows through underneath. Guarded on the drawer having
          // been open, so the initial `false` does not close a sidebar the user opened themselves.
          if (!status && this.showRescheduleReview) {
            this.authenticationService?.setSideBarState(false, false);
          }
          this.showRescheduleReview = status;
          this.toggleSidebarVisibility(status);
          // Always open a fresh form on load; do not retain previous values
          if (status) {
            this.rescheduleReviewSubmittedInvalid = false;
            this.rescheduleReviewForm.reset({
              ReviewDate: null,
              RescheduledDate: null,
              RescheduledReason: null,
              Comments: null,
            });
          }
        }),
        switchMap((status: boolean) => (status ? this.sidebarCommentStatus.getRescheduleReviewDetails() : EMPTY as Observable<RescheduleReviewSidebarDetails | null>)),
        tap((details) => {
          this.rescheduleReviewDetails = details;
          // Reopening a row shows the reschedule values it already carries.
          this.rescheduleReviewForm.patchValue(
            {
              // The server carries the scheduled review date in PreviousReviewDate; ReviewDate is
              // only the fallback for a case that came through without one.
              ReviewDate: details?.PreviousReviewDate || details?.ReviewDate || null,
              RescheduledDate: details?.RescheduleDate || null,
              RescheduledReason: details?.ReschReason ?? null,
              Comments: details?.Comments ?? null,
            },
            { emitEvent: false }
          );
        })
      )
      .subscribe();

    // Hand what the user types to the owning tab as it changes, so it survives leaving the tab or pill.
    // Only user edits count: the reset/patch on open leave the form pristine.
    this.subSink.sink = this.rescheduleReviewForm.valueChanges.subscribe(() => {
      if (!this.showRescheduleReview || !this.rescheduleReviewDetails || !this.rescheduleReviewForm.dirty) {
        return;
      }
      const form = this.rescheduleReviewForm.getRawValue();
      this.sidebarCommentStatus.updateRescheduleReviewDraft({
        index: this.rescheduleReviewDetails.index ?? 0,
        rescheduleDate: form.RescheduledDate ?? '',
        reschReason: form.RescheduledReason ?? null,
        comments: form.Comments ?? '',
      });
    });
  }

  /** True while Rescheduled Date, Reason and Comments are all empty - nothing for Reschedule to save. */
  get rescheduleReviewEmpty(): boolean {
    const raw = this.rescheduleReviewForm?.getRawValue() ?? {};
    // An unselected dictionary term arrives as { OID: 0, Name: '', Code: '' }, not null - same as
    // ruleRowValidator's hasRule check above.
    const hasReason = raw.RescheduledReason != null && Number(raw.RescheduledReason.OID) !== 0;
    return !raw.RescheduledDate && !hasReason && !raw.Comments?.trim();
  }

  closeRescheduleReview() {
    // When popped out, closing should collapse the popout and retain the docked sidebar.
    const popOutElem = this.document.body?.querySelector('.side-bar-popout');
    if (popOutElem) {
      this.renderer?.removeClass(popOutElem, 'side-bar-popout');
      this.sidebarState = false;
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
        this.adjustCommentHeight();
      }, 100);
      return;
    }
    this.sidebarCommentStatus.setRescheduleReviewSidebarStatus(false);
  }

  /** hasRescheduleReviewError determines if the reschedule review field has an error - same
   * hasError/validationError pattern CriticalEventScanComponent uses for its date fields. */
  hasRescheduleReviewError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.rescheduleReviewSubmittedInvalid);
  }

  /** rescheduleReviewValidationError returns the error message for the reschedule review field in error. */
  rescheduleReviewValidationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.rescheduleReviewSubmittedInvalid);
  }

  /** saveRescheduleReview - hands the entered values to the owning tab, which applies them to the
   * grid row and persists them with the screen's Save. */
  saveRescheduleReview() {
    this.rescheduleReviewForm.markAllAsTouched();
    this.rescheduleReviewSubmittedInvalid = this.rescheduleReviewForm.invalid;
    if (this.rescheduleReviewForm.invalid) {
      return;
    }

    const form = this.rescheduleReviewForm.getRawValue();

    this.sidebarCommentStatus.requestRescheduleReviewSave({
      index: this.rescheduleReviewDetails?.index ?? 0,
      rescheduleDate: form.RescheduledDate ?? '',
      reschReason: form.RescheduledReason ?? null,
      comments: form.Comments ?? '',
    });
    this.closeRescheduleReview();
  }

  public registerSidebarAssignmentRules() {
    this.rulesForm = this.fb.group({ Rules: this.fb.array([]) });

    this.subSink.sink = this.sidebarCommentStatus
      .getAssignmentRulesSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          // Collapsed on close for the same reason as the Facility Assignment drawer: both are opened
          // from the Assignment Definition tab, which force-opens the sidebar container.
          if (!status && this.showAssignmentRules) {
            this.authenticationService?.setSideBarState(false, false);
          }
          this.showAssignmentRules = status;
          this.toggleSidebarVisibility(status);
        }),
        switchMap((status: boolean) => (status ? this.sidebarCommentStatus.getAssignmentRulesDetails() : EMPTY)),
        tap((details) => {
          this.assignmentRulesDetails = details;
          this.rebuildRulesForm(details?.rules ?? []);
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentStatus.assignmentRuleFlush$.subscribe(() => {
      this.flushAllRuleChanges();
    });
  }

  private ruleRowValidator(group: AbstractControl): ValidationErrors | null {
    const assignOID = group.get('AssignOID')?.value ?? 0;
    const rule = group.get('Rule')?.value;
    const hasRule = rule != null && Number(rule.OID) !== 0;
    if (assignOID !== 0 && !hasRule) {
      return { savedRowEmpty: true };
    }
    if (assignOID === 0 && !hasRule) {
      return { ruleRowIncomplete: true };
    }
    return null;
  }

  private rebuildRulesForm(rules: import('projects/cm-midas-api').HCMAssignMethByRulesRule[]): void {
    this.ruleSaveAttempted = false;
    const fa = this.rulesForm.get('Rules') as FormArray;
    fa.clear();
    rules.forEach((rule) => {
      const group = this.fb.group({
        AssignOID: [rule.AssignOID ?? 0],
        Rule: [rule.Rule ?? null],
        Priority: [rule.Priority ?? ''],
        Active: [rule.Active ?? false],
      }, { validators: this.ruleRowValidator });
      if ((rule.AssignOID ?? 0) !== 0) {
        group.get('Rule').disable({ emitEvent: false });
      }
      fa.push(group);
    });
  }

  get rulesFormArray(): FormArray {
    return this.rulesForm?.get('Rules') as FormArray;
  }

  getRulesControls(): AbstractControl[] {
    return this.rulesFormArray?.controls ?? [];
  }

  addAssignmentRule(): void {
    if (this.assignmentRulesDetails?.isReadOnly) return;
    const ignoreList = this.getRulesControls()
      .map(ctrl => (ctrl.get('Rule')?.value as import('projects/cm-midas-api').DictTerm)?.OID)
      .filter((oid): oid is number => oid != null);
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.HCMAssignMethodRules,
        lookuptitle: null,
        fieldLabelText: 'Rule',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList
      },
      'dictionary-lookup-modal',
      false
    );
    this.bsModalRef = this.modalService.show(DictLookupComponent, modalOptions);

    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      const selected: import('projects/cm-midas-api').DictTerm[] = (this.bsModalRef as BsModalRef<DictLookupComponent>).content?.selectedData ?? [];
      if (selected.length) {
        this.sidebarCommentStatus.requestAssignmentRuleAddFromLookup(selected);
      }
      // ngx-bootstrap restores focus to the triggering "Add rule" button after the modal
      // hide animation, which shows the Alloy button's blue focus ring. Blur it once that
      // focus restoration has run so the button returns to its resting (black border) state.
      setTimeout(() => (document.activeElement as HTMLElement)?.blur());
    });
  }

  deleteAssignmentRule(index: number): void {
    if (this.assignmentRulesDetails?.isReadOnly) return;
    this.activeRuleMenuIndex = null;
    this.sidebarCommentStatus.requestAssignmentRuleDelete(index);
  }

  toggleRuleMenu(index: number, event: MouseEvent): void {
    event.stopPropagation();
    if (this.activeRuleMenuIndex === index) {
      this.activeRuleMenuIndex = null;
      return;
    }
    const btn = event.currentTarget as HTMLElement;
    const rect = btn.getBoundingClientRect();
    this.ruleMenuPosition = {
      top: rect.bottom,
      right: window.innerWidth - rect.right,
    };
    this.activeRuleMenuIndex = index;
  }

  closeRuleMenu(): void {
    this.activeRuleMenuIndex = null;
  }

  onRuleDragStart(index: number): void {
    if (this.assignmentRulesDetails?.isReadOnly) return;
    this.dragRuleIndex = index;
  }

  onRuleDragOver(event: DragEvent, index: number): void {
    if (this.assignmentRulesDetails?.isReadOnly) return;
    event.preventDefault();
    this.dragOverRuleIndex = index;
  }

  onRuleDrop(event: DragEvent, targetIndex: number): void {
    if (this.assignmentRulesDetails?.isReadOnly) return;
    event.preventDefault();
    const from = this.dragRuleIndex;
    this.dragRuleIndex = null;
    this.dragOverRuleIndex = null;
    if (from === null || from === targetIndex) return;
    const moved = this.rulesFormArray.at(from);
    this.rulesFormArray.removeAt(from);
    this.rulesFormArray.insert(targetIndex, moved);
    this.rulesFormArray.controls.forEach((ctrl, i) => {
      const group = ctrl as FormGroup;
      const raw = group.getRawValue();
      this.sidebarCommentStatus.requestAssignmentRuleUpdate(i, {
        AssignOID: raw.AssignOID,
        Rule: raw.Rule,
        Priority: String(i + 1),
        Active: raw.Active,
      });
    });
  }

  onRuleDragEnd(): void {
    this.dragRuleIndex = null;
    this.dragOverRuleIndex = null;
  }

  getRulePriority(index: number): string {
    let n = 0;
    for (let i = 0; i < this.rulesFormArray.length; i++) {
      const group = this.rulesFormArray.at(i) as FormGroup;
      if (!group.get('Active')?.value) continue;
      n += 1;
      if (i === index) return String(n);
    }
    return '—';
  }

  showRuleInfo(index: number, event?: MouseEvent): void {
    if (event) {
      event.stopPropagation();
    }

    // Toggle tooltip: if clicking the same index, hide it; otherwise show new one
    if (this.activeRuleInfoIndex === index) {
      this.activeRuleInfoIndex = null;
      return;
    }

    this.activeRuleMenuIndex = null;
    this.activeRuleInfoIndex = index;

    const ruleCtrl = this.rulesFormArray.at(index);
    const rule = ruleCtrl?.get('Rule')?.value;
    const ruleOID: number = rule?.OID ?? 0;
    if (!ruleOID) return;

    // Fetch and cache rule info for tooltip display
    if (!this.ruleInfoMap.has(ruleOID)) {
      this.hcmService.hCMAssignMethByRulesGetRuleInfo(ruleOID).subscribe({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
         next: (response:any) => {
          const fields: { Prompt: string; Value: string }[] = response?.Field ?? [];
          // Label and value are rendered separately so the "Field n" label can be de-emphasised.
          // The server supplies the label; fall back to the ordinal when it comes through empty.
          const items = fields.map((f, i) => ({ label: f?.Prompt || `Field ${i + 1}`, value: f?.Value ?? '' }));
          this.ruleInfoMap.set(ruleOID, { fields: items, message: items.length ? '' : 'No information available.' });
          this.sysRuleCdRef.detectChanges();
        },
        error: () => {
          this.ruleInfoMap.set(ruleOID, { fields: [], message: 'Failed to retrieve rule info.' });
          this.sysRuleCdRef.detectChanges();
        },
      });
    }
  }

  /** getRuleInfo - the cached popover contents for a rule row, or the loading placeholder. */
  getRuleInfo(index: number): RuleInfoView {
    const ruleCtrl = this.rulesFormArray.at(index);
    const rule = ruleCtrl?.get('Rule')?.value;
    const ruleOID: number = rule?.OID ?? 0;
    return this.ruleInfoMap.get(ruleOID) ?? { fields: [], message: 'Loading...' };
  }

  isRuleInfoVisible(index: number): boolean {
    return this.activeRuleInfoIndex === index;
  }

  onRuleActiveChanged(index: number, value: unknown): void {
    if (this.assignmentRulesDetails?.isReadOnly) return;
    const group = this.rulesFormArray.at(index) as FormGroup;
    let parsed: boolean;
    if (typeof value === 'boolean') {
      parsed = value;
    } else if (value != null && typeof value === 'object' && 'detail' in value) {
      parsed = !!(value as { detail: unknown }).detail;
    } else {
      parsed = !!value;
    }
    // A value that already matches the row is not a user action, and is dropped rather than reported as
    // an edit. sympl-toggle emits `symplvalue` from its `value` watcher, so each card's Active state
    // written from Angular comes straight back as if it had been switched — which means simply opening
    // this drawer would report every rule as changed, marking the Assignment Definition tab dirty and
    // lighting up the pill's unsaved-changes icon untouched. Switching the toggle by hand always flips
    // the value, so a real change is never mistaken for this echo.
    if (!!group?.get('Active')?.value === parsed) {
      return;
    }
    group.get('Active')?.setValue(parsed);
    this.onRuleFieldChange(index);
  }

  onRuleFieldChange(index: number): void {
    const group = this.rulesFormArray.at(index) as FormGroup;
    const raw = group.getRawValue();
    this.sidebarCommentStatus.requestAssignmentRuleUpdate(index, {
      AssignOID: raw.AssignOID,
      Rule: raw.Rule,
      Priority: this.getRulePriority(index),
      Active: raw.Active,
    });
  }

  flushAllRuleChanges(): void {
    if (!this.rulesFormArray) return;
    this.ruleSaveAttempted = true;

    for (let i = this.rulesFormArray.length - 1; i >= 0; i--) {
      const group = this.rulesFormArray.at(i) as FormGroup;
      const assignOID = group.get('AssignOID')?.value ?? 0;
      const rule = group.get('Rule')?.value;
      const isEmpty = rule == null;
      if (isEmpty && assignOID === 0) {
        this.rulesFormArray.removeAt(i);
        this.sidebarCommentStatus.requestAssignmentRuleDeleteSilent(i);
      }
    }

    this.rulesFormArray.controls.forEach((ctrl, i) => {
      const group = ctrl as FormGroup;
      const raw = group.getRawValue();
      this.sidebarCommentStatus.requestAssignmentRuleUpdate(i, {
        AssignOID: raw.AssignOID,
        Rule: raw.Rule,
        Priority: raw.Priority,
        Active: raw.Active,
      });
    });
  }

  closeAssignmentRules() {
    // When popped out, closing should collapse the popout and retain the docked sidebar.
    const popOutElem = this.document.body?.querySelector('.side-bar-popout');
    if (popOutElem) {
      this.renderer?.removeClass(popOutElem, 'side-bar-popout');
      this.sidebarState = false;
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
        this.adjustCommentHeight();
      }, 100);
      return;
    }
    this.sidebarCommentStatus.setAssignmentRulesSidebarStatus(false);
  }

  // ── Facility Assignment drawer ──────────────────────────────────────────────

  public registerSidebarFacilityAssignment(): void {
    this.subSink.sink = this.sidebarCommentStatus
      .getFacilityAssignmentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          // The drawer force-opens the sidebar container, so collapse it again on every close path —
          // otherwise the Favorites section shows through underneath. Guarded on the drawer having
          // been open, so the initial `false` does not close a sidebar the user opened themselves.
          if (!status && this.showFacilityAssignment) {
            this.authenticationService?.setSideBarState(false, false);
          }
          if (!status) {
            // Nothing of the facility just closed is kept, so the next open cannot show its fields under
            // another facility's name while that facility's own details are still on their way in.
            this.facilityAssignmentDetails = null;
            this.facilityAssignBy = 1;
            this.facilityFirstAssignment = null;
            this.facilitySecondAssignment = null;
            this.facilitySecondAssignmentTouched = false;
            this.facilityFirstAssignmentTouched = false;
            this.sidebarCommentStatus.setFacilityAssignmentDraft(null);
          }
          this.showFacilityAssignment = status;
          this.toggleSidebarVisibility(status);
        }),
        switchMap((status: boolean) =>
          status
            ? this.sidebarCommentStatus.getFacilityAssignmentDetails()
            : (EMPTY as Observable<FacilityAssignmentSidebarDetails | null>)
        ),
        tap((details) => {
          // Copied out rather than read straight off `details`, so editing a field cannot write back
          // into the object the tab published.
          this.facilityAssignmentDetails = details;
          this.facilityAssignBy = details?.numberOfAssignVars === 2 ? 2 : 1;
          this.facilityFirstAssignment = details?.firstAssignment ?? null;
          this.facilitySecondAssignment = details?.secondAssignment ?? null;
          // Another facility's fields are not ones this user has left empty.
          this.facilitySecondAssignmentTouched = false;
          this.facilityFirstAssignmentTouched = false;
          this.publishFacilityAssignmentDraft();
        })
      )
      .subscribe();

    // Save was clicked with a dropdown still unanswered: from here on the fields report being empty
    // themselves, the same way leaving them that way by hand does.
    this.subSink.sink = this.sidebarCommentStatus.facilityAssignmentValidate$.subscribe(() => {
      this.facilitySecondAssignmentTouched = true;
      this.facilityFirstAssignmentTouched = true;
    });
  }

  /** Encounter fields the first dropdown offers, as the Assignment Definition tab read them. */
  get facilityAssignmentOptions(): ISymplDropdownOption[] {
    return (this.facilityAssignmentDetails?.assignmentOptions ?? []) as ISymplDropdownOption[];
  }

  /**
   * What the second dropdown offers: the same fields less the one already assigned on first, so a
   * facility cannot be set to split its work on one field twice.
   */
  get facilitySecondAssignmentOptions(): ISymplDropdownOption[] {
    const first = Number(this.facilityFirstAssignment) || 0;
    return this.facilityAssignmentOptions.filter((option) => Number(option.key) !== first);
  }

  /**
   * Identity of the facility the drawer is editing, for the `@for` block both dropdowns sit in.
   *
   * Moving the drawer to another facility rebuilds them rather than rewriting `value` on the elements the
   * previous facility left behind. sympl-dropdown emits `symplvalue` from its `value` watcher, so a
   * reused element hands the incoming facility's values back as if they had been picked, and anything it
   * still holds of the outgoing one is reported against the facility that replaced it.
   */
  get facilityAssignmentKey(): string[] {
    return [String(this.facilityAssignmentDetails?.facilityOID ?? '')];
  }

  /**
   * Identity of that list, for the `@for` block the second dropdown sits in.
   *
   * sympl-dropdown copies `options` as it renders and only watches `value`, so handing a live element a
   * newly filtered list does nothing at all. Keying the block on the excluded field rebuilds the element
   * whenever the first assignment changes, which is the only way the shorter list reaches the DOM.
   */
  get facilitySecondAssignmentOptionsKey(): string[] {
    return [String(this.facilityFirstAssignment ?? '')];
  }

  /**
   * Assigning on two encounter fields needs both of them: a first field on its own has nothing to pair
   * with, so the Assignment Definition tab holds Save back until the second is chosen.
   */
  get facilityAssignmentSecondRequired(): boolean {
    return this.facilityAssignBy === 2 && !this.facilitySecondAssignment;
  }

  /**
   * What the Second Assignment dropdown states under itself, empty while it has nothing to report.
   *
   * Held back until the field has been left empty rather than shown the moment two fields are asked for:
   * revealing a mandatory field is not the same as failing to answer it, and the tab keeps Save shut
   * until it is answered either way. See `facilitySecondAssignmentTouched`.
   */
  get facilitySecondAssignmentError(): string {
    return this.facilityAssignmentSecondRequired && this.facilitySecondAssignmentTouched ? 'Required' : '';
  }

  /** The user has left the Second Assignment dropdown; from here on an empty one is reported as such. */
  onFacilitySecondAssignmentBlur(): void {
    this.facilitySecondAssignmentTouched = true;
  }

  /**
   * What the First Assignment dropdown states under itself. Every facility assigns on at least one
   * encounter field, so an empty one is reported once the user has left it that way — or once Save has
   * been clicked on it, which is the same unanswered field reached from the other direction.
   */
  get facilityFirstAssignmentError(): string {
    return !this.facilityFirstAssignment && this.facilityFirstAssignmentTouched ? 'Required' : '';
  }

  /** The user has left the First Assignment dropdown; from here on an empty one is reported as such. */
  onFacilityFirstAssignmentBlur(): void {
    this.facilityFirstAssignmentTouched = true;
  }

  /**
   * The same field cannot be used twice. Now that the first field is kept out of the second dropdown
   * this is not reachable by picking, so it stands as a guard on a pair pushed in already colliding.
   */
  get facilityAssignmentDuplicate(): boolean {
    return (
      this.facilityAssignBy === 2 &&
      !!this.facilityFirstAssignment &&
      this.facilityFirstAssignment === this.facilitySecondAssignment
    );
  }

  onFacilityAssignByChange(count: number): void {
    this.facilityAssignBy = count === 2 ? 2 : 1;
    // A field that has only just been asked for has not been left empty by the user, and one that no
    // longer applies has nothing to report — either way the dropdown starts clean.
    this.facilitySecondAssignmentTouched = false;
    if (this.facilityAssignBy === 1) {
      // Dropping back to one field would otherwise leave a stale second value in the payload.
      this.facilitySecondAssignment = null;
    }
    this.publishFacilityAssignment();
  }

  onFacilityAssignmentFieldChange(level: 1 | 2, selected: string | number | null): void {
    // Clearing the dropdown sends a nullish key, which falls through to null.
    const value = Number(selected) || null;
    // sympl-dropdown emits from its `value` watcher, so a value Angular wrote to the element arrives back
    // here as if it had been picked. Nothing has changed in that case, so it goes no further: the tab
    // would otherwise take the drawer merely opening as an edit to the facility.
    if (value === (level === 1 ? this.facilityFirstAssignment : this.facilitySecondAssignment)) {
      return;
    }
    if (level === 1) {
      this.facilityFirstAssignment = value;
      // The field just taken on first is no longer offered on second, so a second already sitting on it
      // is dropped rather than left showing a choice its own list no longer has.
      if (value && this.facilitySecondAssignment === value) {
        this.facilitySecondAssignment = null;
      }
    } else {
      this.facilitySecondAssignment = value;
    }
    this.publishFacilityAssignment();
  }

  /** Hands the drawer's values to the Assignment Definition tab, which owns the facility list. */
  private publishFacilityAssignment(): void {
    if (!this.facilityAssignmentDetails) {
      return;
    }
    this.sidebarCommentStatus.requestFacilityAssignmentUpdate(this.facilityAssignmentSelection());
    this.publishFacilityAssignmentDraft();
  }

  /**
   * Leaves the drawer's values where the Assignment Definition tab can read them on the Save click.
   *
   * Separate from the update above because the tab takes that as an edit to a facility, and drops one
   * that changes nothing — a facility opened with both dropdowns empty being exactly that. Save still has
   * to see those empty fields to report them.
   */
  private publishFacilityAssignmentDraft(): void {
    this.sidebarCommentStatus.setFacilityAssignmentDraft(
      this.facilityAssignmentDetails ? this.facilityAssignmentSelection() : null
    );
  }

  /** The drawer's values as the tab reads them. */
  private facilityAssignmentSelection(): FacilityAssignmentUpdate {
    return {
      index: this.facilityAssignmentDetails.index,
      numberOfAssignVars: this.facilityAssignBy,
      firstAssignment: this.facilityFirstAssignment,
      secondAssignment: this.facilityAssignBy === 2 ? this.facilitySecondAssignment : null,
    };
  }

  closeFacilityAssignment(): void {
    // When popped out, closing should collapse the popout and retain the docked sidebar.
    const popOutElem = this.document.body?.querySelector('.side-bar-popout');
    if (popOutElem) {
      this.renderer?.removeClass(popOutElem, 'side-bar-popout');
      this.sidebarState = false;
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
        this.adjustCommentHeight();
      }, 100);
      return;
    }
    this.sidebarCommentStatus.setFacilityAssignmentSidebarStatus(false);
  }

  // ── Work Assignment drawer ──────────────────────────────────────────────────
  //
  // Presentation only. The Work Assignment tab owns the employee, the facility/rule tree and every
  // API call; this drawer renders the pushed `workAssignmentDetails` and asks for changes through
  // requestWorkAssignmentNavigate / requestWorkAssignmentNodesChange.

  public registerSidebarWorkAssignment(): void {
    this.subSink.sink = this.sidebarCommentStatus
      .getWorkAssignmentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          // The drawer force-opens the sidebar container, so collapse it again on every close path —
          // otherwise the Favorites section shows through underneath. Guarded on the drawer having
          // been open, so the initial `false` does not close a sidebar the user opened themselves.
          if (!status && this.showWorkAssignment) {
            this.authenticationService?.setSideBarState(false, false);
          }
          this.showWorkAssignment = status;
          this.toggleSidebarVisibility(status);
        }),
        switchMap((status: boolean) =>
          status
            ? this.sidebarCommentStatus.getWorkAssignmentDetails()
            : (EMPTY as Observable<WorkAssignmentSidebarDetails | null>)
        ),
        tap((details) => {
          // The callout and the unassign toggle belong to the facility list, so leaving it drops both.
          if (details?.view !== 'facilities') {
            this.closeWorkAssignmentAssignCallout();
            this.workAssignmentUnassignMode = false;
          } else if (!details?.facilities?.length) {
            // An empty list takes the "Done" toggle down with it — the header only renders it while the
            // employee holds a facility — so the mode has to be dropped from here. Left on, it also keeps
            // "Assign facility" hidden, which stranded an employee whose only facility had just been
            // unassigned: nothing on screen could turn the mode off or add a facility back.
            this.workAssignmentUnassignMode = false;
          }
          this.workAssignmentDetails = details;
        })
      )
      .subscribe();
  }

  /** Facility the drill-down is currently inside, for the 'rules' and 'rule' steps. */
  get workAssignmentFacility(): WorkAssignmentFacilityRow | null {
    const details = this.workAssignmentDetails;
    if (!details?.facilityOID) {
      return null;
    }
    return details.facilities?.find((facility) => facility.facilityOID === details.facilityOID) ?? null;
  }

  /** Rule open in the editor step. */
  get workAssignmentRule(): WorkAssignmentRuleRow | null {
    const index = this.workAssignmentDetails?.ruleIndex;
    if (index === null || index === undefined) {
      return null;
    }
    return this.workAssignmentFacility?.rules?.[index] ?? null;
  }

  /** Prompt of the open rule's first assignment variable — the label on the top-level Add button. */
  get workAssignmentRootPrompt(): string | null {
    return this.workAssignmentDetails?.fields?.[0]?.prompt ?? null;
  }

  /**
   * The open rule's chosen values, one card per top-level value with that value's descendants
   * flattened depth-first behind it. The walk is depth-first, so a level-1 node is always visited
   * before its own children — which is what lets the last group collect them.
   */
  get workAssignmentTreeGroups(): WorkAssignmentTreeGroup[] {
    const fields = this.workAssignmentDetails?.fields ?? [];
    const groups: WorkAssignmentTreeGroup[] = [];

    const walk = (nodes: WorkAssignmentNode[], prefix: string, level: number): void => {
      nodes.forEach((node, index) => {
        const path = prefix ? `${prefix}.${index}` : String(index);
        const row: WorkAssignmentTreeRow = {
          path,
          level,
          // `||`, not `??`: a term can arrive with an empty name and only a code, and nullish
          // coalescing would keep the empty name and leave the row blank.
          name: node.term?.Name?.trim() || node.term?.Code?.trim() || '',
          // fields is level-ordered, so the child level of a 1-based level L sits at index L.
          childPrompt: fields[level]?.prompt ?? null,
          removable: level === 1 || nodes.length > 1,
        };
        if (level === 1) {
          groups.push({ path, rows: [row] });
        } else {
          groups[groups.length - 1].rows.push(row);
        }
        walk(node.children ?? [], path, level + 1);
      });
    };

    walk(this.workAssignmentDetails?.nodes ?? [], '', 1);
    return groups;
  }

  openWorkAssignmentFacility(facilityOID: number): void {
    this.sidebarCommentStatus.requestWorkAssignmentNavigate({ view: 'rules', facilityOID });
  }

  /** Facilities the callout offers — every defined one the employee does not hold yet. */
  get workAssignmentAssignableRows(): WorkAssignmentAssignableFacility[] {
    return this.workAssignmentDetails?.assignableFacilities ?? [];
  }

  /**
   * The button is hidden once there is nothing left to assign, and kept while the definition is
   * still loading so it does not flash in after the list arrives.
   */
  get canAssignWorkAssignmentFacility(): boolean {
    return this.workAssignmentAssignableRows.length > 0 || !!this.workAssignmentDetails?.loadingAssignable;
  }

  /** Ticked count, so the Assign button can stay disabled while nothing is picked. */
  get workAssignmentAssignCount(): number {
    return this.workAssignmentAssignSelection.size;
  }

  /** Each opening starts from a clean set, as reopening after an assign should not re-tick anything. */
  toggleWorkAssignmentAssignCallout(): void {
    this.workAssignmentAssignSelection.clear();
    this.showWorkAssignmentAssignCallout = !this.showWorkAssignmentAssignCallout;
  }

  closeWorkAssignmentAssignCallout(): void {
    this.showWorkAssignmentAssignCallout = false;
    this.workAssignmentAssignSelection.clear();
  }

  isWorkAssignmentFacilitySelected(facilityOID: number): boolean {
    return this.workAssignmentAssignSelection.has(facilityOID);
  }

  toggleWorkAssignmentAssignSelection(facilityOID: number): void {
    if (this.workAssignmentAssignSelection.has(facilityOID)) {
      this.workAssignmentAssignSelection.delete(facilityOID);
    } else {
      this.workAssignmentAssignSelection.add(facilityOID);
    }
  }

  /** Hands the ticked facilities to the tab, which adds them with their defined rules. */
  confirmWorkAssignmentAssign(): void {
    if (this.workAssignmentDetails?.isReadOnly || !this.workAssignmentAssignSelection.size) {
      return;
    }
    this.sidebarCommentStatus.requestWorkAssignmentFacilityChange({
      action: 'assign',
      facilityOIDs: [...this.workAssignmentAssignSelection],
    });
    this.closeWorkAssignmentAssignCallout();
  }

  toggleWorkAssignmentUnassignMode(): void {
    this.closeWorkAssignmentAssignCallout();
    this.workAssignmentUnassignMode = !this.workAssignmentUnassignMode;
  }

  unassignWorkAssignmentFacility(facilityOID: number): void {
    if (this.workAssignmentDetails?.isReadOnly) return;
    this.sidebarCommentStatus.requestWorkAssignmentFacilityChange({
      action: 'unassign',
      facilityOIDs: [facilityOID],
    });
  }

  /** Inactive rules cannot be assigned work, so their cards are not clickable. */
  openWorkAssignmentRule(rule: WorkAssignmentRuleRow): void {
    if (!rule?.active) {
      return;
    }
    this.sidebarCommentStatus.requestWorkAssignmentNavigate({
      view: 'rule',
      facilityOID: this.workAssignmentDetails?.facilityOID,
      ruleIndex: rule.index,
    });
  }

  backToWorkAssignmentFacilities(): void {
    this.sidebarCommentStatus.requestWorkAssignmentNavigate({ view: 'facilities' });
  }

  backToWorkAssignmentRules(): void {
    this.sidebarCommentStatus.requestWorkAssignmentNavigate({
      view: 'rules',
      facilityOID: this.workAssignmentDetails?.facilityOID,
    });
  }

  /**
   * Opens the cascading picker for one assignment level and grafts the chain it returns onto the tree.
   * `parentPath` is null when adding at level 1, otherwise it is the row the values nest under. Every
   * level below the one being added is offered as a further step, so one pass can fill the whole chain.
   */
  addWorkAssignmentValues(parentPath: string | null): void {
    if (this.workAssignmentDetails?.isReadOnly) return;
    const startLevel = parentPath === null ? 1 : parentPath.split('.').length + 1;
    const fields = this.workAssignmentDetails?.fields ?? [];
    const field = fields[startLevel - 1];
    if (!field) {
      return;
    }

    if (!this.resolveFieldDictionary(field)) {
      this.toastService.error(
        field.isDict
          ? `The dictionary behind ${field.prompt} could not be identified, so its values cannot be listed.`
          : `${field.prompt} is not picked from a dictionary, so its values cannot be looked up.`,
        'Unable to add values'
      );
      return;
    }

    // Edit a copy: the pushed details belong to the tab, and it decides whether to accept the change.
    const nodes = this.cloneWorkAssignmentNodes(this.workAssignmentDetails?.nodes ?? []);
    let branch: WorkAssignmentNode[];
    if (parentPath === null) {
      branch = nodes;
    } else {
      const target = this.findWorkAssignmentNode(nodes, parentPath);
      if (!target) {
        return;
      }
      branch = target.siblings[target.index].children;
    }

    const levels: WorkAssignmentAddLevel[] = fields.slice(startLevel - 1).map((entry) => ({
      level: entry.level,
      prompt: entry.prompt,
      dictionary: this.resolveFieldDictionary(entry),
    }));

    const modalOptions = Utilities.getModalOptions<WorkAssignmentAddValuesComponent>(
      {
        levels,
        // What the parent already holds is left out of the first step, since each of those rows carries
        // its own Add button for going deeper.
        excludeOIDs: branch.map((child) => child.term?.OID).filter((oid): oid is number => oid != null),
      },
      'work-assignment-add-modal modal-dialog-centered',
      false
    );
    this.bsModalRef = this.modalService.show(WorkAssignmentAddValuesComponent, modalOptions);

    const sub = this.modalService.onHide.subscribe(() => {
      sub.unsubscribe();
      const chain: DictTerm[] =
        (this.bsModalRef as BsModalRef<WorkAssignmentAddValuesComponent>).content?.selectedChain ?? [];
      if (!chain.length) {
        return;
      }
      const commit = (): void => {
        this.graftWorkAssignmentChain(branch, chain);
        this.sidebarCommentStatus.requestWorkAssignmentNodesChange(nodes);
      };
      // Only the top-level value is exclusive across employees — HCMStaffAssignValid's Primary/Secondary
      // pair has no notion of a path deeper than that, and the reported duplicate (the same Location on
      // two employees) only ever happens at level 1.
      if (parentPath === null) {
        this.validateWorkAssignmentPrimaryValue(chain, commit);
        return;
      }
      commit();
    });
  }

  /**
   * Site parameter `staff-work-assignment-definition.component.ts`'s `resolveAssignmentMode` also reads,
   * to choose between the per-facility rules grid (Y) and the encounter-field assignment screens (N).
   * The two duplicate-value checks below follow the same split: Y validates against the rule tree
   * (HCMAssignWorkByRulesValidate, keyed by AssignOID), N or empty validates against the encounter-field
   * assignment (HCMStaffAssignValid, keyed by Primary/Secondary) instead.
   */
  private static readonly PRIORITY_RULE_ASSIGNMENT_PARAMETER = 'HCM - PRIORITY RULE ASSIGNMENT';

  /**
   * Checks the value about to be added at level 1 against every other employee holding the same
   * facility — the same Location (or whatever the rule's first field is) should not end up assigned to
   * two employees at once. Which endpoint answers that depends on the site's assignment mode. A
   * non-empty response names who already has it (e.g. "3100 East already assigned to Sahithi,Paladi"),
   * ready to show as-is; empty means the value is free and `onValid` grafts it in.
   */
  private validateWorkAssignmentPrimaryValue(chain: DictTerm[], onValid: () => void): void {
    const employeeOID = this.workAssignmentDetails?.employeeOID ?? 0;
    const facilityOID = this.workAssignmentDetails?.facilityOID ?? 0;
    const primary = chain[0];
    if (!employeeOID || !facilityOID || !primary) {
      onValid();
      return;
    }
    const secondary = chain[1];
    const assignOID = this.workAssignmentRule?.assignOID ?? 0;

    this.subSink.sink = this.coreService
      .getSiteParameter(SidebarComponent.PRIORITY_RULE_ASSIGNMENT_PARAMETER)
      .pipe(
        switchMap((parameter) => {
          const useRuleValidate = String(parameter ?? '').trim().toUpperCase() === 'Y' && !!assignOID;
          return useRuleValidate
            ? this.hcmService.hCMAssignWorkByRulesValidate({
                FacilityOID: facilityOID,
                EmployeeOID: employeeOID,
                AssignOID: assignOID,
                // AssignVar1..4 are typed String server-side, so the OID travels as its string form.
                AssignVar1: String(primary.OID),
                AssignVar2: '',
                AssignVar3: '',
                AssignVar4: '',
              })
            : this.hcmService.hCMStaffAssignValid({
                EmployeeOID: employeeOID,
                FacilityOID: facilityOID,
                PrimaryOID: primary.OID,
                PrimaryName: primary.Name,
                SecondaryOID: secondary?.OID ?? 0,
                SecondaryName: secondary?.Name ?? '',
                TagFlag: 0,
              });
        }),
        map((result) => ({ ok: true as const, result })),
        // A failed check is not the same as a clear one — with no answer either way, the value is kept
        // out rather than let through, or a check that could not run would look the same as one that
        // ran and found nothing.
        catchError(() => of({ ok: false as const, result: null as string | null }))
      )
      .subscribe(({ ok, result }) => {
        if (!ok) {
          this.toastNotificationService.ErrorToast(
            'Unable to add value',
            'Could not verify whether this value is already assigned to another employee. Please try again.'
          );
          return;
        }
        // The endpoint answers with a bare string: empty/blank means the value is free, otherwise it
        // is a ready-to-show message naming who already has it.
        const conflict = result?.trim();
        if (conflict) {
          this.toastNotificationService.ErrorToast('Unable to add value', conflict);
          return;
        }
        onValid();
      });
  }

  /**
   * Writes a picked chain into the tree one level at a time, reusing a value that is already there so a
   * second pass through the picker deepens that branch instead of repeating it.
   */
  private graftWorkAssignmentChain(branch: WorkAssignmentNode[], chain: DictTerm[]): void {
    let siblings = branch;
    chain.forEach((term) => {
      let node = siblings.find((child) => child.term?.OID === term.OID);
      if (!node) {
        node = { term: { OID: term.OID, Name: term.Name, Code: term.Code }, children: [] };
        siblings.push(node);
      }
      siblings = node.children;
    });
  }

  /** Removes a value and everything chosen beneath it. */
  removeWorkAssignmentNode(path: string): void {
    if (this.workAssignmentDetails?.isReadOnly) return;
    const nodes = this.cloneWorkAssignmentNodes(this.workAssignmentDetails?.nodes ?? []);
    const target = this.findWorkAssignmentNode(nodes, path);
    if (!target) {
      return;
    }
    target.siblings.splice(target.index, 1);
    this.sidebarCommentStatus.requestWorkAssignmentNodesChange(nodes);
  }

  closeWorkAssignment(): void {
    // When popped out, closing should collapse the popout and retain the docked sidebar.
    const popOutElem = this.document.body?.querySelector('.side-bar-popout');
    if (popOutElem) {
      this.renderer?.removeClass(popOutElem, 'side-bar-popout');
      this.sidebarState = false;
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
        this.adjustCommentHeight();
      }, 100);
      return;
    }
    this.sidebarCommentStatus.setWorkAssignmentSidebarStatus(false);
  }

  /** Deep copy, so an abandoned edit never mutates the tree the tab pushed in. */
  private cloneWorkAssignmentNodes(nodes: WorkAssignmentNode[]): WorkAssignmentNode[] {
    return nodes.map((node) => ({
      term: { ...node.term },
      children: this.cloneWorkAssignmentNodes(node.children ?? []),
    }));
  }

  /** Resolves a dot-separated row path to the list holding the node and its position in it. */
  private findWorkAssignmentNode(
    nodes: WorkAssignmentNode[],
    path: string
  ): { siblings: WorkAssignmentNode[]; index: number } | null {
    const parts = path.split('.').map(Number);
    let siblings = nodes;
    for (let i = 0; i < parts.length - 1; i++) {
      const next = siblings[parts[i]];
      if (!next) {
        return null;
      }
      siblings = next.children;
    }
    const index = parts[parts.length - 1];
    return siblings[index] ? { siblings, index } : null;
  }

  /**
   * The rule properties endpoint reports every assignment level as a raw MIDAS fileman number, while
   * the lookup modal takes a `Dictionary` value. Only the server can turn one into the other, so the
   * tab's translation is what this resolves on.
   */
  private resolveFieldDictionary(field: WorkAssignmentField): Dictionary | null {
    // The tab has the server name each level's number, and that answer wins: 131 is Payer_31 and 605
    // is EncounterType_505, so the name a number carries does not follow from the number.
    if (field?.dictionary) {
      return field.dictionary;
    }

    // Nothing came back for the number, so the level's own prompt is all that is left. Comparing on
    // letters and digits only lets 'Encounter Type' reach 'EncounterType_505', and the trailing-s check
    // covers dictionaries the API names in the plural ('Location' vs 'Locations_5'). The number itself
    // is never guessed at: a near miss would quietly list another dictionary's values as this level's.
    return this.dictionaryByPrompt(Object.values(Dictionary) as string[], field?.prompt);
  }

  /** Picks the value out of `values` whose name is the prompt, ignoring case, spacing and plurals. */
  private dictionaryByPrompt(values: string[], prompt: string): Dictionary | null {
    const wanted = this.dictionaryNameKey(prompt);
    if (!wanted) {
      return null;
    }
    const match = values.find((value) => {
      const name = this.dictionaryNameKey(value.replace(/_\d+$/, ''));
      return name === wanted || name === `${wanted}s`;
    });
    return (match as Dictionary) ?? null;
  }

  /** Letters and digits only, lower-cased, so 'Admitting Physician' can meet 'AdmittingPhysician_101'. */
  private dictionaryNameKey(value: string): string {
    return value?.replace(/[^a-z0-9]/gi, '').toLowerCase() ?? '';
  }

  // ── Comments Template Definition drawer ─────────────────────────────────────

  /**
   * The drawer itself is CommentTemplateDefnComponent; only its visibility is the sidebar's to track.
   */
  public registerSidebarCommentTemplate(): void {
    this.subSink.sink = this.sidebarCommentStatus.getCommentTemplateSidebarStatus().subscribe((status: boolean) => {
      // The drawer force-opens the sidebar container, so collapse it again on every close path —
      // otherwise the Favorites section shows through underneath. Guarded on the drawer having
      // been open, so the initial `false` does not close a sidebar the user opened themselves.
      if (!status && this.showCommentTemplate) {
        this.authenticationService?.setSideBarState(false, false);
      }
      this.showCommentTemplate = status;
      this.toggleSidebarVisibility(status);
    });
  }

  closeCommentTemplate(): void {
    // When popped out, closing should collapse the popout and retain the docked sidebar.
    const popOutElem = this.document.body?.querySelector('.side-bar-popout');
    if (popOutElem) {
      this.renderer?.removeClass(popOutElem, 'side-bar-popout');
      this.sidebarState = false;
      setTimeout(() => {
        this.elemDetails = this.sidebarCommentStatus.adjustCommentSectionHeight(this.elementRef?.nativeElement);
        this.adjustCommentHeight();
      }, 100);
      return;
    }
    this.sidebarCommentStatus.setCommentTemplateSidebarStatus(false);
  }

  public registerSidebarDashboards() {
    this.subSink.sink = this.dashboardService
      .getDashboardSidebarStatus()
      .pipe(
        switchMap((status: boolean) => {
          this.showDashboards = status;
          return EMPTY;
        })
      )
      .subscribe();
  }

  closeDashboards() {
    this.dashboardService?.setDashboardSidebarStatus(false);
  }

  changeDashboardSortBy(key: 'nameAZ' | 'nameZA' | 'oidAZ' | 'oidZA') {
    this.dashboardService?.updateDashboardList(
      key.includes('name') ? 'name' : 'oid',
      key.includes('AZ') ? 'asc' : 'desc'
    );
  }

  setHomePageUpdate(homePage: HomePageUpdate) {
    this.homePageUpdate = homePage;
  }

  /** Determine whether the Notifications section in the side panel should be shown or not */
  checkNotificationsEnabled() {
    return this.homeService.activeIcon === 'Notifications';
  }

  /** Determine whether the RSS section in the side panel should be shown or not */
  checkRSSFeedEnabled() {
    return this.homeService.sidebarRSSFeedOn;
  }

  addSysRuleFunctionRow(): void {
    this.sysRuleFunctionsDetails ??= {
      title: 'Rule Functions',
      functions: [],
    };

    this.sysRuleFunctionsDetails.functions.push({
      Function: '',
      FunctionDictTerm: {} as DictTerm,
      FocusOrReportName: '',
      showReportLookup: false,
    });

    this.sysRuleCdRef.detectChanges();
  }

  private syncSysRuleFunctionLookupState(rows: SysRuleFunctionRow[] | null | undefined): void {
    rows?.forEach((row) => {
      const termFromDict = row.FunctionDictTerm;
      const termFromName = { Code: row.Function, Name: row.Function } as DictTerm;
      row.showReportLookup =
        this.requiresReportLookup(termFromDict) || this.requiresReportLookup(termFromName);
    });
  }

  private isStandardReportFunction(term: DictTerm | null | undefined): boolean {
    const code = term?.Code?.toUpperCase();
    const name = term?.Name?.trim().toLowerCase();
    return code === 'SR' || code === 'STANDARDREPORTS' || name === 'standard reports';
  }

  private isUserReportProcessingFunction(term: DictTerm | null | undefined): boolean {
    const code = term?.Code?.toUpperCase();
    const name = term?.Name?.trim().toLowerCase();
    return code === 'URP' || name === 'user report processing';
  }

  private requiresReportLookup(term: DictTerm | null | undefined): boolean {
    return this.isStandardReportFunction(term) || this.isUserReportProcessingFunction(term);
  }

  isStandardReport(row: SysRuleFunctionRow): boolean {
    return this.isStandardReportFunction(row?.FunctionDictTerm);
  }

  onFunctionChanged(term: DictTerm, row): void {
    row.FunctionDictTerm = term;
    row.showReportLookup = this.requiresReportLookup(term);
    if (!row.showReportLookup) {
      row.ReportDictTerm = null;
    }
    this.sysRuleCdRef.detectChanges();
  }

  clearReportSelection(pagedIndex: number): void {
    const absoluteIndex = this.toSysRuleFunctionAbsoluteIndex(pagedIndex);
    const row = this.sysRuleFunctionsDetails?.functions?.[absoluteIndex];
    if (!row) return;
    row.ReportDictTerm = null;
    this.sysRuleCdRef.detectChanges();
  }

  openReportLookup(pagedIndex: number): void {
    const absoluteIndex = this.toSysRuleFunctionAbsoluteIndex(pagedIndex);
    const row = this.sysRuleFunctionsDetails?.functions?.[absoluteIndex];
    if (!row) return;

    const isURP = this.isUserReportProcessingFunction(row.FunctionDictTerm) ||
                  this.isUserReportProcessingFunction({ Code: row.Function, Name: row.Function } as DictTerm);

    const apiCall$ = isURP
      ? this.reporTrackService.getUserProccessingReports().pipe(
          map((res) => ({
            title: 'User Report Processing',
            items: (res?.Reports ?? []).map((r) => ({
              OID: String(r.Report?.OID ?? 0),
              Description: r.Report?.Name ?? '',
            })),
          }))
        )
      : this.hcmService.reportListGet('SRF').pipe(
          map((res) => ({
            title: 'Standard Reports',
            items: (res?.Reports ?? []).map((r) => ({
              OID: String(r.OID ?? 0),
              Description: r.Name ?? '',
            })),
          }))
        );

    apiCall$.subscribe({
      next: ({ title, items }) => {
        const localData: DictLookupResults = {
          Title: title,
          ColumnHeaders: ['Description'],
          ColumnWidths: [9999],
          NumResults: items.length,
          Results: { Dict: items },
        };

        const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
          {
            title,
            fieldLabelText: 'Report Name',
            selectionMode: 'multiple',
            localDataSearch: true,
            data: localData,
            seedValue: row.ReportDictTerm?.Name ?? '',
          },
          'dictionary-lookup-modal',
          false
        );

        const ref = this.modalService.show(DictLookupComponent, modalOptions);
        const sub = this.modalService.onHide.subscribe(() => {
          sub.unsubscribe();
          const selected = ref.content?.selectedData?.[0];
          if (selected) {
            row.ReportDictTerm = { OID: Number(selected.OID), Name: selected.Name, Code: selected.Code ?? '' };
            this.sysRuleCdRef.detectChanges();
          }
        });
      },
      error: () => {
        this.toastService.error('Failed to load report list. Please try again.');
      },
    });
  }

  // ----- Sys Rule Functions row actions -----

  activeSysRuleMenuIndex: number = -1;
  sysRuleMenuPosition: { top: number; left: number } | null = null;
  private sysRuleFunctionsClipboard: SysRuleFunctionRow | null = null;

  private toSysRuleFunctionAbsoluteIndex(pagedIndex: number): number {
    return pagedIndex;
  }

  toggleSysRuleMenu(pagedIndex: number, event: MouseEvent): void {
    if (this.activeSysRuleMenuIndex === pagedIndex) {
      this.activeSysRuleMenuIndex = -1;
      this.sysRuleMenuPosition = null;
    } else {
      this.activeSysRuleMenuIndex = pagedIndex;
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      this.sysRuleMenuPosition = { top: rect.bottom, left: rect.right - 120 };
    }
    this.sysRuleCdRef.detectChanges();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClickForSysRuleMenu(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    // Close sys rule menu if clicked outside
    if (this.activeSysRuleMenuIndex !== -1) {
      if (!target.closest('.srf-actions-col')) {
        this.activeSysRuleMenuIndex = -1;
        this.sysRuleCdRef.detectChanges();
      }
    }

    // Close rule info tooltip if clicked outside
    if (this.activeRuleInfoIndex !== null) {
      if (!target.closest('.rule-card__remove') && !target.closest('sympl-tooltip')) {
        this.activeRuleInfoIndex = null;
        this.sysRuleCdRef.detectChanges();
      }
    }
  }

  hasSysRuleFunctionValue(row: SysRuleFunctionRow): boolean {
    return !!row?.FunctionDictTerm?.OID;
  }

  isSysRuleFunctionClipboardEmpty(): boolean {
    return !this.sysRuleFunctionsClipboard;
  }

  canDeleteSysRuleFunction(): boolean {
    return (this.sysRuleFunctionsDetails?.functions?.length ?? 0) > 1;
  }

  insertSysRuleFunction(pagedIndex: number): void {
    const absoluteIndex = this.toSysRuleFunctionAbsoluteIndex(pagedIndex);
    const newRow: SysRuleFunctionRow = {
      Function: '',
      FunctionDictTerm: {} as DictTerm,
      FocusOrReportName: '',
      showReportLookup: false,
    };
    this.sysRuleFunctionsDetails.functions.splice(absoluteIndex + 1, 0, newRow);
    this.activeSysRuleMenuIndex = -1;
    this.sysRuleCdRef.detectChanges();
  }

  cutSysRuleFunction(pagedIndex: number): void {
    const absoluteIndex = this.toSysRuleFunctionAbsoluteIndex(pagedIndex);
    const row = this.sysRuleFunctionsDetails.functions[absoluteIndex];
    if (this.hasSysRuleFunctionValue(row)) {
      this.sysRuleFunctionsClipboard = JSON.parse(JSON.stringify(row));
      this.deleteSysRuleFunction(pagedIndex);
    }
  }

  copySysRuleFunction(pagedIndex: number): void {
    const absoluteIndex = this.toSysRuleFunctionAbsoluteIndex(pagedIndex);
    const row = this.sysRuleFunctionsDetails.functions[absoluteIndex];
    if (this.hasSysRuleFunctionValue(row)) {
      this.sysRuleFunctionsClipboard = JSON.parse(JSON.stringify(row));
      this.activeSysRuleMenuIndex = -1;
      this.sysRuleCdRef.detectChanges();
    }
  }

  pasteSysRuleFunction(): void {
    if (this.sysRuleFunctionsClipboard) {
      this.sysRuleFunctionsDetails.functions.push(JSON.parse(JSON.stringify(this.sysRuleFunctionsClipboard)));
      this.activeSysRuleMenuIndex = -1;
      this.sysRuleCdRef.detectChanges();
    }
  }

  deleteSysRuleFunction(pagedIndex: number): void {
    const absoluteIndex = this.toSysRuleFunctionAbsoluteIndex(pagedIndex);
    this.sysRuleFunctionsDetails.functions.splice(absoluteIndex, 1);
    this.activeSysRuleMenuIndex = -1;
    this.sysRuleCdRef.detectChanges();
  }
}
