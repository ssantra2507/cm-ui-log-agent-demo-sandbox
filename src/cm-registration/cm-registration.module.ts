import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { CmCoreModule } from 'src/cm-core/public_api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { NgxSpinnerModule } from 'ngx-spinner';
import { NgSelectModule } from '@ng-select/ng-select';
import { GenerateDocumentsComponent } from 'src/cm-app/app/ui/generate-documents/generate-documents.component';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { RGOtherNamesComponent } from './patient-registration/other-names/other-names.component';
import { RGInsuranceComponent } from './patient-registration/insurance/insurance.component';
import { RGContactsComponent } from './patient-registration/contacts/contacts.component';
import { RGWorkComponent } from './patient-registration/work/work.component';
import { RGHomeComponent } from './patient-registration/home/home.component';
import { RGPhysiciansDirectivesComponent } from './patient-registration/physicians-directives/physicians-directives.component';
import { RGDemographicsComponent } from './patient-registration/demographics/demographics.component';
import { RegistrationRoutingModule } from './registration-routing.module';
import { RegistrationComponent } from './patient-registration/registration.component';
import { MemberRelationsComponent } from './member-relations/member-relations.component';
import { MemberRelationsGeneralComponent } from './member-relations/general/general.component';
import { MemberRelationsDeptReferralsComponent } from './member-relations/referrals/dept-referrals.component';

@NgModule({
  declarations: [
    RegistrationComponent,
    RGDemographicsComponent,
    RGPhysiciansDirectivesComponent,
    RGHomeComponent,
    RGWorkComponent,
    RGContactsComponent,
    RGInsuranceComponent,
    RGOtherNamesComponent,
    MemberRelationsComponent,
    MemberRelationsGeneralComponent,
  ],
  imports: [
    RegistrationRoutingModule,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TypeaheadModule.forRoot(),
    BsDatepickerModule.forRoot(),
    TooltipModule.forRoot(),
    CmCoreModule,
    TabsModule.forRoot(),
    NgxSpinnerModule,
    NgSelectModule,
    GenerateDocumentsComponent,
    // sympl-check-box on the Member Relations General tab binds via formControlName, which needs the Alloy
    // ControlValueAccessor directives - without this the value silently never round-trips (CF-003).
    AlloyFormsModule,
    // Standalone - the Department Referrals tab (cm-app-grid).
    MemberRelationsDeptReferralsComponent,
  ],
  providers: [CMValidators, Utilities],
  exports: [RegistrationComponent, MemberRelationsComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CmRegistrationModule {}
