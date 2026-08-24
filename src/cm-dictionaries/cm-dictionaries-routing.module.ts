import { Routes } from '@angular/router';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';

export const dictionariesRoutes: Routes = [
  {
    // CPMS Mapping (Comparative Database Dictionary)
    path: 'cpms-mapping/:FunctionCode',
    loadComponent: () => import('./cpms-mapping/cpms-mapping.component').then(m => m.CpmsMappingComponent),
    canDeactivate: [CanDeactivateGuard],
  },
  // Add other dictionary routes here as they are migrated
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
