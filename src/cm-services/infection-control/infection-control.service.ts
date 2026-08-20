import { Injectable } from '@angular/core';
import { InfectionControl, InfectionService, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { LockingService } from '../core/locking.service';

/** injectable declaration for the infection control service */
@Injectable({
  providedIn: 'root',
})
/** Infection Control Service provides tools to get and set infection episodes in the database.
 *  It wraps the generated `InfectionService` client (api/Infection/*) so components never
 *  talk to the generated client directly.
 */
export class InfectionControlService {
  /** Infection Control Service constructor */
  constructor(private apiInfectionService: InfectionService, private lockingService: LockingService) {}

  /** getInfectionControl retrieves the infection episode + extended screen data for the encounter/episode.
   * @param encounterOID is the database OID for the encounter
   * @param episodeOID is the database OID for the infection episode (0 for a new episode)
   * @param functionCode IE for Infection Entry, II for Infection Inquiry
   */
  public getInfectionControl(encounterOID: number, episodeOID: number, functionCode: MidasFunctions) {
    return this.apiInfectionService.getInfectionControl(encounterOID, episodeOID, functionCode === 'II');
  }

  /** saveInfectionControl sends the infection episode to the database to be saved.
   * @param data the InfectionControl payload built from the form
   * @param extScreenData the extended-screen (User Fields) payload
   * @param saveOnly 1 when the page stays open (lock retention), 0 on save-and-close.
   *        NOTE: `InfectionCtrlSet` currently carries no `SaveOnly` parameter server-side
   *        (see engg-task Open question 21) — it is passed here so the eventual fix is server-only.
   */
  public saveInfectionControl(data: InfectionControl, extScreenData: UserFormForm, saveOnly: number = 0) {
    return this.apiInfectionService.setInfectionControl({
      Data: data,
      ExtScreenData: extScreenData,
      SaveOnly: saveOnly,
    });
  }

  /** getSiteParameter returns the site-level infection parameters
   *  (`IsEntryAllowedByInfection` drives the two-tier entry model, `SurgeryDaysBack` the surgery lookup window).
   */
  public getSiteParameter() {
    return this.apiInfectionService.getInfectionSiteParameter();
  }

  /** getInfectionComments retrieves the read-only reference text held against an infection
   *  *dictionary term* (`GETCNT^M2A06`). This is NOT the episode-level `InfectionControl.Comments`
   *  field shown in the Comments side panel: this text is shared by every episode using the term,
   *  is maintained in dictionary maintenance, and is never written back from this screen.
   *  An empty string is a valid result (a term with no comments).
   * @param infectionOID the infection dictionary term OID (`Infection.OID`), never the episode OID
   */
  public getInfectionComments(infectionOID: number) {
    return this.apiInfectionService.getInfectionComments(infectionOID);
  }

  /** getSurgery retrieves the surgery record to link to this infection episode.
   *  The returned object carries its own `LockID`/`LockMessage` — the message must be
   *  *prepended* to the generic failure sentence, never replaced (CF-024).
   *  `skipLock` mirrors legacy's `SurgeryGet(..., Not mbSurgEntryAllowedByInf)` — the surgery
   *  record's lock is skipped when the site parameter disallows infection-side entry (the fields
   *  will be read-only anyway). Legacy only reaches this call when NOT read-only/inquiry (the Link
   *  button is disabled otherwise), so inquiry mode is not part of this flag.
   * @param encounterOID the encounter OID
   * @param episodeOID the surgery episode OID chosen in the picker
   * @param skipLock true when the surgery fields will be read-only regardless of lock outcome
   */
  public getSurgery(encounterOID: number, episodeOID: number, skipLock: boolean) {
    return this.apiInfectionService.getInfectionSurgery(encounterOID, episodeOID, skipLock);
  }

  /** buildProcedureLookup asks the server to build the procedure lookup set for the linked surgery.
   * @param encounterOID the encounter OID
   * @param surgeryOID the linked surgery OID
   */
  public buildProcedureLookup(encounterOID: number, surgeryOID: number) {
    return this.apiInfectionService.buildInfectionProcedureLookup(encounterOID, surgeryOID);
  }

  /** getNnis recomputes the NHSN/NNIS risk score for a single procedure row.
   *  Returns an empty string when the inputs are incomplete — that blank must be written
   *  back onto the row control, not ignored (CF-018).
   */
  public getNnis(
    elapsedTime: string,
    procedureOID: number,
    anesthesiaRiskOID: number,
    surgeryClassOID: number,
    patientStatusOID: number,
    isICD9: boolean
  ) {
    return this.apiInfectionService.getInfectionNnis(
      elapsedTime,
      procedureOID,
      anesthesiaRiskOID,
      surgeryClassOID,
      patientStatusOID,
      isICD9
    );
  }

  /** setFocusDate pushes the date of surgery onto the Focus timeline for this episode. */
  public setFocusDate(extendedID: string, dateValue: string) {
    return this.apiInfectionService.setInfectionFocusDate(extendedID, dateValue);
  }

  /** removeLock releases a lock. This form holds two — the infection episode `LockID`
   *  and, when a surgery is linked, `SurgeryLockID`. Both must be released on every exit path.
   * @param lockID the lock to release (no-op when falsy)
   */
  public removeLock(lockID: number): void {
    if (lockID) {
      this.lockingService.removeLock(lockID);
    }
  }
}
