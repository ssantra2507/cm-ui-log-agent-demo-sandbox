import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmHcmMaintenanceRoutingModule } from './cm-hcm-maintenance-routing.module';

@NgModule({
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  declarations: [],
  imports: [CommonModule, CmHcmMaintenanceRoutingModule],
})
export class CmHcmMaintenanceModule {}
