import { PillEntity } from './core';

/** Summary of a single role, returned by GET api/RoleMaintenance/roles. */
export interface RoleSummary {
  /** Role ID / code (e.g. "ADMN", "NURS") */
  RoleID: string;
  /** Role display name (e.g. "Administrator", "Nursing Staff") */
  RoleName: string;
  /** ISO timestamp of the last security reset for this role, or null if never reset */
  LastReset: string | null;
}

/** Request body for POST api/RoleMaintenance/reset. */
export interface RoleMaintenanceResetRequest {
  /** Array of role IDs to reset */
  RoleIDs: string[];
}

/** Response from POST api/RoleMaintenance/reset. */
export interface RoleMaintenanceResetResponse {
  /** Number of roles affected */
  AffectedRoleCount: number;
  /** Number of users affected */
  AffectedUserCount: number;
  /** ISO timestamp of when the reset was applied */
  ResetTimestamp: string;
  /** New lock ID — the server re-acquires the lock after RoleMaintenanceClear releases it */
  LockID: number;
}

/** Response wrapper for GET api/RoleMaintenance/roles including lock status. */
export interface RoleMaintenanceGetResponse {
  /** Current page of roles (paginated subset) */
  Roles: RoleSummary[];
  /** Total number of available roles across all pages */
  TotalCount: number;
  /** Lock ID acquired on load */
  LockID: number;
  /** Non-empty when Role Maintenance is blocked by User/Role Definition being open */
  LockMessage: string;
}

/** Session storage entity for the Role Maintenance pill. */
export interface RoleMaintenanceStorageEntity extends PillEntity {
  /** Selected role IDs persisted across pill switches */
  selectedRoleIDs: string[];
  /** Current search text */
  searchText: string;
  /** Current page number */
  currentPage: number;
  /** Page size */
  pageSize: number;
  /** All roles with their LastReset timestamps — persisted so reset dates survive pill switches */
  allRoles: RoleSummary[];
  /** Active sort column field name */
  sortField: string;
  /** Sort direction (1 = ascending, -1 = descending, null = unsorted) */
  sortOrder: number | null;
}
