import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageQueueFiltersTestIds } from './message-queue-filters.testids';

interface RadioOption {
  key: string;
  text: string;
}

/**
 * Message Queue filter sidebar (engg-task 18.38 Task 3).
 *
 * The right-hand ~260px sidebar: five message-type checkboxes, the contains/not-contains text
 * filter, the conditionally-visible error-variable grid, the date pair, Wrap text and the sticky
 * Refresh button. Everything below MESSAGE TYPES is disabled until `anyTypeChecked` — legacy's
 * `gbFilterMessages.Enabled = False` / `gbDates.Enabled = False` gate (MsgQueueExam.vb:508, :754),
 * reproduced as a disabled section rather than a validator.
 */
@Component({
  selector: 'cm-message-queue-filters',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, TooltipModule, CmCoreModule],
  templateUrl: './message-queue-filters.component.html',
  styleUrls: ['./message-queue-filters.component.scss'],
})
export class MessageQueueFiltersComponent {
  readonly testIds = MessageQueueFiltersTestIds;

  /** Legacy radContains.Checked = True default (MsgQueueExam.vb designer). */
  readonly containsModeOptions: RadioOption[] = [
    { key: 'contains', text: 'Contains' },
    { key: 'notContains', text: 'Does not contain' },
  ];

  readonly theForm = input.required<UntypedFormGroup>();
  readonly variables = input.required<UntypedFormArray>();
  readonly anyTypeChecked = input(false);
  readonly canAddVariableRow = input(true);
  readonly isLoading = input(false);
  readonly submittedInvalid = input(false);
  readonly messageCounts = input<{ error: number; highPriority: number; lowPriority: number; interfaceType: number; backup: number; }>();

  readonly refresh = output<void>();
  readonly addVariable = output<void>();
  readonly removeVariable = output<number>();

  onContainsModeChange(event: CustomEvent<string> | string): void {
    const value = (typeof event === 'string' ? event : event?.detail) ?? 'contains';
    this.theForm().get('ContainsMode')?.setValue(value);
  }

  fieldError(controlName: string, label: string): string | boolean {
    return Utilities.validationError(this.theForm().get(controlName), label, true);
  }

  variableError(index: number): string | boolean {
    return Utilities.validationError(this.variables().at(index), 'Variable', true);
  }

  variableControl(index: number): UntypedFormControl {
    return this.variables().at(index) as UntypedFormControl;
  }

  get dateRangeError(): string {
    if (!this.theForm().hasError('dateRangeInvalid')) {
      return '';
    }
    return this.theForm().errors?.dateRangeInvalid as string;
  }
}
