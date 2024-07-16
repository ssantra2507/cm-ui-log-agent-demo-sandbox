import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TokenAuthenticationComponent } from '../component/token-authentication/token-authentication.component';

/**
 * Routes for Integration Module
 */
const routes: Routes = [
  {
    path: 'token/:token/:usercode',
    component: TokenAuthenticationComponent,
    pathMatch: 'full',
  },
];
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class IntegrationRoutingModule {}
