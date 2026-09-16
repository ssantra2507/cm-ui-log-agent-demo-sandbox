import { Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/** Routes for the Infection Control module. */
export const CM_INFECTION_CONTROL_ROUTES: Routes = [
  {
    path: 'infection/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () =>
      import('./infection-ctrl/infection-ctrl.component').then((m) => m.InfectionCtrlComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];
