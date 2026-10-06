import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PatMergeInfo, PatMergeService } from 'projects/cm-midas-api';

export { PatMergeInfo };

/** Response of `POST api/PatMerge/lock`. */
export interface PatientMergeLockResult {
  Locked?: boolean;
  Message?: string;
}

/** Response of `POST api/PatMerge/patient`. */
export interface MergePatientResult {
  Succeeded?: boolean;
  Message?: string;
}

/**
 * Data-access for the System Management → Patient Data Management "Merge Patient" tab (the Patient half
 * of legacy `SystemManager/PatEncMerge.vb`, function code `MG`). Server side is
 * `Midas.WebAPI/Controllers/PatMergeController.cs`.
 *
 * A thin wrapper around the generated `PatMergeService` (`projects/cm-midas-api`, regenerated from the
 * running WebAPI's swagger spec via `projects/cm-midas-api/build.bat`) rather than a caller of it
 * directly, so the tab keeps its original method names (`getPatient`/`acquireLock`/`mergePatient`/
 * `releaseLock`) instead of the generated client's own (`getPatientMergeInfo`/`acquirePatientMergeLock`/
 * `mergePatient`/`releasePatientMergeLock`) and this is the only file that would need to change if that
 * ever needs to diverge again.
 *
 * Errors are deliberately **not** swallowed here (no `catchError(of(...))`): a failed card load must not
 * be indistinguishable from "patient has no demographics", and a failed merge must not look like a
 * completed one. The caller owns error presentation.
 */
@Injectable({
  providedIn: 'root',
})
export class PatMergeDataService {
  private patMerge = inject(PatMergeService);

  /**
   * Loads one patient's merge summary card. Takes **no** lock — `PatMergeInfo` carries no
   * LockID/LockMessage at all, unlike `EncMove`, so merely viewing a card locks nothing.
   *
   * Called once per side of the merge; both sides are the same shape, which is what lets one component
   * render either card.
   */
  getPatient(patientOID: number): Observable<PatMergeInfo> {
    return this.patMerge.getPatientMergeInfo(patientOID);
  }

  /**
   * Takes the session-scoped merge lock on both patients, once the pair is chosen and before the user
   * commits to something irreversible.
   *
   * A falsy `Locked` with a `Message` means another session holds one of the patients — possibly the
   * **legacy WinForms client**, which contends over the same Cache globref. That message must be shown
   * and the panel forced read-only; it must never be swallowed into a silently disabled screen (CF-024).
   *
   * Branch on `Locked`, never on whether `Message` is empty: the underlying server routine signals
   * success with an empty string, the same sentinel a cancelled confirm produces (CF-008).
   *
   * Safe to call repeatedly — the lock is keyed on the session, so re-acquiring is a no-op that succeeds.
   */
  acquireLock(fromPatientOID: number, toPatientOID: number): Observable<PatientMergeLockResult> {
    // SessionId is set server-side from the auth token; sending it here would be ignored.
    return this.patMerge.acquirePatientMergeLock({
      FromPatientOID: fromPatientOID,
      ToPatientOID: toPatientOID,
    });
  }

  /**
   * Performs the merge. Irreversible.
   *
   * The server re-takes the lock at commit time and releases it in a `finally`, so a successful merge
   * needs no follow-up {@link releaseLock} — but calling it anyway is harmless, which is what lets every
   * exit path release unconditionally.
   */
  mergePatient(fromPatientOID: number, toPatientOID: number, accessLogID = 0): Observable<MergePatientResult> {
    // The server (`MergePatientCommandHandler`) already writes its own Modify access-log row —
    // Merged From Pat / Merged From UID included — unconditionally, inside this same call, before running
    // the Caché merge routine. The Merge Patient tab therefore posts no audit log of its own around this
    // call and always leaves `accessLogID` at its default 0 (AB#1766825 reopened: a client-side log here
    // duplicated the server's own row); kept as a parameter only for a caller with its own open entry row.
    return this.patMerge.mergePatient({
      FromPatientOID: fromPatientOID,
      ToPatientOID: toPatientOID,
      AccessLogID: accessLogID,
    });
  }

  /**
   * Releases the merge lock on every exit path that is not a completed merge: Cancel, changing either
   * selected patient, closing the panel, switching tab, closing the page or the pill.
   *
   * Takes no arguments by design — the lock is keyed on the caller's own session, read server-side from
   * the validated token. That is what makes it safe to call defensively without first checking whether
   * anything is held, and why a caller can never release another session's lock.
   */
  releaseLock(): Observable<boolean> {
    return this.patMerge.releasePatientMergeLock();
  }
}
