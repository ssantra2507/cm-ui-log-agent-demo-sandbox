import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { startWith } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { WorkersCompensationEvent } from 'src/cm-model/workers-compensation';
import { ClaimReservesTabTestIds } from './claim-reserves-tab.testids';

/** Claim/Reserves tab: claim status, OSHA report flag, insurance, comments, tracer, and the Reserves
 *  group (Medical + Compensation → computed read-only Total).
 *  Default (Emulated) encapsulation — scoped styles only, so no ViewEncapsulation.None. */
@Component({
  selector: 'cm-wc-claim-reserves-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './claim-reserves-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./claim-reserves-tab.component.scss'],
})
export class ClaimReservesTabComponent extends MidasTabPushComponent<WorkersCompensationEvent> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ClaimReservesTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  @Input() secureComments: boolean;
  @Input() secureOverride: boolean;

  /** Total reserves = Medical + Compensation (SumTotalReserves, WorkersComp.vb:3296).
   *  Signal (not a template-bound getter) — recomputes only when the reserve fields change,
   *  instead of on every change-detection cycle. */
  readonly totalReserves = signal(0);

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.subSink.sink = this.theForm.valueChanges
      .pipe(startWith(this.theForm.getRawValue()))
      .subscribe(() => {
        const total = this.computeTotalReserves();
        this.totalReserves.set(total);
        // Legacy reads TotalReserveAmount (WorkersComp.vb SumTotalReserves) to display Total, so the
        // computed sum has to land on the form control buildWorkersComp() reads, not just the display signal.
        this.theForm.get('TotalReserveAmount')?.setValue(total, { emitEvent: false });
      });
  }

  private toNumber(value: unknown): number {
    const n = parseFloat(String(value ?? '').replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }

  private computeTotalReserves(): number {
    return (
      this.toNumber(this.theForm.get('MedicalReserves')?.value) +
      this.toNumber(this.theForm.get('Compensation')?.value)
    );
  }
}
