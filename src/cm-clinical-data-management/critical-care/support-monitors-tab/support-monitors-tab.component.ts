import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  OnInit,
  Output,
} from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { delay, of, take } from 'rxjs';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { CriticalCareEvent } from 'src/cm-model/public-api';
import { buildMonitorRow, buildSupportRow, recomputeRowDays } from '../critical-care-row-builders';

/**
 * Critical Care — Support Systems / Monitors tab (Tab 3).
 *
 * Two `cm-app-grid` instances, structurally identical (a dictionary term + a from/to date pair + a
 * computed day count). Grid-heavy, so MidasTabPushComponent (OnPush + detectChanges()).
 *
 * CF-017: the two grids are near-identical and MUST NOT share state — each binds its own FormArray
 * (`Supports` vs `Monitors`), its own `pTableParam.id` ('CriticalCareSupports' / 'CriticalCareMonitors',
 * which is also how the shared add-row stream is disambiguated), its own `tableInfo`, and its own
 * selected-row index.
 *
 * CF-019 / collapsed-column contract: the collapsed set is ALL FOUR columns (matching legacy's four
 * visible grid columns and the design's four <th>), and the expanded panel re-declares all four as
 * editable controls — which is what makes the two mandatory parent-row fields (term + Start Date)
 * reachable at all. There is no expanded-only field on either grid.
 *
 * CF-018: `SupportTotalDays` / `MonitorTotalDays` are read-only in the UI but PERSISTED, so every date
 * edit recomputes them onto the DTO-mapped control (recomputeRowDays), never only into a display value.
 */
@Component({
  standalone: true,
  selector: 'cm-cc-support-monitors-tab',
  templateUrl: './support-monitors-tab.component.html',
  styleUrls: ['./support-monitors-tab.component.scss'],
  // No `encapsulation` key => Emulated. cm-app-grid sets ViewEncapsulation.None for its own justified
  // reason; that key is deliberately NOT copied onto this consumer.
  imports: [
    CommonModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    CmCoreModule,
    GridComponent,
    SelectFirstInvalidDirective,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SupportMonitorsTabComponent extends MidasTabPushComponent<CriticalCareEvent> implements OnInit {
  /** Emits when a collapse/duplicate was blocked by an invalid open row, per grid, so the parent can
   * raise the shared "Unresolved errors" modal and force-surface the row's required messages. */
  @Output() supportsCollapseAttempted = new EventEmitter<void>();
  @Output() monitorsCollapseAttempted = new EventEmitter<void>();
  /** Emits the newly selected row index per grid so the parent can persist it to the pill. */
  @Output() supportRowSelected = new EventEmitter<number>();
  @Output() monitorRowSelected = new EventEmitter<number>();

  /** Currently selected/expanded row per grid — each block keys to ITS OWN row, not the last touched. */
  public selectedSupportIndex = 0;
  public selectedMonitorIndex = 0;

  /** Two-way flag for the appSelectFirstInvalid directive — focuses the first invalid entry field. */
  public focusInvalidInEntry = false;

  public supportsTableData: Array<customTable> = [];
  public supportsTableParam: pTableParameters;
  public monitorsTableData: Array<customTable> = [];
  public monitorsTableParam: pTableParameters;

  private fb = inject(UntypedFormBuilder);
  private cv = inject(CMValidators);
  private caseManagementService = inject(CmCaseManagementService);

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.initGridConfigs();
    // The shared cm-app-grid raises setNewRow on '+ Add entry' — ONE stream for every grid in the app,
    // disambiguated by pTableId. A shared id here would add a row to both grids at once (CF-017).
    this.subSink.sink = this.caseManagementService
      .getNewRow()
      .subscribe((value: { length: number; pTableId: string }) => {
        this.onAddRow(value?.pTableId, value?.length);
      });
  }

  /* -------- FormArray accessors -------- */
  public get supports(): UntypedFormArray {
    return this.theForm?.get('Supports') as UntypedFormArray;
  }

  public get monitors(): UntypedFormArray {
    return this.theForm?.get('Monitors') as UntypedFormArray;
  }

  public get currentSupportRow(): UntypedFormGroup {
    return this.supports?.at(this.selectedSupportIndex) as UntypedFormGroup;
  }

  public get currentMonitorRow(): UntypedFormGroup {
    return this.monitors?.at(this.selectedMonitorIndex) as UntypedFormGroup;
  }

  /* -------- Row selection -------- */
  public onSupportRowSelected(index: number): void {
    this.selectedSupportIndex = index ?? 0;
    this.supportRowSelected.emit(this.selectedSupportIndex);
    this.detectChanges();
  }

  public onMonitorRowSelected(index: number): void {
    this.selectedMonitorIndex = index ?? 0;
    this.monitorRowSelected.emit(this.selectedMonitorIndex);
    this.detectChanges();
  }

  /* -------- Add row (shared grid -> service -> here) -------- */
  private onAddRow(pTableId: string, length: number): void {
    switch (pTableId) {
      case 'CriticalCareSupports':
        this.supports?.push(buildSupportRow(this.fb, this.cv, undefined, length));
        this.selectedSupportIndex = this.supports.length - 1;
        this.supportRowSelected.emit(this.selectedSupportIndex);
        this.detectChanges();
        this.revealNewRow(`#cm_Support${this.selectedSupportIndex}`);
        break;
      case 'CriticalCareMonitors':
        this.monitors?.push(buildMonitorRow(this.fb, this.cv, undefined, length));
        this.selectedMonitorIndex = this.monitors.length - 1;
        this.monitorRowSelected.emit(this.selectedMonitorIndex);
        this.detectChanges();
        this.revealNewRow(`#cm_Monitor${this.selectedMonitorIndex}`);
        break;
    }
  }

  /**
   * Scroll the freshly added row into view and focus its first field.
   *
   * cm-app-grid only does this on its `else if` branch: because both row builders attach their mandatory
   * validators at construction, a brand-new row is already INVALID, so rowExpand() takes the
   * `isExpandInError` branch — which opens the row but never calls setFocus(). Done here instead so it
   * holds for both grids. The delay lets the grid's own expand animation finish before measuring.
   * There is deliberately NO auto-expand on load (CF-021) — only on an explicit add.
   */
  private revealNewRow(selector: string): void {
    this.subSink.sink = of(null)
      .pipe(delay(250), take(1))
      .subscribe(() => {
        const host = document.querySelector<HTMLElement>(selector);
        host?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        (host?.querySelector('input') ?? host)?.focus();
      });
  }

  /* -------- Computed Total Days (CF-018) -------- */
  /**
   * Recompute the row's persisted Total Days after a date edit, and force the SIBLING date control to
   * re-validate.
   *
   * The second half matters: the ordering rules are CONTROL-level validators
   * (`notAfterOtherDateValidator` / `notBeforeOtherDateValidator` — the mechanism this grid family ships,
   * since `startNotAfterEndValidator` does not exist in this branch), and a control-level validator only
   * re-runs when its OWN control changes. Fixing End Date would otherwise leave a resolved
   * "cannot be after End Date" error stuck on Start Date.
   */
  public onSupportDateChanged(row: UntypedFormGroup): void {
    recomputeRowDays(row, 'SupportStartDate', 'SupportEndDate', 'SupportTotalDays');
    this.revalidateSiblingDates(row, 'SupportStartDate', 'SupportEndDate');
    this.detectChanges();
  }

  public onMonitorDateChanged(row: UntypedFormGroup): void {
    recomputeRowDays(row, 'MonitorStartDate', 'MonitorEndDate', 'MonitorTotalDays');
    this.revalidateSiblingDates(row, 'MonitorStartDate', 'MonitorEndDate');
    this.detectChanges();
  }

  private revalidateSiblingDates(row: UntypedFormGroup, startControl: string, endControl: string): void {
    row?.get(startControl)?.updateValueAndValidity({ emitEvent: false });
    row?.get(endControl)?.updateValueAndValidity({ emitEvent: false });
  }

  /* -------- Collapse block, per grid (CF-021) -------- */
  public onSupportsCollapseAttempted(): void {
    this.supportsCollapseAttempted.emit();
  }

  public onMonitorsCollapseAttempted(): void {
    this.monitorsCollapseAttempted.emit();
  }

  public asGroup(row: AbstractControl): UntypedFormGroup {
    return row as UntypedFormGroup;
  }

  /* -------- Grid configs -------- */
  private initGridConfigs(): void {
    // Collapsed set = ALL FOUR columns, reconciled against legacy's four visible grid columns
    // (CriticalCare.resx grdSupports.ColumnProperties) and the design's four <th>. Widths sum to 12.
    this.supportsTableData = [
      {
        tableHeader: { headerName: 'Support System', headerCssClass: 'col-4', isMandatory: true },
        formControl: 'Support',
      },
      {
        tableHeader: { headerName: 'Start Date', headerCssClass: 'col-3', isMandatory: true },
        formControl: 'SupportStartDate',
      },
      // isMandatory reflects D-9 (design-required), not legacy — legacy has End Date optional.
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-3', isMandatory: true }, formControl: 'SupportEndDate' },
      { tableHeader: { headerName: 'Total Days', headerCssClass: 'col-2' }, formControl: 'SupportTotalDays' },
    ];
    this.supportsTableParam = {
      cssClass: 'color-table',
      // Distinct per instance — a shared id races the two grids on the shared add-row stream.
      id: 'CriticalCareSupports',
      // CF-022: the grid's own cell binding tooltips the CELL VALUE (falling back from DictTerm.Name to
      // the raw value), gated by this flag. Support/monitor terms exceed the rendered column width.
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No support systems have been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'support system',
      deleteTitle: 'support system?',
      tableHeight: '240px',
      heightPro: '240px',
      SelectionRequired: true,
      // An already-invalid row RE-EXPANDS rather than hiding its error behind a summary row.
      isExpandInError: true,
      // Two mandatory columns (three under D-9) mean a fresh row is invalid the instant it is added, so
      // `true` would permanently disable Add after the first row. Containment rests on
      // requiredExpandRowValidation instead (see the template).
      disableAddOnInvalid: false,
    };

    // D-11: the design's column header is plural 'Monitors'; legacy's caption is singular 'Monitor'.
    this.monitorsTableData = [
      { tableHeader: { headerName: 'Monitors', headerCssClass: 'col-4', isMandatory: true }, formControl: 'Monitor' },
      {
        tableHeader: { headerName: 'Start Date', headerCssClass: 'col-3', isMandatory: true },
        formControl: 'MonitorStartDate',
      },
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-3', isMandatory: true }, formControl: 'MonitorEndDate' },
      { tableHeader: { headerName: 'Total Days', headerCssClass: 'col-2' }, formControl: 'MonitorTotalDays' },
    ];
    this.monitorsTableParam = {
      cssClass: 'color-table',
      id: 'CriticalCareMonitors',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No monitors have been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'monitor',
      deleteTitle: 'monitor?',
      tableHeight: '240px',
      heightPro: '240px',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };
  }
}
