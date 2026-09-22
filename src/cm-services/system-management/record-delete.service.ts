import { Injectable, inject } from '@angular/core';
import {
  DeleteEncounterCommand,
  DeleteEpisodesCommand,
  DeletePatientCommand,
  DeleteSingleEpisodeCommand,
  GetRecordTreeDetailsQuery,
  PatExplorerDetails,
  PatExplorerNode,
  RecordDeleteResult,
} from 'projects/cm-midas-api';
import { RecordDeleteService as ApiRecordDeleteService } from 'projects/cm-midas-api/api/recordDelete.service';
import { Observable } from 'rxjs';

/**
 * Data-access for the System Management → Patient Data Management "Record Delete" tab
 * (legacy SystemManager/PatDelete.vb, which inherits Navigator/PatExplorer.vb; function code PTDEL).
 * Server side is `Midas.WebAPI/Controllers/RecordDeleteController.cs`.
 *
 * Delegates to the generated `RecordDeleteService`
 * (`projects/cm-midas-api/api/recordDelete.service.ts`, registered app-wide via `ApiModule`) rather
 * than calling `HttpClient` directly, so the tab keeps one stable import surface regardless of what
 * the next `build.bat` regeneration reshapes.
 *
 * Errors are deliberately **not** swallowed here (no `catchError(of(...))`). On a destructive screen
 * a swallowed error is the worst possible outcome: a failed delete that looks like a completed one.
 * The caller owns error presentation.
 *
 * **Every delete here returns `{ Succeeded, Message }` and callers must branch on `Succeeded`.**
 * All four `PatDel*` server routines signal success with an **empty string** and failure with the
 * reason, which is the inverse of the Merge Patient family's "always true" result — a caller that
 * tests `!Message` would read a cancelled modal's empty emission as a successful permanent delete
 * (CF-008).
 *
 * `SessionId` on every command is set server-side from the auth token and is ignored if supplied.
 */
@Injectable({
  providedIn: 'root',
})
export class RecordDeleteDataService {
  private api = inject(ApiRecordDeleteService);

  /**
   * Loads the patient's whole record structure for the left-hand tree. Takes **no** lock — browsing
   * a patient must not block the sibling Merge/Move tabs, which contend for the same session-scoped
   * globref.
   *
   * Each node carries `CanDelete` and `IsInquiryOnly`, which the tab's refusal matrix reads. Note
   * that `IsSecured` exists only on `PatExplorerDetailsRecord`, so a tree node cannot express
   * record-level security.
   *
   * The node set arrives unfiltered and must stay that way apart from the one node legacy removes by
   * name: a Discharge folder renders on every Inpatient encounter even when empty (R27), so an
   * "omit empty folders" filter would be a behaviour change, not a tidy-up.
   */
  getRecordTree(patOID: number): Observable<PatExplorerNode> {
    return this.api.getRecordDeleteTree(patOID);
  }

  /**
   * Loads the episode list for the selected tree node (right-hand pane). Takes **no** lock.
   *
   * All of `Global`, `PatOID`, `EncOID`, `ListEncOIDs` and `Level` must be forwarded from the
   * selected node. `ListEncOIDs` and `Level` look optional and are not — dropping either does not
   * error, it silently returns a different, plausible-looking result set.
   *
   * `ColumnHeaders[0]` plus the focused record's `Fields[0]` are what
   * {@link deleteSingleEpisode}'s `AuditDesc` is composed from, so the headers must be kept
   * alongside the rows rather than discarded after rendering.
   */
  getRecordTreeDetails(query: GetRecordTreeDetailsQuery): Observable<PatExplorerDetails> {
    return this.api.getRecordDeleteTreeDetails(query);
  }

  /**
   * Deletes the patient and everything beneath them. Irreversible, and the widest blast radius on
   * this screen.
   */
  deletePatient(command: DeletePatientCommand): Observable<RecordDeleteResult> {
    return this.api.deleteRecordPatient(command);
  }

  /**
   * Deletes one encounter, or **all** of the patient's encounters when `EncOID` is 0.
   *
   * `EncOID: 0` is a deliberate, documented mode ("all encounters"), not a missing value — it is the
   * branch the "Encounters" folder node takes. Callers must therefore never default `EncOID` to 0 to
   * mean "unknown", and the confirmation text must make the two cases visibly different.
   */
  deleteEncounter(command: DeleteEncounterCommand): Observable<RecordDeleteResult> {
    return this.api.deleteRecordEncounter(command);
  }

  /**
   * Deletes every episode of one record type under the selected node.
   *
   * `Global` must be the **full, unsplit** globref as it arrived on the node (e.g. `MIDINF(123)`).
   * The split on "(" that the scope resolver performs exists only to derive the bare global name for
   * its own branching and to recover `EpInfo`; the value sent here is the unsplit one.
   */
  deleteEpisodes(command: DeleteEpisodesCommand): Observable<RecordDeleteResult> {
    return this.api.deleteRecordEpisodes(command);
  }

  /**
   * Deletes a single episode — the row-level delete from the right-hand list.
   *
   * Two fields are easy to get wrong:
   * - `EpInfo` is a **string**, not a number. It is usually the episode OID but in some cases
   *   (mostly Hospital Case Management) a composite sub-node value such as `'67,1,2'`. Coercing it
   *   to a number would truncate that to `67` and irreversibly delete the wrong record.
   * - `AuditDesc` is display text this client composes
   *   (`<column 0 header>: <focused item text>`) that the server persists as audit data. It cannot
   *   be re-derived server-side, because the server has no access to the rendered column headers.
   */
  deleteSingleEpisode(command: DeleteSingleEpisodeCommand): Observable<RecordDeleteResult> {
    return this.api.deleteRecordSingleEpisode(command);
  }

  /**
   * Clears this session's merge/delete lock. A safety net for exit paths (tab switch away, pill
   * close, page cleanup), **not** part of the normal delete flow — the server releases in a
   * `finally` on every delete outcome.
   *
   * Needs no lock id: the server routine is keyed by session id alone, so a caller can only ever
   * clear its own lock, and unlocking a session that holds none is a no-op. That is what makes it
   * safe to call unconditionally from cleanup.
   */
  releaseLock(): Observable<boolean> {
    return this.api.releaseRecordDeleteLock();
  }
}
