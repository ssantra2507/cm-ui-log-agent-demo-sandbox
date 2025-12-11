import { Injectable } from '@angular/core';
import { CoreService, LockFunction, UIUXLockStatus } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';

/** Injectable declarator for the locking service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the locking service */
export class LockingService {
  /** Locking Service constructor */
  constructor(private apiCoreService: CoreService) {}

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
