import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DoCheck,
  effect,
  EffectRef,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormGroup, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  MidasFunctions,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { EMPTY } from 'rxjs';
import { filter, map, mergeMap, take, tap } from 'rxjs/operators';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { updateFormValidity, withoutSecureCommentMarkers } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  GetMemberRelationsTabReference,
  MemberRelationsEvent,
  MemberRelationsStorageEntity,
  MemberRelationsTabs,
  MemberRelTabHeaders,
} from 'src/cm-model/member-relations';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { MemberRelationsService } from 'src/cm-services/registration/member-relations.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { MemberRelationsTestIds } from './member-relations.testids';

/** Descriptor for one of the three referral tabs.  Member Relations stores the same eight detail fields three
 * times over, each with its own prefix, so the tab is described once here and the shared
 * cm-member-relations-referrals-grid component is instantiated three times from these descriptors.
 */
export interface MemberRelReferralTab {
  /** The FormArray / MemberRelations member name.  Also the MemberRelationsTabs enum key, so it doubles as the
   * isTabValid() key - processInvalidSave() records invalid tabs under the enum key, not the display heading.
   */
  arrayName: string;
  /** The tab's display heading */
  heading: string;
  /** The single collapsed-grid key control */
  keyFieldName: string;
  /** DictionaryEnum key backing the key column */
  keyDictionary: string;
  /** The collapsed grid's single column heading */
  keyColumnHeader: string;
  /** Section heading above the grid, per the Figma frames ("Departments", "Agencies", "Providers"). */
  sectionHeading?: string;
  /** Empty-state message, worded for this tab's entity. */
  emptyGridMessage?: string;
  /** cm-app-grid delete-confirmation body + title, worded for this tab's entity. */
  deleteText?: string;
  deleteTitle?: string;
  /** Logical detail field -> this tab's actual control names */
  fieldNames: {
    person: string;
    dateReferred: string;
    reason: string;
    dateResponseExpected: string;
    dateResponseReceived: string;
    action: string;
    comments: string;
    disposition: string;
  };
}

/** component declaration for the Member Relations component */
@Component({
  standalone: false,
  selector: 'cm-registration-member-relations',
  templateUrl: './member-relations.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./member-relations.component.scss'],
})

/** Export class for Member Relations (function codes MRELE / MRELI) */
export class MemberRelationsComponent
  extends ModuleComponent<MemberRelationsEvent, MemberRelationsStorageEntity>
  implements OnInit, AfterViewInit, DoCheck, OnDestroy
{
  readonly testIds: Readonly<Record<string, string>> = MemberRelationsTestIds;


  /** Generate Document button related */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  moduleInfo: ModuleInfo;
  documentGenerateSelectied: string = null;
  functionCodeDocumentList: MidasFunctions;

  /** The three referral tabs, described once.  All three - Department (0), Agency (1) and Provider (2) - now render
   * on cm-app-grid through the one cm-member-relations-referrals-grid component; the fixed-row cm-tab-referrals is
   * no longer used by this form.
   * Declared before memberRelationsForm on purpose - getDefaultMemberRelationsForm() reads it, and field
   * initializers run in declaration order.
   */
  readonly referralTabs: MemberRelReferralTab[] = [
    {
      arrayName: 'DepartmentReferrals',
      heading: MemberRelTabHeaders.DepartmentReferrals,
      keyFieldName: 'RefDepartment',
      keyDictionary: 'MemRelDepartment',
      keyColumnHeader: 'Department',
      sectionHeading: 'Departments',
      emptyGridMessage: 'No departments have been added.',
      deleteText: 'department referral </br> and all its associated information',
      deleteTitle: 'department referral?',
      fieldNames: {
        person: 'RefDeptPerson',
        dateReferred: 'RefDeptDateReferred',
        reason: 'RefDeptReason',
        dateResponseExpected: 'RefDeptDateResponseExpected',
        dateResponseReceived: 'RefDeptDateResponseReceived',
        action: 'RefDeptAction',
        comments: 'RefDeptComments',
        disposition: 'RefDeptDisposition',
      },
    },
    {
      arrayName: 'AgencyReferrals',
      heading: MemberRelTabHeaders.AgencyReferrals,
      keyFieldName: 'RefAgency',
      keyDictionary: 'Agency',
      // The Figma collapsed frame still labels this column "Department" and words its empty state "No departments
      // have been added." - both carried over from the Department frame it was copied from.  The expanded frame on
      // the same row labels the field "Agency" and its sub-heading "Details for Agency 2", so the entity really is
      // the agency; the collapsed frame's two strings are the design defect.  Recorded as divergence D-28.
      keyColumnHeader: 'Agency',
      sectionHeading: 'Agencies',
      emptyGridMessage: 'No agencies have been added.',
      deleteText: 'agency referral </br> and all its associated information',
      deleteTitle: 'agency referral?',
      fieldNames: {
        person: 'RefAgencyPerson',
        dateReferred: 'RefAgencyDateReferred',
        reason: 'RefAgencyReason',
        dateResponseExpected: 'RefAgencyDateResponseExpected',
        dateResponseReceived: 'RefAgencyDateResponseReceived',
        action: 'RefAgencyAction',
        comments: 'RefAgencyComments',
        disposition: 'RefAgencyDisposition',
      },
    },
    {
      arrayName: 'ProviderReferrals',
      heading: MemberRelTabHeaders.ProviderReferrals,
      keyFieldName: 'RefProvider',
      keyDictionary: 'Providers',
      keyColumnHeader: 'Provider',
      sectionHeading: 'Providers',
      // The collapsed Provider frame words its empty state "No agencies have been added." - the same stale copy
      // the Agency frame carried from Department (D-30).  The expanded frame on the same row labels the field
      // "Provider" and its sub-heading "Details for Provider 2", so the entity is unambiguously the provider.
      // Implemented against legacy; recorded as divergence D-34.
      emptyGridMessage: 'No providers have been added.',
      deleteText: 'provider referral </br> and all its associated information',
      deleteTitle: 'provider referral?',
      fieldNames: {
        person: 'RefProvPerson',
        dateReferred: 'RefProvDateReferred',
        reason: 'RefProvReason',
        dateResponseExpected: 'RefProvDateResponseExpected',
        dateResponseReceived: 'RefProvDateResponseReceived',
        action: 'RefProvAction',
        comments: 'RefProvComments',
        disposition: 'RefProvDisposition',
      },
    },
  ];

  /** The referral tabs rendered on cm-app-grid - Department, Agency and Provider.  All three use the one
   * cm-member-relations-referrals-grid component, instantiated from these descriptors.
   *
   * This is now every entry in referralTabs; it stays a slice rather than becoming an alias so that a fourth
   * referral tab added later is opted in deliberately (and fixedRowReferralTabs below stays meaningful).
   */
  get gridReferralTabs(): MemberRelReferralTab[] {
    return this.referralTabs.slice(0, 3);
  }

  /** Referral tabs still on the fixed-row cm-tab-referrals grid - none, now that Provider has moved.  Kept as the
   * complement of gridReferralTabs so resetFormArrays() keeps a single place to describe the two row conventions;
   * the @for over it in the template simply renders nothing.
   */
  get fixedRowReferralTabs(): MemberRelReferralTab[] {
    return this.referralTabs.slice(3);
  }

  /** A referral FormArray by name, which cm-app-grid consumes directly. */
  public referralsArray(arrayName: string): UntypedFormArray {
    return this.memberRelationsForm?.get(arrayName) as UntypedFormArray;
  }

  /** Member Relations model handed to the tab components */
  memberRelationsModel: MemberRelationsEvent;
  /** Member Relations form */
  memberRelationsForm = this.getDefaultMemberRelationsForm();
  /** The loaded event */
  memberRelationsEvent: MemberRelationsEvent;

  /** Event Number Validation Subscription */
  eventNoSubscription;
  /** duplicateEventNo is true if the current EventNo is already assigned to another episode. */
  duplicateEventNo = false;
  /** Event Number Cached is set to be able to invalidate false value changes on the Event number. */
  eventNoCached = '';

  /** Tab count of the Member Relations form.  Six: legacy's first five tabs plus User Fields.  Legacy's Comments
   * tab is not built (D-15) - that field is edited through the tools-bar Comments sidebar.
   */
  TAB_LENGTH = 6;

  /** Index of the selected sympl-tab, 1-based to match the Alloy-tabs reference containers
   * (avoidable-denied, support-services-entry): sympl-tabs reports a 0-based index and every container adds 1 so
   * that 0 can mean "nothing selected yet".
   */
  public selectedTabIndex = 1;

  /** User Fields (extended screen) state.
   * renderedUF - the deferred User Fields tab has been rendered at least once.  Until it has, this.child does not
   *              exist and the extended screen can only be inspected through its raw data.
   * hasMandatory / hasMandatoryUserFields - an inherently-mandatory field, resp. a field an OnLoadChange rule made
   *              mandatory, is still empty; either one blocks the save and forces a hop to the tab.
   * isInvalidUF - the User Fields tab is the surface blocking the save (drives its warning icon).
   * disableUserFieldsForm - the privacy profile grants read-only access to the tab.
   */
  public renderedUF = false;
  /** Restored from storage as the renderedUF value from the previous session.  When truthy, loadUFOnSelect
   * skips buildMemberRelations() and emits .next(true) so the UF component re-patches from stored data
   * rather than re-running a first-load snapshot — matching the workers-compensation / claims-mgmt pattern. */
  storedRenderedUf: boolean;
  public hasMandatory: boolean;
  public isInvalidUF = false;
  public hasMandatoryUserFields: boolean;
  public disableUserFieldsForm = false;

  /** Secure-comment flags, one per securable field.  Every cm-comment on this form binds both its own flag and
   * secureOverride.
   */
  secureDeptReason = false;
  secureDeptComments = false;
  secureAgencyReason = false;
  secureAgencyComments = false;
  secureProvReason = false;
  secureProvComments = false;

  /** Per-tab read-only flags derived from the user's privacy profile */
  disableGeneralForm = false;
  disableAttributionForm = false;
  disableReferralsForm = false;
  disableCommentsForm = false;

  /** Which row is expanded on each cm-app-grid referral tab, keyed by arrayName, and whether it is open.
   * cm-app-grid reports every expand and collapse through (getExpandedRowIndexFromStore); this map is
   * round-tripped through session storage so a pill restore re-opens the row the user was editing on each tab
   * independently (the same contract Discharge Planning's customTableSelection has).
   *
   * All three referral tabs are keyed here now that Provider has moved onto cm-app-grid - it no longer carries a
   * single expand/collapse flag of its own.
   */
  public referralsExpandedRows: Record<string, expandRowDetail> = {
    DepartmentReferrals: { ID: -1, Status: false },
    AgencyReferrals: { ID: -1, Status: false },
    ProviderReferrals: { ID: -1, Status: false },
  };

  /** Whether the user had already touched the currently-expanded row on each grid referral tab before leaving,
   * keyed by arrayName. afterUserFieldsLoaded() rebuilds every referral row as a pristine, untouched control and
   * patchValue() does not restore touched/dirty - referrals-grid.component.ts's hasError() gates its inline error
   * text on touched/dirty/submittedInvalid, so a row already flagged invalid (e.g. "~^\" in Person For, or an
   * invalid date) silently stopped showing its errors on a pill/tab navigate-away-and-back even though the still-
   * invalid value itself round-tripped correctly. Captured/restored the same way referralsExpandedRows is.
   */
  public referralsTouchedRows: Record<string, boolean> = {
    DepartmentReferrals: false,
    AgencyReferrals: false,
    ProviderReferrals: false,
  };

  public sidebarEnabled = false;
  private hasOldComments = false;
  public lastCommentStatus = false;
  public isDocumentSidebarEnabled = false;
  public lastDocumentStatus = false;
  public isDataLoaded = false;

  /** Document list */
  documentLength = 0;
  public valueData: ReporTrackDocumentListQuery;
  documentList: FormGroup = this.fb.group({});
  theDocumentData: ReporTrackDocumentListItem[] = [];
  storageKey: string;
  countEffect: EffectRef;
  public isDoclistOpen = false;
  public isInvalidDocSidebar = false;
  public enableDocumentList = true;
  private commonProperties = inject(CommonPropertiesService);

  /** Tab enum + header strings for the template */
  tabs = MemberRelationsTabs;
  headers = MemberRelTabHeaders;

  /** Construct current instance.  The parameter list mirrors the reference container
   * (patient-relations.component.ts) so the base-class wiring behaves identically; the members this form does not
   * have (Letter, Print/Worksheet, User Fields, Delete) simply have no counterpart here.
   */
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private memberRelationsService: MemberRelationsService,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accessLogSerice: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected helpService: HelpService,
    private location: Location,
    protected fieldRulesService: FieldRulesService,
    protected loaderService: LoaderService,
    protected rulesService: RulesService,
    protected uiControlComponentService: UIControlComponentService,
    protected toastService: ToastNotificationService,
    public modalRef: BsModalRef,
    private cmCaseManagementService: CmCaseManagementService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accessLogSerice,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      helpService,
      toastService,
      null,
      uiControlComponentService
    );
    this.navStartEventSubscribe();
    this.countEffect = effect(() => {
      const triggerCount = this.coreService.countOfDocument();
      if (triggerCount) {
        this.countOfList(this.valueData);
      }
    });
  }

  /** Initialize current instance */
  ngOnInit() {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    // Announce the generic user-field surface, exactly as patient-registration/patient-relations do: the deferred
    // User Fields tab and the comment controls inside it key their spell-check/defer behaviour off this flag.
    this.uiControlComponentService.GenericUF.next(true);
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.memberRelationsForm = this.getDefaultMemberRelationsForm();
    this.memberRelationsModel = {};
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
    });
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    if (!this.memberRelationsForm.get('documentList')) {
      this.memberRelationsForm.addControl('documentList', this.fb.array([]));
    }
    this.functionCodeDocumentList = this.functionCode;
    if (this.functionCode.endsWith('I')) {
      this.functionCodeDocumentList = this.authenticationService.cmFunctions.getEditFromView(
        this.functionCode
      ) as MidasFunctions;
    }
    if (this.patientOID !== undefined) {
      this.valueData = {
        ProviderOID: 0,
        OrgOID: 0,
        CommitteeOID: 0,
        PatientOID: this.patientOID,
        FunctionCode: this.functionCodeDocumentList,
        EncounterOID: this.encounterOID,
        NonPatientName: null,
        FocusOID: null,
      };
      this.countOfList(this.valueData);
    }
    window.addEventListener('storage', this.storageListener);
    this.addNewReferralRow();

    if (!this.patient && this.patientOID !== 0) {
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    if (!this.memberRelationsEvent) {
      this.getMemberRelationsFromDB();
    }

    this.getSecureComments();
    this.tabHeader = MemberRelTabHeaders;
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PermissionCode: this.functionCode,
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    // enable document list based on permission
    if (this.moduleInfo?.PermissionCode) {
      const midasUser = this.commonProperties.getMidasUser();
      this.enableDocumentList = midasUser?.AuthFunctions?.some(
        (authFunctions) => authFunctions.FuncCode === this.moduleInfo.PermissionCode
      );
    }
  }

  /** AfterViewInit - register the two sidebars */
  ngAfterViewInit() {
    super.ngAfterViewInit(this.memberRelationsForm, this.memberRelationsEvent);
    // Restore the sympl-tab that was selected when the pill was last left.  The delay matches the reference
    // containers: the Alloy tab headers are web-component children and are not in the DOM on the first tick.
    setTimeout(() => this.setActiveTab(), 100);
    setTimeout(() => {
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
    });

    if (this.sidebarEnabled) {
      this.sidebarCommentService?.setCommentSidebarStatus(false);
      setTimeout(() => {
        this.sidebarCommentService?.setCommentSidebarStatus(true);
        this.memberRelationsForm?.get('Comments')?.setValue(this.memberRelationsEvent?.Comments);
        this.registerForSidebarComments();
      }, 100);
    }
  }

  ngOnDestroy(): void {
    this.lastCommentStatus = this.sidebarEnabled;
    this.lastDocumentStatus = this.isDocumentSidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.isDoclistOpen = false;
    this.coreService.countOfDocument?.set(false);
    this.countEffect.destroy();
    super.ngOnDestroy();
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
    // formValueChangeSubscription is cleared by the base class's unsubscribeHandler(), which super.ngOnDestroy()
    // already ran - no need to walk it again here.
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.memberRelationsForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.memberRelationsForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  /** Get patient from database */
  getPatientFromDB() {
    return this.patientService.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response) => {
        this.patient = response;
        this.patient.Info.EpisodeOID = Number(this.episodeOID);
        this.patientService.setPatient(this.patient);
        let desc = '';
        let encStartDate = '';
        let encType = '';
        if (this.patient.Info) {
          if (this.patient.Info.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
          encStartDate = this.patient.Info.EncStartDate ? this.patient.Info.EncStartDate : '';
          encType = this.patient.Info.EncType ? this.patient.Info.EncType : '';
        }
        this.updateMyFooter({ description: desc, descriptionMod: encStartDate, descriptionType: encType });
      },
      (err) => this.handleCriticalError('load', err)
    );
  }

  /** gets the secure-comment settings for all seven securable fields on this form. */
  getSecureComments() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    const flags: { id: string; assign: (secured: boolean) => void }[] = [
      { id: 'MEMBERRELATIONS.COMMENTS', assign: (s) => (this.secureComments = s) },
      { id: 'MEMBERRELATIONS_DEPARTMENTREFERRALS.REFDEPTREASON', assign: (s) => (this.secureDeptReason = s) },
      { id: 'MEMBERRELATIONS_DEPARTMENTREFERRALS.REFDEPTCOMMENTS', assign: (s) => (this.secureDeptComments = s) },
      { id: 'MEMBERRELATIONS_AGENCYREFERRALS.REFAGENCYREASON', assign: (s) => (this.secureAgencyReason = s) },
      { id: 'MEMBERRELATIONS_AGENCYREFERRALS.REFAGENCYCOMMENTS', assign: (s) => (this.secureAgencyComments = s) },
      { id: 'MEMBERRELATIONS_PROVIDERREFERRALS.REFPROVREASON', assign: (s) => (this.secureProvReason = s) },
      { id: 'MEMBERRELATIONS_PROVIDERREFERRALS.REFPROVCOMMENTS', assign: (s) => (this.secureProvComments = s) },
    ];

    for (const flag of flags) {
      this.subSink.sink = this.coreService.getSecureComment(flag.id).subscribe(
        (response) => flag.assign(response.Secured),
        (err) => console.log(err)
      );
    }
  }

  /** Get the Member Relations event from the database.
   * The GET returns ExtendedScreenTuple<MemberRelations>: Data is the episode, ExtScreenData the extended screen
   * the WebAPI fetched from MemberRelations.ExtScreenID (legacy Registration/MemberRel.vb:2417/:2444, where
   * UserFieldsSetUp is called with the same ID).  extScreenData must be assigned *before* assignFields(), because
   * the base class's triggerUserFieldLoads() reads it to decide whether to wait for the User Fields component to
   * report loaded or to fire setUserFieldLoaded(true) itself.
   */
  getMemberRelationsFromDB() {
    this.subSink.sink = this.memberRelationsService
      .getMemberRelations(this.patientOID, this.episodeOID, this.functionCode)
      .subscribe(
        (response) => {
          this.memberRelationsEvent = response.Data;
          this.theData = this.memberRelationsEvent;
          this.extScreenData = response.ExtScreenData;
          if (this.theData?.Comments) this.hasOldComments = true;
          this.assignFields();
        },
        (err) => this.handleCriticalError('load', err)
      );
  }

  /** rewriteURL - after a first save the new episode OID has to replace the 0 in the route and the pill key. */
  private rewriteURL(episodeOID: number) {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    this.episodeOID = episodeOID;

    segments[segments.length - 1].path = episodeOID?.toString();
    const componentKey = this.functionCode + '|' + this.patientOID + '|' + episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  /** The Comments sidebar is the only editing surface for the episode-level Comments field (D-15). */
  toggleCommentSidebar() {
    const docCtrl = this.memberRelationsForm?.get('documentList');
    const commentsCtrl = this.memberRelationsForm?.get('Comments');

    if (
      (this.isDocumentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid) ||
      (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid)
    ) {
      return;
    }
    if (!this.sidebarEnabled || commentsCtrl?.valid || this.isInquiryMode) {
      if (this.isDocumentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.isDocumentSidebarEnabled = false;
      }
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  /** Both directions of the Comments sidebar: supply the current value in, patch the edited value back out.
   * Since the Comments tab is not built, a gap in either direction silently loses the field.
   */
  public registerForSidebarComments() {
    if (this.memberRelationsForm?.get('Comments')?.value) this.hasOldComments = true;
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureComments,
              commentsData: this.memberRelationsForm?.get('Comments').value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              showTemplateSelection: false,
              isInquiryMode: this.isInquiryMode || this.disableCommentsForm,
              hasOldComments: this.hasOldComments,
              label: 'Comments',
            });
          }
        })
      )
      .subscribe();
    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.memberRelationsForm?.get('Comments')?.patchValue(commentsData);
        this.memberRelationsForm?.updateValueAndValidity();
        this.memberRelationsForm?.get('Comments')?.markAsDirty();
      });
  }

  /** Default the collections the API may omit, and normalise undefined members to null so patchValue clears
   * rather than skips them.
   */
  private setMemberRelations(): void {
    this.memberRelationsModel = this.memberRelationsEvent;
    this.memberRelationsModel.EventTypes = this.memberRelationsModel.EventTypes ?? [];
    this.memberRelationsModel.AttributionDepartments = this.memberRelationsModel.AttributionDepartments ?? [];
    this.memberRelationsModel.AttributionAgencies = this.memberRelationsModel.AttributionAgencies ?? [];
    this.memberRelationsModel.AttributionProviders = this.memberRelationsModel.AttributionProviders ?? [];
    this.memberRelationsModel.DepartmentReferrals = this.memberRelationsModel.DepartmentReferrals ?? [];
    this.memberRelationsModel.AgencyReferrals = this.memberRelationsModel.AgencyReferrals ?? [];
    this.memberRelationsModel.ProviderReferrals = this.memberRelationsModel.ProviderReferrals ?? [];

    for (const tab of this.referralTabs) {
      const rows = this.memberRelationsModel[tab.arrayName] as Record<string, unknown>[];
      for (const row of rows) {
        if (row[tab.keyFieldName] === undefined) {
          row[tab.keyFieldName] = { ...this.emptyDictEntry };
        }
        if (row[tab.fieldNames.disposition] === undefined) {
          row[tab.fieldNames.disposition] = { ...this.emptyDictEntry };
        }
        for (const name of [
          tab.fieldNames.person,
          tab.fieldNames.dateReferred,
          tab.fieldNames.reason,
          tab.fieldNames.dateResponseExpected,
          tab.fieldNames.dateResponseReceived,
          tab.fieldNames.action,
          tab.fieldNames.comments,
        ]) {
          if (row[name] === undefined) {
            row[name] = null;
          }
        }
      }
    }
  }

  /** AB#1778958: a Member Relations event is new until it has an OID (a blank New Event may carry OID 0 or none). */
  protected override isNewAccessLogRecord(theData: MemberRelationsEvent): boolean {
    return !(theData?.OID > 0);
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField() {
    this.setUserTabProfile();
    this.setInquiryMode(
      this.memberRelationsEvent,
      'MRELI',
      'MRELE',
      this.memberRelationsForm,
      'Member Relations - Read-Only'
      // No dependant-grid re-enable list: every collection on this form is either a cm-dictionarymultr (which
      // takes its own [disabled] input, like patient-relations' Parameters axis) or a referral grid that is
      // read-only in inquiry mode.
    );
  }

  /** afterUserFieldsLoaded is the base class's post-load hook - it fires once the extended screen has reported
   * loaded and the application variables have been resolved, which is why the loaded data is pushed into the form
   * from here rather than straight out of the GET.
   */
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.setMemberRelations();
    this.isDataLoaded = true;

    // EventTypes needs no grow-loop: cm-dictionarymultr builds its own rows from [parentArray] and re-registers the
    // FormArray under fgName, exactly as patient-relations does for PatientRelationsParameters.

    // Grow each referral array to match the loaded rows.
    for (const tab of this.referralTabs) {
      const fa = this.memberRelationsForm.get(tab.arrayName) as UntypedFormArray;
      const rows = this.memberRelationsEvent[tab.arrayName] as unknown[];
      if (rows?.length) {
        this.clearEmptyRows(fa);
        // FieldID is stamped from the row's position: cm-app-grid's dataKey is 'value.FieldID', so a loaded row
        // needs one before the grid can expand it.  isNew stays false - a loaded row titles its expansion
        // "Edit entry", not "Add new entry".
        rows.forEach(() => fa.push(this.buildReferralGroup(tab, fa.length)));
      }
    }

    // After rows are pushed, force each cm-app-grid tab to re-honour its stored expanded row.
    // The grid's ngOnChanges runs the rowExpand call 100 ms after each input change, but the
    // [expandedRowIndex] binding points at a slot in referralsExpandedRows.  When data is restored
    // from session storage (pill restore), the slot is populated in initializePageTracking BEFORE
    // the FormArray gets its rows - so ngOnChanges fires against an empty grid and rowExpand finds
    // nothing to expand.  Replacing the slot with a fresh copy of the same value after the rows
    // exist gives Angular a new object reference to detect, triggering ngOnChanges on the grid
    // at the point the rows are actually there to be expanded.  This only matters on a pill restore
    // (Status true), but spreading unconditionally is harmless.
    //
    // Single spread: collect all refreshed entries first, then write once.
    // The old per-iteration spread replaced the entire referralsExpandedRows object on every pass,
    // giving the Department tab's entry N new references (one per loop iteration).  Angular fired
    // ngOnChanges N times on the Department grid, re-initialising cm-comment each time and causing
    // it to load stale OldComment session entries — producing a spurious "Add Comment" label on
    // pill restore.
    const refreshed: Record<string, expandRowDetail> = {};
    for (const tab of this.gridReferralTabs) {
      const stored = this.referralsExpandedRows[tab.arrayName];
      if (stored) {
        refreshed[tab.arrayName] = { ...stored };
      }
    }
    this.referralsExpandedRows = { ...this.referralsExpandedRows, ...refreshed };

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { documentList, ...eventCopy } = this.memberRelationsEvent as MemberRelationsEvent & {
      documentList?: unknown;
    };
    this.memberRelationsForm.patchValue(eventCopy);

    // The Event Number is server-allocated and read-only once the episode exists, but it must still reach the
    // save payload - buildMemberRelations() uses getRawValue() for exactly this reason (CF-018).
    if (this.memberRelationsEvent.OID) {
      this.memberRelationsForm.get('EventNo').disable();
    }

    this.setFormStatus();

    // Re-mark the restored row's controls touched when the user had already interacted with it before leaving -
    // buildReferralGroup() above rebuilds every row pristine, and setFormStatus() just above unconditionally
    // marks the whole form untouched when it is not dirty, so this has to run after it or it would be wiped
    // straight back out. An already-flagged inline error (e.g. "~^\" in Person For, or an invalid date) silently
    // stopped showing even though the still-invalid value itself round-tripped correctly -
    // referrals-grid.component.ts's hasError() gates on touched/dirty/submittedInvalid.
    for (const tab of this.gridReferralTabs) {
      const rowIndex = this.referralsExpandedRows[tab.arrayName]?.ID ?? -1;
      if (this.referralsTouchedRows[tab.arrayName] && rowIndex >= 0) {
        this.referralsArray(tab.arrayName)?.at?.(rowIndex)?.markAllAsTouched();
      }
    }

    // when the Event Number changes, call the async validation routine.
    this.eventNoSubscription = this.memberRelationsForm.get('EventNo').valueChanges.subscribe((val: string) => {
      if (this.eventNoCached !== val) {
        if (val === '') {
          this.duplicateEventNo = false;
          this.memberRelationsForm.get('EventNo').setErrors(null);
          this.eventNoCached = val;
        } else {
          this.eventNoCached = val;
          this.isEventNumberDuplicated();
        }
      }
    });

    // Access on load for an existing event. AB#1778958: a brand-new event writes no row on open (and none on Cancel);
    // its first save writes the Create - see isNewAccessLogRecord.
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.memberRelationsEvent);
    }
  }

  /** setUserTabProfile determines which tabs are read-only from the user's privacy profile settings.
   * MemberRel has no per-tab function codes of its own in legacy, so access is decided by the form's own entry /
   * inquiry codes; a user with neither has already been stopped by FeatureAccessGuard.
   */
  setUserTabProfile() {
    // No formTabs guard here (patient-relations has one): formTabs is the ngx-bootstrap tabset ViewChild, and this
    // form renders sympl-tabs, so it is permanently undefined - guarding on it would skip the read-only flags
    // outright.  Nothing below touches the tabset either: every isTabReadOnly() call passes an empty tabHeader, so
    // removeTab() (the one path that needs formTabs) is never reached.
    const mUser = this.authenticationService.getUser();
    if (mUser?.AuthFunctionsObj) {
      const readOnly = this.isTabReadOnly(mUser, '', 'MRELE', 'MRELI');
      this.disableGeneralForm = readOnly;
      this.disableAttributionForm = readOnly;
      this.disableReferralsForm = readOnly;
      this.disableCommentsForm = readOnly;
      // User Fields shares the form's own codes.  Patient Relations has dedicated PEFU/PITU tab codes for its
      // extended screen; MemberRel has no equivalent pair in legacy, so the tab follows MRELE/MRELI like the rest
      // of the form rather than being gated on a code that does not exist.
      this.disableUserFieldsForm = readOnly;
    }
  }

  /** setFormStatus - Used to set form clean or dirty programmatically */
  setFormStatus() {
    if (this.isDirty) {
      this.memberRelationsForm.markAsTouched();
      this.memberRelationsForm.markAsDirty();
    } else {
      this.memberRelationsForm.markAsUntouched();
      this.memberRelationsForm.markAsPristine();
    }
  }

  /** Save Member Relations.  There is no SaveOnly flag (D-10) - MemberRelSet(obj, SessionID) takes none.
   * The extended screen (User Fields) is validated here and posted alongside the event, mirroring legacy
   * Registration/MemberRel.vb:2463 (UserFieldsValidate before the payload is assembled).  The pre-check below is
   * the one case where the save is abandoned outright: a mandatory User Field is empty but the tab has never been
   * rendered, so its controls do not exist and updateFormValidity() cannot see them - the only honest response is
   * to render the tab and let the user see the error.
   */
  public async saveForm(saveAndClose: boolean = false) {
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (
      this.memberRelationsForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave(MemberRelationsTabs);
      return;
    }
    this.isInvalidUF = false;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);

    // Clear invalid tabs and fields prior to save attempt
    this.invalidTabAndFields.clear();

    this.buildMemberRelations();

    // Must recurse through all entries in form to individually update validity before saving, otherwise a control
    // that has never been touched still reports valid.
    updateFormValidity(this.memberRelationsForm);

    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;

    // The Comments sidebar has no tab of its own (D-15), so its invalid state has to be recorded explicitly under
    // a key with no matching tab icon - the same 'Comments' key Discharge Planning's saveForm() records under for
    // DischargePlanningComments - so invalidTabAndFields.size still trips the "Cannot Save Form" toast without
    // putting a spurious alert-triangle on an unrelated tab.
    if (this.memberRelationsForm.get('Comments')?.invalid) {
      this.addInvalidTab('Comments');
    }

    // If the User Fields tab is read-only there is nothing of ours to validate on it.  The `this.child` guard is
    // load-bearing here and is not in patient-relations: an episode whose ExtScreenID is empty renders no
    // cm-tab-user-fields at all, so an unguarded `!this.child?.theForm?.valid` would read as invalid and block
    // every save on a form that simply has no extended screen.
    let userFieldsValid = true;
    if (this.child && !this.disableUserFieldsForm) {
      const userFieldRulesPassed = await this.child.processOnSaveRules();
      if (!this.child.theForm?.valid || !userFieldRulesPassed) {
        userFieldsValid = false;
        this.documentGenerateSelectied = null;
      }
    }
    // setValue rules have to run even when the tab was never opened, or a rule-computed User Field would be saved
    // blank (legacy runs them from UserFieldsSetUp regardless of tab visibility).
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.memberRelationsForm);
    }

    this.loaderService.isLoading
      .pipe(
        filter((loading: boolean) => !loading),
        take(1),
        mergeMap(() => {
          if (this.memberRelationsForm.valid && userFieldsValid && !hasDocumentCommentError) {
            this.submittedInvalid = false;
            this.stripSecureCommentMarkers();
            // Re-check the Event Number immediately before saving - two sessions can allocate concurrently.
            return this.memberRelationsService.isEventNoUnique(
              this.episodeOID,
              this.memberRelationsForm.get('EventNo')?.value as string
            );
          }
          this.processInvalidSave(MemberRelationsTabs);
          this.documentGenerateSelectied = null;
          return EMPTY;
        }),
        tap((res: boolean) => {
          this.duplicateEventNo = !res;
          this.memberRelationsForm.get('EventNo').updateValueAndValidity();
          if (!this.duplicateEventNo) {
            this.finishSave(saveAndClose);
          } else {
            this.documentGenerateSelectied = null;
            this.processInvalidSave(MemberRelationsTabs);
          }
        })
      )
      .subscribe();
    setTimeout(() => (this.saveClicked = false), 3500);
  }

  /** after the Event Number is validated, continue the save. */
  finishSave(saveAndClose: boolean = false) {
    // The audit-log decision has to be made against the OID as loaded, before the save overwrites it.
    const wasNew = this.memberRelationsEvent.OID === 0;
    this.memberRelationsEvent.OID = this.episodeOID;
    this.memberRelationsEvent.PatientOID = this.patientOID;
    let saveOnly = !saveAndClose ? 1 : 0;
    if (this.documentGenerateSelectied === 'singleDocument' || this.documentGenerateSelectied === 'groupDocument') {
      saveOnly = 1;
    }
    this.processSessionStorageData();
    this.documentListSave();

    // Read the extended screen back off the child before posting - the User Fields component owns the edited copy,
    // and this.extScreenData still holds the version handed to it at load.
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }

    this.subSink.sink = this.memberRelationsService
      .setMemberRelations(
        this.memberRelationsEvent,
        this.extScreenData?.RootField ? withoutSecureCommentMarkers(this.extScreenData) : null,
        saveOnly
      )
      .subscribe(
        (response) => {
          // MemberRelSet returns the new OID; a negative return is a server-side failure, not a success.
          if (response > 0) {
            this.memberRelationsForm.get('OID')?.setValue(response);
            this.memberRelationsEvent.OID = response;
            this.accessLog.EntryLog = true;
            this.resetIsNewFlags();
            if (this.documentGenerateSelectied !== null) {
              // A first save on a new episode logs Create even when document generation is selected - the
              // Create-vs-Modify decision comes from wasNew, not from which button triggered the save.
              this.logSaveModify(wasNew ? AccessLogAction.Create : AccessLogAction.Modify);
              if (this.documentGenerateSelectied === 'singleDocument') {
                this.generateDocumentsComponent.loadSingleDocument();
              } else if (this.documentGenerateSelectied === 'groupDocument') {
                this.generateDocumentsComponent.loadGroupDocument();
              }
              this.documentGenerateSelectied = null;
              this.rewriteURL(response);
              this.AccessLogSaved = true;
              this.moduleInfo.EpisodeOID = response.toString();
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.memberRelationsForm?.markAsPristine();
              this.child?.theForm?.markAsPristine();
              return;
            }

            this.toastService.successToast();
            this.logSaveModify(wasNew ? AccessLogAction.Create : AccessLogAction.Modify);
            this.AccessLogSaved = true;

            if (saveAndClose) {
              this.onClosePillRemoveDocDetails(this.storageKey);
              this.cleanupPage(this.memberRelationsEvent.LockID);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.rewriteURL(response);
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.memberRelationsForm?.markAsPristine();
              // The User Fields form is a separate FormGroup - leaving it dirty makes the pill report unsaved
              // changes immediately after a successful save.
              this.child?.theForm?.markAsPristine();
            }
          } else {
            this.toastService.ErrorToast();
            this.documentGenerateSelectied = null;
          }
        },
        () => this.toastService.ErrorToast()
      );
  }

  /** Posts the Create/Modify audit entry directly, mirroring Medical History's logSaveModify(): posted straight to
   * addAuditLog rather than routed through the shared accessLogAdd()/setAccessLogAction() (AccessLogID) path that
   * the Access-on-load call uses. A Create entry has no existing record to identify yet, so unlike Modify it is
   * posted without an OID.
   */
  private logSaveModify(action: AccessLogAction): void {
    this.accessLog.Action = action;
    this.accessLog.DataSaved = true;
    this.accessLog.OID = this.theData?.OID ?? null;
    // AB#1778958: its own entry row, open until the page closes (closed with the page's other rows). Not on subSink -
    // Save & Close's teardown would cancel it.
    this.postSaveAccessRow(this.accessLog).subscribe({ error: () => undefined });
  }

  /** Secure comments arrive prefixed with charCode 4; that marker must not be persisted. */
  private stripSecureCommentMarkers(): void {
    const strip = (value: string): string => (value?.charCodeAt(0) === 4 ? value.substr(1) : value);

    this.memberRelationsEvent.Comments = strip(this.memberRelationsEvent.Comments);
    for (const tab of this.referralTabs) {
      const rows = (this.memberRelationsEvent[tab.arrayName] ?? []) as Record<string, string>[];
      for (const row of rows) {
        row[tab.fieldNames.reason] = strip(row[tab.fieldNames.reason]);
        row[tab.fieldNames.comments] = strip(row[tab.fieldNames.comments]);
      }
    }
  }

  /** Build the event object that gets posted.
   * getRawValue() rather than value: the Event Number is disabled on an existing episode and would otherwise be
   * dropped from the payload, blanking it in the legacy client (CF-018).  Spreading the form value over the
   * loaded event also keeps the passthrough members (ExtScreenID, LockID, LastUpdate) intact - ExtScreenID is
   * never edited here, it is the key the extended screen was fetched with and is echoed straight back on save
   * (legacy Registration/MemberRel.vb:2469).
   */
  private buildMemberRelations(): void {
    if (!this.isInquiryMode) {
      const memberRelations = this.memberRelationsForm.getRawValue() as Record<string, unknown>;
      // documentList is a UI-only control on the same form group.
      delete memberRelations.documentList;
      this.memberRelationsEvent = { ...this.memberRelationsEvent, ...memberRelations };
      this.cleanUpForm();
    }
  }

  /** cm-app-grid's row-detail header reads `isNew` off each row's own FormGroup to pick "Add ..." vs. "Edit ..."
   * (grid.component.html:263-273). Once a referral row has been durably saved it must read "Edit ...", matching
   * AvoidableDeniedComponent.isNewValueUpdate() (avoidable-denied.component.ts:995-1009) - AB#1743521.
   *
   * A row an "Add" was opened for but left blank never actually persists - cleanUpForm() drops it from the
   * payload as empty (isEmpty() already special-cases FieldID/isNew, so it reads the row's real fields only) -
   * so it stays a fresh "Add ..." row rather than flipping to "Edit ..." for a save that never happened to it.
   */
  private resetIsNewFlags(): void {
    for (const tab of this.referralTabs) {
      this.referralsArray(tab.arrayName)?.controls.forEach((row) => {
        if (!this.isEmpty(row.value)) {
          row.get('isNew')?.setValue(false, { emitEvent: false });
        }
      });
    }
  }

  /** clean up data from the form - drop wholly empty rows the blank placeholder rows leave behind. */
  protected cleanUpForm(): void {
    this.clearEmpty(this.memberRelationsEvent.EventTypes);
    this.clearEmpty(this.memberRelationsEvent.AttributionDepartments);
    this.clearEmpty(this.memberRelationsEvent.AttributionAgencies);
    this.clearEmpty(this.memberRelationsEvent.AttributionProviders);
    for (const tab of this.referralTabs) {
      this.memberRelationsEvent[tab.arrayName] = ((this.memberRelationsEvent[tab.arrayName] ?? []) as unknown[])
        .filter((row) => !this.isEmpty(row))
        // FieldID / isNew are cm-app-grid's row-identity controls, not members of
        // ServerClasses.MemberRelations_*Referrals - they are dropped before the payload leaves.
        .map((row) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { FieldID, isNew, ...persisted } = row as Record<string, unknown>;
          return persisted;
        });
    }
  }

  /** Remove the single blank placeholder row an array starts with, so loaded data does not sit under an empty row. */
  private clearEmptyRows(fa: UntypedFormArray): void {
    while (fa.length > 0) {
      fa.removeAt(0);
    }
  }

  // NOTE: no loadLocalDictionaries() on this form.  Every dictionary it uses is fetched by the control itself from
  // its `dictionary` input - Event Types by cm-dictionarymultr (MemRelEventType), the three attribution axes the
  // same way, and the referral tabs' key column and Disposition by cm-dictionary (the MemberRelations branches of
  // cm-tab-referrals use cm-dictionary, not the cm-dictionarylocal + [dictdata] pair the other modes use).

  protected getTabReferences(): { ByField; ByTab? } {
    return GetMemberRelationsTabReference();
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @param parameters - JSON object of parameters from the URL.
   */
  initializePageTracking(parameters) {
    const componentKey = parameters.FunctionCode + '|' + parameters.PatientOID + '|' + parameters.EpisodeOID;

    const route = '/registration/member-relations/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Member Relations - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.patientOID = storedData.patientOID;
        this.episodeOID = storedData.episodeOID;
        this.memberRelationsEvent = storedData.memberRelations;
        this.theData = storedData.memberRelations;
        this.secureOverride = storedData.secureOverride;
        this.secureComments = storedData.secureComments;
        this.secureDeptReason = storedData.secureDeptReason;
        this.secureDeptComments = storedData.secureDeptComments;
        this.secureAgencyReason = storedData.secureAgencyReason;
        this.secureAgencyComments = storedData.secureAgencyComments;
        this.secureProvReason = storedData.secureProvReason;
        this.secureProvComments = storedData.secureProvComments;
        this.submittedInvalid = storedData.submittedInvalid;
        this.AccessLogID = storedData.accessLogID;
        // Per-tab expanded row for the cm-app-grid referral tabs.  Defaulted per tab rather than wholesale, so a
        // pill written before Agency or Provider moved onto cm-app-grid still restores the tabs that were already
        // there - the loop now covers all three, so Provider's row is restored with no member of its own.
        for (const tab of this.gridReferralTabs) {
          this.referralsExpandedRows[tab.arrayName] = storedData.referralsExpandedRows?.[tab.arrayName] ?? {
            ID: -1,
            Status: false,
          };
          this.referralsTouchedRows[tab.arrayName] = storedData.referralsTouchedRows?.[tab.arrayName] ?? false;
        }
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        // The GET is not re-issued on a pill restore, so the extended screen and its mandatory-field verdicts have
        // to come back out of storage or unsaved User Field edits are silently lost.
        this.selectedTab = storedData.selectedTab;
        this.selectedTabIndex = storedData.selectedTabIndex || 1;
        this.extScreenData = storedData.extScreenData ?? {};
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        this.sidebarEnabled = storedData?.commentSidebarState ?? false;
        this.isDocumentSidebarEnabled = storedData?.documentSidebarState ?? false;
        this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
        if (this.isInvalidDocSidebar || this.isDocumentSidebarEnabled) {
          this.sidebarCommentService.setDocumentSidebarStatus(true);
          this.isDoclistOpen = true;
        }
        let desc = '';
        this.patient = storedData.patient;
        if (this.patient) {
          this.patientService.setPatient(this.patient);
          if (this.patient.Info?.Name) {
            desc += this.patient.Info.Name.replace(',', ', ');
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        this.storedRenderedUf = storedData.userfieldsClicked;
        // member-relations calls setActiveTab() at 100 ms in ngAfterViewInit, which .click()s the stored
        // sympl-tab button and fires selectedTabWithInfo → loadUFOnSelect.  If UF was rendered before,
        // set renderedUF=true now so loadUFOnSelect's if (!renderedUF) branch does not run buildMemberRelations()
        // on an empty form — it falls through to the else-if branch instead, which emits .next(true) safely.
        if (this.storedRenderedUf) {
          this.renderedUF = true;
        }
        setTimeout(() => {
          this.assignFields(fromStorage);
        }, 10); // allow isLoading to propagate down.
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.patientOID = parseInt(parameters.PatientOID);
      this.episodeOID = parseInt(parameters.EpisodeOID);
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.memberRelationsForm, this.memberRelationsEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  protected getDataToStore() {
    this.buildMemberRelations();
    // buildMemberRelations() -> cleanUpForm() drops any referral row isEmpty() considers blank - correct for the
    // save payload (legacy never posts an unpicked row), but wrong for a session snapshot: a row the user just
    // opened via "Add Department" / "Add agency" / "Add provider" and hasn't populated yet is empty by that same
    // check, so it - and the expanded-row state pointing at its position - silently disappeared on a pill/tab
    // navigate-away-and-back. Restore each cm-app-grid referral tab's array to the form's raw, unfiltered rows so
    // an in-progress draft row round-trips through storage like any other row.
    for (const tab of this.gridReferralTabs) {
      this.memberRelationsEvent[tab.arrayName] = this.referralsArray(tab.arrayName)?.getRawValue() ?? [];
      // Capture whether the currently-expanded row was touched, before afterUserFieldsLoaded() rebuilds it pristine
      // on the way back in - see referralsTouchedRows above for why this has to round-trip separately from the
      // row's value.
      const expandedID = this.referralsExpandedRows[tab.arrayName]?.ID ?? -1;
      this.referralsTouchedRows[tab.arrayName] =
        expandedID >= 0 && !!this.referralsArray(tab.arrayName)?.at?.(expandedID)?.touched;
    }
    // The child owns the live copy of the extended screen once the tab has rendered.
    if (this.child) {
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({ isDirty: this.memberRelationsForm.dirty });
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      memberRelations: this.memberRelationsEvent,
      secureOverride: this.secureOverride,
      secureComments: this.secureComments,
      secureDeptReason: this.secureDeptReason,
      secureDeptComments: this.secureDeptComments,
      secureAgencyReason: this.secureAgencyReason,
      secureAgencyComments: this.secureAgencyComments,
      secureProvReason: this.secureProvReason,
      secureProvComments: this.secureProvComments,
      isDirty: this.memberRelationsForm.dirty,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      referralsExpandedRows: this.referralsExpandedRows,
      referralsTouchedRows: this.referralsTouchedRows,
      invalidTabAndFields: this.invalidTabAndFields,
      commentSidebarState: this.lastCommentStatus,
      documentSidebarState: this.lastDocumentStatus,
      // selectedTab is captured by the base class's ngOnDestroy off the selected sympl-tab header.
      selectedTab: this.selectedTab,
      selectedTabIndex: this.selectedTabIndex,
      extScreenData: this.extScreenData,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      userfieldsClicked: this.renderedUF,
    } as MemberRelationsStorageEntity;
  }

  /** validateTab - Checks the controls on the active tab and makes sure the tab is valid.
   * @return a JSON object or null with the validation error.
   */
  validateTab() {
    return (): { [key: string]: string } | null => {
      if (this.submittedInvalid && this.memberRelationsForm && this.activeTabHeading) {
        const validationFields = this.tabReference?.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (const field of validationFields as string[]) {
            if (!this.memberRelationsForm.controls[field].disabled && !this.memberRelationsForm.controls[field].valid) {
              return { invalidTab: this.activeTabHeading };
            }
          }
          this.invalidTabAndFields.delete(MemberRelationsTabs[this.activeTabHeading]);
        }
      }
      return null;
    };
  }

  /** unsubscribeHandler - unsubscribe the page's own subscriptions on destroy / unload. */
  unsubscribeHandler() {
    super.unsubscribeHandler();
    if (this.eventNoSubscription) {
      this.eventNoSubscription.unsubscribe();
    }
  }

  /** isEventNumberDuplicated is a sync call that updates duplicateEventNo asynchronously. */
  isEventNumberDuplicated() {
    const eventNo = this.memberRelationsForm.get('EventNo').value as string;
    if (eventNo?.length > 0) {
      this.memberRelationsService.isEventNoUnique(this.episodeOID, eventNo).subscribe((res) => {
        this.duplicateEventNo = !res;
        this.memberRelationsForm.get('EventNo').updateValueAndValidity();
      });
    }
  }

  /** eventNumberDuplicate is a validator that checks the local flag set by isEventNumberDuplicated(). */
  eventNumberDuplicate() {
    return (): { [key: string]: string } | null => {
      return this.duplicateEventNo ? { duplicateeventno: 'Event number already assigned.' } : null;
    };
  }

  /** getDefaultMemberRelationsForm - the form model, matching ServerClasses.MemberRelations.
   * ExtScreenID is deliberately absent: it is carried on the event object as passthrough and never edited - the
   * extended screen it keys is edited on the User Fields tab, which owns its own FormGroup (this.child.theForm).
   */
  public getDefaultMemberRelationsForm(): UntypedFormGroup {
    return this.fb.group(
      {
        OID: [''],
        PatientOID: [''],
        // Legacy (Registration/MemberRel.vb datReceived_Validating / datIncidentDate_Validating) validates each
        // date field against the other independently, so each field surfaces its own message: Date Received
        // checks it is not before Event Date, and Event Date checks it is not after Date Received.
        DateReceived: [
          '',
          [
            Validators.required,
            this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date', 'Date Received'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        DateOfEvent: [
          '',
          [
            Validators.required,
            this.customValidators.notAfterOtherDateValidator('DateReceived', 'Date Received', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        TimeOfEvent: ['', this.customValidators.validateTime()],
        EventNo: [
          '',
          {
            validators: [
              Validators.required,
              this.customValidators.noInvalidCacheCharacters(),
              this.eventNumberDuplicate(),
            ],
            updateOn: 'blur',
          },
        ],
        Status: null,
        InfoSource: null,
        PrimaryCareProvider: null,
        PCPNotified: null,
        Liability: null,
        // EventTypes is rendered by cm-dictionarymultr, which owns its own FormArray and re-registers the control
        // by fgName - so it is declared the same way as the attribution axes, not as a hand-built row array.
        EventTypes: [this.fb.array([]), this.customValidators.noDuplicateValidator('EventType')],
        AttributionDepartments: [this.fb.array([]), this.customValidators.noDuplicateValidator('AttDepartment')],
        AttributionAgencies: [this.fb.array([]), this.customValidators.noDuplicateValidator('AttAgency')],
        AttributionProviders: [this.fb.array([]), this.customValidators.noDuplicateValidator('AttProvider')],
        // All three referral tabs are cm-app-grids and start empty - each grid shows its own empty state ("No
        // providers have been added.") and the user adds the first row from the Add button, so no blank placeholder
        // row is seeded on any of them.
        DepartmentReferrals: this.fb.array([]),
        AgencyReferrals: this.fb.array([]),
        ProviderReferrals: this.fb.array([]),
        // The Comments sidebar is the only editing surface for this field (D-15); it still needs the same invalid-
        // character guard every other comment field on the form carries, so Save can be blocked exactly like
        // Discharge Planning's DischargePlanningComments.
        Comments: ['', this.customValidators.noInvalidCacheCharacters()],
        LastUpdate: '',
        UpdateBy: this.emptyDictEntry,
        Extended: this.emptyDictEntry,
      },
      { validator: this.validateTab() }
    );
  }

  /** One referral row for the given tab.  Nine members, matching ServerClasses.MemberRelations_*Referrals.
   *
   * FieldID / isNew are the cm-app-grid row-identity pair (dataKey is 'value.FieldID', and the expansion header
   * picks "Add new entry" vs. "Edit entry" off isNew).  They are added to every tab's row, not just the
   * Department one, so a row shape is a row shape - isEmpty() already skips both keys when it decides whether a
   * row is blank (cm-core/classes/utilities.ts:1335), so they never make an empty row look populated, and
   * cleanUpForm() still drops them from the payload along with the rest of an empty row.
   *
   * @param tab the referral tab this row belongs to
   * @param index the row's FieldID; cm-app-grid allocates the next one for rows it adds
   * @param isNew true for a row the user just added, so the expansion titles itself "Add new entry"
   */
  private buildReferralGroup(tab: MemberRelReferralTab, index?: number, isNew?: boolean): UntypedFormGroup {
    const f = tab.fieldNames;
    const group: Record<string, unknown> = {};
    group.FieldID = [index ?? ''];
    group.isNew = [isNew ?? ''];
    group[tab.keyFieldName] = [this.emptyDictEntry];
    group[f.person] = ['', [this.customValidators.noInvalidCacheCharacters()]];
    group[f.dateReferred] = ['', [this.customValidators.dateSyntaxValidator()]];
    group[f.reason] = [''];
    group[f.dateResponseExpected] = ['', [this.customValidators.dateSyntaxValidator()]];
    group[f.dateResponseReceived] = ['', [this.customValidators.dateSyntaxValidator()]];
    group[f.action] = ['', [this.customValidators.noInvalidCacheCharacters()]];
    group[f.comments] = [''];
    group[f.disposition] = [this.emptyDictEntry];
    return this.fb.group(group);
  }

  /** addNewReferralRow - cm-app-grid does not build rows itself; it announces the request on
   * CmCaseManagementService and the owning form supplies the row (the same handshake Discharge Planning's
   * addNewEntry() implements).  The service is a single shared bus for every cm-app-grid on the page, so the row
   * has to be routed by pTableId - which is each grid's tableParam.id, i.e. the tab's arrayName.  Without that
   * lookup, adding a row on Agency would also push one onto Department.
   */
  private addNewReferralRow(): void {
    this.subSink.sink = this.cmCaseManagementService.getNewRow().subscribe((value: { length: number; pTableId }) => {
      const tab = this.gridReferralTabs.find((t) => t.arrayName === value?.pTableId);
      if (!tab) return;
      this.referralsArray(tab.arrayName)?.push(this.buildReferralGroup(tab, value.length, true));
    });
  }

  /** Persist the expanded row for one cm-app-grid referral tab.  cm-app-grid reports every expand, collapse, sort
   * and delete through this one event; getDataToStore() writes whatever is current in the map.
   */
  public referralsRowExpanded(arrayName: string, expandedRow: expandRowDetail): void {
    if (expandedRow) {
      this.referralsExpandedRows[arrayName] = expandedRow;
    }
  }

  /** The stored expanded row for one cm-app-grid referral tab, for the [expandedRowIndex] binding. */
  public referralsExpandedRow(arrayName: string): expandRowDetail {
    return this.referralsExpandedRows[arrayName] ?? { ID: -1, Status: false };
  }

  /** resetFormArrays - Resets all arrays inside the form when the page is refreshed. */
  protected resetFormArrays() {
    this.memberRelationsForm.setControl('EventTypes', this.fb.array([]));
    this.memberRelationsForm.setControl('AttributionDepartments', this.fb.array([]));
    this.memberRelationsForm.setControl('AttributionAgencies', this.fb.array([]));
    this.memberRelationsForm.setControl('AttributionProviders', this.fb.array([]));
    // The cm-app-grid tabs reset to an empty array (their grids supply rows on demand) - which is now all three.
    // The fixed-row loop below is retained for the convention, not for a current tab: it resets a fixed-row tab to
    // its single blank row and iterates nothing today.
    for (const tab of this.gridReferralTabs) {
      this.memberRelationsForm.setControl(tab.arrayName, this.fb.array([]));
    }
    for (const tab of this.fixedRowReferralTabs) {
      this.memberRelationsForm.setControl(tab.arrayName, this.fb.array([this.buildReferralGroup(tab)]));
    }
  }

  // NOTE: referralsDependentFieldClicked() / isReferralsExpanded() are gone.  They existed only to carry
  // cm-tab-referrals' single twisty-icon expand/collapse flag for Provider Referrals; all three referral tabs are
  // cm-app-grids now and report their expanded row through referralsRowExpanded() instead.

  /** The Reason secure flag for a referral tab. */
  public secureReasonFor(arrayName: string): boolean {
    if (arrayName === 'DepartmentReferrals') return this.secureDeptReason;
    if (arrayName === 'AgencyReferrals') return this.secureAgencyReason;
    return this.secureProvReason;
  }

  /** The Comment secure flag for a referral tab. */
  public secureCommentsFor(arrayName: string): boolean {
    if (arrayName === 'DepartmentReferrals') return this.secureDeptComments;
    if (arrayName === 'AgencyReferrals') return this.secureAgencyComments;
    return this.secureProvComments;
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Registration_MemberRelations');
  }

  /** Document list integration */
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
    const commentsCtrl = this.memberRelationsForm?.get('Comments');
    const docCtrl = this.memberRelationsForm?.get('documentList');

    if (
      (this.sidebarEnabled && commentsCtrl?.enabled && commentsCtrl?.invalid) ||
      (this.isDocumentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      return;
    }

    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.isDocumentSidebarEnabled);
  }

  /** The base class's registerForSidebarDocument() omits episodeOID, documentLength, functionCode and the
   * inquiry flag, all of which this form's document panel needs.
   */
  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.isDocumentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.memberRelationsForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              episodeOID: this.episodeOID,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              nonPatientName: null,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }

  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
      setTimeout(() => {
        if (this.isDoclistOpen) {
          this.sidebarCommentService?.setDocumentSidebarStatus(true);
        }
      });
    });
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  private documentListSave() {
    this.sharedDocumentListSave();
  }

  private processSessionStorageData() {
    this.sharedProcessSessionStorageData();
  }

  /** Validates the form and emits the status to the generate-documents child. */
  validateForm(event: string) {
    this.documentGenerateSelectied = event;
    void this.saveForm();
  }

  /** selectedTabWithInfo is the sympl-tabs selection event (avoidable-denied and support-services-entry wire it the
   * same way).  Alloy reports a 0-based index; selectedTabIndex is kept 1-based so 0 can mean "nothing selected".
   * activeTabHeading is also set here because the base class's validateTab() and the User Fields tab's
   * [tabIsSelected] both key off the heading - ngx-bootstrap's onTabSelect() no longer fires to set it.
   * @param event the sympl-tabs selectedTabWithInfo event, carrying detail.index and detail.name
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public selectedTabWithInfo(event: any) {
    this.selectedTabIndex = (event?.detail?.index as number) + 1;
    this.activeTabHeading = event?.detail?.name as string;
    if (this.activeTabHeading === MemberRelTabHeaders.UserFields) {
      this.loadUFOnSelect(event);
    }
  }

  /** loadUFOnSelect renders the deferred User Fields tab the first time it is selected.
   * buildMemberRelations() runs first so the event object reflects the main form before the extended screen's rules
   * start reading it, and saveOrTabDeferGeneric releases the controls the deferred render was holding back.
   * @param e the tab-selection event; absent on a programmatic call that has nothing to defer on
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public loadUFOnSelect(e?: any) {
    if (e && !this.renderedUF) {
      this.buildMemberRelations();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    } else if (e && this.storedRenderedUf) {
      // Pill restore: UF was already rendered in the previous session. Skip the form snapshot
      // (form hasn't been patched yet when setActiveTab() fires) and signal the UF component
      // to restore from stored data rather than re-run a first-load sequence.
      this.uiControlComponentService.saveOrTabDeferGeneric.next(true);
    }
  }

  /** hasMandatoryField walks the extended screen's field tree looking for an inherently-mandatory field that is
   * still empty.  It reads the raw extScreenData rather than the child's controls on purpose: it has to give an
   * answer for a tab that has never been rendered, which is exactly the case saveForm()'s pre-check guards.
   * Grid fields are special - their data is keyed by the child field IDs, not the Grid's own, so an empty Grid has
   * no rows under any child ID.
   * @param fields the field list to walk (RootField.Fields at the top level)
   * @return true when at least one mandatory field is empty
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public hasMandatoryField(fields: any[]): boolean {
    if (!fields || !Array.isArray(fields)) return false;

    return fields.some((field) => {
      if (field.Mandatory === true) {
        if (field.Type === 'Grid') {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const childFieldIDs: string[] = field.Fields?.map((f) => f.FieldID) || [];
          if (childFieldIDs.length === 0) {
            return true; // a mandatory Grid with no child fields can never be satisfied
          }
          const gridData = this.extScreenData?.Data?.filter((d) => childFieldIDs.includes(d.FieldID));
          if (!gridData || gridData.length === 0) {
            return true;
          }
          const hasAnyData = gridData.some((rowData) => this.hasUserFieldValue(rowData));
          if (!hasAnyData) {
            return true;
          }
          return this.hasMandatoryField(field.Fields);
        }
        const fieldData = this.extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
        if (!fieldData || !this.hasUserFieldValue(fieldData)) {
          return true; // no row at all, or a row whose value is empty
        }
      }

      return Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields);
    });
  }

  /** hasUserFieldValue - true when an extended-screen data row carries a real value.
   * '0' and an object with OID 0 both mean "nothing selected" for the dictionary-backed field types.
   * @param rowData one entry of UserFormForm.Data
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private hasUserFieldValue(rowData: any): boolean {
    const value = rowData?.DisplayValue || rowData?.LogicalValue;
    return !!value && value !== '' && value !== '0' && !(typeof value === 'object' && value.OID === 0);
  }

  /** navigateToUserFieldsTab clicks over to the User Fields tab and marks it invalid, so the save that was
   * abandoned surfaces where the problem is.  Unlike the ngx-bootstrap version this goes through the base class's
   * selectTab(), whose Alloy branch clicks the sympl-tabs header button - a sympl-tab has no `active` property to
   * set.  The tab index is the enum value, which is why UserFields has to stay last in MemberRelationsTabs.
   */
  private navigateToUserFieldsTab(): void {
    this.selectTab(MemberRelationsTabs.UserFields);
    this.selectedTabIndex = MemberRelationsTabs.UserFields + 1;
    this.activeTabHeading = MemberRelTabHeaders.UserFields;
    this.invalidTabAndFields.set(MemberRelationsTabs.UserFields.toString(), new Set(['UserFields']));
    if (!this.renderedUF) {
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    }
  }

  /** updateMandatoryFlags re-asks the rules engine whether an OnLoadChange rule has made a User Field mandatory.
   * This is the rule-driven half of the check; hasMandatoryField() covers the inherently-mandatory half.  Only
   * meaningful once the child exists - before that there are no rule-affected controls to inspect.
   */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        this.child.userFieldsData(),
        this.memberRelationsForm
      );
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }
}
