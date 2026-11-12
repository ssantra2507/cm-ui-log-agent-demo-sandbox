import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, inject, OnDestroy, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ReportSelectionCriteriaComponent } from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** `data-testid` constants. */
export const RuntimeCriteriaModalTestIds = {
  dialog: 'rde-runtime-criteria-dialog',
  close: 'rde-runtime-criteria-close',
  cancel: 'rde-runtime-criteria-cancel',
  run: 'rde-runtime-criteria-run',
} as const;

/**
 * The run-time prompt for a definition's "Ask when running" criteria — legacy `Reporting/ParameterAsk.vb`, opened by
 * `Report_ReporTrack.CheckReport()` (`Report_ReporTrack.vb:2318-2375`) on every compile except the definition
 * outputs, titled `"Selection Criteria - " & name`. Cancel abandons the compile. The prompts themselves are the shared
 * `cm-report-selection-criteria`, the same renderer User Report Processing runs a saved report through.
 *
 * Not `OnPush`: the shared component keeps its formly model in plain objects, which an `OnPush` host would strand.
 */
@Component({
  selector: 'cm-app-rde-runtime-criteria-modal',
  imports: [ReportSelectionCriteriaComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './runtime-criteria-modal.component.html',
})
export class RuntimeCriteriaModalComponent implements OnDestroy {
  readonly testIds = RuntimeCriteriaModalTestIds;

  /** initialState — the definition's name (or friendly name) for the title. */
  name = '';
  /** initialState — every `Report.Parameters` entry; the shared component picks out the prompted ones itself. */
  parameters: ReporTrackReportParameter[] = [];

  /** Emits the answered criteria plus the fixed-value ones, in the shape `SelectionCriteria.Parameters` takes. */
  readonly confirmed = new EventEmitter<ReporTrackReportParameter[]>();

  readonly submitted = signal(false);
  private readonly criteria = viewChild(ReportSelectionCriteriaComponent);
  private readonly toastService = inject(ToastNotificationService);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  run(): void {
    this.submitted.set(true);
    const criteria = this.criteria();
    if (!criteria?.isValid()) {
      // Summary toast as criterion-modal.component.ts:704.
      this.toastService.genericToast('Cannot Run Report', 'One or more problems found', 'error');
      return;
    }
    const payload = criteria.buildPayload();
    this.confirmed.emit([...payload.parameters, ...payload.predefined]);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
