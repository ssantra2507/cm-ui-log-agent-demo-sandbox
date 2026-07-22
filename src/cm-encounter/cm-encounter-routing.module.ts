import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { EncounterComponent } from './encounter/encounter.component';
import { DischargeComponent } from './discharge/discharge.component';
import { ObservationComponent } from './observation/observation.component';

/** Encounter module routes */
const routes: Routes = [
  {
    path: 'encounter/:FunctionCode/:PatientOID/:EncounterOID',
    component: EncounterComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'encounter/:FunctionCode/:PatientOID/:EncounterOID/:EncounterTypeDefaultOID',
    component: EncounterComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'discharge/:FunctionCode/:PatientOID/:EncounterOID',
    component: DischargeComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'observation/:FunctionCode/:PatientOID/:EncounterOID',
    component: ObservationComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
    data: {
      reuseComponent: true,
    },
  },
  {
    path: 'emergencyroom/:FunctionCode/:PatientOID/:EncounterOID',
    loadComponent: () =>
      import('./emergency-room/emergency-room.component').then((m) => m.EmergencyRoomComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];
/** Encounter routing module declaration used for routing to items in the Encounter library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Encounter Routing Module class declaration */
export class EncounterRoutingModule {}
