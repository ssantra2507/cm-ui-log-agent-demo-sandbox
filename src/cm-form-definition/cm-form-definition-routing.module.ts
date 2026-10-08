import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { FocusStudyDefinitionListComponent } from './focus-study-definition-list/focus-study-definition-list.component';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';
import { RdeDefinitionListComponent } from './rde-definition-list/rde-definition-list.component';

const routes: Routes = [
  {
    path: 'entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID',
    component: FormDefinitionComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  // Combined Remote Data Entry Definition listing (`RDED`) — literal `rde` segment, so before `:FunctionCode`.
  {
    path: 'rde/:FunctionCode',
    component: RdeDefinitionListComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
  },
  // Listing page — must stay AFTER `entry/…` so the literal segment always wins.
  {
    path: ':FunctionCode',
    component: FocusStudyDefinitionListComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class cmFormDefinitionRoutingModule { }
