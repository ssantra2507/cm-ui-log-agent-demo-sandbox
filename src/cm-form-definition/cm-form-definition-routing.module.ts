import { NgModule } from '@angular/core';
import { CanMatchFn, RouterModule, Routes, UrlSegment } from '@angular/router';
import { MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { FocusStudyDefinitionListComponent } from './focus-study-definition-list/focus-study-definition-list.component';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';
import { UserFieldsDefinitionListComponent } from './user-fields-definition-list/user-fields-definition-list.component';

/**
 * Matches the listing route only for the User Fields Definition code (`/formdefinition/ESD`).
 *
 * A `canMatch` on a `:FunctionCode` route rather than a literal `path: 'ESD'`: `FeatureAccessGuard`
 * reads the function code from `paramMap.get('FunctionCode')`, and a literal segment binds no param,
 * so the guard would find no code and redirect every user to the error page.
 */
export const matchUserFieldsListing: CanMatchFn = (_route, segments: UrlSegment[]) =>
  segments.length === 1 && segments[0]?.path === MidasFunctions.ESD;
import { RdeDefinitionListComponent } from './rde-definition-list/rde-definition-list.component';
import { MedRecDefinitionListComponent } from './medrec-definition-list/medrec-definition-list.component';

const routes: Routes = [
  {
    path: 'entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID',
    component: FormDefinitionComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  // User Fields Definition listing (`/formdefinition/ESD`). Must sit BEFORE the generic
  // `:FunctionCode` listing below, which always loads the Focus Study listing, and AFTER `entry/…`.
  {
    path: ':FunctionCode',
    component: UserFieldsDefinitionListComponent,
    canMatch: [matchUserFieldsListing],
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
  },
  // Combined Remote Data Entry Definition listing (`RDED`) — literal `rde` segment, so before `:FunctionCode`.
  {
    path: 'rde/:FunctionCode',
    component: RdeDefinitionListComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
  },
  // Remote Data Entry Parameters (`/formdefinition/rde-parameters/RDEP`) — a System-level settings page.
  // Two segments with a literal first one, so neither the single-segment `:FunctionCode` routes (the ESD
  // canMatch above, the Focus listing below) nor `rde/:FunctionCode` can shadow it.
  {
    path: 'rde-parameters/:FunctionCode',
    loadComponent: () =>
      import('./rde-parameters/rde-parameters.component').then((m) => m.RdeParametersComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  // Medical Records Definition listing (`/formdefinition/mrs/MRS`, engg-task 11.12) — literal `mrs`
  // segment, so before the `:FunctionCode` catch-all (which would load the Focus Study listing).
  {
    path: 'mrs/:FunctionCode',
    component: MedRecDefinitionListComponent,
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
