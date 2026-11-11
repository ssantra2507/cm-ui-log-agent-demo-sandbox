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
import { DictSearchIndices, MidasFunctions } from 'projects/cm-midas-api';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MedicationsTestIds } from './medications.testids';

/** Medications grid (legacy `grdMedications`, `MedHxEntry.vb:527`).
 *
 *  `Route` uses a **mode-based** dictionary, preserving legacy's split on the same DTO member
 *  (divergence row 9 / CF-015): `MedicationRoute_509` in entry, `DrugRouteOfAdmin_48` in inquiry. The
 *  host resolves the two datasets and passes whichever applies as `routeDict`.
 *
 *  Frequency and Route are dictionary pickers, not the plain text inputs the Figma expanded panel
 *  shows (divergence row 8) - a text input would widen the value domain and break the `DictTerm`
 *  contract.
 *
 *  Collapsed-column contract: `tableData` and the projected `#medicationExpand` template are two
 *  independently maintained lists.
 */
@Component({
  selector: 'cm-mh-medications',
  standalone: true,
  imports: [CommonModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './medications.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../medical-history-grid.scss',
})
export class MedicalHistoryMedicationsComponent implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = MedicationsTestIds;


  /** The `Medications` FormArray. */
  @Input() theForm: FormGroup;

  @Input() submittedInvalid: boolean = false;

  /** Inquiry (`PMHI`) mode. */
  @Input() isInquiry: boolean;

  /** Restored row-expansion state. */
  @Input() expandedRowIndex: expandRowDetail;

  /** Medication dictionary (`Formulary_47`). */
  @Input() medicationDict: DictLookupAndLookupResults;

  /** Frequency dictionary (`MedicationFrequency_49`). */
  @Input() frequencyDict: DictLookupAndLookupResults;

  /** Route dictionary - mode-based, resolved by the host (see the class comment). */
  @Input() routeDict: DictLookupAndLookupResults;

  /** Row-expansion state changes. */
  @Output() expandedRowIndexChange = new EventEmitter<expandRowDetail>();

  /** CF-021 - an affordance was refused because of unresolved row errors. */
  @Output() blockedRowErrors = new EventEmitter<string>();

  @Input() PhysicianLookup: string | number;
  @Input() functionCode: MidasFunctions;
  @Input() UserOID: string | number;

  /** Physician lookup search index - legacy `MedHxEntry.resx` sets `SearchIndices = CodeOtherNosName`
   *  on the Physician column, which `commondictionary.component.ts:526-530` maps to a Code-first search.
   */
  public physicianSearchIndex: DictSearchIndices = DictSearchIndices.CodeOtherNosName;

  /** Collapsed-row column list. Sortable headers per the design: Medication, Dose, Start Date. */
  public tableData: Array<customTable> = [
    {
      tableHeader: { headerName: 'Medication', headerCssClass: 'mh-col-20', isMandatory: true, isSortEnabled: true },
      formControl: 'Medications',
      rowCssClass: 'word-break-all',
      preferDisplayValue: true,
    },
    {
      tableHeader: { headerName: 'Dose', headerCssClass: 'mh-col-15', isSortEnabled: true },
      formControl: 'Dose',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Frequency', headerCssClass: 'mh-col-15' },
      formControl: 'Frequency',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Route', headerCssClass: 'mh-col-15' },
      formControl: 'Route',
      rowCssClass: 'word-break-all',
    },
    {
      tableHeader: { headerName: 'Start Date', headerCssClass: 'mh-col-15', isSortEnabled: true },
      formControl: 'DateOfMedStart',
    },
    {
      tableHeader: { headerName: 'End Date', headerCssClass: 'mh-col-15' },
      formControl: 'DateOfMedStop',
    },
    {
      tableHeader: { headerName: 'Physician', headerCssClass: 'mh-col-20' },
      formControl: 'OrderingPhysician',
      rowCssClass: 'word-break-all',
    },
  ];

  /** `id` must equal the FormArray name and the host's row-factory method name. */
  public tableParam: pTableParameters = {
    cssClass: 'color-table',
    id: 'Medications',
    dataKey: 'value.FieldID',
    lazy: true,
    responsiveLayout: 'scroll',
    emptyGridMessage: 'No medications have been added.',
    actionsRowFrozen: false,
    addText: 'Add medication',
    editText: 'Edit medication',
    deleteText: 'medication',
    deleteTitle: 'medication?',
    tableHeight: '228px',
    heightPro: '228px',
    headerConfigSort: [
      /* `preferDisplayValue` mirrors the `Medication` column's own `preferDisplayValue: true` above -
       * the collapsed cell shows `DisplayValue` first, so the sort has to follow the same field or the
       * order looks scrambled against what's on screen. */
      { field: 'Medications', dataType: 'string', isDictionary: true, preferDisplayValue: true },
      { field: 'Dose', dataType: 'string' },
      { field: 'DateOfMedStart', dataType: 'date' },
    ],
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

  /** Re-runs the paired date validators so editing either end of the range clears the other's error.
   *  Legacy blocked the keystroke (`MedHxEntry.vb:906-921`); the reactive pair marks the row invalid
   *  instead (divergence row 3), so both controls have to be revalidated together.
   *
   *  Because inline errors are gated on `touched`, an end of the range the user never opened would stay
   *  visually clean while carrying the range error. Marking a now-invalid sibling touched keeps the pair's
   *  message symmetric without pre-reddening a field the user has not reached (the range rule can only
   *  fire once at least one end has a value).
   * @param grid is the row FormGroup being edited
   */
  public revalidateDatePair(grid: FormGroup): void {
    ['DateOfMedStart', 'DateOfMedStop'].forEach((name) => {
      const control = grid?.get(name);
      control?.updateValueAndValidity({ emitEvent: false });
      if (control?.invalid) {
        control.markAsTouched({ onlySelf: true });
      }
    });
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
