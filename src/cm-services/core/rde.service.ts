import { EventEmitter, Injectable, Output } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SelectItem } from 'primeng/api';
import {
  CoreService as ApiCoreService,
  EmployeeService,
  FileDictTerm,
  FocusCriteriaDefnRDECriteria,
  FocusCriteriaDefnRDEMandatoryFields,
  RDEEmpLUResults,
  RDEFormInfo,
  RDEParameters,
  RDEService,
  UserFormDefnGrid,
  UserFormDefnRDEGrids,
  UserFormForm,
  UserFormForms,
  UserFormGetParams,
} from 'projects/cm-midas-api';
import { UIUXSaveReturnValues } from 'projects/cm-midas-api/model/uIUXSaveReturnValues';
import { BehaviorSubject, interval, map, Observable, of, Subscription, switchMap } from 'rxjs';
import { RDEFormTypeWithMandatory } from 'src/cm-model/form-definition';
import { Patient } from 'src/cm-model/public-api';
import { AuthenticationService, PatientService } from '../public-api';
import { SessionStorageService } from './session-storage.service';

export interface RdeFormStateParameters {
  PatientOID: number;
  EncOID: number;
  EventDate: string;
  FacilityOID: number;
  FormName: string;
  FormOrigin: string;
  SearchType: string;
  LastNameSearch: string;
  FirstNameSearch: string;
  IDNumberSearch: string;
  IDTypeSearch: string;
  WorkOID: number;
  PRForms: SelectItem[];
  RiskForms: SelectItem[];
  FormOID?: number;
  LockID?: number;
  EmployeeOID?: number;
  EmployeeName?: string;
  EmployeeCode?: string;
  EmployeeJobTitle?: string;
  EmployeeDepartment?: string;
}

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})

/** Service class used to retrieve rde risk and patient relation forms */
export class RdeService {
  /** Private Members */
  private rdeFormStateParams$ = new BehaviorSubject<RdeFormStateParameters>(null);
  private _isRdeAccessLoaded = false;
  private _rdeFormName = '';
  private _rdeFormMandatoryObj = {};
  /** RDE grid DB fields -> predefined members, cached per fileman file number (legacy `mhtRDEGrids`). */
  private readonly _rdeGridsByFile: Record<number, Record<string, UserFormDefnGrid>> = {};

  /** Public Members */

  /** notifyFormHeader - an event emitter intended to tell the RDE form header that a change has occurred */
  @Output() notifyFormHeader = new EventEmitter();

  /** Broadcast launch form event/action (Focus Unauthenticated) */
  @Output() launchForm = new EventEmitter();

  /** Broadcast close form event/action (Focus Unauthenticated) */
  @Output() closeForm = new EventEmitter();

  /** Broadcast save form event/action (Focus Unauthenticated) */
  @Output() saveForm = new EventEmitter();

  /** Broadcast toggling form complete event/action */
  @Output() toggleFormComplete = new EventEmitter();

  /** Broadcast submit form event/action (RDE) */
  @Output() submitForm = new EventEmitter();

  /** Broadcast cancel form event/action (RDE) */
  @Output() cancelForm = new EventEmitter();

  /** Identifies form preview mode */
  public formPreviewMode = false;

  /** Hides form complete toggle when not appropriate for form type */
  public hideFormCompleteToggle = false;

  /** displays closeForm modal, if applicable */
  public displayCloseFormModal = true;

  /** RDE Form Header Prefix */
  public rdeFormHeaderPrefix = '';

  /** The selected patient object as laid out in PatientColumnHeaders.  */
  public selectedPatient: Patient = null;

  /** Tracks if form entry page is displayed */
  public formEntry = false;

  /** Tracks form completed property for RDE Footer */
  public formCompleted = false;

  /**
   * rdeFormName property getter
   */
  public get rdeFormName(): string {
    return this._rdeFormName;
  }

  /**
   * rdeFormName property setter
   */
  public set rdeFormName(value: string) {
    this._rdeFormName = value;
  }

  /**
   * isRdeAccessLoaded  getter only property
   */
  public get isRdeAccessLoaded(): boolean {
    return this._isRdeAccessLoaded;
  }
  /** Event Parameter Filter Behaviour Subject */
  public eventFilterParams = new BehaviorSubject(null);
  /** parameters definition */
  public siteParameters = {
    RDEAffectedIndividualHelp:
      'Select Patient or Non-Patient directly affected by the event. Non-patients can include employees, visitors, devices, or others.',
    RDEEmployeeScreenActive: false,
    RDEEncounterPostIncidentDisplayCriteria: '',
    RDEEventDateHelp: 'Enter the date the event occurred.',
    RDEFacilityHelp: 'Select the name of the Facility where the event occurred.',
    RDEHomePageURL: '',
    RDEIgnoreDischDateEncTypes: false,
    FacilityIsDictionary: true,
    RDEPatRelScreenActive: false,
    RDERelatedFacilitiesForPatientLookup: '',
    RDERiskScreenActive: false,
    RDEWebPath: '',
    TimeoutRDEWebApp: 1200,
    TimeoutFocusStudyWebApp: 1200,
    RDERiskDescription: '',
    RDEPatrelDescription: '',
    RDEEmployeeHealthDescription: '',
    RDEGeneralInstructions: '',
  };
  /** mode for service (RDE or Focus (Unauthenticated)) */
  public appMode = '';
  /** total time user has before session timesout (default = 1200 seconds) */
  private timeout = 1200;
  /** session timeout (interval in miliseconds) */
  private timeElapsed = interval(1000);
  /** timeoutSubscription - A subscription object to subscribe to the timeout event */
  private timeoutSubscription: Subscription;
  /** timeoutExpired - A boolean determining whether or not the timeout interval is still active */
  public timeoutExpired: boolean;
  /** session timeout keepalive (interval in miliseconds) */
  private timeoutKeepAliveCheck = interval(60000);
  /** timeoutKeepAliveSubscription - A subscription object to subscribe to the keepalive event */
  private timeoutKeepAliveSubscription: Subscription;
  /** timeoutKeepAlive - A boolean indicating whether or not the keepalive timed out */
  public timeoutKeepAlive = false;

  /** originalSource - A string identifying source of information */
  public originalSource: string;
  /** flag to control the visibility for RDE and Focus */
  public isReady = new BehaviorSubject<boolean>(true);

  public remainingTime = new BehaviorSubject<string>('');

  /** Identifies if RDE is configured for any eligible module */
  public rdeAccess = false;
  /** removes radio button selection when only one form type is available */
  public singleFormType: string;
  /** Text to display when only one form type is available */
  public singleFormTypeDisplayText: string;

  /** rde constructor */
  public constructor(
    private authenticationService: AuthenticationService,
    public patientService: PatientService,
    public modalService: BsModalService,
    private apiCoreService: ApiCoreService,
    private apiRdeService: RDEService,
    private sessionStorage: SessionStorageService,
    private apiEmployeeService: EmployeeService
  ) {
    this.loadSiteParameters();
    const rdeFormParams = this.sessionStorage.getItemAsValue<RdeFormStateParameters>('RdeFormParams');
    if (rdeFormParams) {
      this.setFormStateParams(rdeFormParams);
    }
  }

  /** get RDE site parameter values */
  private loadSiteParameters(): void {
    // Get TIMEOUT site parameters
    this.apiCoreService?.getSiteParameter('TIMEOUT - RDE WEB APP')?.subscribe((parameter) => {
      this.siteParameters.TimeoutRDEWebApp = parameter === '' ? 1200 : Number(parameter);
    });
    this.apiCoreService?.getSiteParameter('TIMEOUT - FOCUS STUDY WEB APP')?.subscribe((parameter) => {
      this.siteParameters.TimeoutFocusStudyWebApp = parameter === '' ? 1200 : Number(parameter);
    });

    // getFormOptions group
    this.getFormOptions(0).subscribe((formOptions: RDEParameters) => {
      this._isRdeAccessLoaded = true;
      if (formOptions) {
        this.siteParameters.FacilityIsDictionary = formOptions.FacilityIsDictionary;
        this.siteParameters.RDEGeneralInstructions = formOptions.RDEGeneralInstructions;
        if (formOptions.EventDateHelpText) {
          this.siteParameters.RDEEventDateHelp = formOptions.EventDateHelpText;
        }
        if (formOptions.FacilityHelpText) {
          this.siteParameters.RDEFacilityHelp = formOptions.FacilityHelpText;
        }
        if (formOptions.OccurredOnHelpText) {
          this.siteParameters.RDEAffectedIndividualHelp = formOptions.OccurredOnHelpText;
        }
        this.siteParameters.RDERiskScreenActive = formOptions.RDERiskScreen;
        this.siteParameters.RDEPatRelScreenActive = formOptions.RDEPatrelScreen;
        this.siteParameters.RDEEmployeeScreenActive = formOptions.RDEEmployeeScreen;
        if (
          this.siteParameters.RDERiskScreenActive ||
          this.siteParameters.RDEPatRelScreenActive ||
          this.siteParameters.RDEEmployeeScreenActive
        ) {
          this.rdeAccess = true;
        }
        // Identify single form types, if applicable
        if (this.siteParameters.RDERiskScreenActive && !this.siteParameters.RDEPatRelScreenActive && !this.siteParameters.RDEEmployeeScreenActive) {
          this.singleFormType = 'risk';
          this.singleFormTypeDisplayText = 'Risk Events';
        }
        if (!this.siteParameters.RDERiskScreenActive && this.siteParameters.RDEPatRelScreenActive && !this.siteParameters.RDEEmployeeScreenActive) {
          this.singleFormType = 'pt-relation';
          this.singleFormTypeDisplayText = 'Patient Relations Events';
        }
        if (!this.siteParameters.RDERiskScreenActive && !this.siteParameters.RDEPatRelScreenActive && this.siteParameters.RDEEmployeeScreenActive) {
          this.singleFormType = 'employee-health';
          this.singleFormTypeDisplayText = 'Employee Health Events';
        }
        this.siteParameters.RDERiskDescription = formOptions?.RDERiskDescription || '';
        this.siteParameters.RDEPatrelDescription = formOptions?.RDEPatrelDescription || '';
        this.siteParameters.RDEEmployeeHealthDescription = formOptions?.RDEEmployeeHealthDescription || '';
      }
    });
    // individual site parameters (RDE)
    this.apiCoreService?.getSiteParameter('RDE ENCOUNTER POST INCIDENT DISPLAY CRITERIA')?.subscribe((parameter) => {
      this.siteParameters.RDEEncounterPostIncidentDisplayCriteria = parameter;
    });
    this.apiCoreService?.getSiteParameter('RDE HOME PAGE URL')?.subscribe((parameter) => {
      this.siteParameters.RDEHomePageURL = parameter;
    });
    this.apiCoreService?.getSiteParameter('RDE IGNORE DISCH DATE ENC TYPE')?.subscribe((parameter) => {
      this.siteParameters.RDEIgnoreDischDateEncTypes = parameter === 'Y';
    });
    this.apiCoreService?.getSiteParameter('RDE RELATED FACILITIES FOR PATIENT LOOKUP')?.subscribe((parameter) => {
      this.siteParameters.RDERelatedFacilitiesForPatientLookup = parameter;
    });
    this.apiCoreService?.getSiteParameter('RDE WEB PATH')?.subscribe((parameter) => {
      this.siteParameters.RDEWebPath = parameter;
    });
  }

  /**  Service to get form list from web service
   * @param module - the module the user is in (RSK or PTRL)
   * @returns observable (UserFormForms)
   */
  public getFormList(module: string): Observable<UserFormForms> {
    const auth = this.authenticationService.isGuestUser();
    return this.apiRdeService.getFormList(module, auth);
  }

  /**  Service to get form info from web service
   * @param formOID - the oid of the form
   * @returns observable (RDEFormInfo)
   */
  public getFormInfo(formOID: number): Observable<RDEFormInfo> {
    return this.apiRdeService.getFormInfo(formOID);
  }

  /**  Service to get form module global options
   * @param formOID - the oid of the form
   * @returns observable (RDEParameters)
   */
  public getFormOptions(formOID: number): Observable<RDEParameters> {
    return this.apiRdeService.getFormOptions(formOID);
  }

  /** HTTP post rest call to save user form
   * @param payload is the UserFormForm object
   * @param accessLogID is the access log ID
   * @returns observable (UIUXSaveReturnValues)
   */
  public postRDEUserForm(payload: UserFormForm, accessLogID: number): Observable<UIUXSaveReturnValues> {
    return this.apiRdeService.saveForm(accessLogID, payload);
  }

  /** setFileLinks sets the File Links for RDE episodes
   *  @param payload is the a Array Of FileDictTerm
   *  @param params is the a UserForm Get Params.
   *  @returns Cache return result string.For ex: "1" which means success
   */

  public setFileLinks(payload: FileDictTerm[], params: UserFormGetParams): Observable<string> {
    return this.apiRdeService.setFileLinks({ Item1: params, Item2: payload });
  }
  /** Close all modals
   *  @returns observable (boolean)
   */
  public closeAllModals(): Observable<boolean> {
    for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
      this.modalService.hide(i);
    }
    return of(true);
  }
  /** notify rde form has been selected
   * @param canSelectedForm The form the user has chosen (also allows true/false to show/hide header)
   */
  public showFormHeader(canSelectedForm: boolean): void {
    // Update form prefix for Focus (Unauthenticated)
    this.rdeFormHeaderPrefix = this.authenticationService.isAppModeRDE() ? 'Form Selected ' : 'Focus';

    this.notifyFormHeader.emit(canSelectedForm);
  }

  /** Returns timeout display in mm:ss
   * @param elapsed is the time elapsed from timeout (in seconds)
   * @return timeout display string for app header
   */
  public getTimeoutDisplay(elapsed: number): string {
    elapsed = elapsed * 1000;
    const total = this.timeout * 1000;
    const remaining = total - elapsed;
    const min = Math.floor(remaining / 60000);
    const sec = ((remaining % 60000) / 1000).toFixed(0);
    return min.toString().padStart(2, '0') + ':' + sec.toString().padStart(2, '0') + ' Until Timeout';
  }

  /** Starts Timeout Subscription
   * @param appMode is mode for which service is invoked (RDE or FOCUS (Unauthenticated))
   */
  public startTimeout(appMode: string): void {
    this.appMode = appMode;
    this.authenticationService.clearAppMode();
    this.timeout =
      appMode === 'RDE' ? this.siteParameters.TimeoutRDEWebApp : this.siteParameters.TimeoutFocusStudyWebApp;
    this.remainingTime.next(this.getTimeoutDisplay(0));
    this.timeoutExpired = false;
    // Over-ride for testing
    // this.timeout = 30;
    // Timeout subscription (countdown by seconds)
    this.timeoutSubscription = this.timeElapsed.subscribe((val) => {
      this.remainingTime.next(this.getTimeoutDisplay(val));
      // console.log(this.timeOutDisplay);
      if (val > this.timeout) {
        this.timeoutExpired = true;
        this.stopTimeout();
      }
    });
    // Timeout Keep Alive subscription (checks for form activity every 60 seconds)
    this.timeoutKeepAliveSubscription = this.timeoutKeepAliveCheck.subscribe(() => {
      if (this.timeoutKeepAlive) {
        this.timeoutKeepAlive = !this.timeoutKeepAlive;
        this.resetTimeout();
      }
    });
  }
  /** Remove selected patient */
  public removeSelectedPatient(): void {
    this.selectedPatient = null;
  }

  /** Cleanup page */
  public cleanupHeader(): void {
    this.showFormHeader(false);
    this.patientService.clearPatient();
  }

  /** Stops Timeout Subscription */
  public stopTimeout(): void {
    if (!this.timeoutSubscription.closed) {
      this.timeoutSubscription.unsubscribe();
    }
    if (!this.timeoutKeepAliveSubscription.closed) {
      this.timeoutKeepAliveSubscription.unsubscribe();
    }
    // If timeout is not expired, reset display
    // This allows display to reflect new time as soon as session is restored to avoid briefly showing last time stopped.
    if (!this.timeoutExpired) {
      this.remainingTime.next(this.getTimeoutDisplay(0));
    } else {
      this.closeAllModals().subscribe(() => {
        // Otherwise, show expired session display and remove form header
        this.remainingTime.next('Session has expired.');
        if (!this.notifyFormHeader.closed) {
          this.cleanupHeader();
        }
      });
    }
  }

  /** Resets Timeout Subscription */
  public resetTimeout(): void {
    this.stopTimeout();
    this.startTimeout(this.appMode);
  }

  /** sets flag for checking if timeout should be reset to true - triggered by form activity */
  public toggleTimeoutCheck(): void {
    this.timeoutKeepAlive = true;
  }

  /** Get RDE Access based on timeout and parameter definition
   * @return boolean determining if rde access should be granted
   */
  public getAccess(): boolean {
    return this.timeoutExpired ? false : !this.rdeAccess ? false : true;
  }

  /**
   * Get Rde Form StateParams
   */
  public getFormStateParams(): Observable<RdeFormStateParameters> {
    return this.rdeFormStateParams$;
  }

  /**
   * Set Rde Form StateParams
   * @param rdeFormStateParams
   * @param storeParams
   */
  public setFormStateParams(rdeFormStateParams: RdeFormStateParameters, storeParams: boolean = false) {
    if (storeParams) {
      this.sessionStorage.setItem<RdeFormStateParameters>('RdeFormParams', rdeFormStateParams);
    }
    this.rdeFormStateParams$.next(rdeFormStateParams);
  }

  /**
   * Get RDE form mandatory fields info from DB.
   * @param RDETypeIndex
   */

  public getRDEFOrmMandatoryFields(RDETypeIndex: number): Observable<FocusCriteriaDefnRDEMandatoryFields> {
    if (!this._rdeFormMandatoryObj[RDETypeIndex]) {
      return this.apiRdeService.getUserFormDefnRDEMandGet(RDETypeIndex).pipe(
        switchMap((data) => {
          this._rdeFormMandatoryObj[RDETypeIndex] = data;
          return of(data);
        })
      );
    } else {
      return of(this._rdeFormMandatoryObj[RDETypeIndex] as FocusCriteriaDefnRDEMandatoryFields);
    }
  }

  /**
   * RDE Definition "Add Database fields" lookup. Not cached: the server excludes fields already loaded into the
   * work area, so the result depends on `workID` and on what the user added since.
   * @param filemanNo Fileman file number (11 Risk, 36 Pat Rel, 40 Emp Health)
   * @param workID Definition work area id (`fieldTabService.workId`)
   */
  public getDatabaseFields(filemanNo: number, workID: number): Observable<FocusCriteriaDefnRDECriteria> {
    return this.apiRdeService.getUserFormDefnRDEFields(filemanNo, workID);
  }

  /**
   * Release a removed DB field from the work area's "LOADED" list so the lookup offers it again (legacy UNLOAD^M2RDEDL1).
   * @param fieldID The DB field's key (`LocationToStore`, or `DDFieldLFN` for an extended field)
   * @param workID Definition work area id
   */
  public unloadDatabaseField(fieldID: string, workID: number): Observable<boolean> {
    return this.apiRdeService.userFormDefnRDEUnload(fieldID, workID);
  }

  /**
   * Predefined members of each RDE grid DB field, keyed by `GridDDFieldLfn` (legacy `mhtRDEGrids`).
   * Cached per file number, as `getRDEFOrmMandatoryFields` caches the required list, so a pill restore reuses it.
   * @param filemanNo Fileman file number (11 Risk, 36 Pat Rel, 40 Emp Health)
   */
  public getRdeGrids(filemanNo: number): Observable<Record<string, UserFormDefnGrid>> {
    const cached = this._rdeGridsByFile[filemanNo];
    if (cached) {
      return of(cached);
    }
    return this.apiRdeService.getUserFormDefnRDEGrids(filemanNo).pipe(
      map((data: UserFormDefnRDEGrids) => {
        const byLfn: Record<string, UserFormDefnGrid> = {};
        (data?.Grids ?? []).forEach((g) => {
          if (g?.GridDDFieldLfn) {
            byLfn[g.GridDDFieldLfn] = g;
          }
        });
        this._rdeGridsByFile[filemanNo] = byLfn;
        return byLfn;
      })
    );
  }

  /**
   * Get RDE form mandatory fields based on RDE Type.
   * @param functionCode
   */

  getRDEFormTypeMandatoryFields(functionCode) {
    const resultData: FocusCriteriaDefnRDEMandatoryFields[] = RDEFormTypeWithMandatory[functionCode]
      ? this._rdeFormMandatoryObj[RDEFormTypeWithMandatory[functionCode]]
      : [];
    return resultData;
  }
  /*
   * Update Event Parameter based on the Event Type and Risk class association
   * @param fieldId
   * @param filterName -For ex: "RiskMgmtIncParams"
   * @param filterParam - The response value from the API call getriskMgmtIncTypeClass for an EventType Selected
   */
  public updateEventParamFilter(fieldId: string = '', filterName: string = '', filterParam: string = '') {
    this.eventFilterParams.next({
      fieldId,
      filterName,
      filterParam,
    });
  }

  /**
   * RDE Employee lookup by name
   * @param facilityOID - Hospital OID for Employee Health (0 if no hospital selected)
   * @param lastName - Employee last name (empty string if not provided)
   * @param firstName - Employee first name (empty string if not provided)
   * @returns Observable<RDEEmpLUResults>
   */
  public rdeEmployeeLookupByName(
    facilityOID: number,
    lastName: string,
    firstName: string
  ): Observable<RDEEmpLUResults> {
    // Convert empty/null/undefined strings to undefined to exclude them from query parameters
    const lastNameParam = lastName?.trim() ? lastName : undefined;
    const firstNameParam = firstName?.trim() ? firstName : undefined;
    return this.apiEmployeeService.getEmployeeByName(facilityOID, undefined, lastNameParam, firstNameParam);
  }

  /**
   * RDE Employee lookup by number
   * @param facilityOID - Hospital OID for Employee Health (0 if no hospital selected)
   * @param empNo - Employee number/code
   * @returns Observable<RDEEmpLUResults>
   */
  public rdeEmployeeLookupByNumber(
    facilityOID: number,
    empNo: string
  ): Observable<RDEEmpLUResults> {
    // Convert empty/null/undefined string to undefined to exclude from query parameters
    const empNoParam = empNo?.trim() ? empNo : undefined;
    return this.apiEmployeeService.getEmployeeByNumber(facilityOID, empNoParam, undefined);
  }
}
