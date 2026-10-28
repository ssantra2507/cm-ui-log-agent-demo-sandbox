import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/*
 * Transport for api/NhsnRecomputation/compute (18.31 NHSN Recomputation, legacy
 * SystemManager/NNISRecompute.vb, function code NHSN). Server side is
 * `Midas.WebAPI/Controllers/NhsnRecomputationController.cs`.
 *
 * Talks to HttpClient directly rather than through `projects/cm-midas-api`, matching
 * `display-jobs.service.ts` (18.37): the generated client is produced by `build.bat` (swagger-codegen,
 * Java, against a running WebAPI) and must never be hand-edited. Once the client is regenerated the
 * request shape below can be replaced by the generated `NhsnRecomputeRequest`; the public surface of
 * this service does not change.
 */

/**
 * The only two literals the server accepts. One source for the radio keys, the form-control type and
 * the request body, so they cannot drift apart. The server maps them onto `ServerClasses.NNISMode`
 * (`AllScores = 1`, `MissingScoresOnly = 2`) with an exact-match switch and returns 400 for anything
 * else — there is no fallback to `AllScores` anywhere in the call path, because AllScores overwrites
 * every existing Surgery NHSN score.
 */
export const NHSN_MODES = ['AllScores', 'MissingScoresOnly'] as const;
export type NhsnMode = (typeof NHSN_MODES)[number];

/** Type guard used on every path that could introduce a value the radio did not produce (pill restore). */
export const isNhsnMode = (value: unknown): value is NhsnMode =>
  typeof value === 'string' && (NHSN_MODES as readonly string[]).includes(value);

/** Wire shape of `Midas.Web.Models.NhsnRecomputeRequest`. `Mode` is a string by design, not the enum. */
export interface NhsnRecomputeRequest {
  Mode: NhsnMode;
}

@Injectable({
  providedIn: 'root',
})
export class NhsnRecomputationService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  /**
   * Starts the IRIS background NHSN rescoring job and returns immediately. The Boolean is documented
   * server-side as "always true" and legacy ignores it; status is posted to the high-priority message
   * queue. No `catchError`: a failed start must not be indistinguishable from a started job, so the
   * caller shows the success message only on `next`.
   */
  compute(mode: NhsnMode): Observable<boolean> {
    const url = `${this.baseUrl}/api/NhsnRecomputation/compute`;
    const body: NhsnRecomputeRequest = { Mode: mode };

    return this.http.post<boolean>(url, body);
  }
}
