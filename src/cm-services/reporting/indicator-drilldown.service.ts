import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  IndicatorProfileService,
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncountersGet,
  SmarTrackCompileDrillDownEncounterItems,
  SmarTrackRules,
  DashboardService,
  SmarTrackCompileIDTypes,
} from 'projects/cm-midas-api';

@Injectable({
  providedIn: 'root',
})
export class IndicatorDrilldownService {
  constructor(
    private indicatorProfileService: IndicatorProfileService,
    private dashboardServiceApi: DashboardService,
  ) {}

  getDrillDownResults(input: SmarTrackCompileDrillDownInput): Observable<SmarTrackCompileDrillDownResults> {
    return this.indicatorProfileService.smarTrackCompileDrillDown(input) as Observable<SmarTrackCompileDrillDownResults>;
  }

  getEncounters(payload: SmarTrackCompileEncountersGet): Observable<SmarTrackCompileDrillDownEncounterItems> {
    return this.indicatorProfileService.smarTrackCompileEncountersGet(payload) as Observable<SmarTrackCompileDrillDownEncounterItems>;
  }

  getIndicatorDefinition(indicatorOID: number): Observable<SmarTrackRules> {
    return  this.dashboardServiceApi.getIndicatorGraph(indicatorOID) as unknown as Observable<SmarTrackRules>;
  }
  
  getIdTypes(facilityOid: number): Observable<SmarTrackCompileIDTypes> {
    return this.indicatorProfileService.smarTrackCompileIDTypesGet(facilityOid) as Observable<SmarTrackCompileIDTypes>;
  }
}
