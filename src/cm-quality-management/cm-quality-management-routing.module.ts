import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { DrugTherapyComponent } from 'src/cm-clinical-data-management/drug-therapy/drug-therapy.component';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { NeonatalComponent } from './neonatal/neonatal.component';
import { ObstetricsComponent } from './obstetrics/obstetrics.component';
import { SurgeryComponent } from './surgery/surgery.component';

/** Quality Management module routes */
const routes: Routes = [
  // Obstetrics — Encounter-level (OBGet keyed on encounter only, no EpisodeOID). Route params mirror
  // the Certification 3-arg shape [baseRoute, functionCode, patientOID, encounterOID].
  {
    path: 'obstetrics/:FunctionCode/:PatientOID/:EncounterOID',
    component: ObstetricsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'obstetrics/:FunctionCode/:PatientOID/:EncounterOID/:LockID',
    component: ObstetricsComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },


  // Surgery — Episode-level (SurgeryGet keyed on encounter + episode; the episode OID IS the surgery
  // record OID). Route carries :EpisodeOID like Drug Therapy, NOT the encounter-only Obstetrics shape.
  // Parent segment is 'surgery' under the unhyphenated 'qualitymanagement' app route.
  {
    path: 'surgery/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: SurgeryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'surgery/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: SurgeryComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },

  // Drug Therapy routes MUST come first (more specific routes before generic ones)
  // Uses single prefix: /qualitymanagement/drug-therapy/...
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
  // Generic QM routes use doubled prefix: /qualitymanagement/qualitymanagement/...
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: QualityManagementComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: QualityManagementComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    component: QualityReviewComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    component: QualityReviewComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'medical-records/:FunctionCode/:PatientOID/:EncounterOID/:FocusOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./medical-records/medical-records.component').then((m) => m.MedicalRecordsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'medical-records/:FunctionCode/:PatientOID/:EncounterOID/:FocusOID/:EpisodeOID',
    loadComponent: () => import('./medical-records/medical-records.component').then((m) => m.MedicalRecordsComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  // Neonatal is Encounter-scoped, so its route carries no :EpisodeOID - the segment count has to
  // match CMFunctionsTree.Neonatal.GetRouteParams(), which emits
  // [DefaultRoute, functionCode, patientOID, encounterOID] exactly like Certification's.
  {
    path: 'neonatal/:FunctionCode/:PatientOID/:EncounterOID',
    component: NeonatalComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'neonatal/:FunctionCode/:PatientOID/:EncounterOID/:LockID',
    component: NeonatalComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
];
/** Quality Management routing module declaration used for routing to items in the Quality Management library */
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})

/** Quality Management Routing Module class declaration */
export class QualityManagementRoutingModule {}
