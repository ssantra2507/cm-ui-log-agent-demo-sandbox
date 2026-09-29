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
import { MessageQueueError, MessageQueueErrorVariable } from 'projects/cm-midas-api';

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
  messageDetail: MessageQueueError;

  readonly searchControl = new FormControl('');
  readonly searchTerm = signal('');
  readonly activeTab = signal<'name' | 'data'>('name');
  readonly matchMode = signal<'contains' | 'does-not-contain'>('contains');

  /** All variables from the message. */
  readonly allVariables = signal<MessageQueueErrorVariable[]>([]);

  /**
   * Error message computed from available data sources.
   *
   * Matches legacy MsgQueueErrorDetail.vb:359-374 logic:
   * - If Code is like ".NET*" -> ".NET Application Error"
   * - If Code is like "ANGULAR*" -> "Angular Application Error"
   * - Otherwise construct: Error + Line^Routine: + SourceCode
   * - If Line and Routine are both empty, omit the "^" and ":"
   */
  readonly errorMessage = computed(() => {
    if (!this.messageDetail) {
      return 'No error message available';
    }

    // Check for .NET error code pattern (legacy :359-360)
    if (this.messageDetail.Code?.startsWith('.NET')) {
      return '.NET Application Error';
    }

    // Check for ANGULAR error code pattern (legacy :361-362)
    if (this.messageDetail.Code?.startsWith('ANGULAR')) {
      return 'Angular Application Error';
    }

    // Construct error text from Error, Line, Routine, and SourceCode (legacy :363-373)
    const errorText = this.messageDetail.Error ?? '';
    const line = this.messageDetail.Line ?? '';
    const routine = this.messageDetail.Routine ?? '';
    const sourceCode = this.messageDetail.SourceCode ?? '';

    // If both Line and Routine are empty, suppress ^ and : (legacy :366-368)
    if (!line && !routine) {
      const parts: string[] = [];
      if (errorText) parts.push(errorText);
      if (sourceCode) parts.push(sourceCode);
      return parts.length > 0 ? parts.join('\n') : 'No error message available';
    }

    // Otherwise display as: Error  Line^Routine:\nSourceCode (legacy :370-372)
    const parts: string[] = [];
    if (errorText) {
      const lineRoutine = `${line}^${routine}:`;
      parts.push(`${errorText}  ${lineRoutine}`);
    }
    if (sourceCode) {
      parts.push(sourceCode);
    }

    return parts.length > 0 ? parts.join('\n') : 'No error message available';
  });

  /** Filtered variables based on search term, active tab, and match mode. */
  readonly filteredVariables = computed(() => {
    const term = this.searchTerm().toLowerCase().trim();
    const tab = this.activeTab();
    const mode = this.matchMode();
    const variables = this.allVariables();

    if (!term) {
      return variables;
    }

    return variables.filter((v) => {
      let matches = false;
      if (tab === 'name') {
        matches = v.Variable?.toLowerCase().includes(term) ?? false;
      } else {
        matches = v.Value?.toLowerCase().includes(term) ?? false;
      }

      // Apply match mode: contains (keep matches) or does-not-contain (invert matches)
      return mode === 'contains' ? matches : !matches;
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

  setMatchMode(mode: 'contains' | 'does-not-contain'): void {
    this.matchMode.set(mode);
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
