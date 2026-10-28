import { Injectable } from '@angular/core';
import { CoreService, LockFunction, NeonatalService, QMService, UIUXLockStatus } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/** Injectable declarator for the locking service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the locking service */
export class LockingService {
  /** Locking Service constructor */
  constructor(
    private apiCoreService: CoreService,
    private apiQMService: QMService,
    private apiNeonatalService: NeonatalService
  ) {}

  /** Text the server reports (lock check `Result` / Get `LockMessage`) while the module's User Fields
   * Definition is open for editing (mmLock.MAC / CheckLockInfo). */
  static readonly userFieldsDefinitionLockMessage = 'User fields definition is being modified.';

  /** Whether a lock message means the module's User Fields Definition is open — entry to the whole module
   * is refused then, not just the record, so no read-only fallback is offered.
   * @param message the lock check `Result` or the Get's `LockMessage`
   */
  static isUserFieldsDefinitionLock(message: string | null | undefined): boolean {
    return !!message?.startsWith(LockingService.userFieldsDefinitionLockMessage);
  }

  /** setLock sets a lock in a given function to allow for direct sets
   * @param file is the file/table reference
   * @param oid is the object id within the file/table
   * @param functionCode is the function code for the file (if applicable)
   * @return observable (LockFunction)
   */
  public setLock(file: string, oid: number, functionCode: string = ''): Observable<LockFunction> {
    return this.apiCoreService.lock(file, oid, functionCode);
  }

  /** removeLock takes a lock and sends it to the database to be removed.
   *  Builds POST request lock:
   *  serviceURL/episode/sessionID
   *  @param lockID is the id of the lock to be removed
   */
  public removeLock(lockID: number): void {
    if (lockID) {
      this.apiCoreService.unlockFunction({ LockID: lockID }).subscribe(() => {});
    }
  }

  /** lockCheck checks if a lock is taken.
   * @param globref is the globalreference being checked.  This gets translated to a global.
   * @param oid is the oid being checked.
   * @param sublfn is the sublfn, not required.
   * @param extfno is the extended file number, not required.
   * @return observable (UIUXLockStatus)
   */
  public lockCheck(
    globref: string,
    oid: number,
    sublfn: number | null = null,
    extfno: number | null = null
  ): Observable<UIUXLockStatus> {
    return this.apiCoreService.checkLockInfo(globref, oid, sublfn, extfno);
  }

  /** obstetricsLockCheck checks the MIDOB record lock for an encounter.
   * The generic lockCheck cannot be used for Obstetrics: the MIDOB lock is keyed on the OB record OID
   * (legacy mMomOID), NOT the encounterOID that navigation passes for FeatureLevel.Encounter forms — so
   * the generic check queries the wrong node and never finds the lock. The WebAPI GetObstetricsLockStatus
   * endpoint resolves the OB record OID from the encounter (inquiry-mode OBGet, no lock taken) and checks
   * the MIDOB lock on that OID server-side, returning the same UIUXLockStatus shape.
   * @param encounterOID the encounter whose OB record lock is being checked
   * @return observable (UIUXLockStatus)
   */
  public obstetricsLockCheck(encounterOID: number): Observable<UIUXLockStatus> {
    return this.apiQMService.getObstetricsLockStatus(encounterOID);
  }

  /** neonatalLockCheck checks the MIDNEO record lock for an encounter.
   * The generic lockCheck cannot be used for Neonatal: the MIDNEO lock is keyed on the Neonatal record's
   * own OID (legacy Neonatal.vb:909-922 loads the record with NeonatalGet and hands objNeo.LockID to
   * HandleLockInfo), NOT the encounterOID that navigation passes for FeatureLevel.Encounter forms — so the
   * generic check queries the wrong node and never finds the lock. The WebAPI GetNeonatalLockStatus
   * endpoint resolves the record OID from the encounter (inquiry-mode NeonatalGet, no lock taken) and
   * checks the MIDNEO lock on that OID server-side, returning the same UIUXLockStatus shape (mirrors
   * obstetricsLockCheck above).
   * @param encounterOID the encounter whose Neonatal record lock is being checked
   * @return observable (UIUXLockStatus)
   */
  public neonatalLockCheck(encounterOID: number): Observable<UIUXLockStatus> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiNeonatalService.getNeonatalLockStatus(encounterOID);
  }

  /** bloodBankLockCheck checks the MIDBB record lock for an encounter.
   * The generic lockCheck cannot be used for Blood Bank: the MIDBB lock is keyed on the Blood record OID,
   * NOT the encounterOID/episodeOID that navigation passes for FeatureLevel.Episode forms — so the generic
   * check queries the wrong node and never finds the lock. The WebAPI GetBloodLockStatus endpoint resolves
   * the record OID from the encounter (inquiry-mode BloodGet, no lock taken) and checks the MIDBB lock on
   * that OID server-side, returning the same UIUXLockStatus shape (mirrors obstetricsLockCheck above).
   * @param encounterOID the encounter whose Blood Bank record lock is being checked
   * @return observable (UIUXLockStatus)
   */
  public bloodBankLockCheck(encounterOID: number): Observable<UIUXLockStatus> {
    return this.apiQMService.getBloodLockStatus(encounterOID);
  }

  /** criticalCareLockCheck checks the MIDCC record lock for an encounter's critical-care episode.
   * The generic lockCheck cannot be used for Critical Care: the MIDCC lock is keyed on the critical-care
   * record's own OID (legacy CriticalCare.vb:1252-1257 loads the record via CriticalCareGet, THEN calls
   * HandleLockInfo), NOT the episodeOID || encounterOID that navigation passes for FeatureLevel.Episode
   * forms — so the generic check queries the wrong node and never finds the lock (CF-024). The WebAPI
   * GetCriticalCareLockStatus endpoint resolves the record OID (inquiry-mode CriticalCareGet, no lock
   * taken) and checks the MIDCC lock on that OID server-side, returning the same UIUXLockStatus shape
   * (mirrors bloodBankLockCheck / obstetricsLockCheck above). Unlike those two it needs BOTH OIDs,
   * because CriticalCareGet is episode-keyed.
   * @param encounterOID the encounter whose critical-care record lock is being checked
   * @param episodeOID the critical-care episode (0 for a new episode — reports 'Not Locked')
   * @return observable (UIUXLockStatus)
   */
  public criticalCareLockCheck(encounterOID: number, episodeOID: number): Observable<UIUXLockStatus> {
    return this.apiQMService.getCriticalCareLockStatus(encounterOID, episodeOID);
  }

  /** Transform lock title from .NET for Angular
   * @param lockMessage is the lock message from form init response
   * @return new title for modal
   */
  public getFocusLockedTitle(lockMessage: string): string {
    return lockMessage.startsWith('Focus definition for') ? 'Record is Locked' : 'Event is Locked';
  }

  /** Transform lock message from .NET for Angular
   * @param lockMessage is the lock message from form init response
   * @return new message for modal
   */
  public getFocusLockedMessage(lockMessage: string): string {
    if (lockMessage.startsWith('Focus definition for')) {
      // lockMessage is in the format: Focus definition for <FocusForm> is currently being modified.
      // Accept current message.
    }
    if (lockMessage.startsWith('Record currently being processed by')) {
      // lockMessage is in the format: 'Record currently being processed by <FirstName LastName>.'
      // Rebuild message.
      const lockUser = lockMessage.substring(36, lockMessage.length - 1);
      lockMessage = '(Locked by ' + lockUser + ')<br />';
      lockMessage += 'New Events cannot be created while Events for the same Patient or<br />';
      lockMessage += 'Process are locked for Editing.<br /><br />Please try again later.';
    }
    return lockMessage;
  }
}
