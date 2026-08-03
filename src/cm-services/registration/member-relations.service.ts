import { Injectable } from '@angular/core';
import {
  MemberRelations,
  MemberRelationsExtendedScreenTuple,
  MidasFunctions,
  RegistrationService as ApiRegistrationService,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { LockingService } from 'src/cm-services/public-api';

/** injectable declaration for the member relations service */
@Injectable({
  providedIn: 'root',
})
/** Member Relations Service provides the functionality for the Member Relations page. */
export class MemberRelationsService {
  /** constructor method for the Member Relations Service
   * @param apiRegistrationService generated Registration API service
   * @param lockingService shared locking service
   */
  constructor(private apiRegistrationService: ApiRegistrationService, private lockingService: LockingService) {}

  /** getMemberRelations retrieves the member relations episode from the database to present to the user.
   * Builds GET request using parameters provided:
   * @param patientOID is the database OID for the patient
   * @param episodeOID is the database OID for the episode
   * @param functionCode is the function code MRELI for Member Relations Inquiry or MRELE for Member Relations Entry
   */
  public getMemberRelations(
    patientOID: number,
    episodeOID: number,
    functionCode: MidasFunctions
  ): Observable<MemberRelationsExtendedScreenTuple> {
    return this.apiRegistrationService.getMemberRelations(patientOID, episodeOID, functionCode === 'MRELI');
  }

  /** setMemberRelations takes a memberRelations object and sends it to the database to be saved.
   * The request body carries `Data` only - the legacy setter is MemberRelSet(obj, SessionID) with no SaveOnly
   * parameter, and this form renders no extended screen, so neither `SaveOnly` nor `ExtScreenData` is sent.
   * @param memberRelations is the MemberRelations JSON object containing all data for the episode to be saved.
   */
  public setMemberRelations(memberRelations: MemberRelations): Observable<number> {
    return this.apiRegistrationService.setMemberRelations({
      Data: memberRelations,
    });
  }

  /** removeLock takes a lock and sends it to the database to be removed.
   * @param lockID is the member relations lock to be removed
   */
  removeLock(lockID: number) {
    return this.lockingService.removeLock(lockID);
  }

  /** createEvent takes in the event date and allocates an Event Number.
   * @param eventDate is a string of the format MM/dd/YYYY which contains the event date
   */
  public createEvent(eventDate: string): Observable<string> {
    return this.apiRegistrationService.getMemberRelationsEventNumber(eventDate);
  }

  /** isEventNoUnique checks whether an event number is still unallocated for this episode.
   * @param episodeOID number representing the current episode identifier
   * @param eventNo is the number to be checked.  This is a string identifier.
   */
  public isEventNoUnique(episodeOID: number, eventNo: string): Observable<boolean> {
    return this.apiRegistrationService.isMemberRelationsEventNumberUnique(episodeOID, eventNo);
  }
}
