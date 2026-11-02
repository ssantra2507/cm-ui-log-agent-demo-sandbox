import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { DictTerm } from 'projects/cm-midas-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { SmarTrackRulesDetail, unwrapTextResult } from './worklist-rule-definition-api.service';

/*
 * Transport for api/SmarTrackProcessing (14.5 Rule & Indicator Processing, legacy
 * SmarTrackWorklists/IndicatorProc.vb, function codes STP + STPW). Server side is
 * `Midas.WebAPI/Controllers/SmarTrackProcessingController.cs`.
 *
 * HttpClient direct, matching `nhsn-recomputation.service.ts` — decision T3: no `build.bat`
 * regeneration for this task (a full regeneration breaks unrelated call sites). The interfaces below
 * mirror `ServerClasses.SmarTrackProcessing*` member for member (legacy `Globals/ServerClasses.vb:6296-6393`,
 * modern `Midas.Models/Server/ServerClasses.vb:6636-6733`, identical), in the PascalCase the generated
 * models use, so a later swap to the generated client is a type rename only.
 *
 * Every method here is a thin transport; payload building, caching and the legacy literals live in
 * `rule-indicator-processing.service.ts`.
 */

/** `SmarTrackProcessing_Indicators`. */
export interface SmarTrackProcessingIndicators {
  Indicator?: DictTerm;
  StartDate?: string;
  EndDate?: string;
}

/** `SmarTrackProcessing_Profiles`. */
export interface SmarTrackProcessingProfiles {
  Profile?: DictTerm;
  StartDate?: string;
  EndDate?: string;
}

/** `SmarTrackProcessing_Worklists` — also carries Indicator-based Rules (legacy L4056-4080). */
export interface SmarTrackProcessingWorklists {
  Worklist?: DictTerm;
  StartDate?: string;
  EndDate?: string;
}

/** `SmarTrackProcessing_Focus`. */
export interface SmarTrackProcessingFocus {
  Focus?: DictTerm;
  StartDate?: string;
  EndDate?: string;
}

/** `SmarTrackProcessing_PatTrack`. */
export interface SmarTrackProcessingPatTrack {
  PatTrack?: DictTerm;
  StartDate?: string;
  EndDate?: string;
}

/** `SmarTrackProcessing_IndTrack` — the dead Indicator Tracking Files grid; never edited, only preserved. */
export interface SmarTrackProcessingIndTrack {
  IndTrack?: DictTerm;
  StartDate?: string;
  EndDate?: string;
}

/** `SmarTrackProcessing_ScheduledIndicator`. `MonthsBack` is an Integer on the server — never `''`. */
export interface SmarTrackProcessingScheduledIndicator {
  Indicator?: DictTerm;
  MonthsBack?: number;
}

/** `SmarTrackProcessing_ScheduledProfile`. */
export interface SmarTrackProcessingScheduledProfile {
  Profile?: DictTerm;
  MonthsBack?: number;
}

/** `SmarTrackProcessing_DeleteItems`. */
export interface SmarTrackProcessingDeleteItems {
  Item?: DictTerm;
}

/** `SmarTrackProcessing_JobsRunning`. */
export interface SmarTrackProcessingJobsRunning {
  User?: string;
  JobType?: string;
  Started?: string;
  Requested?: number;
  Processed?: number;
  Remaining?: number;
  JobID?: string;
}

/** `ServerClasses.SmarTrackProcessing`. */
export interface SmarTrackProcessing {
  ProcessModify?: string;
  IndProfRunFlag?: string;
  IndTrackRunFlag?: string;
  WorklistRunFlag?: string;
  FocusRunFlag?: string;
  PatTrackRunFlag?: string;
  Indicators?: SmarTrackProcessingIndicators[];
  ScheduledDailyIndicators?: SmarTrackProcessingScheduledIndicator[];
  ScheduledWeeklyIndicators?: SmarTrackProcessingScheduledIndicator[];
  IndTrack?: SmarTrackProcessingIndTrack[];
  Focus?: SmarTrackProcessingFocus[];
  PatTrack?: SmarTrackProcessingPatTrack[];
  Profiles?: SmarTrackProcessingProfiles[];
  ScheduledDailyProfiles?: SmarTrackProcessingScheduledProfile[];
  ScheduledWeeklyProfiles?: SmarTrackProcessingScheduledProfile[];
  Worklists?: SmarTrackProcessingWorklists[];
  DeleteItems?: SmarTrackProcessingDeleteItems[];
  DeleteOption?: string;
  CurrentJobStatus?: string;
  DailyNewStatus?: string;
  WeeklyStatus?: string;
  TotalToProcess?: number;
  TotalCompleted?: number;
  TotalRemaining?: number;
  TotalJobsRunning?: number;
  JobsRunning?: SmarTrackProcessingJobsRunning[];
  StartOption?: string;
  StartMonthsBack?: string;
  LockID?: number;
  LockMessage?: string;
  RemoveExistingEntries?: boolean;
}

/** Wire shape of `Midas.Web.Models.SmarTrackProcessRequest`. */
export interface SmarTrackProcessRequest {
  Processing: SmarTrackProcessing;
  FunctionCode: string;
}

/** Wire shape of `Midas.Web.Models.SmarTrackStartJobRequest`. */
export interface SmarTrackStartJobRequest {
  StartOption: string;
  StartMonthsBack: string;
}

@Injectable({
  providedIn: 'root',
})
export class RuleIndicatorProcessingApiService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return `${this.environmentService?.Config?.ApiUrl ?? ''}/api/SmarTrackProcessing`;
  }

  /** `AllWLProcLUSet(SessionID)` — prepares the four session-scoped rule dictionaries. */
  lookupSet(): Observable<boolean> {
    return this.http.post<boolean>(`${this.baseUrl}/lookupset`, {});
  }

  /** `SmarTrackProcLoadRules()` — the `^MIDISTP` queue, in processing order. */
  loadRules(): Observable<SmarTrackProcessing> {
    return this.http.get<SmarTrackProcessing>(`${this.baseUrl}/loadrules`);
  }

  /** `SmarTrackProcProcessRules(obj, FunctionCode, SessionID)` — PROCESS or MODIFY. */
  process(body: SmarTrackProcessRequest): Observable<string> {
    return this.http
      .post(`${this.baseUrl}/process`, body, { responseType: 'text' })
      .pipe(map((text) => unwrapTextResult(text)));
  }

  /** `SmarTrackProcDeleteItems(obj)` — returns the server's result message (BR-14). */
  deleteItems(body: SmarTrackProcessing): Observable<string> {
    return this.http
      .post(`${this.baseUrl}/delete`, body, { responseType: 'text' })
      .pipe(map((text) => unwrapTextResult(text)));
  }

  /** `SmarTrackProcStartJob(obj{StartOption, StartMonthsBack}, SessionID)`. */
  startJob(body: SmarTrackStartJobRequest): Observable<string> {
    return this.http
      .post(`${this.baseUrl}/startjob`, body, { responseType: 'text' })
      .pipe(map((text) => unwrapTextResult(text)));
  }

  /** `SmarTrackProcUpdateStatus()`. */
  status(): Observable<SmarTrackProcessing> {
    return this.http.get<SmarTrackProcessing>(`${this.baseUrl}/status`);
  }

  /** `SmarTrackProcessStopJob(JobID, SessionID)` — `''` when the stop was accepted. */
  stopJob(jobId: string): Observable<string> {
    return this.http
      .post(`${this.baseUrl}/stopjob/${encodeURIComponent(jobId ?? '')}`, {}, { responseType: 'text' })
      .pipe(map((text) => unwrapTextResult(text)));
  }

  /** `SmarTrackProcCheckReferenceDate(RuleOID)` — `''` when usable, otherwise the message to show. */
  checkReferenceDate(ruleOid: number): Observable<string> {
    return this.http
      .get(`${this.baseUrl}/checkreferencedate/${ruleOid}`, { responseType: 'text' })
      .pipe(map((text) => unwrapTextResult(text)));
  }

  /** `SmarTrackProcCheckSystemIndicator(ProfileOID)`. */
  checkSystemIndicator(profileOid: number): Observable<boolean> {
    return this.http.get<boolean>(`${this.baseUrl}/checksystemindicator/${profileOid}`);
  }

  /** `SmarTrackDefnGetReadOnly(RuleOID, SessionID)` — no lock is taken. */
  ruleDetail(ruleOid: number): Observable<SmarTrackRulesDetail> {
    return this.http.get<SmarTrackRulesDetail>(`${this.baseUrl}/ruledetail/${ruleOid}`);
  }
}
