import { inject, Injectable } from '@angular/core';
import { InfectionControlService as ApiInfectionControlService } from 'projects/cm-midas-api/api/infectionControl.service';
import {
  MicrobiologyResultsExtendedScreenTuple,
  MicroResultsList,
  MicrobiologyResults,
} from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';


@Injectable({
  providedIn: 'root',
})
export class MicrobiologyService {
  private apiService = inject(ApiInfectionControlService);
    /**
   * Get all microbiology results for an encounter (selection grid data), sorted by
   * CreationDate/CreationTime descending so the most recently created result is first.
   */
  public getMicroResults(encounterOID: number): Observable<MicroResultsList> {
    return this.apiService
      .getMicroResults(encounterOID)
      .pipe(map((list) => ({ ...list, Results: this.sortByCreationDesc(list?.Results || []) })));
  }

  /** sortByCreationDesc - orders microbiology results by CreationDate/CreationTime, latest first. */
  private sortByCreationDesc(results: MicrobiologyResults[]): MicrobiologyResults[] {
    return [...results].sort((a, b) => {
      const aCreated = new Date(`${a.CreationDate || ''} ${a.CreationTime || ''}`.trim()).getTime() || 0;
      const bCreated = new Date(`${b.CreationDate || ''} ${b.CreationTime || ''}`.trim()).getTime() || 0;
      return bCreated - aCreated;
    });
  }

  /**
   * Get a single microbiology result with extended screen and lock
   */
  public getMicroResult(encounterOID: number, oid: number, inquiryMode?: boolean): Observable<MicrobiologyResultsExtendedScreenTuple> {
    return this.apiService.getMicroResult(encounterOID, oid, inquiryMode);
  }

  /**
   * Get a microbiology result by its string Result ID
   */
  public getMicroResultByID(resultId: string): Observable<MicrobiologyResults> {
    return this.apiService.getMicroResultByID(resultId);
  }

  /**
   * Get a microbiology result by OID within an encounter
   */
  public getMicroResultByOID(encounterOID: number, oid: number): Observable<MicroResultsList> {
    return this.apiService.getMicroResultByOID(encounterOID, oid);
  }

  /**
   * Save a microbiology result
   */
  public setMicroResult(data: MicrobiologyResultsExtendedScreenTuple): Observable<boolean> {
    return this.apiService.setMicroResult(data);
  }

  /**
   * Get the next available microbiology result ID
   */
  public getNextMicroResultID(): Observable<string> {
    return this.apiService.getNextMicroResultID();
  }
}
