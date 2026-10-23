import { Injectable } from '@angular/core';
import {
  BloodBankExtendedScreenTuple,
  CriticalCareExtendedScreenTuple,
  Dictionary,
  DictItem,
  ObstetricsExtendedScreenTuple,
  DrugTherapyExtendedScreenTuple,
  QMService as ApiQMService,
  QualityManagementExtendedScreenTuple,
  QualityManagementSiteParameter,
  QualityMgmtReview,
  RiskService,
  UIUXLockStatus,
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

  /** getBlood retrieves the encounter's blood-bank record + extended screen.
   * NOTE: BloodGet keys off the encounter alone — no episodeID (Blood's OID is 0 until first save).
   * @param encounterOID is the database OID for the encounter
   * @param inquiryMode to avoid setting locks
   */
  public getBlood(encounterOID: number, inquiryMode?: boolean): Observable<BloodBankExtendedScreenTuple> {
    return this.apiQMService.getBlood(encounterOID, inquiryMode);
  }

  /** setBlood saves the blood-bank record and keeps the form open (D-18). Returns the OID (< 0 = failure). */
  public setBlood(blood: BloodBankExtendedScreenTuple): Observable<number> {
    return this.apiQMService.setBlood(blood);
  }

  /** setBloodAndClose hits a distinct route (D-18) — same payload shape as setBlood, no SaveOnly flag. */
  public setBloodAndClose(blood: BloodBankExtendedScreenTuple): Observable<number> {
    return this.apiQMService.setBloodAndClose(blood);
  }

  /** getBloodComponentCriteria returns the read-only criteria text for a component OID. */
  public getBloodComponentCriteria(componentOID: number): Observable<string> {
    return this.apiQMService.getBloodComponentCriteria(componentOID);
  }
  /** getDrugTherapy retrieves the Drug Therapy record (one per episode) for the encounter/episode.
   * @param encounterID is the database OID for the encounter
   * @param episodeID is the database OID for the episode
   * @param inquiryMode when true, no lock is taken (read-only)
   */
  public getDrugTherapy(encounterID: number, episodeID: number, inquiryMode?: boolean) {
    return this.apiQMService.getDrugTherapy(encounterID, episodeID, inquiryMode);
  }

  /** setDrugTherapy saves the Drug Therapy record. Returns the saved OID (= EpisodeOID).
   * @param obj the DrugTherapy + extended-screen tuple to persist
   */
  public setDrugTherapy(obj: DrugTherapyExtendedScreenTuple): Observable<number> {
    return this.apiQMService.setDrugTherapy(obj);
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

  /** getObstetrics retrieves the OB record for an encounter. OBGet is keyed on the encounter only
   * (no episodeOID), so unlike getQMEvent this passes just the encounterOID.
   * @param encounterOID is the database OID for the encounter
   * @param inquiryMode when true the server returns LockID 0 and does not lock the record
   */
  public getObstetrics(encounterOID: number, inquiryMode = false): Observable<ObstetricsExtendedScreenTuple> {
    return this.apiQMService.getObstetrics(encounterOID, inquiryMode);
  }

  /** setObstetrics saves the OB record. Returns the OID of the saved episode (< 0 means the save failed).
   * @param tuple the Obstetrics entity + extended-screen (User Fields) data
   */
  public setObstetrics(tuple: ObstetricsExtendedScreenTuple): Observable<number> {
    return this.apiQMService.setObstetrics(tuple);
  }

  /** isPatMaleOrBaby is the pre-launch eligibility gate (legacy OB.vb OBIsPatMaleOrBaby).
   * An EMPTY string means eligible (female on a valid non-newborn encounter); a NON-EMPTY string
   * is the verbatim refusal message and the OB form must not open.
   * @param patientOID the selected patient
   * @param encounterOID the selected encounter
   */
  public isPatMaleOrBaby(patientOID: number, encounterOID: number): Observable<string> {
    return this.apiQMService.isPatMaleOrBaby(patientOID, encounterOID);
  }

  /** getCriticalCare retrieves the encounter/episode's critical-care record + extended screen.
   * NOTE: unlike BloodGet/OBGet, CriticalCareGet is keyed on BOTH the encounter AND the episode
   * (ServerFactory.vb:2071 CriticalCareGet(EncOID, EpOID, SessionID, InquiryMode)), so both OIDs are
   * required — a new episode passes episodeOID 0.
   * @param encounterOID is the database OID for the encounter
   * @param episodeOID is the database OID for the critical-care episode (0 for a new episode)
   * @param inquiryMode when true the server returns LockID 0 and does not lock the record
   */
  public getCriticalCare(
    encounterOID: number,
    episodeOID: number,
    inquiryMode = false
  ): Observable<CriticalCareExtendedScreenTuple> {
    return this.apiQMService.getCriticalCare(encounterOID, episodeOID, inquiryMode);
  }

  /** setCriticalCare saves the critical-care record. Returns the OID of the saved episode
   * (< 0 means the save failed). The caller MUST adopt the returned OID: legacy assigns it straight
   * back (objCritCare.OID = iReturn, CriticalCare.vb:1320) and dropping it makes the next Save post a
   * duplicate record and log Create again.
   * @param tuple the CriticalCare entity + extended-screen (User Fields) data
   */
  public setCriticalCare(tuple: CriticalCareExtendedScreenTuple): Observable<number> {
    return this.apiQMService.setCriticalCare(tuple);
  }

  /** getCriticalCareLockStatus resolves the MIDCC record lock for an encounter/episode server-side.
   * The generic lockCheck cannot be used: the MIDCC lock is keyed on the critical-care record's own OID
   * (legacy CriticalCare.vb:1252-1257), NOT the episodeOID || encounterOID that navigation passes for
   * FeatureLevel.Episode forms — so the generic call would name a different record and answer
   * 'Not Locked' every time (CF-024).
   * @param encounterOID the encounter whose critical-care record lock is being checked
   * @param episodeOID the critical-care episode (0 for a new episode — reports 'Not Locked')
   */
  public getCriticalCareLockStatus(encounterOID: number, episodeOID: number): Observable<UIUXLockStatus> {
    return this.apiQMService.getCriticalCareLockStatus(encounterOID, episodeOID);
  }
}
