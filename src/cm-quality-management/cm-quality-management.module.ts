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
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { FormFooterComponent } from 'src/cm-core/layout/form-footer/form-footer.component';
import { QualityManagementRoutingModule } from './cm-quality-management-routing.module';
import { NeonatalComponent } from './neonatal/neonatal.component';
import { GeneralComponent } from './quality-management/general/general.component';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { ProcessComentsComponent } from './quality-review/process-comments/process-comments.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { SummaryActionsComponent } from './quality-review/summary-actions/summary-actions.component';
import { ObstetricsComponent } from './obstetrics/obstetrics.component';
import { GeneralComponent as ObstetricsGeneralComponent } from './obstetrics/general/general.component';
import { NewbornGridComponent } from './obstetrics/newborn-grid/newborn-grid.component';
import { SurgeryComponent } from './surgery/surgery.component';
import { GeneralTabComponent as SurgeryGeneralTabComponent } from './surgery/general-tab/general-tab.component';
import { TimesTabComponent as SurgeryTimesTabComponent } from './surgery/times-tab/times-tab.component';
import { StaffTabComponent as SurgeryStaffTabComponent } from './surgery/staff-tab/staff-tab.component';
import { ProcedureGridComponent as SurgeryProcedureGridComponent } from './surgery/procedure-grid/procedure-grid.component';
import { StaffGridComponent as SurgeryStaffGridComponent } from './surgery/staff-grid/staff-grid.component';
import { InterqualReviewComponent } from './quality-management/interqual/interqual-review.component';

/** Quality Management Module used for the items in the Encounter menu in the application. */
@NgModule({
  declarations: [
    QualityManagementComponent,
    GeneralComponent,
    QualityReviewComponent,
    ProcessComentsComponent,
    SummaryActionsComponent,
    ObstetricsComponent,
    ObstetricsGeneralComponent,
    NewbornGridComponent,
    SurgeryComponent,
    SurgeryGeneralTabComponent,
    SurgeryTimesTabComponent,
    SurgeryStaffTabComponent,
    SurgeryProcedureGridComponent,
    SurgeryStaffGridComponent,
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
    GenerateDocumentsComponent,
    // AlloyFormsModule provides the sympl-* form controls (CF-003); GridComponent (cm-app-grid) is the
    // shared editable p-table used by the Surgery procedure/staff grids.
    AlloyFormsModule,
    GridComponent,
    // Shared form chrome (title/tools bar + footer action band) — new modules use these instead of a
    // per-module header/footer copy.
    FormHeaderComponent,
    FormFooterComponent,
    InterqualReviewComponent,
  ],
  providers: [CMValidators],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Encounter Module class declaration */
export class CmQualityManagementModule {}
