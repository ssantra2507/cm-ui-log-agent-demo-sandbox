import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ReporTrackViewRow, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ReporTrackViewsTestIds } from './reportrack-views.testids';

const PAGE_SIZE = 10;
const VIEWS_SPINNER_NAME = 'reporTrackViewsSpinner';

/**
 * ReporTrack Views dialog — legacy `ReporTrackUtilities.vb` Views radio (`:1287-1296`) + delete (`:1371-1384`), gated `SQLVM`.
 * Search/paging client-side, as `crystal-file-maintenance.component.ts`.
 */
@Component({
  selector: 'cm-reportrack-views',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgxSpinnerModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './reportrack-views.component.html',
  styleUrl: './reportrack-views.component.scss',
})
export class ReporTrackViewsComponent implements OnInit {
  private bsModalRef = inject(BsModalRef);
  private modalService = inject(BsModalService);
  private reportingService = inject(ReportingService);
  private toastService = inject(ToastNotificationService);
  private spinner = inject(NgxSpinnerService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = ReporTrackViewsTestIds;
  readonly spinnerName = VIEWS_SPINNER_NAME;

  /** Set by the host via `initialState`; `SQLVM` per legacy `ButtonsSet` (`:1015-1032`). */
  canDelete = false;

  readonly rows = signal<ReporTrackViewRow[]>([]);
  readonly loadFailed = signal(false);
  readonly isBusy = signal(false);
  readonly searchTerm = signal('');
  readonly pageSize = signal(PAGE_SIZE);
  readonly currentPage = signal(1);

  readonly filteredRows = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    return term ? this.rows().filter((row) => row.name.toLowerCase().includes(term)) : this.rows();
  });
  readonly totalCount = computed(() => this.filteredRows().length);
  readonly pageCount = computed(() => Math.ceil(this.totalCount() / this.pageSize()));
  readonly pagedRows = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });
  readonly emptyMessage = computed(() => {
    if (this.loadFailed()) {
      return 'Unable to load the view list.';
    }
    return this.searchTerm().trim() && this.rows().length > 0 ? 'No views match your search.' : 'No views found.';
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.spinner.hide(VIEWS_SPINNER_NAME));
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.beginBusy();
    this.reportingService
      .loadReporTrackViews()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          this.endBusy();
          this.loadFailed.set(false);
          this.rows.set(rows ?? []);
          this.clampPage();
        },
        error: () => {
          this.endBusy();
          this.loadFailed.set(true);
          this.rows.set([]);
          this.currentPage.set(1);
          this.toastService.ErrorToast('Unable to load the view list');
        },
      });
  }

  onSearchChange(event: string | CustomEvent | Event): void {
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail as string;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchTerm.set(value ?? '');
    this.currentPage.set(1);
  }

  onSearch(): void {
    this.currentPage.set(1);
  }

  onSearchCleared(): void {
    this.searchTerm.set('');
    this.currentPage.set(1);
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
  }

  /** Confirm wording is legacy `:1372-1373`. */
  onDelete(row: ReporTrackViewRow): void {
    if (!this.canDelete || this.isBusy()) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: `You are about to delete ${row.name}.\nAre you sure you wish to proceed?`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (messageRef?.content?.value === 'Yes') {
        this.deleteRow(row);
      }
    });
  }

  /** Result toasts are legacy `:1378-1383`. */
  private deleteRow(row: ReporTrackViewRow): void {
    this.beginBusy();
    this.reportingService
      .dropReporTrackView(row.name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (deleted) => {
          if (!deleted) {
            this.endBusy();
            this.toastService.ErrorToast(`${row.name} has NOT been deleted.`);
            return;
          }
          this.toastService.genericToast(`${row.name} has been deleted.`, '', 'success');
          this.load();
        },
        error: () => {
          this.endBusy();
          this.toastService.ErrorToast(`${row.name} has NOT been deleted.`);
        },
      });
  }

  close(): void {
    this.bsModalRef.hide();
  }

  private clampPage(): void {
    const last = Math.max(1, this.pageCount());
    if (this.currentPage() > last) {
      this.currentPage.set(last);
    }
  }

  private beginBusy(): void {
    this.isBusy.set(true);
    this.spinner.show(VIEWS_SPINNER_NAME, { color: 'var(--alloy-alias-color-graphic-brand)' });
  }

  private endBusy(): void {
    this.isBusy.set(false);
    this.spinner.hide(VIEWS_SPINNER_NAME);
  }
}
