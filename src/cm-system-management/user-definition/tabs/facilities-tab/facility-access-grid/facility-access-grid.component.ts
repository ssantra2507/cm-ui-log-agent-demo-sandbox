import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';
import {
  PermissionAccessAllFlags,
  PermissionAccessColumn,
  PermissionAccessGridComponent,
  PermissionAccessSelection,
} from '../../../shared-components/permission-access-grid/permission-access-grid.component';

/** Column keys. Exported so the consuming tab maps them to server members without re-typing literals. */
export enum FacilityAccessColumnKey {
  Entry = 'Entry',
  Inquiry = 'Inquiry',
  Reporting = 'Reporting',
}

/**
 * Facility access grid — one row per facility, with **Entry / Inquiry / Reporting** checkboxes and an
 * "All" toggle per column.
 *
 * **Shared** between User Definition (18.20) and Role Definition (18.22): both forms' Facilities tab is
 * the same three legacy grids (`grdEntryFacility` / `grdInquiryFacility` / `grdReportingFacility`, all on
 * `Dictionary.Facility_501`) and the same three `All*Facilities` flags.
 *
 * Thin by design: the interaction (including "unchecking any row clears that column's All flag") lives
 * once in {@link PermissionAccessGridComponent}, and this component contributes only the column set, so
 * the two shapes legacy has cannot drift apart.
 */
@Component({
  selector: 'cm-facility-access-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <cm-permission-access-grid
      [label]="label"
      itemLabel="Facility"
      searchPlaceholder="Search facilities..."
      [columns]="columns"
      [items]="items"
      [selection]="selection"
      [allFlags]="allFlags"
      [disabled]="disabled"
      [useVirtualScroll]="useVirtualScroll"
      [testId]="testId"
      (accessChange)="accessChange.emit($event)"
    ></cm-permission-access-grid>
  `,
  imports: [PermissionAccessGridComponent],
})
export class FacilityAccessGridComponent {
  @Input() label = 'Facilities';
  @Input() items: UserDefinitionLookupItem[] = [];
  @Input() selection: PermissionAccessSelection = {};
  @Input() allFlags: PermissionAccessAllFlags = {};
  @Input() disabled = false;
  @Input() useVirtualScroll = true;
  @Input() testId = '';

  @Output() accessChange = new EventEmitter<{
    selection: PermissionAccessSelection;
    allFlags: PermissionAccessAllFlags;
  }>();

  /**
   * Fixed, in legacy's own tab order. Every column has a real `All*Facilities` boolean behind it, so all
   * three carry a header toggle.
   */
  protected readonly columns: PermissionAccessColumn[] = [
    { key: FacilityAccessColumnKey.Entry, label: 'Entry', hasAllFlag: true },
    { key: FacilityAccessColumnKey.Inquiry, label: 'Inquiry', hasAllFlag: true },
    { key: FacilityAccessColumnKey.Reporting, label: 'Reporting', hasAllFlag: true },
  ];
}

// Re-export types from permission-access-grid for consuming tabs
export { PermissionAccessAllFlags, PermissionAccessSelection } from '../../../shared-components/permission-access-grid/permission-access-grid.component';
