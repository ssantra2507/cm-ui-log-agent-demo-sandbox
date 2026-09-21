import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ProcStatusDatabases, ProcStatusDrives, ProcStatusProcessors } from 'projects/cm-midas-api';
import { Observable } from 'rxjs';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/**
 * Data-access for the System Management "Monitor Processor Status" screen (legacy
 * SystemManager/ProcessorStatusMonitor.vb, "Midas Processors", function code MPS). Server side is
 * `Midas.WebAPI/Controllers/SystemManagerController.cs` — the three `processorstatus/*` GETs, which
 * live alongside the Files-and-Interfaces endpoints on that shared controller and are gated by a
 * method-level `[RequiredPermissions(MPS)]`.
 *
 * The screen is read-only and auto-refreshing: three GETs back the three tabs and every value is
 * recomputed server-side on each request. There is no persisted record, no OID and no Save workflow,
 * so this wrapper exposes only reads.
 *
 * Calls `api/SystemManager/processorstatus/*` directly via `HttpClient`, matching how the rest of the
 * SystemManager surface is consumed (`src/cm-services/system-manager/system-manager.service.ts`) — the
 * generated per-controller client convention isn't used for SystemManager endpoints in this codebase.
 * The `ProcStatus*` model shapes are still imported from the generated `cm-midas-api` models.
 *
 * Errors are deliberately **not** swallowed here: a failed refresh must surface, not present as an
 * empty result set indistinguishable from "no processors configured". The caller owns error
 * presentation.
 */
@Injectable({
  providedIn: 'root',
})
export class ProcessorStatusDataService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  /**
   * Processors tab — live list of every configured processor and its status. No parameters: the
   * namespace and session are resolved server-side from the auth token.
   */
  getProcessors(): Observable<ProcStatusProcessors> {
    return this.http.get<ProcStatusProcessors>(`${this.baseUrl}/api/SystemManager/processorstatus/processors`);
  }

  /**
   * Disks tab — free-space list for every local drive on the server.
   */
  getDisks(): Observable<ProcStatusDrives> {
    return this.http.get<ProcStatusDrives>(`${this.baseUrl}/api/SystemManager/processorstatus/disks`);
  }

  /**
   * Databases tab — sizing/status for every database in the current namespace. Column-click re-sorts
   * server-side (`sortColumn` 1-based, `sortOrder` toggles ascending/descending), a fresh round-trip
   * per click, matching legacy `lvwDatabases_ColumnClick`.
   */
  getDatabases(sortColumn: number, sortOrder: number): Observable<ProcStatusDatabases> {
    const url = `${this.baseUrl}/api/SystemManager/processorstatus/databases/${encodeURIComponent(
      String(sortColumn)
    )}/${encodeURIComponent(String(sortOrder))}`;
    return this.http.get<ProcStatusDatabases>(url);
  }
}
