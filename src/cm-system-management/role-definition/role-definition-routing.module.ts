import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/**
 * Role Definition routes — delegates to the shared UserDefinitionComponent.
 *
 * Role Definition reuses UserDefinitionComponent (context-aware), so the detail route points to
 * user-definition.component. The component detects context from functionCode (ROLEDF = 'R').
 *
 * **Order matters** — Angular matches in array order, so the OID route is declared first. Without that,
 * `/role-definition/ROLEDF/123` would match `':FunctionCode'` with `FunctionCode = 'ROLEDF'` and the
 * trailing segment silently ignored.
 *
 * The OID in the path is also what separates the pills: `OpenComponent.getOrInitializePill` looks for an
 * existing pill **by route** before anything else, so the picker's `/role-definition/ROLEDF` can never
 * resolve to a record's `/role-definition/ROLEDF/123`, and two different roles open as two pills.
 *
 * **`:UserOID` not `:RoleOID`** — UserDefinitionComponent reads `route.snapshot.paramMap.get('UserOID')`,
 * and since users and roles share the same table (differentiated by Context), the param name stays
 * consistent across both routes. A role's OID is still passed in this parameter.
 *
 * Only the detail route carries `CanDeactivateGuard` — the list has no form and nothing to lose.
 */
export const roleDefinitionRoutes: Routes = [
  {
    path: ':FunctionCode/:UserOID',
    loadComponent: () => import('../user-definition/user-definition.component').then((m) => m.UserDefinitionComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () => import('./role-definition-list.component').then((m) => m.RoleDefinitionListComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
