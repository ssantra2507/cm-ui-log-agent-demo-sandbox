import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { BloodBankComponent } from './blood-bank/blood-bank.component';
import { CriticalCareComponent } from './critical-care/critical-care.component';
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';

/** Clinical Data Management module routes */
const routes: Routes = [
  // Drug Therapy routes MUST come first (more specific routes before generic ones)
  // Uses single prefix: /clinicaldatamanagement/drug-therapy/...
  {
    path: 'drug-therapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'drug-therapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: DrugTherapyComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'bloodbank/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: BloodBankComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'bloodbank/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: BloodBankComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  // Critical Care — episode-keyed, so the route carries :EpisodeOID exactly as bloodbank/… does.
  // CriticalCareGet(EncOID, EpOID, …) needs both OIDs; a new episode arrives with EpisodeOID 0.
  {
    path: 'criticalcare/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: CriticalCareComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'criticalcare/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: CriticalCareComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];
/** Clinical Data Management routing module declaration used for routing to items in the Clinical Data Management library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Clinical Data Management Routing Module class declaration */
export class ClinicalDataManagementRoutingModule {}
