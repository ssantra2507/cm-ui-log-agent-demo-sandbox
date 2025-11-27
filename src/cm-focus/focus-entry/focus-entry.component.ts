import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  effect,
  EffectRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormGroup,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLogAction,
  FileDictTerm,
  MidasFunctions,
  PatDemographics,
  ReporTrackDocumentListItem,
  ReporTrackDocumentListQuery,
  UserFormForm,
  UserFormGetParams,
} from 'projects/cm-midas-api';
import { Observable, of } from 'rxjs';
import { map, switchMap, take, tap } from 'rxjs/operators';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FocusStorageEntity } from 'src/cm-model/focus';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FocusService } from 'src/cm-services/core/focus.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { DocumentListComponent } from 'src/cm-app/app/ui/document-list/document-list.component';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { MidasUser } from 'src/cm-model/user';

type navParams = {
  initParams: UserFormGetParams;
  initResponse: { AllowLoadFromLastEntry: boolean; LastEntryEpisodeOID: number; WorkID: number };
};
type stateNavParams = { navParams: navParams };

/** Component decorator for the FocusEntryComponent. */
@Component({
  selector: 'lib-focus-entry',
  templateUrl: './focus-entry.component.html',
  styleUrls: ['./focus-entry.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Export class for the focus entry component */
export class FocusEntryComponent
  extends ModuleComponent<UserFormForm, FocusStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy
{
  /**Generate Document button related  */
  @ViewChild(GenerateDocumentsComponent) generateDocumentsComponent!: GenerateDocumentsComponent;
  @ViewChild(DocumentListComponent) documentListComponent!: DocumentListComponent;
  moduleInfo: ModuleInfo;
  documentGenerateSelectied: string = null;
  /*end */
  /** Focus Entry Form */
  theForm = this.getDefaultFocusEntryForm();
  /** Form OID */
  formOID = null as number;
  /** Focus Name */
  focusName = 'Focus Name';
  /** Focus ID */
  focusID = '';
  /** Original FocusID - Populated when initially pulling focus from database. Used during No Duplicate Check  */
  originalFocusID: string;
  /** Focus Date */
  focusDate: string;
  /** Focus Completed  */
  focusCompleted: boolean;
  /** Parameters to pass though navigation */
  navParams: navParams;
  /** qualifying Criteria loaded from focus form */
  qualifyingCriteria = '';
  /** Display Load Last Values */
  displayLoadLastValues = false;
  /** LastEntryEpisodeOID */
  lastEntryEpisodeOID = 0;
  /** modal reference for Load Last Values message */
  loadLastValuesRef: BsModalRef;
  public sidebarEnabled: boolean = false;
  documentList: FormGroup = this.fb.group({});
  theDocumentData: ReporTrackDocumentListItem[] = [];

  /** Focus Form Completed Status */
  isCompletedStatus: boolean;
  isNotEmptyForm: Boolean;

  isPatientType: boolean = true;
  saveOnly: number = 0;

  public focusFiles: FileDictTerm[];
  private documentSidebarEnable: boolean;
  documentLength: number = 0;
  public valueData: ReporTrackDocumentListQuery;
  countEffect: EffectRef;
  functionCodeDocumentList: MidasFunctions;
  storageKey: string;
  docOID;
  DocumentComment;
  filesArray;
  isInvalidDocSidebar: boolean;

  /** Constructor for current instance.
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the service that provides toastr popup alerts
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the locking service - required for inheritance purposes only
   * @param cd is the change detector reference - required for inheritance purposes only
   * @param coreService is the Core Service
   * @param accesslogService is the accesslog service used for audit logs
   * @param spinner is the service that provides the ngx spinner used to indicate loading to the user
   * @param focusService is the service that provides focus related http calls and operations
   * @param helpService is the instance of Help Service.
   * @param rulesService is the instance of the rules service
   * @param fieldRulesService is the instance of FieldRulesService
   * @param utils is the common utility class
   */
  constructor(
    public authenticationService: AuthenticationService,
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
    protected documentService: DocumentService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    private focusService: FocusService,
    protected helpService: HelpService,
    protected rulesService: RulesService,
    protected fieldRulesService: FieldRulesService,
    public utils: Utilities,
    protected loaderService: LoaderService,
    protected toastService: ToastNotificationService,
    private location: Location,
    private menuservice: MenuService,
    protected sidebarCommentService: SidebarCommentsService,
    private commonProperties: CommonPropertiesService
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
      accesslogService,
      fieldRulesService,
      loaderService,
      null,
      spinner,
      null,
      null,
      toastService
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
  ngOnInit(): void {
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      FormOID: this.route.snapshot.paramMap.get('FormOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
    });
    if (!this.theForm.get('documentList')) {
      this.theForm.addControl('documentList', this.fb.array([]));
    }
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.formOID}`;
    this.functionCodeDocumentList = this.functionCode;

    this.functionCodeDocumentList = this.mapFunctionCodeToDocumentList(
      this.functionCode,
      this.functionCodeDocumentList,
      this.encounterOID
    );

    this.valueData = {
      ProviderOID: 0,
      OrgOID: 0,
      CommitteeOID: 0,
      PatientOID: this.patientOID,
      FunctionCode: this.functionCodeDocumentList,
      EncounterOID: this.encounterOID,
      FocusOID: this.formOID,
    };
    this.countOfList(this.valueData);
    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    if (!this.patient && this.patientOID !== 0) {
      // Make sure patient setting is valid by clearing existing patient.
      this.patientService.clearPatient();
      this.getPatientFromDB();
    } else if (functionCode === 'FPRE' || functionCode === 'FPRI') {
      this.getForm();
    }
    this.subSink.sink = this.rulesService.completedStatus$.subscribe(
      (response) => {
        this.isCompletedStatus = response;
      },
      () => {
        this.isCompletedStatus = false;
      }
    );
    this.helpService.routeNo.next(this.route.snapshot.paramMap.get('FunctionCode'));
    this.storageKey = `docList_${this.patientOID}_${this.encounterOID}_${this.formOID}`;
    window.addEventListener('storage', this.storageListener);
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-updated') {
      this.countOfList();
      this.coreService.listOfDocument.set(true);
    }
  };

  ngAfterViewInit() {
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setDocumentSidebarStatus(true);
      }
      this.registerForSidebarDocument();
      this.generateModuleInfo();
    }, 100);
  }

  get isOnlyInquiryAccess(): boolean {
    const accessRights = this.checkFunctionAccess(this.functionCode);
    if (accessRights.hasEntryAccess) {
      return false;
    }
    return true;
  }

  public checkFunctionAccess(funcCode: MidasFunctions): {
    hasEntryAccess: boolean;
    hasInquiryAccess: boolean;
  } {
    let inquiryFunctionCode;
    let entryFunctionCode;
    if (funcCode?.endsWith('I')) {
      inquiryFunctionCode = funcCode;
      entryFunctionCode = this.authenticationService.cmFunctions.getEditFromView(funcCode) as MidasFunctions;
    } else {
      entryFunctionCode = funcCode;
      inquiryFunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(funcCode);
    }

    // Apply special handling only after conversion
    if (inquiryFunctionCode === 'FCI') {
      /**
       * FEE - Encounter Focus Entry - Inquiry Mode -FCI
       * FPE - Patient Focus Entry - Inquiry Mode -FCI
       */
      entryFunctionCode = this.encounterOID ? 'FEE' : 'FPE';
    }

    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;

    return {
      hasEntryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === entryFunctionCode) ?? false,
      hasInquiryAccess: midasUser?.AuthFunctions?.some((item) => item?.FuncCode === inquiryFunctionCode) ?? false,
    };
  }

  ngOnDestroy(): void {
    this.documentSidebarEnable = this.sidebarEnabled;
    this.sidebarCommentService.setDocumentSidebarStatus(false);
    this.coreService.countOfDocument?.set(false);
    this.countEffect.destroy();
    super.ngOnDestroy();
    if (this.finalCleanUpForDocList) {
      this.onClosePillRemoveDocDetails(this.storageKey);
    }
    window.removeEventListener('storage', this.storageListener);
  }

  public countOfList(valueOfData?) {
    this.subSink.sink = this.documentService?.documentCount(valueOfData || this.valueData).subscribe((res) => {
      this.documentLength = res;
      this.coreService.countOfDocument?.set(false);
    });
  }

  /** processes change from Focus Date field */
  public onChangeDateOfFocus = () => {
    // Calculated values use current Form Data from user fields form; however, Focus Date value is stored in parent focus form.
    // Rules expect non-user field form data to be static upon initialization (e.g. Today's Date, Last Update, etc.) and stored in appVarData[] array.
    // Focus Date is only appVar that can change so it must update appVarData value for calculated values to update on change.
    this.rulesService.updateAppVarIDValue(this.theData.DateOfFocusAppVarOID, this.theForm.value.focusDate);
    this.rulesService.processRuleByAppVarID(this.theData.DateOfFocusAppVarOID);
  };

  /** Get patient from Database
   * @return Observable pointing to the patient demo from the database.
   */
  getPatientFromDB() {
    return this.patientService.getPatDemo(Number(this.patientOID), Number(this.encounterOID)).subscribe(
      (response: PatDemographics) => {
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
        this.getForm();
      },
      (err) => {
        this.handleCriticalError('load', err);
      }
    );
  }

  /** Assign Fields
   * @param fromStorage - optional Boolean - indicating whether or not the data came from storage. Will be used for Access Log
   */
  onAssignedField(fromStorage?: boolean) {
    if (this.functionCode === 'FCI' || this.functionCode === 'FPRI') {
      this.isInquiryMode = true;
      this.updateMyFooter({ name: this.focusName + ' Read-Only' });
    } else {
      this.updateMyFooter({ name: this.focusName + ' Entry' });
    }

    this.theForm.get('focusID').setValue(this.focusID);
    this.theForm.get('focusDate').setValue(this.focusDate);
    this.theForm.get('completed').setValue(this.focusCompleted);
    this.theForm.markAsUntouched();
    this.theForm.markAsPristine();

    // make enough placeholders for the Files!
    const files = this.theForm.get('Files') as UntypedFormArray;

    if (this.focusFiles) {
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.focusFiles.length; i++) {
        files.push(
          this.fb.control({
            File: this.emptyDictEntry,
          })
        );
      }
      files.patchValue(this.focusFiles);
    }

    if (!this.theData.RootField) {
      this.toastService.genericToast('Unable to load user fields in the form', '', 'error');
    }

    if (!fromStorage && this.episodeOID) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }

    this.finishLoading();
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @param parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    this.isPatientType = !parameters?.EncounterOID && parameters?.PatientOID;
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.FormOID +
      '|' +
      parameters.EpisodeOID;

    const route = '/focusstudy/entry/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Focus Name - Entry', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData.functionCode;
        this.focusName = storedData.focusName;
        this.encounterOID = storedData.encounterOID;
        this.patientOID = storedData.patientOID;
        this.episodeOID = storedData.episodeOID;
        this.patient = storedData.patient;
        if (this.patient) {
          this.patient.FocusName = this.focusName;
          this.patientService.setPatient(this.patient);
        }
        if (!this.patientOID) {
          this.patientService.clearPatient();
          this.patientService.setNonPatient(this.focusName, true);
        }
        this.theData = storedData.theData;
        this.focusFiles = storedData.focusFiles;
        this.focusID = storedData.focusID;
        this.formOID = Number(storedData.formOID);
        this.originalFocusID = storedData.originalFocusID;
        this.focusDate = storedData.focusDate;
        this.focusName = storedData.focusName;
        this.focusCompleted = storedData.focusCompleted;
        this.qualifyingCriteria = storedData.qualifyingCriteria;
        this.displayLoadLastValues = storedData.displayLoadLastValues;
        this.lastEntryEpisodeOID = storedData.lastEntryEpisodeOID;
        this.AccessLogID = storedData.accessLogID;
        this.isInvalidDocSidebar = storedData.isInvalidDocSidebar;
        this.documentLength = storedData.documentLength;
        this.sidebarEnabled = storedData?.documentSidebarState ?? true;
        if (this.isInvalidDocSidebar || this.sidebarEnabled) {
          this.toggleDocumentSidebar();
        }
        let desc = '';
        if (this.patient?.Info?.Name) {
          desc += this.patient.Info.Name.replace(',', ', ');
        }
        this.updateMyFooter({ description: desc });
        this.isDirty = storedData.isDirty;
        setTimeout(() => {
          if (this.theData) {
            this.assignFields(fromStorage);
            this.finishLoading();
          }
        }, 10); // JT 20200313 allow isLoading to propogate down.
        this.generateModuleInfo();
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = Number(parameters.EncounterOID);
      this.patientOID = Number(parameters.PatientOID);
      this.formOID = Number(parameters.FormOID);
      this.episodeOID = Number(parameters.EpisodeOID);
    }
    this.updateMyFooter({
      componentKey:
        this.functionCode +
        '|' +
        this.patientOID +
        '|' +
        this.encounterOID +
        '|' +
        this.formOID +
        '|' +
        this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    this.coreService.closePill.next(true);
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

  private processSessionStorageData() {
    const savedData = sessionStorage.getItem(this.storageKey);
    if (savedData) {
      const documentData = JSON.parse(savedData);
      if (typeof documentData === 'object' && documentData !== null) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Object.entries(documentData).forEach(([docOID, data]: [string, any]) => {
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

  private documentListSave() {
    const documentListArray = this.theForm.get('documentList') as UntypedFormArray;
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

  /** Save Focus Entry */
  async saveForm(saveAndClose: boolean = false) {
    this.saveOnly = !saveAndClose ? 1 : 0;
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    this.submittedInvalid = this.theForm.invalid;
    this.closeEvent = 'Save';

    let userFieldsValid = true;
    const userFieldRulesPassed = await this.child?.processOnSaveRules();

    // Check for DocumentComment validation errors using document-list component
    const documentValidation = this.documentListComponent?.validateDocumentComments() || {
      hasError: false,
      firstErrorIndex: -1,
    };
    const hasDocumentCommentError = documentValidation.hasError;

    if ((!this.child.theForm.valid || !userFieldRulesPassed) && !this.child.theForm.disabled) {
      userFieldsValid = false;
    }

    if (this.theForm.valid && userFieldsValid && !this.isLoading && !hasDocumentCommentError) {
      this.submittedInvalid = false;

      // Build the focus event object. theData is now current
      this.BuildFocusEvent();
      // Save document list data directly
      this.processSessionStorageData();
      this.documentListSave();

      // Now save the event
      this.subSink.sink = this.focusService.saveFocusEntry(this.theData, false, this.saveOnly).subscribe(
        (response) => {
          if (response) {
            // audit logs
            if (this.theData?.EpisodeOID === 0) {
              this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.functionCode, this.theData);
              this.AccessLogSaved = true;
            } else {
              this.accessLogApi(AccessLogAction.Modify);
              this.AccessLogSaved = true;
            }
            this.episodeOID = response;
            this.theData.EpisodeOID = response;

            /** Generate document button click execution block */
            if (this.documentGenerateSelectied !== null) {
              this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);

              if (this.documentGenerateSelectied === 'singleDocument') {
                this.generateDocumentsComponent.loadSingleDocument();
              } else if (this.documentGenerateSelectied === 'groupDocument') {
                this.generateDocumentsComponent.loadGroupDocument();
              }
              this.documentGenerateSelectied = null;
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.loadTheData();
              this.rewriteURL();
              this.moduleInfo.EpisodeOID = this.episodeOID.toString();
              this.cd.detectChanges();
              this.theForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
              return;
            }
            /** End */
            // auditLog
            this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
            this.AccessLogSaved = true;
            this.onClosePillRemoveDocDetails(this.storageKey);
            this.toastService.successToast();

            // Set Focus Files
            this.setFocusFiles();
            if (saveAndClose) {
              this.cleanupPage();
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
              this.loadTheData();
              this.rewriteURL();
              this.theForm?.markAsPristine();
              this.child?.theForm.markAsPristine();
            }
          } else {
            this.toastService.ErrorToast();
          }
        },
        (err) => this.handleError(err, 'Unable to save the form')
      );
    } else {
      // Invalid Form Message
      const invalidFieldCount =
        this.coreService.getInvalidControlNames(this.child.theForm).length +
        this.coreService.getInvalidControlNames(this.theForm).length;
      if (!invalidFieldCount) {
        this.toastService.ErrorToast();
      } else if (invalidFieldCount === 1) {
        this.toastService.genericToast('Cannot Save Form', 'A problem was found', 'error');
      } else {
        this.toastService.genericToast('Cannot Save Form', 'Multiple problems found', 'error');
      }
      this.documentGenerateSelectied = null; // reset document generation selection to null
    }
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.episodeOID?.toString();
    let componentKey =
      this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.formOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  private accessLogApi(action, oid = null) {
    this.accessLog.Action = action;
    this.accessLog.OID = oid;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    this.subSink.sink = this.accesslogService.addAuditLog(this.accessLog).subscribe((response) => {});
  }

  protected getDataToStore() {
    if (this.child) {
      // Get the User Fields Data
      this.theData = this.child.userFieldsData();
    }
    this.focusID = this.theForm.get('focusID').value;
    this.focusDate = this.theForm.get('focusDate').value;
    this.focusCompleted = this.theForm.get('completed').value;
    this.focusFiles = this.theForm.get('Files').value;
    const existingData = JSON.parse(sessionStorage.getItem(this.storageKey) || '{}');
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      formOID: this.formOID,
      patient: this.patient,
      theData: this.theData,
      focusID: this.focusID,
      originalFocusID: this.originalFocusID,
      focusName: this.focusName,
      focusDate: this.focusDate,
      focusFiles: this.focusFiles,
      focusCompleted: this.focusCompleted,
      qualifyingCriteria: this.qualifyingCriteria,
      displayLoadLastValues: this.displayLoadLastValues,
      lastEntryEpisodeOID: this.lastEntryEpisodeOID,
      accessLogID: this.AccessLogID,
      isDirty: this.theForm.dirty,
      isInvalidDocSidebar: existingData.invalidPage ? true : false,
      documentLength: this.documentLength,
      documentSidebarState: this.documentSidebarEnable,
    };
  }

  /** Build Focus Event - Creates a refreshed this.theData */
  BuildFocusEvent() {
    if (this.child) {
      // Get the User Fields Data
      this.theData = this.child.userFieldsData();
      this.coreService.cleanupSecureCommentsFrom(this.theData);

      this.theData.FocusIDNumber = this.theForm.get('focusID').value;
      this.theData.DateOfFocus = this.theForm.get('focusDate').value;
      this.theData.Completed = this.theForm.get('completed').value;
    } else {
      this.handleCriticalError('load', { message: 'Focus Form failed to attach' });
    }
  }
  protected getDefaultFocusEntryForm(): UntypedFormGroup {
    return this.fb.group({
      focusDate: new UntypedFormControl('', [this.customValidators.dateSyntaxValidator(), Validators.required]),
      focusID: new UntypedFormControl('', {
        validators: [Validators.required, Validators.maxLength(30), this.customValidators.noInvalidCacheCharacters()],
        asyncValidators: [this.validateNoDuplicateFocusID().bind(this)],
        // this onblur doesn't seem to be working correctly, it is always firing on change.
        updateOn: 'blur',
      }),
      completed: new UntypedFormControl(false),
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
      documentList: this.fb.array([]),
    });
  }

  /** Open Qualifying Critera Modal */
  OpenQualifyingCriteria() {
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        title: 'Qualifying Criteria',
        subTitle: this.focusName,
        detailText: this.qualifyingCriteria,
      },
      'qualifying-criteria'
    );
    const detailMessageRef = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (detailMessageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** attachFiles */
  AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Focus', this.modalService);
  }

  /** countFiles */
  CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** deleteFocusProcessEntry
   * Deletes the Focus Process Events Only
   */
  deleteFocusEntry() {
    this.subSink.sink = this.showMessage(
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
        switchMap(() => this.deleteFocusEntryModalActions())
      )
      .subscribe(
        () => {},
        (err: HttpErrorResponse) => this.showDeleteError(err.statusText)
      );
  }

  /** deleteFocusEntryModalActions - based on the confirmation of Deletefocusentry Modal perform the actions */
  private deleteFocusEntryModalActions(): Observable<boolean> {
    if (this.saveWarningRef.content.formsaved) {
      if (this.saveWarningRef.content.value === 'delete') {
        // Remove Lock
        this.lockingService.removeLock(this.theData.LockID);
        // User selected "Delete" in modal
        return this.focusService.deleteFocusProcessEntry(this.formOID, this.episodeOID).pipe(
          tap((deleteResp) => {
            if (deleteResp) {
              this.toastService.genericToast('Focus Process event deleted', '', 'success');
              this.cleanupPage();
              // audit logs
              this.accessLogAdd(AccessLogAction.Delete, this.accessLog, this.functionCode, this.theData);
              this.router.navigate([this.getReturnRoute()]);
            } else {
              this.showDeleteError('Error deleting Focus Process event');
            }
          }),
          take(1)
        );
      }
    } else {
      // User selected "Cancel" in modal
      this.closeEvent = null;
    }
    return of(false);
  }

  /** Shows a message modal for error when deleting
   * @param deleteMessage string to show in the message box
   */
  private showDeleteError(deleteMessage: string) {
    this.showMessage(
      'Delete Failed',
      `Deleting this Focus Process event entry failed. Result: ${deleteMessage}.` +
        ' Please try again. If this continues, please contact your System Administrator if this ',
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }]
    );
  }
  /** checks to see if the user has permission to delete
   * @returns boolean true if user has permission to delete this risk event entry
   */
  hasFocusDeletePermission() {
    if (this.functionCode === 'FPRE' && this.formOID && this.episodeOID) {
      return true;
    } else {
      return false;
    }
  }

  /** focusIDAutoAssign automatically generates a new Focus ID if the form does not have one. Called on blur of date. */
  focusIDAutoAssign() {
    const focusDate = this.theForm.get('focusDate').value;
    if (!this.theForm.controls.focusDate.invalid) {
      if (focusDate && (!this.theForm.get('focusID').value || this.theForm.get('focusID').value === '')) {
        this.subSink.sink = this.focusService.autoAssignFocusID(focusDate).subscribe(
          (response) => {
            if (response) {
              this.focusID = response;
              this.theForm.get('focusID').setValue(this.focusID);
            }
            this.finishLoading();
          },
          () => {
            this.finishLoading();
          }
        );
      }
    }
  }

  /** Get User Form */
  async getForm() {
    const stateNavParams = this.location.getState() as stateNavParams;
    if (stateNavParams?.navParams) {
      this.navParams = stateNavParams.navParams;
      const params: UserFormGetParams = this.navParams.initParams;
      params.GetProcessLookupFields = false;
      params.WorkID = this.navParams.initResponse.WorkID;

      this.displayLoadLastValues = this.navParams.initResponse.AllowLoadFromLastEntry || false;
      this.lastEntryEpisodeOID = this.navParams.initResponse.LastEntryEpisodeOID || 0;

      let response = await this.coreService.requestUserFormGet(params).toPromise();
      if (this.functionCode === MidasFunctions.FCI || this.functionCode === MidasFunctions.FPRI)
        this.isInquiryMode = true;

      if (response) {
        this.theData = response;
        this.focusName = response.Name;
        this.focusID = response.FocusIDNumber;
        this.originalFocusID = response.FocusIDNumber;
        this.focusDate = response.DateOfFocus;
        this.qualifyingCriteria = response.HelpText;
        this.focusCompleted = response.Completed;

        if (!this.patientOID) {
          this.patientService.clearPatient();
          this.patientService.setNonPatient(this.focusName, true);
        } else {
          this.patient.FocusName = this.focusName;
          this.patientService.setPatient(this.patient);
        }

        // Get Focus Files
        this.getFocusFiles();
        // assignFields and finishLoading is called in getFocusFiles
        this.generateModuleInfo();
        this.cd.detectChanges();
      }
    } else {
      // Something went wrong. AJS AJS TODO Navigate to something went wrong
      this.finishLoading();
    }
  }
  /** get Completed Status
   * if rule set to completed status, it will not allow change completed status by user.
   * if rule is not difined, it will allow to change complted status by user
   * */
  public getCompletedStatus(): boolean {
    let returnResult: boolean;
    // once rule action set completedstatus either true or false,
    //update status in completed front control data and clear the rule action isCompletedStatus status.
    //so it will allow to manual completed front control changes.
    //this function call from ngClass attribute.
    if (this.isCompletedStatus && typeof this.isCompletedStatus === 'boolean') {
      this.theForm.get('completed').setValue(this.isCompletedStatus);
      returnResult = this.isCompletedStatus;
      this.isCompletedStatus = null;
    } else {
      returnResult = this.theForm.get('completed').value;
    }
    return returnResult;
  }

  public toggleValue(event) {
    this.isCompletedStatus = event.detail;
    this.theForm.get('completed').setValue(this.isCompletedStatus);
  }
  /** This asynchronous validator takes the entered value of the FocusID and makes sure it doesn't already exist.
   * @return Reference to async validator function
   */
  validateNoDuplicateFocusID(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      if (control.value === this.originalFocusID) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return of(null);
      } else {
        return this.focusService.checkForDuplicateFocusID(control.value, this.formOID, this.episodeOID).pipe(
          map((result) => {
            return result ? { duplicateID: true } : null;
          })
        );
      }
    };
  }

  /** Load Last Values */
  loadLastValues() {
    if (this.theForm.dirty || this.child.theForm.dirty) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Replace Entered Data',
          message: 'Data entered into the form will be replaced by values from the last form. Continue?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Continue', value: 'Continue', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      this.loadLastValuesRef = this.modalService.show(MessageComponent, modalOptions);

      const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
        if (this.loadLastValuesRef.content.formclosed) {
          finishedSubscriber.unsubscribe();
          if (this.loadLastValuesRef.content.value === 'Continue') {
            this.getLastValues(this.lastEntryEpisodeOID);
          }
        }
      });
    } else {
      this.getLastValues(this.lastEntryEpisodeOID);
    }
  }

  /** Get Last Values */
  getLastValues(lastEntryEpisodeOID: number) {
    // Note: Load Last Values only updates the values inside the custom form, but not focus ID or completed
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    const params: UserFormGetParams = this.navParams.initParams;
    params.EpisodeOID = lastEntryEpisodeOID;
    params.WorkID = this.navParams.initResponse.WorkID;

    this.subSink.sink = this.coreService.requestUserFormGet(params).subscribe(
      (response) => {
        if (response) {
          this.theData.Data = response.Data || [];
          this.focusDate = response.DateOfFocus;
          this.theForm.get('focusDate').setValue(this.focusDate);
          // initialize child form - START
          this.child.isLoading = true;
          this.child.theForm = new UntypedFormGroup({});
          this.child.appVarData = {};
          this.child.hasSetTabs = false;
          this.child.canSave = true;
          this.child.ruleControlFields = new Map<string, number[]>();
          this.child.establishContext();
          this.child.initModel();
          // initialize child form - END
          this.child.initForm(this.theData, true);

          // Null lastEntryEpisodeOID to disable Load Last Values button
          this.lastEntryEpisodeOID = null;
        }
        this.spinner.hide();
        this.cd.detectChanges();
      },
      () => {
        this.spinner.hide();
      }
    );
  }

  /** Get Focus Files */
  getFocusFiles() {
    const payload = {
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FormOID: this.formOID,
      EpisodeOID: this.episodeOID,
      InquiryMode: this.isInquiryMode,
    };
    this.subSink.sink = this.focusService.getFocusFiles(payload).subscribe(
      (response) => {
        this.focusFiles = response;
        this.assignFields(false);
      },
      () => {
        this.finishLoading();
      }
    );
  }

  /** Set Focus Files */
  setFocusFiles() {
    const params = {
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FormOID: this.formOID,
      EpisodeOID: this.episodeOID,
      InquiryMode: this.isInquiryMode,
    };
    this.subSink.sink = this.focusService.setFocusFiles(this.theForm.value.Files, params).subscribe(
      () => {},
      () => {
        this.finishLoading();
      }
    );
  }

  /** finishLoading closes the spinner and sets the loading boolean to false. */
  finishLoading() {
    if (this.child) {
      this.subSink.sink = this.child.loaded.subscribe((loaded) => {
        // If the child is loaded, set the appropriate dirty status
        if (loaded) {
          // Set the dirty status of child form
          if (this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean) {
            this.child.theForm.markAsDirty();
          } else {
            this.child.theForm.markAsPristine();
          }
        }
        // Hide the spinner
      });
      this.spinner.hide();
    } else {
      this.spinner.hide();
    }
  }

  /** resetFormArrays - Resets all arrays inside form when the page is refreshed. Boilerplate Stub Function. */
  resetFormArrays() {}

  /** clean up form data before save. Boilerplate Stub Function. */
  protected cleanUpForm(): void {}

  protected getTabReferences(): { ByField; ByTab? } {
    return null;
  }
  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    switch (this.functionCode) {
      case MidasFunctions.FEE:
        this.helpService.loadHelpDocument('FocusEncounter_WebFocusEntry');
        break;
      case MidasFunctions.FPE:
        this.helpService.loadHelpDocument('FocusPatient_WebFocusEntry');
        break;
      case MidasFunctions.FCI:
        if (this?.theData?.Type === 'Patient') {
          this.helpService.loadHelpDocument('FocusPatient_WebFocusEntry');
        } else if (this?.theData?.Type === 'Encounter') {
          this.helpService.loadHelpDocument('FocusEncounter_WebFocusEntry');
        }
        break;
      case MidasFunctions.FPRE:
      case MidasFunctions.FPRI:
        this.helpService.loadHelpDocument('FocusProcess_WebFocusEntry');
        break;
      default:
        this.helpService.loadHelpDocument('FocusEncounter_WebFocusEntry');
        break;
    }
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
    if (
      !this.sidebarEnabled ||
      (this.sidebarEnabled && this.theForm?.get('documentList')?.valid) ||
      this.isInquiryMode
    ) {
      this.sidebarCommentService.setDocumentSidebarStatus(!this.sidebarEnabled);
    }
  }
  public registerForSidebarDocument() {
    this.subSink.sink = this.sidebarCommentService
      .getDocumentSidebarStatus()
      .pipe(
        tap((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setDocumentDetails({
              documentList: this.theForm.get('documentList'),
              patientOID: this.patientOID,
              encounterOID: this.encounterOID,
              formOID: this.formOID,
              documentLength: this.documentLength,
              functionCode: this.functionCodeDocumentList,
              isInquiryMode: this.isInquiryMode,
              id: 'sidebarDocument',
            });
          }
        })
      )
      .subscribe();
  }
  generateModuleInfo(): void {
    this.moduleInfo = {
      functionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      UserOID: Number(this.route.snapshot.paramMap.get('UserOID')),
      EncounterOID: String(this.encounterOID),
      EpisodeOID: this.route?.snapshot?.paramMap?.get('EpisodeOID'),
      FocusName: this.focusName,
      FocusOID: this.formOID,
      PageSize: 5,
      PatientOID: this.route?.snapshot?.paramMap?.get('PatientOID'),
    };
  }

  /**
   * Validates the form and emits the status to parent component
   * @param event - The event emitted from child component
   */
  validateForm(event: string) {
    this.documentGenerateSelectied = event;
    this.saveForm();
  }

  private mapFunctionCodeToDocumentList(
    functionCode: MidasFunctions,
    currentDocList: MidasFunctions,
    encounterOID: string | Number
  ): MidasFunctions {
    const isEditable = functionCode?.endsWith('I');
    const isSupported = ['FPRI'].includes(this.functionCodeDocumentList);

    let updatedDocList = currentDocList;

    // Convert view → edit
    if (isEditable && isSupported) {
      updatedDocList = this.authenticationService.cmFunctions.getEditFromView(functionCode) as MidasFunctions;
    }

    // Apply special handling only after conversion
    if (isEditable && updatedDocList === 'FCI') {
      /**
       * FEE - Encounter Focus Entry - Inquiry Mode -FCI
       * FPE - Patient Focus Entry - Inquiry Mode -FCI
       */
      updatedDocList = encounterOID ? 'FEE' : 'FPE';
    }

    return updatedDocList;
  }
}
