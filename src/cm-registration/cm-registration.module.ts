import { NgModule } from '@angular/core';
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
import { RGOtherNamesComponent } from './patient-registration/other-names/other-names.component';
import { RGInsuranceComponent } from './patient-registration/insurance/insurance.component';
import { RGContactsComponent } from './patient-registration/contacts/contacts.component';
import { RGWorkComponent } from './patient-registration/work/work.component';
import { RGHomeComponent } from './patient-registration/home/home.component';
import { RGPhysiciansDirectivesComponent } from './patient-registration/physicians-directives/physicians-directives.component';
import { RGDemographicsComponent } from './patient-registration/demographics/demographics.component';
import { RegistrationRoutingModule } from './registration-routing.module';
import { RegistrationComponent } from './patient-registration/registration.component';
import { MemberRelationsComponent } from './member-relations/member-relation.component';
import { MemberRelationsAttributionComponent } from './member-relations/attribution/attribution.component';
import { MemberRelationsGeneralComponent } from './member-relations/general/general.component';

import { MemberRelationsAgencyReferralsComponent } from './member-relations/agency-referrals/agency-referrals.component';
import { MemberRelationsProviderReferralsComponent } from './member-relations/provider-referrals/provider-referrals.component';
import { MemberRelationsDepartmentReferralsComponent } from './member-relations/department-referrals/department-referrals.component';
import { AuthorizationComponent } from './patient-authorization/authorization.component';
import { AuthorizationGeneralComponent } from './patient-authorization/general/general.component';
import { AuthorizationServicesComponent } from './patient-authorization/services/services.component';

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
    MemberRelationsAttributionComponent,
    MemberRelationsGeneralComponent,
    MemberRelationsAgencyReferralsComponent,
    MemberRelationsProviderReferralsComponent,
    MemberRelationsDepartmentReferralsComponent,
    AuthorizationComponent,
    AuthorizationGeneralComponent,
    AuthorizationServicesComponent,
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
  ],
  providers: [CMValidators, Utilities],
  exports: [RegistrationComponent, MemberRelationsComponent, AuthorizationComponent],
})
export class CmRegistrationModule {}
