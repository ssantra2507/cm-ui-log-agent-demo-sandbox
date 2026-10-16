import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { DictTerm, SmarTrackEmail, SmarTrackRules, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/*
 * Transport for api/WorklistRuleDefinition (14.4 Worklist / Rule Definition, legacy
 * SmarTrackWorklists/WorklistRuleDefn.vb, function code STDW). Server side is
 * `Midas.WebAPI/Controllers/WorklistRuleDefinitionController.cs`.
 *
 * Talks to HttpClient directly rather than through `projects/cm-midas-api`, matching
 * `nhsn-recomputation.service.ts`: the generated client is produced by `build.bat` and must never be
 * hand-edited, and a full regeneration is known to break unrelated call sites (decision T3: no
 * regeneration for this task). Once the client is regenerated the local interfaces below can be
 * replaced by the generated ones; the public surface of this service does not change.
 *
 * Shared with Part A: the Rule-details modal reads a rule through `RuleIndicatorProcessingApiService`
 * (`api/SmarTrackProcessing/ruledetail`, STP/STPW-gated), and types it with {@link SmarTrackRulesDetail}.
 */

/**
 * `ServerClasses.SmarTrackRules` as the server now returns it. The generated `SmarTrackRules` model lacks
 * the three members T2 added to `Midas.Models/Server/ServerClasses.vb` (`:6798-6800`, matching legacy
 * `Globals/ServerClasses.vb:6447-6449`), so they are declared here until the client is regenerated.
 */
export interface SmarTrackRulesDetail extends SmarTrackRules {
  AssignedToProvider?: DictTerm;
  SendProviderEmail?: SmarTrackEmail;
  AutocompleteWL?: boolean;
}

/** Wire shape of `ServerClasses.SmarTrackRules_SaveResponse` (no generated model exists). */
export interface SmarTrackRulesSaveResponse {
  CannotBeProcessed?: boolean;
  ConfirmationMessage?: string;
  NeedsConfirmation?: boolean;
  OID?: number;
}

/** Wire shape of `ServerClasses.SmarTrackRules_ConditionValidate` (no generated model exists). */
export interface SmarTrackRulesConditionValidate {
  ValidResult?: boolean;
  ValidationMessage?: string;
}

/** Wire shape of `Midas.Web.Models.SmarTrackConditionValidateRequest`. */
export interface SmarTrackConditionValidateRequest {
  VarOID: number;
  Input: string;
}

/** Wire shape of `Midas.Web.Models.EmailCheckResult`. */
export interface EmailCheckResult {
  HasEmail?: boolean;
}

/**
 * `ActionResult<string>` endpoints are written by ASP.NET Core's `StringOutputFormatter` as `text/plain`
 * (the browser's `*\/*` Accept makes the server ignore content negotiation), so they are read with
 * `responseType: 'text'`. A JSON-quoted body (a proxy or a future formatter change) is still unwrapped,
 * so both shapes yield the same plain string. `null`/`undefined` collapse to `''`, legacy's own
 * "no message" value (`If sMsg <> String.Empty`).
 */
export const unwrapTextResult = (body: string | null | undefined): string => {
  const text = body ?? '';
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    try {
      return (JSON.parse(text) as string) ?? '';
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
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return `${this.environmentService?.Config?.ApiUrl ?? ''}/api/WorklistRuleDefinition`;
  }

  /** Lock-taking read (`SmarTrackDefnGet`); `LockID`/`LockMessage` carry the contention result. */
  getRule(oid: number): Observable<SmarTrackRulesDetail> {
    return this.http.get<SmarTrackRulesDetail>(`${this.baseUrl}/${oid}`);
  }

  /** Lock-free read (`SmarTrackDefnGetReadOnly`). */
  getRuleReadOnly(oid: number): Observable<SmarTrackRulesDetail> {
    return this.http.get<SmarTrackRulesDetail>(`${this.baseUrl}/${oid}/readonly`);
  }

  /** `SmarTrackDefnSet(obj, Confirmed, SessionID)` — the UI drives the confirm loop. */
  save(rule: SmarTrackRulesDetail, confirmed: boolean): Observable<SmarTrackRulesSaveResponse> {
    const params = new HttpParams().set('confirmed', String(!!confirmed));
    return this.http.post<SmarTrackRulesSaveResponse>(`${this.baseUrl}/save`, rule, { params });
  }

  /** `SmarTrackDefnDelete(oid, Confirmed, SessionID, DeleteOnlySmyInfo:=False)`. */
  deleteRule(oid: number, confirmed: boolean): Observable<SmarTrackRulesSaveResponse> {
    const params = new HttpParams().set('confirmed', String(!!confirmed));
    return this.http.delete<SmarTrackRulesSaveResponse>(`${this.baseUrl}/${oid}`, { params });
  }

  /** `SmarTrackDefnCopy(RuleOID, SessionID)`. */
  copyRule(oid: number): Observable<SmarTrackRulesDetail> {
    return this.http.get<SmarTrackRulesDetail>(`${this.baseUrl}/copy/${oid}`);
  }

  /** `SmarTrackDefnConditionNew(VarOID, SessionID)`. */
  newCondition(varOid: number): Observable<SmarTrackRulesQualifyingConditions> {
    return this.http.get<SmarTrackRulesQualifyingConditions>(`${this.baseUrl}/condition/new/${varOid}`);
  }

  /** `SmarTrackDefnValidate(VarOID, Input)`. */
  validateCondition(body: SmarTrackConditionValidateRequest): Observable<SmarTrackRulesConditionValidate> {
    return this.http.post<SmarTrackRulesConditionValidate>(`${this.baseUrl}/condition/validate`, body);
  }

  /** `SmarTrackDefnWorklistIDCheckDuplicate(WorklistID, OID)` — true when the title is already used. */
  isTitleDuplicate(title: string, oid: number): Observable<boolean> {
    const params = new HttpParams().set('title', title ?? '').set('oid', String(oid ?? 0));
    return this.http.get<boolean>(`${this.baseUrl}/title/duplicate`, { params });
  }

  /** `SmarTrackDefnFocusCheck(FocusName, Monitor)`. */
  focusCheck(focusName: string, monitor: string): Observable<boolean> {
    const params = new HttpParams().set('focusName', focusName ?? '').set('monitor', monitor ?? '');
    return this.http.get<boolean>(`${this.baseUrl}/focuscheck`, { params });
  }

  /** `SmarTrackRulesCheckVirtualWorklistTable(TableOID, VirtualWorklistOID)` — `''` when acceptable. */
  checkVirtualWorklist(tableOid: number, vwlOid: number): Observable<string> {
    const params = new HttpParams().set('tableOid', String(tableOid ?? 0)).set('vwlOid', String(vwlOid ?? 0));
    return this.http
      .get(`${this.baseUrl}/vwl/check`, { params, responseType: 'text' })
      .pipe(map((body) => unwrapTextResult(body)));
  }

  /** `VirtualWorklistIsEnabled("*")`. */
  isVirtualWorklistEnabled(): Observable<boolean> {
    return this.http.get<boolean>(`${this.baseUrl}/vwl/enabled`);
  }

  /** `IsProcessFocus(TableOID)`. */
  isProcessFocus(tableOid: number): Observable<boolean> {
    return this.http.get<boolean>(`${this.baseUrl}/isprocessfocus/${tableOid}`);
  }

  /** Session `^TPO` preparation for the IndicatorToMonitor / ElapsedTimeModToMonitor lookups. */
  sessionPrep(): Observable<boolean> {
    return this.http.post<boolean>(`${this.baseUrl}/sessionprep`, {});
  }

  /** Code duplicate check on `SmarTrackRules_136` — `''` when free, otherwise the holder's text. */
  checkCodeDuplicate(code: string, oid: number): Observable<string> {
    const params = new HttpParams().set('code', code ?? '').set('oid', String(oid ?? 0));
    return this.http
      .get(`${this.baseUrl}/code/duplicate`, { params, responseType: 'text' })
      .pipe(map((body) => unwrapTextResult(body)));
  }

  /** Name (Description) duplicate check on `SmarTrackRules_136` — a soft warning in legacy. */
  isNameDuplicate(name: string, oid: number): Observable<boolean> {
    const params = new HttpParams().set('name', name ?? '').set('oid', String(oid ?? 0));
    return this.http.get<boolean>(`${this.baseUrl}/name/duplicate`, { params });
  }

  /** Whether the employee has an e-mail address defined. */
  employeeEmailCheck(oid: number): Observable<EmailCheckResult> {
    return this.http.get<EmailCheckResult>(`${this.baseUrl}/emailcheck/employee/${oid}`);
  }

  /** Whether the provider has an e-mail address defined. */
  providerEmailCheck(oid: number): Observable<EmailCheckResult> {
    return this.http.get<EmailCheckResult>(`${this.baseUrl}/emailcheck/provider/${oid}`);
  }
}
