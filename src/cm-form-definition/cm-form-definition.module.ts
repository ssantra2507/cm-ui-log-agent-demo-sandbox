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
import { SubTabsComponent } from './form-definition/sub-tabs/sub-tabs.component';
import { InstructionsTabComponent } from './form-definition/instructions-tab/instructions-tab.component';
import { PromptTabComponent } from './form-definition/prompt-tab/prompt-tab.component';
import { LayoutTabComponent } from './form-definition/layout-tab/layout-tab.component';
import { DynamicSubTabComponent } from './form-definition/dynamic-sub-tab/dynamic-sub-tab.component';

@NgModule({
  declarations: [
    FormDefinitionComponent,
    DescriptionTabComponent,
    FieldsTabComponent,
    RulesTabComponent,
    FormsTabComponent,
    SubTabsComponent,
    InstructionsTabComponent,
    PromptTabComponent,
    LayoutTabComponent,
    DynamicSubTabComponent,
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
