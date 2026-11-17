import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  DictTerm,
  EmailCheckResult,
  SmarTrackEmail,
  SmarTrackRules,
  SmarTrackRulesConditionValidate,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRulesSaveResponse,
  WorklistRuleDefinitionService,
} from 'projects/cm-midas-api';

/**
 * `ServerClasses.SmarTrackRules` as the server now returns it. The generated `SmarTrackRules` model lacks
 * the three members T2 added to `Midas.Models/Server/ServerClasses.vb` (`:6798-6800`, matching legacy
 * `Globals/ServerClasses.vb:6447-6449`), so they are declared here until the client is regenerated.
 * Shared with Rule & Indicator Processing (STP/STPW).
 */
export interface SmarTrackRulesDetail extends SmarTrackRules {
  AssignedToProvider?: DictTerm;
  SendProviderEmail?: SmarTrackEmail;
  AutocompleteWL?: boolean;
}

/**
 * Transport for `api/WorklistRuleDefinition` (14.4 Worklist / Rule Definition, legacy
 * `SmarTrackWorklists/WorklistRuleDefn.vb`, function code `STDW`). Server side is
 * `Midas.WebAPI/Controllers/WorklistRuleDefinitionController.cs`; every endpoint is class-gated on `STDW`.
 *
 * Carried from the WRD reference branch, where it talked to `HttpClient` directly because the generated
 * client was not regenerated. It now delegates to the generated `WorklistRuleDefinitionService` (produced
 * from the T1 WebAPI, scoped to this controller's models) and keeps the reference branch's public names, so
 * the components read in the legacy vocabulary. Added here: `saveOnly` on save. The landing list does not come
 * through here: it reads the core dictionary lookup (US 1776379), as Indicator Definition's landing does.
 *
 * `code/duplicate` and `vwl/check` are `ActionResult<string>`; a JSON-quoted body is unwrapped defensively
 * ({@link unwrapTextResult}) and `null` collapses to legacy's own "no message" value, `''`.
 */
export const unwrapTextResult = (body: string | null | undefined): string => {
  const text = `${body ?? ''}`;
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    try {
      return `${(JSON.parse(text) as string) ?? ''}`;
    } catch {
      return text;
    }
  }
  return text;
};

@Injectable({
  providedIn: 'root',
})
export class WorklistRuleDefinitionApiService {
  private readonly api = inject(WorklistRuleDefinitionService);

  /** Lock-taking read (`SmarTrackDefnGet`); `LockID` / `LockMessage` carry the contention result. */
  getRule(oid: number): Observable<SmarTrackRules> {
    return this.api.worklistRuleDefinitionGet(oid);
  }

  /** Lock-free read (`SmarTrackDefnGetReadOnly`). */
  getRuleReadOnly(oid: number): Observable<SmarTrackRules> {
    return this.api.worklistRuleDefinitionGetReadOnly(oid);
  }

  /**
   * `SmarTrackDefnSet(obj, Confirmed, SessionID, SaveOnly)` — the UI drives the confirm loop. `saveOnly` 1 keeps
   * the record lock (Save: IRIS re-locks and links it), 0 releases it (Save & close) — D-39.
   */
  save(rule: SmarTrackRules, confirmed: boolean, saveOnly: 0 | 1): Observable<SmarTrackRulesSaveResponse> {
    return this.api.worklistRuleDefinitionSave(rule, !!confirmed, saveOnly);
  }

  /** `SmarTrackDefnDelete(oid, Confirmed, SessionID, DeleteOnlySmyInfo:=False)`. */
  deleteRule(oid: number, confirmed: boolean): Observable<SmarTrackRulesSaveResponse> {
    return this.api.worklistRuleDefinitionDelete(oid, !!confirmed);
  }

  /**
   * The Process Rule pop-up (legacy `ProcessMonitorIndicatorRule.FormDataSave`): `SmarTrackProcProcessRules(obj,
   * "STPW", SessionID)` for one saved indicator-monitoring rule. Months are `MM/YYYY` (IRIS month buckets).
   */
  processRule(ruleOid: number, startMonth: string, endMonth: string, removeExistingEntries: boolean): Observable<boolean> {
    return this.api.worklistRuleDefinitionProcess({
      RuleOID: ruleOid,
      StartMonth: startMonth,
      EndMonth: endMonth,
      RemoveExistingEntries: !!removeExistingEntries,
    });
  }

  /** `SmarTrackDefnCopy(RuleOID, SessionID)`. */
  copyRule(oid: number): Observable<SmarTrackRules> {
    return this.api.worklistRuleDefinitionCopy(oid);
  }

  /** `SmarTrackDefnConditionNew(VarOID, SessionID)`. */
  newCondition(varOid: number): Observable<SmarTrackRulesQualifyingConditions> {
    return this.api.worklistRuleDefinitionConditionNew(varOid);
  }

  /** `SmarTrackDefnValidate(VarOID, Input)`. */
  validateCondition(varOid: number, input: string): Observable<SmarTrackRulesConditionValidate> {
    return this.api.worklistRuleDefinitionConditionValidate({ VarOID: varOid, Input: input ?? '' });
  }

  /** `SmarTrackDefnWorklistIDCheckDuplicate(WorklistID, OID)` — true when the title is already used. */
  isTitleDuplicate(title: string, oid: number): Observable<boolean> {
    return this.api.worklistRuleDefinitionTitleDuplicate(title ?? '', oid ?? 0);
  }

  /** `SmarTrackDefnFocusCheck(FocusName, Monitor)`. */
  focusCheck(focusName: string, monitor: string): Observable<boolean> {
    return this.api.worklistRuleDefinitionFocusCheck(focusName ?? '', monitor ?? '');
  }

  /** `SmarTrackRulesCheckVirtualWorklistTable(TableOID, VirtualWorklistOID)` — `''` when acceptable. */
  checkVirtualWorklist(tableOid: number, vwlOid: number): Observable<string> {
    return this.api
      .worklistRuleDefinitionVirtualWorklistCheck(tableOid ?? 0, vwlOid ?? 0)
      .pipe(map((body) => unwrapTextResult(body)));
  }

  /** `VirtualWorklistIsEnabled("*")`. */
  isVirtualWorklistEnabled(): Observable<boolean> {
    return this.api.worklistRuleDefinitionVirtualWorklistEnabled();
  }

  /** `IsProcessFocus(TableOID)`. */
  isProcessFocus(tableOid: number): Observable<boolean> {
    return this.api.worklistRuleDefinitionIsProcessFocus(tableOid);
  }

  /** Session `^TPO` preparation for the `IndicatorToMonitor` / `MonitorElapsedTimeMods` lookups. */
  sessionPrep(): Observable<boolean> {
    return this.api.worklistRuleDefinitionSessionPrep();
  }

  /** Code duplicate check on `SmarTrackRules_136` — `''` when free, otherwise the holder's text. */
  checkCodeDuplicate(code: string, oid: number): Observable<string> {
    return this.api
      .worklistRuleDefinitionCodeDuplicate(code ?? '', oid ?? 0)
      .pipe(map((body) => unwrapTextResult(body)));
  }

  /** Name (Description) duplicate check on `SmarTrackRules_136` — a "Proceed?" prompt on Confirm / Save (D-6). */
  isNameDuplicate(name: string, oid: number): Observable<boolean> {
    return this.api.worklistRuleDefinitionNameDuplicate(name ?? '', oid ?? 0);
  }

  /** Whether the employee has an e-mail address defined. */
  employeeEmailCheck(oid: number): Observable<EmailCheckResult> {
    return this.api.worklistRuleDefinitionEmployeeEmailCheck(oid);
  }

  /** Whether the provider has an e-mail address defined. */
  providerEmailCheck(oid: number): Observable<EmailCheckResult> {
    return this.api.worklistRuleDefinitionProviderEmailCheck(oid);
  }

}
