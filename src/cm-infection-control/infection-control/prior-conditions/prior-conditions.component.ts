import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-infection-control-prior-conditions',
  templateUrl: './prior-conditions.component.html',
  styleUrls: ['./prior-conditions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorConditionsComponent extends MidasTabPushComponent<InfectionControl> {
  /** riskfactors dictionary array. */
  @Input() riskFactorsDataDict: DictLookupAndLookupResults;
  /** riskfactors grid Template */
  @Input() riskFactorsTemplate;
  /** diagnostics dictionary array. */
  @Input() diagnosticsDataDict: DictLookupAndLookupResults;
  /** diagnostics grid Template */
  @Input() diagnosticsTemplate;
  /** implants dictionary array. */
  @Input() implantsDataDict: DictLookupAndLookupResults;
  /** implants grid Template */
  @Input() implantsTemplate;
  /** preopAntimicrobials dictionary array. */
  @Input() preopAntimicrobialsDataDict: DictLookupAndLookupResults;
  @Input() preopAntimicrobialsRouteDataDict: DictLookupAndLookupResults;
  /** preopAntimicrobials grid Template */
  @Input() preopAntimicrobialsTemplate;
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
    this.initialNumOfRows.set('RiskFactors', 3);
    this.initialNumOfRows.set('Diagnostics', 3);
    this.initialNumOfRows.set('Implants', 3);
    this.initialNumOfRows.set('PreopAntimicrobials', 3);
  }
}
