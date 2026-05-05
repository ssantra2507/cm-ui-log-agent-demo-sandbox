import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  IndicatorProfileService,
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncountersGet,
  SmarTrackCompileDrillDownEncounterItems,
} from 'projects/cm-midas-api';

@Injectable({
  providedIn: 'root',
})
export class IndicatorDrilldownService {
  constructor(private indicatorProfileService: IndicatorProfileService) {}

  getDrillDownResults(input: SmarTrackCompileDrillDownInput): Observable<SmarTrackCompileDrillDownResults> {
    return this.indicatorProfileService.smarTrackCompileDrillDown(input) as Observable<SmarTrackCompileDrillDownResults>;
  }

  getEncounters(payload: SmarTrackCompileEncountersGet): Observable<SmarTrackCompileDrillDownEncounterItems> {
    return this.indicatorProfileService.smarTrackCompileEncountersGet(payload) as Observable<SmarTrackCompileDrillDownEncounterItems>;
  }
}
