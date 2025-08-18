import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/** Quality Management module routes */
const routes: Routes = [
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () =>
      import('./quality-management/quality-management.component').then((m) => m.QualityManagementComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  // {
  //   path: 'document-viewer',
  //   loadComponent: () => import('../cm-app/app/ui/document-viewer/document-viewer.component').then(m => m.DocumentViewerComponent),
  // },
  {
    path: 'qualitymanagement/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () =>
      import('./quality-management/quality-management.component').then((m) => m.QualityManagementComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID',
    loadComponent: () => import('./quality-review/quality-review.component').then((m) => m.QualityReviewComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'qualityreview/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID',
    loadComponent: () => import('./quality-review/quality-review.component').then((m) => m.QualityReviewComponent),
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
