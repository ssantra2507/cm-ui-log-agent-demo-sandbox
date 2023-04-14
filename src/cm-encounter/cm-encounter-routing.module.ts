import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/** Encounter module routes */
const routes: Routes = [
  {
    path: 'encounter/:FunctionCode/:PatientOID/:EncounterOID',
    loadComponent: () => import('./encounter/encounter.component').then(m => m.EncounterComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'encounter/:FunctionCode/:PatientOID/:EncounterOID/:EncounterTypeDefaultOID',
    loadComponent: () => import('./encounter/encounter.component').then(m => m.EncounterComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'discharge/:FunctionCode/:PatientOID/:EncounterOID',
    loadComponent: () => import('./discharge/discharge.component').then(m => m.DischargeComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  // {
  //   path: 'observation/:FunctionCode/:PatientOID/:EncounterOID',
  //   loadComponent: () => import('./observation/observation.component').then(m => m.ObservationComponent),
  //   canActivate: [AuthenticationGuard, FeatureAccessGuard],
  //   runGuardsAndResolvers: 'pathParamsChange',
  //   canDeactivate: [CanDeactivateGuard],
  // },
  // {
  //   path: 'observation/:FunctionCode/:PatientOID/:EncounterOID/:LockID',
  //   loadComponent: () => import('./observation/observation.component').then(m => m.ObservationComponent),
  //   canActivate: [AuthenticationGuard, FeatureAccessGuard],
  //   runGuardsAndResolvers: 'pathParamsChange',
  //   canDeactivate: [CanDeactivateGuard],
  // },
];
/** Encounter routing module declaration used for routing to items in the Encounter library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Encounter Routing Module class declaration */
export class EncounterRoutingModule {}
