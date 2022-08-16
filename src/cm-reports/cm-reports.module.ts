import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { DxReportDesignerModule, DxReportViewerModule } from 'devexpress-reporting-angular';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule } from 'ngx-spinner';
import { ListboxModule } from 'primeng/listbox';
import { CmCoreModule } from 'src/cm-core/public_api';
import { ReportsRoutingModule } from './cm-reports-routing.module';
import { ReportDefinitionComponent } from './definition/report-definition.component';
import { ReportCriteriaComponent } from './criteria/report-criteria.component';
import { ReportDesignerComponent } from './designer/reportdesigner.component';
import { ReportSelectComponent } from './select/reportselect.component';
import { ReportViewerComponent } from './viewer/reportviewer.component';

@NgModule({
  declarations: [
    ReportViewerComponent,
    ReportSelectComponent,
    ReportDesignerComponent,
    ReportDefinitionComponent,
    ReportCriteriaComponent,
  ],
  imports: [
    CommonModule,
    DxReportViewerModule,
    DxReportDesignerModule,
    FormsModule,
    ReactiveFormsModule,
    ReportsRoutingModule,
    NgxSpinnerModule,
    ListboxModule,
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
  ],
  exports: [],
})
export class CmReportsModule {}
