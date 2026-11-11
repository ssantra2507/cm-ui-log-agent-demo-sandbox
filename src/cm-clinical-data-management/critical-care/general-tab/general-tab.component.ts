import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CriticalCareEvent } from 'src/cm-model/public-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GeneralTabTestIds } from './general-tab.testids';

/**
 * Critical Care — General tab (Tab 1).
 *
 * The 11 legacy fields, regrouped by the design into three titled section cards (D-6): Critical Care
 * Details (5) / Length of Stay (3) / Disposition & Acuity (3), three fields per row. No field is added
 * or dropped.
 *
 * The parent owns the FormGroup; this child renders and validates a slice of it. `LOS` is a disabled,
 * read-only control whose value is written by the PARENT's recompute subscription (CF-018) — this tab
 * never computes it, it only displays the control.
 */
@Component({
  standalone: true,
  selector: 'cm-cc-general-tab',
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
  // No `encapsulation` key => Emulated (default). Do NOT copy cm-app-grid's ViewEncapsulation.None.
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class GeneralTabComponent extends MidasTabComponent<CriticalCareEvent> {
  readonly testIds: Readonly<Record<string, string>> = GeneralTabTestIds;


  /**
   * Emitted when Admit Date or Discharge Date changes. The parent owns both the LOS recompute (CF-018)
   * and the cross-revalidation of the other date: the two dates carry CONTROL-level ordering validators
   * (`notAfterOtherDateValidator` / `notBeforeOtherDateValidator`), which only re-run when their own
   * control changes — so without this the sibling keeps a stale, already-resolved error on screen.
   */
  @Output() admitOrDischargeChanged = new EventEmitter<void>();

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  /** Fired by both cm-date controls' (changed) output. */
  public onDateChanged(): void {
    this.admitOrDischargeChanged.emit();
  }
}
