import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ConfidentialityStatement, SecureCommentInfo, SecurityDefn } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/**
 * Data-access for the System Management "System Security" screen — the three legacy WinForms
 * utilities consolidated as tabs: Security Definition (SD), Secure Comment Maintenance (SCM) and
 * Confidentiality Statement Definition (CS). Server side is
 * `Midas.WebAPI/Controllers/SystemSecurityController.cs`.
 *
 * Uses `HttpClient` directly rather than a generated `SystemSecurityService`, following
 * `src/cm-services/reporting/file-structure-explorer.service.ts`: the generated client under
 * `projects/cm-midas-api` is produced by `build.bat` (swagger-codegen against a running WebAPI) and
 * must never be hand-edited, so a new controller has no generated service until that regeneration
 * happens. The request/response *models* are already generated, so they are imported rather than
 * redeclared; only the calls are hand-rolled. Swapping to the generated
 * `SystemSecurityService` later does not change this service's public surface.
 *
 * Errors are deliberately **not** swallowed here (no `catchError(of(...))`): the screen saves one to
 * three tabs in a single action and must tell the user exactly which tab failed, so the caller owns
 * the per-tab error handling.
 */
@Injectable({
  providedIn: 'root',
})
export class SystemSecurityService {
  /**
   * The Care Management product code legacy passes to SecureCommentListGet
   * (SecureCommentMaint.vb:160). "SKR" is the Seeker variant, which this screen does not host.
   */
  static readonly CareManagementProduct = 'CM';

  /**
   * The single-facility ("Default") confidentiality-statement type. Legacy's multi-facility mode
   * passes "MULTIPLE"; this screen ships Default mode only (task divergence D-9), so "SERVER" is
   * hardcoded on every call and no facility picker exists.
   */
  static readonly ServerStatementType = 'SERVER';

  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return `${this.environmentService?.Config?.ApiUrl ?? ''}/api/SystemSecurity`;
  }

  // ------------------------------------------------------------------
  // Tab 1 — Security Definition (SD). No lock: legacy SecurityDefn.vb has no HandleLockInfo call
  // and ServerClasses.SecurityDefn carries no LockID / LockMessage.
  // ------------------------------------------------------------------

  /** GET the system-wide password/security parameters (singleton — no OID, no create path). */
  getSecurityDefinition(): Observable<SecurityDefn> {
    return this.http.get<SecurityDefn>(`${this.baseUrl}/securitydefinition`);
  }

  /**
   * POST the system-wide password/security parameters.
   *
   * The seven numeric parameters stay **strings** end to end because "Days until password expires"
   * uses -1 and 0 as sentinels (never expires / expire at end of day), which an
   * int-with-default-0 round-trip would destroy.
   *
   * @returns the server return code; 0 is success, as legacy treats it.
   */
  saveSecurityDefinition(securityDefn: SecurityDefn): Observable<number> {
    return this.http.post<number>(`${this.baseUrl}/securitydefinition`, securityDefn);
  }

  // ------------------------------------------------------------------
  // Tab 2 — Secure Comment Maintenance (SCM). The GET takes the lock.
  // ------------------------------------------------------------------

  /**
   * GET the whole secure-comment tree, root node included, with the record lock taken by the server
   * (legacy SecureCommentMaint.vb TreeBuild :154-166 then HandleLockInfo :207). A non-empty
   * `LockMessage` on the response is what read-only for *this tab only* is gated on.
   */
  getSecureComments(product: string = SystemSecurityService.CareManagementProduct): Observable<SecureCommentInfo> {
    return this.http.get<SecureCommentInfo>(`${this.baseUrl}/securecomments`, {
      params: { product: product || SystemSecurityService.CareManagementProduct },
    });
  }

  /**
   * POST the whole tree back. Every node's `Secured` flag must survive the round trip or the save
   * silently un-secures comments. The server-side handler also clears the secure-comment status
   * cache, which is why the save is a command handler rather than a bare CacheFactory call.
   */
  saveSecureComments(secureCommentInfo: SecureCommentInfo): Observable<boolean> {
    return this.http.post<boolean>(`${this.baseUrl}/securecomments`, secureCommentInfo);
  }

  // ------------------------------------------------------------------
  // Tab 3 — Confidentiality Statement Definition (CS). The GET takes the lock.
  // ------------------------------------------------------------------

  /**
   * GET the confidentiality statement. The text lives at
   * `Facilities[0].ConfidentialityStatement` — there is no top-level statement field on
   * `ConfidentialityStatement` (only `Facilities`, `LockID`, `LockMessage`), and
   * `Facilities[0].Facility.Name` is the literal "SERVER" that the report engine also reads.
   */
  getConfidentialityStatement(
    type: string = SystemSecurityService.ServerStatementType
  ): Observable<ConfidentialityStatement> {
    return this.http.get<ConfidentialityStatement>(`${this.baseUrl}/confidentialitystatement`, {
      params: { type: type || SystemSecurityService.ServerStatementType },
    });
  }

  /**
   * POST the confidentiality statement. The caller must send back the `LockID` received from the
   * GET — `ConfidentialityStatementSet` takes no session id, so the lock rides on the object and the
   * server cannot release the lock it took without it.
   *
   * @returns the server return code; 0 is success.
   */
  saveConfidentialityStatement(
    confidentialityStatement: ConfidentialityStatement,
    type: string = SystemSecurityService.ServerStatementType
  ): Observable<number> {
    return this.http.post<number>(`${this.baseUrl}/confidentialitystatement`, confidentialityStatement, {
      params: { type: type || SystemSecurityService.ServerStatementType },
    });
  }

  // ------------------------------------------------------------------
  // Shared — lock release on every non-save exit path.
  // ------------------------------------------------------------------

  /**
   * Releases one lock taken by this screen's GETs.
   *
   * Separate from `LockingService.removeLock` / `CoreController.UnlockFunction` because the two are
   * different server routines: UnlockFunction wraps UNLOCK and expects a populated LockFunction
   * (SessionID + FuncCode + LockID), while these are ordinary record locks that legacy releases by
   * id through `LockRelease` (ModuleBaseForm.LockRelease :2340-2356). Releasing an already-released
   * or zero lock is a no-op, so this is safe to call from every exit path.
   */
  releaseLock(lockId: number): Observable<boolean> {
    return this.http.post<boolean>(`${this.baseUrl}/releaselock/${lockId}`, {});
  }
}
