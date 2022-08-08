import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import * as moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observation } from 'projects/cm-midas-api';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-observation-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObservationGeneralComponent extends MidasTabPushComponent<Observation> {
  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  /** calculateElapsedTime method sets ElapsedTime, when appropriate, and handles all dependent data within date/time fields */
  public calculateElapsedTime(): void {
    // Remove Start/End Time when corresponding Start/End Date removed
    const sdt = this.theForm.get('StartDate').value;
    if (!sdt) {
      this.theForm.get('StartTime').setValue('');
    }
    const edt = this.theForm.get('EndDate').value;
    if (!edt) {
      this.theForm.get('EndTime').setValue('');
    }
    const stm = this.theForm.get('StartTime').value;
    const etm = this.theForm.get('EndTime').value;
    // Set ElapsedTime if all date/time fields are valid
    if (sdt && stm && edt && etm) {
      const momentStartDT = moment(sdt + stm.substring(0, 2) + ':' + stm.substring(3, 4), 'MMDDYYYY hh:mm A');
      const momentEndDT = moment(edt + etm.substring(0, 2) + ':' + etm.substring(3, 4), 'MMDDYYYY hh:mm A');
      this.theForm.get('ElapsedTime')?.setValue(this.utils.elapsedDateTime(momentStartDT, momentEndDT, true));
    } else {
      this.theForm.get('ElapsedTime')?.setValue('00:00');
    }
  }
}
