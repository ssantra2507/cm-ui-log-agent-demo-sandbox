/* eslint-disable no-debugger */
import {
  AfterContentInit,
  Component,
  ComponentRef,
  ElementRef,
  EventEmitter,
  Inject,
  OnDestroy,
  OnInit,
  Output,
  Renderer2,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictTerm, FunctionListItem, HomePageUpdate, ReminderNoteUserNotes } from 'projects/cm-midas-api';
import { BehaviorSubject, EMPTY, Subscription, distinctUntilChanged, filter, switchMap, tap } from 'rxjs';
import { MAX_WINDOW_WIDTH_IPAD, Utilities } from 'src/cm-core/classes/utilities';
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
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { FormControl } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SubSink } from 'subsink';
import { CommentsObj, DocumentObj, InterQualObj } from 'src/cm-model/sidebarComments';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DOCUMENT } from '@angular/common';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { FavoritelookupComponent } from './favoritelookup/favoritelookup.component';

type UICMFunction = FunctionListItem & CMFunction;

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
    protected toastService: ToastNotificationService,
    @Inject(DOCUMENT) private document: Document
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
    this.registerSidebarComments();
    this.registerSidebarDocument();
    this.registerSidebarInterQual();
    this.registerSidebarDashboards();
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
            this.toastService.genericToast(`${method} is not a valid function.`, '', 'warning');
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
}
