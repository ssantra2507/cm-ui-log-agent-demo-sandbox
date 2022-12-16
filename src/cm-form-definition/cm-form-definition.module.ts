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
import { SubTabsContentComponent } from './form-definition/sub-tabs-content/sub-tabs-content.component';

@NgModule({
  declarations: [
    FormDefinitionComponent,
    DescriptionTabComponent,
    FieldsTabComponent,
    RulesTabComponent,
    FormsTabComponent,
    SubTabsComponent,
    SubTabsContentComponent,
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
