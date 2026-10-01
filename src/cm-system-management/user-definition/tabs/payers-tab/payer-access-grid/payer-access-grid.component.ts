import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import {
  PermissionAccessAllFlags,
  PermissionAccessColumn,
  PermissionAccessGridComponent,
  PermissionAccessSelection,
} from 'src/cm-core/system-security/cm-permission-access-grid/permission-access-grid.component';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';

/** Column keys. Exported so the consuming tab maps them to server members without re-typing literals. */
export enum PayerAccessColumnKey {
  Entry = 'Entry',
  Inquiry = 'Inquiry',
}

/**
 * Payer access grid — one row per payer, with **Entry / Inquiry** checkboxes and an "All" toggle per
 * column. Two columns, not three: there is no `AllReportingPayers` flag and no reporting-payer collection
 * on `ServerClasses.UserDefn`.
 *
 * **Shared** between User Definition (18.20) and Role Definition (18.22).
 *
 * The Inquiry column's legacy grid caption is **"Inquiry/Reporting Payer"** (UserDefinition.resx,
 * `grdInquiryPayer.Caption`), i.e. the one Inquiry flag governs reporting access for payers too. The
 * header is labelled "Inquiry" per the target design; the widened meaning is recorded here so the label
 * is not later mistaken for a dropped Reporting column.
 */
@Component({
  selector: 'cm-payer-access-grid',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <cm-permission-access-grid
      [label]="label"
      itemLabel="Payer"
      searchPlaceholder="Search payers..."
      [columns]="columns"
      [items]="items"
      [selection]="selection"
      [allFlags]="allFlags"
      [disabled]="disabled"
      [testId]="testId"
      (accessChange)="accessChange.emit($event)"
    ></cm-permission-access-grid>
  `,
  imports: [PermissionAccessGridComponent],
})
export class PayerAccessGridComponent {
  @Input() label = 'Payers';
  @Input() items: UserDefinitionLookupItem[] = [];
  @Input() selection: PermissionAccessSelection = {};
  @Input() allFlags: PermissionAccessAllFlags = {};
  @Input() disabled = false;
  @Input() testId = '';

  @Output() accessChange = new EventEmitter<{
    selection: PermissionAccessSelection;
    allFlags: PermissionAccessAllFlags;
  }>();

  protected readonly columns: PermissionAccessColumn[] = [
    { key: PayerAccessColumnKey.Entry, label: 'Entry', hasAllFlag: true },
    { key: PayerAccessColumnKey.Inquiry, label: 'Inquiry', hasAllFlag: true },
  ];
}

// Re-export types from permission-access-grid for consuming tabs
export { PermissionAccessAllFlags, PermissionAccessSelection } from 'src/cm-core/system-security/cm-permission-access-grid/permission-access-grid.component';
