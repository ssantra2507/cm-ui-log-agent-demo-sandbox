import { Injectable, inject } from '@angular/core';
import { ConfidentialityStatement, SecureCommentInfo, SecurityDefn } from 'projects/cm-midas-api';
import { SystemSecurityService as ApiSystemSecurityService } from 'projects/cm-midas-api/api/systemSecurity.service';
import { Observable } from 'rxjs';

/**
 * Data-access for the System Management "System Security" screen — the three legacy WinForms
 * utilities consolidated as tabs: Security Definition (SD), Secure Comment Maintenance (SCM) and
 * Confidentiality Statement Definition (CS). Server side is
 * `Midas.WebAPI/Controllers/SystemSecurityController.cs`.
 *
 * Delegates to the generated `SystemSecurityService` (`projects/cm-midas-api/api/systemSecurity.service.ts`,
 * registered app-wide via `ApiModule`) rather than calling `HttpClient` directly. An earlier version
 * of this file hand-rolled the calls because the generated client had no `SystemSecurityService` yet
 * (the same gap `file-structure-explorer.service.ts` still has) — `build.bat` has since been re-run
 * against the live WebAPI and the generated service now exists, so that justification no longer
 * applies. This wrapper is kept, rather than having callers import the generated service directly,
 * so `system-security.component.ts` keeps one stable import and one method surface (matching
 * `dashboard.service.ts`'s `ApiDashboardService` wrapping pattern) regardless of what the next
 * `build.bat` regeneration renames or reshapes.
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

  private api = inject(ApiSystemSecurityService);

  // ------------------------------------------------------------------
  // Tab 1 — Security Definition (SD). No lock: legacy SecurityDefn.vb has no HandleLockInfo call
  // and ServerClasses.SecurityDefn carries no LockID / LockMessage.
  // ------------------------------------------------------------------

  /** GET the system-wide password/security parameters (singleton — no OID, no create path). */
  getSecurityDefinition(): Observable<SecurityDefn> {
    return this.api.getSecurityDefinition();
  }

  /**
   * POST the system-wide password/security parameters.
   *
   * The seven numeric parameters stay **strings** end to end because "Days until password expires"
   * uses -1 and 0 as sentinels (never expires / expire at end of day), which an
   * int-with-default-0 round-trip would destroy.
   *
   * @returns the server return code; 1 is success, any other value (including 0) is a failure.
   */
  saveSecurityDefinition(securityDefn: SecurityDefn): Observable<number> {
    return this.api.saveSecurityDefinition(securityDefn);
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
    return this.api.getSecureComments(product || SystemSecurityService.CareManagementProduct);
  }

  /**
   * POST the whole tree back. Every node's `Secured` flag must survive the round trip or the save
   * silently un-secures comments. The server-side handler also clears the secure-comment status
   * cache, which is why the save is a command handler rather than a bare CacheFactory call.
   */
  saveSecureComments(secureCommentInfo: SecureCommentInfo): Observable<boolean> {
    return this.api.saveSecureComments(secureCommentInfo);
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
    return this.api.getConfidentialityStatement(type || SystemSecurityService.ServerStatementType);
  }

  /**
   * POST the confidentiality statement. The caller must send back the `LockID` received from the
   * GET — `ConfidentialityStatementSet` takes no session id, so the lock rides on the object and the
   * server cannot release the lock it took without it.
   *
   * @returns the server return code; 1 is success, any other value (including 0) is a failure.
   */
  saveConfidentialityStatement(
    confidentialityStatement: ConfidentialityStatement,
    type: string = SystemSecurityService.ServerStatementType
  ): Observable<number> {
    return this.api.saveConfidentialityStatement(
      confidentialityStatement,
      type || SystemSecurityService.ServerStatementType
    );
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
    return this.api.releaseSystemSecurityLock(lockId);
  }
}
