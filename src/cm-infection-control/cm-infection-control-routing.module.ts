import { NgModule } from '@angular/core';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { RouterModule, Routes } from '@angular/router';
import { InfectionControlComponent } from './infection-control/infection-control.component';
import { MicrobiologyComponent } from './microbiology/microbiology.component';

/** Infection Control module routes */
const routes: Routes = [
  {
    path: 'infectioncontrol/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: InfectionControlComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'microbiology/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: MicrobiologyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'microbiology/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: MicrobiologyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  declarations: [],
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CmInfectionControlRoutingModule {}
