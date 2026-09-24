import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * Dictionaries (System Management) child routes.
 *
 * Keyed on :FunctionCode the same way hcmMaintainenceRoutes is, so one route serves every
 * System-Management screen this module grows: CMModuleFunction.GetRouteParams returns
 * [baseRoute, functionCode], which Navigation turns into
 * /system-management/dictionary-maintenance/DE.
 */
export const dictionariesRoutes: Routes = [
  {
    // CPMS Mapping (Comparative Database Dictionary). Must precede the generic
    // :FunctionCode routes below — otherwise their two-segment matcher greedily
    // shadows cpms-mapping/:FunctionCode since Angular matches routes in array order.
    path: 'cpms-mapping/:FunctionCode',
    loadComponent: () => import('./cpms-mapping/cpms-mapping.component').then(m => m.CpmsMappingComponent),
    // Enforces CDBM function security on the route itself — menu.service.ts only hides the menu
    // entry, which is not access control. AuthenticationGuard is inherited from the parent route.
    canActivate: [FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  /**
   * One dictionary's terms, opened from the picker as its **own** pill.
   *
   * The OID in the path is the whole mechanism: `getOrInitializePill` looks for an existing pill by
   * route before anything else, so /system-management/dictionary-maintenance/DE/76 can never resolve to
   * the picker's /system-management/dictionary-maintenance/DE entry. Each dictionary gets its own tab, the picker stays open
   * behind it, and re-opening a dictionary that is already open re-selects that tab rather than
   * stacking a duplicate.
   */
  {
    path: 'dictionary-maintenance/:FunctionCode/:DictionaryOID',
    loadComponent: () =>
      import('./dictionary-maintenance/dictionary-maintenance.component').then((m) => m.DictionaryMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'dictionary-maintenance/:FunctionCode',
    loadComponent: () =>
      import('./dictionary-maintenance/dictionary-maintenance.component').then((m) => m.DictionaryMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
