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
import { DiagnosticTestsTestIds } from './diagnostic-tests.testids';

/** Diagnostic Test History grid (legacy `grdTests`, `MedHxEntry.vb:639`).
 *  The Figma expanded panel for this section shows Allergy / Date / Reactions - a design copy-paste
 *  error (divergence row 20); the implemented panel is Diagnostic Test / Date / Results.
 *  Collapsed-column contract: `tableData` and the projected `#diagnosticTestExpand` template are two
 *  independently maintained lists.
 */
@Component({
  selector: 'cm-mh-diagnostic-tests',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './diagnostic-tests.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../medical-history-grid.scss',
})
export class MedicalHistoryDiagnosticTestsComponent implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = DiagnosticTestsTestIds;


  /** The `DiagnosticTests` FormArray. */
  @Input() theForm: FormGroup;

  /** Inquiry (`PMHI`) mode. */
  @Input() isInquiry: boolean;

  /** Restored row-expansion state. */
  @Input() expandedRowIndex: expandRowDetail;

  /** Diagnostic Test dictionary (`DiagnosticTest_511`). */
  @Input() diagnosticTestDict: DictLookupAndLookupResults;

  /** Row-expansion state changes. */
  @Output() expandedRowIndexChange = new EventEmitter<expandRowDetail>();

  /** CF-021 - an affordance was refused because of unresolved row errors. */
  @Output() blockedRowErrors = new EventEmitter<string>();

  /** Collapsed-row column list. */
  public tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Diagnostic Test', headerCssClass: 'mh-col-33', isMandatory: true },
      formControl: 'DiagnosticTest',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Date', headerCssClass: 'mh-col-33' },
      formControl: 'DateOfTest',
    },
    {
      tableHeader: { headerName: 'Results', headerCssClass: 'mh-col-33' },
      formControl: 'TestResult',
      rowCssClass: 'word-break-all',
    },
  ];

  /** `id` must equal the FormArray name and the host's row-factory method name. */
  public tableParam: pTableParameters = {
    cssClass: 'color-table',
    id: 'DiagnosticTests',
    dataKey: 'value.FieldID',
    lazy: true,
    emptyGridMessage: 'No diagnostic tests have been added.',
    actionsRowFrozen: false,
    addText: 'Add diagnostic',
    editText: 'Edit diagnostic',
    deleteText: 'diagnostic test',
    deleteTitle: 'diagnostic test?',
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
