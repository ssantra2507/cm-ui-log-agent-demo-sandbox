import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DesktopIconService } from './service/desktop-icon.service';
import { IntegrationRoutingModule } from './integration-routing/integration-routing.module';
import { TokenAuthenticationComponent } from './component/token-authentication/token-authentication.component';

/**
 * Module for .Net Application integration.
 */
@NgModule({
  declarations: [TokenAuthenticationComponent],
  imports: [CommonModule, IntegrationRoutingModule, TooltipModule],
  providers: [DesktopIconService],
  exports: [TokenAuthenticationComponent],
})
export class CmIntegrationModule {}
