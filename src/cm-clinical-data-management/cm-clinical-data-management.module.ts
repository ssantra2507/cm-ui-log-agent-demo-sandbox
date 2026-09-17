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
import { ClinicalDataManagementRoutingModule } from './cm-clinical-data-management-routing.module';
import { BloodBankComponent } from './blood-bank/blood-bank.component';
import { GeneralTabComponent } from './blood-bank/general-tab/general-tab.component';
import { AbstractActionsTabComponent } from './blood-bank/abstract-actions-tab/abstract-actions-tab.component';
import { ComponentCriteriaComponent } from './blood-bank/component-criteria/component-criteria.component';
import { CriticalCareComponent } from './critical-care/critical-care.component';
// Aliased: this module already imports Blood Bank's GeneralTabComponent under that name.
import { GeneralTabComponent as CriticalCareGeneralTabComponent } from './critical-care/general-tab/general-tab.component';
import { ConsultantsTabComponent } from './critical-care/consultants-tab/consultants-tab.component';
import { SupportMonitorsTabComponent } from './critical-care/support-monitors-tab/support-monitors-tab.component';
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';
import { DrugTherapyGeneralComponent } from './drug-therapy/general/drug-therapy-general.component';

/** Clinical Data Management Module used for the items in the Clinical Data Management menu in the application. */
@NgModule({
  declarations: [DrugTherapyComponent, DrugTherapyGeneralComponent],
  imports: [
    CommonModule,
    GenerateDocumentsComponent,
    ClinicalDataManagementRoutingModule,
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
    AlloyFormsModule,
    GridComponent,
    // Blood Bank feature — standalone components, imported (not declared) like GridComponent above.
    BloodBankComponent,
    GeneralTabComponent,
    AbstractActionsTabComponent,
    ComponentCriteriaComponent,
    // Critical Care feature — all four standalone, so they carry their own `imports` arrays and belong in
    // `imports` here, never `declarations` (a standalone component in declarations is NG6008).
    CriticalCareComponent,
    CriticalCareGeneralTabComponent,
    ConsultantsTabComponent,
    SupportMonitorsTabComponent,
  ],
  providers: [CMValidators],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Clinical Data Management Module class declaration */
export class CmClinicalDataManagementModule {}
