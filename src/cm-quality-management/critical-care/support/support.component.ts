import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CriticalCare } from 'projects/cm-midas-api';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-critical-care-support',
  templateUrl: './support.component.html',
  styleUrls: ['./support.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CriticalCareSupportComponent extends MidasTabPushComponent<CriticalCare> {
  /** Monitors dictionary array. */
  @Input() monitorsDataDict: DictLookupAndLookupResults;
  /** Monitors grid template. */
  @Input() monitorsTemplate;
  /** Supports dictionary array. */
  @Input() supportsDataDict: DictLookupAndLookupResults;
  /** Monitors grid template. */
  @Input() supportsTemplate;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Monitors', 3);
    this.initialNumOfRows.set('Supports', 3);
  }

  public calculateMonitorFields(item: UntypedFormGroup): void {
    let startDateValue = item.get('MonitorStartDate').value;
    let endDateValue = item.get('MonitorEndDate').value;

    if (startDateValue) {
      let newValue = +this.utils.calculateDays(startDateValue, endDateValue ?? new Date().toDateString());
      item.get('MonitorTotalDays').setValue(newValue <= 0 ? 1 : newValue);
    } else {
      item.get('MonitorTotalDays').setValue('');
    }
  }

  public calculateSupportFields(item: UntypedFormGroup): void {
    let startDateValue = item.get('SupportStartDate').value;
    let endDateValue = item.get('SupportEndDate').value;

    if (startDateValue) {
      let newValue = +this.utils.calculateDays(startDateValue, endDateValue ?? new Date().toDateString());
      item.get('SupportTotalDays').setValue(newValue <= 0 ? 1 : newValue);
    } else {
      item.get('SupportTotalDays').setValue('');
    }
  }
}
