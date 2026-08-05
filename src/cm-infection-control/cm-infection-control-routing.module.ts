import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

const routes: Routes = [
  {
    path: 'microresult/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID',
    loadComponent: () =>
      import('./infection-result-entry/infection-result-entry.component').then(
        (m) => m.InfectionResultEntryComponent
      ),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'microresult/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:LockID',
    loadComponent: () =>
      import('./infection-result-entry/infection-result-entry.component').then(
        (m) => m.InfectionResultEntryComponent
      ),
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
