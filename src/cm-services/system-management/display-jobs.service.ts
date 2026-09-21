import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/*
 * Raw wire shapes for api/SystemManager/displayjobs/* (Display Jobs, legacy SystemManager/JobStatus.vb,
 * function code DJB). Server side is `Midas.WebAPI/Controllers/SystemManagerController.cs` — the "Tab 6"
 * section of the same controller the five Files and Interfaces tabs already use.
 *
 * Declared locally rather than imported from `projects/cm-midas-api` for the same reason
 * `src/cm-services/system-manager/system-manager.service.ts` does it: the generated client is produced
 * by `projects/cm-midas-api/build.bat` (swagger-codegen, Java, against a *running* WebAPI) and must
 * never be hand-edited, and there is no generated `systemManager.service.ts` in the client at all today.
 * Once the client is regenerated these interfaces can be replaced by the generated models; the public
 * surface of this service does not change.
 *
 * Nothing here derives anything. The Status / job-state buckets and the MB memory figure are
 * display-only projections and belong to the component that displays them
 * (`legacy-roundtrip-pattern.md`) — this wrapper stays a transport.
 */

/**
 * One MIDAS+ user session — `ServerClasses.DisplayJobs_User`, field for field.
 *
 * `UserOID`, `UserCode` and `LoginTime` are returned by the server but never rendered by legacy;
 * the target uses `UserOID` (Open User Definition, D-6) and `LoginTime` (session panel, D-10), so they
 * are carried through here deliberately rather than dropped as "unused".
 */
export interface DisplayJobsUser {
  SessionID: number;
  /** Keys the Open User Definition link (D-6). Legacy returns it and renders nothing. */
  UserOID: number;
  UserName: string;
  UserCode: string;
  /** Rendered on the session panel (D-10). Legacy returns it and renders nothing. */
  LoginTime: string;
  /** Minutes, numeric — sort on this, never on {@link IdleTimeDisplay}. Also drives the derived Status. */
  IdleTime: number;
  /** The server's own formatted idle string. Rendered verbatim — never re-derived client-side. */
  IdleTimeDisplay: string;
  /** Cache namespace. Rendered under legacy's label, "Area". */
  Namespace: string;
  IPAddress: string;
  Workstation: string;
  Server: string;
  /** A `String` on the model, not an Integer — parse before sorting numerically. */
  PID: string;
}

/** One Cache background job — `ServerClasses.DisplayJobs_Job`, field for field. */
export interface DisplayJobsJob {
  /** Cache namespace, e.g. `%SYS` or a site namespace. Rendered under legacy's label, "Area". */
  Namespace: string;
  Routine: string;
  /** The raw Cache state code (`RUN`, `RUNW`, `HANGW`, `EVTW`, `SEMW`, `READ`, `READW`). */
  State: string;
  /** Server-formatted kilobytes, e.g. `734k`. The MB figure the UI shows is derived (D-5). */
  MemoryUsed: string;
  /** Raw device string, e.g. `|TCP|30030|1344`. */
  OpenDevices: string;
  IPAddress: string;
  /** Returned by the server; rendered by neither legacy nor the target. Kept for contract parity. */
  CacheUserName: string;
  PID: number;
}

/**
 * `GET displayjobs/users`. One round trip for both halves: the grid needs `Users`, the Send Message
 * server scope needs `Servers`, and a second call for a `String()` is waste.
 *
 * `NamespaceCode` / `NamespaceDisplay` are legacy's `msNamespaceCode` / `msNamespaceFull`
 * (JobStatus.vb:572-590), resolved server-side — the client never sends or picks a namespace.
 */
export interface DisplayJobsUsersResult {
  Users: DisplayJobsUser[];
  /** The Send Message server scope (`DisplayJobs_Users.Servers`). Empty on a namespace with no sessions. */
  Servers: string[];
  NamespaceCode: string;
  /** `"<Name> (<Code>)"`, or the bare code when the namespace list does not contain it. */
  NamespaceDisplay: string;
}

/**
 * `GET displayjobs/lockoutstatus`. The `Like "*(" & msNamespaceCode & ")*"` test legacy does inline
 * twice (JobStatus.vb:754 and :795) is done server-side once, so the UI never re-implements a Cache
 * pattern match and the two legacy copies cannot drift apart here.
 */
export interface DisplayJobsLockOutStatus {
  IsLockedOut: boolean;
  /** The server's raw list, e.g. `"6.2 (TAI),6.1 (TAH)"`. Surfaced verbatim in the locked-areas message. */
  LockedOutAreas: string;
  NamespaceCode: string;
  NamespaceDisplay: string;
}

/**
 * The `{ OK, ErrorMessage }` shape every Display Jobs POST answers with.
 *
 * `OK` is the only thing a caller may branch on. An empty `ErrorMessage` is NOT a success signal —
 * that is exactly the sentinel collision CF-008 is about.
 */
export interface DisplayJobsActionResult {
  OK: boolean;
  ErrorMessage: string;
}

/**
 * `POST displayjobs/message` body. **Two explicit intents, not one nullable id.**
 *
 * `AllUsers` is what requests the broadcast; the server maps it to `SessionID = 0`
 * (`DisplayJobsSendMessage`'s documented "all users" value). A defaulted/absent `SessionId` must never
 * be able to *become* a broadcast, which is why the flag exists and why the server rejects
 * `!AllUsers && SessionId <= 0` with a 400.
 */
export interface DisplayJobsMessageRequest {
  AllUsers: boolean;
  SessionId: number;
  Message: string;
  /** Optional; with a broadcast it scopes it to one server. Unused by the current modal (D-18). */
  Server?: string;
}

/**
 * Data access for System Management -> Display Jobs (legacy `SystemManager/JobStatus.vb`, code `DJB`).
 *
 * One method per endpoint, no business logic. Errors are handled per call and the choice is stated:
 * a *read* that fails degrades to an empty/closed state so the screen still renders, but a *write*
 * never reports success it did not get.
 */
@Injectable({
  providedIn: 'root',
})
export class DisplayJobsService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  /**
   * The user sessions plus the server list, for the caller's namespace.
   *
   * Every field is defaulted because the WebAPI serialises with `NullValueHandling.Ignore` — a null
   * string is ABSENT from the JSON and arrives as `undefined`, not `''`.
   *
   * No `catchError`: an empty grid and "the session list could not be read" are different facts on a
   * screen whose entire purpose is to tell you who is logged in, and the caller has to be able to say
   * which happened.
   */
  getUsers(): Observable<DisplayJobsUsersResult> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/users`;

    return this.http.get<DisplayJobsUsersResult>(url).pipe(
      map((response) => ({
        NamespaceCode: response?.NamespaceCode ?? '',
        NamespaceDisplay: response?.NamespaceDisplay ?? '',
        Servers: (response?.Servers ?? []).map((server) => server ?? ''),
        Users: (response?.Users ?? []).map((user) => ({
          IdleTime: user?.IdleTime ?? 0,
          IdleTimeDisplay: user?.IdleTimeDisplay ?? '',
          IPAddress: user?.IPAddress ?? '',
          LoginTime: user?.LoginTime ?? '',
          Namespace: user?.Namespace ?? '',
          PID: user?.PID ?? '',
          Server: user?.Server ?? '',
          SessionID: user?.SessionID ?? 0,
          UserCode: user?.UserCode ?? '',
          UserName: user?.UserName ?? '',
          UserOID: user?.UserOID ?? 0,
          Workstation: user?.Workstation ?? '',
        })),
      }))
    );
  }

  /**
   * The Cache background jobs for the caller's namespace. `%SYS` jobs are included by design — legacy
   * shows them too.
   *
   * No `catchError`, same reasoning as {@link getUsers}: "no jobs running" is a meaningful state and
   * must not be indistinguishable from a failed read.
   */
  getJobs(): Observable<DisplayJobsJob[]> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/jobs`;

    return this.http.get<{ Jobs?: DisplayJobsJob[] }>(url).pipe(
      map((response) =>
        (response?.Jobs ?? []).map((job) => ({
          CacheUserName: job?.CacheUserName ?? '',
          IPAddress: job?.IPAddress ?? '',
          MemoryUsed: job?.MemoryUsed ?? '',
          Namespace: job?.Namespace ?? '',
          OpenDevices: job?.OpenDevices ?? '',
          PID: job?.PID ?? 0,
          Routine: job?.Routine ?? '',
          State: job?.State ?? '',
        }))
      )
    );
  }

  /**
   * The license blob, exactly as the server composed it — CRLFs intact, nothing parsed or reordered.
   * The Description/Value split (and the fact that legacy's blob is value-first, D-12) is presentation
   * and lives in the component.
   *
   * `responseType: 'text'` because the endpoint returns a bare `string`, not JSON.
   */
  getLicense(): Observable<string> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/license`;

    return this.http.get(url, { responseType: 'text' }).pipe(map((response) => response ?? ''));
  }

  /**
   * Whether logins to the caller's namespace are currently locked out, plus the raw list of every
   * locked area.
   *
   * `catchError` here, unlike the two grid reads: the chip has to render something, and "open" is the
   * state the screen starts in anyway — but note it also means a failed read shows the system as open.
   * The caller pairs this with the toggle's own result, which is authoritative.
   */
  getLockOutStatus(): Observable<DisplayJobsLockOutStatus> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/lockoutstatus`;

    return this.http.get<DisplayJobsLockOutStatus>(url).pipe(
      map((response) => ({
        IsLockedOut: response?.IsLockedOut === true,
        LockedOutAreas: response?.LockedOutAreas ?? '',
        NamespaceCode: response?.NamespaceCode ?? '',
        NamespaceDisplay: response?.NamespaceDisplay ?? '',
      })),
      catchError(() =>
        of({
          IsLockedOut: false,
          LockedOutAreas: '',
          NamespaceCode: '',
          NamespaceDisplay: '',
        })
      )
    );
  }

  /**
   * Flips the namespace's login lock-out and returns the state it is now in (`true` = locked out), so
   * the chip and the toggle relabel without a second GET.
   *
   * Deliberately no `catchError`: a swallowed failure would relabel the chip to a state the server is
   * not in, and the recovery for a wrongly-locked namespace can need a system restart.
   */
  toggleLockOut(): Observable<boolean> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/lockout/toggle`;

    return this.http.post<boolean>(url, {}).pipe(map((response) => response === true));
  }

  /**
   * Flags one user's session for termination. `sessionId` must be > 0 — the server rejects anything
   * else with a 400 rather than letting a defaulted 0 be read as "all".
   *
   * The 400/500 body is mapped into `{ OK: false, ErrorMessage }` so the caller branches on `OK` and
   * never on whether a message string is empty (CF-008).
   */
  terminateSession(sessionId: number): Observable<DisplayJobsActionResult> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/terminate`;

    return this.http.post<DisplayJobsActionResult>(url, { SessionId: sessionId ?? 0 }).pipe(
      map((response) => ({
        ErrorMessage: response?.ErrorMessage ?? '',
        OK: response?.OK === true,
      })),
      catchError((error: { error?: DisplayJobsActionResult }) =>
        of({
          ErrorMessage: error?.error?.ErrorMessage ?? 'The session could not be terminated.',
          OK: false,
        })
      )
    );
  }

  /**
   * Sends a message to one session (`AllUsers: false`, `SessionId > 0`) or broadcasts it to every user
   * in the namespace (`AllUsers: true`). See {@link DisplayJobsMessageRequest} for why the broadcast is
   * an explicit flag rather than a nullable id.
   */
  sendMessage(request: DisplayJobsMessageRequest): Observable<DisplayJobsActionResult> {
    const url = `${this.baseUrl}/api/SystemManager/displayjobs/message`;

    return this.http
      .post<DisplayJobsActionResult>(url, {
        AllUsers: request?.AllUsers === true,
        Message: request?.Message ?? '',
        Server: request?.Server ?? '',
        SessionId: request?.SessionId ?? 0,
      })
      .pipe(
        map((response) => ({
          ErrorMessage: response?.ErrorMessage ?? '',
          OK: response?.OK === true,
        })),
        catchError((error: { error?: DisplayJobsActionResult }) =>
          of({
            ErrorMessage: error?.error?.ErrorMessage ?? 'The message could not be sent.',
            OK: false,
          })
        )
      );
  }
}
