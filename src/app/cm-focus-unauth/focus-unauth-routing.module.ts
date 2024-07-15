import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { FocusUnauthLoginComponent } from 'src/app/cm-app/focus-unauth/component/focus-unauth-login/focus-unauth-login.component';
import { CanDeactivateGuard } from 'src/app/cm-core/guards/canDeactivate.guard';
import { FocusUnauthHomeComponent } from './component/focus-unauth-home/focus-unauth-home.component';
import { FormEntryComponent } from './component/form-entry/form-entry.component';
import { FocusUnauthAuthenticationGuard } from './guard/focus-unauth-authentication-guard';
/**
 * Routes for Focus (Unauthenticated) Module
 */
const routes: Routes = [
  {
    path: '',
    component: FocusUnauthLoginComponent,
  },
  {
    path: 'home',
    component: FocusUnauthHomeComponent,
    canActivate: [FocusUnauthAuthenticationGuard],
  },
  {
    path: 'home/:FormOID',
    component: FocusUnauthHomeComponent,
    canActivate: [FocusUnauthAuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'forms',
    component: FormEntryComponent,
    canActivate: [FocusUnauthAuthenticationGuard],
  },
  {
    path: 'forms/:FormOID',
    component: FormEntryComponent,
    canActivate: [FocusUnauthAuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  // Fallback when no prior route is matched
  { path: '**', redirectTo: 'focus', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FocusUnauthRoutingModule {}
