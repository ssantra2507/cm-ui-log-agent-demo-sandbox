import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/**
 * Dictionaries (System Management) child routes.
 *
 * Keyed on :FunctionCode the same way hcmMaintainenceRoutes is, so one route serves every
 * System-Management screen this module grows: CMModuleFunction.GetRouteParams returns
 * [baseRoute, functionCode], which Navigation turns into /system-management/DE.
 */
export const dictionariesRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./dictionary-maintenance/dictionary-maintenance.component').then((m) => m.DictionaryMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    // CPMS Mapping (Comparative Database Dictionary)
    path: 'cpms-mapping/:FunctionCode',
    loadComponent: () => import('./cpms-mapping/cpms-mapping.component').then(m => m.CpmsMappingComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
