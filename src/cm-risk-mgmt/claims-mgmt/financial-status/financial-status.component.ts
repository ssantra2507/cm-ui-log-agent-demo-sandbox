import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, Input, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { merge } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import _isEqual from 'lodash/isEqual';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FinancialStatusTestIds } from './financial-status.testids';

/** Persistent "Financial Status" summary block (D5). Rendered as the last block inside the white
 * content card on every tab except Non-Patient and User Fields. Holds the editable Settled amount and
 * Closure Method plus the read-only computed Indemnity Reserve / Expenses / Expense Reserve totals.
 * Implemented once and reused across tabs so the markup is not duplicated.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-financial-status',
  templateUrl: './financial-status.component.html',
  styleUrls: ['./financial-status.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsFinancialStatusComponent implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = FinancialStatusTestIds;

  /** The shared claims form (owns AmtSettled, IndemnityReserveCurrent, ClosureMethod, AmtExpendedTotal, ExpenseReserveCurrent). */
  @Input() theForm: UntypedFormGroup;
  /** Read-only / inquiry mode. */
  @Input() isInquiry: boolean;

  private readonly destroyRef = inject(DestroyRef);

  /** Read-only mirror of the Settled amount entered under Closing Information (owned by AmtSettled on the shared form). */
  readonly amtSettled = signal<string>('');
  readonly closureMethodControl = new FormControl<{ OID?: number; Code?: string; Name?: string } | null>(null);

  ngOnInit(): void {
    const amtSettledControl = this.theForm?.get('AmtSettled');
    if (amtSettledControl) {
      // Mirror AmtSettled reactively: seed with the current value, then track edits made on the shared form.
      amtSettledControl.valueChanges
      .pipe(startWith(amtSettledControl.value), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.amtSettled.set(value as string));
    }
    // Keep ClosureMethod consistent across tabs: two-way sync, isEqual-guarded against an infinite loop.
    const closureMethodControl = this.theForm?.get('ClosureMethod');
    if (closureMethodControl) {
      if (this.isInquiry) {
        this.closureMethodControl.disable({ emitEvent: false });
      }
      merge(
        closureMethodControl.valueChanges.pipe(startWith(closureMethodControl.value), map((value) => ({ fromShared: true, value }))),
        this.closureMethodControl.valueChanges.pipe(map((value) => ({ fromShared: false, value }))),
      )
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(({ fromShared, value }) => {
          if (fromShared && !_isEqual(this.closureMethodControl.value, value)) {
            this.closureMethodControl.setValue(value, { emitEvent: false });
          } else if (!fromShared && !_isEqual(closureMethodControl.value, value)) {
            closureMethodControl.setValue(value);
            closureMethodControl.markAsDirty();
          }
        });
    }
  }
}
