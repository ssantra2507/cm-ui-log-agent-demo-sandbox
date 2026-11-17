import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnDestroy, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { Subscription } from 'rxjs';
import { filter, take } from 'rxjs/operators';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { confirmDeleteRow } from 'src/cm-core/classes/grid-messages';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ExpenseGridTestIds } from './expense-grid.testids';

/** Master-detail grid for Claims Management expenses. The parent table lists expense
 * categories (Item, Source, computed Subtotal); selecting a row reveals the
 * "Details for [Item]" child table where individual amounts (Date, Amount, Comments)
 * are entered. Mirrors the legacy WinForms grdExpenses / grdDetails dependent-grid pair.
 */
@Component({
  standalone: true,
  selector: 'cm-claims-expense-grid',
  templateUrl: './expense-grid.component.html',
  styleUrls: ['./grids.scss'],
  imports: [CommonModule, ReactiveFormsModule, TableModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ClaimsExpenseGridComponent implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = ExpenseGridTestIds;

  /** The Expenses form array (each row holds Item, Source and an AmtExpended detail array). */
  @Input() rows: UntypedFormArray;
  /** Whether the grid is read-only. */
  @Input() isInquiry: boolean;
  /** Parent's `submittedInvalid` flag, so required-field errors surface only after a save attempt. */
  @Input() submittedInvalid = false;

  /** Emits when the user adds an expense (parent) row. */
  @Output() addRow = new EventEmitter<void>();
  /** Emits the expense row index when the user removes a parent row. */
  @Output() removeRow = new EventEmitter<number>();
  /** Emits the expense row index when the user duplicates a parent row (AB#1711218). */
  @Output() duplicateRow = new EventEmitter<number>();
  /** Emits the expense row index when the user adds a detail row. */
  @Output() addDetail = new EventEmitter<number>();
  /** Emits (expenseIndex, detailIndex) when the user removes a detail row. */
  @Output() removeDetail = new EventEmitter<{ expenseIndex: number; detailIndex: number }>();
  /** Emits (expenseIndex, detailIndex) when the user duplicates a detail row. */
  @Output() duplicateDetail = new EventEmitter<{ expenseIndex: number; detailIndex: number }>();

  /** Currently selected parent expense row (drives the detail table); -1 = none. */
  selectedIndex = -1;

  /** Whether the detail panel below the grid is expanded or collapsed. */
  detailExpanded = true;

  // AB#1706788: Files is a per-detail-row attachment (legacy grdDetails column 4, ClaimsMgmt.vb:2344;
  // confirmed the parent grdExpenses row has no rendered Files column, only a dormant DependentFields
  // mapping) — wired the same way accordion-grid.component.ts wires row-level file attachments.
  private fileFns = new Filefunctions();
  private attachModalRef: BsModalRef;

  /** AB#1706788: watches the selected row's Item control so a blank detail row seeds the moment Item
   *  is picked, not just at initial `selectRow`. Torn down/re-subscribed every time `selectedIndex`
   *  changes, since it must always track only the currently open row. */
  private itemSub: Subscription;

  /** Subscription auto-selecting the first row once the initially-empty `rows` FormArray (see
   *  `claims-mgmt.component.ts` `hydrateClaims()`) is populated from the load call — `rows` itself
   *  is never reassigned, so `ngOnChanges` won't refire; `valueChanges` is what actually signals
   *  the `.push()`ed rows arriving. */
  private rowsLoadedSub: Subscription;

  constructor(private modalService: BsModalService) {}

  ngOnInit(): void {
    if (this.rows.length > 0) {
      this.focusRow(0);
      return;
    }
    this.rowsLoadedSub = this.rows.valueChanges
      .pipe(
        filter(() => this.rows.length > 0),
        take(1)
      )
      .subscribe(() => this.focusRow(0));
  }

  ngOnDestroy(): void {
    this.itemSub?.unsubscribe();
    this.rowsLoadedSub?.unsubscribe();
  }

  /** Casts a row control to a FormGroup for the template. */
  asGroup(control: unknown): UntypedFormGroup {
    return control as UntypedFormGroup;
  }

  /** True when the cell control has an error worth showing (mirrors `ModuleComponent.hasError`). */
  hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid);
  }

  /** Inline error message for a cell control (mirrors `ModuleComponent.validationError`). */
  validationError(field: AbstractControl, fieldLabel = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }

  /** Selects an expense row to show its details; auto-expands the detail panel. Seeds one blank
   *  detail row when the expense has none yet, so "Expense Details" never opens empty (user request,
   *  2026-08-02) — the row builder lives on the parent (`claims-mgmt.component.ts`), so ask for it via
   *  the existing `addDetail` output rather than duplicating `buildExpenseDetailRow()` here. Only seeds
   *  when Item is already chosen (see `hasItem`) — otherwise a blank detail row would let the user enter
   *  expense details against no Item at all. */
  selectRow(index: number): void {
    if (this.selectedIndex === index) {
      this.itemSub?.unsubscribe();
      this.selectedIndex = -1;
    } else {
      this.focusRow(index);
    }
  }

  /** Selects a row without the click-to-deselect toggle — used for `(focusin)` on the row, so tabbing
   *  or clicking into the typeahead dropdown (which renders detached to `<body>` and never bubbles a
   *  click back through the `<tr>`) still highlights the row it belongs to. */
  focusRow(index: number): void {
    if (this.selectedIndex === index) {
      return;
    }
    this.itemSub?.unsubscribe();
    this.selectedIndex = index;
    this.detailExpanded = true;
    this.seedDetailIfItemPresent(index);
    const itemControl = (this.rows.at(index) as UntypedFormGroup)?.get('Item');
    this.itemSub = itemControl?.valueChanges.subscribe(() => this.seedDetailIfItemPresent(index));
  }

  /** Seeds one blank detail row the moment Item has a real value and no details exist yet — covers
   *  both the initial `selectRow` and Item being picked afterward via `itemSub` (user request,
   *  2026-08-02: details can't be entered until an Item is chosen). */
  private seedDetailIfItemPresent(index: number): void {
    if (this.hasItem(index) && (this.details(index)?.length ?? 0) === 0) {
      this.addDetail.emit(index);
    }
  }

  /** True once the expense row at `index` has an Item selected (legacy-empty dictionary entries carry
   *  `OID: 0` — see `emptyDictEntry` in `modulecomponent.ts`/`tab-component.ts`). Gates whether "Expense
   *  Details" is shown at all, so details can't be entered against no Item (user request, 2026-08-02). */
  hasItem(index: number): boolean {
    const item = (this.rows.at(index) as UntypedFormGroup)?.get('Item')?.value as { OID?: number };
    return !!(item?.OID && item.OID > 0);
  }

  toggleDetail(): void {
    this.detailExpanded = !this.detailExpanded;
  }

  /** The AmtExpended detail array for a given expense row. */
  details(index: number): UntypedFormArray {
    return (this.rows.at(index) as UntypedFormGroup)?.get('AmtExpended') as UntypedFormArray;
  }

  /** Sum of a single expense row's detail amounts (the row subtotal). */
  subtotal(index: number): number {
    return (this.details(index)?.controls ?? []).reduce((acc, d) => {
      const n = parseFloat(String((d as UntypedFormGroup).get('AmtExpendedItem')?.value ?? '').replace(/,/g, ''));
      return acc + (isNaN(n) ? 0 : n);
    }, 0);
  }

  /** Formats an amount as #,##0.00. */
  formatAmount(amount: number): string {
    return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /** Display label for the selected expense (its Item name), used in the detail caption. */
  get selectedItemName(): string {
    if (this.selectedIndex < 0) {
      return '';
    }
    const item = (this.rows.at(this.selectedIndex) as UntypedFormGroup)?.get('Item')?.value as { Name?: string };
    return item?.Name ?? '';
  }

  /** Row-action menu shown by `sympl-quick-menu` on the collapsed row (see `common-components.md`),
   * per AB#1711218 — replaces the bare Delete icon so Duplicate is reachable. */
  get rowMenuItems() {
    return [
      { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate' },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete' },
    ];
  }

  onRowMenuSelected(menuItemKey: string, index: number): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow.emit(index);
        return;
      case 'Delete':
        this.onRemoveRow(index);
        return;
    }
  }

  /** Confirms with the shared "Delete expense?" modal (parity with Certification / AB#1710186's WC fix)
   *  before removing an expense row and clearing the selection if it pointed at/after that row. */
  onRemoveRow(index: number): void {
    confirmDeleteRow(this.modalService, 'expense').subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      this.removeRow.emit(index);
      if (this.selectedIndex === index) {
        this.selectedIndex = -1;
        this.itemSub?.unsubscribe();
      } else if (this.selectedIndex > index) {
        this.selectedIndex--;
      }
    });
  }

  /** AB#1706788: number of attachments on a given detail row of the currently selected expense. */
  detailFileCount(detailIndex: number): number {
    const detail = this.details(this.selectedIndex)?.at(detailIndex) as UntypedFormGroup;
    return detail ? this.fileFns.CountFiles(detail) : 0;
  }

  /** AB#1706788: opens the attachment modal for a detail row of the currently selected expense. */
  attachDetailFiles(detailIndex: number): void {
    const detail = this.details(this.selectedIndex)?.at(detailIndex) as UntypedFormGroup;
    if (detail) {
      this.fileFns.AttachFile(detail, this.attachModalRef, this.isInquiry, 'Expense Detail', this.modalService, ['Files']);
    }
  }

  /** Confirms with the shared "Delete expense detail?" modal (parity with Certification / AB#1710186's WC
   *  fix) before removing a detail row. Deleting the last remaining row shows the "No details have been
   *  added." empty state rather than re-seeding a fresh blank row (user request, AB#1715142). */
  onRemoveDetail(expenseIndex: number, detailIndex: number): void {
    confirmDeleteRow(this.modalService, 'expense detail').subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      this.removeDetail.emit({ expenseIndex, detailIndex });
    });
  }

  /** Row-action menu shown by `sympl-quick-menu` on each detail row, mirroring the parent Expense
   *  grid's Duplicate/Delete menu (AB#1715142). */
  get detailRowMenuItems() {
    return [
      { text: 'Duplicate row', icon: 'pi si-copy', key: 'Duplicate' },
      { text: 'Delete', icon: 'pi si-trash-2', key: 'Delete' },
    ];
  }

  onDetailRowMenuSelected(menuItemKey: string, expenseIndex: number, detailIndex: number): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateDetail.emit({ expenseIndex, detailIndex });
        return;
      case 'Delete':
        this.onRemoveDetail(expenseIndex, detailIndex);
        return;
    }
  }
}
