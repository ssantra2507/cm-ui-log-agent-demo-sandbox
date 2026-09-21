import { Routes } from '@angular/router';

/**
 * Monitor Processor Status child route (legacy SystemManager/ProcessorStatusMonitor.vb, code MPS).
 *
 * Keyed on `:FunctionCode` like the other System Management shells, though this screen answers to a
 * single code (`MPS`). `CMModuleFunction.GetRouteParams` returns `[baseRoute, functionCode]`, so
 * Navigation builds `/processor-status-monitor/MPS`.
 *
 * Mounted on its own top-level path, not under `/system-management`: that path's children are a bare
 * `:FunctionCode` catch-all owned by `dictionariesRoutes`, which would swallow `MPS` — the same reason
 * `files-interfaces`, `system-security` and `patient-data-management` sit at the top level.
 *
 * No `canDeactivate` guard: this is a read-only monitor with nothing to save, so there is no
 * unsaved-changes prompt to intercept navigation with.
 */
export const processorStatusMonitorRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./processor-status-monitor.component').then((m) => m.ProcessorStatusMonitorComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
