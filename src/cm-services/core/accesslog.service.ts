import { Injectable, NgZone } from '@angular/core';
import { tap } from 'rxjs';
import { AccessLog, AccessLogAction, CoreService } from 'projects/cm-midas-api';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';

/** injectable allows the service to be injected */
@Injectable({
  providedIn: 'root',
})

/** file service class declaration used for managing file uploads and downloads */
export class AccessLogService {
  /** Risk Event Service constructor
   */
  constructor(private apiCoreService: CoreService, private zone: NgZone) {}

  /** Set add
   * "/v1/home/accesslog/:sessionID":
   * @param addlParameters any additional parameters
   * @param keepOpen AB#1778958: leave a finished-action row open - the page closes it later with its other rows
   * (AccessLogRowsService)
   * @return HTTP post object
   */
  public addAuditLog(addlParameters: AccessLog, keepOpen = false) {
    // AB#1778958: a row posted as an already-finished action (EntryLog + DataSaved: a save, delete, merge...)
    // has no page exit to close it, so the report showed a blank Date/Time Out. Close it as soon as it is
    // written: the exit is the same row with EntryLog false and OID = the ^MPLOG id the server returned.
    // A page's own rows are kept open instead (keepOpen) and closed together when the page closes.
    const closeOnWrite = !keepOpen && addlParameters?.EntryLog === true && addlParameters?.DataSaved === true;
    const exitLog: AccessLog = closeOnWrite ? { ...addlParameters, EntryLog: false } : null;
    return this.zone.runOutsideAngular(() => {
      return this.apiCoreService.addAccessLog(addlParameters).pipe(
        tap((logID: number) => {
          if (exitLog && logID > 0) {
            this.apiCoreService.addAccessLog({ ...exitLog, OID: logID }).subscribe({
              error: (err) => console.error('Error adding audit log', err),
            });
          }
        })
      );
    });
  }

  /** Posts an access log with **no action**.
   *
   * `AddExitAccessLog` forces `Action = AccessLogAction.None` server-side
   * (`Midas.WebAPI/Controllers/CoreController.cs:573-580`) and changes nothing else - despite the
   * endpoint's name it is the blank-`Action` door, not the exit-log door: `EntryLog` is still whatever
   * the caller puts in the payload. `ModuleComponent.accessLogAdd()` cannot post this shape at all,
   * because its `accessLog.Action !== null` guard (`modulecomponent.ts:1298`) drops the row silently.
   *
   * Legacy uses a blank action for a Focus Definition delete (`Focus/UserFormDefinition.vb:8863-8875`),
   * which is what the audit report renders as an empty `Action:` column.
   *
   * Callers should set `EntryLog: true` - a new, self-contained row. Send `EntryLog: false` only with
   * `OID` = a real entry log's id, never a record OID: Cache uses it as a raw `^MPLOG` subscript and
   * rewrites that row's associated-log pointer (`src/mac/mmAccessLog.MAC:139-140`).
   *
   * @param log the accesslog payload to post
   * @param keepOpen AB#1778958: leave the row open - the page closes it later with its other rows
   * @return HTTP post object
   */
  public addNoActionAuditLog(log: AccessLog, keepOpen = false) {
    // AB#1778958: a finished no-action row (EntryLog + DataSaved, e.g. a Focus Definition delete) is closed as it is
    // written, through the same no-action door so the exit keeps the blank Action
    const exitLog: AccessLog =
      !keepOpen && log?.EntryLog === true && log?.DataSaved === true ? { ...log, EntryLog: false } : null;
    return this.zone.runOutsideAngular(() => {
      return this.apiCoreService.addExitAccessLog(log).pipe(
        tap((logID: number) => {
          if (exitLog && logID > 0) {
            this.apiCoreService.addExitAccessLog({ ...exitLog, OID: logID }).subscribe({
              error: (err) => console.error('Error adding audit log', err),
            });
          }
        })
      );
    });
  }

  /** set accesslog audit based on action passed
   *
   * @param action C:CREATE; M:MODIFY; A:ACCESS;D:DELETE  -- flag needs to be set - .Net Code calculates is based on datasaved/datadeleted and new entry flags
   * @param OID used with M/D actions to close loop
   * @param accessLog optional- accesslog object to hold the audit data, if null set up a new object.
   */
  public setAccessLogAction(action: AccessLogAction, OID?: number, accessLog?: AccessLog): AccessLog {
    if (!accessLog) {
      accessLog = GetDefaultAccessLog();
    }
    switch (action) {
      case AccessLogAction.Access:
        accessLog = this.getAddAccessLog(accessLog, OID);
        break;
      case AccessLogAction.Modify:
        accessLog = this.getModifyAccessLog(accessLog, OID);
        break;
      case AccessLogAction.Cancel:
        // AB#1778958: closing a page without saving exits its entry row as Access / Data Saved No (legacy
        // FormClose -> General.SetAccessLogAction). The empty (null Action) close was never posted, so the
        // row kept a blank Date/Time Out. With no entry row there is nothing to close.
        accessLog = OID > 0 ? this.getCloseAccessLog(accessLog, OID) : this.getEmptyCloseAccessLog(accessLog, OID);
        break;
      case AccessLogAction.Delete:
        accessLog = this.getDeleteAccessLog(accessLog, OID);
        break;
      case AccessLogAction.Create:
        accessLog = this.getCreateAccessLog(accessLog, OID);
        break;
      default:
        accessLog = this.getEmptyAccessLog(accessLog);
        break;
    }
    return accessLog;
  }

  /**
   * Sets accesslog action to Empty
   * @param accessLog accessLog to set
   */
  private getEmptyAccessLog(accessLog: AccessLog): AccessLog {
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    return accessLog;
  }

  /**
   * Sets accesslog action to Access
   * @param accessLog accessLog to set
   */
  private getAddAccessLog(accessLog: AccessLog, accessLogID?: number): AccessLog {
    accessLog.Action = AccessLogAction.Access;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    accessLog.OID = accessLogID;
    return accessLog;
  }

  /** return modify accesslog
   * Sets accesslog action to Modify
   * @param accessLog accessLog to set
   * @returns AccessLog
   */
  private getModifyAccessLog(accessLog: AccessLog, OID: number): AccessLog {
    accessLog.Action = AccessLogAction.Modify;
    accessLog.DataSaved = true;
    accessLog.EntryLog = false;
    accessLog.OID = OID;
    return accessLog;
  }

  /** return modify accesslog
   * Sets accesslog action to Close with no Save
   * @param accessLog accessLog to set
   * @returns AccessLog
   */
  private getCreateAccessLog(accessLog: AccessLog, OID: number): AccessLog {
    accessLog.Action = AccessLogAction.Create;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    if (OID) {
      // Encounter will "SAVE" a create action
      accessLog.OID = OID;
      accessLog.EntryLog = false;
      accessLog.DataSaved = true;
    }
    return accessLog;
  }

  /** return modify accesslog
   * Sets accesslog action to Close with no Save
   * @param accessLog accessLog to set
   * @returns AccessLog
   */
  private getCloseAccessLog(accessLog: AccessLog, OID: number): AccessLog {
    accessLog.Action = AccessLogAction.Access;
    accessLog.DataSaved = false;
    accessLog.EntryLog = false;
    accessLog.OID = OID;
    return accessLog;
  }

  /** return modify accesslog
   * Sets accesslog action to Empty Close with no Save
   * @param accessLog accessLog to set
   * @returns AccessLog
   */
  private getEmptyCloseAccessLog(accessLog: AccessLog, OID: number): AccessLog {
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = false;
    accessLog.OID = OID;
    return accessLog;
  }

  /** return modify accesslog
   * Sets accesslog action to Delete
   * @param accessLog accessLog to set
   * @returns AccessLog
   */
  private getDeleteAccessLog(accessLog: AccessLog, OID: number): AccessLog {
    accessLog.Action = AccessLogAction.Delete;
    accessLog.DataSaved = true;
    accessLog.EntryLog = false;
    accessLog.OID = OID;
    accessLog.DataDeletedUsingFunction = true;
    return accessLog;
  }
}
