import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { LoginComponent } from 'src/cm-app/app/login/login.component';
import { MCGHandleExitComponent } from 'src/cm-case-management/concurrent-review-entry/mcg/handle-exit.component';
import { CriticalErrorComponent } from './ui/pages/criticalerror/criticalerror.component';
import { PageNotFoundComponent } from './page-not-found.component';
import { RedirectionComponent } from './resetpassword/redirection/redirection.component';
import { ResetpasswordComponent } from './resetpassword/resetpassword/resetpassword.component';
import { PdfViewerComponent } from './ui/pdf-viewer/pdf-viewer.component';
import { DocumentViewerComponent } from './ui/document-viewer/document-viewer.component';
import { ReportCompileViewerComponent } from './ui/report-compile-viewer/report-compile-viewer.component';
import { SchedReportDownloadComponent } from './ui/sched-report-download/sched-report-download.component';
import { HomeComponent } from './home/home.component';
import { AddReminderComponent } from './addreminder/addreminder.component';
export const routes: Routes = [
  {
    path: '',
    component: LoginComponent,
  },
  {
    path: 'login',
    component: LoginComponent,
  },
  {
    path: 'Account/resetpassword/:Token',
    component: RedirectionComponent,
  },
  {
    path: 'Account/updatepassword',
    component: ResetpasswordComponent,
  },
  {
    path: 'login/:AccessGUID',
    component: LoginComponent,
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    path: 'rde',
    loadChildren: () => import('src/cm-rde/cm-rde.module').then((m) => m.CmRdeModule),
  },
  {
    path: 'focus',
    loadChildren: () => import('src/cm-focus-unauth/cm-focus-unauth.module').then((m) => m.CmFocusUnauthModule),
  },
  {
    path: 'focusstudy',
    loadChildren: () => import('src/cm-focus/cm-focus.module').then((m) => m.CmFocusModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'reporting',
    loadChildren: () => import('src/cm-reporting/cm-reporting.routes').then((m) => m.REPORTS_ROUTES),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
   {
    path: 'case-management-settings',
    loadChildren: () =>
      import('src/cm-case-management-settings/cm-case-management-settings-routing.module').then((m) => m.hcmCaseManagementSettingsRoutes),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    path: 'preview',
    loadChildren: () => import('src/cm-form-preview/cm-form-preview.module').then((m) => m.CmFormPreviewModule),
  },
  {
    path: 'formdefinition',
    loadChildren: () =>
      import('src/cm-form-definition/cm-form-definition.module').then((m) => m.cmFormDefinitionModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'home',
    component: HomeComponent,
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'home/:AccessGUID',
    component: HomeComponent,
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    path: 'worklist',
    loadChildren: () => import('src/cm-worklist/cm-worklist.module').then((m) => m.CmWorklistModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'dashboards',
    loadChildren: () => import('src/cm-dashboard/cm-dashboard.module').then((m) => m.CmDashboardModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'risk-mgmt',
    loadChildren: () => import('src/cm-risk-mgmt/cm-risk-mgmt.module').then((m) => m.CmRiskMgmtModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'microbiology',
    loadChildren: () => import('src/cm-microbiology/cm-microbiology.module').then((m) => m.CmMicrobiologyModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'registration',
    loadChildren: () => import('src/cm-registration/cm-registration.module').then((m) => m.CmRegistrationModule),
    canActivate: [AuthenticationGuard],
  },

  {
    path: 'pt-explorer',
    loadChildren: () => import('src/cm-pt-explorer/cm-pt-explorer.module').then((m) => m.CmPtExplorerModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'encounter',
    loadChildren: () => import('src/cm-encounter/cm-encounter.module').then((m) => m.CmEncounterModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'qualitymanagement',
    loadChildren: () =>
      import('src/cm-quality-management/cm-quality-management.module').then((m) => m.CmQualityManagementModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'clinicaldatamanagement',
    loadChildren: () =>
      import('src/cm-clinical-data-management/cm-clinical-data-management.module').then(
        (m) => m.CmClinicalDataManagementModule
      ),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'remindernote/:action/:NoteIndex',
    component: AddReminderComponent,
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'remindernote/:OpenItemsIndex',
    component: AddReminderComponent,
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'integration',
    loadChildren: () => import('src/cm-integration/cm-integration.module').then((m) => m.CmIntegrationModule),
  },
  {
    path: 'CriticalError',
    component: CriticalErrorComponent,
  },
  {
    path: 'casemanagement',
    loadChildren: () => import('src/cm-case-management/cm-case-management.module').then((m) => m.CmHCMModule),
    canActivate: [AuthenticationGuard],
  },
  {
    path: 'infection-control',
    loadChildren: () =>
      import('src/cm-infection-control/cm-infection-control.routes').then((m) => m.CM_INFECTION_CONTROL_ROUTES),
    canActivate: [AuthenticationGuard],
  },
  {
    // Modify Patient Tracking List (STTL) is mounted TOP-LEVEL, not under `/worklist`, even though the
    // component lives in `src/cm-worklist/`. `worklist-routing.module.ts:10` declares a bare
    // single-segment `path: ':ItemIndex'` catch-all owned by `WorklistComponent`, which would swallow
    // `/worklist/modify-patient-tracking` before this route could match it.
    path: 'modify-patient-tracking',
    loadChildren: () =>
      import('src/cm-worklist/modify-patient-tracking/modify-patient-tracking-routing.module').then(
        (m) => m.modifyPatientTrackingRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    path: 'document-viewer',
    component: DocumentViewerComponent,
  },
  {
    path: 'pdf-viewer',
    component: PdfViewerComponent,
  },
  {
    path: 'report-compile-viewer',
    component: ReportCompileViewerComponent,
  },
  {
    path: 'crystal-viewer',
    loadComponent: () =>
      import('src/cm-reporting/crystal/crystal-viewer.component').then((m) => m.CrystalViewerComponent),
  },
  {
    path: 'sched-report-download',
    component: SchedReportDownloadComponent,
  },
  {
    path: 'casemanagement/concurrentreview/mcgexit',
    component: MCGHandleExitComponent,
  },
  // Fallback when no prior route is matched
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  //Wild Card Route for 404 request
  { path: '**', pathMatch: 'full', component: PageNotFoundComponent },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { useHash: true, onSameUrlNavigation: 'reload' })],
  exports: [RouterModule],
  providers: [CanDeactivateGuard],
})
export class AppRoutingModule {}
