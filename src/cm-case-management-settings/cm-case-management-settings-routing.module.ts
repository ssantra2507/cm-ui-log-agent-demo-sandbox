import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
// import { HcmMaintenanceComponent } from './hcm-maintenance/hcm-maintenance.component';


export const hcmCaseManagementSettingsRoutes: Routes = [
  {
    path: 'reviewCriteriaAssignment/:FunctionCode',
    loadComponent: () => import('./review-criteria-assignment/review-criteria-assignment.component').then(m => m.ReviewCriteriaAssignmentComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () => import('./hcm-maintenance/hcm-maintenance.component').then(m => m.HcmMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
