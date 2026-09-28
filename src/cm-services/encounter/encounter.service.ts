import { Injectable } from '@angular/core';
import {
  EncounterService as ApiEncounterService,
  Encounter,
  EmergencyRoomExtendedScreenTuple,
  IDNoCheckDuplicateEncounter,
  MidasFunctions,
  DictItem,
  Int32BooleanTuple,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable } from 'rxjs';
/** injectable declaration for the encounter service */
@Injectable({
  providedIn: 'root',
})

/** Encounter service declaration */
export class EncounterService {
  /** Service constructor
   * apiEncounterService - ApiEncounterService
   */
  constructor(private apiEncounterService: ApiEncounterService) {}

  public newToastTrigger = new BehaviorSubject<boolean>(null);

  /** getEncounter retrieves the Encounter from the database to present to the user.
   * Builds GET request using parameters provided:
   * @param encounterOID is the database OID for the encounter
   * @param patientOID is the database OID for the patient
   * @param functionCode is the fuction code RI for Risk Event Inquiry or RE for OID for Risk Event Entry
   * @param NonPatient non patient name string if it exists
   * @return HTTP get object
   */
  public getEncounter(encounterOID: number, patientOID: number, functionCode: MidasFunctions) {
    return this.apiEncounterService.getEncounter(patientOID, encounterOID, functionCode === 'EI');
  }

  /** setEncounter takes a encounter object and sends it to the database to be saved.
   *  Builds POST request using the session ID pulled from session storage:
   *  @param encounter is the Encounter JSON object containing all data for the Encounter to be saved.
   */
  public setEncounter(encounter, saveOnly): Observable<number> {
    return this.apiEncounterService.setEncounter({
      Data: encounter,
      ExtScreenData: encounter.ExtScreen,
      SaveOnly: saveOnly,
    });
  }

  /** isEncounterTypeInpatient retrieves the Encounter type validation from the database.
   * Builds GET request using parameters provided:
   * @param encounterTypeOID is the OID for the encounterType
   */
  public isEncounterTypeInpatient(encounterTypeOID: number): Observable<boolean> {
    return this.apiEncounterService.encounterIsTypeInpatient(encounterTypeOID);
  }
  /** getDischarge retrieves the Encounter from the database to present to the user.
   * Builds GET request using parameters provided:
   * @param encounterOID is the database OID for the encounter
   * @param functionCode is the fuction code RI for Risk Event Inquiry or RE for OID for Risk Event Entry
   * @param NonPatient non patient name string if it exists
   */
  public getDischarge(encounterOID: number, functionCode: MidasFunctions): Observable<Encounter> {
    return this.apiEncounterService.getDischarge(encounterOID, functionCode === 'DI');
  }

  /** setDischarge takes a encounter object and sends it to the database to be saved.
   *  @param encounter is the Encounter JSON object containing all data for the Encounter to be saved.
   */
  public setDischarge(encounter: Encounter, saveOnly: number = 0): Observable<number> {
    return this.apiEncounterService.setDischarge(encounter, saveOnly);
  }

  /** isDischargeTypeOutpatient checks if encounter type is outpatient.
   * Builds GET request using parameters provided:
   * @param encounterOID is the database OID for the encounter
   */
  public isDischargeTypeOutpatient(encounterOID: number): Observable<boolean> {
    return this.apiEncounterService.dischIsOutpatient(encounterOID);
  }

  /** getMDCValue gets the MDC code and name based on the the DRGOID
   * Builds GET request using parameters provided:
   * @param DRGOID is the database OID for the DRG Dictionary Object
   */
  public getMDCValue(DRGOID: number): Observable<string> {
    return this.apiEncounterService.getDischargeMDC(DRGOID);
  }

  /** accountNumberValidation checks if the encounter is a duplicate or is a bad pattern (by Account Number)
   * Builds POST request using parameters provided:
   * /encounter/accountnumbervalidation/246519/4/240110591?Facility=5"
   * @param IDNoCheckDuplicateEncounter the object with TypeOID, EncOID,FacOID and IDNo(which is being checked)
   */
  public accountNumberValidation(idNoCheckDuplicate: IDNoCheckDuplicateEncounter): Observable<string> {
    return this.apiEncounterService.validateAccountNumber(idNoCheckDuplicate);
  }

  /** getProviderTypeMultiples will get the AllowMultiples value for a given Provider Type.
   * Builds GET request using parameters provided:
   * /encounter/allowmultipleprovider/"
   * @param provTypeOID is the Provider Type OID
   */
  public getProviderTypeMultiples(provTypeOID: number): Observable<boolean> {
    return this.apiEncounterService.allowMultipleProviders(provTypeOID);
  }

  /** getProviderTypeMultiples will get the AllowMultiples value for a list of Provider Types.
   * Builds Post request using parameters provided:
   * @param providers is array of DictItem where OID is provider type OID
   */
  public bulkAllowMultipleProviders(providers: Array<DictItem>): Observable<Array<Int32BooleanTuple>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiEncounterService.bulkAllowMultipleProviders(providers);
  }

  /** encounterAcctNumGetOID will return the OID of the Account Number Type
   *
   */
  encounterAcctNumGetOID(): Observable<number> {
    return this.apiEncounterService.getEncounterAcctNumOID();
  }

  /** getEmergencyRoom retrieves the Emergency Room record (plus extended-screen user fields) from the database.
   * Edit vs. read-only inquiry is role/permission-driven on the single screen; ERI resolves to inquiry mode.
   * @param encounterId is the database OID for the encounter
   * @param functionCode is the function code (ERE for entry, ERI for inquiry)
   */
  public getEmergencyRoom(
    encounterId: number,
    functionCode: MidasFunctions
  ): Observable<EmergencyRoomExtendedScreenTuple> {
    return this.apiEncounterService.getEmergencyRoom(encounterId, functionCode === 'ERI');
  }

  /** setEmergencyRoom sends an Emergency Room record to the database to be saved.
   * @param emergencyRoom the EmergencyRoomExtendedScreenTuple carrying the ER data + extended-screen user fields
   */
  public setEmergencyRoom(emergencyRoom: EmergencyRoomExtendedScreenTuple): Observable<number> {
    return this.apiEncounterService.setEmergencyRoom(emergencyRoom);
  }
}
