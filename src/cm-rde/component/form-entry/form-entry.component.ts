import { Location } from '@angular/common';
import {
  AfterViewChecked,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { SelectItem } from 'primeng/api';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { updateFormValidity } from 'src/cm-core/classes/utilities';
import { CanComponentDeactivate } from 'src/cm-core/guards/canDeactivate.guard';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLog,
  AccessLogAction,
  EmployeeService,
  MidasAppMode,
  RDEReturnValue,
  RDESaveButtonDisplay,
  UserFormField,
  UserFormForm,
  UserFormGetParams,
} from 'projects/cm-midas-api';
import { GetDefaultAccessLog, Patient } from 'src/cm-model/public-api';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';
import { RdeFormStateParameters, RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  EmployeeHeaderDetail,
  LockingService,
  PatientService,
} from 'src/cm-services/public-api';
import { Subject, Subscription } from 'rxjs';
import { mergeMap, takeUntil } from 'rxjs/operators';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Feature component for user-defined forms */
@Component({
  standalone: false,
  selector: 'lib-cm-app-rde-form-entry',
  templateUrl: './form-entry.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./form-entry.component.css'],
})

/** Export Class for FormEntryComponent Component */
export class FormEntryComponent
  extends CleanUpComponent
  implements OnInit, OnDestroy, CanComponentDeactivate, AfterViewChecked
{
  /** Extended Screen Data object */
  extScreenData: UserFormForm;
  /** Successful save data that comes back after a save post */
  saveSuccessData: RDEReturnValue;
  /** default successful save text if no custom text */
  defaultSaveText = 'Thank you for taking the time to report this event and make our facility a safer place for all';
  /** View child to bring user fields back to this form on save  */
  @ViewChild(UserFieldsComponent) child: UserFieldsComponent;
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultFocusEntryForm();
  /** submitForm Subscription */
  submitFormSubscription: Subscription;
  /** cancelForm Subscription */
  cancelFormSubscription: Subscription;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  attachModalRef: BsModalRef;
  /** accessLog used for audit logs */
  accessLog: AccessLog;
  /** ID used for saving RDE Forms */
  accessLogID: number;
  /** boolean for determining if form entry has been saved successfully */
  formSaved = false;
  /** boolean for showing new entry button */
  showNewEntryBtn = false;
  /** boolean for showing close rde button */
  showCloseRDEBtn = false;
  /** formOID URL Parameter */
  formOIDParam: number;
  /** patientOID URL Parameter */
  patientOIDParam: number;
  /** encOID URL Parameter */
  encOIDParam: number;
  /** eventDate URL Parameter */
  eventDateParam: string;
  /** facilityID URL Parameter */
  facilityOIDParam: number;
  /** workID URL Parameter */
  workIDParam: number;
  /** employeeOID URL Parameter */
  employeeOIDParam: number;
  /** employee name from state parameters */
  employeeName: string;
  /** employee number from state parameters */
  employeeCode: string;
  /** employee job title from state parameters */
  employeeJobTitle: string;
  /** employee department from state parameters */
  employeeDepartment: string;
  /** formName URL Parameter */
  formName: string;
  /**  searchType URL Parameter */
  searchType: string;
  /**  formOrigin Parameter */
  formOrigin: string;
  /**  lastNameSearch URL Parameter */
  lastNameSearch: string;
  /**  firstName URL Parameter */
  firstNameSearch: string;
  /**  idNumberSearch URL Parameter */
  idNumberSearch: string;
  /**  idTypeSearch URL Parameter */
  idTypeSearch: string;
  /** the lockid of the user form, used to unlock form if necessary */
  lockId: number;
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Episode OID */
  episodeOID = 0;
  /** payload */
  payload: UserFormGetParams = {};
  /** PRForms */
  PRForms: SelectItem[];
  /** RiskForms */
  RiskForms: SelectItem[];
  /**
   * The below two variables are specific to a form where there is Risk Event Type
   and Risk Event Parameters for a given Risk Event form */
  /**
   * Risk Event Type Field */
  eventTypeField: UserFormField[] = [];
  /* Risk Event Parameters Field*/
  riskParamField: UserFormField;
  takeOnce: boolean = true;

  /** Unsubscribe Form State Params  */
  private unsubscribeFormStateParams$: Subject<boolean> = new Subject();

  private filterDataSet;

  /** symplr Tools Menu array */
  protected symplMenuItems: ISymplMenuItem[] = [
    {
      key: 'help',
      text: 'Help',
      icon: 'si-help-circle',
    },
  ];

  /** used to remove lock on browser close */
  @HostListener('window:pagehide') pagehideHandler() {
    this.unsubscribeFormStateParams$.next(true);
    this.unsubscribeFormStateParams$.complete();
  }

  @HostListener('wheel')
  onWheel() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  @HostListener('touchend')
  onTouchEnd() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  @HostListener('window:orientationchange')
  onOrientationChange() {
    this.typeAh.updateTypeAheadPosition(0);
  }

  /** constructor for FormEntryComponent
   * @param authenticationService - AuthenticationService - Used to manage user credentialling and information
   * @param rdeService - RdeService - Used for various RDE needs - Session Timer, header, etc
   * @param emrLinkingService - EMRLinkService used for processing EMRLink functionality in URL's
   * @param patientService - Patient Service - Used to set patient and get patient information
   * @param route - ActivatedRoute - Used to navigate
   * @param accessLogService - AccessLogService - Used to track user access.
   * @param router - Router
   * @param location - Location,
   * @param lockingService - Locking Service - Used to manage patient locks
   * @param rulesService - Service used to execute custom defined rules
   * @param coreService - Core Service to access user fields methods
   * @param helpService is the instance of Help Service.
   * @param toastr is the service that provides toastr popup alerts
   * @param changeDetectorRef is the change detector reference service
   * @param modalService is the service that manages modal windows
   * @param fb is the form builder
   */
  constructor(
    public authenticationService: AuthenticationService,
    public rdeService: RdeService,
    public emrLinkingService: EMRLinkService,
    public patientService: PatientService,
    public route: ActivatedRoute,
    public accessLogService: AccessLogService,
    public router: Router,
    public location: Location,
    private lockingService: LockingService,
    public rulesService: RulesService,
    public coreService: CoreService,
    protected helpService: HelpService,
    protected toastr: ToastrService,
    protected changeDetectorRef: ChangeDetectorRef,
    public modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    private typeAh: TypeaheadService,
    protected toastService: ToastNotificationService,
    private employeeService: EmployeeService
  ) {
    super();
    // app-footer-rde events
    this.submitFormSubscription = this.rdeService.submitForm.subscribe(() => {
      this.saveForm();
    });
    this.cancelFormSubscription = this.rdeService.cancelForm.subscribe(() => {
      this.goBack();
    });
  }

  /** destroy */
  ngOnDestroy(): void {
    if (this.lockId) {
      this.lockingService.removeLock(this.lockId);
    }
    this.rdeService.cleanupHeader();
    this.rdeService.stopTimeout();
    /** Destroy app-footer subscriptions */
    this.submitFormSubscription.unsubscribe();
    this.cancelFormSubscription.unsubscribe();

    this.unsubscribeFormStateParams$.next(true);
    this.unsubscribeFormStateParams$.complete();
    // AB#1778958: leaving without saving exits the form's entry row (Access / Data Saved No); a save hands the row
    // to the server with the RDE save (postRDEUserForm), which closes it
    if (this.accessLogID > 0 && !this.formSaved) {
      this.accessLogService
        .addAuditLog(this.accessLogService.setAccessLogAction(AccessLogAction.Cancel, this.accessLogID, { ...this.accessLog }))
        .subscribe({ error: (err) => console.log(err) });
    }
    super.ngOnDestroy();
  }

  /** initialize code for retrieving and loading udfs */
  ngOnInit() {
    this.rdeService.formEntry = true;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    this.rdeService.startTimeout('RDE');

    this.authenticationService.setSideBarState(false, false);

    this.subSink.sink = this.rdeService
      .getFormStateParams()
      .pipe(takeUntil(this.unsubscribeFormStateParams$))
      .subscribe((formStateParams: RdeFormStateParameters) => {
        if (formStateParams) {
          this.setFormValues(formStateParams);
          this.initRdeForm();
        }
      });
    this.subSink.sink = this.typeAh.typeAheadPosition().subscribe();
  }

  initRdeForm(): void {
    let patient: Patient;

    if (this.patientOIDParam && this.encOIDParam) {
      this.subSink.sink = this.getPatient(Number(this.patientOIDParam), Number(this.encOIDParam)).subscribe(
        (response) => {
          patient = response;
          this.patientService.setPatient(patient);
        },
        (err) => console.log(err)
      );
    }
    // Employee header will be set in getForm() callback after form data loads
    // For Employee Health forms, pass employeeOID as patientOID
    const entityOID = this.employeeOIDParam || this.patientOIDParam;
    this.getForm(
      this.formOIDParam,
      entityOID,
      this.encOIDParam,
      this.eventDateParam,
      this.facilityOIDParam,
      this.workIDParam
    );
    this.setAccessLogID(this.formOIDParam, entityOID, this.encOIDParam);
    this.rdeService.rdeFormName = this.formName;
    this.rdeService.showFormHeader(true);
  }

  public gotoNewEntry(): void {
    this.router.navigate(['/rde/home'], { replaceUrl: true });
  }

  /** After View Checked lifecycle event */
  ngAfterViewChecked(): void {
    if (this.changeDetectorRef) {
      this.changeDetectorRef.detectChanges();
    }
    /** The below code is required to filter the Risk Event Parameters dictionary based on the Risk Event Type Selected
     * if the form is of Risk Type and the Risk Event Type is associated with Risk Event Type Class- Bug# 860311
     */
    if (this.child?.theForm?.controls[this.eventTypeField[0]?.FieldID] && this.takeOnce) {
      this.child?.theForm?.controls[this.eventTypeField[0]?.FieldID].valueChanges
        .pipe(mergeMap((data) => this.coreService.getRiskMgmtIncTypeCLass(data?.OID)))
        .subscribe((response) => {
          const filter = response !== '' ? 'RiskMgmtIncParams' : null;
          this.rdeService.updateEventParamFilter(this.riskParamField?.FieldID, filter, response);
        });
      this.takeOnce = false;
    }
  }

  /** assigns all the form values from rde home route */
  private setFormValues(stateParameters: RdeFormStateParameters) {
    this.formOIDParam = this.route.snapshot.params.FormOID;
    if (stateParameters) {
      this.patientOIDParam = stateParameters.PatientOID;
      this.encOIDParam = stateParameters.EncOID;
      this.eventDateParam = stateParameters.EventDate;
      this.facilityOIDParam = stateParameters.FacilityOID;
      this.workIDParam = stateParameters.WorkOID;
      this.employeeOIDParam = stateParameters.EmployeeOID;
      this.employeeName = stateParameters.EmployeeName;
      this.employeeCode = stateParameters.EmployeeCode;
      this.employeeJobTitle = stateParameters.EmployeeJobTitle;
      this.employeeDepartment = stateParameters.EmployeeDepartment;
      this.formName = stateParameters.FormName;
      this.formOrigin = stateParameters.FormOrigin;
      this.searchType = stateParameters.SearchType;
      this.lastNameSearch = stateParameters.LastNameSearch;
      this.firstNameSearch = stateParameters.FirstNameSearch;
      this.idNumberSearch = stateParameters.IDNumberSearch;
      this.idTypeSearch = stateParameters.IDTypeSearch;
      this.PRForms = stateParameters.PRForms;
      this.RiskForms = stateParameters.RiskForms;
      this.lockId = stateParameters.LockID;
    }
  }

  /** getDefaultFocusEntryForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  getDefaultFocusEntryForm() {
    return this.fb.group({
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /** init method for setting the accessLogID used during RDE form saves
   * @param formOID - The OID of the form being accessed
   * @param patientOID - The OID of the patient the form is being loaded for
   * @param encOID - The OID of the patient encounter the form is being loaded for.
   */
  setAccessLogID(formOID, patientOID, encOID) {
    this.accessLog = GetDefaultAccessLog();
    this.accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Create, this.accessLogID, this.accessLog);
    this.accessLog.GenericID = formOID;
    this.accessLog.EncounterOID = encOID;
    this.accessLog.PatientOID = patientOID;

    this.subSink.sink = this.accessLogService.addAuditLog(this.accessLog).subscribe(
      (response) => {
        this.accessLogID = response;
      },
      (err) => console.log(err)
    );
  }

  /** used to set patient header information
   * @param patientOID - The OID of the patient
   * @param encounterOID - The OID of the encounter
   * @return retrieves patient information for header display
   */
  public getPatient(patientOID: number, encounterOID: number) {
    return this.patientService.getPatDemo(patientOID, encounterOID);
  }

  /** using canDeactivate guard to disable the layout form header.
   * @returns true. Always.
   */
  canDeactivate() {
    this.rdeService.showFormHeader(false);
    return true;
  }

  /** This function retrieves the user-defined forms for RDE
   * @param formOID - The OID for the form to retrieve from the database
   * @param patientOID - The OID for the patient to retrieve from the DB
   * @param encounterOID - The OID for the patient encounter
   * @param eventDate - The date of the event
   * @param facilityOID - The OID of the selected facility
   * @param workID - The Work OID retrieved from the init call
   */
  private getForm(
    formOID: number,
    patientOID: number,
    encounterOID: number,
    eventDate: string,
    facilityOID: number,
    workID = 1
  ) {
    const getParams = {
      PatientOID: patientOID,
      EncounterOID: encounterOID,
      WorkID: workID,
      FacilityOID: facilityOID,
      EventDate: eventDate,
      FormOID: formOID,
    };

    this.subSink.sink = this.coreService.requestUserFormGet(getParams).subscribe((response) => {
      this.extScreenData = response;
      if (!this.lockId) {
        this.lockId = response.LockID;
      }
      // Set employee header and EmployeeOID after form data loads (for Employee Health forms)
      if (this.employeeOIDParam && this.employeeName) {
        const mUser = this.authenticationService.getUser();
        // Only RDEEHE (Employee Health guest) is allowed to call getEmployee API for guest users
        // RRDE (Risk guest) and PRDE (Patient Relations guest) are blocked
        // If user is undefined or has no Code, treat as restricted (login not complete yet)
        const canCallEmployeeAPI = mUser?.Code &&
          (mUser.Code === MidasAppMode.RDEEHE ||
           (mUser.Code !== MidasAppMode.RRDE &&
            mUser.Code !== MidasAppMode.PRDE &&
            mUser.Code !== MidasAppMode.FOCUSRDE));

        // Use basic lookup details if API access not allowed
        if (!canCallEmployeeAPI) {
          const employeeDetail: EmployeeHeaderDetail = {
            Name: this.employeeName,
            JobTitle: this.employeeJobTitle,
            EmployeeNo: this.employeeCode,
            ShowEmployeeNo: true,
            Department: this.employeeDepartment,
          };
          this.patientService.setEmployee(employeeDetail);
        } else {
          // RDEEHE guest users and authenticated users: fetch full employee details from API
          this.subSink.sink = this.employeeService.getEmployee(this.employeeOIDParam).subscribe(
            (employeeInfo) => {
              const employeeDetail: EmployeeHeaderDetail = {
                Name: this.employeeName,
                SexDobAge: employeeInfo?.Birthdate
                  ? employeeInfo.Birthdate + ' (' + this.patientService.calculateMidasAge(new Date().toISOString(), employeeInfo.Birthdate) + ')'
                  : undefined,
                JobTitle: this.employeeJobTitle,
                EmployeeNo: this.employeeCode,
                ShowEmployeeNo: true,
                Department: this.employeeDepartment,
                ActiveEmployment: employeeInfo?.StatusActive,
                CostCenter: employeeInfo?.CostCenter?.Name,
                TerminationDate: employeeInfo?.DateOfTermination,
                Status: employeeInfo?.Status?.Name,
              };
              this.patientService.setEmployee(employeeDetail);
            },
            (err) => {
              console.error('Failed to fetch employee details. Falling back to basic details. Status:', err?.status);
              // Fallback to basic details if API call fails
              const employeeDetail: EmployeeHeaderDetail = {
                Name: this.employeeName,
                JobTitle: this.employeeJobTitle,
                EmployeeNo: this.employeeCode,
                ShowEmployeeNo: true,
                Department: this.employeeDepartment,
              };
              this.patientService.setEmployee(employeeDetail);
            }
          );
        }
        // Set EmployeeOID on the form data so it's included in the save
        this.extScreenData.EmployeeOID = this.employeeOIDParam;
      }
      this.filterDataSet = [];
      // The below code is applicable for a form which is of Risk Type and has the fields Event Type and Event Parameters
      this.eventTypeField = this.getRiskTypeAndParamFields(response?.RootField?.Fields, 'RiskEventTypes_8');
      this.filterDataSet = [];
      this.riskParamField = this.getRiskTypeAndParamFields(response?.RootField?.Fields, 'RiskParameters_139')[0];
    });
  }
  /** This function will loop through the data items
   * to find out the Risk EventType and Risk Event Parameters dictionary fields in the form to trigger
   * Risk Event Filtering */
  private getRiskTypeAndParamFields(data, dictField) {
    for (let i = 0; i < data?.length; i++) {
      if (data[i]?.Dictionary === dictField) {
        this.filterDataSet?.push(data[i]);
        break;
      } else {
        if (data[i]?.Fields?.length && this.filterDataSet?.length === 0) {
          this.getRiskTypeAndParamFields(data[i]?.Fields, dictField);
        }
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.filterDataSet;
  }
  /** called from UI to post a RDE save */
  async saveForm() {
    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(false);
    const userFieldRulesPassed = await this.child?.processOnSaveRules();
    //Trigger mandatory user fields validation before save
    let rdeMandatoryError = false;
    const formControls = this.child?.theForm?.controls;
    const model = this.child?.theModel;
    if (formControls && model?.isMandatory) {
      Object.keys(formControls).forEach((fieldID) => {
        const isMandatory = model.isMandatory.get(fieldID);
        const isVisible = model.isVisible.get(fieldID);

        if (isMandatory && isVisible) {
          const control = formControls[fieldID];
          const value = control?.value;

          if (value === null || value === undefined || value.toString().trim() === '') {
            rdeMandatoryError = true;
            control.setErrors({ required: true });
            control.markAsTouched();
          }
        }
      });
    }
    if (!rdeMandatoryError && this?.child?.theForm?.valid && userFieldRulesPassed) {
      updateFormValidity(this.child.theForm);
      // Preserve EmployeeOID before replacing extScreenData
      const employeeOID = this.extScreenData.EmployeeOID;
      this.extScreenData = this.child.userFieldsData();
      // Restore EmployeeOID if it was set (for Employee Health forms)
      if (employeeOID) {
        this.extScreenData.EmployeeOID = employeeOID;
      }
      // EMR Linking Update for original source (US 294628, TLB)
      if (this.rdeService.originalSource === 'EMR') {
        this.extScreenData.EMRFlag = true;
      }
      this.coreService.cleanupSecureCommentsFrom(this.extScreenData);
      this.subSink.sink = this.rdeService
        .postRDEUserForm(this.extScreenData, this.accessLogID)
        .subscribe((response) => {
          if (!response?.Result?.Status && response?.Result?.Message?.includes('Duplicate Event No')) {
            this.toastService.genericToast(
              'Cannot Save Form',
              'A record with this event number already exists.',
              'error'
            );
            return;
          }
          this.episodeOID = response.EpisodeOID;
          this.patientService.clearPatient();
          this.emrLinkingService.resetParameters();
          this.saveSuccessData = response.Result;
          this.showNewEntryBtn =
            this.saveSuccessData.RDESaveButtonDisplay.indexOf(RDESaveButtonDisplay.MakeAnotherEntry) > -1;
          this.showCloseRDEBtn = this.saveSuccessData.RDESaveButtonDisplay.indexOf(RDESaveButtonDisplay.CloseRDE) > -1;
          this.formSaved = true;
          // Set RDE File Links
          this.setFileLinks();
          // Hide rde-footer buttons
          this.rdeService.formEntry = false;
        });
    } else {
      // Invalid Form Message
      const invalidFieldCount = this.coreService.getInvalidControlNames(this.child.theForm).length;
      if (!invalidFieldCount) {
        this.toastService.ErrorToast();
      } else if (invalidFieldCount === 1) {
        this.toastService.genericToast('Cannot Save Form', 'A problem was found', 'error');
      } else {
        this.toastService.genericToast('Cannot Save Form', 'Multiple problems found', 'error');
      }
    }
  }

  /** function for going back to rde home component page */
  goBack() {
    this.router.navigateByUrl('/rde/home', {
      state: {
        FormOID: this.formOIDParam,
        PatientOID: this.patientOIDParam,
        EncOID: this.encOIDParam,
        EventDate: this.eventDateParam,
        FacilityOID: this.facilityOIDParam,
        WorkOID: this.workIDParam,
        FormName: this.formName,
        FormOrigin: this.formOrigin,
        SearchType: this.searchType,
        LastNameSearch: this.lastNameSearch,
        FirstNameSearch: this.firstNameSearch,
        IDNumberSearch: this.idNumberSearch,
        IDTypeSearch: this.idTypeSearch,
        PRForms: this.PRForms,
        RiskForms: this.RiskForms,
      },
      replaceUrl: true,
    });
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Entry');
  }

  /** attachFiles */
  AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'RDE', this.modalService);
  }

  /** countFiles */
  CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** Set File Links */
  setFileLinks() {
    this.payload = {
      PatientOID: this.patientOIDParam,
      EncounterOID: this.encOIDParam,
      FormOID: this.formOIDParam,
      EpisodeOID: this.episodeOID,
      ProviderOID: null,
      OrganizationOID: null,
      SessionID: null,
      WorkID: null,
      InquiryMode: this.isInquiryMode,
      GetProcessLookupFields: false,
      BasicInfoOnly: false,
      FacilityOID: null,
      EventDate: '',
      PreviewMode: false,
      PreviewBlockRules: false,
    };

    this.subSink.sink = this.rdeService.setFileLinks(this.theForm.value.Files, this.payload).subscribe(() => {});
  }
  /** Used by DOM to close any open modals when timeout expires
   * @returns access boolean promise
   */
  public checkAccess(): boolean {
    const accessAllowed = this.rdeService.getAccess();
    if (!accessAllowed) {
      for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
        this.modalService.hide(i);
      }
    }
    return accessAllowed;
  }
}
