import { Injectable } from '@angular/core';
import moment from 'moment';
import {
  MidasFunctions,
  PatDemographics,
  PatExplorerDetails,
  PatExplorerNode,
  PatientService as ApiPatientService,
  PatLUParams,
  PatLUResults,
  PatLUResultsFunctionSpecific,
  RDEPatLUResults,
  RecentLUResults,
} from 'projects/cm-midas-api';
import { Patient, PatientLookupDetails } from 'src/cm-model/public-api';
import { BehaviorSubject, Observable, Subject, Subscription } from 'rxjs';
import { AuthenticationService } from './authentication.service';
import { LocalStorageService } from './local-storage.service';
import { CommonPropertiesService } from './common-properties.service';

/** Read-only employee detail rendered in the shared patient header's collapsible Employee bar
 *  (Workers Comp / Employee Health). Populated from the loaded WC/EH record. */
export interface EmployeeHeaderDetail {
  /** Employee display name (Last, First). */
  Name: string;
  /** Sex / DOB / Age summary line. */
  SexDobAge?: string;
  /** Job title. */
  JobTitle?: string;
  /** Employee number (hidden when the site param disables it). */
  EmployeeNo?: string;
  /** Whether to show the employee number (site param EMPLOYEE NUMBER DISPLAY?). */
  ShowEmployeeNo?: boolean;
  /** Department. */
  Department?: string;
  /** Active-employment flag/value. */
  ActiveEmployment?: string;
  /** Cost center. */
  CostCenter?: string;
  /** Termination date. */
  TerminationDate?: string;
  /** Employment status. */
  Status?: string;
}

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})



/** Patient Service Class Definition.  This is used to access REST services for Patient related
 * pages such as the Patient Header and Patient Lookup screens.
 */
export class PatientService {
  /** last patient shown in the patient header, used for current patient / encounter in patient lookup */
  private lastpatient: Patient = null;
  /** the currently patient object */
  private patient: Patient;
  /** boolean to identify whether a patient is selected or not */
  private patientSelected = false;
  /** patientType holds the type of patient information for the Patient Object.  It can be Patient, Encounter, Non-Patient. */
  private patientType = '';
  /** A subject we can subscribe to and update the patient in patient header */
  patientChange: Subject<Patient> = new Subject<Patient>();
  /** Expanded property which indicates whether the patient header is expanded or not. */
  private _expanded: boolean;

  /** selected non-patient name */
  private nonPatientName = '';

  /** Employee detail for the employee-keyed Risk forms (Workers Comp, Employee Health). When set,
   *  the shared patient header renders a collapsible read-only Employee bar instead of the plain
   *  one-line non-patient row. Guarded independently of the patient/encounter branches. */
  private employeeDetail: EmployeeHeaderDetail | null = null;

  /** Notify Logout Subscription */
  public notifyLogoutSubscription: Subscription;

  /** inExplorer boolean to track whether or not the user is inside patient explorer */
  public inExplorer = false;

  /** focusProces boolean to track if it is a Focus Process */
  public focusProcess = false;
  headerSectionValue: Subject<boolean> = new Subject();
  public InquiryValue = new BehaviorSubject<boolean>(null);

public patientLookupDetails =
new BehaviorSubject<PatientLookupDetails | null>(null);
  /** constructor method for the Patient Service
   * @param apiPatientService Patient Service
   * @param authenticationService Authentication Service
   * @param localStorage is the instance of LocalStorageService
   */
  constructor(
    public apiPatientService: ApiPatientService,
    private authenticationService: AuthenticationService,
    private localStorage: LocalStorageService,
    private commonProperties: CommonPropertiesService
  ) {
    this.notifyLogoutSubscription = this.authenticationService?.logoutEvent?.subscribe(() => {
      this.clearPatient();
    });
  }

  /** Gets whether or not there is a patient currently selected for the Patient Header */
  public isPatientSelected(): boolean {
    return this.patientSelected;
  }

  /** Determine whether the patient header should be expanded by default */
  public initializeExpansion(): void {
    this.expanded = this.commonProperties.getExpandHeader();
  }

  /** Toggles the Expanded flag for the Patient Header */
  public toggleExpansion(): void {
    this.expanded = !this.expanded;
  }

  /**
   * expanded property getter
   */
  public get expanded(): boolean {
    // Employee-keyed forms (Workers Comp / Employee Health) render a collapsible Employee bar, so
    // they participate in expansion. Other non-patient contexts stay collapsed (unchanged).
    let expandedValue: boolean =
      this.nonPatientName === '' || this.employeeDetail ? this._expanded : false;
    this.headerSectionValue.next(expandedValue);
    return expandedValue;
  }

  /**
   * expanded property setter
   */
  public set expanded(value: boolean) {
    if (this.nonPatientName === '' || this.employeeDetail) {
      this._expanded = value;
      this.commonProperties.setExpandHeader(value);
    }
  }

  /** value accessor method for getting the current patient
   * @returns Patient
   */
  public getPatient(): Patient {
    this.patientChange.next(this.patient);
    return this.patient;
  }

  /** Value accessor for getting the non-patient name
   * @returns Non-Patient Name
   */
  public getNonPatientName(): string {
    return this.nonPatientName;
  }

  /** Value accessor method for setting the patient
   * @param patient Patient
   */
  public setPatient(patient: Patient): void {
    this.clearNonPatient();
    this.patient = patient;
    this.lastpatient = patient;
    this.patientSelected = true;
    if (patient !== undefined && patient?.Info?.EncounterOID === 0) {
      this.patientType = 'Patient';
    } else {
      this.patientType = 'Encounter';
    }
  }

  /** getPatientType returns the value of the internal private variable patientType
   * @returns Patient Type
   */
  public getPatientType(): string {
    return this.patientType;
  }

  /** Get Last Patient retrieves the last patient set in the service regardless of clearing the patient header
   * @returns Last Patient
   */
  public getLastPatient(): Patient {
    return this.lastpatient;
  }

  /** Clears the current Patient  */
  public clearPatient(): void {
    this.patient = null;
    this.nonPatientName = '';
    this.employeeDetail = null;
    this.patientSelected = false;
  }

  /** Gets the Patient Demographic record
   * @param patientOID Patient ID
   * @param encounterOID Encounter ID
   * @returns Patient Demographics
   */
  public getPatDemo(patientOID: number, encounterOID: number = 0): Observable<PatDemographics> {
    return this.apiPatientService.getPatientDemographics(patientOID, encounterOID);
  }

  /** Performs a Patient Lookup using full parameters
   * @param params Patient Lookup parameters
   * @returns Patient
   */
  public lookUp(params: PatLUParams): Observable<PatLUResults> {
    return this.apiPatientService.getPatientInfoByParams(params);
  }

  /** Looks up the Patient using the function code and number
   * @param functionCode Function Code
   * @param eventNumber Event Number
   * @returns Patient
   */
  public lookUpByFunction(functionCode: MidasFunctions, eventNumber: string): Observable<PatLUResultsFunctionSpecific> {
    return this.apiPatientService.functionLookup(functionCode, eventNumber);
  }

  /** Performs a RDE Patient Lookup using Name, Event Date
   * @param Patient Lookup parameters
   * @param eventDate Event Date
   * @returns Patient
   */
  public rdeLookUpByName(params: PatLUParams, eventDate: string): Observable<RDEPatLUResults> {
    return this.apiPatientService.getPatientByName(params.FacilityOID, eventDate, params.LastName, params.FirstName);
  }

  /** Performs a RDE Patient Lookup using ID Number & Type
   *  Note: REST API requires IDType CODE (not OID), so 'IDTypeOID' param in this case references ID Type CODED VALUE.
   * @param Patient Lookup parameters
   * @param eventDate Event Date
   * @returns Patient
   */
  public rdeLookUpByID(params: PatLUParams, eventDate: string): Observable<RDEPatLUResults> {
    return this.apiPatientService.getPatientById(
      params.FacilityOID,
      params.IDNumber,
      String(params.IDTypeOID),
      eventDate
    );
  }

  /** Looks up the Next Patient when paginating through patient lookups
   * @returns Patient
   */
  public lookUpNext(): Observable<PatLUResults> {
    return this.apiPatientService.next();
  }

  /** Looks up the Previous patient when paginating through patient lookups
   * @returns Patient
   */
  public lookUpPrevious(): Observable<PatLUResults> {
    return this.apiPatientService.previous();
  }

  /** Looks up the Recent patients fpr the Patient Lookup screen
   * @returns Patients
   */
  public lookUpRecent(): Observable<RecentLUResults> {
    return this.apiPatientService.recent();
  }

  /** clears recent patient and encounter list
   * @returns confirmation
   */
  public clearRecent(): Observable<boolean> {
    return this.apiPatientService.clearRecentPatients();
  }

  /** Looks up the data for the Patient Explorer screen
   * @param patientOID number - Patient OID
   * @returns Patient data
   */
  public patientExplorerGet(patientOID: number): Observable<PatExplorerNode> {
    return this.apiPatientService.explore(patientOID);
  }

  /** Looks up the details for the Patient Explorer screen
   * @param patientOID number - Patient OID
   * @param encounterOID number - Encounter OID
   * @param level Level
   * @param global Gobal
   * @returns Patient details
   */
  public patientExplorerGetDetails(
    patientOID: number,
    encounterOID: number,
    level: string,
    global: string,
    listOfEncounterOIDs: string = ''
  ): Observable<PatExplorerDetails> {
    return this.apiPatientService.details(patientOID, encounterOID, global, listOfEncounterOIDs, level);
  }

  /** calculateMidasAge takes a string start date and a string end date
   *  and returns its midas age value as a string.
   * @param dateValue string that needs to be calculated for midas UI
   * @param endDate string for end date
   * @returns the midas age
   */
  public calculateMidasAge(startDate: string, endDate: string): string {
    if (!endDate || !startDate) {
      return '';
    }
    const endDateInput = moment(new Date(endDate));
    const startDateInput = moment(new Date(startDate));

    if (!endDateInput.isValid() || !startDateInput.isValid()) {
      return '';
    }

    const diffInYears = startDateInput.diff(endDateInput, 'years', true);
    const diffInYearsWhole = startDateInput.diff(endDateInput, 'years');
    const diffInDays = startDateInput.diff(endDateInput, 'days');
    const diffInMonths = Math.round(diffInDays / 30.4);

    let ageResult = diffInYearsWhole + 'Y';
    if (diffInYears < 3) {
      ageResult = diffInMonths.toString() + 'M';
      if (diffInDays <= 30) {
        ageResult = diffInDays + 'D';
        if (diffInDays < 0) {
          ageResult = '';
        }
      }
    }
    return ageResult;
  }

  /** Value accessor method for setting the non-patient and
   *  handling the non-patient header in collapsed form
   *  @param nonPatientName input name string for the non-patient
   *  @param boolean showing whether it is focus process
   */
  public setNonPatient(nonPatientName: string, focusProcess = false): void {
    this.clearLastPatient();
    this.nonPatientName = nonPatientName;
    this.focusProcess = focusProcess;
    this.expanded = false;
    this.patientSelected = true;
  }

  /** Sets the employee context for the collapsible Employee bar in the shared patient header
   *  (Workers Comp / Employee Health). The header renders the employee's read-only detail; the bar
   *  defaults to collapsed but can be expanded (unlike a plain non-patient row).
   *  @param detail the read-only employee detail to display, or null to clear.
   */
  public setEmployee(detail: EmployeeHeaderDetail | null): void {
    this.clearLastPatient();
    this.patient = null;
    this.employeeDetail = detail;
    this.nonPatientName = detail?.Name ?? '';
    this.focusProcess = false;
    this.patientSelected = !!detail?.Name;
    if (detail?.Name) {
      // Employee bar defaults to collapsed on (re)selection.
      this._expanded = false;
      this.commonProperties.setExpandHeader(false);
    }
  }

  /** Value accessor for the current employee detail (null when not an employee-keyed context). */
  public getEmployeeDetail(): EmployeeHeaderDetail | null {
    return this.employeeDetail;
  }

  /** Clears the employee context (Workers Comp / Employee Health). */
  public clearEmployee(): void {
    this.employeeDetail = null;
    this.nonPatientName = '';
    this.patientSelected = false;
    this.initializeExpansion();
  }

  /** clear last patient method will clear the last patient. */
  public clearNonPatient(): void {
    this.nonPatientName = '';
    this.employeeDetail = null;
    this.initializeExpansion();
    this.patientSelected = false;
  }

  /** clear last patient method will clear the last patient. */
  public clearLastPatient(): void {
    this.lastpatient = null;
  }

  /** Method to be called by Patient Explorer whenever entering the explorer page, to denote user presence in the Patient Explorer */
  public enterExplorer(): void {
    this.inExplorer = true;
  }

  /** Method to be called by Patient Explorer whenever leaving the explorer page, to denote user presence is no longer in the Patient Explorer */
  public leaveExplorer(): void {
    this.inExplorer = false;
  }
}
