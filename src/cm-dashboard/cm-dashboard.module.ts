import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SymplBindingModule } from '@symplr-ux/alloy-ng';
import { DxDashboardControlModule } from 'devexpress-dashboard-angular';
import { DashboardRoutingModule } from './cm-dashboard-routing.module';

/**
 * Module for .Net Application integration.
 */
@NgModule({
  imports: [CommonModule, DashboardRoutingModule, DxDashboardControlModule, SymplBindingModule],
})
export class CmDashboardModule {}
