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
import { ImmunizationsTestIds } from './immunizations.testids';

/** Immunization History grid (legacy `grdImmunizations`, `MedHxEntry.vb:179`).
 *  The column label is "Immunization" - the Figma render's "Immunication" is a typo and is rejected
 *  (divergence row 12).
 *  Collapsed-column contract: `tableData` and the projected `#immunizationExpand` template are two
 *  independently maintained lists.
 */
@Component({
  selector: 'cm-mh-immunizations',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './immunizations.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../medical-history-grid.scss',
})
export class MedicalHistoryImmunizationsComponent implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = ImmunizationsTestIds;


  /** The `Immunizations` FormArray. */
  @Input() theForm: FormGroup;

  /** Inquiry (`PMHI`) mode. */
  @Input() isInquiry: boolean;

  /** Restored row-expansion state. */
  @Input() expandedRowIndex: expandRowDetail;

  /** Immunization dictionary (`Immunization_510`). */
  @Input() immunizationDict: DictLookupAndLookupResults;

  /** Row-expansion state changes. */
  @Output() expandedRowIndexChange = new EventEmitter<expandRowDetail>();

  /** CF-021 - an affordance was refused because of unresolved row errors. */
  @Output() blockedRowErrors = new EventEmitter<string>();

  /** Collapsed-row column list. */
  public tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Immunization', headerCssClass: 'mh-col-50', isMandatory: true },
      formControl: 'Immunization',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Date', headerCssClass: 'mh-col-50' },
      formControl: 'DateOfImmunization',
    },
  ];

  /** `id` must equal the FormArray name and the host's row-factory method name. */
  public tableParam: pTableParameters = {
    cssClass: 'color-table',
    id: 'Immunizations',
    dataKey: 'value.FieldID',
    lazy: true,
    emptyGridMessage: 'No immunizations have been added.',
    actionsRowFrozen: false,
    addText: 'Add immunization',
    editText: 'Edit immunization',
    deleteText: 'immunization',
    deleteTitle: 'immunization?',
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
   *  state directly on `isInquiry`. No `enableDependantGrids` re-enable needed. */
  public ngOnChanges(): void {
    if (this.isInquiry) {
      this.theForm?.disable();
    } else {
      this.theForm?.enable();
    }
  }
}
