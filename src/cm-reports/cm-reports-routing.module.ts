import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { ReportDesignerComponent } from './designer/reportdesigner.component';
import { ReportViewerComponent } from './viewer/reportviewer.component';

const routes: Routes = [
  {
    path: 'viewer/:reportOID',
    component: ReportViewerComponent,
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
  {
    path: 'designer/:reportOID',
    component: ReportDesignerComponent,
    canActivate: [AuthenticationGuard],
    canDeactivate: [CanDeactivateGuard],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ReportsRoutingModule {}
