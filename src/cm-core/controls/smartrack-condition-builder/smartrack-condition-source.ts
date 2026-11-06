import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import { SmarTrackRulesConditionValidate, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';

/**
 * The per-screen server calls the SmarTrack condition builder needs. Each host screen provides its own
 * implementation, so the `[RequiredPermissions]` gating stays with the screen (CF-002): Indicator Definition
 * (15.10) binds its `STDF`-gated `IndicatorDefinitionService`; Worklist Rule Definition (14.4) will bind its
 * `STW`/`STDW`-gated equivalent. The builder never picks an endpoint itself.
 */
export interface SmarTrackConditionSource {
  /** Legacy `SmarTrackDefnConditionNew(variableOID, SessionID)` (`IndicatorRuleDefn.vb:2655`). */
  conditionNew(variableOID: number): Observable<SmarTrackRulesQualifyingConditions>;
  /** Legacy `SmarTrackDefnValidate(variableOID, text)` (`:2556-2575`), for Range / FreeText / IsLike cells. */
  validateValue(variableOID: number, value: string): Observable<SmarTrackRulesConditionValidate>;
}

export const SMARTRACK_CONDITION_SOURCE = new InjectionToken<SmarTrackConditionSource>('SMARTRACK_CONDITION_SOURCE');
