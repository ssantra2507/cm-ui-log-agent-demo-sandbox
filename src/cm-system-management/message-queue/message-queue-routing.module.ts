import { Routes } from '@angular/router';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';

/**
 * Message Queue routes (engg-task 18.38).
 *
 * Keyed on `:FunctionCode` even though the screen answers to one code (ERR) only, matching the shape
 * every other System Management route uses.
 *
 * Mounted on its own top-level path, not under `/system-management` or `/files-interfaces`: those
 * paths' children are a bare `:FunctionCode` catch-all owned by another screen, which would swallow
 * ERR. Same reason `files-interfaces` and `system-security` are top-level.
 *
 * No `canDeactivate` guard: the screen is read-only — no `MsgQueue_*` class has a setter — so there is
 * nothing to lose on navigation. Same as `system-security-routing.module.ts`.
 */
export const messageQueueRoutes: Routes = [
  {
    path: ':FunctionCode',
    loadComponent: () => import('./message-queue.component').then((m) => m.MessageQueueComponent),
    canActivate: [FeatureAccessGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
