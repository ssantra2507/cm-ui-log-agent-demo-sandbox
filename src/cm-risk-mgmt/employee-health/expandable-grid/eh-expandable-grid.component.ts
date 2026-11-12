import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormControl, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table } from 'primeng/table';
import { timer } from 'rxjs';
import { take } from 'rxjs/operators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  confirmDeleteRow,
  hiddenInvalidRowMessage,
  revalidateRow,
  showUnresolvedErrorsModal,
} from 'src/cm-core/classes/grid-messages';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { defaultExpandableRowMenuItems, duplicateFormGroupRow, withRowId } from 'src/cm-core/classes/expandable-row';
import { EhExpandableGridTestIds } from './eh-expandable-grid.testids';

/** Reusable expandable-row grid chrome for Employee Health (Immunizations, StdDxTests, Injuries,
 *  CommunicableExposures, Interviews). Owns the PrimeNG single-expand table shell, the title +
 *  "Add X" button, the chevron/expand column, the Files column, and the expansion-row wrapper
 *  (Add/Edit header + Delete + Close + expandedContainer). The bespoke summary/detail markup is
 *  projected via template inputs. Row expansion is keyed by the per-row _rowId (dataKey="_rowId").
 *
 *  Projected templates MUST self-establish their reactive-form context (e.g. wrap cells in
 *  [formGroup]="row"): ngTemplateOutlet embedded views resolve ControlContainer from their
 *  DECLARATION context (the tab component), not this chrome's formGroupName. */
@Component({
  selector: 'cm-eh-expandable-grid',
  standalone: true,
  imports: [CommonModule, CmCoreModule, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './eh-expandable-grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./eh-expandable-grid.component.scss'],
})
export class EhExpandableGridComponent extends MidasTabPushComponent<unknown> implements AfterViewInit, OnChanges {
  readonly testIds: Readonly<Record<string, string>> = EhExpandableGridTestIds;

  /** Form-array name (e.g. 'Immunizations') under theForm. */
  @Input() arrayName: string;
  /** True while the host tab is the active pill. Pass through `activeTabHeading === '<Heading>'` from
   *  the page (not the tab child) — a pill-navigation ARRIVAL re-surfaces a collapsed invalid row so it
   *  isn't hidden behind the tab switch. Defaults false so a grid with no binding never auto-expands. */
  @Input() tabIsSelected = false;
  /** Grid title header (e.g. 'Immunizations', 'Std Diagnostic Tests'). */
  @Input() titleValue: string;
  /** Singular entity label used in the expansion header: "Add {label}" / "Edit {label}". */
  @Input() entityLabel: string;
  /** Full "Add X" button text. */
  @Input() addButtonText: string;
  /** Empty-grid message. */
  @Input() emptyMessage: string;
  /** Count of the chevron column plus the caller's own `headerTemplate` columns — i.e. everything
   *  EXCEPT Files and Actions. `expandedColspan` adds those two back in itself based on `hideFiles` /
   *  `isInquiry`, so this input never has to be recomputed when either of those flags changes. */
  @Input() columnCount: number;
  /** Title used for the row-level attach-files modal. Unused when `hideFiles` is set. */
  @Input() fileTitle: string;
  /** Suppresses the Files column entirely — for grids whose rows carry no attachments (e.g. WC's
   *  Off Work Days / Restricted Days). Default false preserves every existing Employee Health grid. */
  @Input() hideFiles = false;
  /** Shows a Duplicate button in the expanded-row header (alongside Delete/Files/Close) — the collapsed
   *  row's `sympl-quick-menu` already offers Duplicate via `defaultExpandableRowMenuItems`, but the
   *  expanded editor header had no equivalent until WC's Expenses grids needed one. Off by default so the
   *  five existing EH consumers (Immunizations, Injuries, StdDxTests, CommunicableExposures, Interviews)
   *  are unaffected. */
  @Input() hasDuplicate = false;
  /** Adds a chevron to the title header that collapses/expands the whole grid — the
   *  `claims-mgmt/general` `.collapsible` idiom (per `common-layout-pattern.md`), opt-in so the four
   *  existing flat-header EH consumers (Injuries, CommunicableExposures, Interviews, and StdDxTests
   *  today) are unaffected. Off by default. */
  @Input() collapsible = false;

  /** Whether a `collapsible` grid's body is shown. Starts open so the first render still shows data. */
  sectionOpen = true;
  /** Builds a fresh row FormGroup for this grid (supplied by the tab; wraps buildEmployeeHealthRow). */
  @Input() rowBuilder: () => UntypedFormGroup;

  /** Extra header <th>s beyond the chevron + Files columns. */
  @Input() headerTemplate: TemplateRef<unknown>;
  /** Summary <td>s beyond the chevron + Files columns. Context: { $implicit: row, i }. */
  @Input() summaryTemplate: TemplateRef<unknown>;
  /** Expansion detail content (inside expandedContainer). Context: { $implicit: row, i }. */
  @Input() detailTemplate: TemplateRef<unknown>;

  /** Emitted when a row is expanded (index) so tabs can apply row-level validators on expand. */
  @Output() rowExpanded = new EventEmitter<number>();

  /** Emitted when a Close / row-swap / Add was blocked because the open row still holds invalid data.
   *  The grid raises the shared "Unresolved errors" modal itself; this exists so a tab can add its own
   *  follow-through. No consumer wires it today. */
  @Output() collapseAttempted = new EventEmitter<void>();

  /** Mirrors this grid's `blockedRowErrors` onto the host tab. The detail cells are *projected* templates,
   *  so their `hasError` / `validationError` resolve against the TAB's declaration context, not this
   *  chrome's — the flag has to travel outwards or the blocked row's mandatory-field messages stay hidden. */
  @Output() blockedRowErrorsChange = new EventEmitter<boolean>();

  @ViewChild('table') table: Table;

  /** One expanded index per grid (transient; HCM Certification pattern). */
  expandedRowIndex = -1;

  private attachModalRef: BsModalRef;

  /** Row-action menu shown by `sympl-quick-menu` on the collapsed row (see `common-components.md`).
   *  Overridable per-caller (e.g. WC's Treatment tab drops Duplicate for its off-work/restricted grids). */
  @Input() rowMenuItems = defaultExpandableRowMenuItems;

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef, private fb: UntypedFormBuilder) {
    super(modalService, cdRef);
  }

  public onRowMenuSelected(menuItemKey: string, index: number): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(index);
        return;
      case 'Delete':
        this.removeRow(index);
        return;
    }
  }

  /** The FormArray backing this grid. */
  public getArray(): UntypedFormArray {
    return this.theForm.get(this.arrayName) as UntypedFormArray;
  }

  /** The row group currently open in the inline editor; null when every row is collapsed. */
  public get expandedRow(): UntypedFormGroup | null {
    return this.expandedRowIndex >= 0 ? (this.getArray()?.at(this.expandedRowIndex) as UntypedFormGroup) : null;
  }

  /** True when the open editor row holds invalid data — gates Close and the chevron. */
  public get expandedRowInvalid(): boolean {
    return !!this.expandedRow?.invalid;
  }

  /** True when ANY row in this grid is invalid — gates "Add …" only. Whole-array scope matches the
   *  Avoidable/Denied entries grid and the certification grid, so the user can't stack fresh rows on
   *  top of a known-bad one. */
  public get gridInvalid(): boolean {
    return !!this.getArray()?.invalid;
  }

  /** True when Add is disabled but no editor is open — the offending row arrived invalid from the
   *  server. Drives the hint text so a disabled Add is never unexplained; the row carries `.invalid-row`. */
  public get hasHiddenInvalidRow(): boolean {
    return this.gridInvalid && this.expandedRowIndex < 0;
  }

  /** Hint text for the disabled-Add case; see `hiddenInvalidRowMessage` in grid-messages.ts. */
  public get hiddenInvalidRowMessage(): string {
    return hiddenInvalidRowMessage(this.entityLabel);
  }

  /** Re-surfaces a collapsed invalid row when the host tab becomes active again — a grid's invalid
   *  row must not stay hidden behind a tab switch. No-op unless a row is actually hidden-invalid, so
   *  calling this on a clean grid or one already mid-edit is always safe. Reacts to `tabIsSelected`
   *  itself (rather than each tab wiring a ViewChild + ngOnChanges) so every consumer gets this for free
   *  just by binding `[tabIsSelected]="activeTabHeading === '<Heading>'"`. `isFirstChange()` keeps this
   *  off the initial render / pill-restore path — only a genuine pill click re-expands. */
  public expandFirstInvalidRow(): void {
    if (!this.hasHiddenInvalidRow) {
      return;
    }
    const invalidIndex = this.getArray()?.controls.findIndex((c) => c.invalid);
    if (invalidIndex >= 0) {
      this.rowExpand(invalidIndex);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes?.tabIsSelected?.currentValue && !changes?.tabIsSelected?.isFirstChange()) {
      this.expandFirstInvalidRow();
    }
  }

  /** Revalidates the open row and, if it is still invalid, surfaces its errors, tells the user why they
   *  are stuck, and reports that the caller should abort.
   *  @return true when the pending action must be blocked
   */
  private blockRowExit(row: AbstractControl = this.expandedRow): boolean {
    if (!revalidateRow(row)) {
      this.setBlockedRowErrors(false);
      return false;
    }
    this.setBlockedRowErrors(true);
    showUnresolvedErrorsModal(this.modalService);
    this.collapseAttempted.emit();
    return true;
  }

  /** Sets the force-surface flag on this chrome AND on the host tab (whose declaration context the
   *  projected detail cells' `hasError` resolves against). */
  private setBlockedRowErrors(value: boolean): void {
    this.blockedRowErrors = value;
    this.blockedRowErrorsChange.emit(value);
  }

  /** Expands a row. A swap away from an invalid open row is refused — re-expanding the SAME row is
   *  always allowed, so the offender stays reachable. `rowExpanded` only fires on the unblocked path;
   *  a refused swap must not trigger the tabs' expand-time validator application. */
  public rowExpand(index: number): void {
    if (this.expandedRowIndex !== index && this.blockRowExit()) {
      return;
    }
    if (this.table?.value?.length > 0) {
      this.table.toggleRow(this.table.value[index]);
      this.expandedRowIndex = index;
    }
    this.rowExpanded.emit(index);
  }

  /** Bound expand callback exposed via template context so projected summary display cells
   *  (e.g. Immunizations' click-to-expand columns) can trigger expansion of the chrome's row. */
  public expandCb = (index: number): void => this.rowExpand(index);

  /** Collapses the open row. Refused while the row holds invalid data — the user stays in it until it is
   *  fixed or deleted (Delete is the escape hatch and is never disabled). */
  public closeRowExpansion(index: number): void {
    if (this.blockRowExit(this.getArray()?.at(index))) {
      return;
    }
    if (this.table?.value?.length > 0) {
      this.table.toggleRow(this.table.value[index]);
      this.expandedRowIndex = -1;
    }
  }

  public isNewRow(index: number): boolean {
    return !!(this.getArray().at(index) as UntypedFormGroup)?.get('isNew')?.value;
  }

  /** addRow appends a blank row and auto-expands it for editing. No-op in inquiry mode — the Add
   *  button is hidden there, but the method must refuse too (AB#1707171). Also refuses while any row in
   *  the grid is invalid: the push has to be rejected BEFORE it happens, or `rowExpand` would then refuse
   *  to open the row that was just added. */
  public addRow(): void {
    if (this.isInquiry || this.gridInvalid) {
      return;
    }
    const fa = this.getArray();
    const row = this.rowBuilder();
    row.addControl('isNew', new FormControl(true));
    fa.push(row);
    fa.markAsDirty();
    const newIndex = fa.length - 1;
    timer(0)
      .pipe(take(1))
      .subscribe(() => this.rowExpand(newIndex));
  }

  /** removeRow confirms with the shared "Delete <entity>?" modal (AB#1710186, mirroring Certification's
   *  removeCertification()) before deleting a row. No-op in inquiry mode — the Delete affordance is hidden
   *  there. Never gated on validity: Delete is the escape hatch out of a row the containment guards won't
   *  let the user leave — the confirm step doesn't change that, it only guards against an accidental click. */
  public removeRow(index: number): void {
    if (this.isInquiry) {
      return;
    }
    confirmDeleteRow(this.modalService, this.entityLabel).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      const fa = this.getArray();
      fa.removeAt(index);
      fa.markAsDirty();
      if (this.expandedRowIndex === index) {
        this.expandedRowIndex = -1;
      }
      this.setBlockedRowErrors(false);
    });
  }

  /** Clones a row in place (the modern analog of legacy MGrid's Cut+Paste, per AB#1711218). Copies every
   *  control's value and validators, including nested FormArrays (e.g. Files), and expands the clone for
   *  editing. Mirrors `avoidable-denied/grid/grid.component.ts:474-524`'s clone-with-nested-array approach.
   *  Re-stamped with a fresh `_rowId` — `duplicateFormGroupRow` only deep-copies form controls, so without
   *  this the clone inherits no `_rowId` at all and PrimeNG's `dataKey="_rowId"` treats every row missing
   *  one as the SAME row, expanding them all together. */
  public duplicateRow(index: number): void {
    if (this.isInquiry) {
      return;
    }
    const fa = this.getArray();
    const clonedFormGroup = withRowId(duplicateFormGroupRow(this.fb, fa.at(index) as UntypedFormGroup));
    clonedFormGroup.addControl('isNew', new FormControl(true));

    fa.insert(index + 1, clonedFormGroup);
    fa.markAsDirty();
    timer(0)
      .pipe(take(1))
      .subscribe(() => this.rowExpand(index + 1));
  }

  /** Total columns spanned by the expanded-row editor / empty-row message: the caller's collapsed
   *  columns plus whichever of Files / Actions actually render (Files hidden via `hideFiles`; Actions
   *  hidden in inquiry mode). */
  public get expandedColspan(): number {
    return this.columnCount + (this.hideFiles ? 0 : 1) + (this.isInquiry ? 0 : 1);
  }

  /** Row-scoped file count for the row "Files (n)" button label. */
  public countRowFiles(index: number): number {
    const row = this.getArray()?.at(index) as UntypedFormGroup;
    return row ? this.CountFiles(row) : 0;
  }

  /** Open the attach-files modal for a specific row (each row owns its Files FormArray). */
  public attachRowFiles(index: number): void {
    const row = this.getArray()?.at(index) as UntypedFormGroup;
    if (row) {
      this.AttachFile(row, this.attachModalRef, this.isInquiry, this.fileTitle);
    }
  }
}
