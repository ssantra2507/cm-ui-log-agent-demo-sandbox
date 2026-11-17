import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, HostListener, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { firstValueFrom } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { askSmarTrackMessage } from 'src/cm-core/classes/smartrack-definition-listing';
import { MessageAction, MessageButtonType } from 'src/cm-core/modal/message/message.component';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { WRD_DIALOG_TITLE, WRD_MESSAGES } from '../models/worklist-rule-definition.constants';
import { WorklistRuleProcessModalTestIds } from './worklist-rule-process-modal.testids';

/** `M/YYYY`, `MM/YYYY` (or `.`, `-`, space as the separator, as `monthYearSyntaxValidator` allows) → `MM/YYYY`. */
export const normalizeMonth = (value: unknown): string => {
  const match = /^\s*(\d{1,2})[/ .-](\d{4})\s*$/.exec(`${value ?? ''}`);
  return match ? `${match[1].padStart(2, '0')}/${match[2]}` : '';
};

/** Year × 12 + month, so two months compare as numbers; 0 when the value is not a month. */
const monthIndex = (value: unknown): number => {
  const month = normalizeMonth(value);
  return month ? Number(month.slice(3)) * 12 + Number(month.slice(0, 2)) : 0;
};

/**
 * 14.4a Q1 (not legacy): Start Month after End Month blocks Process. Same error key and default message as
 * `CMValidators.startNotAfterEndValidator`, which can't be used as-is: it parses with `new Date(...)`, which is not
 * reliable for `MM/YYYY`. Reported on the group, shown under End Month.
 */
const startNotAfterEndMonth = (group: AbstractControl): ValidationErrors | null => {
  const start = monthIndex(group.get('StartMonth')?.value);
  const end = monthIndex(group.get('EndMonth')?.value);
  return start && end && start > end ? { dateRangeInvalid: 'End date cannot be before start date.' } : null;
};

/**
 * The "Process Rule" pop-up shown after a rule that monitors an indicator is saved (legacy
 * `SmarTrackWorklists/ProcessMonitorIndicatorRule.vb`, opened from `WorklistRuleDefn.vb` L3841-3855; engg-task
 * 14.4a). Such rules are never processed nightly, so this is where they are processed: one rule, one Start / End
 * month range, `SmarTrackProcProcessRules(obj, "STPW")` through `api/WorklistRuleDefinition/process`.
 *
 * "Remove existing worklist entries" (legacy `chkRemove`) is shown for a Worklist rule that was saved before
 * ({@link showRemove}). Closing without processing leaves the rule saved and unprocessed (legacy Close).
 */
@Component({
  selector: 'cm-app-worklist-rule-process-modal',
  standalone: true,
  templateUrl: './worklist-rule-process-modal.component.html',
  styleUrl: './worklist-rule-process-modal.component.scss',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule],
  providers: [CMValidators],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class WorklistRuleProcessModalComponent {
  /** Test IDs for e2e testing */
  public readonly testIds = WorklistRuleProcessModalTestIds;
  protected readonly note = WRD_MESSAGES.processRuleNote;

  /** Set through `initialState`. */
  ruleOid = 0;
  ruleName = '';
  showRemove = false;

  /** True once the rule was processed (read by the opener after `onHidden`). */
  processed = false;

  protected readonly processing = signal(false);
  protected readonly submitted = signal(false);
  protected readonly monthConfig: Partial<BsDatepickerConfig> = { dateInputFormat: 'MM/YYYY', minMode: 'month' };

  private readonly cv = inject(CMValidators);
  protected readonly form = new FormGroup(
    {
      // monthYearSyntaxValidator: invalidDate for a bad format or a year before 1800, yearTooHigh from 2700 —
      // legacy's month/year range (validate.vb CheckMinDate / MaxMinDateChecks).
      StartMonth: new FormControl<string>('', [Validators.required, this.cv.monthYearSyntaxValidator('Start Month')]),
      EndMonth: new FormControl<string>('', [Validators.required, this.cv.monthYearSyntaxValidator('End Month')]),
      RemoveExistingEntries: new FormControl<boolean>(false, { nonNullable: true }),
    },
    { validators: startNotAfterEndMonth }
  );

  private readonly api = inject(WorklistRuleDefinitionApiService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly modalService = inject(BsModalService);
  private readonly bsModalRef = inject(BsModalRef);
  private readonly destroyRef = inject(DestroyRef);

  /**
   * The shared error helpers (`Utilities.hasError` / `validationError`), as `ModuleComponent` exposes them: a lone
   * `required` waits for a Process attempt, any other error (format, year range) shows as soon as it is there.
   */
  protected hasError(control: AbstractControl | null): boolean {
    return !!Utilities.hasError(control, this.submitted());
  }

  protected validationError(control: AbstractControl | null, label: string): string {
    return `${Utilities.validationError(control, label, this.submitted()) || ''}`;
  }

  protected async onProcess(): Promise<void> {
    if (this.processing()) {
      return;
    }
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      return;
    }
    const remove = this.showRemove && this.form.controls.RemoveExistingEntries.value;
    // 14.4a Q10 (not legacy): the removal reaches every month of the rule, not only the range — confirm first.
    if (remove && !(await this.confirmRemove())) {
      return;
    }
    this.processing.set(true);
    this.api
      .processRule(this.ruleOid, normalizeMonth(this.form.controls.StartMonth.value), normalizeMonth(this.form.controls.EndMonth.value), remove)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.processing.set(false);
          this.processed = true;
          // 14.4a Q2 (not legacy): legacy closes silently.
          this.toastService.genericToast('Rule processed', '', 'success');
          this.bsModalRef.hide();
        },
        error: () => {
          // The months stay on the pop-up so the user can retry; the saved rule is not affected.
          this.processing.set(false);
          this.toastService.genericToast('Rule could not be processed', 'Try again.', 'error');
        },
      });
  }

  /** Close / X / Esc: no "unsaved changes" prompt (14.4a Q6) — nothing here is saved data. */
  @HostListener('document:keydown.escape')
  protected close(): void {
    // While the Remove confirmation is on top, its own Esc closes only it.
    if (this.processing() || this.confirming) {
      return;
    }
    this.bsModalRef.hide();
  }

  private confirming = false;

  private async confirmRemove(): Promise<boolean> {
    this.confirming = true;
    try {
      return (await this.askRemove()) === 'yes';
    } finally {
      // After the confirmation's own Esc has been handled, so that keystroke doesn't also close this pop-up.
      setTimeout(() => (this.confirming = false));
    }
  }

  private async askRemove(): Promise<string> {
    return firstValueFrom(
      askSmarTrackMessage(this.modalService, WRD_DIALOG_TITLE, WRD_MESSAGES.processRuleRemoveConfirm, [
        { text: 'Yes', value: 'yes', buttonType: MessageButtonType.secondary, action: MessageAction.save },
        { text: 'No', value: 'no', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]),
      { defaultValue: '' }
    );
  }
}
