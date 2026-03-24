import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { RiskEventComponent } from './risk-event/risk-event.component';
import { PatientRelationsComponent } from './patient-relations/patient-relations.component';

const routes: Routes = [
  {
    path: 'event/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    component: RiskEventComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'event/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    component: RiskEventComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'patient-relations/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    component: PatientRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'patient-relations/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    component: PatientRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RiskMgmtRoutingModule {}
