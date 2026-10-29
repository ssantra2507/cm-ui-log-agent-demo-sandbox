import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  ProcessSuspectDuplicateRequestsResult,
  SuspectDuplicate,
  SuspectDuplicateMergeRequest,
  SuspectDuplicateRemoveRequest,
  SuspectDuplicateService,
  SuspectDuplicateSuspectedDuplicates,
} from 'projects/cm-midas-api';

export {
  ProcessSuspectDuplicateRequestsResult,
  SuspectDuplicate,
  SuspectDuplicateMergeRequest,
  SuspectDuplicateRemoveRequest,
  SuspectDuplicateSuspectedDuplicates,
};

/**
 * `LookupOption` values accepted by `SuspectDupGetPatData`, straight from the factory wrapper's own
 * documentation (`Midas.Models/Server/ServerFactory.vb`, region "SuspectDuplicate").
 *
 * ⚠ **Previous is 2 and Next is 1** — the higher number pages backwards. Legacy derives them from which
 * button was pressed (`SuspectDuplicate.vb:1012`: `btnPrevPat` → 2, else 1). Named here so no caller has
 * to remember an inversion that would compile and silently page the wrong way.
 */
export const SUSPECT_DUPLICATE_LOOKUP = {
  /** Fetch the patient named in the request. Legacy's `Go To:` lookup. */
  Selected: 0,
  /** Fetch the patient *after* the anchor. */
  Next: 1,
  /** Fetch the patient *before* the anchor. */
  Previous: 2,
} as const;

/**
 * The two literals `SuspectDuplicate_MergeData.MergeOption` accepts, verbatim and lower-case — the
 * factory wrapper states them explicitly: *"SuspectDuplicate.MergeData.MergeOption property value is
 * 'left' or 'right'"*.
 *
 * Direction, as resolved by legacy's `SetMergeQueue` (`SuspectDuplicate.vb:948-999`):
 * - `Right` — merge *from* the selected patient *to* the suspected duplicate; the **suspected
 *   duplicate's** demographics survive.
 * - `Left` — merge *from* the suspected duplicate *to* the selected patient; the **selected patient's**
 *   demographics survive.
 *
 * So "Merge keeping this record" on the Suspected Duplicate card is `Right`, and on the Patient card is
 * `Left`. Casing is compared ordinally server-side, so it is not cosmetic.
 */
export const SUSPECT_DUPLICATE_MERGE_OPTION = {
  /** Keep the suspected duplicate; retire the selected patient. */
  Right: 'right',
  /** Keep the selected patient; retire the suspected duplicate. */
  Left: 'left',
} as const;

/**
 * Data-access for the System Management → Patient Data Management **Suspected Duplicate** tab (legacy
 * `SystemManager/SuspectDuplicate.vb`, function code `SDUP`). Server side is
 * `Midas.WebAPI/Controllers/SuspectDuplicateController.cs`.
 *
 * A thin wrapper around the generated `SuspectDuplicateService` (`projects/cm-midas-api`) rather than a
 * caller of it directly, matching `PatMergeDataService` / `EncMoveDataService`: the tab gets short,
 * intention-named methods and this is the only file that changes if the generated client's own names
 * ever diverge.
 *
 * Errors are deliberately **not** swallowed here (no `catchError(of(...))`): a failed queue load must not
 * be indistinguishable from an empty queue, and a failed commit must not look like a completed one. The
 * caller owns error presentation.
 */
@Injectable({
  providedIn: 'root',
})
export class SuspectDuplicateDataService {
  private suspectDuplicate = inject(SuspectDuplicateService);

  /**
   * Loads — or re-filters — the review queue and its first patient pair, **and takes the queue lock**.
   *
   * `facilityOID` 0 means *no facility filter*, which is legacy's own default (`dicFilterFacility.OID`
   * is 0 until the reviewer picks one). A 0 is therefore valid input, not a missing value.
   *
   * Three distinct outcomes arrive as a 200 and must be told apart by the caller:
   * 1. `LockMessage` non-empty — another session (possibly the **legacy WinForms client**, which
   *    contends over the same Cache globref) holds the queue. Legacy refuses the whole load and shows
   *    the message; the web tab must announce it and render no pair behind it, never degrade silently
   *    (CF-024).
   * 2. `NumberOfPatients === 0` — nothing to review. A normal outcome, not an error.
   * 3. Otherwise, the first patient plus its candidate list, carrying `LockID` and `PatientReviewMsg`.
   *
   * Every call re-takes the lock and returns a **new** `LockID`, so a re-filter must release the
   * previous one.
   */
  /**
   * The WebAPI takes a `POST` body now (`GetSuspectDuplicateQueueRequest { FacilityOIDs: number[] }`),
   * not a route or query parameter — one endpoint handles every case the two separate endpoints used to
   * split between: an empty list for no filter, one id for a single facility, 2+ ids for a multi-facility
   * pick, all walked and merged server-side by the same dispatch logic
   * `GetSuspectDuplicateQueueQueryHandler.HandleAsync` already branched on by distinct-positive-entry
   * count. The now-retired multi-facility endpoint (`POST .../queue`, `getSuspectDuplicateQueueMulti`) is
   * gone — this is the only call left.
   *
   * This method's own `number[]` signature is unchanged on purpose: every caller (the facility-filter
   * component) still thinks in terms of "which facility OIDs are selected," and only this one line needs
   * to know the wire shape changed. Sending the array directly means there is no string to build or
   * parse on either side, so there is nothing left to URL-encode either.
   */
  getQueue(facilityOIDs: number[]): Observable<SuspectDuplicate> {
    const distinct = Array.from(new Set((facilityOIDs ?? []).filter((oid) => oid > 0)));
    return this.suspectDuplicate.getSuspectDuplicateQueue({ FacilityOIDs: distinct });
  }

  /**
   * Moves to another patient in the queue. Takes no lock.
   *
   * Paging is **relative to the anchor the caller names**, not to server-held cursor state: pass the
   * patient currently on screen (`SelectedPatName` / `SelectedPatTPOOID`) and the server returns the one
   * before or after it. The response's `LockID` / `LockMessage` are not meaningful — merge the patient
   * data into existing state rather than replacing it wholesale, or the held lock id is lost.
   */
  navigate(
    patientName: string,
    lookupOption: number,
    patTPOOID: number
  ): Observable<SuspectDuplicate> {
    // SessionId is set server-side from the validated auth token; sending it here would be ignored.
    return this.suspectDuplicate.navigateSuspectDuplicate({
      PatientName: patientName ?? '',
      LookupOption: lookupOption,
      PatTPOOID: patTPOOID > 0 ? patTPOOID : 0,
    });
  }

  /**
   * Resolves the two real `^MPT` patient OIDs behind a pair, for the Patient Explorer traverse.
   *
   * Both arguments are **1-based positional indexes**, not patient OIDs — `selectedPatTPOOID` is the
   * queue position and `suspectedDupNumOID` is the index within that patient's candidate list. Only
   * `SelectedPatMPTOID` / `SuspectedDupPatMPTOID` on the response are meaningful; legacy assigns this
   * call's result to a deliberately separate local so it cannot overwrite the displayed pair
   * (`SuspectDuplicate.vb:1283-1286`).
   */
  resolveOIDs(selectedPatTPOOID: number, suspectedDupNumOID: number): Observable<SuspectDuplicate> {
    return this.suspectDuplicate.resolveSuspectDuplicateOIDs({
      SelectedPatTPOOID: selectedPatTPOOID,
      SuspectedDupNumOID: suspectedDupNumOID,
    });
  }

  /**
   * Commits the whole queued batch in one call — the screen's only write, and irreversible.
   *
   * Branch on `Succeeded`, never on whether a message is empty. Note what `Succeeded` can and cannot
   * tell you: `SuspectDupDoRequests`' return is documented as a *"Throwaway null string"* and is
   * discarded at both legacy call sites, so the server has **no success sentinel at all** — `Succeeded`
   * means "dispatched without error", and a `false` only ever comes from the handler's own guards
   * (nothing queued, a bad `MergeOption`, two decisions for one patient). `ServerMessage` is carried for
   * diagnostics and must never be displayed as a refusal.
   *
   * Does **not** release the queue lock — unlike `EncMoveSet`, this routine does not consume it, so the
   * caller must still {@link releaseLock} afterwards.
   */
  processRequests(
    mergeData: SuspectDuplicateMergeRequest[],
    removeData: SuspectDuplicateRemoveRequest[],
    selectedPatTPOOID = 0
  ): Observable<ProcessSuspectDuplicateRequestsResult> {
    return this.suspectDuplicate.processSuspectDuplicateRequests({
      MergeData: mergeData ?? [],
      RemoveData: removeData ?? [],
      // Carried for fidelity with legacy's call shape, which always passes a fully-populated object.
      // Each queued row is self-describing, so this is incidental rather than meaningful.
      SelectedPatTPOOID: selectedPatTPOOID,
    });
  }

  /**
   * Releases the queue lock. Must be called on **every** exit path — including after a successful
   * commit, since the commit does not release it — or the next reviewer, and the legacy WinForms client,
   * are locked out of the whole queue.
   *
   * Releasing an id this session does not own is refused server-side (the lock registry's `IsOwnedBy`
   * check), and releasing an already-released id is a no-op, which is what makes it safe to call
   * defensively from both the tab and the shell's teardown.
   */
  releaseLock(lockId: number): Observable<boolean> {
    return this.suspectDuplicate.releaseSuspectDuplicateLock(lockId);
  }
}
