import { Injectable, inject } from '@angular/core';
import { MergeEncounterCommand, MergeEncounterResult, PatMergeInfo } from 'projects/cm-midas-api';
import { EncMergeService as ApiEncMergeService } from 'projects/cm-midas-api/api/encMerge.service';
import { Observable } from 'rxjs';

/**
 * Data-access for the System Management → Patient / Encounter Data Management "Merge Encounter" tab
 * (the encounter half of legacy SystemManager/PatEncMerge.vb, function code MGENC). Server side is
 * `Midas.WebAPI/Controllers/EncMergeController.cs`.
 *
 * Delegates to the generated `EncMergeService` (`projects/cm-midas-api/api/encMerge.service.ts`,
 * registered app-wide via `ApiModule`) rather than calling `HttpClient` directly, mirroring
 * `EncMoveDataService`.
 *
 * Errors are deliberately **not** swallowed here (no `catchError(of(...))`): a failed load must not
 * be indistinguishable from an empty card, and a failed merge must never look like a completed one.
 * The caller owns error presentation.
 */
@Injectable({
  providedIn: 'root',
})
export class EncMergeDataService {
  private api = inject(ApiEncMergeService);

  /**
   * Loads one encounter's merge info card (legacy `PatMergeEncInfoGet`).
   *
   * ⚠ **Takes no lock**, deliberately diverging from the sibling `EncMoveDataService.getEncounter`,
   * whose GET locks as a side effect. The merge lock's granularity is the whole **patient** and its
   * lifetime is the **session**, so taking it on a selection GET would lock that patient for the rest
   * of the user's session — including against the legacy WinForms client, which shares the globref.
   *
   * The response's `PatientOID` is how the tab *derives* the patient rather than having the user pick
   * one (divergence D-2), and it is the OID the merge lock is later taken with. `Items` is a
   * server-authored `Prompt`/`Value` list the client renders verbatim — its values can carry the
   * privacy sentinel `'<Blocked>'`, so every rendered row must go through the blocked-value helpers.
   */
  /**
   * When `patientOID` is provided (always the case from the Angular tab which knows the patient
   * from stage-0 pick), the WebAPI calls `EncounterGet` directly — one IRIS call instead of two.
   */
  getEncounterMergeInfo(encounterOID: number, patientOID = 0): Observable<PatMergeInfo> {
    return this.api.getEncounterMergeInfo(encounterOID, patientOID);
  }

  /**
   * Loads the derived patient's info card (legacy `PatMergePatInfoGet`). Takes no lock.
   *
   * ⚠ This is a **separate endpoint** from the Merge Patient tab's equivalent, and deliberately so:
   * sharing one would make either function code grant the other tab's read access (divergence D-11).
   */
  getEncounterPatientInfo(patientOID: number): Observable<PatMergeInfo> {
    return this.api.getEncounterMergePatientInfo(patientOID);
  }

  /**
   * Answers whether the duplicate encounter's facility has anything to merge with, gating the
   * "Encounter to keep" pick (legacy `PatMergeCheckEncounter`).
   *
   * **Polarity:** `true` means there is more than one encounter for the facility and therefore the
   * keeper pick may be offered. `false` is the legacy refusal, not an error.
   */
  checkEligible(encounterOID: number): Observable<boolean> {
    return this.api.checkEncounterMergeEligible(encounterOID);
  }

  /**
   * Performs the merge under the session lock.
   *
   * The result is an explicit `{ Succeeded, Message }` for two independent reasons (CF-008):
   * `PatMergeLock` signals "ok" with an **empty string**, and `PatMergeDoMerge`'s `Boolean` is
   * documented "Always true" and so carries no information at all. Callers must branch on
   * `Succeeded`, never on whether `Message` is empty.
   *
   * `SessionId` is overwritten server-side from the auth token and is ignored if supplied here.
   *
   * ⚠ **Never wrap this in `retry(...)`.** The merge is irreversible; a retry of a request whose
   * response was lost could double-apply it. (The sibling's `retry({ count: 1 })` is safe only
   * because that call is a read whose side effect is an idempotent lock.)
   */
  mergeEncounter(command: MergeEncounterCommand): Observable<MergeEncounterResult> {
    return this.api.mergeEncounter(command);
  }

  /**
   * Releases this session's merge lock.
   *
   * **Takes no argument** — `PatMergeUnlock` is keyed by the session alone, so a caller can only ever
   * release its own lock and there is no id to police. Unlocking a session that holds no lock is a
   * server-side no-op, which is what makes it safe to fire defensively from the belt-and-braces
   * teardown paths (footer Cancel, pill close, tab switch away, route deactivation) even though the
   * merge command already releases in a `finally`.
   */
  releaseLock(): Observable<boolean> {
    return this.api.releaseEncounterMergeLock();
  }
}
