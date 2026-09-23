import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
} from '@angular/core';
import { TableModule } from 'primeng/table';
import { ProcStatusDatabase } from 'projects/cm-midas-api';

/** One grid column: its 1-based sort index (sent to the server), header label and model field. */
interface DatabaseColumn {
  /** 1-based column number, matching legacy's `miSortColumn = e.Column + 1`. */
  index: number;
  label: string;
  field: keyof ProcStatusDatabase;
}

/**
 * Databases tab of Monitor Processor Status (legacy `lvwDatabases`). A read-only sizing/status list for
 * every database in the current namespace, sortable by column.
 *
 * Plain `@Input()`-driven display component (see {@link ProcessorsTabComponent} for why not a
 * `MidasTabComponent`).
 *
 * ## Sorting is server-side, not client-side
 *
 * Legacy `lvwDatabases_ColumnClick` toggles `miSortOrder`, recomputes `miSortColumn = e.Column + 1`
 * (1-based) and re-runs `LoadDatabaseInfo()` — a fresh `ProcStatusDatabasesGet(ns, col, order)`
 * round-trip per click, **not** an in-memory re-sort. That is deliberate here too: every cell is an
 * opaque, server-pre-formatted string ("512 MB", "Read/Write"), so a client-side sort on the raw text
 * would order "1 GB" before "512 MB". So this does not use PrimeNG's own `pSortableColumn` (which
 * sorts the bound array client-side); instead each header is clickable and emits {@link sortChanged},
 * which the parent turns into a new server request.
 *
 * The header ICON, though, is styled to match `JobsTabComponent`'s convention (`display-jobs/jobs-tab`)
 * — a trailing `si-arrow-up`/`-down`/`-up-down` anchored via `float-end`, always rendered rather than
 * only appearing on the active column — see the template. Only the sort MECHANISM stays server-side;
 * the icon markup itself is shared across all three tabs on this screen.
 */
@Component({
  selector: 'cm-processor-status-databases',
  templateUrl: './databases-tab.component.html',
  styleUrls: ['./databases-tab.component.scss'],
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DatabasesTabComponent implements AfterViewInit {
  @Input() databases: ProcStatusDatabase[] = [];

  /** Emits the 1-based column and the toggled order (0 = ascending, 1 = descending) on a header click. */
  @Output() sortChanged = new EventEmitter<{ column: number; order: number }>();

  /**
   * Exact remaining space between this component's own top edge and the bottom of the `sympl-tabs`
   * shell's scrollable content area (`.sympl-tabs__content`), measured at runtime — mirrors
   * `FileManagerComponent.recalculateMaxHeight` (files-interfaces/file-manager/file-manager.component
   * .ts); see {@link ProcessorsTabComponent.maxHeightPx} for why a CSS percentage/estimate can't do
   * this on its own. `null` until the first measurement, so the CSS fallback `height` in
   * databases-tab.component.scss governs the very first paint.
   */
  public maxHeightPx: number | null = null;

  protected readonly emptyPlaceholder = '—';

  constructor(private hostElementRef: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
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
      // databases-tab.component.scss in charge rather than guessing.
      return;
    }

    const hostTop = hostElement.getBoundingClientRect().top;
    const ancestorBottom = scrollAncestor.getBoundingClientRect().bottom;
    // A little breathing room at the very bottom, matching FileManagerComponent's own allowance.
    const bottomAllowance = 8;

    this.maxHeightPx = Math.max(0, ancestorBottom - hostTop - bottomAllowance);
  }

  /** Column order matches legacy exactly (`FormDataLoad` header adds, :758-783). */
  protected readonly columns: DatabaseColumn[] = [
    { index: 1, label: 'Database', field: 'Name' },
    { index: 2, label: 'Current Size', field: 'CurrentSize' },
    { index: 3, label: 'Maximum Size', field: 'MaxSize' },
    { index: 4, label: 'Used Space', field: 'UsedSpace' },
    { index: 5, label: 'Available Space', field: 'AvailableSpace' },
    { index: 6, label: 'Total Free Space', field: 'FreeSpace' },
    { index: 7, label: 'Percent Free', field: 'PercentFree' },
    { index: 8, label: 'Expansion', field: 'Expansion' },
    { index: 9, label: 'Status', field: 'Status' },
    { index: 10, label: 'Directory', field: 'Directory' },
  ];

  /** Current sort state, for the header icon only — the server holds the authoritative ordering. */
  protected currentSortColumn = 1;
  protected currentSortOrder = 0;

  /**
   * Header click: toggle order if it's the same column, else switch to the new column ascending, then
   * ask the parent for a fresh server-sorted page (legacy `lvwDatabases_ColumnClick`).
   */
  protected onColumnClick(column: number): void {
    if (this.currentSortColumn === column) {
      this.currentSortOrder = this.currentSortOrder === 0 ? 1 : 0;
    } else {
      this.currentSortColumn = column;
      this.currentSortOrder = 0;
    }
    this.sortChanged.emit({ column: this.currentSortColumn, order: this.currentSortOrder });
  }

  protected cellText(value: string | null | undefined): string {
    return value && value.trim().length > 0 ? value : this.emptyPlaceholder;
  }

  protected trackByName(_index: number, row: ProcStatusDatabase): string {
    return row?.Name ?? String(_index);
  }
}
