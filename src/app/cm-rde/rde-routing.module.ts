import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { RdeLoginComponent } from 'src/app/cm-app/rde/component/rde-login/rde-login.component';
import { CanDeactivateGuard } from 'src/app/cm-core/guards/canDeactivate.guard';
import { RdeHomeComponent } from './component/rde-home/rde-home.component';
import { RdeAuthenticationGuard } from './guard/rde-authentication-guard';
/**
 * Routes for RDE Module
 */
const routes: Routes = [
  {
    path: 'login',
    component: RdeLoginComponent,
  },
  {
    path: 'login/:bypass',
    component: RdeLoginComponent,
  },
  {
    path: 'home',
    component: RdeHomeComponent,
    canActivate: [RdeAuthenticationGuard],
  },
  {
    path: 'forms/:FormOID',
    loadComponent: () => import('./component/form-entry/form-entry.component').then((m) => m.FormEntryComponent),
    canActivate: [RdeAuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: '',
    component: RdeLoginComponent,
  },

  // Fallback when no prior route is matched
  { path: '**', redirectTo: 'rde/home', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class RdeRoutingModule {}
