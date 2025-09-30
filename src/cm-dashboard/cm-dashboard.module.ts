import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxDashboardControlModule } from 'devexpress-dashboard-angular';
import { GridsterModule } from 'angular-gridster2';
import { DxChartModule, DxPieChartModule, DxPolarChartModule } from 'devextreme-angular';
import { DashboardRoutingModule } from './cm-dashboard-routing.module';

/**
 * Module for .Net Application integration.
 */
@NgModule({
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  declarations: [],
  imports: [
    CommonModule,
    DashboardRoutingModule,
    DxDashboardControlModule,
    GridsterModule,
    DxChartModule,
    DxPolarChartModule,
    DxPieChartModule,
  ],
})
export class CmDashboardModule {}
