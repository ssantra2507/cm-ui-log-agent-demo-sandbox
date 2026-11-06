import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES, DisplayJobsJobRow, toJobRow } from '../display-jobs.model';
import { JobsTabTestIds } from './jobs-tab.testids';

/**
 * Display Jobs -> Background jobs tab (legacy `JobStatus` tab 2, `lvJobs`).
 *
 * Read-only throughout: legacy offers no action on a Cache job — no terminate, no message, no selection
 * that means anything — so there is no row selection here either. Adding one would advertise an
 * interaction the server has no endpoint for.
 *
 * Created by the shell only once the tab has been visited, so this `ngOnInit` is the lazy load that
 * matches legacy's `SelectedTabPageIndexChanged`.
 */
@Component({
  selector: 'cm-display-jobs-jobs-tab',
  templateUrl: './jobs-tab.component.html',
  styleUrls: ['./jobs-tab.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, AlloyFormsModule, TooltipModule, TableModule],
})
export class JobsTabComponent extends CleanUpComponent implements OnInit {
  protected readonly rows = signal<DisplayJobsJobRow[]>([]);

  protected readonly isLoading = signal(false);

  /** Set when the GET fails, so "no jobs running" and "the list could not be read" stay distinct. */
  protected readonly loadFailed = signal(false);

  protected readonly messages = DISPLAY_JOBS_MESSAGES;

  protected readonly testIds: Readonly<Record<string, string>> = JobsTabTestIds;

  /**
   * Tracks the grid's current sort so the header icons (`si-arrow-up`/`-down`/`-up-down`) can be driven
   * from `[ngClass]` — the codebase convention (certifications-tab, dictionary-maintenance) for a sort
   * icon anchored to the column's trailing edge via `float-end`, rather than PrimeNG's own `p-sortIcon`,
   * which renders immediately after the label.
   */
  protected readonly sortField = signal('Routine');

  protected readonly sortOrder = signal(1);

  constructor(
    private displayJobsService: DisplayJobsService,
    private toastService: ToastNotificationService
  ) {
    super();
  }

  ngOnInit(): void {
    this.load();
  }

  /** Called by the shell's Refresh when this is the active tab. */
  public reload(): void {
    this.load();
  }

  private load(): void {
    this.isLoading.set(true);
    this.loadFailed.set(false);

    this.subSink.sink = this.displayJobsService.getJobs().subscribe({
      next: (jobs) => {
        this.isLoading.set(false);
        this.rows.set(jobs.map((job) => toJobRow(job)));
      },
      error: () => {
        this.isLoading.set(false);
        this.loadFailed.set(true);
        this.rows.set([]);
        this.toastService.genericToast(DISPLAY_JOBS_MESSAGES.jobsReadFailed, '', 'error');
      },
    });
  }

  /**
   * PrimeNG row-identity. **Not** `PID` — unlike a MIDAS+ `SessionID` (Users tab), a Cache job's `PID`
   * is not guaranteed unique across the returned set (observed: the API returns 43 jobs, legacy shows
   * all 43, but keying rows by `PID` silently collapsed 8 of them under Angular's `NgFor` diffing). This
   * grid is read-only with no selection to preserve identity across (`jobs-tab.component.ts` header
   * comment), so the array position is a safe, always-unique key.
   */
  protected trackByIndex = (index: number): number => index;

  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }
}
