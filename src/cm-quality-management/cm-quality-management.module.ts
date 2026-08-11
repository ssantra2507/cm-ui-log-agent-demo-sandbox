import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgSelectModule } from '@ng-select/ng-select';
import { NgxDatatableModule } from '@swimlane/ngx-datatable';
import { TableModule } from 'primeng/table';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { ReportQuickMenuComponent } from 'src/cm-app/app/ui/report-quick-menu/report-quick-menu.component';
import { QualityManagementRoutingModule } from './cm-quality-management-routing.module';
import { NeonatalComponent } from './neonatal/neonatal.component';
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';
import { DrugTherapyGeneralComponent } from './drug-therapy/general/drug-therapy-general.component';
import { GeneralComponent } from './quality-management/general/general.component';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { ProcessComentsComponent } from './quality-review/process-comments/process-comments.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { SummaryActionsComponent } from './quality-review/summary-actions/summary-actions.component';
import { ObstetricsComponent } from './obstetrics/obstetrics.component';
import { GeneralComponent as ObstetricsGeneralComponent } from './obstetrics/general/general.component';
import { NewbornGridComponent } from './obstetrics/newborn-grid/newborn-grid.component';

/** Quality Management Module used for the items in the Encounter menu in the application. */
@NgModule({
  declarations: [
    QualityManagementComponent,
    GeneralComponent,
    DrugTherapyComponent,
    DrugTherapyGeneralComponent,
    QualityReviewComponent,
    ProcessComentsComponent,
    SummaryActionsComponent,
    ObstetricsComponent,
    ObstetricsGeneralComponent,
    NewbornGridComponent,
  ],
  imports: [
    CommonModule,
    GenerateDocumentsComponent,
    QualityManagementRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    TypeaheadModule.forRoot(),
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    NgxSpinnerModule,
    NgSelectModule,
    NgxDatatableModule,
    TableModule,
    GenerateDocumentsComponent,
    ReportQuickMenuComponent,
    // NeonatalComponent is standalone, so it is imported rather than declared.
    NeonatalComponent,
    GenerateDocumentsComponent
  ],
  providers: [CMValidators],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Encounter Module class declaration */
export class CmQualityManagementModule {}
