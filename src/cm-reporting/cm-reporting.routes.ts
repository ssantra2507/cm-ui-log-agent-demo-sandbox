import { Routes } from '@angular/router';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

export const REPORTS_ROUTES: Routes = [
  {
    path: 'documentlist/:FunctionCode',
    loadComponent: () =>
      import('./documentlist-utility/documentlist-utility.component').then((c) => c.DocumentlistUtilityComponent),
  },
  {
    path: 'userreportprocessing/:FunctionCode',
    loadComponent: () =>
      import('./user-report-processing/user-report-processing.component').then((c) => c.UserReportProcessComponent),
  },
  {
    path: 'indicators/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/indicator-landing.component').then((m) => m.IndicatorLandingComponent),
  },
  {
    path: 'display-graph/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/display-graph/display-graph.component').then((m) => m.DisplayGraphComponent),
  },
  {
    path: 'display-graph-crosstab/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/display-graph/display-graph.component').then((m) => m.DisplayGraphComponent),
  },
  {
    path: 'display-graph-provider/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/display-graph/display-graph.component').then((m) => m.DisplayGraphComponent),
  },
  {
    path: 'indicator-drilldown/:FunctionCode/:IndicatorOID/:ProfileType/:Dates/:CrossTabOID',
    loadComponent: () =>
      import('./indicator-drilldown/indicator-drilldown.component').then((c) => c.IndicatorDrilldownComponent),
  },
  {
    path: 'display-graph-crosstab/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/display-graph/display-graph.component').then((m) => m.DisplayGraphComponent),
  },
  {
    path: 'display-graph-provider/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/display-graph/display-graph.component').then((m) => m.DisplayGraphComponent),
  },
  {
    path: 'display-profile/:FunctionCode/:ProfileOID/:ts',
    loadComponent: () =>
      import('./indicator-landing/profile-details/profile-details.component').then((m) => m.ProfileDetailsComponent),
  },
  {
    path: 'report-timeline',
    loadComponent: () =>
      import('./scheduled-report-tab/report-timeline/report-timeline.component').then((m) => m.ReportTimelineComponent),
  },
  {
    path: 'scheduled-report-maintenance/:FunctionCode',
    loadComponent: () =>
      import('./scheduled-report-maintenance/scheduled-report-maintenance.component').then(
        (c) => c.ScheduledReportMaintenanceComponent
      ),
  },
  {
    path: 'datavision-navigator/:FunctionCode',
    loadComponent: () =>
      import('./datavision-navigator/datavision-navigator.component').then((c) => c.DatavisionNavigatorComponent),
  },
  {
    path: 'file-structure-explorer/:FunctionCode',
    loadComponent: () =>
      import('./file-structure-explorer/file-structure-explorer.component').then(
        (c) => c.FileStructureExplorerComponent
      ),
    // Enforces FSE function security on the route itself — menu.service.ts only hides the menu
    // entry, which is not access control. The sibling routes in this array still lack this guard.
    canActivate: [FeatureAccessGuard],
  },
  {
    path: 'report-data-transfer/:FunctionCode',
    loadComponent: () =>
      import('./report-data-transfer/report-data-transfer.component').then((c) => c.ReportDataTransferComponent),
  },
  {
    path: 'crystalviewer/:reportInstance',
    loadComponent: () => import('./crystal/crystal-viewer.component').then((m) => m.CrystalViewerComponent),
  },
  {
    path: 'crystalviewer',
    loadComponent: () => import('./crystal/crystal-viewer.component').then((m) => m.CrystalViewerComponent),
  },
];
