import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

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
 * `CanDeactivateGuard` (not `pendingChangesDeactivate.guard.ts`, which is worklist-specific and
 * silently auto-saves) calls the component's `canDeactivate()`, so navigating away by mega menu or
 * Favorite prompts for unsaved changes across all three tabs and releases the locks the screen holds.
 */
export const systemSecurityRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () => import('./system-security.component').then((m) => m.SystemSecurityComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
