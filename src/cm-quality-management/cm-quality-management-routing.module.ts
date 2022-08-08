import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';
import { CriticalCareComponent } from './critical-care/critical-care.component';
import { SurgeryComponent } from './surgery/surgery.component';
import { BloodBankComponent } from './blood-bank/blood-bank.component';
import { NeonatalComponent } from './neonatal/neonatal.component';
import { ObstetricsComponent } from './obstetrics/obstetrics.component';

/** Quality Management module routes */
const routes: Routes = [
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: QualityManagementComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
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
  {
    path: 'drugtherapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'drugtherapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'criticalcare/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: CriticalCareComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'criticalcare/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: CriticalCareComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'surgery/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: SurgeryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'surgery/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: SurgeryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'bloodbank/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: BloodBankComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'bloodbank/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: BloodBankComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'neonatal/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: NeonatalComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'neonatal/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: NeonatalComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'obstetrics/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: ObstetricsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'obstetrics/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: ObstetricsComponent,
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
