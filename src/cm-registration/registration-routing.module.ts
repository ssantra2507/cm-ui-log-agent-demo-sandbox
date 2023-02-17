import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

const routes: Routes = [
  {
    path: ':FunctionCode/:PatientOID',
    loadComponent: () => import('./patient-registration/registration.component').then(m => m.RegistrationComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode/:PatientOID/:LockID',
    loadComponent: () => import('./patient-registration/registration.component').then(m => m.RegistrationComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: '',
    loadComponent: () => import('./patient-registration/registration.component').then(m => m.RegistrationComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'memberrelations/:FunctionCode/:PatientOID/:EpisodeOID',
    loadComponent: () => import('./member-relations/member-relation.component').then(m => m.MemberRelationsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'memberrelations/:FunctionCode/:PatientOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./member-relations/member-relation.component').then(m => m.MemberRelationsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'authorization/:FunctionCode/:PatientOID/:EpisodeOID',
    loadComponent: () => import('./patient-authorization/authorization.component').then(m => m.AuthorizationComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'authorization/:FunctionCode/:PatientOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./patient-authorization/authorization.component').then(m => m.AuthorizationComponent),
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
