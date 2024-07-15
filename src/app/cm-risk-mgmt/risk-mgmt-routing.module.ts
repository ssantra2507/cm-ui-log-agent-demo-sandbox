import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/app/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/app/cm-core/guards/featureAccess.guard';

const routes: Routes = [
  {
    path: 'event/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    loadComponent: () => import('./risk-event/risk-event.component').then((m) => m.RiskEventComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'event/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    loadComponent: () => import('./risk-event/risk-event.component').then((m) => m.RiskEventComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'patient-relations/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    loadComponent: () =>
      import('./patient-relations/patient-relations.component').then((m) => m.PatientRelationsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'patient-relations/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    loadComponent: () =>
      import('./patient-relations/patient-relations.component').then((m) => m.PatientRelationsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RiskMgmtRoutingModule {}
