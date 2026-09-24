import { Routes } from '@angular/router';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * Display Jobs child routes (legacy `SystemManager/JobStatus.vb`, function code `DJB`).
 *
 * Keyed on `:FunctionCode` like every other System Management screen, so `CMModuleFunction.GetRouteParams`
 * — which returns `[baseRoute, functionCode]` — builds `/display-jobs/DJB`. Only one code today, but the
 * shape is what lets a Favorite, a mega-menu entry and a pill restore all resolve through the same route.
 *
 * Mounted on its own top-level path, not under `/system-management`: that path's children are a bare
 * `:FunctionCode` catch-all owned by `dictionariesRoutes`, which would swallow `DJB` and render the
 * dictionaries screen instead. Same reason `files-interfaces`, `system-security` and
 * `patient-data-management` all sit at the top level. It cannot be added to `systemManagementRoutes`
 * either — that array ends in its own `**` catch-all and serves the Files and Interfaces component.
 *
 * No `canDeactivate` guard: there is nothing to save on this screen, so there is never unsaved work to
 * intercept. Adding the guard would only introduce a prompt that can never be needed.
 */
export const displayJobsRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () => import('./display-jobs.component').then((m) => m.DisplayJobsComponent),
    // Enforces DJB function security on the route itself — menu.service.ts only hides the menu
    // entry, which is not access control. AuthenticationGuard is inherited from the parent route.
    canActivate: [FeatureAccessGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
