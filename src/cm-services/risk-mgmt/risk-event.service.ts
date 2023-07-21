import { EventEmitter, Injectable, Output } from '@angular/core';
import { MidasFunctions, RiskManagement, RiskService, SecureCommentInfo, UserFormForm } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { NonPatientDeleteModules } from 'src/cm-model/patient-relations';
import { RiskEvent } from 'src/cm-model/risk-event';

/** injectable declaration for the risk event service */
@Injectable({
  providedIn: 'root',
})
/** Risk Event Service provides tools to get and set risk events in the database.
 *  This service will connect to services which reside on the Cache server and are prefixed with /risk/episode
 */
export class RiskEventService {
  /** NotifyFromQM - Event Emitter to notify the Risk Event to disable CopytoQM button once QM Entry created successfully */
  @Output() notifyFromQM = new EventEmitter<boolean>();
  /** NotifyQMComments - Event Emitter to notify the Comments Component to copy the outcomes and Comments from Risk to QM Comments */
  @Output() notifyQMComments = new EventEmitter<boolean>();

  constructor(private apiRiskService: RiskService) {}

  /** getRiskEvent retrieves the Risk Event from the database to present to the user.
   * @param encounterOID is the database OID for the encounter
   * @param episodeOID is the database OID for the episode
   * @param functionCode is the fuction code RI for Risk Event Inquiry or RE for OID for Risk Event Entry
   * @param NonPatient non patient name string if it exists
   */
  public getRiskEvent(encounterOID: number, episodeOID: number, functionCode: MidasFunctions, nonPatientName: string) {
    return this.apiRiskService.getRiskManagement(episodeOID, encounterOID, nonPatientName, functionCode === 'RI');
  }
  /** Emit the Notification to disable QM button */
  public notifyQM(disableQmButton: boolean): void {
    this.notifyFromQM.emit(disableQmButton);
  }
  /** Emit the Notification to notify the Comments Component that outcomes and Comments from Risk event to be copied over to QM Event Comments Tab */
  public notifyRiskQMComments(risktoQMComments: string): void {
    this.notifyQMComments.emit(risktoQMComments ? true : false);
  }

  private static commentsCache = new Map<string, SecureCommentInfo>();

  /** getSecureComment retrieves the flag that indicates whether a specific comment is secured
   * @param commentName is the name of the comment to be evaluated
   */
  public getSecureComment(commentName: string) {
    if (RiskEventService.commentsCache.has(commentName)) {
      return of(RiskEventService.commentsCache.get(commentName));
    } else {
      return this.apiRiskService.getSecureCommentInfo(commentName).pipe(
        tap((param) => {
          RiskEventService.commentsCache.set(commentName, param);
        })
      );
    }
  }

  /** saveRiskEvent takes a riskEvent object and sends it to the database to be saved.
   *  Builds POST request using the session ID pulled from session storage:
   *  serviceURL/episode/sessionID
   *  @param riskEvent is the riskEvent JSON object containing all data for the Risk Event to be saved.
   */
  public saveRiskEvent(riskEvent: RiskManagement, extScreenData: UserFormForm) {
    return this.apiRiskService.setRiskManagement({
      Data: riskEvent,
      ExtScreenData: extScreenData,
    });
  }

  /** createIncident takes in the incident date (Event Date) and creates an Incident identifier.
   * @param incidentDate is a string of the format MM/dd/YYYY which contains the incident date (event date)
   */
  public createIncident(incidentDate: string) {
    return this.apiRiskService.getRiskManagementNumber(incidentDate);
  }

  /** incidentExists checks if an incident exists.
   * @param EpisodeOID number representing the current episode identifier
   * @param IncidentNumber is the number to be checked to see if it exists.  This is a string identifier.
   */
  public isRiskManagementIncidentUnique(episodeOID: number, incidentNumber: string) {
    return this.apiRiskService.isRiskManagementIncidentUnique(episodeOID, incidentNumber);
  }

  /** deletes a patient risk event
   * @param riskEvent the event to delete
   */
  private deletePatientRiskEvent(riskEvent: RiskEvent) {
    return this.apiRiskService.deletePatientEpisode(
      riskEvent.PatientOID,
      riskEvent.EncounterOID,
      String(riskEvent.OID),
      'MIDRSK',
      'E',
      `Delete Risk Episode MIDRSK(${riskEvent.OID}) Event Number: ${riskEvent.EventNo}`
    );
  }

  /** deletes a non patient risk event
   * @param nonPatientDeleteModule the module for the deletion
   * @param episodeOID number the OID of the episode to delete
   * @param nonPTName string Name of the Non-Patient to be deleted
   */
  public deleteNonPatientEpisode(
    nonPatientDeleteModule: NonPatientDeleteModules,
    episodeOID: number,
    nonPTName: string
  ) {
    return this.apiRiskService.deleteNotPatientEpisode(episodeOID, nonPatientDeleteModule, '', nonPTName, 'NPDEL');
    // asp.net todo - case number is empty?
    // TODO: Refactor to use CareManagementFunctions object for delete function code when complete
  }

  /** deletes a risk event entry
   * @param riskEvent the risk event to be deleted
   * @param isNonPatient boolean for if it is a non patient
   */
  public deleteEpisode(riskEvent: RiskEvent, isNonPatient: boolean) {
    if (isNonPatient) {
      return this.deleteNonPatientEpisode(NonPatientDeleteModules.Risk, riskEvent.OID, riskEvent.NonPTName);
    } else {
      return this.deletePatientRiskEvent(riskEvent);
    }
  }

  /** getRiskEMLink retrieves the RiskQM Link information for given Type OID and outcome OID.
   * @param eventTypeOID the risk event Type OID
   * @param outcomeOID outcome OID on the risk Event form.
   */
  public getRiskQMLink(eventTypeOID: number, outcomeOID: number) {
    return this.apiRiskService.getRiskQMLink(eventTypeOID, outcomeOID);
  }

  /** getRiskMgmtIncTypeClass retrieves the Risk Event Class OID from the Risk Event Type OID.
   * @param eventTypeOID the risk event Type OID
   * @return the risk event Type Class OID
   */
  public getRiskMgmtIncTypeClass(eventTypeOID: number) {
    return this.apiRiskService.riskMgmtIncTypeClass(eventTypeOID);
  }
}
