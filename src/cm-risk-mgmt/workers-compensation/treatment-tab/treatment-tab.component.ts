import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { startWith } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { WorkersCompensationEvent } from 'src/cm-model/workers-compensation';
import { EhExpandableGridComponent } from '../../employee-health/expandable-grid/eh-expandable-grid.component';
import { buildOffWorkRow, buildRestrictionRow } from '../workers-compensation-row-builders';
import { TreatmentTabTestIds } from './treatment-tab.testids';

/** Treatment tab: treatment/level-of-care/date-of-death plus the Off-Work and Restricted Days grids.
 *  Both grids carry a computed read-only "Computed Days" (DateTo − DateFrom) and a free-entry
 *  "Time Lost" (Duration). AB#1710186 rebuilt these onto the shared `cm-eh-expandable-grid` chrome
 *  (single-expand accordion + Delete/Duplicate/Close) rather than a hand-rolled p-table, matching
 *  Claims Mgmt / Employee Health's other accordion grids. `hideFiles` is set — Off Work Days and
 *  Restricted Days carry no attachments. Owns its own add/remove/compute logic (parent only holds
 *  the form). Default (Emulated) encapsulation — scoped styles only, so no ViewEncapsulation.None. */
@Component({
  selector: 'cm-wc-treatment-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './treatment-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./treatment-tab.component.scss'],
})
export class TreatmentTabComponent extends MidasTabPushComponent<WorkersCompensationEvent> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = TreatmentTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;
  /** True while this tab is the active pill. Passed straight through to both grids (Off Work Days,
   *  Restricted Days), which each own the auto-re-expand-on-arrival behavior themselves. */
  @Input() tabIsSelected = false;

  /** Index-aligned "Computed Days" for the Off-Work grid, refreshed on form value changes.
   *  Bound in the template instead of a per-row method that would re-run every change-detection cycle. */
  readonly offWorkDays = signal<string[]>([]);
  /** Index-aligned "Computed Days" for the Restricted Days grid (same rationale as offWorkDays). */
  readonly restrictionDays = signal<string[]>([]);

  /** Row builder for the Off Work Days expandable grid. */
  public offWorkRowBuilder = (): UntypedFormGroup => buildOffWorkRow(this.fb, this.customValidators);
  /** Row builder for the Restricted Days expandable grid. */
  public restrictionRowBuilder = (): UntypedFormGroup => buildRestrictionRow(this.fb, this.customValidators);

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: FormBuilder) {
    super(modalService, cdRef);
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.subSink.sink = this.theForm.valueChanges
      .pipe(startWith(this.theForm.getRawValue()))
      .subscribe(() => this.recomputeDays());
  }

  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }

  /** Writes computed Days into the DTO-mapped control too (not just the display signal).
   * so save doesn't serialize '' and blank the stored node; {emitEvent:false} avoids re-triggering this subscription.*/
  private recomputeDays(): void {
    this.offWorkDays.set(this.computeArrayDays('OffWork', 'DateFrom', 'DateTo', 'ComputedDays'));
    this.restrictionDays.set(
      this.computeArrayDays('Restriction', 'RestrictionFromDate', 'RestrictionToDate', 'RestrictionComputedDays')
    );
  }

  private computeArrayDays(arrayName: string, fromField: string, toField: string, computedField: string): string[] {
    return this.getArray(arrayName).controls.map((ctrl) => {
      const value = this.computedDays(ctrl.get(fromField)?.value, ctrl.get(toField)?.value);
      ctrl.get(computedField)?.setValue(value, { emitEvent: false });
      return value;
    });
  }

  /** Computed Days = DateTo − DateFrom (DaysCalc, WorkersComp.vb:2943). */
  computedDays(fromValue: string, toValue: string): string {
    if (!fromValue || !toValue) {
      return '';
    }
    const from = new Date(fromValue);
    const to = new Date(toValue);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      return '';
    }
    const diff = Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
    return diff >= 0 ? String(diff) : '';
  }
}
