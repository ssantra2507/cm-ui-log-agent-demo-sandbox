import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TableModule } from 'primeng/table';
import { CheckboxModule } from 'primeng/checkbox';
import { NgxSpinnerModule } from 'ngx-spinner';
import { cmFormDefinitionRoutingModule } from './cm-form-definition-routing.module';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';
import { DescriptionTabComponent } from './form-definition/description-tab/description-tab.component';
import { FieldsTabComponent } from './form-definition/fields-tab/fields-tab.component';
import { RulesTabComponent } from './form-definition/rules-tab/rules-tab.component';
import { FormsTabComponent } from './form-definition/forms-tab/forms-tab.component';

@NgModule({
  declarations: [FormDefinitionComponent,
    DescriptionTabComponent, FieldsTabComponent, RulesTabComponent, FormsTabComponent],
  imports: [
    CommonModule,
    cmFormDefinitionRoutingModule,
    ReactiveFormsModule,
    CmCoreModule,
    TableModule,
    CheckboxModule,
    NgxSpinnerModule,
    TabsModule.forRoot(),
  ],
})
export class cmFormDefinitionModule {}
