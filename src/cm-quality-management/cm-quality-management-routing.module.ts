import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/** Quality Management module routes */
const routes: Routes = [
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./quality-management/quality-management.component').then(m => m.QualityManagementComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./quality-management/quality-management.component').then(m => m.QualityManagementComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./quality-review/quality-review.component').then(m => m.QualityReviewComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./quality-review/quality-review.component').then(m => m.QualityReviewComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'drugtherapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./drug-therapy/drug-therapy.component').then(m => m.DrugTherapyComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'drugtherapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./drug-therapy/drug-therapy.component').then(m => m.DrugTherapyComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'criticalcare/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./critical-care/critical-care.component').then(m => m.CriticalCareComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'criticalcare/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./critical-care/critical-care.component').then(m => m.CriticalCareComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'surgery/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./surgery/surgery.component').then(m => m.SurgeryComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'surgery/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./surgery/surgery.component').then(m => m.SurgeryComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'bloodbank/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./blood-bank/blood-bank.component').then(m => m.BloodBankComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'bloodbank/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./blood-bank/blood-bank.component').then(m => m.BloodBankComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'neonatal/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./neonatal/neonatal.component').then(m => m.NeonatalComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'neonatal/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./neonatal/neonatal.component').then(m => m.NeonatalComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'obstetrics/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./obstetrics/obstetrics.component').then(m => m.ObstetricsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'obstetrics/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./obstetrics/obstetrics.component').then(m => m.ObstetricsComponent),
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
