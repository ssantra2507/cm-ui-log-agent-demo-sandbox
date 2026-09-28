import { Routes } from '@angular/router';

/**
 * NHSN Recomputation child routes (legacy `SystemManager/NNISRecompute.vb`, function code `NHSN`).
 *
 * Keyed on `:FunctionCode` like every other System Management screen, so `CMModuleFunction.GetRouteParams`
 * — which returns `[baseRoute, functionCode]` — builds `/nhsn-recomputation/NHSN`, and a Favorite, a
 * mega-menu entry and a pill restore all resolve through the same route.
 *
 * Mounted on its own top-level path, not under `/system-management`: that path's children are a bare
 * `:FunctionCode` catch-all owned by `dictionariesRoutes`, which would swallow `NHSN` and render the
 * dictionaries screen instead. Same reason as `display-jobs`.
 *
 * No `canDeactivate` guard: the screen saves nothing, so there is never unsaved work to intercept.
 */
export const nhsnRecomputationRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () => import('./nhsn-recomputation.component').then((m) => m.NhsnRecomputationComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
