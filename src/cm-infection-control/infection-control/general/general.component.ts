import { Component, ChangeDetectionStrategy, ChangeDetectorRef, Input } from '@angular/core';
import { InfectionControl } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { UntypedFormGroup } from '@angular/forms';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';

@Component({
  selector: 'cm-infection-control-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneralComponent extends MidasTabPushComponent<InfectionControl> {
  /** Agency dictionary array. */
  @Input() agencyDataDict: DictLookupAndLookupResults;
  /** Agency grid Template */
  @Input() agencyTemplate;
  /** predispTreatment dictionary array. */
  @Input() predispTreatmentDataDict: DictLookupAndLookupResults;
  /** predispTreatment grid template */
  @Input() predispTreatmentTemplate;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);

    this.initialNumOfRows.set('Agency', 3);
    this.initialNumOfRows.set('PredispTreatment', 3);
  }

  public calculatePredispTreatmentFields(item: UntypedFormGroup): void {
    let startDateValue = item.get('DateTreatmentStarts').value;
    let endDateValue = item.get('DateTreatmentStops').value;

    if (startDateValue) {
      let newValue = +this.utils.calculateDays(startDateValue, endDateValue ?? new Date().toDateString());
      item.get('TreatmentTotalDays').setValue(newValue <= 0 ? 1 : newValue);
    } else {
      item.get('TreatmentTotalDays').setValue('');
    }
  }
}
