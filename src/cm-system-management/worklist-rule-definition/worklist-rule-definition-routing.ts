import { Routes } from '@angular/router';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * Worklist / Rule Definition child routes (legacy `SmarTrackWorklists/WorklistRuleDefn.vb`, code STDW).
 *
 * Keyed on `:FunctionCode` like every other System Management screen, so Navigation builds
 * `/worklist-rule-definition/STDW`. `FeatureAccessGuard` refuses a typed URL to a user without STDW.
 */
export const worklistRuleDefinitionRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./worklist-rule-definition.component').then((m) => m.WorklistRuleDefinitionComponent),
    canActivate: [FeatureAccessGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
