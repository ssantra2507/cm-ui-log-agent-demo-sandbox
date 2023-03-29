import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Authorization } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  selector: 'cm-authorization-services',
  templateUrl: './services.component.html',
  styleUrls: ['./services.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthorizationServicesComponent extends MidasTabPushComponent<Authorization> {
  /** Authorization Service dictionary array. */
  @Input() authorizationServiceDataDict: DictLookupAndLookupResults;
  /** Service Type dictionary array. */
  @Input() typeOfServiceDataDict: DictLookupAndLookupResults;
  /** Authorization Service grid template. */
  @Input() authorizationServicesTemplate;

  /** reusable class from utils */
  public dictionaryDropdownLeftAlignment = Utilities.dictionaryDropdownLeftAlignment;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('AuthorizationServices', 3);
  }
}
