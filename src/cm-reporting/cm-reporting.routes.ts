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
    // Report Group definition (RTGD). No `canDeactivate` — this module registers no guards, and the
    // guard function the task sketch named does not exist in the repo.
    path: 'repor-track-group-definition/:FunctionCode',
    loadComponent: () =>
      import('./repor-track-group-definition/repor-track-group-definition.component').then(
        (c) => c.ReporTrackGroupDefinitionComponent
      ),
  },
  {
    // User Report Definition (RPD). One route for BOTH surfaces — the list and the maintenance form swap
    // in place (D-1), so there is no `/:OID` variant and the pill key stays the bare function code.
    path: 'user-report-definition/:FunctionCode',
    loadComponent: () =>
      import('./user-report-definition/user-report-definition.component').then(
        (c) => c.UserReportDefinitionComponent
      ),
  },
  {
    // Report & Document Definition (RPTRK). Landing list only in this slice; the pill key stays the bare
    // function code, matching the RPD route above.
    //
    // No `canActivate` — deliberately matching every other route in this file, none of which declares a
    // guard. `AuthenticationGuard` on the parent `reporting` route checks only `isAuthenticated()`, so a
    // hand-typed URL DOES mount the component for a user without `RPTRK`; the component's three-state load
    // surface is what stops the resulting 401 from rendering as "No results found."
    path: 'report-document-definition/:FunctionCode',
    loadComponent: () =>
      import('./report-document-definition/report-document-definition.component').then(
        (c) => c.ReportDocumentDefinitionComponent
      ),
  },
  {
    // Report Definition editor (17.16 / 17.17) — a sub-page of the RPTRK function, reached only from the landing
    // above (never menu-launched). `:name` opens an existing definition (and takes its lock); the bare route is
    // Create ▾ → Report definition. No `canActivate`, matching every route here; the endpoints' `RPTRK` gate is
    // the authority and the editor renders a distinct "could not be opened" state for a refused load.
    path: 'report-definition-editor/:FunctionCode/:name',
    loadComponent: () =>
      import('./report-definition-editor/report-definition-editor.component').then(
        (c) => c.ReportDefinitionEditorComponent
      ),
  },
  {
    path: 'report-definition-editor/:FunctionCode',
    loadComponent: () =>
      import('./report-definition-editor/report-definition-editor.component').then(
        (c) => c.ReportDefinitionEditorComponent
      ),
  },
  {
    // Document Definition editor (17.18) — RPTRK sub-page reached from the landing; `:name` opens an existing document.
    path: 'document-definition-editor/:FunctionCode/:name',
    loadComponent: () =>
      import('./document-definition-editor/document-definition-editor.component').then(
        (c) => c.DocumentDefinitionEditorComponent
      ),
  },
  {
    path: 'document-definition-editor/:FunctionCode',
    loadComponent: () =>
      import('./document-definition-editor/document-definition-editor.component').then(
        (c) => c.DocumentDefinitionEditorComponent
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
