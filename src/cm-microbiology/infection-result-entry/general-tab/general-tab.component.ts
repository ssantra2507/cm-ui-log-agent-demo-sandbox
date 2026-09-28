import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DUPLICATE_RESULT_ID_MESSAGE } from 'src/cm-model/microbiology';
import { MicroGeneralTabTestIds } from './general-tab.testids';

@Component({
  standalone: true,
  selector: 'cm-micro-general-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
})
export class GeneralTabComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = MicroGeneralTabTestIds;

  theForm = input.required<UntypedFormGroup>();
  theModel = input<MicrobiologyResults>();
  isInquiry = input(false);
  isInterfaced = input(false);
  submittedInvalid = input(false);
  /** True when the entered Result ID is already assigned to another result. The error itself is set on the
   * ResultID control by the parent, so reading the signal here also refreshes this OnPush view when the
   * asynchronous uniqueness check resolves. */
  duplicateResultID = input(false);

  public asterisksMessage = constantRDE?.asterisksMessage;

  /** Message shown when the entered Result ID is already assigned to another result. */
  readonly duplicateResultIDMessage = DUPLICATE_RESULT_ID_MESSAGE;

  /** Dictionary IDs for the lookup controls */
  readonly DICT_COLLECTION_LOCATION = 'Locations';
  readonly DICT_CULTURE_SOURCE = 'InfCultSource';
  readonly DICT_DIAGNOSTIC_TEST = 'InfDiagnostics';
  readonly DICT_PROVIDER = 'Providers';
  readonly DICT_REVIEW_STATUS = 'InfResultReviewStatus';

  isResultIDMandatory = computed(() => !this.isInterfaced() && !this.isInquiry());

  /** The specimen timing controls that validate against each other. */
  private readonly SPECIMEN_TIMING_FIELDS = ['CollectDate', 'CollectTime', 'ReceivedDate', 'ReceivedTime'];

  /** revalidateSpecimenTiming re-runs the collect/received date and time validators.
   * The cross-field validators sit on individual controls, so changing one date or time
   * leaves the sibling's error state stale until it is revalidated too.
   */
  revalidateSpecimenTiming(): void {
    for (const field of this.SPECIMEN_TIMING_FIELDS) {
      this.theForm().get(field)?.updateValueAndValidity({ emitEvent: false });
    }
  }

  /** hasError determines if the field has an error. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid());
  }

  /** validationError returns the error message for the field in error. */
  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid());
  }
}
