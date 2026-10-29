import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { EMPTY, of, Subject, timer } from 'rxjs';
import { catchError, finalize, switchMap, tap } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  SmarTrackProcessing,
  SmarTrackProcessingJobsRunning,
} from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { coerceStartState, emptyStartState, StartJobType, StartState } from '../../models/rule-indicator-processing-tab';
import {
  CONFIRM_START_JOB_TITLE,
  CONFIRM_STOP_TITLE,
  confirmStartJobMessage,
  confirmStopMessage,
  DEFAULT_MONTHS_TO_REFRESH_WEEKLY,
  MONTHS_BACK_START_INVALID,
  REQUIRED_MESSAGE,
  RIP_EMPTY_JOBS_MESSAGE,
  START_LABELS,
  TOAST_JOB_STARTED_HEADER,
  TOAST_JOB_STARTED_MESSAGE,
  TOAST_UNABLE_TO_LOAD,
  TOAST_UNABLE_TO_START,
  TOAST_UNABLE_TO_STOP,
} from '../../models/rule-indicator-processing.constants';
import { ripMonthsBackValidator } from '../../models/rule-indicator-processing.validation';
import { openRipDialog, showRipMessage } from '../../shared/rip-dialogs';
import { processingErrorText } from '../../shared/term-lookup';

/** The single status refresh legacy schedules after Start Job (`tmrUpdateStatus.Interval = 2500`, L3491). */
export const START_JOB_STATUS_REFRESH_MS = 2500;

/**
 * Tab 4 — **Start Daily/Weekly** (legacy `tpStartDaily`, `IndicatorProc.vb:3033-3034`).
 *
 * One view, no rail, default Daily (T0.7): legacy has one status and one job with no type parameter, and
 * the API has no Worklist-Rules-vs-Indicators split anywhere (`SmarTrackProcessing`, `toStartJobPayload`),
 * so nothing on this tab could ever change with a rail selection (user feedback — a page-context-switcher
 * rail was tried here and removed). Entering the tab re-reads the status every time (legacy auto-clicks
 * Update Status, L4374). Start Job confirms first (T0.9, BR-13), then schedules **one** refresh with
 * `timer(2500)` inside the action's `switchMap` (no `setTimeout`). Stop is a CURRENT JOBS row action (T0.6)
 * with the legacy question plus the BR-13 caution; it is hidden in read-only mode (D-22 — legacy performed
 * no check). Update Status is always available, read-only included (L4370).
 */
@Component({
  selector: 'cm-rip-start-daily-weekly-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, TableModule, TooltipModule],
  templateUrl: './start-daily-weekly-tab.component.html',
  styleUrls: ['../rip-tab.scss', './start-daily-weekly-tab.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class StartDailyWeeklyTabComponent implements OnInit {
  readonly restoredState = input<StartState | null>(null);
  /** True while this tab is the selected one — every activation re-reads the status. */
  readonly active = input<boolean>(false);
  /** No Start Job, no Stop (T0.14); Update Status stays. */
  readonly readOnly = input<boolean>(false);

  readonly stateChange = output<StartState>();
  readonly jobStarted = output<void>();
  /** Mirrors `jobStarted` on a failed submit (user feedback — the audit log must post on API failure too,
   * not just success). */
  readonly jobStartFailed = output<void>();
  /** CURRENT JOBS row Stop, confirmed — user feedback: Stop now posts its own Modify audit row too, under
   * the page's own launch function code (Start/Stop acts on the whole shared job queue, not one section —
   * same as `jobStarted`). */
  readonly jobStopped = output<void>();
  /** Mirrors `jobStopped` on a failed stop (user feedback — the audit log must post on API failure too). */
  readonly jobStopFailed = output<void>();
  readonly cancelled = output<void>();

  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly modalService = inject(BsModalService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly labels = START_LABELS;
  readonly emptyJobsMessage = RIP_EMPTY_JOBS_MESSAGE;
  readonly requiredMessage = REQUIRED_MESSAGE;
  readonly monthsBackInvalid = MONTHS_BACK_START_INVALID;
  readonly footerLabels = { cancel: 'Cancel', save: 'Update Status', saveClose: 'Start Job', close: 'Close' };

  readonly jobType = signal<StartJobType>('D');
  /** "How many months back:" — required 0-99 when Weekly (T0.5, 0 included per user feedback); disabled
   * and cleared for Daily. */
  readonly monthsBack = new FormControl<string>({ value: '', disabled: true }, { nonNullable: true });
  readonly status = signal<SmarTrackProcessing | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly monthsBackSubmitted = signal(false);
  private readonly initialized = signal(false);
  private readonly refresh$ = new Subject<void>();
  private readonly monthsRevision = signal(0);

  readonly jobs = computed<SmarTrackProcessingJobsRunning[]>(() => this.status()?.JobsRunning ?? []);
  readonly monthsBackError = computed(() => {
    this.monthsRevision();
    const control = this.monthsBack;
    if (control.disabled || !control.errors) {
      return '';
    }
    if (control.hasError('required')) {
      return this.monthsBackSubmitted() || control.touched ? this.requiredMessage : '';
    }
    return this.monthsBackInvalid;
  });
  /** Drives the shell's tab warning icon (`hasTabWarning()`): true exactly while `monthsBackError()` would
   * render its own inline message — i.e. only once Start Job has been attempted (or the field touched),
   * never merely because Weekly is selected. */
  readonly hasValidationError = computed(() => !!this.monthsBackError());

  constructor() {
    this.refresh$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          return this.service.status().pipe(
            catchError((err: unknown) => {
              this.toastService.genericToast(TOAST_UNABLE_TO_LOAD, processingErrorText(err, 'The job status could not be loaded.'), 'error');
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((status) => {
        this.loading.set(false);
        if (status) {
          this.status.set(status);
        }
      });

    effect(() => {
      const active = this.active();
      if (this.initialized() && active) {
        untracked(() => this.updateStatus());
      }
    });

    this.monthsBack.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.monthsRevision.update((n) => n + 1);
      this.emitState();
    });
    this.monthsBack.statusChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.monthsRevision.update((n) => n + 1));
  }

  ngOnInit(): void {
    const restored = this.restoredState();
    const state = restored ? coerceStartState(restored) : emptyStartState();
    this.applyJobType(state.jobType, state.monthsBack, false);
    // A pill round-trip (Home and back) re-creates this component from scratch; restore the inline Months
    // Back error revealed by an earlier Start Job attempt instead of letting it silently disappear.
    if (state.monthsBackSubmitted) {
      this.monthsBackSubmitted.set(true);
      this.monthsBack.markAsTouched();
      this.monthsBack.updateValueAndValidity();
    }
    this.initialized.set(true);
    this.emitState();
  }

  onJobTypeChange(jobType: StartJobType): void {
    if (this.readOnly() || jobType === this.jobType()) {
      return;
    }
    this.applyJobType(jobType, null, true);
    this.emitState();
  }

  /** Footer: `false` = Update Status (secondary slot), `true` = Start Job (primary slot). */
  onFooterSave(startJob: boolean | null): void {
    if (startJob === true) {
      this.onStartJob();
    } else if (startJob === false) {
      this.updateStatus();
    }
  }

  updateStatus(): void {
    this.refresh$.next();
  }

  onStartJob(): void {
    if (this.readOnly() || this.busy()) {
      return;
    }
    const jobType = this.jobType();
    if (jobType === 'W') {
      this.monthsBackSubmitted.set(true);
      this.monthsBack.markAsTouched();
      this.monthsBack.updateValueAndValidity();
      if (this.monthsBack.invalid) {
        return;
      }
    }
    const payload = this.service.toStartJobPayload(this.buildState());
    this.busy.set(true);
    openRipDialog(this.modalService, CONFIRM_START_JOB_TITLE, confirmStartJobMessage(jobType), MessageIcon.info, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Start Job', value: 'start', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(
        switchMap((choice) =>
          choice !== 'start'
            ? EMPTY
            : this.service.startJob(payload).pipe(
                tap((message) => {
                  this.toastService.genericToast(TOAST_JOB_STARTED_HEADER, TOAST_JOB_STARTED_MESSAGE, 'success');
                  this.jobStarted.emit();
                  if (message?.trim()) {
                    showRipMessage(this.modalService, CONFIRM_START_JOB_TITLE, message, MessageIcon.warning).subscribe();
                  }
                }),
                switchMap(() => timer(START_JOB_STATUS_REFRESH_MS)),
                tap(() => this.updateStatus())
              )
        ),
        finalize(() => this.busy.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        error: (err: unknown) => {
          this.jobStartFailed.emit();
          this.toastService.genericToast(TOAST_UNABLE_TO_START, processingErrorText(err, 'The job could not be started.'), 'error');
        },
      });
  }

  /** CURRENT JOBS row Stop: legacy `grdStatus_ButtonClicked` (L4646-4663) — question first, then refresh. */
  onStop(job: SmarTrackProcessingJobsRunning): void {
    if (this.readOnly() || !job?.JobID) {
      return;
    }
    openRipDialog(this.modalService, CONFIRM_STOP_TITLE, confirmStopMessage(job.JobType ?? ''), MessageIcon.warning, [
      { text: 'No', value: 'no', role: 'cancel', type: MessageButtonType.tertiary },
      { text: 'Yes', value: 'yes', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(
        switchMap((choice) =>
          choice !== 'yes'
            ? EMPTY
            : this.service.stopJob(job.JobID).pipe(
                tap((message) => {
                  this.updateStatus();
                  this.jobStopped.emit();
                  if (message?.trim()) {
                    showRipMessage(this.modalService, CONFIRM_STOP_TITLE, message, MessageIcon.warning).subscribe();
                  }
                })
              )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        error: (err: unknown) => {
          this.jobStopFailed.emit();
          this.toastService.genericToast(TOAST_UNABLE_TO_STOP, processingErrorText(err, 'The job could not be stopped.'), 'error');
        },
      });
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  /**
   * Weekly enables the field and prefills it from `IND-MONTHS TO REFRESH WEEKLY` (legacy L3575-3583, `''`/`0`
   * → 3) with a real `setValue` on the control the payload reads (CF-018); Daily clears and disables it
   * (L4278-4295).
   */
  private applyJobType(jobType: StartJobType, restoredMonths: string | null, prefill: boolean): void {
    this.jobType.set(jobType);
    this.monthsBackSubmitted.set(false);
    if (jobType === 'W') {
      // User feedback: 0 is a legitimate value here too (e.g. the `IND-MONTHS TO REFRESH WEEKLY` site
      // parameter can itself be configured as 0, meaning "current month only" — same reading the grids'
      // own BR-12 give it), not just 1-99 (T0.5's original range).
      this.monthsBack.setValidators([Validators.required, ripMonthsBackValidator(0)]);
      const months = restoredMonths ?? (prefill ? (this.service.monthsToRefreshWeekly() ?? DEFAULT_MONTHS_TO_REFRESH_WEEKLY) : '');
      this.monthsBack.setValue(months ?? '', { emitEvent: false });
      if (!this.readOnly()) {
        this.monthsBack.enable({ emitEvent: false });
      }
    } else {
      this.monthsBack.clearValidators();
      this.monthsBack.setValue('', { emitEvent: false });
      this.monthsBack.disable({ emitEvent: false });
    }
    this.monthsBack.updateValueAndValidity({ emitEvent: false });
    this.monthsRevision.update((n) => n + 1);
  }

  private buildState(): StartState {
    return {
      jobType: this.jobType(),
      monthsBack: this.jobType() === 'W' ? this.monthsBack.getRawValue() : '',
      monthsBackSubmitted: this.jobType() === 'W' && this.monthsBackSubmitted(),
    };
  }

  private emitState(): void {
    this.stateChange.emit(this.buildState());
  }
}
