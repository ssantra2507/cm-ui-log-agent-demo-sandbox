import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { HcmMaintenanceComponent } from './hcm-maintenance/hcm-maintenance.component';

export const hcmMaintainenceRoutes: Routes = [
  {
    path: ':FunctionCode',
    component: HcmMaintenanceComponent,
  },
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];

