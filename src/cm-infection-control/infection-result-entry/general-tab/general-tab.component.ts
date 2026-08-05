import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { MicrobiologyResults } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  standalone: true,
  selector: 'cm-micro-general-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
})
export class GeneralTabComponent {
  theForm = input.required<UntypedFormGroup>();
  theModel = input<MicrobiologyResults>();
  isInquiry = input(false);
  isInterfaced = input(false);
  submittedInvalid = input(false);

  /** Dictionary IDs for the lookup controls */
  readonly DICT_COLLECTION_LOCATION = 'InfCultCollectLocations';
  readonly DICT_CULTURE_SOURCE = 'InfCultSources';
  readonly DICT_DIAGNOSTIC_TEST = 'InfCultDiagnosticTests';
  readonly DICT_PROVIDER = 'Providers';
  readonly DICT_REVIEW_STATUS = 'InfResultReviewStatuses';

  isResultIDMandatory = computed(() => !this.isInterfaced() && !this.isInquiry());

  /** hasError determines if the field has an error. */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid());
  }

  /** validationError returns the error message for the field in error. */
  validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid());
  }
}
