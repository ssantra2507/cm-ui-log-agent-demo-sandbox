import { NgModule } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MicrobiologyRoutingModule } from './cm-microbiology-routing.module';

/**
 * Thin lazy-loading boundary for the Microbiology feature.
 * All feature components are standalone; this module only wires up
 * the child routes and the CMValidators provider they depend on.
 */
@NgModule({
  imports: [MicrobiologyRoutingModule],
  providers: [CMValidators],
})
export class CmMicrobiologyModule {}
