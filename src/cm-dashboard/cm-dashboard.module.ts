import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardRoutingModule } from './cm-dashboard-routing.module';
import { DashboardBuilderComponent } from './builder/builder.component';

/**
 * Module for .Net Application integration.
 */
@NgModule({
  declarations: [DashboardBuilderComponent],
  imports: [CommonModule, DashboardRoutingModule],
  exports: [DashboardBuilderComponent],
})
export class CmDashboardModule {}
