import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthenticationGuard } from 'src/app/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/app/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/app/cm-core/guards/featureAccess.guard';
import { PtExplorerComponent } from './containers/pt-explorer/pt-explorer.component';

const routes: Routes = [
  {
    path: ':FunctionCode/:patientOID/:encounterOID',
    component: PtExplorerComponent,
    canActivate: [AuthenticationGuard, FeatureAccessGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: '',
    component: PtExplorerComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CmPtExplorerRoutingModule {}
