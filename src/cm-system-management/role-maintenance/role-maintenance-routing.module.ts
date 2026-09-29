import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

export const roleMaintenanceRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./role-maintenance.component').then((m) => m.RoleMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
