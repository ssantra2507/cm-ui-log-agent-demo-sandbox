import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import * as moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HCMConcurrentReview } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-concurrent-review-referral',
  templateUrl: './referral.component.html',
  styleUrls: ['./referral.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HCMConcurrentReviewReferralComponent extends MidasTabPushComponent<HCMConcurrentReview> {
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  async updateElapsedTime() {
    let paDate = this.theForm?.get('DateToPA')?.value;
    let paTime = this.theForm?.get('PATime')?.value;
    let dispositionDate = this.theForm?.get('DispositionDate')?.value;
    let dispositionTime = this.theForm?.get('DispositionTime')?.value;

    let elapsedTime = '';

    // All fields must be set to calculate an elapsed time.
    if (paDate && paTime && dispositionDate && dispositionTime) {
      const momentStartDT = moment(`${paDate} ${paTime}`, 'MMDDYYYY hh:mm A');
      const momentEndDT = moment(`${dispositionDate} ${dispositionTime}`, 'MMDDYYYY hh:mm A');

      // Dates are only valid if the start date is earlier than the end
      if (momentStartDT.isBefore(momentEndDT)) {
        elapsedTime = this.utils.elapsedDateTime(momentStartDT, momentEndDT, true);
      }
    }

    this.theForm?.get('ElapsedTimePAToDspositn')?.setValue(elapsedTime);
  }
}
