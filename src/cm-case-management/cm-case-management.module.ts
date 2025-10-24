import { RouteReuseStrategy } from '@angular/router';
import { NgbModule } from '@ng-bootstrap/ng-bootstrap';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { AppRouteReuseStrategy } from './concurrent-review-entry/concurrent-review-entry.component';
import { HCMRoutingModule } from './cm-case-management-routing.module';

/** Hospital Case Management Module used for the items in the Hospital Case Management menu in the application. */
@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    NgbModule,
    HCMRoutingModule,
    GenerateDocumentsComponent,
    FormsModule,
    ReactiveFormsModule,
    SymplFormBindingModule,
    SymplBindingModule,
    TypeaheadModule.forRoot(),
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    NgxSpinnerModule,
  ],
  providers: [CMValidators, { provide: RouteReuseStrategy, useClass: AppRouteReuseStrategy }],
  exports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})

/** Hospital Case Management Module class declaration */
export class CmHCMModule {}
