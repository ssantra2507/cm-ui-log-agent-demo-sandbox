import { Routes } from '@angular/router';

/**
 * System Security child routes.
 *
 * Keyed on `:FunctionCode` so one route serves all three codes the screen answers to — SD (Security
 * Definition), SCM (Secure Comment Maintenance) and CS (Confidentiality Statement Definition). The
 * code decides which tab opens first; the screen itself is the same in all three cases, which is what
 * lets a Favorite or a mega-menu entry on any one of them land on the right tab.
 * `CMModuleFunction.GetRouteParams` returns `[baseRoute, functionCode]`, so Navigation builds
 * `/system-security/SCM`.
 *
 * Mounted on its own top-level path, not under `/system-management`: that path's children are a bare
 * `:FunctionCode` catch-all owned by `dictionariesRoutes`, which would swallow SD/SCM/CS and render
 * the dictionaries screen instead — the same reason `files-interfaces` sits at the top level.
 *
 * No `canDeactivate` guard: navigating away by mega menu or Favorite is never intercepted, matching
 * every other `ModuleComponent` screen (e.g. Medical History) — the unsaved-changes prompt fires only
 * on explicit form-close (`cancelForm`), not on ordinary router navigation.
 */
export const systemSecurityRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () => import('./system-security.component').then((m) => m.SystemSecurityComponent),
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
