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
import { ProcStatusDrive } from 'projects/cm-midas-api';

/**
 * Disks tab of Monitor Processor Status (legacy `lvwDisks`). A read-only free-space list for every
 * local drive on the server. Two columns: Drive, Free Space.
 *
 * Plain `@Input()`-driven display component (see {@link ProcessorsTabComponent} for why not a
 * `MidasTabComponent`). Values are server-pre-formatted strings, rendered verbatim.
 *
 * The legacy screenshot shows a third, blank/unlabeled filler column after "Free Space" — an
 * `MListView` rendering artifact, not a documented field. Not reproduced here (see the task's Disks
 * tools-bar note).
 *
 * ## Sortable columns (divergence: legacy has none)
 *
 * `lvwDisks` has no `ColumnClick` handler in legacy. Sortable headers here are purely additive,
 * mirroring `JobsTabComponent`'s convention (`display-jobs/jobs-tab`) exactly as
 * {@link ProcessorsTabComponent} does — see that class's remarks for the full reasoning, including why
 * there is no default `[sortField]`/`[sortOrder]`.
 *
 * `FreeSpace` sorts on its own raw string (`pSortableColumn="FreeSpace"`), same as `DriveLetter`. If the
 * server ever mixes units across drives (e.g. one drive in GB, another in MB) that sort is
 * lexicographic, not by magnitude — the same limitation `DatabasesTabComponent`'s size columns call out
 * for its own reason to sort server-side instead. No unit format is verified from source for this field
 * (the formatting happens server-side, outside this repo), so this does not invent a parser to "fix" an
 * ordering that has not been shown to actually need fixing.
 */
@Component({
  selector: 'cm-processor-status-disks',
  templateUrl: './disks-tab.component.html',
  styleUrls: ['./disks-tab.component.scss'],
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DisksTabComponent implements AfterViewInit {
  @Input() disks: ProcStatusDrive[] = [];

  /**
   * Exact remaining space between this component's own top edge and the bottom of the `sympl-tabs`
   * shell's scrollable content area (`.sympl-tabs__content`), measured at runtime — mirrors
   * `FileManagerComponent.recalculateMaxHeight` (files-interfaces/file-manager/file-manager.component
   * .ts); see {@link ProcessorsTabComponent.maxHeightPx} for why a CSS percentage/estimate can't do
   * this on its own. `null` until the first measurement, so the CSS fallback `height` in
   * disks-tab.component.scss governs the very first paint.
   */
  public maxHeightPx: number | null = null;

  protected readonly emptyPlaceholder = '—';

  /**
   * Tracks the grid's current sort so the header icons (`si-arrow-up`/`-down`/`-up-down`) can be driven
   * from `[ngClass]` — see the class remarks. `''` matches no column, so every header renders the
   * neutral `si-arrow-up-down` until clicked.
   */
  protected readonly sortField = signal('');
  protected readonly sortOrder = signal(1);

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
      // disks-tab.component.scss in charge rather than guessing.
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

  protected cellText(value: string | null | undefined): string {
    return value && value.trim().length > 0 ? value : this.emptyPlaceholder;
  }

  protected trackByDrive(_index: number, row: ProcStatusDrive): string {
    return row?.DriveLetter ?? String(_index);
  }
}
