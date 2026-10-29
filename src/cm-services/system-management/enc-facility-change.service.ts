import { Injectable, inject } from '@angular/core';
import { ChangeEncounterFacilityCommand, ChangeEncounterFacilityResult, EncFacilityChange } from 'projects/cm-midas-api';
import { EncFacilityChangeService as ApiEncFacilityChangeService } from 'projects/cm-midas-api/api/encFacilityChange.service';
import { Observable } from 'rxjs';

/**
 * Wrapper over the generated `EncFacilityChangeService` for the System Management
 * "Change Encounter Facility" tab (legacy SystemManager/EncFacilityChange.vb, function code CFAC).
 *
 * Mirrors `EncMoveDataService` exactly — a thin pass-through that gives the feature a stable local
 * name and one place to change if the generated signatures move. Errors are deliberately **not**
 * caught here: the tab needs to distinguish a transport failure (ErrorToast) from a server-returned
 * refusal (`ChangeEncounterFacilityResult.Succeeded === false`, shown in a message modal), and a
 * `catchError` here would collapse the two.
 *
 * The public names are shorter than the generated ones on purpose (`getEncounter` rather than
 * `getEncounterForFacilityChange`), matching the `EncMoveDataService` naming this file is modelled on;
 * the generated long names are called internally.
 */
@Injectable({ providedIn: 'root' })
export class EncFacilityChangeDataService {
  private api = inject(ApiEncFacilityChangeService);

  /**
   * Loads the encounter for a facility change and, as a side effect on the server, **takes the record
   * lock** — exactly as legacy's `FormDataLoad` → `EncFacilityChangeGet` does. The returned `LockID`
   * is the one `changeFacility` must send back; a non-empty `LockMessage` means another session (or
   * the legacy WinForms client, the globref being shared) holds the encounter and the change must be
   * refused with that message shown, never silently degraded (CF-024).
   *
   * Note the response carries **no** patient and **no** facility: `ServerClasses.EncFacilityChange` has
   * only the four lock/outcome members (`ChangeMessage`, `ChangeSucceeded`, `LockID`, `LockMessage`), and
   * that class is shared byte-for-byte with the legacy client, so it must not grow facility fields here.
   *
   * Current Facility therefore comes from a **separate** call — `PatientService.getPatDemo(patientOID,
   * encounterOID).Info.EncFacility` — which is legacy's own source for it (`EncFacilityChange.vb:286-288`
   * reads `MidasObj.CurrentEncounter`'s demographics, not this response). Deliberately NOT the encounter
   * row's `FacilityName`: `PatLUResultsEncounter` carries a facility *name* and no OID, and the
   * same-facility refusal has to compare OIDs.
   */
  getEncounter(encounterOID: number): Observable<EncFacilityChange> {
    return this.api.getEncounterForFacilityChange(encounterOID);
  }

  /** Performs the change. Legacy: `FormDataSave` → `EncFacilityChangeSet(EncOID, NewFacOID, LockID, SessionID)`. */
  changeFacility(command: ChangeEncounterFacilityCommand): Observable<ChangeEncounterFacilityResult> {
    return this.api.changeEncounterFacility(command);
  }

  /**
   * Releases the lock taken by `getEncounter` on every exit path that is **not** a successful change —
   * cancel, selecting a different encounter, closing the page or its pill. A successful change must not
   * call this: `EncFacilityChangeSet` already released the lock server-side and the id may have been
   * recycled onto another session's lock.
   */
  releaseLock(lockId: number): Observable<boolean> {
    return this.api.releaseEncounterFacilityChangeLock(lockId);
  }
}
