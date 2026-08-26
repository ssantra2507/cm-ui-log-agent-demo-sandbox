import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  EncounterService as ApiEncounterService,
  MidasFunctions,
  Observation,
  ObservationExtendedScreenTuple,
  UserFormForm,
} from 'projects/cm-midas-api';

/**
 * Wrapper service around the auto-generated EncounterService client for the
 * Observation form (Encounter module). Mirrors the pattern of the sibling
 * EncounterService wrapper (getEncounter / setEncounter).
 */
@Injectable({
  providedIn: 'root',
})
export class ObservationService {
  private apiEncounterService = inject(ApiEncounterService);

  /** getObservation retrieves the Observation episode from the database.
   * @param encounterOID is the database OID for the encounter
   * @param functionCode is the function code (OBSVE for entry, OBSVI for inquiry)
   */
  public getObservation(
    encounterOID: number,
    functionCode: MidasFunctions
  ): Observable<ObservationExtendedScreenTuple> {
    return this.apiEncounterService.getObservation(encounterOID, functionCode === 'OBSVI');
  }

  /** setObservation sends the Observation object (plus user fields) to the database to be saved.
   * @param observation is the Observation data object
   * @param extScreenData is the extended screen (User Fields) data, if present
   */
  public setObservation(observation: Observation, extScreenData?: UserFormForm): Observable<number> {
    return this.apiEncounterService.setObservation({
      Data: observation,
      ExtScreenData: extScreenData,
    });
  }
}
