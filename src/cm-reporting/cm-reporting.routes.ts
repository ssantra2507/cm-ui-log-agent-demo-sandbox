import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

export const REPORTS_ROUTES: Routes = [
  /*
   * Indicator Profile Definition (DINP) — landing list + per-profile editor, the Role Definition route shape.
   * ORDER MATTERS: the `:ProfileOID` route is declared first, or `/…/DINP/123` would match `:FunctionCode` and
   * the trailing segment would be silently ignored. The OID (or `new-<n>` / `dup-<src>-<n>`) in the path is what
   * keeps each profile in its own pill. CanDeactivateGuard on the editor only — the landing has no form.
   * FeatureAccessGuard: a user without DINP is turned away from a typed/bookmarked URL, not only from the menu.
   */
  {
    path: 'indicator-profile-definition/:FunctionCode/:ProfileOID',
    loadComponent: () =>
      import('./indicator-profile-definition/editor/indicator-profile-editor.component').then(
        (m) => m.IndicatorProfileEditorComponent
      ),
    canActivate: [FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'indicator-profile-definition/:FunctionCode',
    loadComponent: () =>
      import('./indicator-profile-definition/indicator-profile-definition.component').then(
        (m) => m.IndicatorProfileDefinitionComponent
      ),
    canActivate: [FeatureAccessGuard],
  },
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
    // Indicator Definition (STDF) editor. Declared before the landing route; `:OID` is `new-<Type>-<nonce>`
    // for an unsaved record, then the saved OID (rewriteURL).
    path: 'indicator-definition/:FunctionCode/:OID',
    loadComponent: () =>
      import('./indicator-definition/indicator-definition-editor/indicator-definition-editor.component').then(
        (c) => c.IndicatorDefinitionEditorComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'indicator-definition/:FunctionCode',
    loadComponent: () =>
      import('./indicator-definition/indicator-definition-landing/indicator-definition-landing.component').then(
        (c) => c.IndicatorDefinitionLandingComponent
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
    // AB#1763731: function-security gate — FSE was reachable via direct URL with the code disabled.
    canActivate: [FeatureAccessGuard],
  },
  {
    path: 'report-data-transfer/:FunctionCode',
    loadComponent: () =>
      import('./report-data-transfer/report-data-transfer.component').then((c) => c.ReportDataTransferComponent),
  },
];
