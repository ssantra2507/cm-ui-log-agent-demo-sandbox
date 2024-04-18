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
        (mod) => mod.ConcurrentReviewEntryComponent
      ),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];
/** Hospital Case Management routing module declaration used for routing to items in the Hospital Case Management library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Hospital Case Management Routing Module class declaration */
export class HCMRoutingModule {}
