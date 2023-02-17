import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';


const routes: Routes = [
  {
    path: 'viewer/:reportOID',
    loadComponent: () => import('./viewer/reportviewer.component').then(m => m.ReportViewerComponent),
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'designer/:reportOID',
    loadComponent: () => import('./designer/reportdesigner.component').then(m => m.ReportDesignerComponent),
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReportsRoutingModule {}
