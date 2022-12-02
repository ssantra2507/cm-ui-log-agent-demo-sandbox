import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { NgxSpinnerModule } from 'ngx-spinner';
import { cmFormDefinitionRoutingModule } from './cm-form-definition-routing.module';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';

@NgModule({
  declarations: [
    FormDefinitionComponent
  ],
  imports: [
    CommonModule,
    cmFormDefinitionRoutingModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    TabsModule.forRoot(),
  ]
})
export class cmFormDefinitionModule { }
