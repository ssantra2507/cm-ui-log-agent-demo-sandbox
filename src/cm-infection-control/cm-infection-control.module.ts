import { NgModule, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { InfectionControlRoutingModule } from './cm-infection-control-routing.module';
import { InfectionResultEntryComponent } from './infection-result-entry/infection-result-entry.component';
import { SelectionGridComponent } from './infection-result-entry/selection-grid/selection-grid.component';
import { GeneralTabComponent } from './infection-result-entry/general-tab/general-tab.component';
import { OrganismsTabComponent } from './infection-result-entry/organisms-tab/organisms-tab.component';
import { InterfaceTabComponent } from './infection-result-entry/interface-tab/interface-tab.component';
import { ResponsesTabComponent } from './infection-result-entry/responses-tab/responses-tab.component';
import { CommentsTabComponent } from './infection-result-entry/comments-tab/comments-tab.component';

@NgModule({
  declarations: [
    InfectionResultEntryComponent,
    SelectionGridComponent,
    GeneralTabComponent,
    OrganismsTabComponent,
    InterfaceTabComponent,
    ResponsesTabComponent,
    CommentsTabComponent,
  ],
  imports: [
    CommonModule,
    InfectionControlRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    TabsModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    NgxSpinnerModule,
    TableModule,
    GenerateDocumentsComponent,
  ],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmInfectionControlModule {}
