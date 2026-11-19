import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DoCheck,
  EventEmitter,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  Optional,
  ViewChild,
  ViewChildren,
  ChangeDetectionStrategy,
} from '@angular/core';
import { AbstractControl, FormArray, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Event, NavigationStart, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLog,
  AccessLogAction,
  AccessLogApplication,
  ExtendedScreenAppVar,
  FunctionDefn,
  MidasFunctions,
  ReporTrackDocumentListItem,
  UserFormForm,
} from 'projects/cm-midas-api';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { CareManagementFunctions, CMModuleFunction } from 'src/cm-model/classes/care-management-functions';
import { GetDefaultAccessLog, IDEntity, MidasUser, Patient, PillEntity } from 'src/cm-model/public-api';
import { AccessLogRowsService, accessLogPillScope } from 'src/cm-services/core/accesslog-rows.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { interQualDataType, RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { SubSink } from 'subsink';
import _cloneDeep from 'lodash/cloneDeep';
import _isEqual from 'lodash/isEqual';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { forkJoin, iif, Observable, of } from 'rxjs';
import { delay, distinctUntilChanged, filter, map, mergeMap, take, tap } from 'rxjs/operators';
import { FormDefinitionCodes } from 'src/cm-model/form-definition';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../modal/message/message.component';
import { UserFieldsComponent } from '../tabcomponents/user-fields/user-fields.component';
import { OpenComponent } from './opencomponent';
import { hasValue, isEmpty, updateFormValidity } from './utilities';
import { CMValidators } from './validators';
import { getTabHeading } from './tab-heading';

/**
 * `shouldReuseRoute` for forms that need a fresh component per navigation. Assign this rather than an inline
 * `() => false`: the root Router keeps whatever function was assigned last, and an arrow created inside a
 * method shares that method's closure scope — which holds `this` whenever any other callback there uses it —
 * so the Router kept the closed form (and its whole view) alive until the next form replaced it (AB#1804700).
 */
// Module-level arrow: it closes over module scope only, never a component instance.
export const neverReuseRoute = (): boolean => false;

/** A abstract class for ModuleComponents. Must be a superclass for all pages. */
@Component({
  standalone: false,
  selector: 'module-component',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
export abstract class ModuleComponent<T extends IDEntity, S extends PillEntity>
  extends OpenComponent<S>
  implements OnDestroy, AfterViewInit, OnInit, DoCheck, AfterViewChecked
{
  /** Current Patient ID */
  public patientOID: number;
  public resetSubSink = new SubSink();
  /** Encounter OID */
  public encounterOID = null as number; //not always in use
  /** Episode OID */
  public episodeOID = null as number; //not always in use
  protected documentService = inject(DocumentService);
  protected sidebarCommentService = inject(SidebarCommentsService);
  /** AB#1778958: the rows this page has written, kept open until the page closes */
  protected accessLogRows = inject(AccessLogRowsService);

  protected tabHeader;
  /** Current Patient */
  public patient: Patient;
  public formState;
  /** isInquiryMode is a boolean to determine if we're in inquiry mode or not */
  isInquiryMode = false;

  /** MainFormHeight for form */
  mainFormHeight: number;

  /** isLoading */
  isLoading: boolean;

  /** Boolean to tell system save is in process */
  public saveClicked = false;

  /** page cleanup flag */
  pageCleanup = false;

  /** Empty Dictionary Entry */
  emptyDictEntry = { OID: 0, Code: '', Name: '' };
  emptyDictEntryAlt = { OID: '', Code: '', Name: '' };

  /** symplr Tools Menu array */
  protected symplMenuItems: ISymplMenuItem[] = [
    {
      key: 'help',
      text: 'Help',
      icon: 'si-help-circle',
    },
  ];

  /** allowing function access from template */
  hasValue = hasValue;

  /** allowing function access from template */
  isEmpty = isEmpty;

  /** allowing function access from template */
  updateFormValidity = updateFormValidity;

  /** Submitted Invalid flag */
  submittedInvalid = false;

  private thresholdValue: number = 5;
  /** Function Code determines what function is being performed */
  public functionCode: MidasFunctions;

  /** Contains all functions avaiable. Used to lookup metainformation by current module function code */
  protected careManagementFunctions = new CareManagementFunctions();

  /** CloseEvent string is used to determine if guard should trigger Unsaved alert */
  closeEvent: string;

  /** saveWarningRef is the BSModalRef for the popups related to closing the form without saving changes or losing data on save */
  saveWarningRef: BsModalRef;

  /** isDirty is a boolean value representing whether or not to programmatically mark the form as pristine after loading */
  isDirty = false;
  /* Component Level Variables for managing subscription calls */
  /** Nav Subscription */
  navSubscription;

  /** Cancel Modal Subscription */
  cancelSubscription;

  /** activeTabHeading is the heading value of the active tab in the RiskEvent tabset */
  activeTabHeading: string;

  /** invalidTabFields is an array containing the list of tab fields (using tab enum) that are currently invalid. Updated on validation checks */
  public invalidTabAndFields = new Map<string, Set<string>>();

  /** theForm is the reactive form for this page.  This will be a standard in module forms so that we can refer to this dataset in the same way. */
  public theForm: UntypedFormGroup;

  /** View child to bring user fields back to this form on save  */
  @ViewChild(UserFieldsComponent) child: UserFieldsComponent;
  @ViewChildren(UserFieldsComponent) multipleUserfields;
  /** ViewChild Handler to allow system to programmatically select tabs */
  @ViewChild('formTabs') formTabs: TabsetComponent;
  @ViewChild('cmAlloyTabs') cmAlloyTabs;
  @ViewChildren('accordionOrSubTab') accordionOrSubTab;
  issubtabUserFieldTabInvalid: boolean = false;
  subtabInvalidTabID: number | number[] = null;
  InvalidFormControlName;
  /** theData is the JSON data object for this form.  This will be a standard in module forms so that we can refer to this dataset in the same way. */
  theData: T;

  /** object containing message panel */
  messageRef: BsModalRef;

  /** attachModalRef is the BSModalRef for the Attachments dialog */
  attachModalRef: BsModalRef;

  /** Ext screen data of module component */
  public extScreenData: UserFormForm = {};

  /** accessLog used for audit logs */
  accessLog: AccessLog = GetDefaultAccessLog();

  /** AccessLogID returned by auditlog */
  AccessLogID: number;

  /** AccessLogSaved indicates if accesslogs were already created so that destroy event does not call them again or if a route initiated the close event */
  AccessLogSaved = false;

  /** AB#1778958: the page has closed its access-log rows (closeAccessRows), so it writes no more open rows - a row
   * logged after that (a Save & Close that cleans up before logging) is closed as it is written. */
  protected accessLogEntryClosed = false;

  /** AB#1778958: scope key of a page with no footer pill (see accessLogScope) */
  private accessLogPageScopeKey: string;

  /** AB#1778958: AccessLogID is the page's open row written through the ledger (closed with the page's rows), not a
   * row the page posted itself (which still needs its own Access exit on close). */
  private accessLogIdInLedger = false;

  /** App var linking data of module component */
  appVarLinkingData = {};

  /** Form value change subscription of module component */
  formValueChangeSubscription = [];

  /** Tracks which (control + appVar) pairs already have valueChanges wired up,
   *  so reactivating a tab (which re-runs assignFields/setupAppVarsWithPromise)
   *  doesn't stack duplicate subscribers on the same form controls.
   *  Each duplicate would re-run the rules engine and freeze the main thread
   *  while a dictionary modal's API response sits pending. */
  private subscribedAppVars = new WeakMap<AbstractControl, Set<string>>();

  /** Came From Worklist is set in ngOnInit if this item came from the worklist. */
  cameFromWorklist: boolean;

  /** Flag that indicates whether Comments are secure */
  public secureComments = false;
  /** Flag that indicates if we can override the Secure Comments */
  public secureOverride = false;

  /** function definition from Cache */
  protected functionDefinition: FunctionDefn;

  /** Form name for help documentation. In legacy, its literally VB.NET form name */
  protected formName: string;

  /** Allows form to replace variables to watch of existing static fields */
  protected replaceAppVarKeys = {};

  /** Flag to monitor and trigger userfields without reloading the module */
  public retriggerUF = false;

  /** Storage to keep state of view more / less button clicked for grids */
  public moreOrLessButtonStateFlags = new Map<string, boolean>();
  timeProcess: Date;
  timeTab: Date;
  storageKey: string;
  finalCleanUpForDocList: boolean = false;
  public documentLength: number;
  public sidebarEnabled: boolean = false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  valueData: any;
  forDocUtilityDiscard: boolean = false;
  forDiscard: boolean = false;
  extID: string;

  /** resetFormArrays is used to reset the FormArrays for a form when a user arrives on the page. This is important when the page is navigated to from itself. */
  protected resetFormArrays(): void {}

  /** onAssignedField called after form data was loaded from storage or from web api*/
  protected onAssignedField(fromStorage?: boolean): void {
    this.theForm.patchValue(this.theData);

    this.setInquiryMode(this.theData, this.moduleFunction?.IDView, this.moduleFunction?.IDEdit, this.theForm);

    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
      this.theForm.markAsUntouched();
      this.theForm.markAsPristine();
    }
  }

  /** afterUserFieldsLoaded - perform the action after userfield is loaded*/
  protected afterUserFieldsLoaded?(fromStorage?: boolean): void;

  /** Array to store additional extended screen IDs.
   * Useful in case of static rules in multiple userfields.
   */
  userFieldExtraKeys = [];

  /** ngOnInit function required.  */
  abstract ngOnInit(): void;

  /** saveForm function required. */
  public abstract saveForm(): void;
  /**This method is used to delete index DB reference */
  public deleteDataFromStorage() {}

  /**This method is used to update existing index DB reference with new Data */
  public updateIndexDBData() {}

  /** cleanUpForm function required. */
  protected abstract cleanUpForm(): void;

  protected loadLocalDictionaries() {}

  /** tabReference is the JSON object containing validation fields for tabs */
  protected tabReference: { ByField; ByTab? };

  /** Method to return tab reference object with tabs/fields for validation.
   * Only fields that are need validation needs to be included
   * Return null if processInvaliSave method will be not used */
  protected abstract getTabReferences(): { ByField; ByTab? };

  public subSink = new SubSink();
  /**cpt copyright message for module */
  public cptCopyright$ = this.commonPropertiesService?.getModuleCPTCopyrightNotice();
  public selectedTab: string;

  /** Constructor for current instance.
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the toaster service for popup messages
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the service that provides access to database locks
   * @param cd is the reference to change detection used to detect changes
   * @param coreService is the core service that provides access to core functionality and central calculations
   * @param accesslogService is the access log service used to track user access in the application
   * @param FieldRulesService is the instance of FieldRulesService
   * @param loaderService is the instance of the Loader Service to track whether or not something is loading.
   * @param rulesService is the instance of the Rules Service to manage user field rules.
   * @param commonPropertiesService is the instance of common properties service class which store cpt msg, this is an optional parameter
   * @param uiControlComponentService is the instance of uiControlComponentService which is used to emit changeevent for custom control
   */
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected fieldRulesService: FieldRulesService = null,
    protected loaderService: LoaderService,
    protected rulesService: RulesService = null,
    protected spinner: NgxSpinnerService = null,
    protected moduleFunction: CMModuleFunction = null,
    protected helpService: HelpService = null,
    protected toastService: ToastNotificationService,
    @Optional() protected commonPropertiesService?: CommonPropertiesService,
    @Optional() protected uiControlComponentService?: UIControlComponentService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
    this.tabReference = this.getTabReferences();
    this.theForm = this.getReactiveForm();
    this.navStartEventSubscribe();
    if (this.loaderService) {
      // Held in subSink: isLoading emits 2-3 times per HTTP request app-wide, and every module form
      // opened in the session used to keep this handler alive after it was destroyed.
      this.subSink.sink = this.loaderService.isLoading.subscribe((v) => {
        this.isLoading = v;
      });
    }
    this.subSink.sink = this.rulesService
      ?.getInterQualValue()
      ?.subscribe((data: interQualDataType) =>
        this.appVarOnChange(data?.data?.INTERQUALCRITERIACriteriaStatus, 'InterqualCriteriaStatus')
      );
    // Keep the exact function registered here: subclasses that redeclare `storageListener` as their own arrow
    // field replace `this.storageListener` after this constructor runs, so ngOnDestroy's
    // removeEventListener(this.storageListener) would otherwise never remove this one, and window would
    // retain the destroyed form (AB#1804621).
    this.registeredBaseStorageListener = this.storageListener;
    window.addEventListener('storage', this.registeredBaseStorageListener);
  }

  /** The base `storage` listener registered in the constructor (see AB#1804621). Removed in ngOnDestroy. */
  private registeredBaseStorageListener: (event: StorageEvent) => void;

  /** Poll started in ngAfterViewInit until the User Fields child exists; cleared in ngOnDestroy so a form
   * destroyed before the child renders is not kept alive by the timer forever (AB#1804700). */
  private userFieldsChildInterval: ReturnType<typeof setInterval> = null;

  /** Set in ngOnDestroy. Async init (beforeOnInit, async ngOnInit overrides) checks it after each await so
   * a form closed mid-load doesn't subscribe to root services after teardown (AB#1804700). */
  protected isDestroyed = false;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setValueData(data: any) {
    this.valueData = data;
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.theForm?.dirty) {
      // ngDoCheck runs on every change-detection pass, and setItemIsDirty re-serialises every open
      // pill into sessionStorage, so only write when the flag actually flips (same guard as below).
      if (this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') !== true) {
        this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
      }
      this.isFormDirty();
    }
    if (this.multipleUserfields?.length) {
      for (let field of this.multipleUserfields) {
        let childctrlDirty = false;
        const keyList = Object.keys(field?.theForm?.controls);
        for (let key of keyList) {
          const childControl = field?.theForm?.controls[key];
          if (childControl?.dirty) {
            childctrlDirty = true;
            break;
          }
        }
        if (
          (childctrlDirty || field.theForm.dirty) &&
          !field.isLoading &&
          !(this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean)
        ) {
          this.openItemsService.setItemIsDirty(this.footerItemIndex, true);
        }
      }
    }
  }
  /** set form as pristine after save
     triggering the ngdocheck after save, and making property isdirty false->true
    */
  isFormDirty() {
    //method overridden in support service savemethod
  }

  /** Clean Up Page */
  cleanupPage(lockOID?) {
    // Remove lock
    if (lockOID > 0) {
      this.lockingService.removeLock(lockOID);
    }

    // AB#1778958: the page is closing - every row it wrote (the Access row, each Save's Create / Modify) gets this
    // moment as its Date/Time Out.
    // A page that posted its own Access row (AccessLogID outside the ledger) gets that row's Access exit too.
    if (!this.pageCleanup) {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.theData);
    }

    // Set page cleanup boolean so CanDeactivate doesn't recreate session variables
    this.pageCleanup = true;

    // Close pill and remove pill tracking data from session
    this.purgeSelf();

    // Remove patient from patient service
    this.patientService?.clearPatient();
  }

  /** Handle Error
   * @param error - generic error object
   */
  public handleError(error, errorMessage?: string): void {
    if (error instanceof HttpErrorResponse) {
      console.error(`Midas API Exception : ${error.message}`);
    }

    console.error(error);

    if (!errorMessage) {
      errorMessage = error.message ?? 'Unknown Error';
    }
    this.toastService.genericToast(errorMessage, '', 'error');
  }

  countOfList() {
    this.subSink.sink = this.documentService?.documentCount(this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
    });
  }

  documentListToast() {
    if (this.documentLength === 0) {
      this.toastService.genericToast(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    } else {
      this.toggleDocumentSidebar();
    }
  }
  toggleDocumentSidebar() {
    this.subSink.sink = this.sidebarCommentService.getDocumentSidebarStatus().subscribe((state: boolean) => {
      if (state) {
        this.sidebarEnabled = state;
      }
    });
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.theForm?.get('documentList')?.valid) ||
      this.isInquiryMode
    ) {
      this.sidebarCommentService.setDocumentSidebarStatus(!this.sidebarEnabled);
    }
  }

  registerForSidebarDocument(value?) {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm?.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: value?.formOID,
              extID: value?.extID,
              discardCleanup: value?.discardCleanup,
              documentLength: this.documentLength,
              functionCode: this.functionCode,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sharedExtractFiles(files: any[]): any[] {
    return files
      .map((file) => {
        const fileOID = file?.File?.File?.OID || file?.File?.OID || file?.OID;
        if (fileOID > 0) {
          return {
            File: {
              Name: file?.File?.File?.Name || file?.File?.Name || file?.Name,
              OID: fileOID,
            },
          };
        }
        return null;
      })
      .filter(Boolean); // Removes null values
  }

  sharedProcessSessionStorageData() {
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        Object.entries(documentData)
          .filter(([docOID]) => docOID !== 'expandedDocumentOID')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .forEach(([docOID, data]: [string, any]) => {
            const currentFiles = data.Files && Array.isArray(data.Files) ? this.sharedExtractFiles(data.Files) : [];
            const item = {
              DocumentOID: docOID,
              Comment: data.DocumentComment ?? '',
              OID: docOID,
              Files: currentFiles,
            } as unknown as ReporTrackDocumentListItem;
            this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
          });
      }
    }
  }

  sharedDocumentListSave() {
    const documentListArray = this.theForm?.get('documentList') as UntypedFormArray;
    if (documentListArray?.length > 0) {
      const documentData: ReporTrackDocumentListItem[] = documentListArray.controls
        .map((control) => {
          const documentOID = Number(control.get('DocumentOID')?.value) || 0;
          const comment = control.get('DocumentComment')?.value?.trim() || null;
          const filesArray = control.get('Files') as UntypedFormArray;
          const currentFiles =
            filesArray?.controls.length > 0
              ? this.sharedExtractFiles(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
              : [];
          return {
            DocumentOID: documentOID,
            Comment: comment,
            OID: documentOID,
            Files: currentFiles,
          };
        })
        .filter((item, index) => {
          if (!item) return false;
          const control = documentListArray.at(index);
          const commentControl = control.get('DocumentComment');
          const fileControl = control.get('Files');
          return (commentControl?.dirty || fileControl?.touched) ?? false;
        });

      if (documentData.length > 0) {
        documentData.forEach((item) => {
          this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
        });
      }
    }
  }

  public removeWarning() {
    const errorTabsList = this.cmAlloyTabs?.nativeElement?.querySelectorAll('.midastab-invalid');
    errorTabsList?.forEach((list) => {
      list.classList?.remove(`midastab-invalid`);
    });
    this.accordionOrSubTab?._results.forEach((list, index) => {
      let errorList = list?.nativeElement?.querySelectorAll('.midastab-invalid');
      errorList[index]?.classList?.remove(`midastab-invalid`);
    });
  }
  /** handle critical error will attempt to unlock feature, then call superclass handle to navigate user to a critical error "happened" page.
   * @param errorType - string, denoting the type of error
   * @param err - any, the actual error
   */
  handleCriticalError(errorType: string, err) {
    this.checkToRemoveLock();
    this.patientService.clearPatient();
    this.patientService.clearNonPatient();
    super.handleCriticalError(errorType, err);
  }
  /** Get height of main form */
  getMainFormHeight() {
    try {
      let mainformheight = document.documentElement.clientHeight;
      mainformheight = this.patientService.expanded ? mainformheight - 265 : mainformheight - 215;
      return mainformheight;
    } catch (err) {
      console.log(err);
    }
  }

  /** Resize form */
  resizeForm() {
    // do nothing
  }

  /** Handler to store data on refresh */
  @HostListener('window:pagehide') pagehideHandler() {
    this.saveDataToSessionStorage();
    this.unsubscribeHandler(!this.AccessLogSaved);
  }

  /** checkToRemoveLock - tries to capture the lockID and removes the lock if successful */
  checkToRemoveLock() {
    if (!this.isInquiryMode && this.theData?.LockID) {
      this.lockingService.removeLock(this.theData.LockID);
    }
  }

  protected get dataLockId(): number {
    return this.theData?.LockID;
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  unsubscribeHandler(fromCloseEvent?: boolean) {
    if (this.navSubscription) {
      this.navSubscription.unsubscribe();
    }
    if (this.cancelSubscription) {
      this.cancelSubscription.unsubscribe();
    }
    if (this.formValueChangeSubscription?.length > 0) {
      this.formValueChangeSubscription.forEach((sub) => {
        if (sub) {
          sub.unsubscribe();
        }
      });
      this.formValueChangeSubscription = [];
    }
    this.subscribedAppVars = new WeakMap<AbstractControl, Set<string>>();

    this.closeAccessLog(fromCloseEvent);
  }

  /** setInquiryMode - Used to enable the read only inquiry mode */
  protected setInquiryMode(
    formdata: T,
    inquirycode: MidasFunctions,
    entrycode: MidasFunctions,
    theForm: UntypedFormGroup,
    footerName?: string,
    gridData?
  ): void {
    let forceInquiry = false;
    // force inquiry mode if we aren't coming from open items and there's a lockid === 0 (meaning the form is locked)
    // 20200727 - AJS - Got rid of ItemIndex. Possible alternate code. - if (formdata && formdata.LockID === 0 && !this.openItemsService.getItem(this.footerItemIndex)) {
    if (formdata?.LockID === 0 && !this.route.snapshot.paramMap.get('ItemIndex')) {
      forceInquiry = true;
    }

    // `isInquiryMode` already being set is a third way in, for forms whose read-only mode is **not** a
    // function code: a page that restored `readOnly` from its own storage (or took it off the
    // navigation state) has decided before the data arrived, and this call must honour that rather
    // than reset it. Defaults `false`, so a form driven by an inquiry code is unaffected.
    if (this.functionCode === inquirycode || forceInquiry || this.isInquiryMode) {
      this.isInquiryMode = true;
      theForm.disable();

      if (gridData?.length > 0) {
        this.enableDependantGrids(theForm, gridData);
      }

      // Need to remove lock id if it is under inquiry mode, otherwise it creates lock on server
      if (formdata?.LockID) {
        this.lockingService.removeLock(formdata.LockID);
      }

      // update the pill to text to show Read Only for the locked form
      const thisComponentKey = this.openItemsService.getItem(this.footerItemIndex).componentKey;
      const updatedComponentKeyValue = thisComponentKey.replace(entrycode, this.functionCode);

      if (!footerName) {
        footerName =
          this.careManagementFunctions
            .getFavoriteListDataForItem(inquirycode)
            .DisplayName.replace('Inquiry', '')
            .trim() + ' - Read-Only';
      }

      this.updateMyFooter({ name: footerName, componentKey: updatedComponentKeyValue });

      // Surface the server's lock-contention message. The pre-navigation lockCheck in
      // Navigation.routeToPage() cannot catch every case (User Fields definition locks are never
      // recorded in ^MIDLCK, and a lock can be taken between that check and this load), so a form
      // can reach read-only here with the user never having been told. Legacy shows this
      // unconditionally - FormFunctions/ModuleBaseForm.vb HandleLockInfo.
      if (forceInquiry) {
        this.showRecordLockedOnLoadMessage(formdata);
      }
    } else {
      this.isInquiryMode = false;
      theForm.enable();
    }
  }

  /** Function codes for which this popup must not fire from `showRecordLockedOnLoadMessage`:
   *  - `PMHI` (Medical History inquiry) is forced read-only for a reason other than lock
   *    contention, so its `LockMessage` isn't about a lock to report here.
   *  - `URC`/`URE`/`URAD` (Certification, Concurrent Review, Avoidable/Denied Days entry —
   *    AB#1799819) already show the lock-contention popup from the pre-navigation `lockCheck`
   *    in `Navigation.routeToPage()`. For every other module that check's load leaves
   *    `LockMessage` empty on the second open, so this method is a no-op there; these three
   *    modules' API response still populates `LockMessage` on that same load, so without this
   *    exclusion the user sees the "Record is Locked" popup a second time after choosing
   *    "Open as Read-Only" on the first one. */
  private static readonly SUPPRESS_LOCK_MESSAGE_ON_LOAD: readonly MidasFunctions[] = [
    MidasFunctions.PMHI,
    MidasFunctions.URCI,
    MidasFunctions.URI,
    MidasFunctions.URADI,
    MidasFunctions.URDPI,
    MidasFunctions.URSI,
  ];

  /** True when this module's functionCode is in `SUPPRESS_LOCK_MESSAGE_ON_LOAD` — see that
   *  array's doc comment for why each entry is there. */
  private isLockMessageSuppressedForFunction(): boolean {
    return ModuleComponent.SUPPRESS_LOCK_MESSAGE_ON_LOAD.includes(this.functionCode);
  }

  /** showRecordLockedOnLoadMessage - prompts the user after a load that came back locked, offering
   * Cancel (leave the form) or Open as Read-Only (stay on the form in read-only state).
   *
   * Gated on LockMessage, not LockID: mmLock.MAC returns LockID 0 for several non-contention cases
   * (inquiry loads, and when no UserOID resolves from the session, where it deliberately places no
   * lock), and only sets LockMessage on an actual failure to lock. A new record that cannot be
   * entered gets Cancel only, matching legacy's refusal to open a read-only blank form.
   * @param formdata the loaded form data carrying LockID/LockMessage
   * @param onReadOnly optional callback invoked when the user confirms "Open as Read-Only";
   *   when provided the caller is responsible for disabling the form inside this callback,
   *   so the form stays editable until the user makes their choice
   */
  protected showRecordLockedOnLoadMessage(formdata: T, onReadOnly?: () => void): void {
    const lockMessage = formdata?.LockMessage;
    if (!lockMessage || this.isLockMessageSuppressedForFunction()) {
      // Read-only for a reason other than lock contention - nothing to report.
      return;
    }

    // The module's User Fields Definition is open: the module can't be entered at all, read-only included.
    if (LockingService.isUserFieldsDefinitionLock(lockMessage)) {
      const ufdSubscription = this.openMessage(
        'Midas',
        lockMessage + ' Data cannot be entered at this time.',
        MessageIcon.warning,
        [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      )?.subscribe(() => {
        ufdSubscription?.unsubscribe();
        this.leavePage(this.theData, this.accessLog);
      });
      return;
    }

    // A new record has nothing to view, so read-only is not offered.
    const isNewEntry = !formdata?.OID;
    const buttons: ModalResponseButton[] = [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
    ];
    if (!isNewEntry) {
      buttons.push({
        text: 'Open as Read-Only',
        value: 'oaro',
        buttonType: MessageButtonType.primary,
        action: MessageAction.save,
      });
    }

    const message = isNewEntry ? lockMessage + ' Data cannot be entered at this time.' : lockMessage;

    const lockedSubscription = this.openMessage('Record is Locked', message, MessageIcon.warning, buttons)?.subscribe(
      () => {
        lockedSubscription?.unsubscribe();
        if (this.messageRef?.content?.value === 'oaro') {
          // User chose to open as read-only: apply read-only state now (via callback when provided,
          // or assume the caller already applied it for legacy callers that omit the callback).
          onReadOnly?.();
        } else {
          this.leavePage(this.theData, this.accessLog);
        }
      }
    );
  }

  /**
   * Enables dependant grids
   * @param theForm the form
   * @param gridData grid information
   * @returns null
   */
  enableDependantGrids(theForm, gridData) {
    if (!theForm || !gridData || gridData?.length === 0) {
      return;
    }
    for (const gridInfo of gridData) {
      if (gridInfo?.grid) {
        if (gridInfo?.tab) {
          theForm.get(gridInfo.tab).get(gridInfo.grid).enable();
        } else theForm.get(gridInfo.grid).enable();
      }
    }
    return;
  }

  /** setupSpellChecking - Set up spell checking based on user preference.
   * When in entry mode spell checker should be activated.
   */
  private setupSpellChecking(): void {
    if (this.isInquiryMode) {
      return;
    }
    Utilities.refreshKeyotiControls();
  }

  /** onTabSelect fires when a tab is selected, updating this.activeTabHeading
   * added call to Keyoti spell checker lib. to scan for new visible textareas and run spell checker.
   * @param event - Select event, used to get tab heading
   */
  onTabSelect(event) {
    // ngx bootstrap tabs do not track the active tab INDEX, though it can be grabbed through a loop - Instead, we get the heading.
    this.activeTabHeading = getTabHeading(event);
    // TODO RR - checking for new text areas when all tabs are enabled. We could exclude General/Witness knwon tabs from the function
    this.setupSpellChecking();
  }

  /** getActiveTabIndex uses the active tab heading to find the active tab index
   * @return the index in the tabset array of the active tab
   */
  getActiveTabIndex(): number {
    if (this.formTabs) {
      for (let i = 0; i < this.formTabs.tabs.length; i++) {
        if (this.formTabs.tabs[i].active) {
          return i;
        }
      }
    }

    return -1;
  }

  /** selectTab - Selects the tab matched by the tabID. Used for programmatically selecting a tab.
   * @param tabId - A number that indicates the index of the tab to select
   */
  selectTab(tabId: number) {
    if (this.formTabs?.tabs && this.formTabs.tabs[tabId]) {
      this.formTabs.tabs[tabId].active = true;
      this.activeTabHeading = getTabHeading(this.formTabs.tabs[tabId]);
    } else if (this.cmAlloyTabs?.nativeElement.querySelectorAll('li button')?.length) {
      const tab: HTMLElement = this.cmAlloyTabs?.nativeElement.querySelectorAll('li button')?.[tabId];
      tab?.click();
    }
  }

  protected selectTabByName(tabName: string): boolean {
    const headingText = this.tabHeader?.[tabName] ?? tabName;
    const normalizeText = (text: string) => (text ?? '').replace(/\s+/g, '').toLowerCase();
    const normalized = normalizeText(headingText);
    const getWords = (text: string): string[] => (text.match(/\b\w+\b/gi) || []).map((w: string) => w.toLowerCase());
    const searchWords = getWords(headingText);

    // Try ngx-bootstrap tabs by heading match (normalized to tolerate whitespace differences)
    if (this.formTabs?.tabs?.length) {
      const index = this.formTabs.tabs.findIndex((tab) => normalizeText(getTabHeading(tab)) === normalized);
      if (index > -1) {
        this.selectTab(index);
        return true;
      }
    }

    // Try Alloy tabs: match if all words from search term appear as complete words in button text (prevents substring collisions like "User Fields" vs "User History")
    const alloyButtons = this.cmAlloyTabs?.nativeElement.querySelectorAll('li button');
    if (alloyButtons?.length) {
      const matchingButton = Array.from(alloyButtons).find((btn: HTMLElement) => {
        const btnWords = getWords(btn.innerText);
        return searchWords.every((sw) => btnWords.some((bw) => bw === sw));
      });
      if (matchingButton) {
        (matchingButton as HTMLElement).click();
        return true;
      }
    }

    return false;
  }

  /** Open message box with info/warning/error message
   * @param titleText is the title for the message box
   * @param messageText is the text of the message in the box
   * @param iconType is the type of icon on top of the box (success, info, warning or error)
   * @param responseButtons is the JSON object for the buttons on the message form.
   */
  openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    responsebuttons: ModalResponseButton[] = []
  ): EventEmitter<void> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: responsebuttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    return this.modalService.onHide as EventEmitter<void>;
  }

  /** ngAfterViewInit - Last initialization lifecycle method. Sets the status of the form */
  ngAfterViewInit(theForm?: UntypedFormGroup, theData?: T) {
    //used setInterval as ViewChild was returing null for some cases
    if (this.submittedInvalid && this.rulesService) {
      clearInterval(this.userFieldsChildInterval);
      this.userFieldsChildInterval = setInterval(() => {
        if (this.child) {
          clearInterval(this.userFieldsChildInterval);
          this.userFieldsChildInterval = null;
          //incase of Invalid Save of entry form and re-navigate back from PE run the rules for user fields
          this.rulesService.setValidationDisplayStatus(true);
          this.child.processOnSaveRules();
        }
      }, 50);
      this.rulesService.setclikedsaveformStatus(this.submittedInvalid);
    }
    // If isDirty is set, a user had edited this form, navigated away with a pill click and navigated back with a pill click.
    // isDirty is set in the session data storage to track the status of the form when the user left it, in order to restore it.
    this.setFormStatus();
    this.selectTab(0);
    this.cd.detectChanges();
    if (theForm) {
      this.theForm = theForm;
    }
    if (theData) {
      this.theData = theData;
    }
    this.checkPendingCancel();
  }

  /** Consumes a pending close-while-dirty signal left by the footer for this exact pill (see
   * `OpenitemsService.pendingCancelPillIndex`). Pulled out of `ngAfterViewInit` so subclasses that
   * override that lifecycle hook without calling `super` can still opt into this check on its own. */
  protected checkPendingCancel(): void {
    const isTargeted = this.openItemsService.pendingCancelPillIndex === this.footerItemIndex;
    if (isTargeted || this.authenticationService.loggingOut) {
      if (this.authenticationService.loggingOut) {
        this.functionCode = null;
      }
      if (isTargeted) {
        this.openItemsService.pendingCancelPillIndex = null;
      }
      this.cancelForm(this.theForm, this.theData, this.accessLog);
    }
  }

  commonEffect() {
    const triggerCount = this.coreService.countOfDocument();
    if (triggerCount) {
      this.countOfList();
    }
  }

  /** Destroy current instance */
  ngOnDestroy() {
    this.isDestroyed = true;
    this.spinner?.hide();
    clearInterval(this.userFieldsChildInterval);
    this.userFieldsChildInterval = null;
    window.removeEventListener('storage', this.storageListener);
    window.removeEventListener('storage', this.registeredBaseStorageListener);

    this.attachModalRef?.hide();

    this.saveWarningRef?.hide();

    this.saveWarningRef = null;

    this.messageRef?.hide();

    if (!this.pageCleanup && this.authenticationService.isUserLoggedIn()) {
      const tabs = this.cmAlloyTabs?.nativeElement.querySelectorAll('li button');
      if (tabs?.length > 0) {
        const tabElem = Array.from(tabs).find((item: HTMLElement) =>
          item.classList?.contains('sympl-tab__header--selected')
        );
        this.selectedTab = (tabElem as HTMLElement)?.innerText;
      }
      this.saveDataToSessionStorage();
    }
    if (FormDefinitionCodes?.includes(this.functionCode)) {
      if (this.pageCleanup) {
        this.deleteDataFromStorage();
      }
      if (!this.pageCleanup && this.authenticationService?.isUserLoggedIn()) {
        this.updateIndexDBData();
      }
    }
    this.uiControlComponentService?.clearUIControlList();
    // Unsubscribe to any subscriptions when leaving the page.
    this.unsubscribeHandler();
    this.subSink.unsubscribe();
    this.resetSubSink.unsubscribe();
    // This override does not call super.ngOnDestroy(), so release OpenComponent's constructor-time
    // subscriptions (`showRules$`) explicitly (AB#1799473).
    this.unsubscribeBaseSubscriptions();
  }

  /** setActiveTab - Used to set the previously visited tab  to active */
  protected setActiveTab() {
    /**
     * children[0] : sympl-tabs - header section identifier.
     * children[1] : sympl-tabs - content section identifier.
     */
    const tabs = this.cmAlloyTabs?.nativeElement.querySelectorAll('li button');
    if (tabs?.length > 0) {
      const tabElem = Array.from(tabs).find((item: HTMLElement) => item.innerText === this.selectedTab);
      (tabElem as HTMLElement)?.click();
    }
  }

  onClosePillFromCancel(storageKey) {
    this.storageKey = storageKey;
  }

  onClosePillRemoveDocDetails(storageKey = this.storageKey) {
    if (storageKey) {
      Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith(storageKey)) {
          sessionStorage.removeItem(key);
        }
      });
    }
    this.finalCleanUpForDocList = true;
  }
  /** Cancel Form
   * @param theForm is the form
   * @param theData is the form data
   * @param accessLog is access log data
   * @param closeDirtyForm is a flag for determining if a dirty form should be closed without saving
   * @param customMessage overrides the modal's default message text (e.g. so a multi-tab shell like
   * Patient Data Management can name which tab is dirty) without changing anything else about this
   * modal — every other caller leaves it undefined and sees the exact original wording.
   */
  cancelForm(
    theForm: UntypedFormGroup,
    theData: T,
    accessLog?: AccessLog,
    closeDirtyForm: boolean = false,
    customMessage?: string
  ) {
    this.closeEvent = 'Cancel';
    if (
      (theForm.dirty || this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty')) &&
      !this.isInquiryMode &&
      !closeDirtyForm
    ) {
      // Cancel button pressed and the form is not pristine
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: customMessage ?? 'Would you like to save your changes before closing this page?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
            {
              text: 'Discard Changes',
              value: 'Discard',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.save,
            },
            { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      modalOptions.ignoreBackdropClick = true;
      // Open modal only if modal is not yet open. There also must be a form & data.
      if (
        (!this.saveWarningRef || this.saveWarningRef?.content?.formclosed) &&
        this.modalService.getModalsCount() === 0 &&
        theForm &&
        theData
      ) {
        this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
      }
      this.cancelSubscription = this.modalService.onHide.subscribe(() => {
        // Hide if saveWarningRef is still open.
        if (this.saveWarningRef) {
          this.saveWarningRef.hide();
          // This particular subscription can be hit multiple times before the page closes, so we need to unsub on call.
          if (this.cancelSubscription) {
            this.cancelSubscription.unsubscribe();
          }
          if (this.saveWarningRef?.content?.formsaved) {
            if (this.saveWarningRef.content.value === 'Save') {
              // User selected "Save" in modal
              const tooltipDelayPattern = of(true).pipe(
                delay(10),
                tap(() => {
                  this.saveForm();
                  setTimeout(() => {
                    this.onClosePillRemoveDocDetails(this.storageKey);
                  }, 0);
                })
              );
              let tooltipDelaySubscription = tooltipDelayPattern.subscribe(() => {
                tooltipDelaySubscription.unsubscribe();
              });
            } else {
              this.rulesService.setclickedcancelformStatus(true);
              this.forDocUtilityDiscard = true;

              this.forDiscard = true;
              // User selected "Discard Changes" in modal
              this.leavePage(theData, accessLog);
            }
          } else {
            this.rulesService.setclickedcancelformStatus(true);
            // User selected "Cancel" in modal
            this.closeEvent = null;
            this.authenticationService.loggingOut = false;
          }
        }
      });
    } else {
      // The form is clean. Still need to clean up and leave page.
      this.leavePage(theData, accessLog);
    }
  }

  /** leavePage performs all closing tasks and navigates from page
   * @param theData - JSON object capturing all data for the form.
   * @param accessLog is the access log data
   */
  leavePage(theData: T, accessLog: AccessLog) {
    this.updateTheFlagOnPage();
    if (theData) {
      this.cleanupPage(theData.LockID);
      // auditLog
      if (accessLog) {
        this.AccessLogSaved = true;
        this.accessLogAdd(AccessLogAction.Cancel, accessLog, this.functionCode, theData);
      }
    }
    this.router.navigate([this.getReturnRoute()]);
    this.onClosePillRemoveDocDetails(this.storageKey);
  }

  public updateTheFlagOnPage() {
    //abstract overriden at documentlist-utility
  }
  /** setFormStatus - Used to set form clean or dirty programmatically */
  setFormStatus() {
    if (this.theForm) {
      if (this.isDirty) {
        this.theForm.markAsTouched();
        this.theForm.markAsDirty();
      } else {
        this.theForm.markAsUntouched();
        this.theForm.markAsPristine();
      }
    }
  }

  /** getTabStatus returns a status code for the tab status - true means read only access, false means edit access.
   *  If no access, and tab is not required, tab is removed/hidden.
   * @param midasUser - midasUser - Used to interrogate Worklist/Authorization function objects
   * @param tabHeader - string - If populated, the tab to remove if user has no access to it.
   * @param editFunction - string - The functionCode/Security Code for an edit function to check for access
   * @param viewFunction - string - The functionCode/Security Code for a view function to check for access
   * @returns boolean - status code for the tab status - true means read only access, false means edit access.
   */
  isTabReadOnly(
    midasUser: MidasUser,
    tabHeader: string,
    editFunction: MidasFunctions,
    viewFunction: MidasFunctions
  ): boolean {
    let returnTabStatus: boolean = null;
    // Matches .Net HasAppropriateSecurity: when launched from the worklist, the user's access is the union of
    // worklist and entry/inquiry securities, so entry access from either source wins over inquiry access.
    const checkWorklist = !!midasUser.WorklistFunctionsObj && this.cameFromWorklist;
    const hasSecurity = (functionCode: MidasFunctions): boolean =>
      midasUser.AuthFunctionsObj.hasOwnProperty(functionCode) ||
      (checkWorklist && midasUser.WorklistFunctionsObj.hasOwnProperty(functionCode));
    if (hasSecurity(editFunction)) {
      returnTabStatus = false;
    } else if (hasSecurity(viewFunction)) {
      returnTabStatus = true;
    }
    // If user has no access set to read-only and hide tab altogether if a non-required tab.
    if (returnTabStatus === null) {
      returnTabStatus = true;
      if (tabHeader !== '') {
        this.removeTab(tabHeader);
      }
    }
    return returnTabStatus;
  }

  /** removeTab removes a tab from the tab array
   * @param tabHeader - String name of the tab to be removed
   */
  removeTab(tabHeader: string) {
    const deleteIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === tabHeader);
    this.formTabs.tabs.splice(deleteIndex, 1);
  }

  /** Clear Empty
   * @param arrayObj is the array object to remove entries from
   */
  clearEmpty(arrayObj: unknown[], clearAll: boolean = false) {
    if (arrayObj) {
      const lengths = clearAll ? arrayObj.length : arrayObj.length - 1;
      for (let i = lengths; i >= 0; i--) {
        if (isEmpty(arrayObj[i])) {
          arrayObj.splice(i, 1);
        }
      }
    }
  }

  /**
   * Gets form array Group
   * @param field name of field you want to get
   */
  getFormArrayGroup(field, formObject, arrayValidator = null) {
    if (arrayValidator) {
      return this.fb.array([this.fb.group(formObject[field])], arrayValidator);
    }
    return this.fb.array([this.fb.group(formObject[field])]);
  }

  /**
   * Gets form array
   * @param field name of field you want to get
   */
  getFormArray(field, formObject) {
    return this.fb.array([formObject[field]]);
  }

  /** Prep Comment for Save takes a comment and prepares it for saving the module form.
   * @param comment is the string data for the comment.
   * @return string updated comment.
   */
  public prepCommentForSave(comment: string): string {
    return comment?.charCodeAt(0) === 4 ? comment?.substring(1) : comment;
  }
  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog accesslog to work with
   * @param functionCode functioncode
   * @param theData form data/RiskEvent/PatientEvent
   * @param accessLogID optional - when in Pat.Registration
   * @param newRegName used with new registration
   * @param postAsNewEntry no longer has any effect (AB#1778958: every save is its own row now); kept for its callers
   */

  accessLogAdd(
    action: AccessLogAction,
    accessLog: AccessLog,
    functionCode: MidasFunctions,
    theData,
    newRegName?: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    postAsNewEntry = false
  ): void {
    const requestedAction = action;
    // AB#1778958: a close (Cancel / Close / Save & Close / page destroyed) closes every row the page wrote - its
    // Access row and one Create / Modify row per Save - so they all get the close time as their Date/Time Out.
    const isClose =
      requestedAction === AccessLogAction.Cancel || this.closeEvent === 'Destroy' || this.closeEvent === 'Cancel';
    if (isClose) {
      // a page that posted its own Access row (AccessLogID) outside the ledger still gets its Access exit, shaped
      // below exactly as before the ledger
      const untrackedEntryRow =
        this.AccessLogID > 0 &&
        !this.accessLogEntryClosed &&
        !this.accessLogIdInLedger &&
        !this.accessLogRows.isTrackedRow(this.accessLogScope, this.AccessLogID);
      this.closeAccessRows();
      if (!untrackedEntryRow) {
        return;
      }
      action = AccessLogAction.Cancel;
    }
    // AB#1778958: a page writes one Access row when it opens an existing record, and none for a new one (its first
    // Save writes the Create). A re-read of the data (after a save, a tab switch...) adds no second Access row.
    if (requestedAction === AccessLogAction.Access) {
      if (
        // the base class assigns fields once before an async load returns - nothing to log yet; the load's own
        // assignFields logs the row (a blank row here would also block the real one)
        theData === undefined ||
        theData === null ||
        this.accessLogEntryClosed ||
        this.AccessLogID > 0 ||
        this.accessLogRows.hasOpenRows(this.accessLogScope)
      ) {
        return;
      }
      if (this.isNewAccessLogRecord(theData, functionCode)) {
        // no row for a new record, but its identity still goes on the log - a form that posts its own Create /
        // Modify row builds it from this.accessLog (AB#1778958: Member Relations rows with no Function)
        this.shapeAccessLogRow(accessLog, action, functionCode, theData, newRegName);
        return;
      }
    }
    if (
      !isClose &&
      (!theData?.OID || theData?.OID === 0) &&
      this.functionCode === MidasFunctions.REG &&
      this.closeEvent !== 'Save'
    ) {
      action = AccessLogAction.Create;
    } else if (!isClose && theData?.OID === 0 && this.functionCode === MidasFunctions.EE && this.closeEvent === 'Save') {
      if (accessLog.Action !== AccessLogAction.Modify) {
        action = AccessLogAction.Create;
      }
    }
    // when openning a registration record for a patient OID is always 0
    if (functionCode === MidasFunctions.REG && !isClose) {
      if (!this.AccessLogSaved && theData?.PatientOID > 0 && action !== AccessLogAction.Modify) {
        action = AccessLogAction.Access;
      }
    }
    if (
      !isClose &&
      (this.functionCode === 'URC' || this.functionCode === 'URE' || this.functionCode === 'URAD') &&
      this.formState === 'New'
    ) {
      action = AccessLogAction.Create;
    }
    accessLog = this.accesslogService.setAccessLogAction(action, this.AccessLogID, accessLog);
    // the page's open row (Access - or Create where a function code's rule says so, e.g. Discharge with no end date)
    // (Indicator Landing's RIND / MIND tab opens are blank-Action open rows - legacy generic logging)
    const isOpenRow = requestedAction === AccessLogAction.Access || requestedAction === AccessLogAction.None;
    const isDelete = !isOpenRow && action === AccessLogAction.Delete;

    this.shapeAccessLogRow(accessLog, action, functionCode, theData, newRegName);

    // When user logged out automatically, its happening before page leave, so we cannot add a log
    if (this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn) {
      //To check adding logs without Action and details
      if (accessLog.Action !== null && (accessLog.PatientOID !== undefined || accessLog.PatientOID !== null)) {
        // AB#1778958: every row is an entry row in the page's scope and stays open until the page closes. A row
        // logged after the page already closed its rows (Save & Close cleans up before logging) is closed as it is
        // written. A save / delete row carries the record's OID, never an ^MPLOG id.
        if (isClose) {
          // the Access exit of a row posted outside the ledger (OID = AccessLogID, EntryLog false)
          this.accesslogService.addAuditLog(accessLog).subscribe({
            error: (err) => console.error('Error adding audit log', err),
          });
          return;
        }
        const scope = this.accessLogEntryClosed ? null : this.accessLogScope;
        const row: AccessLog = isOpenRow
          ? { ...accessLog, EntryLog: true }
          : { ...accessLog, EntryLog: true, DataSaved: true, OID: theData?.OID ?? null };
        // a Delete takes over the page's open Access row, as legacy (the form's entry row is exited as Delete)
        if (
          isDelete &&
          scope &&
          this.accessLogRows.retagAccessRow(scope, {
            ...row,
            OID: this.AccessLogID,
            DataDeletedUsingFunction: true,
          })
        ) {
          return;
        }
        this.accessLogRows.openRow(scope, row).subscribe({
          next: (response) => {
            // only the page's open row is its AccessLogID
            if (isOpenRow && !this.AccessLogID) {
              this.AccessLogID = response;
              this.accessLogIdInLedger = !!scope;
            }
          },
          error: () => {
            // logged by the service
          },
        });
      }
    }
  }

  /** shapeAccessLogRow - stamps the row identity (function code, patient, encounter, generic id...) onto the log, with
   * each function code's own rules. AB#1778958: it also runs when a new record's Access row is skipped, because the
   * forms that post their own Create / Modify rows (Member Relations, Medical History, Infection Control, Infection
   * Result) build them from this.accessLog - unshaped, those rows went out with no Function.
   */
  private shapeAccessLogRow(
    accessLog: AccessLog,
    action: AccessLogAction,
    functionCode: MidasFunctions,
    theData,
    newRegName?: string
  ): void {
    /* Default AccessLog Configuration */
    accessLog.GenericID = theData?.EventNo;
    accessLog.EncounterOID = theData?.EncounterOID || theData?.OID;
    if (this.functionCode === MidasFunctions.REG) {
      //Assign only if PatientOID is empty, for Pat REG new entry ID will be 0
      if (accessLog.PatientOID === 0) {
        accessLog.PatientOID = theData?.PatientOID;
      }
    } else {
      accessLog.PatientOID = theData?.PatientOID;
    }
    accessLog.FunctionCode = functionCode;
    accessLog.NonPatientName = theData?.NonPTName;
    accessLog.FocusName = theData?.Name;
    /* US 784589 - Create Flag for Usage Report */
    accessLog.Application = AccessLogApplication.Web;

    /* Function Specific AccessLog Configuration */
    switch (functionCode) {
      case MidasFunctions.CME:
      case MidasFunctions.CMI:
        // AB#1731141: Claims Management uses ClaimNo, not EventNo
        accessLog.GenericID = theData?.ClaimNo;
        accessLog.NonPatientName = null;
        accessLog.IncorrectPatientOID = 0;
        // AB#1735896: a non-patient claim has no encounter, so the generic default above
        // (theData?.EncounterOID || theData?.OID) falls through to the claim's own record OID.
        // Force it to 0 in that case; a patient claim's real EncounterOID is already truthy
        // and passes through unchanged.
        accessLog.EncounterOID = theData?.EncounterOID || 0;
        break;
      case MidasFunctions.EMHE:
      case MidasFunctions.EMHI:
        // AB#1731141: Employee Health is employee-keyed, not encounter/patient-keyed
        accessLog.EmployeeOID = theData?.Employee?.OID;
        accessLog.GenericID = theData?.Employee?.Code; // Employee number
        accessLog.EncounterOID = 0; // EH has no encounter
        accessLog.PatientOID = 0; // EH has no patient
        accessLog.IncorrectPatientOID = 0;
        break;
      case MidasFunctions.WKCPE:
      case MidasFunctions.WKCPI:
        // AB#1731141: Workers Comp is employee-keyed, not encounter/patient-keyed
        accessLog.EmployeeOID = theData?.Employee?.OID;
        accessLog.GenericID = theData?.FileNo; // Case/File number
        accessLog.EncounterOID = 0; // WC has no encounter
        accessLog.PatientOID = 0; // WC has no patient
        break;
      case MidasFunctions.DC:
        if (theData?.OID > 0 && !theData.EndDate && action !== AccessLogAction.Modify) {
          accessLog.Action = AccessLogAction.Create;
        }
        break;
      case MidasFunctions.REG:
        if (theData?.OID > 0) {
          accessLog.NonPatientName = newRegName;
        }
        break;
      case MidasFunctions.FCI:
        accessLog.EncounterOID = 0;
        break;
      case MidasFunctions.RE:
      case MidasFunctions.PRE:
      case MidasFunctions.RI:
      case MidasFunctions.PRI:
        if (theData?.NonPTName) {
          // AccessLogs for Risk/Non Patient get an empty action
          accessLog.Action = null;
        }
        break;
      case MidasFunctions.MRE:
      case MidasFunctions.MRI:
        accessLog.GenericID = theData?.FocusIDNumber;
        accessLog.FocusName = theData?.FocusName;
        break;
      case MidasFunctions.RIND:
      case MidasFunctions.MIND:
        // AB#1778958: a close is an Access exit, never the client-only 'Cancel'
        accessLog.Action = action === AccessLogAction.Cancel ? AccessLogAction.Access : action;
        accessLog.FunctionCode = functionCode;
        break;
      case MidasFunctions.RPTRK:
        // Report Definition editor: a system-level definition, not a patient record. Legacy logs it with
        // `.FunctionCode = RPTRK` and `.ReportName = Report.Name` only (`SQLReporting/ReporTrack.vb:6089-6098`,
        // `:6149-6156`). The generic defaults above would put the report's OID into EncounterOID and its Name
        // into FocusName, so both are cleared and the name goes where legacy puts it.
        accessLog.ReportName = theData?.Name ?? '';
        accessLog.EncounterOID = 0;
        accessLog.PatientOID = 0;
        accessLog.IncorrectPatientOID = 0;
        accessLog.NonPatientName = null;
        accessLog.FocusName = null;
        accessLog.GenericID = null;
        break;
      case MidasFunctions.SD:
      case MidasFunctions.SCM:
      case MidasFunctions.CS:
        // System Security (Security Definition / Secure Comment Maintenance / Confidentiality
        // Statement Definition). System-wide singletons: no patient, no encounter, no employee and no
        // record OID, so every default above has to be zeroed — the generic
        // `theData?.EncounterOID || theData?.OID` would otherwise log the screen's placeholder OID as
        // an encounter. GenericID carries the function code so the three tabs are distinguishable in
        // the audit trail: they share one screen and one pill but are three separate legacy records.
        accessLog.GenericID = functionCode;
        accessLog.EncounterOID = 0;
        accessLog.PatientOID = 0;
        accessLog.EmployeeOID = 0;
        accessLog.IncorrectPatientOID = 0;
        accessLog.NonPatientName = null;
        break;
      case MidasFunctions.DP:
        // User Definition (System Management -> System/User Securities). Keyed by the user record, not by
        // a patient, encounter or employee: legacy sets `objAccess.UserDefinitionOID = miUserDefnOID`
        // (SystemManager/UserDefinition.vb:3259-3267) and nothing else.
        //
        // `UserDefinitionOID` already existed on the AccessLog model (src/cm-model/accesslog.ts) and was
        // used by no case until now.
        //
        // Every patient/encounter/employee default above has to be zeroed explicitly. The generic
        // `accessLog.EncounterOID = theData?.EncounterOID || theData?.OID` would otherwise log the USER's
        // OID as an EncounterOID — the same trap the employee-keyed cases above zero out, and the reason
        // the zeros are written rather than left to the defaults.
        accessLog.UserDefinitionOID = theData?.OID ?? 0;
        accessLog.GenericID = theData?.user?.UserID ?? '';
        accessLog.EncounterOID = 0;
        accessLog.PatientOID = 0;
        accessLog.EmployeeOID = 0;
        accessLog.IncorrectPatientOID = 0;
        accessLog.NonPatientName = null;
        break;
      case MidasFunctions.DINP:
        // Indicator Profile Definition (SmarTrack Reporting). A non-patient dictionary-term record: legacy logs
        // it generically through the non-patient branch of General.LogAccess (General.vb:56), so every
        // patient/encounter/employee default above is zeroed — the generic `EncounterOID || OID` fallback would
        // otherwise log the profile's ^MIDIC(137) OID as an encounter. GenericID carries the profile's Code.
        accessLog.GenericID = theData?.profile?.Code ?? '';
        accessLog.EncounterOID = 0;
        accessLog.PatientOID = 0;
        accessLog.EmployeeOID = 0;
        accessLog.IncorrectPatientOID = 0;
        accessLog.NonPatientName = null;
        break;
      case MidasFunctions.STP:
      case MidasFunctions.STPW:
        // Rule & Indicator Processing (14.5, legacy IndicatorProc.vb). A system utility with no record: no
        // patient, encounter or employee, and the screen's placeholder OID must not leak into EncounterOID
        // through the generic default above. GenericID carries the launch code, as on System Security.
        accessLog.GenericID = functionCode;
        accessLog.EncounterOID = 0;
        accessLog.PatientOID = 0;
        accessLog.EmployeeOID = 0;
        accessLog.IncorrectPatientOID = 0;
        accessLog.NonPatientName = null;
        break;
      case MidasFunctions.STDW:
        // Worklist / Rule Definition (14.4, legacy WorklistRuleDefn.vb). Keyed by the rule, not by a patient:
        // GenericID is the rule's Code, and the rule OID must not be logged as an EncounterOID.
        accessLog.GenericID = theData?.Code ?? '';
        // `theData.Name` is the rule's description here, not a Focus name.
        accessLog.FocusName = null;
        accessLog.EncounterOID = 0;
        accessLog.PatientOID = 0;
        accessLog.EmployeeOID = 0;
        accessLog.IncorrectPatientOID = 0;
        accessLog.NonPatientName = null;
        break;
    }
  }

  /** isNewAccessLogRecord - the page holds a record not saved yet, so opening it writes no Access row (its first
   * Save writes the Create). Override when a form marks a new record differently.
   * @param theData the data the page logs
   * @param functionCode the function code being logged
   */
  protected isNewAccessLogRecord(theData, functionCode: MidasFunctions): boolean {
    if (this.formState === 'New') {
      return true;
    }
    if (functionCode === MidasFunctions.REG) {
      // a registration's OID is always 0 on open - an existing patient has a PatientOID
      return !(theData?.PatientOID > 0);
    }
    return theData?.OID === 0;
  }

  /** accessLogScope - key of this page's rows in AccessLogService: its footer pill, or (a page with no pill) a key
   * of its own. */
  protected get accessLogScope(): string {
    if (this.footerItemIndex >= 0) {
      return accessLogPillScope(this.footerItemIndex);
    }
    this.accessLogPageScopeKey ??= 'page:' + Math.random().toString(36).slice(2);
    return this.accessLogPageScopeKey;
  }

  /** postSaveAccessRow - writes a row a form builds itself (a Save's Create / Modify, a Delete...) into the page's
   * rows: an entry row, open until the page closes, then closed with the page's other rows (AB#1778958). Once the
   * page has closed its rows (Save & Close cleaning up before logging) the row is closed as it is written. Posted
   * eagerly and never on subSink, so a page closing right after cannot cancel it (CF-034).
   * @param log the row - its OID is the record's OID (never an ^MPLOG id)
   * @param noAction post through the blank-Action door (AccessLogService.addNoActionAuditLog)
   * @return the row's ^MPLOG id
   */
  protected postSaveAccessRow(log: AccessLog, noAction = false): Observable<number> {
    return this.accessLogRows.openRow(
      this.accessLogEntryClosed ? null : this.accessLogScope,
      { ...log, EntryLog: true, DataSaved: log?.DataSaved ?? true },
      noAction
    );
  }

  /** closeAccessRows - closes every row the page wrote; they all get this moment as their Date/Time Out
   * (AB#1778958). Safe to call more than once. */
  protected closeAccessRows(): void {
    this.accessLogEntryClosed = true;
    this.accessLogRows.closeScope(this.accessLogScope);
  }

  /** logAccessOnSave - posts the Create/Modify audit-log entry BEFORE the save HTTP request is issued,
   * giving it a head start over any navigation the save's response handler triggers. Posting the entry
   * from inside that response handler (the pre-existing per-form pattern) races "Save & Close": the
   * router.navigate() call destroys the component synchronously, firing ngOnDestroy -> subSink.unsubscribe()
   * -> cancelling the audit POST in flight if it hadn't completed yet (AB#1731676, AB#1733989).
   *
   * Shared here (rather than duplicated per form, as first fixed independently in Neonatal/Obstetrics/
   * Surgery - PR #7101) so every module calls one implementation. Returns the action actually posted so a
   * caller with a document-generate branch (which skips the normal post-save flow) can post an OID-bearing
   * Modify follow-up instead of silently dropping the audit trail (see postAccessLogUpdate).
   *
   * The caller MUST pair this with afterAccessLoggedSave(action) in the save's success handler - this
   * method deliberately mutates no state, because it runs before the save is known to have succeeded.
   * @param theData current form data, read fresh rather than via this.theData - a component that rebuilds
   * its model object on save (buildXyz() spreading into a new object) can leave this.theData stale.
   */
  protected logAccessOnSave(theData: T): AccessLogAction {
    const isNewRecord = (theData?.OID ?? 0) === 0 && this.formState === undefined;
    const action = isNewRecord ? AccessLogAction.Create : AccessLogAction.Modify;
    this.accessLogAdd(action, this.accessLog, this.functionCode, theData);
    return action;
  }

  /** afterAccessLoggedSave - the success-side counterpart to logAccessOnSave, called from the save
   * response handler once the save is known to have succeeded. It must run on EVERY successful save
   * path, including a document-generate branch that returns early, because it does two things:
   *  - sets AccessLogSaved, so closeAccessLog() does not post a spurious Cancel entry when the
   *    component is later destroyed (it fires on `!this.AccessLogSaved`);
   *  - promotes formState to Modify, so a second save of the same record logs Modify rather than a
   *    second Create.
   * Promoting formState here rather than inside logAccessOnSave is deliberate: logAccessOnSave runs
   * before the save request is issued, so promoting it there left a failed save with OID still 0 but
   * formState already 'Modify' - the user's next attempt then logged Modify for a record that had
   * never been created.
   * @param action the action logAccessOnSave returned for this save
   */
  protected afterAccessLoggedSave(action: AccessLogAction): void {
    this.AccessLogSaved = true;
    if (action === AccessLogAction.Create) {
      this.formState = AccessLogAction.Modify;
    }
  }

  /** afterAccessLogSaveFailed - the failure-side counterpart to afterAccessLoggedSave. Nothing to do since
   * AB#1778958's revised flow: a save no longer ends the page's open rows, so a failed save leaves them as they
   * were. Kept so the forms' error branches stay unchanged. */
  protected afterAccessLogSaveFailed(): void {
    // the page's rows stay open until it closes
  }

  /** postAccessLogUpdate - a lightweight follow-up post used only after logAccessOnSave already posted a
   * Create with OID 0 (record didn't exist yet) and the save response has now returned the real OID.
   * Updates the in-flight accessLog to Modify/<oid> and posts directly, without re-running accessLogAdd's
   * function-code switch/business rules a second time for the same save.
   * @param action the action to record (normally AccessLogAction.Modify)
   * @param oid the OID returned by the save, or null to leave the existing OID untouched
   */
  protected postAccessLogUpdate(action: AccessLogAction, oid: number = null): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    // AB#1778958: a row of the page's own, open until the page closes (closed as it is written once the page has
    // closed its rows). Never an exit with the RECORD's OID - that would close an unrelated ^MPLOG row.
    this.accessLogRows
      .openRow(this.accessLogEntryClosed ? null : this.accessLogScope, {
        ...this.accessLog,
        Action: action,
        OID: oid ?? this.accessLog.OID,
        EntryLog: true,
        DataSaved: true,
      })
      .subscribe({ error: () => undefined });
  }

  /** closeAccessLog - called from unsubscribeHandler -
   * adds accesslog when moving from openitem to openitem
   * @param fromCloseEvent used when browser is being closed
   */
  closeAccessLog(fromCloseEvent?: boolean) {
    if (!this.AccessLogSaved || fromCloseEvent) {
      this.closeEvent = 'Destroy';
      this.AccessLogSaved = true;
      // AB#1778958: not on pagehide (fromCloseEvent) - a refresh drops every pill and the open-items rebuild closes
      // the rows then (OpenitemsService.removeAllItems)
      if (!fromCloseEvent) {
        this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.functionCode, this.theData);
      }
    }
    return;
  }

  /** navStartEventSubscribe subscribe to navigation start event
   * used with accesslogs - if navigating to login page -identify as a logout event
   * When navigating away from a component, because of logout or opening a new form/module
   * set the event and the accesslogsaved
   */
  navStartEventSubscribe() {
    // Stored so unsubscribeHandler() (called from ngOnDestroy) can release it. router.events lives for
    // the app's lifetime, so an untracked subscription leaks every ModuleComponent instance.
    // Several subclasses call this again after super(); drop the earlier subscription so it isn't doubled.
    this.navSubscription?.unsubscribe();
    this.navSubscription = this.router.events.subscribe((event: Event) => {
      if (event instanceof NavigationStart) {
        if (event.url !== '/login') {
          this.AccessLogSaved = true;
          this.closeEvent = 'Logout';
        }
      }
    });
  }

  /* User Fields functions */

  /**
   * Setups app vars
   * @param data form data
   */
  setupAppVars(data, theForm) {
    if (data?.ExtScreenID) {
      this.coreService.extendedScreenAppVarsGet(data.ExtScreenID).subscribe((response) => {
        if (response?.AppVars?.length) {
          response.AppVars.forEach((appVar) => {
            if (appVar?.PropertyName) {
              this.appVarLinkingData[appVar.PropertyName] = appVar.AppVarOID;
            }
          });
          if (this.appVarLinkingData && Object.keys(this.appVarLinkingData).length !== 0) {
            // eslint-disable-next-line guard-for-in
            for (const appVar in this.appVarLinkingData) {
              Object.keys(theForm.value).forEach((fgControl) => {
                if (theForm.get(appVar)) {
                  this.subscribeAppVar(theForm.get(appVar), appVar);
                } else if (theForm.get(fgControl) && theForm.get(fgControl).get(appVar)) {
                  this.subscribeAppVar(theForm.get(fgControl).get(appVar), appVar);
                }
              });
            }
          }
        }
      });
    }
  }

  /**
   * Setups app vars with promise
   * @param data containing form data.
   * @param theForm containing form.
   * @returns app vars with promise.
   */
  setupAppVarsWithPromise(data, theForm) {
    if (data?.ExtScreenID) {
      return this.coreService.extendedScreenAppVarsGet(data.ExtScreenID).pipe(
        map((response) => {
          if (response?.AppVars?.length) {
            response.AppVars.forEach((appVar: ExtendedScreenAppVar) => {
              if (appVar?.PropertyName) {
                if (this.replaceAppVarKeys[appVar.PropertyName]) {
                  appVar.PropertyName = this.replaceAppVarKeys[appVar.PropertyName];
                }
                this.appVarLinkingData[appVar.PropertyName] = appVar.AppVarOID;
              }
            });
            if (this.appVarLinkingData && Object.keys(this.appVarLinkingData).length !== 0) {
              // eslint-disable-next-line guard-for-in
              for (const appVar in this.appVarLinkingData) {
                //get the value from the response.AppVars to get the ColumnPropertyName
                let respAppVar = response.AppVars.find((item) => item.PropertyName === appVar);
                if (theForm && theForm.value) {
                  Object.keys(theForm.value).forEach((fgControl) => {
                    if (theForm.get(appVar)) {
                      this.subscribeAppVar(theForm.get(appVar), appVar, respAppVar?.ColumnPropertyName);
                    } else if (theForm.get(fgControl)?.controls) {
                      const fa = theForm.get(fgControl);
                      if (fa?.get(appVar)) {
                        this.subscribeAppVar(fa?.get(appVar), appVar, respAppVar?.ColumnPropertyName);
                      }
                    } else if (!theForm.get(appVar) && appVar === 'Outcome') {
                      // checking if no control and appvar === outcome, then accessing the control and passing them as parameters to the below method
                      this.subscribeAppVar(theForm.get('Outcomes'), 'Outcomes', respAppVar?.ColumnPropertyName);
                    } else if (!theForm.get(appVar) && appVar === 'PatientIDType') {
                      this.subscribeAppVar(theForm.get('PatientIDNumbers'), appVar, respAppVar?.ColumnPropertyName);
                    }
                  });
                }
              }
            }
          }
          return response;
        })
      );
    }
    return of(null);
  }

  /**
   * Subscribes app var
   * @param control control to subscribe
   * @param appVarPropertyName appVar Property Name. For ex: Events or Types
   * @param appVarColumnPropertyName appVar Column Property Name : For ex: Event or Type
   */
  private subscribeAppVar(control: AbstractControl, appVarPropertyName: string, appVarColumnPropertyName: string = '') {
    if (control) {
      let registered = this.subscribedAppVars.get(control);
      if (!registered) {
        registered = new Set<string>();
        this.subscribedAppVars.set(control, registered);
      }
      if (registered.has(appVarPropertyName)) {
        return;
      }
      registered.add(appVarPropertyName);
      this.formValueChangeSubscription.push(
        iif(
          //check if the control is dictionaryMultr/multiselect Component by comparing it to uicontrolList
          () => this.uiControlComponentService?.UIControlList?.has(appVarPropertyName),
          //if control is dictionaryMultr/multiselect then subscribe to UIControlValueChanges - custom build as valuechange was not triggering
          this.uiControlComponentService?.UIControlValueChanges.pipe(
            filter(([uiControlName]) => uiControlName === appVarPropertyName),
            /*map function is used to return controlvalue only to downstream*/
            map(([, uiControlValue]) => uiControlValue)
          ),
          //if control is not a dictionaryMultr/Multitext then subscribe to valuechanges
          control.valueChanges
        ).subscribe((val) => {
          if (Array.isArray(val) && (control as UntypedFormArray)?.controls) {
            //formArray
            // eslint-disable-next-line @typescript-eslint/no-unsafe-return
            const formRuleControlValue = [...val.map((i) => i[appVarColumnPropertyName])];
            //checking the value.. if value is undefined then below method is trigger else calling  this.appVarOnChange()
            //checking if appVarPropertyName === Outcomes then triggering this.appVarOnChange() method and passing the appVarPropertyName as Outcome
            if (formRuleControlValue[0] === undefined) {
              appVarColumnPropertyName = appVarPropertyName;
              // eslint-disable-next-line @typescript-eslint/no-unsafe-return
              this.appVarOnChange([...val.map((i) => i[appVarColumnPropertyName])], appVarPropertyName);
            } else {
              // eslint-disable-next-line @typescript-eslint/no-unsafe-return
              this.appVarOnChange([...val.map((i) => i[appVarColumnPropertyName])], appVarPropertyName);
            }
          } else {
            //formControl
            this.appVarOnChange(val, appVarPropertyName);
          }
        })
      );
    }
  }

  /** Setups app var on change watch */
  appVarOnChange(change, appVar) {
    let appVarID = this.appVarLinkingData[appVar];
    if (appVarID === undefined && appVar === 'Outcomes' && this.child) {
      //eslint-disable-next-line @typescript-eslint/dot-notation
      appVarID = this.appVarLinkingData['Outcome'];
      this.child.updateAppVarData(appVarID, change);
    }
    if (this.userFieldExtraKeys?.length && this.multipleUserfields?.length > 1 && appVarID) {
      for (let field of this.multipleUserfields) {
        field.updateAppVarData(appVarID, change);
      }
    } else if (appVarID && this.child) {
      this.child.updateAppVarData(appVarID, change);
    }
  }
  /**
   * After View Checked lifecycle event
   */
  ngAfterViewChecked(): void {
    this.cd?.detectChanges();
    // Check if module launched via worklist after openItem exists
    this.cameFromWorklist = this.openItemsService.cameFromWorklist(this.footerItemIndex);
  }

  /** Shows a message
   * @param title string title to show for the modal
   * @param message string message to show
   * @param icon MessageIcon to show
   * @param responseButtons: is the JSON object for the buttons on the message form.
   * @returns EventEmitter<any> the onHide event of the modal to subscribe to.
   */
  showMessage(
    sTitle: string,
    sMessage: string,
    oIcon: MessageIcon,
    aResponseButtons: ModalResponseButton[]
  ): EventEmitter<void> {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: sTitle,
        message: sMessage,
        icon: oIcon,
        responseButtons: aResponseButtons,
      },
      'message-dialog'
    );
    this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
    return this.modalService.onHide as EventEmitter<void>;
  }

  /** hasError determines if the field has an error. */
  public hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid);
  }

  /** validationError returns the error message for the field in error
   * order of the validation will be important in some use cases.
   * Date order: Syntax/Future/BeforeEvent/AfterEvent
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }

  /**
   * Triggers user field loaded subject if there are no user fields at all (normally, its been triggered from userfields components)
   */
  private triggerUserFieldLoads(): void {
    if (!this.extScreenData?.RootField) {
      this.fieldRulesService?.setUserFieldLoaded(true);
    }
  }

  /**
   * assignFields - assign the form controls and setup the appvars
   * @param fromStorage - boolean
   */
  public assignFields(fromStorage?: boolean): void {
    this.onAssignedField(fromStorage); // method to override in component
    this.resetSubSink.sink = this.fieldRulesService?.userFieldLoaded$
      .pipe(
        filter((loaded) => loaded === true),
        distinctUntilChanged(),
        mergeMap(() => {
          let calls = [this.setupAppVarsWithPromise(this.theData, this.theForm)];
          for (let key of this.userFieldExtraKeys) {
            calls.push(this.setupAppVarsWithPromise({ ExtScreenID: key }, this.theForm));
          }
          return forkJoin(calls);
        }),
        tap(() => {
          if (this.afterUserFieldsLoaded) {
            this.afterUserFieldsLoaded(fromStorage);
          }
          // Restore the previously-invalid tab now that real data has loaded, not before.
          if (fromStorage) {
            const firstInvalidTabName = Array.from(this.invalidTabAndFields?.keys() ?? [])[0];
            if (firstInvalidTabName) {
              this.selectTabByName(firstInvalidTabName);
            }
          }
          this.spinner?.hide();
        })
      )
      .subscribe();

    this.triggerUserFieldLoads();
  }

  protected addInvalidTab(tabKey: string, fieldName?: string): void {
    if (tabKey) {
      let fieldArray = this.invalidTabAndFields.get(tabKey);
      if (!fieldArray) {
        fieldArray = new Set<string>();
      }

      if (fieldName) {
        fieldArray.add(fieldName);
      }

      this.invalidTabAndFields.set(tabKey, fieldArray);
    }
  }

  private getFirstInvalidField(
    tabsEnum: { [key: number]: string },
    controls: { [key: string]: AbstractControl },
    firstInvalidTab: number,
    checkForFormArrays = false
  ): string {
    let firstInvalidField = '';
    for (const name of Object.keys(controls)) {
      let control = controls[name];
      if (control.invalid) {
        let invalidTabIndex = this.tabReference.ByField[`${name}`];
        if (checkForFormArrays && (control instanceof UntypedFormArray || control instanceof FormArray)) {
          for (let i = 0; i < control?.controls?.length; i++) {
            this.getFirstInvalidField(tabsEnum, { name: control.at(i) }, firstInvalidTab, checkForFormArrays);
          }
        }

        if (invalidTabIndex === undefined && control instanceof UntypedFormGroup && control.controls) {
          let childField = this.getFirstInvalidField(tabsEnum, control.controls, firstInvalidTab, checkForFormArrays);
          if (childField && firstInvalidTab < this.tabReference.ByField[`${childField}`]) {
            firstInvalidTab = this.tabReference.ByField[`${childField}`];
            firstInvalidField = childField;
          }
        } else {
          this.addInvalidTab(tabsEnum[invalidTabIndex], name);

          if (firstInvalidTab < this.tabReference.ByField[`${name}`]) {
            firstInvalidTab = this.tabReference.ByField[`${name}`];
            firstInvalidField = name;
          }
        }
      }
    }
    if (this.invalidTabAndFields?.size) {
      for (let value of Object.values(tabsEnum)) {
        if (this.invalidTabAndFields.has(value)) {
          [firstInvalidField] = this.invalidTabAndFields.get(value);
          break;
        }
      }
    }
    return firstInvalidField ?? '';
  }

  private getFirstInvalidUserField(controls: { [key: string]: AbstractControl }): AbstractControl {
    for (const name of Object.keys(controls)) {
      let control = controls[name];
      if (control.invalid) {
        if (control instanceof UntypedFormGroup && control.controls) {
          let childControl = this.getFirstInvalidUserField(control.controls);
          if (childControl) {
            return childControl;
          }
        } else {
          return control;
        }
      }
    }
    return null;
  }

  /** processInvalidSave will handle invalid saves including the Event Number Async check. */
  public processInvalidSave(
    tabsEnum: { [key: number]: string },
    displayMessage: boolean = true,
    customForm = null,
    checkForFormArrays = false,
    errorHeader = 'Cannot Save Form'
  ): void {
    // Updating tab reference in case it is changed.
    this.tabReference = this.getTabReferences();
    // User submitted an invalid form
    this.submittedInvalid = true;
    let firstInvalidField = this.getFirstInvalidField(
      tabsEnum,
      customForm?.controls ?? this.theForm.controls,
      -1,
      checkForFormArrays
    );

    let firstInvalidTab = -1;

    if (firstInvalidField) {
      firstInvalidTab = this.tabReference.ByField[`${firstInvalidField}`];
    }

    //eslint-disable-next-line @typescript-eslint/dot-notation
    const tabsEnumUserfields = tabsEnum['UserFields'];
    if (
      tabsEnumUserfields > 0 &&
      this.child &&
      (!this.child?.theForm?.valid ||
        this.child?.theModel?.invalidGrids?.length ||
        this.child?.theModel?.invalidMultiDictControls?.length)
    ) {
      this.addInvalidTab('UserFields');

      if (firstInvalidTab === -1) {
        // eslint-disable-next-line @typescript-eslint/dot-notation
        firstInvalidTab = tabsEnum['UserFields'];
        if (this.functionCode === 'URE') {
          firstInvalidTab = this.cmAlloyTabs?.nativeElement?.querySelectorAll('li button')?.length - 1;
        }
      }
    }

    // If the user is already on a tab that has invalid fields, remain. Otherwise, navigate to the first invalid tab.
    if (
      firstInvalidTab !== -1 &&
      this.getActiveTabIndex() !== firstInvalidTab &&
      (this.formTabs?.tabs || this.cmAlloyTabs?.nativeElement?.children?.length)
    ) {
      /**
       * Special case for Risk event and Patient relations.
       * Both have conditional tabs.
       * FirstInvalid tab fetched from enums may not match the index in the tabs.
       */
      if (this.functionCode === 'RE' || this.functionCode === 'PRE') {
        firstInvalidTab = this.formTabs.tabs.findIndex((elem) => {
          return getTabHeading(elem) === this.tabHeader[tabsEnum[firstInvalidTab]];
        });
      }
      this.selectTab(firstInvalidTab);
    }

    if (FormDefinitionCodes.includes(this.functionCode)) {
      if (firstInvalidTab > -1) {
        /**
         * children[0] : sympl-tabs - header section identifier.
         * children[1] : sympl-tabs - content section identifier.
         */
        const tab: HTMLElement = this.cmAlloyTabs?.nativeElement?.querySelectorAll('li button')?.[firstInvalidTab];
        tab?.click();
        let querySelString;
        if (this.functionCode === 'URE') {
          querySelString = 'form .ng-invalid .ng-invalid input';
        } else {
          querySelString =
            firstInvalidTab > 0 ? 'form .ng-invalid input' : 'form .p-datatable-tbody tr.ng-invalid input';
        }

        const firstInvalidControl: HTMLElement = this.cmAlloyTabs?.nativeElement
          ?.querySelectorAll('li button')
          ?.[firstInvalidTab].querySelector(querySelString);

        of({})
          .pipe(take(1), delay(50))
          .subscribe(() => {
            if (firstInvalidControl !== null) firstInvalidControl?.focus();
          });
      }
    } else {
      if (firstInvalidTab > -1 && this.formTabs?.tabs?.length > 0 && this.formTabs?.tabs[firstInvalidTab]) {
        const firstInvalidControl: HTMLElement =
          this.formTabs?.tabs[firstInvalidTab]?.elementRef?.nativeElement?.querySelector('form .ng-invalid input');
        firstInvalidControl?.focus();
      }
    }

    if (displayMessage && this.invalidTabAndFields.size) {
      this.timeProcess = new Date();
      this.toastService.genericToast(errorHeader, 'One or more problems found', 'error');
    }
    //enable the save button
    this.saveClicked = false;
  }

  public isTabValid(tab: string): boolean {
    if (this.invalidTabAndFields?.has(tab)) {
      return false;
    } else {
      return true;
    }
  }
  public subTabValidation(subTabConfig, skipFocus = false) {
    this.subtabInvalidTabID = null;
    let inValidField: HTMLElement;
    subTabConfig.some((config) => {
      const tab: HTMLElement =
        this.accordionOrSubTab?._results[config?.accordionParentOrderID].nativeElement?.children[config?.tabOrder];
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      tab.classList?.contains('midastab-invalid') ? tab?.classList?.remove(`midastab-invalid`) : '';
      if (!config.isUserField) {
        if (this.getinvalidField(config)) {
          tab.classList?.add('midastab-invalid');
          inValidField = tab?.children[1]?.querySelector(
            '[formControlName="' + this.InvalidFormControlName + '"] input'
          );

          if (this.subtabInvalidTabID === null) {
            this.subtabInvalidTabID = config?.tabOrder;
          }
        }
      } else {
        if (this.multipleUserfields?._results[config?.userFieldID]?.theForm?.status === 'INVALID') {
          tab.classList?.add('midastab-invalid');
          this.issubtabUserFieldTabInvalid = true;
          this.addInvalidTab(config?.tabName);
          inValidField = tab?.children[1]?.querySelectorAll('form .ng-invalid')[1]?.querySelector('input');
          if (this.subtabInvalidTabID === null) {
            this.subtabInvalidTabID = config?.tabOrder;
          }
        }
      }
    });
    if (!skipFocus) {
      const unSubscribeDelay = of({})
        .pipe(delay(50))
        .subscribe(() => {
          inValidField?.click();
          inValidField?.focus();
          unSubscribeDelay.unsubscribe();
        });
    }
    if (this.invalidTabAndFields?.size > 1) {
      this.timeTab = new Date();
      if (this.timeTab.getTime() - this.timeProcess.getTime() > this.thresholdValue) {
        this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      }
    }
    //enable the save button
    this.saveClicked = false;
  }
  public validateMultiplUserFields(): boolean {
    this.accordionOrSubTab?._results?.forEach((item) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      item?.nativeElement?.querySelector(`.midastab-invalid`)?.classList?.contains('midastab-invalid')
        ? item?.nativeElement?.querySelector(`.midastab-invalid`)?.classList?.remove('midastab-invalid')
        : '';
    });
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.multipleUserfields?._results?.some((fileds) => {
      if (fileds.theForm?.status === 'INVALID') {
        return true;
      }
    });
  }
  protected getinvalidField(tabDetails): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return tabDetails?.tabDetails?.some((fields) => {
      if (this.theForm?.controls[fields]?.status === 'INVALID') {
        this.addInvalidTab(tabDetails.tabName, fields);
        this.InvalidFormControlName = fields;
        return true;
      }
    });
  }
  /**Updates pill in footer with patient information and read only flag */
  protected updateFooterWithPatientInfo(patient: Patient): void {
    this.patientService.setPatient(patient);

    let encStartDate = patient?.Info?.EncStartDate ?? '';
    let encType = patient?.Info?.EncType ?? '';
    let description = patient?.Info?.Name ? patient?.Info?.Name?.replace(',', ', ') : '';

    this.updateMyFooter({ description, descriptionMod: encStartDate, descriptionType: encType });
  }

  /** Performs common tasks before running saving code */
  protected beforeSave(): void {
    this.closeEvent = 'Save';
    this.saveClicked = true;

    if (this.invalidTabAndFields?.clear) {
      this.invalidTabAndFields?.clear();
    }

    this.rulesService.setValidationDisplayStatus(true);

    this.updateFormValidity(this.theForm);

    if (this.child) {
      this.updateFormValidity(this.child.theForm);
    }
  }

  /** Updates models from form control values */
  public updateModelFromForm(): void {
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    const formValue = this.theForm.value;
    this.theData = { ...this.theData, ...formValue };
    this.cleanUpForm();
  }

  /** Performs common tasks after sucessfully running saving code */
  public afterSuccessfulSave(
    noAccessLog: boolean = false,
    blockRedirection: boolean = false,
    deleteSupportEntry: boolean = false,
    documentGenerateSelected?: string,
    successMessage?: { header: string; secondary: string }
  ): void {
    //For delete SupportEntry no need to show save toastr
    if (!deleteSupportEntry) {
      if (documentGenerateSelected === null) {
        if (successMessage) {
          this.toastService.successToast(successMessage.header, successMessage.secondary);
        } else {
          this.toastService.successToast();
        }
      }
    }
    if (!blockRedirection) this.cleanupPage(this.theData.LockID);
    if (!noAccessLog) this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
    this.AccessLogSaved = true;
    if (!blockRedirection) {
      this.router.navigate([this.getReturnRoute()]);
    }
  }

  /** Peforms necessary steps at the beginning of OnInit() */
  protected async beforeOnInit() {
    this.router.routeReuseStrategy.shouldReuseRoute = neverReuseRoute;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);

    this.loadLocalDictionaries();

    let componentKey = this.moduleFunction?.GetPillKey(
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID
    );

    let route = this.moduleFunction?.GetRouteParams(
      this.moduleFunction.DefaultRoute,
      this.functionCode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID
    );

    const pillParams = {
      Name: this.careManagementFunctions?.getFavoriteListDataForItem(this.functionCode).DisplayName,
      Description: '',
      Route: route?.join('/'),
      componentKey,
    };

    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.AccessLogID = storedData.accessLogID;
        this.submittedInvalid = storedData.submittedInvalid;
        this.isDirty = storedData.isDirty;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.secureComments = storedData.secureComments;
        this.secureOverride = storedData.secureOverride;
        this.functionDefinition = storedData.functionDefinition;
        this.moreOrLessButtonStateFlags = storedData.moreOrLessButtonStateFlags;
        this.assignDataFromStorage(storedData);
        this.assignFields(true);
        this.selectedTab = storedData?.selectedTab;
      }
    } else {
      await this.setSecureCommentsSettings();
      this.patient = await this.patientService.getPatDemo(this.patientOID, this.encounterOID).toPromise();
      this.patient.Info.EpisodeOID = this.episodeOID;
      this.functionDefinition = await this.coreService.getFunctionDefn(this.functionCode).toPromise();
    }

    // Closed while the awaits above were pending: don't wire the footer/pill listener or load data
    // into a destroyed form — its subSink is already released, so nothing would unsubscribe them.
    if (this.isDestroyed) {
      return;
    }

    this.updateMyFooter({ componentKey });

    this.updateFooterWithPatientInfo(this.patient);

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });

    if (!this.theData) {
      this.loadTheData();
      if (this.theData?.OID !== 0 || this.theData?.OID !== undefined) {
        this.assignFields(false);
      }
    }
  }

  /** Override if your module have comments and you need to assign secure and override flags */
  protected async setSecureCommentsSettings() {}

  /** Returns reactive form definition for component */
  protected getReactiveForm(): UntypedFormGroup {
    return null;
  }

  /** Override to load and assign theData and user fields from database */
  protected loadTheData() {}

  /** Called when data is loading from session storage. Assign the data, user fields and otherucstom flags from your pill entity  */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected assignDataFromStorage(storedData: S): void {}

  /** Returns true if user fields are valid, false if not */
  protected async isUserFieldsValid() {
    const userFieldRulesPassed = await this.child?.processOnSaveRules();

    return !(this.child && (!this.child.theForm?.valid || !userFieldRulesPassed));
  }

  /** Gets pill entity instance from override and assigns common flags  */
  protected getTheDataToStore(): S | string {
    let result = this.getDataToStore();

    if (typeof result !== 'string' && !(result instanceof String)) {
      result.secureComments = this.secureComments;
      result.secureOverride = this.secureOverride;
      result.accessLogID = this.AccessLogID;
      result.isDirty = this.theForm?.dirty;
      result.submittedInvalid = this.submittedInvalid;
      result.invalidTabAndFields = this.invalidTabAndFields;
      result.moreOrLessButtonStateFlags = this.moreOrLessButtonStateFlags;
      result.functionDefinition = this.functionDefinition;
    }

    return result;
  }

  /**
   * Loads Help Documentation
   */
  /* public loadHelpDocument(): void {
    if (this.functionDefinition) {
      this.helpService.loadHelpDocument(this.functionDefinition.FunctionText, this.formName, 'CareMgmt');
    } else {
      this.helpService.loadHelpDocument('', '', 'CareMgmt');
    }
  }

  /** Adds records to a form group for "grid" controls. As many as records in data + 1 (for new row) */
  protected assignArrayTemplate(propertyName: keyof T & string, propertyTemplate, nestedTemplate = false): void {
    if (this.theData) {
      if (!this.theData[propertyName]) {
        this.theData[propertyName as string] = [];
      }

      const formArray = this.theForm.get(propertyName) as UntypedFormArray;
      for (let i = 0; i < this.theData[propertyName as string].length + 1; i++) {
        if (nestedTemplate) {
          //for nested template the 2nd level array template is pass by refrence, thus clone object is used
          formArray.push(this.fb.group(_cloneDeep(propertyTemplate)));
        } else {
          formArray.push(this.fb.group(propertyTemplate));
        }
      }
    }
  }

  /**2 level deep  Child Array of Parent Array*/
  protected assignChildArrayTemplate(parentPropertyName: string, propertyName: string, propertyTemplate): void {
    if (this.theData) {
      if (!this.theData[parentPropertyName]) {
        this.theData[parentPropertyName] = [];
      }
      if (
        this.theData[parentPropertyName] &&
        this.theData[parentPropertyName][0] &&
        !this.theData[parentPropertyName][0][propertyName]
      ) {
        let chldArrayObj = {};
        chldArrayObj[propertyName] = [];
        this.theData[parentPropertyName]?.push(chldArrayObj);
      }

      const formArrayParent = this.theForm.get(parentPropertyName) as UntypedFormArray;

      for (let i = 0; i < this.theData[parentPropertyName].length; i++) {
        let formArray = formArrayParent?.at(i);
        for (let ii = 0; ii < this.theData[parentPropertyName][i][propertyName]?.length; ii++) {
          (formArray.get(propertyName) as UntypedFormArray).push(this.fb.group(propertyTemplate));
        }
      }
    }
  }

  /**
   * Filters empty arrays from the provided array
   * @param someArr Array that needs to be filtered
   * @param keysToDelete List of keys that needs to be ignored from the input array
   * @returns Arrays that has atleast one value in any of the entries.
   */
  public clearEmptyArrays(someArr: unknown[], keysToDelete = []) {
    return someArr?.filter((obj) => {
      for (const key of keysToDelete) {
        const allKeys = Object.keys(obj);
        if (allKeys.includes(key)) delete obj?.[key];
      }

      let emptyFlag = false;
      Object.entries(obj).forEach(([key, value]) => {
        if (Array.isArray(value) && value?.length) {
          value = this.clearEmptyArrays(value, keysToDelete);
          obj[key] = value;
        }
        const flag = !this.emptyColumn(value);
        if (flag) emptyFlag = flag;
      });
      return emptyFlag;
    });
  }

  /** Verify if the value is an empty array or value or empty dictionary object
   * @param value value that you want to check for empty.
   * @returns boolean flag depending on the result
   */
  public emptyColumn(value) {
    const res =
      (Array.isArray(value) && value?.length === 0) ||
      _isEqual(value, this.emptyDictEntry) ||
      _isEqual(value, this.emptyDictEntryAlt) ||
      (typeof value !== 'object' && !value);
    return !!res;
  }
  processSessionStorageDataDocList() {
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Object.entries(documentData).forEach(([docOID, data]: [string, any]) => {
          const currentFiles = data.Files && Array.isArray(data.Files) ? this.extractFilesDocList(data.Files) : [];
          const item = {
            DocumentOID: docOID,
            Comment: data.DocumentComment ?? '',
            OID: docOID,
            Files: currentFiles,
          } as unknown as ReporTrackDocumentListItem;
          this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
        });
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractFilesDocList(files: any[]): any[] {
    return files
      .map((file) => {
        const fileOID = file?.File?.File?.OID || file?.File?.OID || file?.OID;
        if (fileOID > 0) {
          return {
            File: {
              Name: file?.File?.File?.Name || file?.File?.Name || file?.Name,
              OID: fileOID,
            },
          };
        }
        return null;
      })
      .filter(Boolean); // Removes null values
  }

  documentListSaveDocList() {
    const documentListArray = this.theForm.get('documentList') as UntypedFormArray;
    if (documentListArray?.length > 0) {
      const documentData: ReporTrackDocumentListItem[] = documentListArray.controls
        .map((control) => {
          const documentOID = Number(control.get('DocumentOID')?.value) || 0;
          const comment = control.get('DocumentComment')?.value?.trim() || null;
          const filesArray = control.get('Files') as UntypedFormArray;
          const currentFiles =
            filesArray?.controls.length > 0
              ? this.extractFilesDocList(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
              : [];
          return {
            DocumentOID: documentOID,
            Comment: comment,
            OID: documentOID,
            Files: currentFiles,
          };
        })
        .filter((item, index) => {
          if (!item) return false;
          const control = documentListArray.at(index);
          const commentControl = control.get('DocumentComment');
          const fileControl = control.get('Files');
          return (commentControl?.dirty || fileControl?.touched) ?? false;
        });

      if (documentData.length > 0) {
        documentData.forEach((item) => {
          this.subSink.sink = this.coreService.documentCMDocListSet(item).subscribe();
        });
      }
    }
  }
  generateModuleInfoDocList() {
    return {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
  }
}
