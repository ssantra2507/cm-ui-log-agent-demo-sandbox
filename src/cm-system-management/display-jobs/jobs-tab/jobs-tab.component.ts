import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, computed, signal } from '@angular/core';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import {
  DISPLAY_JOBS_MESSAGES,
  DisplayJobsJobRow,
  DisplayJobsJobStateBucket,
  toJobRow,
  totalRunningMemoryDisplay,
} from '../display-jobs.model';
import { SummaryCardComponent } from '../summary-card/summary-card.component';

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
  imports: [CommonModule, AlloyFormsModule, TooltipModule, TableModule, SummaryCardComponent],
})
export class JobsTabComponent extends CleanUpComponent implements OnInit {
  protected readonly rows = signal<DisplayJobsJobRow[]>([]);

  protected readonly isLoading = signal(false);

  /** Set when the GET fails, so "no jobs running" and "the list could not be read" stay distinct. */
  protected readonly loadFailed = signal(false);

  protected readonly selectedBucket = signal<DisplayJobsJobStateBucket>(null);

  protected readonly buckets = DisplayJobsJobStateBucket;

  protected readonly messages = DISPLAY_JOBS_MESSAGES;

  /**
   * Tracks the grid's current sort so the header icons (`si-arrow-up`/`-down`/`-up-down`) can be driven
   * from `[ngClass]` — the codebase convention (certifications-tab, dictionary-maintenance) for a sort
   * icon anchored to the column's trailing edge via `float-end`, rather than PrimeNG's own `p-sortIcon`,
   * which renders immediately after the label.
   */
  protected readonly sortField = signal('Routine');

  protected readonly sortOrder = signal(1);

  protected readonly runningCount = computed(() => this.countByBucket(DisplayJobsJobStateBucket.running));

  protected readonly waitingCount = computed(() => this.countByBucket(DisplayJobsJobStateBucket.waiting));

  protected readonly idleCount = computed(() => this.countByBucket(DisplayJobsJobStateBucket.idle));

  /**
   * `"<total> MB running"` for the Running card's second line (D-5) — the sum of the **Running** jobs'
   * memory only. Empty when nothing is running, so the line is omitted rather than reading `0 MB`.
   */
  protected readonly runningMemory = computed(() => totalRunningMemoryDisplay(this.rows()));

  /** `computed()`, not a getter: a getter bound to `[value]` re-runs on every change-detection pass. */
  protected readonly filteredRows = computed(() => {
    const bucket = this.selectedBucket();
    const all = this.rows();

    return bucket ? all.filter((row) => row.bucket === bucket) : all;
  });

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

  private countByBucket(bucket: DisplayJobsJobStateBucket): number {
    return this.rows().filter((row) => row.bucket === bucket).length;
  }

  /** A card toggles its own bucket: clicking the active one clears the filter (D-20). */
  protected onCardClick(bucket: DisplayJobsJobStateBucket): void {
    this.selectedBucket.set(this.selectedBucket() === bucket ? null : bucket);
  }

  protected clearFilter(): void {
    this.selectedBucket.set(null);
  }

  /** PrimeNG row-identity. PID is unique per Cache process. */
  protected trackByPid = (index: number, row: DisplayJobsJobRow): number => row?.PID ?? index;

  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }
}
