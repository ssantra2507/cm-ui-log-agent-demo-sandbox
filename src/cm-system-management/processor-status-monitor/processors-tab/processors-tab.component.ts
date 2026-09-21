import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { TableModule } from 'primeng/table';
import { ProcStatusProcessor } from 'projects/cm-midas-api';

/**
 * Processors tab of Monitor Processor Status (legacy `lvwProcs`). A read-only display list of every
 * configured processor and its live status.
 *
 * Plain `@Input()`-driven display component — **not** a `MidasTabComponent`/`MidasTabPushComponent`.
 * There is no `FormGroup` anywhere on this screen, so the form-slice contract those base classes carry
 * (`theForm`/`theModel`/`isInquiry`/`submittedInvalid`) has nothing to bind to.
 *
 * Column notes (see the task's tools-bar table, D-1..D-3):
 * - **Status** is colour-coded (green RUNNING, red STOPPED, grey other) — {@link statusClass}.
 * - **Last Untried** is wired to `LastCreated`, the only server field available (D-2). The label is
 *   AC-required; there is no separate "oldest untried" value computed server-side.
 * - **Keyword** renders blank (D-3): no field on `ProcStatus_Processor` provides this data, so the
 *   column shows the placeholder rather than repurposing `Requeued`.
 *
 * Every cell is an opaque, server-pre-formatted string (e.g. "0/0 in 10sec", "4765 - 9/16/2026
 * 2:33 PM"). They are rendered verbatim — never parsed, reformatted or numerically sorted. Empty cells
 * show the placeholder {@link EMPTY_PLACEHOLDER} rather than a blank cell (AC-required).
 */
@Component({
  selector: 'cm-processor-status-processors',
  templateUrl: './processors-tab.component.html',
  styleUrls: ['./processors-tab.component.scss'],
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ProcessorsTabComponent {
  @Input() processors: ProcStatusProcessor[] = [];

  protected readonly emptyPlaceholder = '—';

  /** Renders a server string verbatim, substituting the placeholder for empty/whitespace values. */
  protected cellText(value: string | null | undefined): string {
    return value && value.trim().length > 0 ? value : this.emptyPlaceholder;
  }

  /** Colour class for the Status cell (D-1). Matched case-insensitively on the exact server strings. */
  protected statusClass(status: string | null | undefined): string {
    const normalized = (status ?? '').trim().toUpperCase();
    if (normalized === 'RUNNING') {
      return 'psm-status-running';
    }
    if (normalized === 'STOPPED') {
      return 'psm-status-stopped';
    }
    return 'psm-status-other';
  }

  protected trackByName(_index: number, row: ProcStatusProcessor): string {
    return row?.Name ?? String(_index);
  }
}
