import { Injectable } from '@angular/core';
import {
  DictTerm,
  MidasFunctions,
  QMService as ApiQMService,
  Surgery,
  SurgeryExtendedScreenTuple,
  UserFormForm,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { LockingService } from '../core/locking.service';

/** injectable declaration for the Surgery service */
@Injectable({
  providedIn: 'root',
})
/**
 * Surgery Service — wraps the QM controller's Surgery endpoints (api/QM/GetSurgery, SetSurgery,
 * BuildSurgeryProcedureLookup, GetSurgeryNnis, GetSurgerySpecialty) so the component never talks to
 * the generated client directly.
 *
 * Shape mirrors `src/cm-services/infection-control/infection-control.service.ts`, which is the only
 * other caller of `SurgeryGet` / `SurgBuildProcedureDictLU` / `SurgeryNNISGet` — but those endpoints
 * live on InfectionController behind `IE`/`II`, which a QM Surgery user need not hold. This service
 * deliberately calls the `SE`/`SI`-gated QM equivalents instead.
 *
 * It lives in `src/cm-services/qm/` (the repo's actual QM service folder, alongside
 * `qm.service.ts` and `neonatal.service.ts`) rather than the `quality-management/` path the
 * engg-task names — folder convention wins.
 */
export class SurgeryService {
  /** Surgery Service constructor */
  constructor(private apiQMService: ApiQMService, private lockingService: LockingService) {}

  /** getSurgery retrieves the surgery record (one per episode) plus its User Fields payload.
   *  The function code owns the inquiry decision — the caller passes the code, not a boolean, so a
   *  new read-only code can never accidentally take a lock.
   * @param encounterOID is the database OID for the encounter
   * @param episodeOID is the database OID for the surgery episode (the surgery record's own OID)
   * @param functionCode SE for Surgery Entry, SI for Surgery Inquiry
   */
  public getSurgery(
    encounterOID: number,
    episodeOID: number,
    functionCode: MidasFunctions
  ): Observable<SurgeryExtendedScreenTuple> {
    return this.apiQMService.getSurgery(encounterOID, episodeOID, functionCode === MidasFunctions.SI);
  }

  /** saveSurgery sends the surgery record to the database. Returns the saved record OID;
   *  a value < 0 is a FAILURE, not an empty result.
   * @param data the Surgery payload built from the form
   * @param extScreenData the extended-screen (User Fields) payload
   * @param saveOnly 1 when the page stays open, 0 on save-and-close.
   *        NOTE: `SurgerySet(obj, SessionID)` carries NO `SaveOnly` parameter server-side — not in
   *        the modern signature (Midas.Models/Server/ServerFactory.vb:14868) and not in legacy's —
   *        so the server cannot release the `^MIDSURG` lock on Save & close. It is sent here anyway
   *        (precedent: `InfectionControlService.saveInfectionControl`) so that adding the parameter
   *        later is a server-only change. Until then `cleanupPage(lockId)` in the component is this
   *        form's ONLY lock-release path, and it must run on every exit path.
   */
  public saveSurgery(data: Surgery, extScreenData: UserFormForm, saveOnly: number = 0): Observable<number> {
    return this.apiQMService.setSurgery({
      Data: data,
      ExtScreenData: extScreenData,
      SaveOnly: saveOnly,
    });
  }

  /** buildProcedureLookup asks the server to build the session-scoped "EncounterProcedures"
   *  dictionary from the procedures already coded on this encounter.
   *  FALSE means there is nothing the user could pick, so the Encounter Procedures grid must be
   *  read-only AND its + Add Procedure button disabled (legacy `bHasProcs`). Resolve this BEFORE
   *  that grid first renders, and keep the flag distinct from inquiry mode.
   * @param encounterOID the encounter OID
   * @param episodeOID the surgery episode OID
   */
  public buildProcedureLookup(encounterOID: number, episodeOID: number): Observable<boolean> {
    return this.apiQMService.buildSurgeryProcedureLookup(encounterOID, episodeOID);
  }

  /** getNnis recomputes the NNIS/NHSN risk score for a single procedure row.
   *  Returns an empty string when the inputs are incomplete — that blank must still be written back
   *  onto the row control the save payload reads, not ignored (CF-018).
   * @param elapsedTime the Surgery Elapsed string (hours:minutes)
   * @param procedureOID the procedure dictionary term OID for the row
   * @param anesthesiaRiskOID the root Anesthesia Risk OID
   * @param surgeryClassOID the root Surgery Class OID
   * @param patientStatusOID the root Patient Status OID
   * @param isICD9 REQUIRED, never defaulted: `false` for the Surgery Procedures grid,
   *        `true` for the Encounter Procedures grid — the two grids score against different code
   *        systems, so a default here would silently score half the rows wrongly.
   */
  public getNnis(
    elapsedTime: string,
    procedureOID: number,
    anesthesiaRiskOID: number,
    surgeryClassOID: number,
    patientStatusOID: number,
    isICD9: boolean
  ): Observable<string> {
    return this.apiQMService.getSurgeryNnis(
      elapsedTime,
      procedureOID,
      anesthesiaRiskOID,
      surgeryClassOID,
      patientStatusOID,
      isICD9
    );
  }

  /** getSpecialtyForSurgeon returns the surgeon's default Specialty, or an empty term (OID 0) when
   *  they have none. Legacy only applies it when Specialty is still blank AND the site parameter
   *  "SURG-DEFAULT SPECIALTY FROM PHYS" is on — both conditions belong to the caller.
   * @param surgeonOID the selected surgeon's provider OID
   */
  public getSpecialtyForSurgeon(surgeonOID: number): Observable<DictTerm> {
    return this.apiQMService.getSurgerySpecialty(surgeonOID);
  }

  /** removeLock releases the `^MIDSURG` record lock. Because `SurgerySet` has no `SaveOnly`
   *  parameter the server never releases it, so this must run on EVERY exit path — save & close,
   *  cancel, pill close and navigation away (CF-024).
   * @param lockID the lock to release (no-op when falsy)
   */
  public removeLock(lockID: number): void {
    if (lockID) {
      this.lockingService.removeLock(lockID);
    }
  }
}
