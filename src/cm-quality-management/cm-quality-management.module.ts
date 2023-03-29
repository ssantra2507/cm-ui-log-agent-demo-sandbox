import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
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
import { QualityManagementRoutingModule } from './cm-quality-management-routing.module';
import { CriticalCareConsultantsComponent } from './critical-care/consultants/consultants.component';
import { CriticalCareComponent } from './critical-care/critical-care.component';
import { CriticalCareGeneralComponent } from './critical-care/general/general.component';
import { CriticalCareSupportComponent } from './critical-care/support/support.component';
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';
import { DrugTherapyGeneralComponent } from './drug-therapy/general/general.component';
import { GeneralComponent } from './quality-management/general/general.component';
import { QualityManagementComponent } from './quality-management/quality-management.component';
import { ProcessComentsComponent } from './quality-review/process-comments/process-comments.component';
import { QualityReviewComponent } from './quality-review/quality-review.component';
import { SummaryActionsComponent } from './quality-review/summary-actions/summary-actions.component';
import { SurgeryGeneralComponent } from './surgery/general/general.component';
import { SurgeryStaffComponent } from './surgery/staff/staff.component';
import { SurgeryComponent } from './surgery/surgery.component';
import { SurgeryTimesComponent } from './surgery/times/times.component';
import { BloodBankComponent } from './blood-bank/blood-bank.component';
import { BloodBankGeneralComponent } from './blood-bank/general/general.component';
import { BloodBankAbstractActionsComponent } from './blood-bank/abstract-actions/abstract-actions.component';
import { NeonatalGeneralComponent } from './neonatal/general/general.component';
import { NeonatalComponent } from './neonatal/neonatal.component';
import { ObstetricsComponent } from './obstetrics/obstetrics.component';
import { ObstetricsGeneralComponent } from './obstetrics/general/general.component';


/** Quality Management Module used for the items in the Encounter menu in the application. */
@NgModule({
  declarations: [
    QualityManagementComponent,
    GeneralComponent,
    QualityReviewComponent,
    ProcessComentsComponent,
    SummaryActionsComponent,
    DrugTherapyComponent,
    DrugTherapyGeneralComponent,
    CriticalCareComponent,
    CriticalCareGeneralComponent,
    CriticalCareConsultantsComponent,
    CriticalCareSupportComponent,
    SurgeryComponent,
    SurgeryGeneralComponent,
    SurgeryStaffComponent,
    SurgeryTimesComponent,
    BloodBankComponent,
    BloodBankGeneralComponent,
    BloodBankAbstractActionsComponent,
    NeonatalGeneralComponent,
    NeonatalComponent,
    ObstetricsComponent,
    ObstetricsGeneralComponent,
  ],
  imports: [
    CommonModule,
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
    TableModule
  ],
  providers: [CMValidators],
  exports: [],
})

/** Encounter Module class declaration */
export class CmQualityManagementModule {}
