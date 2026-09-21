import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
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
 */
@Component({
  selector: 'cm-processor-status-disks',
  templateUrl: './disks-tab.component.html',
  styleUrls: ['./disks-tab.component.scss'],
  standalone: true,
  imports: [CommonModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DisksTabComponent {
  @Input() disks: ProcStatusDrive[] = [];

  protected readonly emptyPlaceholder = '—';

  protected cellText(value: string | null | undefined): string {
    return value && value.trim().length > 0 ? value : this.emptyPlaceholder;
  }

  protected trackByDrive(_index: number, row: ProcStatusDrive): string {
    return row?.DriveLetter ?? String(_index);
  }
}
