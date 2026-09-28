import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { RiskEventComponent } from './risk-event/risk-event.component';
import { PatientRelationsComponent } from './patient-relations/patient-relations.component';
import { ClaimsMgmtComponent } from './claims-mgmt/claims-mgmt.component';

const routes: Routes = [
  {
    path: 'event/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    component: RiskEventComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'event/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    component: RiskEventComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'patient-relations/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    component: PatientRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'patient-relations/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    component: PatientRelationsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'claims/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName',
    component: ClaimsMgmtComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'claims/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID/:NonPatientName/:LockID',
    component: ClaimsMgmtComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    // EmployeeOID in the :EmployeeOID slot; :NonPatientName carries the picked employee name so the
    // form can seed the header strip before the record load resolves (EH has no Select-Case step).
    path: 'employee-health/:FunctionCode/:EmployeeOID/:NonPatientName',
    loadComponent: () =>
      import('./employee-health/employee-health.component').then((m) => m.EmployeeHealthComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    // Workers Comp is employee-keyed AND case-keyed: the Employee Lookup modal resolves BOTH the
    // employee and the specific case (episode) before navigating here (mirrors legacy WorkersComp.vb
    // ShowEpisodes → WorkersCompFormDataLoad(emplOID, episodeOID)). WorkersCompOID 0 = new case.
    // :NonPatientName carries the picked employee name so the header strip populates for a new case.
    path: 'workers-compensation/:FunctionCode/:EmployeeOID/:WorkersCompOID/:NonPatientName',
    loadComponent: () =>
      import('./workers-compensation/workers-compensation.component').then((m) => m.WorkersCompensationComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RiskMgmtRoutingModule {}
