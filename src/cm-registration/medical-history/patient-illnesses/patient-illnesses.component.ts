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
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PatientIllnessesTestIds } from './patient-illnesses.testids';

/** Patient Reported Illness grid (legacy `grdPatientIllnesses`, `MedHxEntry.vb:291`).
 *
 *  `PatientIdentifiedIllnesses[].StatusOfIllness` has **no column here** - it belongs to the legacy
 *  `MHPLE` form, which stays on the WinForms client and is live in production. The row FormGroup
 *  therefore carries a `StatusOfIllness` control with no UI so the value round-trips untouched;
 *  dropping it would silently erase data the legacy form wrote (see `legacy-roundtrip-pattern.md` §5a).
 *
 *  Collapsed-column contract: `tableData` and the projected `#illnessExpand` template are two
 *  independently maintained lists.
 */
@Component({
  selector: 'cm-mh-patient-illnesses',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './patient-illnesses.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../medical-history-grid.scss',
})
export class MedicalHistoryPatientIllnessesComponent implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = PatientIllnessesTestIds;


  /** The `PatientIdentifiedIllnesses` FormArray. */
  @Input() theForm: FormGroup;

  /** Inquiry (`PMHI`) mode. */
  @Input() isInquiry: boolean;

  /** Restored row-expansion state. */
  @Input() expandedRowIndex: expandRowDetail;

  /** Row-expansion state changes. */
  @Output() expandedRowIndexChange = new EventEmitter<expandRowDetail>();

  /** CF-021 - an affordance was refused because of unresolved row errors. */
  @Output() blockedRowErrors = new EventEmitter<string>();

  /** Collapsed-row column list. `StatusOfIllness` is deliberately absent - it is carry-through only. */
  public tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Patient Identified Illness', headerCssClass: 'mh-col-50', isMandatory: true },
      formControl: 'PatientIdentifiedIllness',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Date', headerCssClass: 'mh-col-50' },
      formControl: 'DateOfIllness',
    },
  ];

  /** `id` must equal the FormArray name and the host's row-factory method name. */
  public tableParam: pTableParameters = {
    cssClass: 'color-table',
    id: 'PatientIdentifiedIllnesses',
    dataKey: 'value.FieldID',
    lazy: true,
    emptyGridMessage: 'No patient reported illnesses have been added.',
    actionsRowFrozen: false,
    addText: 'Add illness',
    editText: 'Edit illness',
    deleteText: 'illness',
    deleteTitle: 'illness?',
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
