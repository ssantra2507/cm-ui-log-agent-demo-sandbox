import { Routes } from '@angular/router';

export const REPORTS_ROUTES: Routes = [
  // {
  //   path: 'documentlist/:FunctionCode',
  //   loadComponent: () =>
  //     import('./documentlist-utility/documentlist-utility.component').then((c) => c.DocumentlistUtilityComponent),
  // },
  // {
  //   path: 'userdocumentprocessing/:FunctionCode',
  //   loadComponent: () =>
  //     import('./documentlist-utility/documentlist-utility.component').then((c) => c.DocumentlistUtilityComponent),
  // },
  {
    path: 'indicators/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/indicator-landing.component').then((m) => m.IndicatorLandingComponent),
  },
  {
    path: 'indicator-graph/:FunctionCode',
    loadComponent: () =>
      import('./indicator-landing/display-graph/display-graph.component').then((m) => m.DisplayGraphComponent),
  },
];
