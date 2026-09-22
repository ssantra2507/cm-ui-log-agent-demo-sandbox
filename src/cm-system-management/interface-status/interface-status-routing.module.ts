import { Routes } from '@angular/router';

/**
 * Interface Status child routes.
 *
 * Keyed on `:FunctionCode` because `CMModuleFunction.GetRouteParams` returns `[baseRoute, functionCode]`
 * — Navigation builds `/interface-status/MPS`. The code is read in `ngOnInit` and drives the access
 * check, so the route parameter is load-bearing rather than decorative, and the task file's parameterless
 * `/system-manager/interface-status` would break both the Navigation builder and the pill key.
 *
 * Mounted on its own top-level path, not under `/system-management`: that path's children are a bare
 * `:FunctionCode` catch-all owned by `dictionariesRoutes`, which would swallow `MPS` and render the
 * dictionaries screen instead — the same reason `system-security`, `files-interfaces` and
 * `patient-data-management` all sit at the top level.
 *
 * No `canDeactivate` guard: navigating away by mega menu or Favorite is never intercepted, matching every
 * other `ModuleComponent` screen. Nothing on this screen is editable, so there is nothing to prompt about
 * either way.
 */
export const interfaceStatusRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () => import('./interface-status.component').then((m) => m.InterfaceStatusComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
