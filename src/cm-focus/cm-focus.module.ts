import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { NgxSpinnerModule } from 'ngx-spinner';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/cm-core/public_api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { FocusEntryComponent } from './focus-entry/focus-entry.component';
import { FocusRoutingModule } from './cm-focus-routing.module';
import { FocusSearchComponent } from './focus-search/focus-search.component';
import { FocusStudyLandingComponent } from './focus-study-landing/focus-study-landing.component';

@NgModule({
  declarations: [FocusEntryComponent],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    FocusRoutingModule,
    NgxSpinnerModule,
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    FocusSearchComponent,
    FocusStudyLandingComponent,
    GenerateDocumentsComponent,
  ],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmFocusModule {}
