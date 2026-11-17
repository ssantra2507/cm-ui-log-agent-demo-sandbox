import { CommonModule } from '@angular/common';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AllergiesTestIds } from './allergies.testids';

/** Allergy Details grid (legacy `grdAllergies`, `MedHxEntry.vb:403`).
 *  Collapsed-column contract (`common-grid-pattern.md` §1): `tableData` below and the projected
 *  `#allergyExpand` template are two independently maintained lists - a column added to one must be
 *  added to the other or it silently disappears from the other view.
 */
@Component({
  selector: 'cm-mh-allergies',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './allergies.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../medical-history-grid.scss',
})
export class MedicalHistoryAllergiesComponent implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = AllergiesTestIds;


  /** The `Allergies` FormArray - `cm-app-grid` declares its `theForm` input as a FormGroup. */
  @Input() theForm: FormGroup;

  /** Inquiry (`PMHI`) mode - grid affordances are disabled. */
  @Input() isInquiry: boolean;

  /** Restored row-expansion state (pill restore). */
  @Input() expandedRowIndex: expandRowDetail;

  /** Allergies dictionary (`Allergies_218`). */
  @Input() allergyDict: DictLookupAndLookupResults;

  /** Reaction dictionary (`MedicationReaction_46`). */
  @Input() reactionDict: DictLookupAndLookupResults;

  /** Row-expansion state changes, persisted by the host for pill restore. */
  @Output() expandedRowIndexChange = new EventEmitter<expandRowDetail>();

  /** CF-021 - the grid refused an affordance because the row still has unresolved errors. */
  @Output() blockedRowErrors = new EventEmitter<string>();

  /** Collapsed-row column list. */
  public tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Allergy', headerCssClass: 'mh-col-33', isMandatory: true },
      formControl: 'Allergy',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Date', headerCssClass: 'mh-col-33' },
      formControl: 'DateOfReaction',
    },
    {
      tableHeader: { headerName: 'Reactions', headerCssClass: 'mh-col-33' },
      formControl: 'Reaction',
      rowCssClass: 'word-break-all',
    },
  ];

  /** `id` must equal the FormArray name AND the host's row-factory method name - `addNewRow` round-trips
   *  it through `CmCaseManagementService.setNewRow` and the host indexes itself by that string.
   */
  public tableParam: pTableParameters = {
    cssClass: 'color-table',
    id: 'Allergies',
    dataKey: 'value.FieldID',
    lazy: true,
    emptyGridMessage: 'No allergies have been added.',
    actionsRowFrozen: false,
    addText: 'Add allergy',
    editText: 'Edit allergy',
    deleteText: 'allergy',
    deleteTitle: 'allergy?',
    tableHeight: '228px',
    heightPro: '228px',
    headerConfigSort: [],
    isExpandInError: true,
    searchData: {},
  };

  /** Surfaces the control's validation message.
   * @param field is the control to describe
   * @returns the message, or false when the control is valid
   */
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** Bubbles the grid's expansion state up to the host.
   * @param status is the row id + expanded flag
   */
  public setExpandedRowFromStore(status: expandRowDetail): void {
    this.expandedRowIndexChange.emit(status);
  }
  /** Certification / Avoidable-Denied convention: toggle the whole FormArray's Angular disabled
   *  state directly on `isInquiry`. No `enableDependantGrids` re-enable - expand/collapse never needs
   *  the form enabled (`GridComponent.rowExpand` only checks `theForm.status !== 'PENDING'`), and
   *  re-enabling here would cascade through `cm-date`/`cm-text`'s `setDisabledState` and defeat the
   *  template's `[disabled]="isInquiry"` bindings. */
  public ngOnChanges(): void {
    if (this.isInquiry) {
      this.theForm?.disable();
    } else {
      this.theForm?.enable();
    }
  }
}
