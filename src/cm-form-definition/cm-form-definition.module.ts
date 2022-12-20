import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CheckboxModule } from 'primeng/checkbox';
import { TableModule } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { cmFormDefinitionRoutingModule } from './cm-form-definition-routing.module';
import { DescriptionTabComponent } from './form-definition/description-tab/description-tab.component';
import { FieldsTabComponent } from './form-definition/fields-tab/fields-tab.component';
import { FormDefinitionComponent } from './form-definition/formdefinition/form-definition.component';
import { FormsTabComponent } from './form-definition/forms-tab/forms-tab.component';
import { RulesTabComponent } from './form-definition/rules-tab/rules-tab.component';
import { QualifyingCriteriaTabComponent } from './form-definition/qualifying-criteria-tab/qualifying-criteria-tab.component';
import { SaveOptionTabComponent } from './form-definition/save-option-tab/save-option-tab.component';

@NgModule({
  declarations: [
    FormDefinitionComponent,
    DescriptionTabComponent,
    FieldsTabComponent,
    RulesTabComponent,
    FormsTabComponent,
    QualifyingCriteriaTabComponent,
    SaveOptionTabComponent,
  ],
  imports: [
    CommonModule,
    cmFormDefinitionRoutingModule,
    ReactiveFormsModule,
    CmCoreModule,
    TableModule,
    CheckboxModule,
    NgxSpinnerModule,
    TabsModule.forRoot(),
    TooltipModule.forRoot(),
  ],
})
export class cmFormDefinitionModule {}
