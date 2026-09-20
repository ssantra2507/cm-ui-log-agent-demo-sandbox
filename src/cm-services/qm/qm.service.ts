import { Injectable } from '@angular/core';
import {
  Dictionary,
  DictItem,
  QMService as ApiQMService,
  QualityManagementExtendedScreenTuple,
  QualityManagementSiteParameter,
  QualityMgmtReview,
  RiskService,
} from 'projects/cm-midas-api';
import { QMEvent } from 'src/cm-model/public-api';
import { Observable } from 'rxjs';

/** injectable definition, provided in root */
@Injectable({
  providedIn: 'root',
})
/** Registration Service Class Definition.  This is used to access REST services for Registration related
 * pages such as the Patient Registration screen.
 */
export class QMService {
  /** checking whether SurgeOID exists */
  public isSurgeOID = false;
  /** checking surge Flag Status */
  public surgeFlagStatus: string = '';
  /** Checking IsDefaultPhysServiceAllowed from QM Site Parameter: */
  public IsDefaultPhysServiceAllowed: boolean = false;
  /** True only when BOTH gates are open: the QM site parameter IsInterQualEnabled AND the
   * system-wide INTERQUALMRS? site parameter. Drives the InterQual column on the General tab's
   * provider-attribution grid. Held on the service (not the component) so it survives the
   * component teardown/rebuild that a pill restore performs.
   */
  public isInterQualEnabled: boolean = false;
  /** constructor method for the Registration Service
   * @param apiRegistrationService Registration Service
   */
  constructor(private apiQMService: ApiQMService, private apiRiskService: RiskService) {}

  /** getQMEvent retrieves the QM Event from the database to present to the user.
   * @param encounterOID is the database OID for the encounter
   * @param episodeOID is the database OID for the episode
   * @param inquiryMode to avoid setting locks
   */
  public getQMEvent(encounterOID: number, episodeOID: number, inquiryMode?: boolean) {
    return this.apiQMService.getQualityManagement(encounterOID, episodeOID, inquiryMode);
  }

  /** getQMNumber retreives the Quality Management number from database */
  public getQMNumber(referenceDate: string) {
    return this.apiQMService.getQualityManagementNumber(referenceDate);
  }

  /** saveQuality Management takes a QMEvent object and sends it to the database to be saved.
   *  Builds POST request using the session ID pulled from session storage:
   *  serviceURL/episode/sessionID
   *  @param qmEvent is the qmEvent JSON object containing all data for the QM Event to be saved.
   */
  public setQualityManagement(event: QualityManagementExtendedScreenTuple): Observable<number> {
    return this.apiQMService.setQualityManagement(event);
  }

  /** Get Quality Management Review  */
  public getQMReview(reviewId: number, inquiryMode?: boolean) {
    return this.apiQMService.getQualityManagementReview(reviewId, inquiryMode);
  }

  /** Set Quality Management Review  */
  public setQMReview(qrObj: QualityMgmtReview, saveOnly: number) {
    return this.apiQMService.setQualityManagementReview(qrObj, saveOnly);
  }

  /** Its return Procedure Criteria  */
  public getAppropCriteria(iSurgOID: number) {
    return this.apiQMService.getAppropCriteria(iSurgOID);
  }
  /** deletes a patient quality management event
   * @param qmEvent the event to delete
   */
  public deletePatientQmEvent(qmEvent: QMEvent) {
    return this.apiRiskService.deletePatientEpisode(
      qmEvent.PatientOID,
      qmEvent.EncounterOID,
      String(qmEvent.OID),
      'MIDQ',
      'E',
      `Delete Risk Episode MIDQ(${qmEvent.OID}) Event Number: ${qmEvent.QMNo}`
    );
  }

  /**
   * @param episodeId
   * @param qmNumber
   */
  public validateQualityManagementNumber(episodeId: number, qmNumber?: string): Observable<string> {
    return this.apiQMService.validateQualityManagementNumber(episodeId, qmNumber);
  }

  /**
   * @param episodeId
   */
  public episodeHasReviews(episodeId: number): Observable<boolean> {
    return this.apiQMService.episodeHasReviews(episodeId);
  }

  /**
   * @returns get the Site Parameters
   */
  public getSiteParameter(): Observable<QualityManagementSiteParameter> {
    return this.apiQMService.getQualityManagementSiteParameter();
  }
  /**
   * @returns the Default Significance mapped to a outcome
   */
  public getDefaultSignificance(dictionary: Dictionary, outcomeOID: number): Observable<DictItem> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiQMService.getDefaultSignificance(dictionary, outcomeOID);
  }
}
