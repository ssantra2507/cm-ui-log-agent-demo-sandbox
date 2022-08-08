import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { PendingChangesGuard } from 'src/cm-core/guards/pendingChangesDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { WorklistComponent } from './containers/worklist/worklist.component';

const routes: Routes = [
  {
    path: ':ItemIndex',
    component: WorklistComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [PendingChangesGuard],
    runGuardsAndResolvers: 'pathParamsChange',
  },
  {
    path: '',
    component: WorklistComponent,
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
