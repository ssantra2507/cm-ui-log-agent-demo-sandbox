import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  HostListener,
  Input,
  signal,
} from '@angular/core';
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
 * 2:33 PM"). They are rendered verbatim — never parsed or reformatted. Empty cells show the placeholder
 * {@link EMPTY_PLACEHOLDER} rather than a blank cell (AC-required).
 *
 * ## Sortable columns (divergence: legacy has none)
 *
 * `lvwProcs` has no `ColumnClick` handler in legacy — clicking a header there does nothing, and the
 * grid always shows the server's own row order. Sortable headers here are purely additive, mirroring
 * `JobsTabComponent`'s convention (`display-jobs/jobs-tab`): `pSortableColumn` + a trailing
 * `si-arrow-up`/`-down`/`-up-down` icon driven by `sortField`/`sortOrder`. No initial `[sortField]`/
 * `[sortOrder]` on `<p-table>`, unlike that component's default — the grid stays in server-returned
 * order until a user actually clicks a header, so the one legacy guarantee that DOES exist (initial
 * order matches what the server sent) is preserved.
 *
 * PrimeNG's `pSortableColumn` sorts the RAW string every column above is bound to — fine for Name,
 * Status and (usually) Keyword's placeholder, but Processed/Rejected/LastCreated/LastCompleted/Backlog
 * are compound, opaque strings (see the examples above) with no source-verified numeric or
 * chronological parse rule, so their sort order is lexicographic on that string, not numeric/
 * chronological — the same class of limitation `DatabasesTabComponent`'s docstring calls out for its
 * own size columns, which is why THAT tab instead re-sorts server-side. Inventing a parser here (e.g.
 * splitting "4765 - 9/16/2026 2:33 PM" to sort on the date) would be an unverified business rule, so
 * this does not attempt one; the divergence is left visible rather than silently "fixed" with a guess.
 * Keyword is excluded from `pSortableColumn` entirely — D-3 already establishes it never carries data,
 * so offering to sort an always-identical column has no fix to make honest.
 */
@Component({
  selector: 'cm-processor-status-processors',
  templateUrl: './processors-tab.component.html',
  styleUrls: ['./processors-tab.component.scss'],
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ProcessorsTabComponent implements AfterViewInit {
  @Input() processors: ProcStatusProcessor[] = [];

  /**
   * Exact remaining space between this component's own top edge and the bottom of the `sympl-tabs`
   * shell's scrollable content area (`.sympl-tabs__content`), measured at runtime — mirrors
   * `FileManagerComponent.recalculateMaxHeight` (files-interfaces/file-manager/file-manager.component
   * .ts), for the same reason: that ancestor (`@symplr-ux/alloy-components`'s compiled `sympl-tab.css`
   * — `.sympl-tab--selected { display: block; }`) is a plain, auto-height block with no flex/height of
   * its own, so a percentage height never resolves against it and a static CSS estimate drifts with
   * window size, zoom or content above this tab. `null` until the first measurement, so the CSS
   * fallback `height` in processors-tab.component.scss governs the very first paint.
   */
  public maxHeightPx: number | null = null;

  protected readonly emptyPlaceholder = '—';

  /**
   * Tracks the grid's current sort so the header icons (`si-arrow-up`/`-down`/`-up-down`) can be driven
   * from `[ngClass]` — see the class remarks on why there is no default (`sortField` starts `''`, which
   * matches no column, so every header renders the neutral `si-arrow-up-down` until clicked).
   */
  protected readonly sortField = signal('');
  protected readonly sortOrder = signal(1);

  constructor(private hostElementRef: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    // Runs after the parent shell has placed this tab (layout has settled — including the Refresh
    // Interval toolbar row rendered above this component), so the measurement reflects the real page.
    this.recalculateMaxHeight();
  }

  /**
   * Re-measures on every resize (window resize, zoom, or a sidebar/panel elsewhere on the page changing
   * size) — a static estimate would drift the moment any of those changes.
   */
  @HostListener('window:resize')
  public recalculateMaxHeight(): void {
    const hostElement = this.hostElementRef?.nativeElement;
    const scrollAncestor = hostElement?.closest('.sympl-tabs__content') as HTMLElement | null;

    if (!hostElement || !scrollAncestor) {
      // Not hosted inside the expected shell (e.g. a unit test) — leave the CSS fallback max-height in
      // processors-tab.component.scss in charge rather than guessing.
      return;
    }

    const hostTop = hostElement.getBoundingClientRect().top;
    const ancestorBottom = scrollAncestor.getBoundingClientRect().bottom;
    // A little breathing room at the very bottom, matching FileManagerComponent's own allowance.
    const bottomAllowance = 8;

    this.maxHeightPx = Math.max(0, ancestorBottom - hostTop - bottomAllowance);
  }

  /** `pSortableColumn`'s own emit on header click — mirrors `JobsTabComponent.onSort` verbatim. */
  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }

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
