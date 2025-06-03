import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { FocuslookupComponent } from 'src/cm-core/modal/focuslookup/focuslookup.component';
import { FocusEntryComponent } from './focus-entry/focus-entry.component';
import { FocusSearchComponent } from './focus-search/focus-search.component';

const routes: Routes = [
  {
    path: ':FunctionCode',
    component: FocuslookupComponent,
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },

  {
    path: 'entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID',
    component: FocusEntryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode/focusStudySearch',
    // loadComponent: () =>
    //   import('./focus-study-search/focus-study-search.component').then((m) => m.FocusStudySearchComponent),
    component: FocusSearchComponent,
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FocusRoutingModule {}
