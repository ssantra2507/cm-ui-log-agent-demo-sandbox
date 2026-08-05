import { NgModule } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { InfectionControlRoutingModule } from './cm-infection-control-routing.module';

/**
 * Thin lazy-loading boundary for the Infection Control feature.
 * All feature components are standalone; this module only wires up
 * the child routes and the CMValidators provider they depend on.
 */
@NgModule({
  imports: [InfectionControlRoutingModule],
  providers: [CMValidators],
})
export class CmInfectionControlModule {}
