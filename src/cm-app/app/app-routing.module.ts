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
    // Worklist / Rule Definition (14.4, STDW) — top-level so `worklist/`'s module routes cannot swallow it.
    path: 'worklist-rule-definition',
    loadChildren: () =>
      import('src/cm-system-management/worklist-rule-definition/worklist-rule-definition.routes').then(
        (m) => m.WORKLIST_RULE_DEFINITION_ROUTES
      ),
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
    path: 'system-management',
    loadChildren: () => import('src/cm-dictionaries/cm-dictionaries-routing.module').then((m) => m.dictionariesRoutes),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Message Board (System Management -> Message Board). Top-level for the same reason
   * system-security and others are: 'system-management' children are a bare ':FunctionCode'
   * catch-all owned by the dictionaries screen, so MBALL / MBME would be swallowed by it.
   */
  {
    path: 'message-board/:FunctionCode',
    loadComponent: () =>
      import('src/cm-system-management/message-board/message-board.component').then((m) => m.MessageBoardComponent),
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Files and Interfaces (System Management -> System Management Utilities). Its own top-level path
   * rather than a child of 'system-management': that route's children are a bare ':FunctionCode'
   * catch-all, so any code added under it would be swallowed by the dictionaries component.
   */
  {
    path: 'files-interfaces',
    loadChildren: () =>
      import('src/cm-system-management/cm-system-management-routing.module').then((m) => m.systemManagementRoutes),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * System Security (System Management -> System/User Securities). Top-level for the same reason
   * files-interfaces is: 'system-management' children are a bare ':FunctionCode' catch-all owned by
   * the dictionaries screen, so SD / SCM / CS would be swallowed by it.
   */
  {
    path: 'system-security',
    loadChildren: () =>
      import('src/cm-system-management/system-security/system-security-routing.module').then(
        (m) => m.systemSecurityRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
	/*
   * Message Queue (System Management -> System Management Utilities), engg-task 18.38. Top-level for
   * the same reason files-interfaces and system-security are: 'system-management' children are a bare
   * ':FunctionCode' catch-all owned by the dictionaries screen, which would swallow ERR.
   */
  {
    path: 'message-queue',
    loadChildren: () =>
      import('src/cm-system-management/message-queue/message-queue-routing.module').then(
        (m) => m.messageQueueRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * User Definition (System Management -> System/User Securities -> User Definition, function code DP).
   * Top-level for the same reason system-security and files-interfaces are: 'system-management' children
   * are a bare ':FunctionCode' catch-all owned by the dictionaries screen, so DP would be swallowed by it.
   * Its own child routing declares both the list (':FunctionCode') and the detail
   * (':FunctionCode/:UserOID') routes.
   */
  {
    path: 'user-definition',
    loadChildren: () =>
      import('src/cm-system-management/user-definition/user-definition-routing.module').then(
        (m) => m.userDefinitionRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Role Definition (System Management -> System/User Securities -> Role Definition, function code ROLEDF).
   * Top-level for the same reason user-definition is: 'system-management' children are a bare ':FunctionCode'
   * catch-all owned by the dictionaries screen, so ROLEDF would be swallowed by it. Its child routing
   * declares the list route ('/role-definition') and detail route ('/role-definition/:RoleOID'), with the
   * detail using UserDefinitionComponent (context-aware).
   */
  {
    path: 'role-definition',
    loadChildren: () =>
      import('src/cm-system-management/role-definition/role-definition-routing.module').then(
        (m) => m.roleDefinitionRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Patient / Encounter Data (System Management -> Patient / Encounter Data). Top-level for the same
   * reason system-security and files-interfaces are: 'system-management' children are a bare
   * ':FunctionCode' catch-all owned by the dictionaries screen, so MVENC would be swallowed by it.
   */
  {
    path: 'patient-data-management',
    loadChildren: () =>
      import('src/cm-system-management/patient-data-management/patient-data-management-routing.module').then(
        (m) => m.patientDataManagementRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Interface Status (System Management -> Interface Status). Top-level for the same reason
   * system-security, files-interfaces and patient-data-management are: 'system-management' children are
   * a bare ':FunctionCode' catch-all owned by the dictionaries screen, so MPS would be swallowed by it.
   */
  {
    path: 'interface-status',
    loadChildren: () =>
      import('src/cm-system-management/interface-status/interface-status-routing.module').then(
        (m) => m.interfaceStatusRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Monitor Processor Status (System Manager -> Monitor Processor Status). Top-level for the same
   * reason system-security, files-interfaces and patient-data-management are: 'system-management'
   * children are a bare ':FunctionCode' catch-all owned by the dictionaries screen, so MPS would be
   * swallowed by it.
   */
  {
    path: 'processor-status-monitor',
    loadChildren: () =>
      import('src/cm-system-management/processor-status-monitor/processor-status-monitor-routing.module').then(
        (m) => m.processorStatusMonitorRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Display Jobs (System Management -> Display Jobs). Top-level for the same reason the three above
   * are: 'system-management' children are a bare ':FunctionCode' catch-all owned by the dictionaries
   * screen, so DJB would be swallowed by it.
   */
  {
    path: 'display-jobs',
    loadChildren: () =>
      import('src/cm-system-management/display-jobs/display-jobs-routing.module').then((m) => m.displayJobsRoutes),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Role Maintenance (System Management -> System/User Securities). Top-level for the same reason
   * system-security, files-interfaces and display-jobs are: 'system-management' children are a bare
   * ':FunctionCode' catch-all owned by the dictionaries screen, so ROLEMT would be swallowed by it.
   */
  {
    path: 'role-maintenance',
    loadChildren: () =>
      import('src/cm-system-management/role-maintenance/role-maintenance-routing.module').then(
        (m) => m.roleMaintenanceRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * NHSN Recomputation (System Management -> System Management Utilities -> NHSN Recomputation).
   * Top-level for the same reason as display-jobs: 'system-management' children are a bare
   * ':FunctionCode' catch-all owned by the dictionaries screen, so NHSN would be swallowed by it.
   */
  {
    path: 'nhsn-recomputation',
    loadChildren: () =>
      import('src/cm-system-management/nhsn-recomputation/nhsn-recomputation-routing.module').then(
        (m) => m.nhsnRecomputationRoutes
      ),
    canActivate: [AuthenticationGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  /*
   * Rule & Indicator Processing (System Management -> System Management Utilities, STP / STPW, task 14.5).
   * Top-level for the same reason as display-jobs: 'system-management' children are a bare
   * ':FunctionCode' catch-all owned by the dictionaries screen, so STP would be swallowed by it.
   */
  {
    path: 'rule-indicator-processing',
    loadChildren: () =>
      import('src/cm-system-management/rule-indicator-processing/rule-indicator-processing-routing').then(
        (m) => m.ruleIndicatorProcessingRoutes
      ),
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
  // Wild Card Route for 404 request
  { path: '**', pathMatch: 'full', component: PageNotFoundComponent },
];

@NgModule({
  // paramsInheritanceStrategy pinned to the pre-Angular-22 default ('emptyOnly'); v22 changes the default to 'always'.
  imports: [
    RouterModule.forRoot(routes, { useHash: true, onSameUrlNavigation: 'reload', paramsInheritanceStrategy: 'emptyOnly' }),
  ],
  exports: [RouterModule],
  providers: [CanDeactivateGuard],
})
export class AppRoutingModule {}
