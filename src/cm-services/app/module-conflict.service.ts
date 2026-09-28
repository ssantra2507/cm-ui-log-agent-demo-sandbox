import { Injectable, inject } from '@angular/core';
import { OpenitemsService } from './openitems.service';

/**
 * Detects conflicts between concurrently open modules that share user-security data.
 *
 * Rules (from role-user-security-logic.md §3):
 *  - Role Maintenance is open  → User/Role Definition opens read-only
 *  - User/Role Definition is open → Role Maintenance is **blocked**
 *
 * The service inspects the pill list managed by `OpenitemsService` to determine
 * which modules are currently open.
 */
@Injectable({
  providedIn: 'root',
})
export class ModuleConflictService {
  private openItemsService = inject(OpenitemsService);

  /** Component keys used in the pill system to identify each module. */
  private static readonly ROLE_MAINTENANCE_KEY = 'ROLEMT';
  private static readonly USER_DEFINITION_PREFIX = 'USEDFN';
  private static readonly ROLE_DEFINITION_PREFIX = 'ROLEDFN';

  /**
   * Returns `true` if Role Maintenance should be **blocked** from opening
   * (User Definition or Role Definition is currently open).
   */
  isRoleMaintenanceBlocked(): boolean {
    return this.isModuleOpen(ModuleConflictService.USER_DEFINITION_PREFIX) ||
           this.isModuleOpen(ModuleConflictService.ROLE_DEFINITION_PREFIX);
  }

  /**
   * Returns `true` if Role Maintenance is currently open,
   * meaning User/Role Definition should open in **read-only** mode.
   */
  isRoleMaintenanceOpen(): boolean {
    return this.isModuleOpen(ModuleConflictService.ROLE_MAINTENANCE_KEY);
  }

  /**
   * Returns the name of the conflicting module that is blocking Role Maintenance,
   * or `null` if none.
   */
  getBlockingModuleName(): string | null {
    if (this.isModuleOpen(ModuleConflictService.USER_DEFINITION_PREFIX)) {
      return 'User Definition';
    }
    if (this.isModuleOpen(ModuleConflictService.ROLE_DEFINITION_PREFIX)) {
      return 'Role Definition';
    }
    return null;
  }

  /**
   * Checks whether any open pill has a componentKey matching the given function code.
   * Matches either an exact key (e.g. `ROLEMT`) or a pipe-delimited key
   * whose first segment equals the prefix (e.g. `USEDFN|123|456|789`).
   */
  private isModuleOpen(keyPrefix: string): boolean {
    const items = this.openItemsService?.cmItemList?.OpenItems;
    if (!items?.length) {
      return false;
    }
    return items.some(
      (item) =>
        item &&
        !item.isHidden &&
        (item.componentKey === keyPrefix || item.componentKey?.startsWith(keyPrefix + '|'))
    );
  }
}
