import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * Routes for Modify Patient Tracking List (`STTL`).
 *
 * Mounted TOP-LEVEL as `/modify-patient-tracking`, not under `/worklist`:
 * `worklist-routing.module.ts:10` declares a bare single-segment `path: ':ItemIndex'` catch-all owned
 * by `WorklistComponent`, so a child route here would be swallowed by it.
 *
 * `FeatureAccessGuard` reads the `FunctionCode` route param and blocks a direct-URL hit by a user
 * without `STTL` — do not omit it, and do not drop the `:FunctionCode` segment it depends on.
 *
 * `CanDeactivateGuard` is the repo's only general-purpose deactivation guard (a functional
 * `canDeactivateFn` does not exist in `src/cm-core/guards/`). It is declared here for parity with
 * every other `ModuleComponent` route (e.g. `cm-encounter-routing.module.ts:37`); the component does
 * not implement `CanComponentDeactivate`, so the guard passes through. `^TPO` discard is owned by the
 * component's `leavePage()` override alone (Cancel, pill `X`) — `ngOnDestroy` deliberately does
 * nothing beyond the base class on a plain route deactivation, so a mere pill switch leaves the
 * scratch and lock alone for the user to resume (see that method's doc comment).
 */
export const modifyPatientTrackingRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./modify-patient-tracking.component').then((m) => m.ModifyPatientTrackingComponent),
    canActivate: [FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
