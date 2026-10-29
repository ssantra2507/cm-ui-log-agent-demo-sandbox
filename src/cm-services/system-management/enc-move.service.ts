import { Injectable, inject } from '@angular/core';
import { EncMove, MoveEncounterCommand, MoveEncounterResult } from 'projects/cm-midas-api';
import { EncMoveService as ApiEncMoveService } from 'projects/cm-midas-api/api/encMove.service';
import { Observable } from 'rxjs';

/**
 * Data-access for the System Management → Patient / Encounter Data Management "Move Encounter" tab
 * (legacy SystemManager/EncMove.vb, function code MVENC). Server side is
 * `Midas.WebAPI/Controllers/EncMoveController.cs`.
 *
 * Delegates to the generated `EncMoveService` (`projects/cm-midas-api/api/encMove.service.ts`,
 * registered app-wide via `ApiModule`) rather than calling `HttpClient` directly, so the tab keeps
 * one stable import surface regardless of what the next `build.bat` regeneration reshapes.
 *
 * Errors are deliberately **not** swallowed here (no `catchError(of(...))`): a failed load must not
 * be indistinguishable from "no lock available", and a failed move must not look like a completed
 * one. The caller owns error presentation.
 */
@Injectable({
  providedIn: 'root',
})
export class EncMoveDataService {
  private api = inject(ApiEncMoveService);

  /**
   * Loads the encounter being moved **and takes the record lock** — there is no separate acquire
   * call, exactly as in legacy (EncMove.vb → EncMoveGetEncData).
   *
   * Two things on the response are load-bearing:
   * - `LockMessage` non-empty means another session (possibly the legacy WinForms client, which
   *   shares the same globref) holds the encounter. The move must be refused and the message shown.
   * - `LockID` must be sent back on {@link moveEncounter}. Overwriting the loaded state with the
   *   response of {@link getDestinationPatient} would zero it and make the save impossible.
   *
   * This is also the only source of `AccountNo` and `PrincipalPayer`: the patient-lookup encounter
   * list the user picks from (`PatLUResultsEncounter`) carries neither field.
   */
  getEncounter(encounterOID: number): Observable<EncMove> {
    return this.api.getEncounter(encounterOID);
  }

  /**
   * Loads the destination patient's identifying details. Takes **no** lock.
   *
   * Only `MRNTo`, `PatientNameTo`, `SSNTo` and `UniversalIDTo` are meaningful on the response;
   * `LockID` is 0 and the From-side members are empty. Merge the four To-side fields only.
   */
  getDestinationPatient(patientOID: number): Observable<EncMove> {
    return this.api.getDestinationPatient(patientOID);
  }

  /**
   * Performs the move.
   *
   * The result is an explicit `{ Succeeded, Message }` rather than the server routine's bare string,
   * because `EncMoveSet` signals success with an **empty string** — the same sentinel a
   * modal-confirm cancel branch produces (CF-008). Callers must branch on `Succeeded`, never on
   * whether `Message` is empty.
   *
   * `SessionId` is set server-side from the auth token and is ignored if supplied here.
   */
  moveEncounter(command: MoveEncounterCommand): Observable<MoveEncounterResult> {
    return this.api.moveEncounter(command);
  }

  /**
   * Releases the encounter lock on every exit path that is **not** a successful move: Cancel,
   * selecting a different encounter, closing the page or pill.
   *
   * A successful move must not call this — `EncMoveSet` already released the lock, and releasing a
   * recycled id could free another session's lock. Releasing a zero or already-released id is a
   * no-op, so it is safe to call defensively from the remaining paths.
   */
  releaseLock(lockId: number): Observable<boolean> {
    return this.api.releaseEncounterLock(lockId);
  }
}
