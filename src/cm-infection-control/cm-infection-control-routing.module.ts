import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { InfectionResultEntryComponent } from './infection-result-entry/infection-result-entry.component';

const routes: Routes = [
  {
    path: 'microresult/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID',
    component: InfectionResultEntryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'microresult/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:LockID',
    component: InfectionResultEntryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class InfectionControlRoutingModule {}
