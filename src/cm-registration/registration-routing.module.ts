import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { RegistrationComponent } from './patient-registration/registration.component';
import { MemberRelationsComponent } from './member-relations/member-relations.component';
import { MedicalHistoryComponent } from './medical-history/medical-history.component';

const routes: Routes = [
  // Member Relations sits above the bare '' route.  No shadowing risk with the two-segment patient-registration
  // routes below: these are prefixed with the literal 'member-relations'.  No runGuardsAndResolvers - the sibling
  // patient-relations route does not set it either.
  {
    path: 'member-relations/:FunctionCode/:PatientOID/:EpisodeOID',
    component: MemberRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'member-relations/:FunctionCode/:PatientOID/:EpisodeOID/:LockID',
    component: MemberRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  /* Medical History (PMHE / PMHI) - declared before the unqualified `:FunctionCode/:PatientOID`
     catch-alls, which would otherwise swallow `medical-history` as a function code. */
  {
    path: 'medical-history/:FunctionCode/:PatientOID',
    component: MedicalHistoryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'medical-history/:FunctionCode/:PatientOID/:LockID',
    component: MedicalHistoryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode/:PatientOID',
    component: RegistrationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode/:PatientOID/:LockID',
    component: RegistrationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: '',
    component: RegistrationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RegistrationRoutingModule {}
