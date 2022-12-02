import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TableModule } from 'primeng/table';
import { CheckboxModule } from 'primeng/checkbox';
import { NgxSpinnerModule } from 'ngx-spinner';
import { cmFormDefinitionRoutingModule } from './cm-form-definition-routing.module';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';

@NgModule({
  declarations: [FormDefinitionComponent],
  imports: [
    CommonModule,
    cmFormDefinitionRoutingModule,
    ReactiveFormsModule,
    CmCoreModule,
    TableModule,
    CheckboxModule,
    NgxSpinnerModule,
  ],
})
export class cmFormDefinitionModule {}
