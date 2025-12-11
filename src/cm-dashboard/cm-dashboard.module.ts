import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DashboardRoutingModule } from './cm-dashboard-routing.module';

/**
 * Module for .Net Application integration.
 */
@NgModule({
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  declarations: [],
  imports: [CommonModule, DashboardRoutingModule],
})
export class CmDashboardModule {}
