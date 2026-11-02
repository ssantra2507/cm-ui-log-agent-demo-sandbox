import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { MessageQueueBackupLog, MessageQueueMessage } from 'projects/cm-midas-api';

/** 500-message cap, legacy MsgQueueExam.vb:810. */
const MESSAGE_CAP = 500;

/** Queue code -> display chip label (D-12). No server source for a per-queue count (D-7). */
const TYPE_LABELS: Record<string, string> = {
  E: 'Error',
  H: 'High Priority',
  L: 'Low Priority',
  I: 'Interface',
};

/** Display label -> chip colour modifier class. Keyed on the label so a raw 'Backup' queue value maps too. */
const TYPE_CLASSES: Record<string, string> = {
  Error: 'chip-error',
  'High Priority': 'chip-high-priority',
  'Low Priority': 'chip-low-priority',
  Interface: 'chip-interface',
  Backup: 'chip-backup',
};

/**
 * Message Queue results table (engg-task 18.38 Task 3). Read-only p-table, sortable (D-13), with the
 * two empty states, the 500-cap banner, the truncated-Message tooltip (CF-022) and the backup-log
 * single-column mode (legacy MsgQueueExam.vb:707).
 */
@Component({
  selector: 'cm-message-queue-results',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, TableModule, TooltipModule],
  templateUrl: './message-queue-results.component.html',
  styleUrls: ['./message-queue-results.component.scss'],
})
export class MessageQueueResultsComponent {
  readonly mode = input<'messages' | 'backupLogs'>('messages');
  readonly results = input<MessageQueueMessage[] | null>(null);
  readonly hasQueried = input(false);
  readonly isLoading = input(false);
  readonly numberFound = input(0);
  readonly overCap = input(false);
  readonly wrapText = input(false);
  readonly backupLogs = input<MessageQueueBackupLog[]>([]);
  readonly backupFolder = input('');
  readonly checkedTypeLabels = input<string[]>([]);

  /** Emitted when a message row is clicked. */
  readonly rowClick = output<MessageQueueMessage>();

  readonly numberReturned = computed(() => this.results()?.length ?? 0);

  /** Grid rows excluding the per-date divider rows (blank Queue and Time). */
  readonly messageRowCount = computed(() => (this.results() ?? []).filter((row) => row.Queue || row.Time).length);

  /** Count strip: pinned to the 500 cap once the search exceeds it, otherwise the message row count. */
  readonly displayedCount = computed(() => (this.overCap() ? MESSAGE_CAP : this.messageRowCount()));

  /** Current sort, mirrored from p-table's (onSort) to drive the header arrow icons. No default sort
   *  field/order is bound on the table itself — legacy (MsgQueueExam.vb) groups messages by date,
   *  each date's divider row immediately followed by only that date's messages, and the server
   *  already returns rows in that order. A default `sortField="Time"` on the table used to make
   *  PrimeNG re-sort the whole array by Time alone on load, ignoring Date — divider rows carry a
   *  blank Time, so they all collated to one end while every real row got globally reordered across
   *  dates, destroying the grouping. Starting unsorted preserves the server's grouped order; a user
   *  can still click a column header to sort explicitly via pSortableColumn/onSort. */
  protected readonly sortField = signal<string | null>(null);

  protected readonly sortOrder = signal(0);

  /** Last clicked row, highlighted so it stays identifiable while/after its detail modal is open.
   *  Compared by reference, so a Refresh (new row objects) naturally clears the highlight. */
  protected readonly selectedRow = signal<MessageQueueMessage | null>(null);

  typeLabel(queueCode: string): string {
    return TYPE_LABELS[queueCode] ?? queueCode;
  }

  typeClass(queueCode: string): string {
    return TYPE_CLASSES[this.typeLabel(queueCode)] ?? '';
  }

  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }

  onRowClick(message: MessageQueueMessage): void {
    this.selectedRow.set(message);
    this.rowClick.emit(message);
  }
}
