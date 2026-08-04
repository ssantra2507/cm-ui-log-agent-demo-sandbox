import { Component, Input } from '@angular/core';
import { AbstractControl, UntypedFormGroup } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';

@Component({
  standalone: false,
  selector: 'cm-micro-general-tab',
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
})
export class GeneralTabComponent {
  @Input() theForm: UntypedFormGroup;
  @Input() theModel: MicrobiologyResults;
  @Input() isInquiry = false;
  @Input() isInterfaced = false;
  @Input() submittedInvalid = false;

  /** Dictionary IDs for the lookup controls */
  readonly DICT_COLLECTION_LOCATION = 'InfCultCollectLocations';
  readonly DICT_CULTURE_SOURCE = 'InfCultSources';
  readonly DICT_DIAGNOSTIC_TEST = 'InfCultDiagnosticTests';
  readonly DICT_PROVIDER = 'Providers';
  readonly DICT_REVIEW_STATUS = 'InfResultReviewStatuses';

  get isResultIDMandatory(): boolean {
    return !this.isInterfaced && !this.isInquiry;
  }

  /** hasError determines if the field has an error. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid);
  }

  /** validationError returns the error message for the field in error. */
  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }
}
