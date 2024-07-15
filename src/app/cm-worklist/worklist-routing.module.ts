import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { PendingChangesGuard } from 'src/app/cm-core/guards/pendingChangesDeactivate.guard';
import { FeatureAccessGuard } from 'src/app/cm-core/guards/featureAccess.guard';

const routes: Routes = [
  {
    path: ':ItemIndex',
    loadComponent: () => import('./containers/worklist/worklist.component').then((m) => m.WorklistComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [PendingChangesGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    path: '',
    loadComponent: () => import('./containers/worklist/worklist.component').then((m) => m.WorklistComponent),
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [PendingChangesGuard],
    runGuardsAndResolvers: 'always',
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class WorklistRoutingModule {}
