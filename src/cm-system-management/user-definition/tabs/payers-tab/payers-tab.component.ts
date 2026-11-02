import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input, computed, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import {
  PayerAccessColumnKey,
  PayerAccessGridComponent,
  PermissionAccessAllFlags,
  PermissionAccessSelection,
} from './payer-access-grid/payer-access-grid.component';

/**
 * Tab 4 — **Payers**. Shared with Role Definition (18.22).
 *
 * Two columns, because `ServerClasses.UserDefn` has only `EntryPayers` / `InquiryPayers` and
 * `AllEntryPayers` / `AllInquiryPayers`. Legacy's Inquiry grid is captioned "Inquiry/Reporting Payer" —
 * the one Inquiry flag governs payer reporting access too. No Reporting column is dropped; there never
 * was one.
 */
@Component({
  selector: 'cm-user-definition-payers-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payers-tab.component.html',
  imports: [CommonModule, ReactiveFormsModule, PayerAccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionPayersTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.payersTab;

  @Input() set payers(value: UserDefinitionLookupItem[]) {
    this.payerItems.set(value ?? []);
  }

  /** Trigger to refresh selection from form (when form is patched externally). */
  @Input() set refreshTrigger(value: number) {
    if (value > 0) {
      this.revision.set(value);
    }
  }

  protected readonly payerItems = signal<UserDefinitionLookupItem[]>([]);
  protected readonly revision = signal(0);

  protected readonly selection = computed<PermissionAccessSelection>(() => ({
    [PayerAccessColumnKey.Entry]: this.controlValue('EntryOIDs'),
    [PayerAccessColumnKey.Inquiry]: this.controlValue('InquiryOIDs'),
  }));

  protected readonly allFlags = computed<PermissionAccessAllFlags>(() => ({
    [PayerAccessColumnKey.Entry]: this.flagValue('AllEntry'),
    [PayerAccessColumnKey.Inquiry]: this.flagValue('AllInquiry'),
  }));

  protected onAccessChange(change: { selection: PermissionAccessSelection; allFlags: PermissionAccessAllFlags }): void {
    this.write('EntryOIDs', change.selection[PayerAccessColumnKey.Entry]);
    this.write('InquiryOIDs', change.selection[PayerAccessColumnKey.Inquiry]);
    this.write('AllEntry', change.allFlags[PayerAccessColumnKey.Entry]);
    this.write('AllInquiry', change.allFlags[PayerAccessColumnKey.Inquiry]);
    this.revision.update((value) => value + 1);
  }

  private controlValue(controlName: string): number[] {
    this.revision();
    return (this.theForm?.get(controlName)?.value as number[]) ?? [];
  }

  private flagValue(controlName: string): boolean {
    this.revision();
    return this.theForm?.get(controlName)?.value === true;
  }

  private write(controlName: string, value: number[] | boolean): void {
    const control = this.theForm?.get(controlName);
    if (!control || value === undefined) {
      return;
    }
    control.setValue(value);
    control.markAsDirty();
  }
}
