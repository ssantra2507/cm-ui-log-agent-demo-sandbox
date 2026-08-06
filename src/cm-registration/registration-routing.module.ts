import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { RegistrationComponent } from './patient-registration/registration.component';
import { MedicalHistoryComponent } from './medical-history/medical-history.component';

const routes: Routes = [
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
