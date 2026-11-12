import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, computed, CUSTOM_ELEMENTS_SCHEMA, Input, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { startWith } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { WorkersCompensationEvent } from 'src/cm-model/workers-compensation';
import { buildExpenseAmountRow, buildExpenseRow } from '../workers-compensation-row-builders';
import { EhExpandableGridComponent } from '../../employee-health/expandable-grid/eh-expandable-grid.component';
import { ExpensesTabTestIds } from './expenses-tab.testids';

/** Expenses tab: two `cm-eh-expandable-grid` instances (master Expenses → child Expense Details) —
 *  the same reusable chrome Employee Health's grids use, rather than a WC-specific fork. Per-line
 *  "Expense Amount" = Σ child Amounts and "Total Expenses" = Σ all line totals are computed read-only.
 *  Owns add/remove/select/compute logic that the chrome itself doesn't (Details' master/detail
 *  selection, the running totals) — row add/remove/duplicate and expand/collapse are the chrome's.
 *  Default (Emulated) encapsulation — scoped styles only, so no ViewEncapsulation.None. */
@Component({
  selector: 'cm-wc-expenses-tab',
  standalone: true,
  imports: [CommonModule, CmCoreModule, EhExpandableGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './expenses-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./expenses-tab.component.scss'],
})
export class ExpensesTabComponent extends MidasTabPushComponent<WorkersCompensationEvent> implements OnInit {
  readonly testIds: Readonly<Record<string, string>> = ExpensesTabTestIds;

  @Input() override theForm: UntypedFormGroup;
  @Input() override isInquiry: boolean;
  /** True while this tab is the active pill. Passed straight through to both grids (Expenses, Expense
   *  Details), which each own the auto-re-expand-on-arrival behavior themselves. */
  @Input() tabIsSelected = false;

  /** Index of the Expenses row that drives the Expense Details grid below (-1 = none). This is a STICKY
   *  selection, independent of that row's own expand/collapse state in `cm-eh-expandable-grid` — the
   *  Details section keeps showing the last-selected expense's data even after that row's own editor is
   *  collapsed. Defaults to the 1st Expenses row (see `recomputeTotals`) once rows are actually present,
   *  so Expense Details is populated without the user having to manually expand that row first — both
   *  grids stay collapsed; only the selection (not either row's editor) is defaulted. */
  readonly selectedExpenseIndex = signal(-1);

  /** Per-expense line totals (index-aligned with the Expenses array), refreshed on form value changes.
   *  Bound in the template instead of a per-row method that would re-run every change-detection cycle. */
  readonly expenseTotals = signal<number[]>([]);

  /** The currently-selected expense's Amount FormArray (or null if none selected). */
  readonly selectedExpenseAmounts = computed<UntypedFormArray | null>(() => {
    const index = this.selectedExpenseIndex();
    if (index < 0) {
      return null;
    }
    return this.getExpenseAmounts(index);
  });

  /** Placeholder `theForm` for the Expense Details grid when no Expenses row is selected (AB#1715142) —
   *  a static empty `Amount[]` group so the grid always renders (with its `emptyMessage`) instead of
   *  being hidden entirely. Never mutated; the grid is forced into `isInquiry` while it's bound to this. */
  readonly emptyDetailsForm: UntypedFormGroup = this.fb.group({ Amount: this.fb.array([]) });

  /** Total Expenses = Σ all expense line totals (ComputeSumForAllExpenses, WorkersComp.vb:2921). */
  readonly totalExpenses = computed(() => this.expenseTotals().reduce((sum, n) => sum + n, 0));

  /** Expense Details grid title = "Details for <selected expense>" (legacy `grdDetails.Caption`,
   *  WorkersComp.vb:2813/3254/3263/3274), falling back to "Details of Expense" while nothing is
   *  selected (legacy's bare "Details for" designer default, WorkersComp.vb:1200, reads oddly on its
   *  own once rendered through the Angular heading's title-case styling). A plain signal (not
   *  `computed`) refreshed alongside `expenseTotals` in `recomputeTotals()` and on selection change — a
   *  `computed` reading the Item FormControl's `.value` directly would never re-run, since that value
   *  isn't itself a signal. */
  readonly selectedExpenseTitle = signal('Details of Expense');

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: FormBuilder) {
    super(modalService, cdRef);
  }

  override ngOnInit(): void {
    super.ngOnInit();
    // Recompute line totals whenever any expense/amount value changes (typed edits, add/remove rows).
    this.subSink.sink = this.theForm.valueChanges
      .pipe(startWith(this.theForm.getRawValue()))
      .subscribe(() => this.recomputeTotals());
  }

  public getArray(name: string): UntypedFormArray {
    return this.theForm.get(name) as UntypedFormArray;
  }

  /** The Amount (detail) FormArray for a given parent Expenses row. */
  public getExpenseAmounts(expenseIndex: number): UntypedFormArray {
    const expense = this.getArray('Expenses').at(expenseIndex) as UntypedFormGroup;
    return expense?.get('Amount') as UntypedFormArray;
  }

  /** Row builder passed to the Expenses `cm-eh-expandable-grid`. */
  public expenseRowBuilder = (): UntypedFormGroup => buildExpenseRow(this.fb);

  /** Row builder passed to the Expense Details `cm-eh-expandable-grid`. */
  public detailRowBuilder = (): UntypedFormGroup => buildExpenseAmountRow(this.fb, this.customValidators);

  /** The Expenses grid's `(rowExpanded)` also drives which expense the Details grid below shows — the
   *  chrome's own expand/collapse is about that row's editor, but here it doubles as "select". Also fires
   *  after Add and Duplicate (the chrome opens the new/cloned row via the same `rowExpand` path), and the
   *  chrome's own `duplicateRow` already deep-copies nested FormArrays (incl. Amount[]) via
   *  `duplicateFormGroupRow`, so no separate duplication handling is needed here. */
  public onExpenseRowExpanded(index: number): void {
    this.selectedExpenseIndex.set(index);
    this.refreshSelectedExpenseTitle();
  }

  /** Refreshes `selectedExpenseTitle` from the currently-selected Expenses row's Item, per the legacy
   *  caption rule above. Called on selection change and on every `recomputeTotals()` pass, so an in-place
   *  edit to the selected row's Item also relabels the Details grid live. */
  private refreshSelectedExpenseTitle(): void {
    const index = this.selectedExpenseIndex();
    if (index < 0) {
      this.selectedExpenseTitle.set('Details of Expense');
      return;
    }
    const itemName = (this.getArray('Expenses').at(index) as UntypedFormGroup)?.get('Item')?.value?.Name;
    this.selectedExpenseTitle.set(itemName ? `Details for ${itemName}` : 'Details of Expense');
  }

  // --- computed totals -------------------------------------------------------

  private toNumber(value: unknown): number {
    const n = parseFloat(String(value ?? '').replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }

  /** Per-expense line total = Σ child Amounts (ComputeLineItemSum, WorkersComp.vb:2897). */
  expenseLineTotal(expenseIndex: number): number {
    const amounts = this.getExpenseAmounts(expenseIndex);
    if (!amounts) {
      return 0;
    }
    return amounts.controls.reduce((sum, ctrl) => sum + this.toNumber(ctrl.get('Amount')?.value), 0);
  }

  /** Refresh the index-aligned line totals from the current Expenses form state. Also self-heals
   *  `selectedExpenseIndex` once the Expenses array shrinks past it (e.g. the selected row was
   *  deleted) — this fires on every value change, including `removeAt`, so the Details section
   *  never re-renders against a stale/out-of-range row. Also
   *  defaults selection to the 1st Expenses row the first time rows are seen (fresh load or the
   *  hydrate push landing after this tab's own ngOnInit), so Expense Details shows that row's data
   *  by default — without expanding either grid's own row editor (both stay collapsed). */
  private recomputeTotals(): void {
    const expenses = this.getArray('Expenses');
    const totals = expenses.controls.map((_ctrl, i) => this.expenseLineTotal(i));
    expenses.controls.forEach((ctrl, i) => ctrl.get('Total')?.setValue(totals[i], { emitEvent: false }));
    this.expenseTotals.set(totals);
    this.theForm.get('TotalItems')?.setValue(this.totalExpenses(), { emitEvent: false });
    if (this.selectedExpenseIndex() >= expenses.length) {
      this.selectedExpenseIndex.set(-1);
    }
    if (this.selectedExpenseIndex() < 0 && expenses.length > 0) {
      this.selectedExpenseIndex.set(0);
    }
    this.refreshSelectedExpenseTitle();
  }
}
