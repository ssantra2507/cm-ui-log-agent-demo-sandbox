import { Injectable, inject } from '@angular/core';
import { ModifyPatientTracking, WorklistService as ApiWorklistService } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/**
 * Wrapper for the five `STTL` (Modify Patient Tracking List) endpoints.
 *
 * Thin on purpose — the sequencing rules live in the component, but the SHAPE of the contract is
 * documented here because it is unusual: the server holds the pending edit in a per-session `^TPO`
 * scratch, so these calls are stateful and ORDER-DEPENDENT.
 *
 *   `load(ruleOID)`                 must come first — it is what creates the scratch and takes the
 *                                   rule's lock in `MIDIC(136,<ruleOID>)`
 *   `addPatient` / `removePatient`  mutate that scratch; calling either before `load()` is a bug
 *   `save(ruleOID, lockID)`         commits the scratch AND releases the lock
 *   `cancel()`                      discards the scratch; must run on every non-save exit path
 *
 * There is deliberately **no** function-code → inquiry-mode mapping here (the usual wrapper
 * responsibility): `STTL` has no inquiry sibling, so `getViewFromEdit('STTL')` can only ever return
 * `''`. Read-only on this screen comes from the payload's `LockID`, not from the launch code — do not
 * add a `getViewFromEdit` branch.
 *
 * Sibling of `WorklistService` (`worklist.service.ts`) rather than a method group on it: that service
 * is the SmarTrack worklist surface gated on `STW`, while these five endpoints are a different form's
 * surface gated on `STTL`.
 */
@Injectable({
  providedIn: 'root',
})
export class ModifyPatientTrackingService {
  /** Generated API client — never hand-roll HTTP. */
  private readonly api = inject(ApiWorklistService);

  /**
   * Loads the rule's patient list, stages it server-side into `^TPO` and takes the rule's lock.
   *
   * `LockID === 0` together with a populated `LockMessage` means another session (or the legacy
   * WinForms client) holds the rule — the caller must announce `LockMessage` and go read-only
   * (CF-024 mechanism 3; `setInquiryMode` never reads it).
   *
   * The response's `LastPatientOID` / `LoadComplete` are **batching protocol fields** consumed inside
   * `ServerFactory.ModifyPatTrackGet`; the endpoint returns an already-concatenated list, so callers
   * must never read them or re-implement the loop.
   */
  public load(ruleOID: number): Observable<ModifyPatientTracking> {
    return this.api.getModifyPatientTracking(ruleOID);
  }

  /**
   * Stages one patient into the session's scratch.
   *
   * Inspect `AlreadyOnList` on the response BEFORE adding a row: a non-empty value is the **server's**
   * rejection message and means no patient was staged. Display that string verbatim and leave the form
   * clean. Do not pre-check against the grid's rows — another session may have added the patient to the
   * same rule, which is exactly the case a client-side check gets wrong.
   */
  public addPatient(patientOID: number): Observable<ModifyPatientTracking> {
    return this.api.modifyPatientTrackingAddPatient(patientOID);
  }

  /** Unstages one patient. Returns the server's throwaway string. */
  public removePatient(patientOID: number): Observable<string> {
    return this.api.modifyPatientTrackingRemovePatient(patientOID);
  }

  /**
   * Commits the staged list to the rule and releases the lock in one call. Pass the `LockID` from
   * `load()` — a `0` saves against no lock.
   *
   * Inspect the returned string: legacy discards it (`PatTrackMod.vb:226`) and so can never report a
   * server-side refusal. What a failure actually looks like on the wire is unverified, so the safe
   * reading is "non-empty ⇒ surface it as an error".
   */
  public save(ruleOID: number, lockID: number): Observable<string> {
    return this.api.setModifyPatientTracking(ruleOID, lockID);
  }

  /**
   * Discards the staged scratch. Call on Cancel and pill close only — then release the lock via
   * `cleanupPage(lockID)` **with** the id. Deliberately NOT called on a plain route deactivation
   * (switching to a different, still-open pill): the scratch is session-scoped and must survive that
   * switch so the user's staged add/remove edits are still there when they come back to this pill —
   * see `ModifyPatientTrackingComponent.ngOnDestroy()`'s doc comment for the bug this caused when it
   * was wired that way.
   */
  public cancel(): Observable<string> {
    return this.api.modifyPatientTrackingCancel();
  }
}
