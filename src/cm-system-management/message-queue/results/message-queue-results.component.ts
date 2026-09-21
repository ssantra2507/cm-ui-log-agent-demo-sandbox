import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { MessageQueueBackupLog, MessageQueueMessage } from 'src/cm-services/system-manager/message-queue.service';

/** Queue code -> display chip label (D-12). No server source for a per-queue count (D-7). */
const TYPE_LABELS: Record<string, string> = {
  E: 'Error',
  H: 'High Priority',
  L: 'Low Priority',
  I: 'Interface',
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

  typeLabel(queueCode: string): string {
    return TYPE_LABELS[queueCode] ?? queueCode;
  }

  onRowClick(message: MessageQueueMessage): void {
    this.rowClick.emit(message);
  }
}
