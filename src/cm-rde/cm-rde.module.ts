import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgSelectModule } from '@ng-select/ng-select';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ListboxModule } from 'primeng/listbox';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { RdeEncounterComponentComponent } from './component/rde-encounter-component/rde-encounter-component.component';
import { RdeEmployeeComponentComponent } from './component/rde-employee-component/rde-employee-component.component';
import { FormEntryComponent } from './component/form-entry/form-entry.component';
import { RdeTimeoutComponent } from './component/rde-timeout/rde-timeout.component';
import { RdeRoutingModule } from './rde-routing.module';
import { RdeHomeComponent } from './component/rde-home/rde-home.component';
/**
 * Ng module
 */
@NgModule({
  declarations: [
    RdeHomeComponent,
    RdeEncounterComponentComponent,
    RdeEmployeeComponentComponent,
    FormEntryComponent,
    RdeTimeoutComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    NgSelectModule,
    ReactiveFormsModule,
    RdeRoutingModule,
    CmCoreModule,
    ListboxModule,
    TooltipModule.forRoot(),
    TableModule,
    DropdownModule,
  ],
  exports: [RdeHomeComponent],
  providers: [CMValidators, Utilities],
})
export class CmRdeModule {}
