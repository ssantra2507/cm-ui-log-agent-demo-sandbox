import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CMValidators } from 'src/cm-core/classes/validators';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HCMConcurrentReviewComponent } from './concurrent-review/concurrent-review.component';
import { HCMRoutingModule } from './cm-case-management-routing.module';
import { HCMConcurrentReviewGeneralComponent } from './concurrent-review/general/general.component';
import { HCMConcurrentReviewPayerComponent } from './concurrent-review/payer/payers.component';
import { HCMConcurrentReviewReferralComponent } from './concurrent-review/referral/referral.component';

/** Hospital Case Management Module used for the items in the Hospital Case Management menu in the application. */
@NgModule({
  declarations: [
    HCMConcurrentReviewComponent,
    HCMConcurrentReviewGeneralComponent,
    HCMConcurrentReviewPayerComponent,
    HCMConcurrentReviewReferralComponent,
  ],
  imports: [
    CommonModule,
    HCMRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    TypeaheadModule.forRoot(),
    TabsModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    NgxSpinnerModule,
  ],
  providers: [CMValidators],
  exports: [],
})

/** Hospital Case Management Module class declaration */
export class CmHCMModule {}
