import { Injectable } from '@angular/core';
import {
  MemberRelations,
  MemberRelationsExtendedScreenTuple,
  MemberRelationsRequest,
  MidasFunctions,
  RegistrationService as ApiRegistrationService,
  UserFormForm,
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
   * `ExtScreenData` carries the User Fields tab, which the WebAPI writes through ExtendedScreenSet before
   * MemberRelSet (legacy Registration/MemberRel.vb:2463 validates User Fields before assembling the payload).
   * `SaveOnly` distinguishes the two footer actions on the same MemberRelSet call - Save vs. Save & Close -
   * per finishSave()'s `!saveAndClose ? 1 : 0`.
   *
   * TODO regenerate `projects/cm-midas-api` (`build.bat`, needs Java + a live WebAPI) before merge: the
   * generated `MemberRelationsRequest` predates the WebAPI's new `ExtScreenData`/`SaveOnly` members, so the
   * request is cast here rather than hand-editing the generated folder, which CLAUDE.md forbids. The cast can
   * then be dropped.
   * @param memberRelations is the MemberRelations JSON object containing all data for the episode to be saved.
   * @param extScreenData is the extended-screen (User Fields) payload, or null when the form has none
   * @param saveOnly is 1 for a plain Save, 0 for Save & Close
   */
  public setMemberRelations(memberRelations: MemberRelations, extScreenData?: UserFormForm, saveOnly?: number): Observable<number> {
    return this.apiRegistrationService.setMemberRelations({
      Data: memberRelations,
      ExtScreenData: extScreenData ?? null,
      SaveOnly: saveOnly,
    } as MemberRelationsRequest);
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
