import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { FocusEntryComponent } from './focus-entry/focus-entry.component';
import { FocusSearchComponent } from './focus-search/focus-search.component';
import { FocusStudyDashboardComponent } from './focus-study-dashboard/focus-study-dashboard.component';

const routes: Routes = [
  {
    path: 'entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID',
    component: FocusEntryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode/focusStudySearch',
    component: FocusSearchComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    component: FocusStudyDashboardComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FocusRoutingModule {}
