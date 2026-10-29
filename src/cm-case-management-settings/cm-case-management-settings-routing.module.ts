import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { MidasFunctions } from 'projects/cm-midas-api';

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
      import('./system-rule-function-definition/system-rule-function-definition-page.component').then(
        (m) => m.SystemRuleFunctionDefinitionPageComponent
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
    data: {
      templateConfig: {
        dictionary: DictionaryEnum.HCMCommentsTemplates,
        title: 'HCM Comment Templates',
        apiService: 'hcm',
        functionCode: MidasFunctions.CMTD,
        multiSelectConfig: {
          type: 'functions',
          label: 'Areas where available',
          gridColumnHeader: 'Areas where available',
          dictionary: DictionaryEnum.CommentsTmplLocations,
        }
      }
    }
  },
  {
    path: 'qm-review-templates',
    loadComponent: () =>
      import('./comments-template-definition/comments-template-definition.component').then(
        (m) => m.CommentsTemplateDefinitionComponent
      ),
    canDeactivate: [CanDeactivateGuard],
    data: {
      templateConfig: {
        dictionary: DictionaryEnum.QMReviewTemplates,
        title: 'QM Review Templates',
        apiService: 'qm',
        functionCode: MidasFunctions.QART,
        multiSelectConfig: {
          type: 'services',
          label: 'Services',
          gridColumnHeader: 'Services',
          dictionary: DictionaryEnum.Services,
          allowAll: true
        }
      }
    }
  },
  {
    path: 'blood-review-templates',
    loadComponent: () =>
      import('./comments-template-definition/comments-template-definition.component').then(
        (m) => m.CommentsTemplateDefinitionComponent
      ),
    canDeactivate: [CanDeactivateGuard],
    data: {
      templateConfig: {
        dictionary: DictionaryEnum.BloodReviewTemplates,
        title: 'Blood Review Templates',
        apiService: 'blood',
        functionCode: MidasFunctions.BBRT,
        multiSelectConfig: {
          type: 'none'
        }
      }
    }
  },
  {
    path: 'dataScan/:FunctionCode',
    loadComponent: () =>
      import('./data-scan/data-scan.component').then(
        (m) => m.DataScanComponent
      ),
    canDeactivate: [CanDeactivateGuard],
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
