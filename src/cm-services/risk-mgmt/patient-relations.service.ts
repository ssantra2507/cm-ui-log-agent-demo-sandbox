import { Injectable } from '@angular/core';
import { RiskService, UserFormForm, PatientRelations, MidasFunctions } from 'projects/cm-midas-api';
import { LockingService } from 'src/cm-services/public-api';
/** injectable declaration for the risk event service */
@Injectable({
  providedIn: 'root',
})
/** Patient Relations Service provides the functionality for the Patient Relations page. */
export class PatientRelationsService {
  constructor(private apiRiskService: RiskService, private lockingService: LockingService) {}

  /** getPatientRelations retrieves the patient Relation from the database to present to the user.
   * Builds GET request using parameters provided:
   * @param encounterOID is the database OID for the encounter
   * @param patientOID is the database OID for the patient
   * @param episodeOID is the database OID for the episode
   * @param functionCode is the fuction code PRI for Patient Relations Inquiry or PRE for Patient Relations Entry
   * @param nonPatientName non patient name string if it exists
   */
  public getPatientRelations(
    encounterOID: number,
    episodeOID: number,
    functionCode: MidasFunctions,
    nonPatientName: string
  ) {
    return this.apiRiskService.getPatientRelations(encounterOID, episodeOID, functionCode === 'PRI', nonPatientName);
  }

  /** setPatientRelations takes a patientRelation object and sends it to the database to be saved.
   *  Builds POST request using the session ID pulled from session storage:
   *  serviceURL/patient/sessionID
   *  @param patientRelation is the patientRelation JSON object containing all data for the Patient Relation to be saved.
   */
  public setPatientRelations(patientRelations: PatientRelations, extScreenData: UserFormForm, saveOnly: number = 0) {
    return this.apiRiskService.setPatientRelations({
      Data: patientRelations,
      ExtScreenData: extScreenData,
      SaveOnly: saveOnly,
    });
  }

  /** removeLock takes a lock and sends it to the database to be removed.
   *  Builds POST request lock:
   *  serviceURL/core/unlock/sessionID
   *  @param lockID is the riskEvent lock to be removed
   */
  // TO DO - Convert this once Locking functionality is done
  removeLock(lockID: number) {
    return this.lockingService.removeLock(lockID);
    // To refactor again once the Locking Service is updated
  }

  /** createIncident takes in the incident date (Event Date) and creates an Incident identifier.
   * @param incidentDate is a string of the format MM/dd/YYYY which contains the incident date (event date)
   */
  public createIncident(incidentDate: string) {
    return this.apiRiskService.getPatientRelationMgmtNumber(incidentDate);
  }

  /** incidentExists checks if an incident exists.
   * @param EpisodeOID number representing the current episode identifier
   * @param IncidentNumber is the number to be checked to see if it exists.  This is a string identifier.
   */
  public isPatientRelIncidentUnique(OID: number, incidentNumber: string) {
    return this.apiRiskService.isPatientRelationIncidentUnique(OID, incidentNumber);
  }
}
