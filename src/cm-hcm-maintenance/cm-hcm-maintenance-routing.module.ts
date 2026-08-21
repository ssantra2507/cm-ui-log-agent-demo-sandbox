import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
// import { HcmMaintenanceComponent } from './hcm-maintenance/hcm-maintenance.component';


export const hcmMaintainenceRoutes: Routes = [
  {
    // Two-segment route so it cannot be shadowed by the single-segment ':FunctionCode' below.
    path: 'cpms-mapping/:FunctionCode',
    loadComponent: () => import('./cpms-mapping/cpms-mapping.component').then(m => m.CpmsMappingComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () => import('./hcm-maintenance/hcm-maintenance.component').then(m => m.HcmMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
