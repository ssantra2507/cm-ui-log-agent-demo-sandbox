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
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TableModule } from 'primeng/table';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { QualityManagementRoutingModule } from './cm-quality-management-routing.module';
import { GeneralComponent } from './quality-management/general/general.component';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { ProcessComentsComponent } from './quality-review/process-comments/process-comments.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { SummaryActionsComponent } from './quality-review/summary-actions/summary-actions.component';
import { BloodBankComponent } from './blood-bank/blood-bank.component';
import { GeneralTabComponent } from './blood-bank/general-tab/general-tab.component';
import { AbstractActionsTabComponent } from './blood-bank/abstract-actions-tab/abstract-actions-tab.component';
import { ComponentCriteriaComponent } from './blood-bank/component-criteria/component-criteria.component';

/** Quality Management Module used for the items in the Encounter menu in the application. */
@NgModule({
  declarations: [
    QualityManagementComponent,
    GeneralComponent,
    QualityReviewComponent,
    ProcessComentsComponent,
    SummaryActionsComponent,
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
    AlloyFormsModule,
    GridComponent,
    // Blood Bank feature — standalone components, imported (not declared) like GridComponent above.
    BloodBankComponent,
    GeneralTabComponent,
    AbstractActionsTabComponent,
    ComponentCriteriaComponent,
  ],
  providers: [CMValidators],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Encounter Module class declaration */
export class CmQualityManagementModule {}
