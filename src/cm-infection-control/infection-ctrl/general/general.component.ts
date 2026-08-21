import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { constantRDE } from 'src/cm-core/classes/constant';

/** General tab of the Infection Control form. */
@Component({
  standalone: true,
  selector: 'cm-infection-general',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
})
export class InfectionGeneralComponent extends MidasTabComponent<InfectionControl> implements OnInit, OnDestroy {
  /** the expanded-row state for the Agency grid */
  agencyExpandedRow = input<{ ID; Status }>({ ID: -1, Status: false });
  /** the expanded-row state for the Predisposing Treatment grid */
  treatmentExpandedRow = input<{ ID; Status }>({ ID: -1, Status: false });
  /** fired when a treatment date changes so the parent can recompute Total Days */
  treatmentDatesChanged = output<UntypedFormGroup>();

  private readonly cdRef = inject(ChangeDetectorRef);
  public asterisksMessage = constantRDE?.asterisksMessage;
  /**
   * ViewChild references for grids. Used to call `setDefaultMenuItems()` on value changes,
   * which refreshes the context menu's "Duplicate row" enabled/disabled state.
   */
  private readonly agencyGridRef = viewChild<GridComponent>('agencyGridRef');
  private readonly treatmentGridRef = viewChild<GridComponent>('treatmentGridRef');

  /** column + parameter definitions for the Agency grid */
  public agencyTable: Array<customTable> = [];
  public agencyParam: pTableParameters;
  /** column + parameter definitions for the Predisposing Treatment grid */
  public treatmentTable: Array<customTable> = [];
  public treatmentParam: pTableParameters;

  /** Row index whose add-row expansion is still outstanding, keyed by grid id (`pTableParam.id`).
   *  `cm-app-grid.addNewRow` pushes an empty row (the parent's getNewRow handler does the push) and
   *  then, 150ms later, calls its own `rowExpand` for that row. That call runs the expand-row guard
   *  against `FormArray.at(selectedRow)`, and with no row expanded `selectedRow` is -1 — which `at()`
   *  wraps to the LAST row, i.e. the empty row just pushed. It fails the required check and the new
   *  row never opens. Suspending the guard for that one call is safe here rather than a hole in the
   *  validation: the Add button is disabled while the array is invalid (`disableAddOnInvalid` is
   *  unset, so it defaults on — grid.component.html), so every pre-existing row is known-valid at the
   *  moment Add is clicked and the guard has nothing to catch. Every other route out of a row keeps
   *  it — the row's own Close button (`closeRowExpansion`), Duplicate, and clicking a different row.
   */
  private pendingAddRow = new Map<string, number>();

  /** Construct current instance. */
  constructor() {
    super(inject(BsModalService));
    this.setupGridMenuUpdates();
    this.agencyTable = [
      {
        tableHeader: { headerName: 'Agency', headerCssClass: 'col-6', isMandatory: true },
        formControl: 'ReportedAgency',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: { headerName: 'Reported date', headerCssClass: 'col-6' },
        formControl: 'ReportedDate',
      },
    ];
    this.agencyParam = {
      cssClass: 'color-table',
      id: 'Agency',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No agencies have been added.',
      actionsRowFrozen: false,
      addText: 'Add agency',
      editText: 'Add agency',
      deleteText: 'agency',
      deleteTitle: 'agency?',
      tableHeight: '228px',
      heightPro: '228px',
      isExpandInError: true,
    };
    this.treatmentTable = [
      {
        tableHeader: { headerName: 'Treatment', headerCssClass: 'col-4', isMandatory: true },
        formControl: 'Treatment',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Start date', headerCssClass: 'col-3' }, formControl: 'DateTreatmentStarts' },
      { tableHeader: { headerName: 'End date', headerCssClass: 'col-3' }, formControl: 'DateTreatmentStops' },
      {
        tableHeader: { headerName: 'Total days', headerCssClass: 'col-2' },
        formControl: 'TreatmentTotalDays',
        rowCssClass: 'text-end',
      },
    ];
    this.treatmentParam = {
      cssClass: 'color-table',
      id: 'PredispTreatment',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No treatments have been added.',
      actionsRowFrozen: false,
      addText: 'Add treatments',
      editText: 'Add treatments',
      deleteText: 'treatment',
      deleteTitle: 'treatment?',
      tableHeight: '228px',
      heightPro: '228px',
      isExpandInError: true,
    };
  }

  /** Initialization routine. */
  ngOnInit(): void {}

  /** cleanup on destroy */
  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** agencyForm — the Agency form array. */
  public get agencyForm(): UntypedFormArray {
    return this.theForm?.get('Agency') as UntypedFormArray;
  }

  /** treatmentForm — the Predisposing Treatment form array. */
  public get treatmentForm(): UntypedFormArray {
    return this.theForm?.get('PredispTreatment') as UntypedFormArray;
  }

  /** Controls whether the "Add agency" button should be enabled.
   * Following the microbiology results pattern: button is only enabled when not in inquiry mode. */
  canAddAgency = computed<boolean>(() => !this.isInquiry);

  /** Controls whether the "Add treatments" button should be enabled.
   * Following the microbiology results pattern: button is only enabled when not in inquiry mode. */
  canAddTreatment = computed<boolean>(() => !this.isInquiry);

  /** validationError surfaces the message for an invalid control. */
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** expandRowValidation feeds `cm-app-grid[requiredExpandRowValidation]` — off only while that grid's
   *  add-row expansion is outstanding. See pendingAddRow.
   *  @param grid the grid id (`pTableParam.id`)
   */
  public expandRowValidation(grid: string): boolean {
    return !this.pendingAddRow.has(grid);
  }

  /** rowAdded records the index of the row the Add button just appended. The grid emits `newRowAdded`
   *  AFTER the push has happened, so the new row is the last one.
   *  @param grid the grid id (`pTableParam.id`)
   *  @param form the grid's form array
   */
  public rowAdded(grid: string, form: UntypedFormArray): void {
    this.pendingAddRow.set(grid, (form?.length ?? 0) - 1);
  }

  /** rowExpanded restores the guard once the grid reports it expanded the pending row. The index has
   *  to match: the grid re-emits `selectedRowIndex` from its own ngOnChanges/ngAfterViewInit restore
   *  calls (with `expandedRowIndex.ID`, i.e. -1 here), and those land BEFORE the add-row expansion.
   *  @param grid the grid id (`pTableParam.id`)
   *  @param index the row index the grid just acted on
   */
  public rowExpanded(grid: string, index: number): void {
    if (this.pendingAddRow.get(grid) === index) {
      this.pendingAddRow.delete(grid);
    }
  }

  /** onTreatmentDateChange asks the parent to recompute the persisted Total Days value. */
  public onTreatmentDateChange(row: UntypedFormGroup): void {
    this.treatmentDatesChanged.emit(row);
    this.cdRef.detectChanges();
  }

  /** Sets up effects to refresh grid context menus on value changes */
  private setupGridMenuUpdates(): void {
    // Agency grid
    effect(
      (onCleanup) => {
        const arr = this.agencyForm;
        if (!arr) return;
        const sub = arr.valueChanges.subscribe(() => {
          this.agencyGridRef()?.setDefaultMenuItems();
        });
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );

    // Treatment grid
    effect(
      (onCleanup) => {
        const arr = this.treatmentForm;
        if (!arr) return;
        const sub = arr.valueChanges.subscribe(() => {
          this.treatmentGridRef()?.setDefaultMenuItems();
        });
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );
  }
}
