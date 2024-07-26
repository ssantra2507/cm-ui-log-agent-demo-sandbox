import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { LoginComponent } from 'src/cm-app/app/login/login.component';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FormPreviewComponent } from './component/form-preview/form-preview.component';
import { FormPreviewAuthenticationGuard } from './guard/form-preview-authentication-guard';
/**
 * Routes for Form Preview Module
 */
const routes: Routes = [
  {
    path: '',
    component: LoginComponent,
  },
  {
    path: 'form',
    component: FormPreviewComponent,
    canActivate: [FormPreviewAuthenticationGuard],
  },
  {
    path: 'form/:FormOID',
    component: FormPreviewComponent,
    canActivate: [FormPreviewAuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  // Fallback when no prior route is matched
  { path: '**', redirectTo: 'login', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FormPreviewRoutingModule {}
