import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ListboxModule } from 'primeng/listbox';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { FocusUnauthTimeoutComponent } from './component/focus-unauth-timeout/focus-unauth-timeout.component';
import { FormEntryComponent } from './component/form-entry/form-entry.component';
import { FocusUnauthSelectPatientComponent } from './component/focus-unauth-select-patient/focus-unauth-select-patient.component';
import { FocusUnauthSelectEncounterComponent } from './component/focus-unauth-select-encounter/focus-unauth-select-encounter.component';
import { FocusUnauthRoutingModule } from './focus-unauth-routing.module';
import { FocusUnauthHomeComponent } from './component/focus-unauth-home/focus-unauth-home.component';
/**
 * Ng module
 */
@NgModule({
  declarations: [
    FocusUnauthHomeComponent,
    FocusUnauthTimeoutComponent,
    FormEntryComponent,
    FocusUnauthSelectPatientComponent,
    FocusUnauthSelectEncounterComponent,
  ],
  imports: [
    FocusUnauthRoutingModule,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CmCoreModule,
    ListboxModule,
    TooltipModule.forRoot(),
    TableModule,
    DropdownModule,
  ],
  exports: [FocusUnauthHomeComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators, Utilities],
})
export class CmFocusUnauthModule {}
