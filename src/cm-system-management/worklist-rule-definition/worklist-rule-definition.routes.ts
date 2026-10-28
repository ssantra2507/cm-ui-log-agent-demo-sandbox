import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

/**
 * Worklist / Rule Definition (14.4, `STDW`) — landing `:FunctionCode` and per-rule editor `:FunctionCode/:OID`
 * (a new rule uses `new-<type>-<nonce>`), lazy `loadComponent` + `canDeactivate` as Indicator Definition's routes
 * (`cm-reporting.routes.ts`). Mounted top-level at `worklist-rule-definition` (`app-routing.module.ts`), outside
 * `worklist/`, whose children belong to the Worklist module.
 */
export const WORKLIST_RULE_DEFINITION_ROUTES: Routes = [
  {
    path: ':FunctionCode/:OID',
    loadComponent: () =>
      import('./editor/worklist-rule-definition-editor.component').then((c) => c.WorklistRuleDefinitionEditorComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () =>
      import('./landing/worklist-rule-definition-landing.component').then((c) => c.WorklistRuleDefinitionLandingComponent),
  },
];


