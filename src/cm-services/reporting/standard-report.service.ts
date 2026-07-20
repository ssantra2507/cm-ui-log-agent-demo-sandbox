import { Injectable, Optional } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Configuration, StdReport } from 'projects/cm-midas-api';

/** Body posted to POST /api/StandardReport/compile. */
export interface StandardReportCompileRequest {
  StdReport: StdReport;
  ReportName: string;
  UserReportName?: string;
  OutputDevice?: string;
  userId?: number;
  sessionID: number;
  userName?: string;
  SchedRepRecOID?: number;
}

/**
 * Thin client for the WebAPI Standard Reports endpoints. Not code-generated because
 * the swagger regeneration is separate; when build.bat is next run this can be
 * dropped and replaced with the generated {@code StandardReportService}.
 *
 * Reads basePath from the app-wide `Configuration` provider (app.module.ts sets it
 * to window['_distEnv']['apiUrl']) — the same source the generated API services use.
 * Do NOT use the BASE_PATH injection token here; nothing in this app provides it,
 * so it always resolves to null and requests fall back to a relative URL that
 * bypasses both the WebAPI host and the auth token interceptor.
 */
@Injectable({ providedIn: 'root' })
export class StandardReportService {
  private basePath = '';

  constructor(
    private http: HttpClient,
    @Optional() configuration: Configuration
  ) {
    this.basePath = configuration?.basePath || '';
  }

  /** POST /api/StandardReport/compile — returns the compile JobId. */
  compile(body: StandardReportCompileRequest): Observable<string> {
    return this.http.post(`${this.basePath}/api/StandardReport/compile`, body, {
      responseType: 'text',
    });
  }

  /** GET /api/StandardReport/compileresult/{userId}/{jobId} — returns generated file paths. */
  getCompileResult(userId: string, jobId: string): Observable<string[]> {
    return this.http.get<string[]>(
      `${this.basePath}/api/StandardReport/compileresult/${encodeURIComponent(userId)}/${encodeURIComponent(jobId)}`
    );
  }
}
