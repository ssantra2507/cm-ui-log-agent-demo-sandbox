import { Routes } from '@angular/router';

/**
 * Patient / Encounter Data child routes.
 *
 * Keyed on `:FunctionCode` so one route serves every code the shell answers to — `MVENC` (18.27) and
 * `PTDEL` (18.25) today, and the three remaining siblings' codes as their tasks land (Change Encounter
 * Facility, Merge Patient, Merge Encounter). The code decides which tab opens first; the screen
 * itself is the same in every case, which is what lets a Favorite or a mega-menu entry on any one of
 * them land on the right tab. `CMModuleFunction.GetRouteParams` returns `[baseRoute, functionCode]`, so
 * Navigation builds `/patient-data-management/MVENC`.
 *
 * Mounted on its own top-level path, not under `/system-management`: that path's children are a bare
 * `:FunctionCode` catch-all owned by `dictionariesRoutes`, which would swallow `MVENC` and render the
 * dictionaries screen instead — the same reason `system-security` and `files-interfaces` sit at the top
 * level.
 *
 * No `canDeactivate` guard: navigating away by mega menu or Favorite is never intercepted, matching
 * every other `ModuleComponent` screen — the unsaved-changes prompt fires only on explicit form-close
 * (`cancelForm`), not on ordinary router navigation.
 */
export const patientDataManagementRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./patient-data-management.component').then((m) => m.PatientDataManagementComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
