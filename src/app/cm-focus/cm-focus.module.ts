import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { NgxSpinnerModule } from 'ngx-spinner';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/app/cm-core/public_api';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FocusEntryComponent } from './focus-entry/focus-entry.component';
import { FocusRoutingModule } from './cm-focus-routing.module';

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
  ],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmFocusModule {}
