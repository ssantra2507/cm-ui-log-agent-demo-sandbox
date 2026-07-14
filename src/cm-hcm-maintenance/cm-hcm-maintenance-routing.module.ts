import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
// import { HcmMaintenanceComponent } from './hcm-maintenance/hcm-maintenance.component';


export const hcmMaintainenceRoutes: Routes = [
  {
    path: 'Common-definition',
    loadComponent: () =>
      import('./comments-template-definition/comments-template-definition.component').then(
        m => m.CommentsTemplateDefinitionComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () => import('./hcm-maintenance/hcm-maintenance.component').then(m => m.HcmMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
