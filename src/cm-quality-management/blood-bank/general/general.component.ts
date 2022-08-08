import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';

import { BsModalService } from 'ngx-bootstrap/modal';
import { BloodBank } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-blood-bank-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BloodBankGeneralComponent extends MidasTabPushComponent<BloodBank> {
  /** components dictionary array. */
  @Input() componentsDataDict: DictLookupAndLookupResults;
  /** Components grid template. */
  @Input() componentsTemplate;
  /** Order Type dictionary array. */
  @Input() orderTypeDataDict: DictLookupAndLookupResults;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Components', 3);
  }
}
