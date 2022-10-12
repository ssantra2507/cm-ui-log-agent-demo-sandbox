import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMConcurrentReview } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-concurrent-review-payers',
  templateUrl: './payers.component.html',
  styleUrls: ['./payers.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewPayerComponent extends MidasTabPushComponent<HCMConcurrentReview> {
  @Input() payersDataDict: DictLookupAndLookupResults;
  @Input() payerStatusDataDict: DictLookupAndLookupResults;
  @Input() payersTemplate;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Payers', 0);
  }
}
