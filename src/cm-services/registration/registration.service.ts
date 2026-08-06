import { Injectable } from '@angular/core';
import {
  EncounterEncounterIDNumbers,
  MedicalHistory,
  MedicalHistoryExtendedScreenTuple,
  MidasFunctions,
  Patient,
  PatientExtendedScreenTuple,
  PatientPatientIDNumbers,
  RegistrationService as ApiRegistrationService,
  UIUXPatRegIDTypes,
  UserFormForm,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})
/** Registration Service Class Definition.  This is used to access REST services for Registration related
 * pages such as the Patient Registration screen.
 */
export class RegistrationService {
  /** constructor method for the Registration Service
   * @param apiRegistrationService Registration Service
   */
  constructor(private apiRegistrationService: ApiRegistrationService) {}

  /** Looks up the data for the Patient Registration screen
   * @param patientOID is the database OID for the patient.
   * @returns Patient registration
   */
  public getPatientRegistration(
    patientOID: number,
    functionCode: MidasFunctions
  ): Observable<PatientExtendedScreenTuple> {
    return this.apiRegistrationService.getPatientRegistration(patientOID, functionCode === 'REGI');
  }

  /** savePatientRegistration takes the patientData object and sends it to the database to be saved.
   * @param patientData is the patientData JSON object containing all data for the Risk Event to be saved.
   * @returns Save results
   */
  public savePatientRegistration(patient: Patient, extScreenData: UserFormForm, saveOnly: number): Observable<number> {
    return this.apiRegistrationService.savePatientRegistration({
      Data: patient,
      ExtScreenData: extScreenData,
      SaveOnly: saveOnly,
    });
  }

  /** Looks up the data for the Medical History screen (PMHE entry / PMHI inquiry).
   * @param patientOID is the database OID for the patient.
   * @param functionCode is the function code the screen was launched with.
   * @returns Medical History plus its extended screen (User Fields) definition
   */
  public getMedicalHistory(
    patientOID: number,
    functionCode: MidasFunctions
  ): Observable<MedicalHistoryExtendedScreenTuple> {
    return this.apiRegistrationService.getMedicalHistory(patientOID, functionCode === 'PMHI');
  }

  /** saveMedicalHistory takes the medical history object and sends it to the database to be saved.
   * @param medicalHistory is the MedicalHistory JSON object containing all data to be saved.
   * @param extScreenData is the User Fields data.
   * @param saveOnly 1 when the user pressed Save (stay on the screen), null on Save & close.
   * @returns Save results - a negative number means the save failed.
   */
  public saveMedicalHistory(
    medicalHistory: MedicalHistory,
    extScreenData: UserFormForm,
    saveOnly: number
  ): Observable<number> {
    return this.apiRegistrationService.saveMedicalHistory({
      Data: medicalHistory,
      ExtScreenData: extScreenData,
      SaveOnly: saveOnly,
    });
  }

  /** duplicateUniversalIDCheck checks to see if the universal ID already exists on another patient.
   * @param patientOID Patient OID
   * @param UNVID UNV ID
   * @returns Duplicate check results
   */
  public duplicateUniversalIDCheck(patientOID: number, UNVID: string): Observable<string> {
    return this.apiRegistrationService.duplicateUIDCheck(patientOID, UNVID);
  }

  /** getIDTypes gets the valid ID Types for Patient Registration
   */
  public getIDTypes(): Observable<UIUXPatRegIDTypes> {
    return this.apiRegistrationService.getIdTypes();
  }

  /** getIdValidation returns validation of IDs.
   * @param idArray is an array of IDs.
   * @returns validation
   */
  public getIdValidation(idArray: EncounterEncounterIDNumbers[]): Observable<PatientPatientIDNumbers[]> {
    return this.apiRegistrationService.validateIDs(idArray);
  }
}
