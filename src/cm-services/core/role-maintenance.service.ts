import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  RoleMaintenanceGetResponse,
  RoleMaintenanceResetRequest,
  RoleMaintenanceResetResponse,
} from 'src/cm-model/role-maintenance';
import { EnvironmentService } from './environment.service';

/**
 * Data-access service for the Role Maintenance feature (standalone page + embedded single-role reset).
 *
 * Wraps the two endpoints on `RoleMaintenanceController`:
 *   GET  api/RoleMaintenance/roles  — fetch all roles + lock status
 *   POST api/RoleMaintenance/reset  — bulk-reset user security for selected roles
 */
@Injectable({
  providedIn: 'root',
})
export class RoleMaintenanceService {
  private environmentService = inject(EnvironmentService);
  private http = inject(HttpClient);

  private get baseUrl(): string {
    const apiUrl = this.environmentService?.Config?.ApiUrl ?? '';

    if (!apiUrl) {
      console.warn('[RoleMaintenanceService] ApiUrl is not configured in EnvironmentService.Config');
    }

    // Strip trailing slash to prevent double-slash in URLs
    return apiUrl.replace(/\/$/, '');
  }

  /**
   * Fetch roles with their last-reset timestamps and the lock/conflict status.
   * A non-empty `LockMessage` means Role Maintenance is blocked.
   * @param curPage Current page number (1-based). Defaults to 1.
   * @param pageSize Number of roles per page. Defaults to 10.
   */
  getRoles(curPage: number = 1, pageSize: number = 10): Observable<RoleMaintenanceGetResponse> {
    return this.http.get<RoleMaintenanceGetResponse>(
      `${this.baseUrl}/api/RoleMaintenance/roles`,
      { params: { curPage: curPage.toString(), pageSize: pageSize.toString() } }
    );
  }

  /**
   * Bulk-reset individual user security for the selected roles.
   * On success, affected users will inherit role-level security only.
   */
  resetRoleSecurity(roleIDs: string[]): Observable<RoleMaintenanceResetResponse> {
    const body: RoleMaintenanceResetRequest = { RoleIDs: roleIDs };
    return this.http.post<RoleMaintenanceResetResponse>(`${this.baseUrl}/api/RoleMaintenance/reset`, body);
  }

  /**
   * Reset individual user security for a single role (embedded action on Role Definition Users tab).
   * Delegates to the same endpoint with a single-element array.
   */
  resetSingleRoleSecurity(roleID: string): Observable<RoleMaintenanceResetResponse> {
    return this.resetRoleSecurity([roleID]);
  }
}
