import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DischargeComponent } from './discharge/discharge.component';
import { EncounterComponent } from './encounter/encounter.component';
import { EncounterRoutingModule } from './cm-encounter-routing.module';
import { EncounterGeneralComponent } from './encounter/general/general.component';
import { MedicalComponent } from './encounter/medical/medical.component';
import { CMEncounterOtherComponent } from './encounter/other/other.component';
import { CMEncounterDiagnosisComponent } from './encounter/diagnosis/diagnosis.component';
import { DischargeGeneralComponent } from './discharge/general/general.component';
import { DischargeProceduresComponent } from './discharge/procedures/procedures.component';
import { DischargeChangesComponent } from './discharge/changes/changes.component';
import { DischargeSeverityComponent } from './discharge/severity/severity.component';
import { HistoryComponent } from './encounter/history/history.component';
import { ProceduresDrgsComponent } from './encounter/procedures-drgs/procedures-drgs.component';
import { FooterComponent } from './encounter/footer/footer.component';

/** Encounter Module used for the items in the Encounter menu in the application. */
@NgModule({
  declarations: [
    DischargeComponent,
    EncounterComponent,
    EncounterGeneralComponent,
    MedicalComponent,
    CMEncounterOtherComponent,
    CMEncounterDiagnosisComponent,
    DischargeGeneralComponent,
    DischargeProceduresComponent,
    DischargeChangesComponent,
    DischargeSeverityComponent,
    HistoryComponent,
    ProceduresDrgsComponent,
  ],
  imports: [
    CommonModule,
    EncounterRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    TypeaheadModule.forRoot(),
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    NgxSpinnerModule,
    FooterComponent,
  ],
  providers: [CMValidators],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Encounter Module class declaration */
export class CmEncounterModule {}
