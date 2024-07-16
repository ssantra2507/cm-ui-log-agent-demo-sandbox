import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/app/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/app/cm-core/guards/featureAccess.guard';

const routes: Routes = [
  {
    path: 'entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID',
    loadComponent: () =>
      import('./form-definition/formdefinition/form-definition.component').then((m) => m.FormDefinitionComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class cmFormDefinitionRoutingModule {}
