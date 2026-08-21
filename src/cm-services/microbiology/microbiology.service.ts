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
    return [...results].sort(
      (a, b) =>
        this.parseCreationTimestamp(b.CreationDate, b.CreationTime) -
        this.parseCreationTimestamp(a.CreationDate, a.CreationTime)
    );
  }

  /** parseCreationTimestamp - parses `MM/DD/YYYY` + `h:mm A` into a timestamp via the Date(year, month,
   *  day, hours, minutes) numeric constructor rather than `new Date(string)`, whose parsing of
   *  locale-formatted strings is implementation-defined and can silently yield `Invalid Date`. Returns 0
   *  (sorts last) when CreationDate is missing or unparseable. */
  private parseCreationTimestamp(date?: string, time?: string): number {
    const dateMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((date || '').trim());
    if (!dateMatch) {
      return 0;
    }
    const [, month, day, year] = dateMatch;

    let hours = 0;
    let minutes = 0;
    const timeMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((time || '').trim());
    if (timeMatch) {
      const [, hourStr, minuteStr, meridiem] = timeMatch;
      hours = Number(hourStr) % 12;
      minutes = Number(minuteStr);
      if (meridiem.toUpperCase() === 'PM') {
        hours += 12;
      }
    }

    return new Date(Number(year), Number(month) - 1, Number(day), hours, minutes).getTime();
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
