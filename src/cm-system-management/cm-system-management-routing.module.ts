import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * System Management Utilities child routes.
 *
 * Keyed on :FunctionCode the same way `hcmMaintainenceRoutes` and `dictionariesRoutes` are, so one
 * route serves every function code the Files and Interfaces screen answers to: FLOAD (Dictionary
 * Data Load), LOAD (Patient Data Load), FM (File Manager), IFDM (Interface Mapping) and OUTB
 * (Outbound Interface Export). CMModuleFunction.GetRouteParams returns [baseRoute, functionCode],
 * which Navigation turns into /files-interfaces/FLOAD.
 *
 * Mounted on its own top-level path rather than under /system-management because that path's
 * `:FunctionCode` catch-all is already claimed by `dictionariesRoutes`.
 */
export const systemManagementRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./files-interfaces/files-and-interfaces.component').then((m) => m.FilesAndInterfacesComponent),
    // AB#1763731: function-security gate — FLOAD (and its sibling codes) was reachable via direct
    // URL with the code disabled. Checks whichever code is in the URL segment.
    canActivate: [FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
