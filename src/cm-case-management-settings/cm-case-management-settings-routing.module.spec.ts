import { Type } from '@angular/core';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { hcmCaseManagementSettingsRoutes } from './cm-case-management-settings-routing.module';

describe('hcmCaseManagementSettingsRoutes', () => {
  const expected: Record<string, string> = {
    'reviewCriteriaAssignment/:FunctionCode': 'ReviewCriteriaAssignmentComponent',
    'systemRuleFunctionDefinition/:FunctionCode': 'SystemRuleFunctionDefinitionPageComponent',
    'concurrentReviewStaffAssignment/:FunctionCode': 'ConcurrentReviewStaffAssignmentComponent',
    'commentsTemplateDefinition/:FunctionCode': 'CommentsTemplateDefinitionComponent',
    'qm-review-templates': 'CommentsTemplateDefinitionComponent',
    'blood-review-templates': 'CommentsTemplateDefinitionComponent',
    'dataScan/:FunctionCode': 'DataScanComponent',
  };

  it('should define every settings route guarded by CanDeactivateGuard', () => {
    const lazyRoutes = hcmCaseManagementSettingsRoutes.filter((route) => route.loadComponent);

    expect(lazyRoutes.map((route) => route.path)).toEqual(Object.keys(expected));
    lazyRoutes.forEach((route) => expect(route.canDeactivate).toEqual([CanDeactivateGuard]));
  });

  it('should redirect unknown paths to home', () => {
    const fallback = hcmCaseManagementSettingsRoutes[hcmCaseManagementSettingsRoutes.length - 1];

    expect(fallback).toEqual({ path: '**', redirectTo: '/home', pathMatch: 'full' });
  });

  Object.entries(expected).forEach(([path, componentName]) => {
    it(`should lazy load ${componentName} for ${path}`, async () => {
      const route = hcmCaseManagementSettingsRoutes.find((r) => r.path === path);

      const component = (await route.loadComponent()) as Type<unknown>;

      expect(component.name).toContain(componentName);
    });
  });
});
