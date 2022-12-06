import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgxSpinnerModule } from 'ngx-spinner';
import { cmFormDefinitionRoutingModule } from './cm-form-definition-routing.module';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';
import { DescriptionTabComponent } from './form-definition/description-tab/description-tab.component';


@NgModule({
  declarations: [
    FormDefinitionComponent,
    DescriptionTabComponent
  ],
  imports: [
    CommonModule,
    cmFormDefinitionRoutingModule,
    ReactiveFormsModule,
    CmCoreModule,
    NgxSpinnerModule
  ]
})
export class cmFormDefinitionModule { }
