import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/**
 * Two routes, one screen each.
 *
 * **Order matters** — Angular matches in array order, so the OID route is declared first. Without that,
 * `/user-definition/DP/123` would match `':FunctionCode'` with `FunctionCode = 'DP'` and the trailing
 * segment silently ignored, which is the shape the Dictionary Maintenance routes document
 * (`src/cm-dictionaries/cm-dictionaries-routing.module.ts:21-41`).
 *
 * The OID in the path is also what separates the pills: `OpenComponent.getOrInitializePill` looks for an
 * existing pill **by route** before anything else, so the picker's `/user-definition/DP` can never resolve
 * to a record's `/user-definition/DP/123`, and two different users open as two pills.
 *
 * Only the detail route carries `CanDeactivateGuard` — the list has no form and nothing to lose.
 */
export const userDefinitionRoutes: Routes = [
  {
    path: ':FunctionCode/:UserOID',
    loadComponent: () => import('./user-definition.component').then((m) => m.UserDefinitionComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () => import('./user-definition-list.component').then((m) => m.UserDefinitionListComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
