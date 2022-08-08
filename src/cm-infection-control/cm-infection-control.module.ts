import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CmInfectionControlRoutingModule } from './cm-infection-control-routing.module';
import { InfectionControlComponent } from './infection-control/infection-control.component';
import { GeneralComponent } from './infection-control/general/general.component';
import { CommonComponent } from './infection-control/common/common.component';
import { PhysicianComponent } from './infection-control/physician/physician.component';
import { OrganismsComponent } from './infection-control/organisms/organisms.component';
import { PriorConditionsComponent } from './infection-control/prior-conditions/prior-conditions.component';
import { ICMicrobiologyComponent } from './infection-control/microbiology/microbiology.component';
import { MicrobiologyComponent } from './microbiology/microbiology.component';
import { MicrobiologyGeneralComponent } from './microbiology/general/general.component';
import { MicrobiologyOrganismsComponent } from './microbiology/organisms/organisms.component';
import { MicrobiologyInterfaceComponent } from './microbiology/Interface/interface.component';

@NgModule({
  declarations: [
    InfectionControlComponent,
    GeneralComponent,
    CommonComponent,
    PhysicianComponent,
    OrganismsComponent,
    PriorConditionsComponent,
    ICMicrobiologyComponent,
    MicrobiologyComponent,
    MicrobiologyGeneralComponent,
    MicrobiologyOrganismsComponent,
    MicrobiologyInterfaceComponent,
  ],
  imports: [
    CommonModule,
    CmInfectionControlRoutingModule,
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
export class CmInfectionControlModule {}
