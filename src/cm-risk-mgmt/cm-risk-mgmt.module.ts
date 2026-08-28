import { NgModule, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RiskMgmtHeaderComponent } from './header/header.component';
import { PatientRelationsComponent } from './patient-relations/patient-relations.component';
import { PatientRelationsGeneralComponent } from './patient-relations/general/general.component';
import { GeneralComponent } from './risk-event/general/general.component';
import { RiskEventComponent } from './risk-event/risk-event.component';
import { RiskMgmtRoutingModule } from './risk-mgmt-routing.module';
import { ClaimsMgmtComponent } from './claims-mgmt/claims-mgmt.component';

@NgModule({
  declarations: [
    RiskEventComponent,
    GeneralComponent,
    PatientRelationsComponent,
    PatientRelationsGeneralComponent,
  ],
  imports: [
    CommonModule,
    RiskMgmtRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    TypeaheadModule.forRoot(),
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    NgxSpinnerModule,
    GenerateDocumentsComponent,
    RiskMgmtHeaderComponent,
    ClaimsMgmtComponent,
  ],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmRiskMgmtModule {}
