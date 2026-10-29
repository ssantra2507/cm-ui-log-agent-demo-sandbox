import { Routes } from '@angular/router';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * Rule & Indicator Processing child routes (legacy `SmarTrackWorklists/IndicatorProc.vb`, codes STP / STPW).
 *
 * Keyed on `:FunctionCode`: `CMModuleFunction.GetRouteParams` returns `[baseRoute, functionCode]`, so
 * Navigation builds `/rule-indicator-processing/STP` or `/STPW`, and the code picks the opening option.
 *
 * `FeatureAccessGuard` checks the route's own code, so a user holding neither STP nor STPW is refused a
 * typed URL (CF-002's UI half; the API is gated too). PDM and NHSN omit it; this page adds it, as Display
 * Jobs does.
 *
 * No `canDeactivate` guard, matching every other `ModuleComponent` shell: a pill switch or a mega-menu
 * click is not a close — the drafts survive in the pill (T0.12) — and the unsaved-changes gate runs only
 * on an explicit close (footer Cancel / pill X), through the shell's `closeShell`.
 */
export const ruleIndicatorProcessingRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./rule-indicator-processing.component').then((m) => m.RuleIndicatorProcessingComponent),
    canActivate: [FeatureAccessGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
