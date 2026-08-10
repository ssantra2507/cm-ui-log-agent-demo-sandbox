import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';

/** Quality Management module routes */
const routes: Routes = [
  // Drug Therapy routes MUST come first (more specific routes before generic ones)
  // Uses single prefix: /qualitymanagement/drug-therapy/...
  {
    path: 'drug-therapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'drug-therapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  // Generic QM routes use doubled prefix: /qualitymanagement/qualitymanagement/...
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: QualityManagementComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: QualityManagementComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: QualityReviewComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: QualityReviewComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];
/** Quality Management routing module declaration used for routing to items in the Quality Management library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Quality Management Routing Module class declaration */
export class QualityManagementRoutingModule {}
