import { HttpErrorResponse } from '@angular/common/http';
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
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  MidasFunctions,
  MultipleDictLookupResults,
  PatientRelationsOutcome,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { EMPTY, Observable, of } from 'rxjs';
import { filter, map, mergeMap, switchMap, take, tap } from 'rxjs/operators';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { updateFormValidity, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { NonPatientDeleteModules, PatientRelationsStorageEntity, TabHeaders } from 'src/cm-model/patient-relations';
import { GetPatientRelationsTabReference, PatientRelationsEvent, PatientRelationsTabs } from 'src/cm-model/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Location } from '@angular/common';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { PatientRelationsService } from 'src/cm-services/risk-mgmt/patient-relations.service';

import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { getTabHeading } from 'src/cm-core/classes/tab-heading';

/** component declaration for the Patient Relations component */
@Component({
  standalone: false,
  selector: 'cm-risk-mgmt-patient-relations',
  templateUrl: './patient-relations.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./patient-relations.component.scss'],
})

/** Export class for Patient Relations */
export class PatientRelationsComponent
  extends ModuleComponent<PatientRelationsEvent, PatientRelationsStorageEntity>
  implements OnInit, AfterViewInit, DoCheck, OnDestroy
{
  /**Generate Document button related  */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  moduleInfo: ModuleInfo;
  documentGenerateSelectied: string = null;
  /**End */
  functionCodeDocumentList: MidasFunctions;
  /** Patient Relations Model */
  patientRelationsModel: PatientRelationsEvent;
  /** Patient Relations Form */
  patientRelationsForm = this.getDefaultPatientRelationsForm();
  /** Patient Relations */
  patientRelationsEvent: PatientRelationsEvent;
  /** Dispositions array */
  dispositions: DictLookupAndLookupResults;
  /** Departments array */
  departments: DictLookupAndLookupResults;
  /** Locations array */
  locations: DictLookupAndLookupResults;
  /** PatientRelationsEventTypes array which contains the local dictionary for event types. */
  patientRelationsEventTypes: DictLookupAndLookupResults;
  /** Event Number Validation Subscription */
  eventNoSubscription;
  /** Referral Modal Subscription */
  referralSubscription;
  /** duplicateEventNo is true if the current EventNo is a duplicate. */
  duplicateEventNo = false;
  /** Flag that indicates whether Abstracts are secure */
  secureAbstract = false;
  /** Flag that indicates whether Referral Reasons are secure */
  secureReason = false;
  /** Flag that indicates whether Interview Notes are secure */
  secureNotes = false;
  /** Event Number Cached is set to be able to invalidate false value changes on the Event number. */
  eventNoCached = '';
  /** Used to disable outcomes form by user permissions. */
  disableOutcomesForm = false;
  /** Used to disable witness form by user permissions. */
  disableInterviewsForm = false;
  /** Used to disable attribution form by user permissions. */
  disableAttributionForm = false;
  /** Used to disable referrals form by user permissions. */
  disableReferralsForm = false;
  /** Used to disable gemeral form by user permissions. */
  disableGeneralForm = false;
  /** Used to make Facility Field read only when not a new non-patient */
  disableFacilityField = true;
  /** Used to disable comments form by user permissions. */
  disableCommentsForm = false;
  /** Used to disable nonpatient form by user permissions. */
  disableNonpatientForm = false;
  /** Used to disable nonpatient form by user permissions. */
  disableUserFieldsForm = false;
  /** Non Patient Parameter from router request */
  nonPatientNameParam = null as string;
  saveOnly: number = 0;
  /** Tab const length of risk event form */
  TAB_LENGTH = 8;
  /** information about dependant grids for this form */
  gridData = [{ grid: 'Types' }];

  hideNonPatientTab: boolean = false;

  afterViewInitPassed: boolean = false;

  /**View More Less Button Status for general button */
  public generalTabBtnClicked = false;
  /**View More Less Button Status for referrals button */
  public referralsTabBtnClicked = false;
  /**View More Less Button Status for inteviews button */
  public interviewsTabBtnClicked = false;
  /** Referrals tab expand/collapse toggle */
  public isReferralsDependentFieldExpanded = true;
  /** Interviews tab expand/collapse toggle */
  public isInterviewsDependentFieldExpanded = true;

  public sidebarEnabled: boolean = false;
  private hasOldComments: boolean = false;
  public lastCommentStatus: boolean = false;
  public isDocumentSidebarEnabled: boolean = false;
  public isPatientDataLoaded: boolean = false;
  public lastDocumentStatus: boolean = false;
  /** Dcoument list  */

  documentLength: number = 0;
  public valueData: ReporTrackDocumentListQuery;
  documentList: FormGroup = this.fb.group({});
  theDocumentData: ReporTrackDocumentListItem[] = [];
  storageKey: string;
  countEffect: EffectRef;
  public isDoclistOpen: boolean = false;

  renderedUF: boolean = false;
  hasMandatory: boolean;
  isInvalidUF: boolean = false;
  hasMandatoryUserFields: boolean;
  isInvalidDocSidebar: boolean = false;
  private commonProperties = inject(CommonPropertiesService);
  public enableDocumentList: boolean = true;
  /** Constructor for current instance
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param riskEventService is the risk event service
   * @param patientRelationsService is the patient relations service
   * @param router is the Router
   * @param route is the activated route
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the locking service.
   * @param helpService is the instance of Help Service.
   * @param fieldRulesService is the instance of FieldRulesService
   */
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private riskEventService: RiskEventService,
    private patientRelationsService: PatientRelationsService,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    private dictionaryService: DictionaryService,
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
    private cdRef: ChangeDetectorRef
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
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientOID = Number(this.route.snapshot.paramMap.get('PatientOID'));
    this.encounterOID = Number(this.route.snapshot.paramMap.get('EncounterOID'));
    this.coreService.setCommonCodes(this.functionCode, this.episodeOID, this.patientOID, this.encounterOID);
    this.uiControlComponentService.GenericUF.next(true);
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.saveClicked = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);
    this.episodeOID = Number(this.route.snapshot.paramMap.get('EpisodeOID'));
    this.patientRelationsForm = this.getDefaultPatientRelationsForm();
    this.patientRelationsModel = {};
    this.loadLocalDictionaries();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      NonPatientNameParam: this.route.snapshot.paramMap.get('NonPatientName'),
    });
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.episodeOID}`;
    if (!this.patientRelationsForm.get('documentList')) {
      this.patientRelationsForm.addControl('documentList', this.fb.array([]));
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
        NonPatientName: this.nonPatientNameParam !== '0' ? this.nonPatientNameParam : null,
        FocusOID: null,
      };
      this.countOfList(this.valueData);
    }
    window.addEventListener('storage', this.storageListener);

    if (!this.patientRelationsForm.get('documentList')) {
      this.patientRelationsForm.addControl('documentList', this.fb.array([]));
    }

    // Get event information
    // Patient should be gathered by intializePageTracking.
    if (!this.patient && this.patientOID !== 0) {
      // Make sure patient setting is valid by clearing existing patient.
      this.patientService.clearPatient();
      this.getPatientFromDB();
    }

    if (!this.patientRelationsEvent) {
      this.getPatientRelationsFromDB();
    }

    this.getSecureComments();
    this.tabHeader = TabHeaders;
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      PermissionCode: this.functionCode === 'PRI' ? 'PRIDOC' : 'PREDOC',
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
    //enable document list based on permission
    if (this.moduleInfo?.PermissionCode) {
      let midasUser = this.commonProperties.getMidasUser();
      this.enableDocumentList = midasUser?.AuthFunctions?.some(
        (authFunctions) => authFunctions.FuncCode === this.moduleInfo.PermissionCode
      );
    }
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    this.removeNonPatientTab();
    super.ngAfterViewInit(this.patientRelationsForm, this.patientRelationsEvent);
    this.afterViewInitPassed = true;
    setTimeout(() => {
      this.registerForSidebarComments();
      this.registerForSidebarDocument();
      this.sidebarCommentService?.setDocumentSidebarStatus(false);
    });

    if (this.sidebarEnabled) {
      this.sidebarCommentService?.setCommentSidebarStatus(false);
      setTimeout(() => {
        this.sidebarCommentService?.setCommentSidebarStatus(true);
        this.patientRelationsForm?.get('_Abstract')?.setValue(this.patientRelationsEvent?._Abstract);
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
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    this.formValueChangeSubscription.forEach((sub) => sub?.unsubscribe());
    this.formValueChangeSubscription = [];
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.patientRelationsForm.dirty) {
      this.openItemsService.setItemIsDirty(this.footerItemIndex, this.patientRelationsForm.dirty);
    }
    this.openItemsService.handleDirtyStatus(this.child, this.footerItemIndex);
  }

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  getPatientFromDB() {
    return this.patientService.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response) => {
        this.patient = response;
        this.patient.Info.EpisodeOID = Number(this.episodeOID);
        this.patientService.setPatient(this.patient);
        this.hideNonPatientTab = true;
        this.removeNonPatientTab();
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

  /** gets secure comments. */
  getSecureComments() {
    this.secureOverride = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService.getSecureComment('PATIENTRELATIONS.ABSTRACT').subscribe(
      (response) => {
        this.secureAbstract = response.Secured;
      },
      (err) => console.log(err)
    );
    this.subSink.sink = this.coreService.getSecureComment('PATIENTRELATIONS_REFERRALS.COMMENTS').subscribe(
      (response) => {
        this.secureComments = response.Secured;
      },
      (err) => console.log(err)
    );
    this.subSink.sink = this.coreService.getSecureComment('PATIENTRELATIONS_REFERRALS.REASON').subscribe(
      (response) => {
        this.secureReason = response.Secured;
      },
      (err) => console.log(err)
    );
    this.subSink.sink = this.coreService.getSecureComment('PATIENTRELATIONS_INTERVIEWS.INTERVIEWNOTES').subscribe(
      (response) => {
        this.secureNotes = response.Secured;
      },
      (err) => console.log(err)
    );
  }

  /** Get Patient Relations from Database */
  getPatientRelationsFromDB() {
    this.subSink.sink = this.patientRelationsService
      .getPatientRelations(this.encounterOID, this.episodeOID, this.functionCode, this.nonPatientNameParam || '0')
      .subscribe(
        (response) => {
          this.patientRelationsEvent = response.Data;
          this.theData = this.patientRelationsEvent;
          this.patientRelationsEvent.ExtScreen = response.ExtScreenData;
          this.extScreenData = response.ExtScreenData;
          if (this.theData?._Abstract) this.hasOldComments = true;
          this.assignFields();
        },
        (err) => this.handleCriticalError('load', err)
      );
  }
  private rewriteURL(episodeOID: number) {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;
    this.episodeOID = episodeOID;

    segments[segments.length - 2].path = episodeOID?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID + '|' + episodeOID + '|' + 0;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  toggleCommentSidebar() {
    const docCtrl = this.patientRelationsForm?.get('documentList');
    const abstractCtrl = this.patientRelationsForm?.get('_Abstract');

    if (
      (this.isDocumentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid) ||
      (this.sidebarEnabled && abstractCtrl?.enabled && abstractCtrl?.invalid)
    ) {
      return;
    }
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.patientRelationsForm?.get('_Abstract')?.valid) ||
      this.isInquiryMode
    ) {
      if (this.isDocumentSidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(false);
        this.isDocumentSidebarEnabled = false;
      }
      this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
    }
  }

  public registerForSidebarComments() {
    if (this.patientRelationsForm?.get('_Abstract').value) this.hasOldComments = true;
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              isSecure: this.secureAbstract,
              commentsData: this.patientRelationsForm?.get('_Abstract').value,
              overrideSecure: this.secureOverride,
              id: 'sidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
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
        this.patientRelationsForm?.get('_Abstract')?.patchValue(commentsData);
        this.patientRelationsForm?.updateValueAndValidity();
        this.patientRelationsForm?.get('_Abstract')?.markAsDirty();
      });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hasMandatoryField(fields: any[]): boolean {
    if (!fields || !Array.isArray(fields)) return false;

    return fields.some((field) => {
      // Check if this field is mandatory and empty
      if (field.Mandatory === true) {
        if (field.Type === 'Grid') {
          // For mandatory Grids, check if the Grid has any rows with data
          // Grid data is stored with child field IDs, not the parent Grid ID
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          const childFieldIDs = field.Fields?.map((f) => f.FieldID) || [];

          if (childFieldIDs.length === 0) {
            // Grid has no child fields defined
            return true;
          }

          // Get all data entries for any of the child fields
          const gridData = this.extScreenData?.Data?.filter((d) => childFieldIDs.includes(d.FieldID));

          // If no grid data exists, the mandatory Grid is empty
          if (!gridData || gridData.length === 0) {
            return true;
          }

          // Check if any row has at least one field with a non-empty value
          const hasAnyData = gridData.some((rowData) => {
            const value = rowData.DisplayValue || rowData.LogicalValue;
            return value && value !== '' && value !== '0' &&
                   // eslint-disable-next-line @typescript-eslint/no-explicit-any
                   !(typeof value === 'object' && value && (value as any).OID === 0);
          });

          // If no data found, the mandatory Grid is empty
          if (!hasAnyData) {
            return true;
          }

          // Grid has data, now check if any mandatory fields inside are empty
          return this.hasMandatoryField(field.Fields);
        } else {
          // Check if field has a value in the user fields data
          const fieldData = this.extScreenData?.Data?.find((d) => d.FieldID === field.FieldID);
          if (!fieldData) return true; // No data means it's empty

          const value = fieldData.DisplayValue || fieldData.LogicalValue;
          const isEmpty =
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);

          if (isEmpty) return true; // Mandatory field is empty
        }
      }

      // Recursively check nested fields (for non-mandatory parent containers)
      if (Array.isArray(field.Fields) && this.hasMandatoryField(field.Fields)) {
        return true;
      }

      return false;
    });
  }

  private setPatientRelations(): void {
    this.patientRelationsModel = this.patientRelationsEvent;
    this.patientRelationsModel.Departments = this.patientRelationsModel.Departments ?? [];
    this.patientRelationsModel.Physicians = this.patientRelationsModel.Physicians ?? [];
    this.patientRelationsModel.Employees = this.patientRelationsModel.Employees ?? [];
    this.patientRelationsModel.Outcomes = this.patientRelationsModel.Outcomes ?? new Array<PatientRelationsOutcome>();
    this.patientRelationsModel.Referrals = this.patientRelationsModel.Referrals ?? [];
    this.patientRelationsModel.PatientRelationsParameters = this.patientRelationsModel.PatientRelationsParameters ?? [];
    this.patientRelationsModel.Types = this.patientRelationsModel.Types ?? [];
    this.patientRelationsModel.Files = this.patientRelationsModel.Files ?? [];
    this.patientRelationsModel.ExtScreen = this.patientRelationsModel.ExtScreen;

    for (let referral of this.patientRelationsModel.Referrals) {
      if (referral.Comments === undefined) {
        referral.Comments = null;
      }
      if (referral.DateReferred === undefined) {
        referral.DateReferred = null;
      }
      if (referral.DateResponseExpected === undefined) {
        referral.DateResponseExpected = null;
      }
      if (referral.DateResponseReceived === undefined) {
        referral.DateResponseReceived = null;
      }
      if (referral.Disposition === undefined) {
        referral.Disposition = { OID: 0, Name: '', Code: '' };
      }
      if (referral.Person === undefined) {
        referral.Person = null;
      }
      if (referral.Reason === undefined) {
        referral.Reason = null;
      }
      if (referral.RefToDepartment === undefined) {
        referral.RefToDepartment = { OID: 0, Name: '', Code: '' };
      }
      if (referral.RefFromDepartment === undefined) {
        referral.RefFromDepartment = { OID: 0, Name: '', Code: '' };
      }
      if (referral.RefFromEmployee === undefined) {
        referral.RefFromEmployee = { OID: 0, Name: '', Code: '' };
      }
      if (referral.RefToEmployee === undefined) {
        referral.RefToEmployee = { OID: 0, Name: '', Code: '' };
      }
      if (referral.Actions === undefined) {
        referral.Actions = [{ Action: { OID: 0, Name: '', Code: '' } }];
      }
      if (referral.Files === undefined) {
        referral.Files = [{ File: { OID: 0, Name: '', Code: '' } }];
      }
    }
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField() {
    this.setUserTabProfile();

    this.handleNonPatientFields();
    this.setInquiryMode(
      this.patientRelationsEvent,
      'PRI',
      'PRE',
      this.patientRelationsForm,
      'Patient Relations - Read-Only',
      this.gridData
    );
  }

  /** afterUserFieldsLoaded - perform acttion after userfield is loaded*/
  protected afterUserFieldsLoaded(fromStorage?: boolean): void {
    this.setPatientRelations();
    this.isPatientDataLoaded = true;
    // make enough placeholders for the Files!
    const files = this.patientRelationsForm.get('Files') as UntypedFormArray;
    if (this.patientRelationsEvent.Files) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.patientRelationsEvent.Files.length; i++) {
        files.push(
          this.fb.control({
            File: this.emptyDictEntry,
          })
        );
      }
    }

    const ref = this.patientRelationsForm.get('Referrals') as UntypedFormArray;
    if (this.patientRelationsEvent.Referrals) {
      this.clearEmptyReferral(false);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.patientRelationsEvent.Referrals.length; i++) {
        const addFiles = this.fb.array([]);
        ref.push(
          this.fb.group({
            Comments: ['', this.customValidators.noInvalidCacheCharacters()],
            DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
            Disposition: this.emptyDictEntry,
            Person: ['', this.customValidators.noInvalidCacheCharacters()],
            Reason: ['', this.customValidators.noInvalidCacheCharacters()],
            RefToDepartment: this.emptyDictEntry,
            RefFromDepartment: this.emptyDictEntry,
            RefFromEmployee: this.emptyDictEntry,
            RefToEmployee: this.emptyDictEntry,
            Actions: [this.fb.array([]), this.customValidators.noDuplicateValidator('Action')],
            Files: addFiles,
          })
        );
      }

      /** Need to make sure that the array for files on each Referral contains the right number of entries.
       *  We will not add an extra blank entry for this.
       */
      for (let i = 0; i < this.patientRelationsEvent.Referrals.length; i++) {
        const theref = ref.controls[i];
        const thefiles = theref.get('Files') as UntypedFormArray;
        for (let i2 = thefiles?.length; i2 < this.patientRelationsEvent.Referrals[i].Files?.length; i2++) {
          thefiles.push(this.fb.group({ File: this.emptyDictEntry }));
        }
      }
    }

    const interview = this.patientRelationsForm.get('Interviews') as UntypedFormArray;
    if (this.patientRelationsEvent.Interviews) {
      this.clearEmptyInterview(false);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.patientRelationsEvent.Interviews.length; i++) {
        interview.push(
          this.fb.group({
            DateOfInterview: ['', [this.customValidators.dateSyntaxValidator()]],
            InterviewNotes: ['', [this.customValidators.noInvalidCacheCharacters()]],
            LocationOfInterview: this.emptyDictEntry,
            PersonInterviewed: [
              '',
              [this.customValidators.noInvalidCacheCharacters(), this.customValidators.conditionallyRequired()],
            ],
            TimeOfInterview: ['', this.customValidators.validateTime()],
            Files: this.fb.array([{ File: this.emptyDictEntry }]),
          })
        );
      }

      /** Need to make sure that the array for files on each Interview contains the right number of entries.
       *  We will not add an extra blank entry for this.
       */
      for (let i = 0; i < this.patientRelationsEvent.Interviews.length; i++) {
        const theint = interview.controls[i];
        const thefiles = theint.get('Files') as UntypedFormArray;
        if (this.patientRelationsEvent.Interviews[i].Files) {
          for (let i2 = thefiles.length; i2 < this.patientRelationsEvent.Interviews[i].Files.length; i2++) {
            thefiles.push(this.fb.group({ File: this.emptyDictEntry }));
          }
        }
      }
    }

    /** Set up Types array and pre-populate it while loading data. */
    const type = this.patientRelationsForm.get('Types') as UntypedFormArray;
    if (this.patientRelationsEvent.Types) {
      this.clearEmptyType(false);
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.patientRelationsEvent.Types.length; i++) {
        type.push(
          this.fb.group({
            Type: [{ OID: 0, Code: '', Name: '' }, this.customValidators.conditionallyRequired()],
            Quantity: ['', this.customValidators.integer(0, 999)], // validate characters 0 to 9 and allow a length of 0 to 3 characters.
            Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
          })
        );
      }

      /** Need to make sure that the array for files on each Type contains the right number of entries.  We will not add an extra blank entry for this. */
      for (let i = 0; i < this.patientRelationsEvent.Types.length; i++) {
        const theType = type.controls[i];
        const thefiles = theType.get('Files') as UntypedFormArray;
        const length = this.patientRelationsEvent.Types[i].Files ? this.patientRelationsEvent.Types[i].Files.length : 0;
        for (let i2 = thefiles.length; i2 < length; i2++) {
          thefiles.push(this.fb.group({ File: this.emptyDictEntry }));
        }
      }
    }

    /** Referrals were configured for Risk and Relations uses slightly different fields. */
    if (this.patientRelationsEvent.Referrals) {
      for (const referral of this.patientRelationsEvent.Referrals) {
        referral.RefFromDepartment = referral.RefFromDepartment;
        referral.RefFromEmployee = referral.RefFromEmployee;
        referral.RefToDepartment = referral.RefToDepartment;
        referral.RefToEmployee = referral.RefToEmployee;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { documentList, ...eventCopy } = this.patientRelationsEvent as PatientRelationsEvent & {
      documentList?: unknown;
    };

    this.patientRelationsForm.patchValue(eventCopy);

    if (this.patientRelationsEvent.PhysNotified) {
      this.patientRelationsForm.controls.physiciannotified.setValue(true);
    } else {
      this.patientRelationsForm.controls.physiciannotified.setValue(false);
    }

    if (this.patientRelationsEvent.RiskMgmt) {
      this.patientRelationsForm.controls.riskmanagement.setValue(true);
    } else {
      this.patientRelationsForm.controls.riskmanagement.setValue(false);
    }
    if (
      this.patientRelationsEvent &&
      this.patientRelationsForm.get('Facility')?.value === this.patientRelationsEvent.Facility
    ) {
      this.uiControlComponentService.formPatchCompleted.set(true);
    }

    this.setFormStatus();

    // when the Event Number changes, call the async validation routine.
    this.eventNoSubscription = this.patientRelationsForm.get('EventNo').valueChanges.subscribe((val) => {
      if (this.eventNoCached !== val) {
        if (val === '') {
          this.duplicateEventNo = false;
          this.patientRelationsForm.get('EventNo').setErrors(null);
          this.eventNoCached = val;
        } else {
          this.eventNoCached = val;
          this.isEventNumberDuplicated();
        }
      }
    });
    if (!fromStorage && this.patientRelationsEvent?.OID !== 0) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.patientRelationsEvent);
      if (this.hasMandatory || this.hasMandatoryUserFields) {
        this.rulesService.setValidationDisplayStatus(true);
        this.rulesService.setclikedsaveformStatus(true);
      }
    }
  }

  /** setUserTabProfile determines what tabs are displayed the user's privacy profile settings */
  setUserTabProfile() {
    if (!this.formTabs) {
      return;
    }
    const mUser = this.authenticationService.getUser();
    if (mUser?.AuthFunctionsObj) {
      // General tab is always shown even if user has no access
      this.disableGeneralForm = this.isTabReadOnly(mUser, '', 'PETG', 'PITG');
      // Outcomes tab can be hidden depending on access
      this.disableOutcomesForm = this.isTabReadOnly(mUser, TabHeaders.Outcomes, 'PETO', 'PITO');
      // Attribution tab can be hidden depending on access
      this.disableAttributionForm = this.isTabReadOnly(mUser, TabHeaders.Attribution, 'PETA', 'PITA');
      // Referral tab can be hidden depending on access
      this.disableReferralsForm = this.isTabReadOnly(mUser, TabHeaders.Referrals, 'PETR', 'PITR');
      // Witnesses tab can be hidden depending on access
      this.disableInterviewsForm = this.isTabReadOnly(mUser, TabHeaders.Interviews, 'PETI', 'PITI');
      // Non-Patient tab is always shown for Non-Patients even if user has no access
      this.disableNonpatientForm = this.isTabReadOnly(mUser, '', 'PETN', 'PITN');
      // Comments tab is shown in ENTRY mode even if user has no access
      this.disableCommentsForm = this.isTabReadOnly(mUser, '', 'PEFC', 'PITC');
      // User Fields tab is shown in ENTRY mode even if user has no access
      this.disableUserFieldsForm = this.isTabReadOnly(mUser, '', 'PEFU', 'PITU');

      if (
        this.disableGeneralForm &&
        this.disableInterviewsForm &&
        this.disableAttributionForm &&
        this.disableOutcomesForm &&
        this.disableReferralsForm &&
        this.disableNonpatientForm &&
        this.disableUserFieldsForm &&
        this.disableCommentsForm
      ) {
        this.functionCode = 'PRI';
        this.setInquiryMode(
          this.patientRelationsEvent,
          'PRI',
          'PRE',
          this.patientRelationsForm,
          'Patient Relations - Read-Only'
        );
      } else {
        if (this.disableAttributionForm) {
          this.patientRelationsForm.controls.Physicians.disable();
          this.patientRelationsForm.controls.Departments.disable();
          this.patientRelationsForm.controls.Employees.disable();
        }
        if (this.disableOutcomesForm) {
          this.patientRelationsForm.controls.Treatment.disable();
          this.patientRelationsForm.controls.Comment.disable();
        }
      }
    }
  }

  /** handleNonPatientFields updates the patientRelationsForm for non-patient data  */
  handleNonPatientFields() {
    this.disableFacilityField = !(this.patientOID === 0 && this.episodeOID === 0);
    if (this.patientOID !== 0) {
      this.patientRelationsForm.controls.NonPTName.disable();
      this.patientRelationsForm.controls.NonPTName.setValidators([]);
      this.patientRelationsForm.controls.NonPTID.disable();
      this.patientRelationsForm.controls.NonPTID.setValidators([]);
      this.hideNonPatientTab = true;
      if (this.afterViewInitPassed) this.removeNonPatientTab();
    } else {
      if (this.patientOID === 0) {
        this.patientRelationsForm.controls.PatientOID.setValue(0);
      }
      if (this.encounterOID === 0) {
        this.patientRelationsForm.controls.EncounterOID.setValue(0);
      }

      this.patientService.setNonPatient(this.nonPatientNameParam || this.patientRelationsEvent.NonPTName);

      const nonPTDOB: string = this.patientRelationsForm.controls.NonPTDOB.value;
      this.patientRelationsForm
        .get('CurrentAge')
        .setValue(this.patientService.calculateMidasAge(nonPTDOB, new Date().toUTCString()));
      this.patientRelationsForm
        .get('NonPTAge')
        .setValue(
          this.patientService.calculateMidasAge(nonPTDOB, this.patientRelationsForm.controls.DateOfEvent.value)
        );

      this.updateMyFooter({ description: this.nonPatientNameParam, descriptionMod: 'Non-Patient' });
    }
  }

  /** setFormStatus - Used to set form clean or dirty programmatically */
  setFormStatus() {
    if (this.isDirty) {
      this.patientRelationsForm.markAsTouched();
      this.patientRelationsForm.markAsDirty();
    } else {
      this.patientRelationsForm.markAsUntouched();
      this.patientRelationsForm.markAsPristine();
    }
  }

  /** Save Patient Relations */
  async saveForm(saveAndClose: boolean = false) {
    this.saveOnly = !saveAndClose ? 1 : 0;
    this.updateMandatoryFlags();
    this.hasMandatory = this.hasMandatoryField(this.extScreenData?.RootField?.Fields || []);
    if (
      this.patientRelationsForm.valid &&
      (this.hasMandatory || this.hasMandatoryUserFields) &&
      !this.disableUserFieldsForm &&
      !this.renderedUF
    ) {
      await this.child?.processOnSaveRules();
      this.isInvalidUF = true;
      this.invalidTabAndFields.clear();
      this.navigateToUserFieldsTab();
      this.processInvalidSave(PatientRelationsTabs);
      return;
    }
    this.isInvalidUF = false;
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(this.saveClicked);

    // Clear invalid tabs and fields prior to save attempt
    this.invalidTabAndFields.clear();

    // Build the local patient relations object.
    this.buildPatientRelations();

    // Terrible hack needed.
    // Must recurse through all entries in form to individually update validity
    // before saving to make sure the form is not valid if any control needs validity updated.
    updateFormValidity(this.patientRelationsForm);

    // Check for DocumentComment validation errors using document-list component
    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;

    // If User Fields are disabled for any reason, do not validate them as part of a save.
    let userFieldsValid = true;
    if (!this.disableUserFieldsForm) {
      const userFieldRulesPassed = await this.child?.processOnSaveRules();
      if (!this.child?.theForm?.valid || !userFieldRulesPassed) {
        userFieldsValid = false;
        this.documentGenerateSelectied = null; // reset document generation selection to null
      }
    }
    // Process setValue rules before validation - works even if user fields tab not visited
    if (this.extScreenData && !this.renderedUF) {
      this.rulesService.processSetValueRules(this.extScreenData, this.patientRelationsForm);
    }

    // Only save if valid
    this.loaderService.isLoading
      .pipe(
        filter((loading: boolean) => !loading),
        take(1),
        mergeMap(() => {
          // Only save if valid
          if (this.patientRelationsForm.valid && userFieldsValid && !hasDocumentCommentError) {
            this.submittedInvalid = false;
            // Clean up the Secure Comments
            for (const referral of this.patientRelationsEvent.Referrals) {
              if (referral.Comments?.charCodeAt(0) === 4) {
                referral.Comments = referral.Comments.substr(1);
              }
              if (referral.Reason?.charCodeAt(0) === 4) {
                referral.Reason = referral.Reason.substr(1);
              }
            }
            for (const interview of this.patientRelationsEvent.Interviews) {
              if (interview.InterviewNotes?.charCodeAt(0) === 4) {
                interview.InterviewNotes = interview.InterviewNotes.substr(1);
              }
            }
            if (this.patientRelationsEvent?._Abstract.charCodeAt(0) === 4) {
              this.patientRelationsEvent._Abstract = this.patientRelationsEvent._Abstract.substr(1);
            }
            // Check for Event Number again.  If it is not valid, then avoid saving.
            return this.patientRelationsService.isPatientRelIncidentUnique(
              this.patientRelationsForm.get('OID')?.value,
              this.patientRelationsForm.get('EventNo')?.value
            );
          } else {
            this.processInvalidSave(PatientRelationsTabs);
            this.documentGenerateSelectied = null; // reset document generation selection to null
            return EMPTY;
          }
        }),
        tap((res: boolean) => {
          this.duplicateEventNo = !res;
          this.patientRelationsForm.get('EventNo').updateValueAndValidity();
          if (!this.duplicateEventNo) {
            this.finishSave(saveAndClose);
          } else {
            this.documentGenerateSelectied = null; // reset document generation selection to null
            if (this.patientRelationsForm?.get('_Abstract')?.invalid) {
              this.addInvalidTab('Comments');
            }
            this.processInvalidSave(PatientRelationsTabs);
          }
        })
      )
      .subscribe();
    setTimeout(() => (this.saveClicked = false), 3500);
  }

  /** after Event number is validated, continue the save process.  Otherwise bail. */
  finishSave(saveAndClose: boolean = false) {
    this.referralSubscription = this.checkReferralsInterviews().subscribe((continueSaving) => {
      // This particular subscription can be hit multiple times before the page closes, so we need to unsub on call.
      if (this.referralSubscription) {
        this.referralSubscription.unsubscribe();
      }
      if (continueSaving) {
        this.patientRelationsEvent.OID = this.episodeOID;

        // Here we substitute the old User Fields for the updated object.
        this.extScreenData = this.child.userFieldsData();
        // this.coreService.saveExtendedScreen(this.extScreenData).subscribe((r) => {
        this.patientRelationsEvent.ExtScreen = this.extScreenData;
        this.coreService.cleanupSecureCommentsFrom(this.patientRelationsEvent.ExtScreen);
        // setTimeout(() => {
        // Save document list data directly
        this.processSessionStorageData();
        this.documentListSave();
        this.subSink.sink = this.patientRelationsService
          .setPatientRelations(this.patientRelationsEvent, this.patientRelationsEvent.ExtScreen, this.saveOnly)
          .subscribe(
            (response) => {
              if (response) {
                this.patientRelationsForm.get('OID')?.setValue(response);
                /** Generate document button click execution block */
                if (this.documentGenerateSelectied !== null) {
                  this.accessLogAdd(
                    AccessLogAction.Modify,
                    this.accessLog,
                    this.functionCode,
                    this.patientRelationsEvent
                  );

                  if (this.documentGenerateSelectied === 'singleDocument') {
                    this.generateDocumentsComponent.loadSingleDocument();
                  } else if (this.documentGenerateSelectied === 'groupDocument') {
                    this.generateDocumentsComponent.loadGroupDocument();
                  }
                  this.documentGenerateSelectied = null; // reset document generation selection to null
                  this.rewriteURL(response);
                  this.AccessLogSaved = true;
                  this.moduleInfo.EpisodeOID = response.toString();
                  this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
                  this.patientRelationsForm?.markAsPristine();
                  this.child?.theForm.markAsPristine();
                  return;
                }
                /** End */

                this.toastService.successToast();
                // audit logs
                if (this.patientRelationsEvent.OID === 0) {
                  this.accessLogAdd(
                    AccessLogAction.Create,
                    this.accessLog,
                    this.functionCode,
                    this.patientRelationsEvent
                  );
                  this.AccessLogSaved = true;
                } else {
                  this.accessLogApi(AccessLogAction.Modify);
                  this.AccessLogSaved = true;
                }

                if (saveAndClose) {
                  this.onClosePillRemoveDocDetails(this.storageKey);
                  this.cleanupPage(this.patientRelationsEvent.LockID);
                  this.router.navigate([this.getReturnRoute()]);
                } else {
                  this.rewriteURL(response);
                  this.AccessLogSaved = true;
                  this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
                  this.patientRelationsForm?.markAsPristine();
                  this.child?.theForm.markAsPristine();
                }
              } else {
                this.toastService.ErrorToast();
                this.documentGenerateSelectied = null; // reset document generation selection to null
              }
            },
            () => this.toastService.ErrorToast()
          );
        // }, 4000);
        // });
      }
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadUFOnSelect(e?: any) {
    if (e && !this.renderedUF && (this.renderedUF !== null || this.renderedUF !== undefined)) {
      this.buildPatientRelations();
      this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
      this.renderedUF = true;
    }
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // AB#1778958: the save is its own finished row (AccessLogService closes it as it is written). It inherited
    // EntryLog/DataSaved from the page's last post, so it was an entry that never got a Date/Time Out, or an exit
    // against the record OID. Not on subSink, so a Save & Close teardown cannot cancel it.
    this.accessLog.EntryLog = true;
    this.accessLog.DataSaved = true;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  /** checkReferralsInterviews checks the Referral and Interview multiples to see
   *  if any dependent grid fields have empty parent rows.
   *  If so, prompt the user to warn they will lose these records on save.
   * @return boolean value representing user continuing to save or representing no empty parent Referral records.
   */
  checkReferralsInterviews(): Observable<boolean> {
    // Run after form is validated AND save has been selected. Before DeAuth Guard has triggered.

    // Check to see if referrals tab contains any empty rows with dependent data.
    // Empty rows with dependent data must happen after form validation but before save because we will perform delete for user.

    const faRef = this.patientRelationsForm.get('Referrals') as UntypedFormArray;
    const faInt = this.patientRelationsForm.get('Interviews') as UntypedFormArray;
    // Assume there is data in the parent row.
    let parentRowPopulated = true;
    const rowsToDeleteRef = [];
    const rowsToDeleteInt = [];
    for (let i = 0; i < faRef.length; i++) {
      // There is no logical separation between parent and child fields.
      // So, if any fields have values, make sure at least one of the parent fields has a value.
      const keysRef = Object.keys(faRef.value[i]);
      const populatedColsRef = [];
      for (const key of keysRef) {
        if (
          faRef.value[i][key] &&
          faRef.value[i][key] !== '' &&
          faRef.value[i][key] !== this.emptyDictEntry &&
          faRef.value[i][key].OID !== this.emptyDictEntry.OID
        ) {
          // Actions and Files are special cases.
          // Getting inside this loop shows the Actions and Files are not undefined.
          let subKey = '';
          if (key === 'Actions') {
            subKey = 'Action';
            // eslint-disable-next-line @typescript-eslint/prefer-for-of
            for (let k = 0; k < faRef.value[i][key].length; k++) {
              if (
                faRef.value[i][key][k][subKey] &&
                faRef.value[i][key][k][subKey] !== '' &&
                faRef.value[i][key][k][subKey] !== this.emptyDictEntry &&
                faRef.value[i][key][k][subKey].OID !== this.emptyDictEntry.OID
              ) {
                // If there are values in this field, push an entry of this field name to the populatedColumns array.
                populatedColsRef.push(key);
              }
            }
          } else if (key === 'Files') {
            subKey = 'File';
            // eslint-disable-next-line @typescript-eslint/prefer-for-of
            for (let k = 0; k < faRef.value[i][key].length; k++) {
              if (
                faRef.value[i][key][k][subKey] &&
                faRef.value[i][key][k][subKey] !== '' &&
                faRef.value[i][key][k][subKey] !== this.emptyDictEntry &&
                faRef.value[i][key][k][subKey].OID !== this.emptyDictEntry.OID
              ) {
                // If there are values in this field, push an entry of this field name to the populatedColumns array.
                populatedColsRef.push(key);
              }
            }
          } else {
            // If there are values in this field, push an entry of this field name to the populatedColumns array.
            populatedColsRef.push(key);
          }
        }
      }
      // If populatedColsRef has any data, there is data in this row.
      // Check the specific parent fields.
      // If they are all null, this row will be deleted on save; alert the user.
      if (populatedColsRef.length > 0) {
        // If none of these fields appear in the data tracking array, the row has child data and no parent data.
        parentRowPopulated = populatedColsRef.some(this.checkParentReferralFields);
        // We encountered an entry where there is some data in the child controls but not the parent. Warn the user.
        // if (!parentRowPopulated) { break; }
        if (!parentRowPopulated) {
          rowsToDeleteRef.push(i);
        }
      }
    }
    for (let i = 0; i < faInt.controls.length; i++) {
      // There is no logical separation between parent and child fields.
      // So, if any fields have values, make sure at least one of the parent fields has a value.
      const thisRow = faInt.controls[i] as UntypedFormGroup;
      if (thisRow.controls.InterviewNotes.value !== '') {
        let hasParent = false;
        if (thisRow.controls.DateOfInterview.value !== '') {
          hasParent = true;
        }
        if (thisRow.controls.TimeOfInterview.value !== '') {
          hasParent = true;
        }
        if (thisRow.controls.PersonInterviewed.value !== '') {
          hasParent = true;
        }
        if (thisRow.controls.LocationOfInterview.value) {
          if (thisRow.controls.LocationOfInterview.value.OID > 0) {
            hasParent = true;
          }
        }
        if (!hasParent) {
          rowsToDeleteInt.push(i);
        }
      }
    }
    let count = 0;
    const grids = [];
    let grid = '';
    if (rowsToDeleteRef.length > 0) {
      grids[count] = 'Referrals';
      grid = 'referral';
      count++;
    }
    if (rowsToDeleteInt.length > 0) {
      grids[count] = 'Interviews';
      grid = 'interviews';
      count++;
    }
    if (count > 0) {
      // There is at least one empty parent row in either the Referrals
      // or the Interviews with data in the dependent grid.
      let msg = '';
      if (count === 1) {
        msg = 'Data associated with empty rows in the ' + grid + ' grid will be deleted.';
      } else {
        msg = 'Data associated with empty rows in these grids will be deleted:';
        for (let ii = 0; ii < count; ii++) {
          msg += '<br/> &#8226;&nbsp; ' + grids[ii];
        }
      }
      msg += '<br/>Continue saving?';

      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'One or More Empty Rows With Associated Data',
          message: msg,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Continue', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      this.saveWarningRef = this.modalService.show(MessageComponent, modalOptions);

      return this.modalService.onHide.asObservable().pipe(
        switchMap(() => {
          if (this.saveWarningRef.content.value === 'Save') {
            // User selected "Continue" in modal. Remove empty parent rows from form prior to save, then return true.
            for (const deleteRow of rowsToDeleteRef) {
              faRef.removeAt(deleteRow);
            }
            for (const deleteRow of rowsToDeleteInt) {
              faRef.removeAt(deleteRow);
            }
            this.patientRelationsForm.setControl('Referrals', faRef);
            this.patientRelationsForm.setControl('Interviews', faInt);
            this.buildPatientRelations(); // need to update Patient Relations not just the form since this is in the save process.
            return of(true);
          } else {
            return of(false);
          }
        })
      );
    }
    return of(true);
  }

  /** checkParentReferralFields checks the provided field against the list of "parent grid" row fields in the referrals table
   * @param field - The name of the field to check and see if it is a parent field
   * @return boolean - indicating whether or not the provided field is a parent field
   */
  private checkParentReferralFields(field: string) {
    switch (field) {
      case 'DateReferred': {
        return true;
      }
      case 'RefFromDepartment': {
        return true;
      }
      case 'RefFromEmployee': {
        return true;
      }
      case 'RefToDepartment': {
        return true;
      }
      case 'RefToEmployee': {
        return true;
      }
      case 'Person': {
        return true;
      }
      // 273372 - remove files from parent row      case 'Files': { return true; }
      default: {
        return false;
      }
    }
  }

  /** Build Patient Relations
   * @return patientRelations object
   */
  private buildPatientRelations(): void {
    const pe = this.patientRelationsForm.get('physiciannotified').enabled;
    if (!pe) {
      this.patientRelationsForm.get('physiciannotified').enable();
    }

    if (!this.isInquiryMode) {
      const patientRelations = this.patientRelationsForm.value;
      patientRelations.PhysNotified = patientRelations.physiciannotified ? true : false;
      if (!pe) {
        this.patientRelationsForm.get('physiciannotified').disable();
      }

      const rm = this.patientRelationsForm.get('riskmanagement').enabled;
      if (!rm) {
        this.patientRelationsForm.get('riskmanagement').enable();
      }

      patientRelations.RiskMgmt = patientRelations.riskmanagement ? true : false;
      if (!rm) {
        this.patientRelationsForm.get('riskmanagement').disable();
      }

      /** Referrals were configured for Risk and Relations uses slightly different fields. */
      if (patientRelations.Referrals) {
        for (const referral of patientRelations.Referrals) {
          referral.FromDepartment = referral.RefFromDepartment;
          referral.FromEmployee = referral.RefFromEmployee;
          referral.ReferralDept = referral.RefToDepartment;
          referral.Employee = referral.RefToEmployee;
        }
      }

      this.patientRelationsEvent = { ...this.patientRelationsEvent, ...patientRelations };

      this.cleanUpForm();
    }
  }

  /** clean up data from the form */
  protected cleanUpForm(): void {
    // Clear empty fields
    this.clearEmpty(this.patientRelationsEvent.PatientRelationsParameters);
    this.clearEmpty(this.patientRelationsEvent.Outcomes);
    this.clearEmpty(this.patientRelationsEvent.Departments);
    this.clearEmpty(this.patientRelationsEvent.Employees);
    this.clearEmpty(this.patientRelationsEvent.Physicians);
    // TODO: this next line properly!
    this.clearEmptyReferral(true);
    this.clearEmptyType(true);
    this.clearEmptyInterview(true);
  }

  /** checks to see if the NonPatient is null */
  private isNonPatient(): boolean {
    const nonPatientName = this.patientService.getNonPatientName();
    return nonPatientName !== undefined && nonPatientName !== null && nonPatientName.length > 0;
  }

  /** clear empty referral loops through the existing referrals in the patient relations array and removes empty ones. */
  private clearEmptyReferral(copyFiles: boolean): void {
    const array = [];
    if (this.patientRelationsEvent.Referrals) {
      const ref = this.patientRelationsForm.get('Referrals') as UntypedFormArray;
      for (let i1 = 0; i1 < this.patientRelationsEvent.Referrals.length; i1++) {
        if (!this.isEmpty(this.patientRelationsEvent.Referrals[i1])) {
          const actionarray = [];
          if (this.patientRelationsEvent.Referrals[i1].Actions?.length) {
            for (const referralAction of this.patientRelationsEvent.Referrals[i1].Actions) {
              if (!this.isEmpty(referralAction)) {
                actionarray.push(referralAction);
              }
            }
            this.patientRelationsEvent.Referrals[i1].Actions = actionarray;
          }
          // Rebuild the list of files for the current referral
          if (copyFiles) {
            const theRef = ref.controls[i1];
            if (theRef) {
              const newFiles = new Array();
              const theFiles = theRef.get('Files') as UntypedFormArray;
              if (theFiles?.controls) {
                for (const control of theFiles.controls) {
                  if (control.value?.File) {
                    newFiles.push({
                      File: {
                        Name: control.value.File.Name,
                        OID: control.value.File.OID,
                        Code: '',
                      },
                    });
                  }
                }
              }
              this.patientRelationsEvent.Referrals[i1].Files = newFiles;
            }
          }
          array.push(this.patientRelationsEvent.Referrals[i1]);
        }
      }
      this.patientRelationsEvent.Referrals = array;
    }
  }

  /** clear empty Interview loops through the existing interviews in the patient relations array and removes empty ones. */
  private clearEmptyInterview(copyFiles: boolean): void {
    const array = [];
    if (this.patientRelationsEvent.Interviews) {
      const ref = this.patientRelationsForm.get('Interviews') as UntypedFormArray;
      for (let i1 = 0; i1 < this.patientRelationsEvent.Interviews.length; i1++) {
        if (!this.isEmpty(this.patientRelationsEvent.Interviews[i1])) {
          // Rebuild the list of files for the current interview
          if (copyFiles) {
            const theRef = ref.controls[i1];
            if (theRef) {
              const newFiles = new Array();
              const theFiles = theRef.get('Files') as UntypedFormArray;
              if (theFiles?.controls) {
                for (const control of theFiles.controls) {
                  if (control.value?.File) {
                    newFiles.push({
                      File: {
                        Name: control.value.File.Name,
                        OID: control.value.File.OID,
                        Code: '',
                      },
                    });
                  }
                }
              }
              this.patientRelationsEvent.Interviews[i1].Files = newFiles;
            }
          }
          array.push(this.patientRelationsEvent.Interviews[i1]);
        }
      }
      this.patientRelationsEvent.Interviews = array;
    }
  }

  /** clear empty type loops through the existing Types in the patient relations array and removes empty ones. */
  private clearEmptyType(copyFiles: boolean): void {
    const array = [];
    if (this.patientRelationsEvent.Types) {
      const ref = this.patientRelationsForm.get('Types') as UntypedFormArray;
      for (let i1 = 0; i1 < this.patientRelationsEvent.Types.length; i1++) {
        if (!this.isEmpty(this.patientRelationsEvent.Types[i1])) {
          // Rebuild the list of files for the current type
          if (copyFiles) {
            const theRef = ref.controls[i1];
            if (theRef) {
              const newFiles = new Array();
              const theFiles = theRef.get('Files') as UntypedFormArray;
              if (theFiles?.controls) {
                for (const control of theFiles.controls) {
                  if (control.value?.File) {
                    newFiles.push({
                      File: {
                        Name: control.value.File.Name,
                        OID: control.value.File.OID,
                        Code: '',
                      },
                    });
                  }
                }
              }
              this.patientRelationsEvent.Types[i1].Files = newFiles;
            }
          }
          array.push(this.patientRelationsEvent.Types[i1]);
        }
      }
      this.patientRelationsEvent.Types = array;
    }
  }

  /** gets all local dictionaries needed for this form. */
  protected loadLocalDictionaries() {
    this.dictionaryService
      .getDictionaries([
        DictionaryEnum.PatientRelationsDisposition,
        DictionaryEnum.Departments,
        DictionaryEnum.Locations,
        DictionaryEnum.PatientRelationsEventTypes,
      ])
      .pipe(
        tap((response: MultipleDictLookupResults[]) => {
          const responseLookup = from(response);
          this.dispositions = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.PatientRelationsDisposition)
            .first() as DictLookupAndLookupResults;
          this.departments = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Departments)
            .first() as DictLookupAndLookupResults;
          this.locations = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.Locations)
            .first() as DictLookupAndLookupResults;
          this.patientRelationsEventTypes = responseLookup
            .where((r) => r.DictNum === DictionaryEnum.PatientRelationsEventTypes)
            .first() as DictLookupAndLookupResults;
        })
      )
      .subscribe();
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return GetPatientRelationsTabReference();
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EpisodeOID +
      '|' +
      parameters.NonPatientNameParam;

    const route = '/risk-mgmt/patient-relations/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Patient Relations - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.isInquiryMode = storedData.isInquiryMode;
        this.encounterOID = storedData.encounterOID;
        this.patientOID = storedData.patientOID;
        this.episodeOID = storedData.episodeOID;
        this.patientRelationsEvent = storedData.patientRelations;
        this.theData = storedData.patientRelations;
        this.secureOverride = storedData.secureOverride;
        this.secureAbstract = storedData.secureAbstract;
        this.secureReason = storedData.secureReason;
        this.secureComments = storedData.secureComments;
        this.secureNotes = storedData.secureNotes;
        this.nonPatientNameParam = storedData.nonPatientNameParam;
        this.extScreenData = storedData.extScreenData;
        this.submittedInvalid = storedData.submittedInvalid;
        this.AccessLogID = storedData.accessLogID;
        this.generalTabBtnClicked = storedData.generalTabBtnClicked;
        this.referralsTabBtnClicked = storedData.referralsTabBtnClicked;
        this.interviewsTabBtnClicked = storedData.interviewsTabBtnClicked;
        this.isReferralsDependentFieldExpanded = storedData.isReferralsDependentFieldExpanded;
        this.isInterviewsDependentFieldExpanded = storedData.isInterviewsDependentFieldExpanded;
        this.invalidTabAndFields = storedData.invalidTabAndFields;
        this.sidebarEnabled = storedData?.commentSidebarState ?? false;
        this.isDocumentSidebarEnabled = storedData?.documentSidebarState ?? false;
        this.hasMandatory = storedData.hasMandatoryField;
        this.isInvalidUF = storedData.isInvalidUf;
        this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
        this.hasMandatoryUserFields = storedData.hasMandatoryUserFieldsRules;
        if (this.isInvalidDocSidebar || this.isDocumentSidebarEnabled) {
          this.sidebarCommentService.setDocumentSidebarStatus(true);
          this.isDoclistOpen = true;
        }
        if (this.hasMandatoryUserFields) {
          this.isInvalidUF = true;
        }
        let desc = '';
        this.patient = storedData.patient;
        if (this.patient) {
          this.patientService.setPatient(this.patient);
          if (this.patient.Info) {
            if (this.patient.Info.Name) {
              desc += this.patient.Info.Name.replace(',', ', ');
            }
          }
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        setTimeout(() => {
          this.assignFields(fromStorage);
        }, 10); // JT 20200313 allow isLoading to propagate down.
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = parseInt(parameters.EncounterOID);
      this.patientOID = parseInt(parameters.PatientOID);
      this.episodeOID = parseInt(parameters.EpisodeOID);
      this.nonPatientNameParam = parameters.NonPatientNameParam;
    }
    this.updateMyFooter({
      componentKey: this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.patientRelationsForm, this.patientRelationsEvent, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  protected getDataToStore() {
    // Build this.patientRelationsEvent
    this.buildPatientRelations();
    if (this.child) {
      // Get the User Fields Data
      this.extScreenData = this.child.userFieldsData();
    }
    this.updateMyFooter({ isDirty: this.patientRelationsForm.dirty });
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      functionCode: this.functionCode,
      isInquiryMode: this.isInquiryMode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      patient: this.patient,
      patientRelations: this.patientRelationsEvent,
      secureOverride: this.secureOverride,
      secureAbstract: this.secureAbstract,
      secureReason: this.secureReason,
      secureComments: this.secureComments,
      secureNotes: this.secureNotes,
      isDirty: this.patientRelationsForm.dirty,
      nonPatientNameParam: this.nonPatientNameParam,
      extScreenData: this.extScreenData,
      submittedInvalid: this.submittedInvalid,
      accessLogID: this.AccessLogID,
      generalTabBtnClicked: this.generalTabBtnClicked,
      referralsTabBtnClicked: this.referralsTabBtnClicked,
      interviewsTabBtnClicked: this.interviewsTabBtnClicked,
      isReferralsDependentFieldExpanded: this.isReferralsDependentFieldExpanded,
      isInterviewsDependentFieldExpanded: this.isInterviewsDependentFieldExpanded,
      invalidTabAndFields: this.invalidTabAndFields,
      commentSidebarState: this.lastCommentStatus,
      documentSidebarState: this.lastDocumentStatus,
      hasMandatoryField: this.hasMandatory,
      isInvalidUf: this.isInvalidUF,
      hasMandatoryUserFieldsRules: this.hasMandatoryUserFields,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
    };
  }

  /** Count the number of files at the type-level
   * @param item is the item which contains the Files form array to be counted.
   * @returns the number of files
   */
  CountFiles() {
    const f = new Filefunctions();
    return this.patientRelationsForm ? f.CountFiles(this.patientRelationsForm) : 0;
  }

  /** Handle click on paperclip-button (Attach File) */
  AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(
      this.patientRelationsForm,
      this.attachModalRef,
      this.isInquiryMode,
      'Patient Relations',
      this.modalService
    );
  }

  /** validateTabs - Checks the controls on the active tab and makes sure the tab is valid.
   * @return a JSON object or null with the validation error.
   */
  validateTab() {
    return (): { [key: string]: string } | null => {
      // Looping is very expensive, so minimize this as much as possible!
      // If there is a previous submission attempt, valid patient relations form, and an active tab
      if (this.submittedInvalid && this.patientRelationsForm && this.activeTabHeading) {
        // If there are validation tabs for the active tab
        const validationFields = this.tabReference.ByTab[this.activeTabHeading];
        if (validationFields) {
          for (let i = 0; i < validationFields.length; i++) {
            // Using ! valid because any async validator reports as pending until state is resolved.
            if (
              !this.patientRelationsForm.controls[validationFields[i]].disabled &&
              !this.patientRelationsForm.controls[validationFields[i]].valid
            ) {
              i = validationFields.length;
              return { invalidTab: this.activeTabHeading };
            }
          }
          // The control check loop finished without finding an invalid control. Tab is valid.
          this.invalidTabAndFields.delete(PatientRelationsTabs[this.activeTabHeading]);
        }
      }
      return null;
    };
  }

  /** unsubscribeHandler - Called during OnDestroy and in beforeUnload handler to unsubscribe to any pending subscriptions created on the page. */
  unsubscribeHandler() {
    super.unsubscribeHandler();
    if (this.referralSubscription) {
      this.referralSubscription.unsubscribe();
    }
    if (this.eventNoSubscription) {
      this.eventNoSubscription.unsubscribe();
    }
  }

  /** isEventNumberDuplicated is a sync call that will update the duplicateEventNo asynchronously.  */
  isEventNumberDuplicated() {
    if (this.patientRelationsForm.get('EventNo').value) {
      if (this.patientRelationsForm.get('EventNo').value.length > 0) {
        this.patientRelationsService
          .isPatientRelIncidentUnique(
            this.patientRelationsForm.get('OID')?.value,
            this.patientRelationsForm.get('EventNo')?.value
          )
          .subscribe((res) => {
            this.duplicateEventNo = !res;
            this.patientRelationsForm.get('EventNo').updateValueAndValidity();
          });
      }
    }
  }

  /** eventNumberDuplicated is a validator function that will check against the local status flag for the duplicate EventNumber */
  eventNumberDuplicate() {
    return (): { [key: string]: string } | null => {
      return this.duplicateEventNo ? { duplicateeventno: 'Event number already assigned.' } : null;
    };
  }

  /** checks to see if the user has permission to delete a non-patient relation */
  hasDeletePermission() {
    // TODO: Refactor to use CareManagementFunctions object for delete function code when complete
    const nonPTName = this.patientRelationsEvent
      ? this.patientRelationsEvent.NonPTName || this.patientService.getNonPatientName()
      : '';
    return (
      this.patientRelationsEvent &&
      this.patientRelationsEvent.OID > 0 &&
      nonPTName &&
      nonPTName.length > 0 &&
      !this.isInquiryMode &&
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity('NPDEL', true, false, true, false)
    );
  }

  /** deletes a non-patient relation */
  deleteEntry() {
    this.subSink.sink = this.openMessage(
      'Confirm Delete',
      'Are you sure you want to permanently delete this entry?',
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Delete Entry', value: 'delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(
        take(1),
        switchMap(() => this.deleteNonPtRelationModalActions())
      )
      .subscribe(
        () => {},
        (error: HttpErrorResponse) => {
          console.error(`patient-relations.component.deleteRelations - ${error.message}`);
          this.showDeleteError(error.statusText);
        }
      );
  }

  /** deleteNonPtRelationModalActions - based on the confirmation of delete non PtRelation Modal perform the actions */
  private deleteNonPtRelationModalActions(): Observable<string> {
    if (this.messageRef.content.formsaved) {
      if (this.messageRef.content.value === 'delete') {
        this.patientRelationsService.removeLock(this.patientRelationsEvent.LockID);
        return this.riskEventService
          .deleteNonPatientEpisode(
            NonPatientDeleteModules.PatientRelations,
            this.patientRelationsEvent.OID,
            this.patientRelationsEvent.NonPTName
          )
          .pipe(
            tap((deleteResp) => {
              if (deleteResp === '') {
                this.accessLogAdd(
                  AccessLogAction.Delete,
                  this.accessLog,
                  this.functionCode,
                  this.patientRelationsEvent
                );
                this.toastService.genericToast('Non-Patient Relation deleted', '', 'success');
                this.cleanupPage();
                this.router.navigate([this.getReturnRoute()]);
              } else {
                this.showDeleteError(deleteResp);
              }
            }),
            take(1)
          );
      }
    }
    return of('');
  }

  /** Shows an error message for deleting  */
  private showDeleteError(deleteMessage: string) {
    this.openMessage(
      'Delete Failed',
      `Deleting this risk event entry failed.<br /> Result: ${deleteMessage}.<br />` +
        ' Please try again. If this continues, please contact your System Administrator',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /** getDefaultPatientRelationsForm - Returns the default form, so it can be moved out of the variable declarations above */
  public getDefaultPatientRelationsForm(): UntypedFormGroup {
    return this.fb.group(
      {
        OID: ['', Validators.required],
        PatientOID: ['', Validators.required],
        EncounterOID: ['', Validators.required],
        Facility: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        DateReceived: [
          '',
          [
            Validators.required,
            this.customValidators.noFutureDateValidator(),
            this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        DateOfEvent: [
          '',
          [
            Validators.required,
            this.customValidators.noFutureDateValidator(),
            this.customValidators.dateSyntaxValidator(),
            this.customValidators.isBeforeBirthDate(this.patientService),
            this.customValidators.notBeforeOtherDateValidator('NonPTDOB', ' Birth Date'),
          ],
        ],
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
        FollowUpDate: [
          '',
          [
            this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        // event number needs an async validator but it isn't working with the overall form validation:
        //  [this.customValidators.eventNumberDuplicate(this.patientRelationsService)]]
        // May need to make this run on form field changed, and on the subscription set a local variable that can be checked synchronously.
        Loc: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        Types: this.fb.array(
          [
            this.fb.group({
              Type: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
              Quantity: ['', this.customValidators.integer(0, 999)], // validate characters 0 to 9 and allow a length of 0 to 3 characters.
              Files: this.fb.array([{ File: this.emptyDictEntry }]),
            }),
          ],
          [
            this.customValidators.rowRequired(),
            this.customValidators.gridFieldRequired('Type'),
            this.customValidators.gridFieldAllRequired('Type'),
          ]
        ),
        EnteredBy: [''],
        PatientRelationsParameters: [this.fb.array([]), this.customValidators.noDuplicateValidator('Parameter')], // Validator requires the dict key field. (Name of Dict object)
        InfoSource: [''],
        Time: ['', this.customValidators.validateTime()],
        Shift: ['', this.customValidators.noInvalidCacheCharacters()],
        Significance: null,
        Room: ['', this.customValidators.noInvalidCacheCharacters()],
        PhysNotified: '',
        // booleans are returned as Y / N so we need a true false representation of this.
        physiciannotified: null,
        NotifiedPhysician: this.emptyDictEntry,
        Status: null,
        // is this needed still?
        statusObject: null,
        DateClosed: [
          '',
          [
            this.customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        Employees: [this.fb.array([]), this.customValidators.noDuplicateValidator('Employees')], // Validator requires the dict key field. (Name of Dict object)
        Departments: [this.fb.array([]), this.customValidators.noDuplicateValidator('Departments')], // Validator requires the dict key field. (Name of Dict object)
        Physicians: [this.fb.array([]), this.customValidators.noDuplicateValidator('Physician')], // Validator requires the dict key field. (Name of Dict object)
        Comment: ['', this.customValidators.noInvalidCacheCharacters()],
        Outcomes: [this.fb.array([]), this.customValidators.noDuplicateValidator('Outcome')], // Validator requires the dict key field. (Name of Dict object)
        Treatment: ['', this.customValidators.noInvalidCacheCharacters()],
        Interviews: this.fb.array([
          this.fb.group({
            DateOfInterview: ['', [this.customValidators.dateSyntaxValidator()]],
            InterviewNotes: ['', [this.customValidators.noInvalidCacheCharacters()]],
            LocationOfInterview: this.emptyDictEntry,
            PersonInterviewed: [
              '',
              [this.customValidators.noInvalidCacheCharacters(), this.customValidators.conditionallyRequired()],
            ],
            TimeOfInterview: ['', this.customValidators.validateTime()],
            Files: this.fb.array([{ File: this.emptyDictEntry }]),
          }),
        ]),
        Referrals: this.fb.array([
          this.fb.group({
            Comments: ['', this.customValidators.noInvalidCacheCharacters()],
            DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
            DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
            Disposition: this.emptyDictEntry,
            Person: ['', this.customValidators.noInvalidCacheCharacters()],
            Reason: ['', this.customValidators.noInvalidCacheCharacters()],
            RefToDepartment: this.emptyDictEntry,
            RefFromDepartment: this.emptyDictEntry,
            RefFromEmployee: this.emptyDictEntry,
            RefToEmployee: this.emptyDictEntry,
            // Actions: [this.fb.array([{Action: this.emptyDictEntry}]), this.customValidators.noDuplicateValidator('Action')],
            Actions: [this.fb.array([]), this.customValidators.noDuplicateValidator('Action')],
            Files: this.fb.array([{ File: this.emptyDictEntry }]),
          }),
        ]),
        _Abstract: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTName: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
        NonPTID: ['', [Validators.required, this.customValidators.dictionaryRequiredValidator()]],
        NonPTDOB: [
          '',
          [
            this.customValidators.noFutureDateValidator(),
            this.customValidators.notAfterOtherDateValidator('DateOfEvent', 'Event Date'),
            this.customValidators.dateSyntaxValidator(),
          ],
        ],
        CurrentAge: null,
        NonPTAge: null,
        NonPTOccupation: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTSex: null,
        NonPTAddress1: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTAddress2: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTCity: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTState: null,
        NonPTZIP: ['', this.customValidators.zipCodeValidator()],
        NonPTHomePhone: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTWorkPhone: ['', this.customValidators.noInvalidCacheCharacters()],
        NonPTCellPhone: ['', this.customValidators.noInvalidCacheCharacters()],
        OriginalSource: '',
        LastUpdate: '',
        Reviewer: this.emptyDictEntry,
        RiskMgmt: '',
        // boolean values are represented as Y / N so we need a true / false variable to track.
        riskmanagement: null,
        UpdateBy: this.emptyDictEntry,
        Files: this.fb.array([{ File: this.emptyDictEntry }]),
        Extended: this.emptyDictEntry,
        OriginallyReportedData: this.fb.array([{ OriginallyReportedData: '' }]),
      },
      { validator: this.validateTab() }
    );
  }

  /** resetFormArrays - Resets all arrays inside patient relations form when the page is refreshed. */
  resetFormArrays() {
    this.patientRelationsForm.setControl(
      'Types',
      this.fb.array(
        [
          this.fb.group({
            Type: [this.emptyDictEntry, this.customValidators.conditionallyRequired()],
            Quantity: ['', this.customValidators.integer(0, 999)], // validate characters 0 to 9 and allow a length of 0 to 3 characters.
            Files: this.fb.array([{ File: this.emptyDictEntry }]),
          }),
        ],
        [
          this.customValidators.rowRequired(),
          // this.customValidators.gridFieldConditionallyRequired('Type', 'Type'),
          this.customValidators.gridFieldRequired('Type'),
          this.customValidators.gridFieldAllRequired('Type'),
        ]
      )
    );
    this.patientRelationsForm.setControl('PatientRelationsParameters', this.fb.array([]));
    this.patientRelationsForm.setControl('Employees', this.fb.array([]));
    this.patientRelationsForm.setControl('Departments', this.fb.array([]));
    this.patientRelationsForm.setControl('Physicians', this.fb.array([{ Physician: this.emptyDictEntry }]));
    this.patientRelationsForm.setControl('Outcomes', this.fb.array([]));
    this.patientRelationsForm.setControl(
      'Interviews',
      this.fb.array([
        this.fb.group({
          DateOfInterview: ['', [this.customValidators.dateSyntaxValidator()]],
          InterviewNotes: ['', [this.customValidators.noInvalidCacheCharacters()]],
          LocationOfInterview: this.emptyDictEntry,
          PersonInterviewed: [
            '',
            [this.customValidators.noInvalidCacheCharacters(), this.customValidators.conditionallyRequired()],
          ],
          TimeOfInterview: ['', this.customValidators.validateTime()],
          Files: this.fb.array([{ File: this.emptyDictEntry }]),
        }),
      ])
    );
    this.patientRelationsForm.setControl(
      'Referrals',
      this.fb.array([
        this.fb.group({
          Comments: ['', this.customValidators.noInvalidCacheCharacters()],
          DateReferred: ['', [this.customValidators.dateSyntaxValidator()]],
          DateResponseExpected: ['', [this.customValidators.dateSyntaxValidator()]],
          DateResponseReceived: ['', [this.customValidators.dateSyntaxValidator()]],
          Disposition: this.emptyDictEntry,
          Person: ['', this.customValidators.noInvalidCacheCharacters()],
          Reason: ['', this.customValidators.noInvalidCacheCharacters()],
          RefToDepartment: this.emptyDictEntry,
          RefFromDepartment: this.emptyDictEntry,
          RefFromEmployee: this.emptyDictEntry,
          RefToEmployee: this.emptyDictEntry,
          Actions: [this.fb.array([]), this.customValidators.noDuplicateValidator('Action')],
          Files: this.fb.array([{ File: this.emptyDictEntry }]),
        }),
      ])
    );
    this.patientRelationsForm.setControl('Files', this.fb.array([{ File: this.emptyDictEntry }]));
    this.patientRelationsForm.setControl('OriginallyReportedData', this.fb.array([{ OriginallyReportedData: '' }]));
  }

  /** take the button status from general component */
  public viewMoreLessGeneralBtnClicked(buttonClicked: boolean): void {
    this.generalTabBtnClicked = buttonClicked;
  }

  /** take the button status from referrals component */
  public viewMoreLessReferralsBtnClicked(buttonClicked: boolean): void {
    this.referralsTabBtnClicked = buttonClicked;
  }

  /** take the button status from interviews component */
  public viewMoreLessInterviewsBtnClicked(buttonClicked: boolean): void {
    this.interviewsTabBtnClicked = buttonClicked;
  }

  /** take the twisty icon status from referrals tab expand/collapse status */
  public referralsDependentFieldClicked(twistyIconClicked: boolean): void {
    this.isReferralsDependentFieldExpanded = twistyIconClicked;
  }

  /** take the twisty icon status from interviews tab expand/collapse status */
  public interviewsDependentFieldClicked(twistyIconClicked: boolean): void {
    this.isInterviewsDependentFieldExpanded = twistyIconClicked;
  }

  /*
   * Loads Help Documentation
   */

  loadHelpDocument() {
    this.helpService.loadHelpDocument('PatientRelations_PatRelations');
  }

  removeNonPatientTab() {
    if (this.formTabs && this.hideNonPatientTab) {
      const npINdex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === TabHeaders.NonPatient);
      if (npINdex > 0) {
        this.formTabs.tabs.splice(npINdex, 1);
      }
    }
  }

  /** Document list integration  */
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
    const abstractCtrl = this.patientRelationsForm?.get('_Abstract');
    const docCtrl = this.patientRelationsForm?.get('documentList');

    if (
      (this.sidebarEnabled && abstractCtrl?.enabled && abstractCtrl?.invalid) ||
      (this.isDocumentSidebarEnabled && docCtrl?.enabled && docCtrl?.invalid)
    ) {
      return;
    }

    this.sidebarCommentService.setCommentSidebarStatus(false);
    this.sidebarEnabled = false;
    this.sidebarCommentService.setDocumentSidebarStatus(!this.isDocumentSidebarEnabled);
  }

  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.isDocumentSidebarEnabled = status;
          if (status) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.patientRelationsForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: null,
              episodeOID: this.episodeOID,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              nonPatientName: this.nonPatientNameParam !== '0' ? this.nonPatientNameParam : null,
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
    const documentListArray = this.patientRelationsForm.get('documentList') as UntypedFormArray;
    if (documentListArray?.length > 0) {
      const documentData: ReporTrackDocumentListItem[] = documentListArray.controls
        .map((control) => {
          const documentOID = Number(control.get('DocumentOID')?.value) || 0;
          const comment = control.get('DocumentComment')?.value?.trim() || null;
          const filesArray = control.get('Files') as UntypedFormArray;
          const currentFiles =
            filesArray?.controls.length > 0
              ? this.extractFiles(filesArray.controls.map((ctrl) => ctrl.value.File as unknown))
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

  private processSessionStorageData() {
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        Object.entries(documentData)
          .filter(([docOID]) => docOID !== 'expandedDocumentOID')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .forEach(([docOID, data]: [string, any]) => {
            const currentFiles = data.Files && Array.isArray(data.Files) ? this.extractFiles(data.Files) : [];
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
  private extractFiles(files: any[]): any[] {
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
  documentListForm(data: ReporTrackDocumentListItem, index: number): UntypedFormGroup {
    return this.fb.group({
      FieldID: [index || ''],
      DocumentOID: [data?.DocumentOID || 0],
      DocumentName: this.fb.control(data.Document?.Name || ''),
      DocumentComment: [data?.Comment || '', [this.customValidators.noInvalidCacheCharacters()]],
      SentDate: this.fb.control(data.SentDate),
      SentBy: this.fb.control(data.SentBy),
      Index: this.fb.control(index),
      Document: this.fb.control(data.Document),
    });
  }
  /** Ends   */
  /**
   * Validates the form and emits the status to parent component
   * @param event - The event emitted from child component
   */
  validateForm(event: string) {
    this.documentGenerateSelectied = event;
    this.saveForm();
  }
  /** Navigate to user fields tab when mandatory fields are detected */
  private navigateToUserFieldsTab(): void {
    if (this.formTabs) {
      const userFieldsTabIndex = this.formTabs.tabs.findIndex((tab) => getTabHeading(tab) === TabHeaders.UserFields);
      if (userFieldsTabIndex >= 0) {
        this.formTabs.tabs[userFieldsTabIndex].active = true;
        this.invalidTabAndFields.set(PatientRelationsTabs.UserFields.toString(), new Set(['UserFields']));
        // Force user fields to load when navigating to the tab
        if (!this.renderedUF) {
          this.uiControlComponentService.saveOrTabDeferGeneric.next(false);
          this.renderedUF = true;
        }
      }
    }
  }

  /** Update mandatory field flags when field values change */
  private updateMandatoryFlags(): void {
    if (this.extScreenData && this.child) {
      // Get current user field data from child component
      const currentUserFieldData = this.child.userFieldsData();
      this.hasMandatoryUserFields = MandatoryFieldChecker.checkMandatoryFromRawData(
        currentUserFieldData,
        this.patientRelationsForm
      );
      // Reset invalid UF flag when mandatory fields are addressed
      if (!this.hasMandatory && !this.hasMandatoryUserFields) {
        this.isInvalidUF = false;
      }
    }
  }
}
