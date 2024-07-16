import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/app/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/app/cm-core/guards/canDeactivate.guard';
import { ConcurrentReviewEntryComponent } from './concurrent-review-entry/concurrent-review-entry.component';
import { CertificationComponent } from './certification/certification.component';
import { AvoidableDeniedComponent } from './avoidable-denied/avoidable-denied.component';
import { DischargePlanningComponent } from './discharge-planning/discharge-planning.component';
import { SupportServicesEntryComponent } from './support-services-entry/support-services-entry.component';
/** Hospital Case Management module routes */
const routes: Routes = [
  {
    path: 'concurrentreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: ConcurrentReviewEntryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'certification/:FunctionCode/:PatientOID/:EncounterOID',
    component: CertificationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'avoidable-denied/:FunctionCode/:PatientOID/:EncounterOID',
    component: AvoidableDeniedComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'discharge-planning/:FunctionCode/:PatientOID/:EncounterOID',
    component: DischargePlanningComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'support-services/:FunctionCode/:PatientOID/:EncounterOID',
    component: SupportServicesEntryComponent,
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
