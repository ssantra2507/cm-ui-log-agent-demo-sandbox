import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { DashboardBuilderComponent } from './builder/builder.component';

const routes: Routes = [
  {
    path: ':FunctionCode',
    component: DashboardBuilderComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  // Fallback when no prior route is matched
  { path: '**', redirectTo: '/home', pathMatch: 'full' },
];
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DashboardRoutingModule {}
