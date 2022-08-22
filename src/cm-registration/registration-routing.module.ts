import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { RegistrationComponent } from './patient-registration/registration.component';
import { MemberRelationsComponent } from './member-relations/member-relation.component';
import { AuthorizationComponent } from './patient-authorization/authorization.component';

const routes: Routes = [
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
  {
    path: 'memberrelations/:FunctionCode/:PatientOID/:EpisodeOID',
    component: MemberRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'memberrelations/:FunctionCode/:PatientOID/:EpisodeOID/:LockID',
    component: MemberRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'authorization/:FunctionCode/:PatientOID/:AuthorizationOID',
    component: AuthorizationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'authorization/:FunctionCode/:PatientOID/:AuthorizationOID/:LockID',
    component: AuthorizationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RegistrationRoutingModule {}
