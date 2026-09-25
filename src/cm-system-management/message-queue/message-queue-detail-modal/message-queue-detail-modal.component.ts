import { CommonModule } from '@angular/common';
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import {
  MessageQueueMessageDetail,
  MessageQueueVariable,
} from 'src/cm-services/system-manager/message-queue.service';

/**
 * Message Queue Error Detail modal (MCM-AWS-Proto-2026-06/message-queue). Displays the full
 * message text, a searchable variables table, and a download-variables action. Opened when a
 * message-queue row is clicked.
 */
@Component({
  selector: 'cm-message-queue-detail-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, ReactiveFormsModule, TableModule],
  templateUrl: './message-queue-detail-modal.component.html',
  styleUrls: ['./message-queue-detail-modal.component.scss'],
})
export class MessageQueueDetailModalComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  public bsModalRef = inject(BsModalRef);

  /** Message detail passed from the parent when opening the modal. */
  messageDetail: MessageQueueMessageDetail;

  readonly searchControl = new FormControl('');
  readonly searchTerm = signal('');
  readonly activeTab = signal<'name' | 'data'>('name');

  /** All variables from the message. */
  readonly allVariables = signal<MessageQueueVariable[]>([]);

  /** Filtered variables based on search term and active tab. */
  readonly filteredVariables = computed(() => {
    const term = this.searchTerm().toLowerCase().trim();
    const tab = this.activeTab();
    const variables = this.allVariables();

    if (!term) {
      return variables;
    }

    return variables.filter((v) => {
      if (tab === 'name') {
        return v.Variable?.toLowerCase().includes(term);
      } else {
        return v.Value?.toLowerCase().includes(term);
      }
    });
  });

  readonly variableCount = computed(() => this.filteredVariables().length);

  ngOnInit(): void {
    if (this.messageDetail?.Variables) {
      this.allVariables.set(this.messageDetail.Variables);
    }

    // Wire up search input to signal
    this.searchControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.searchTerm.set(value ?? '');
    });
  }

  close(): void {
    this.bsModalRef.hide();
  }

  setActiveTab(tab: 'name' | 'data'): void {
    this.activeTab.set(tab);
  }

  /** Downloads the variables table as CSV. */
  downloadVariables(): void {
    const variables = this.allVariables();
    if (!variables.length) {
      return;
    }

    const header = ['Variable', 'Value'];
    const lines = [header.join(',')].concat(variables.map((v) => [this.csvEscape(v.Variable), this.csvEscape(v.Value)].join(',')));

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `message-variables-${this.messageDetail?.Code ?? 'export'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private csvEscape(value: string): string {
    const v = value ?? '';
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }
}
