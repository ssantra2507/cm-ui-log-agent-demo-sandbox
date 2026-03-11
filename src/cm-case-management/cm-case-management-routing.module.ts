import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
/** Hospital Case Management module routes */
const routes: Routes = [
  {
    path: 'concurrentreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () =>
      import('./concurrent-review-entry/concurrent-review-entry.component').then(
        (c) => c.ConcurrentReviewEntryComponent
      ),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'certification/:FunctionCode/:PatientOID/:EncounterOID',
    loadComponent: () => import('./certification/certification.component').then((c) => c.CertificationComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'avoidable-denied/:FunctionCode/:PatientOID/:EncounterOID',
    loadComponent: () =>
      import('./avoidable-denied/avoidable-denied.component').then((c) => c.AvoidableDeniedComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'discharge-planning/:FunctionCode/:PatientOID/:EncounterOID',
    loadComponent: () =>
      import('./discharge-planning/discharge-planning.component').then((c) => c.DischargePlanningComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'support-services/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () =>
      import('./support-services-entry/support-services-entry.component').then((c) => c.SupportServicesEntryComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
];
/** Hospital Case Management routing module declaration used for routing to items in the Hospital Case Management library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Hospital Case Management Routing Module class declaration */
export class HCMRoutingModule {}
