import { Injectable } from '@angular/core';
import { InfectionControlService as ApiInfectionControlService } from 'projects/cm-midas-api/api/infectionControl.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class InfectionControlService {
  constructor(
    private apiService: ApiInfectionControlService
  ) {}



  /**
   * Get infection comments for a given infection OID
   */
  public getInfectionComments(infectionOID: number): Observable<string> {
    return this.apiService.getInfectionComments(infectionOID);
  }
}
