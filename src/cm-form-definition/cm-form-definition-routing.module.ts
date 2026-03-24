import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';

const routes: Routes = [
  {
    path: 'entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID',
    component: FormDefinitionComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class cmFormDefinitionRoutingModule { }
