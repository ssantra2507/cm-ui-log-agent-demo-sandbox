import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
// import { HcmMaintenanceComponent } from './hcm-maintenance/hcm-maintenance.component';

export const hcmCaseManagementSettingsRoutes: Routes = [
  {
    path: 'reviewCriteriaAssignment/:FunctionCode',
    loadComponent: () =>
      import('./review-criteria-assignment/review-criteria-assignment.component').then(
        (m) => m.ReviewCriteriaAssignmentComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'systemRuleFunctionDefinition/:FunctionCode',
    loadComponent: () =>
      import('./system-rule-function-definition/system-rule-function-definition.component').then(
        (m) => m.SystemRuleFunctionDefinitionComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'concurrentReviewStaffAssignment/:FunctionCode',
    loadComponent: () =>
      import('./concurrent-review-staff-assignment/concurrent-review-staff-assignment.component').then(
        (m) => m.ConcurrentReviewStaffAssignmentComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'commentsTemplateDefinition/:FunctionCode',
    loadComponent: () =>
      import('./comments-template-definition/comments-template-definition.component').then(
        (m) => m.CommentsTemplateDefinitionComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'dataScan/:FunctionCode',
    loadComponent: () =>
      import('./data-scan/data-scan.component').then(
        (m) => m.DataScanComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'SRF',
    loadComponent: () =>
      import('./system-rule-function-definition/system-rule-function-definition-page.component').then(
        (m) => m.SystemRuleFunctionDefinitionPageComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: ':FunctionCode',
    loadComponent: () => import('./hcm-maintenance/hcm-maintenance.component').then((m) => m.HcmMaintenanceComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
