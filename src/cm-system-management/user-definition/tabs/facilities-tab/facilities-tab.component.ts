import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input, computed, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import {
  FacilityAccessColumnKey,
  FacilityAccessGridComponent,
  PermissionAccessAllFlags,
  PermissionAccessSelection,
} from './facility-access-grid/facility-access-grid.component';

/**
 * Tab 3 — **Facilities**. Shared with Role Definition (18.22).
 *
 * The three legacy grids (`grdEntryFacility` / `grdInquiryFacility` / `grdReportingFacility`) are pivoted
 * into one grid with three checkbox columns; the six form controls behind them map 1:1 onto legacy's three
 * collections and three `All*Facilities` flags, so nothing about what persists changes.
 */
@Component({
  selector: 'cm-user-definition-facilities-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './facilities-tab.component.html',
  imports: [CommonModule, ReactiveFormsModule, FacilityAccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionFacilitiesTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.facilitiesTab;

  @Input() set facilities(value: UserDefinitionLookupItem[]) {
    this.facilityItems.set(value ?? []);
  }

  /** Trigger to refresh selection from form (when form is patched externally). */
  @Input() set refreshTrigger(value: number) {
    if (value > 0) {
      this.revision.set(value);
    }
  }

  protected readonly facilityItems = signal<UserDefinitionLookupItem[]>([]);

  /**
   * Re-projected from the form on every read rather than held as separate state, so the grid can never
   * show a selection the form is not carrying. A `computed()` and not a getter — the standards forbid a
   * template-bound getter that does real work.
   */
  protected readonly selection = computed<PermissionAccessSelection>(() => ({
    [FacilityAccessColumnKey.Entry]: this.controlValue('EntryOIDs'),
    [FacilityAccessColumnKey.Inquiry]: this.controlValue('InquiryOIDs'),
    [FacilityAccessColumnKey.Reporting]: this.controlValue('ReportingOIDs'),
  }));

  protected readonly allFlags = computed<PermissionAccessAllFlags>(() => ({
    [FacilityAccessColumnKey.Entry]: this.flagValue('AllEntry'),
    [FacilityAccessColumnKey.Inquiry]: this.flagValue('AllInquiry'),
    [FacilityAccessColumnKey.Reporting]: this.flagValue('AllReporting'),
  }));

  /**
   * Bumped whenever the grid reports a change, purely so the two `computed()`s above re-run. Reactive
   * forms are not signals, so a form write does not invalidate a computed on its own.
   */
  protected readonly revision = signal(0);

  protected onAccessChange(change: { selection: PermissionAccessSelection; allFlags: PermissionAccessAllFlags }): void {
    this.write('EntryOIDs', change.selection[FacilityAccessColumnKey.Entry]);
    this.write('InquiryOIDs', change.selection[FacilityAccessColumnKey.Inquiry]);
    this.write('ReportingOIDs', change.selection[FacilityAccessColumnKey.Reporting]);
    this.write('AllEntry', change.allFlags[FacilityAccessColumnKey.Entry]);
    this.write('AllInquiry', change.allFlags[FacilityAccessColumnKey.Inquiry]);
    this.write('AllReporting', change.allFlags[FacilityAccessColumnKey.Reporting]);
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
