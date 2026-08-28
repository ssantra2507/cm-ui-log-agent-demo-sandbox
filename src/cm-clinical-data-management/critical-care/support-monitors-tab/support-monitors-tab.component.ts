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
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { CriticalCareEvent } from 'src/cm-model/public-api';
import { buildMonitorRow, buildSupportRow, recomputeRowDays } from '../critical-care-row-builders';
import { SupportMonitorsTabTestIds } from './support-monitors-tab.testids';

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
  readonly testIds: Readonly<Record<string, string>> = SupportMonitorsTabTestIds;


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

  /**
   * The `[expandedRowIndex]` each grid is restored to. MUST be bound (CF-021): left unbound the shared
   * chrome runs `rowExpand(undefined, true, undefined)` from its own ngAfterViewInit / ngOnChanges
   * (grid.component.ts:154-161, :170-188), which falls through every branch to the `else` at :267-276
   * and fires `collapseAttempted` whenever ANY loaded row is invalid — a spurious "Unresolved errors"
   * modal on a plain form load. With `{ ID: 0, Status: false }` that programmatic call takes the
   * isRowExpanded branch instead, and `Status: false` keeps it from auto-expanding a row on load.
   *
   * MUTATED IN PLACE, never reassigned: a new object reference would re-fire the grid's ngOnChanges and
   * re-run rowExpand, re-opening (or re-closing) a row behind the user's back.
   */
  public readonly supportsExpandedRow: expandRowDetail = { ID: 0, Status: false };
  public readonly monitorsExpandedRow: expandRowDetail = { ID: 0, Status: false };

  /**
   * Row index whose add-row expansion is still outstanding, per grid — mirrors the pattern in
   * infection-ctrl/general.component.ts's `pendingAddRow`.
   *
   * Both row builders attach mandatory validators at construction, so a freshly added row is invalid
   * the instant it lands, and cm-app-grid's `rowExpand` takes its `isExpandInError` branch to auto
   * re-expand it — a branch that (unlike the plain-expand branch) never reports back via
   * `getExpandedRowIndexFromStore`. Left alone, the bound `supportsExpandedRow.Status`/
   * `monitorsExpandedRow.Status` stays stale at its pre-add value, and the grid's NEXT unrelated
   * ngOnChanges/ngAfterViewInit restore call reads that stale Status against the real (now expanded)
   * state, sees a mismatch, and collapses the row it just opened.
   *
   * `(selectedRowIndex)` fires at the tail of every `rowExpand` call, including the isExpandInError one
   * that performs the real toggle — so once the emitted index matches the row we just added, the real
   * toggle has already happened and it's safe to mark Status true ourselves, closing the gap locally
   * without changing the shared grid.
   */
  private pendingSupportAddIndex: number = null;
  private pendingMonitorAddIndex: number = null;

  /**
   * Whether the user has actually interacted with this grid yet, per grid.
   *
   * `collapseAttempted` is emitted by the shared chrome on its programmatic restore path as well as on a
   * real refusal (and on a SUCCESSFUL collapse — grid.component.ts:321), so a raw pass-through announces
   * "unresolved errors" for a record the user has not touched. The flag keeps the modal on user-driven
   * paths only, without a timer and without another shared-grid change.
   */
  public supportsUserActed = false;
  public monitorsUserActed = false;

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

  /**
   * Override: `saveForm()` calls `theForm.markAllAsTouched()` on every Save attempt
   * (critical-care.component.ts), touching whatever Supports/Monitors rows exist AT THAT MOMENT.
   * A row added via "Add entry" AFTER that Save is a fresh, untouched/pristine FormGroup, but the
   * base `hasError()` (utilities.ts:432) only checks `submittedInvalid` — which is still `true` from
   * the earlier failed Save — so the new row's blank required fields show red instantly. Suppress
   * that lone-required-error case until the control is actually touched/dirty; every other error
   * combination (and any row present at the last Save) is unaffected.
   */
  public override hasError(field: AbstractControl): boolean {
    const soleRequiredError = field?.errors && Object.keys(field.errors).length === 1 && field.hasError('required');
    if (soleRequiredError && !field.touched && !field.dirty) {
      return false;
    }
    return super.hasError(field);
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
    this.supportsExpandedRow.ID = this.selectedSupportIndex;
    if (this.pendingSupportAddIndex === this.selectedSupportIndex) {
      this.supportsExpandedRow.Status = true;
      this.pendingSupportAddIndex = null;
    }
    this.supportRowSelected.emit(this.selectedSupportIndex);
    this.detectChanges();
  }

  public onMonitorRowSelected(index: number): void {
    this.selectedMonitorIndex = index ?? 0;
    this.monitorsExpandedRow.ID = this.selectedMonitorIndex;
    if (this.pendingMonitorAddIndex === this.selectedMonitorIndex) {
      this.monitorsExpandedRow.Status = true;
      this.pendingMonitorAddIndex = null;
    }
    this.monitorRowSelected.emit(this.selectedMonitorIndex);
    this.detectChanges();
  }

  /** Expand/collapse state from the grid. Mutates the bound object rather than replacing it (see the
   * field's comment) and keeps the selected index in step. */
  public onSupportExpansionChanged(detail?: expandRowDetail): void {
    this.supportsExpandedRow.Status = detail?.Status ?? false;
    this.onSupportRowSelected(detail?.ID);
  }

  public onMonitorExpansionChanged(detail?: expandRowDetail): void {
    this.monitorsExpandedRow.Status = detail?.Status ?? false;
    this.onMonitorRowSelected(detail?.ID);
  }

  /* -------- Invalid-row containment surface (CF-021) -------- */
  /**
   * 1-based row numbers with at least one VISIBLY erroring control.
   *
   * Replaces the previous `hasError(<FormArray>)` title indicator, which was DEAD: `Utilities.hasError`
   * short-circuits on `!field.errors` (utilities.ts:423-426) and a FormArray whose ROWS are invalid
   * carries no errors of its own, so the icon could never render. This walks the rows instead.
   *
   * Uses `hasError()` per control, not raw `row.invalid`: `Utilities.hasError` hides a LONE `required`
   * error until `submittedInvalid` is set (utilities.ts:432), which is exactly what suppresses the red
   * box on a freshly-added, untouched row's fields. Checking `row.invalid` directly ignored that
   * suppression, so a brand-new entry with no visible field errors still got flagged "Entry 1 has
   * unresolved errors" the instant it was added.
   */
  public invalidRowNumbers(array: UntypedFormArray): number[] {
    return (array?.controls ?? []).reduce<number[]>((rows, row, i) => {
      const rowGroup = row as UntypedFormGroup;
      const hasVisibleError = Object.values(rowGroup?.controls ?? {}).some((control) => this.hasError(control));
      if (hasVisibleError) rows.push(i + 1);
      return rows;
    }, []);
  }

  /** Names the offending rows, so a row that is invalid while COLLAPSED still has a stated cause — the
   * grid's own `disableAddOnInvalid` gate is `false` (CF-021 path 4) and can't do this on its own, since
   * it only sees `theForm?.invalid`, which is unconditionally true for a fresh, unsubmitted row. Add is
   * gated separately below via `invalidRowNumbers`, which (like `hasError`) only counts VISIBLE errors. */
  public invalidRowHint(array: UntypedFormArray): string {
    const rows = this.invalidRowNumbers(array);
    if (!rows.length) return '';
    return rows.length === 1
      ? `Entry ${rows[0]} has unresolved errors`
      : `Entries ${rows.join(', ')} have unresolved errors`;
  }

  /**
   * Index of the row blocking a further Add — the first row flagged `isNew` (pushed this session, not
   * loaded from the server) that is still invalid — or -1 if none.
   *
   * Deliberately NOT `invalidRowNumbers`/`hasError`-based: those suppress a lone `required` error until
   * the field is touched or a Save attempt has failed, so a row added and immediately left blank was
   * never actually caught. NOT `theForm?.invalid` for the whole array either (the grid's own
   * `disableAddOnInvalid`, left `false` in initGridConfigs): a pre-existing loaded row can be
   * legitimately invalid forever — e.g. `SupportEndDate`/`MonitorEndDate` is blank because that field
   * was optional under legacy and only required going forward (D-9) — and that would flag a record no
   * single new entry can fix. Scoping to `isNew` rows and their raw validity catches exactly the entry
   * just added, not a historical one.
   */
  public blockingRowIndex(array: UntypedFormArray): number {
    return (array?.controls ?? []).findIndex(
      (row) => (row as UntypedFormGroup)?.get('isNew')?.value === true && row.invalid
    );
  }

  /** Whether Add entry should be enabled for this grid — exposed for the spec/hint text; the actual
   * Add-click guard lives in onAddRow (see its comment for why this is NOT wired to `[enableAddBtn]`). */
  public canAddRow(array: UntypedFormArray): boolean {
    return this.blockingRowIndex(array) === -1;
  }

  /**
   * Surface the still-incomplete row's errors instead of adding another one, so the blocked click has a
   * visible reason instead of silently doing nothing.
   *
   * markAllAsTouched() is what flips `hasError()` back on for a lone `required` error before any Save
   * attempt (see the override above) — without it the row would refuse the click but show no red box.
   */
  private revealBlockingRow(array: UntypedFormArray, index: number, selectorPrefix: string): void {
    (array?.at(index) as UntypedFormGroup)?.markAllAsTouched();
    this.detectChanges();
    this.revealNewRow(`${selectorPrefix}${index}`);
  }

  /* -------- Add row (shared grid -> service -> here) -------- */
  /**
   * `[enableAddBtn]` is intentionally left static `true` in the template — cm-app-grid's own
   * `ngOnChanges` reruns its 100ms-delayed `rowExpand()` restore dance on ANY input change, not only
   * on the inputs that dance actually cares about. Wiring `canAddRow(...)` straight into
   * `[enableAddBtn]` made that boolean flip the instant a mandatory field emptied/filled, and each flip
   * re-triggered `rowExpand()` — which collapsed the row the user was mid-edit on. Guarding here, before
   * the push, blocks the same action without ever touching the grid's inputs.
   */
  private onAddRow(pTableId: string, length: number): void {
    switch (pTableId) {
      case 'CriticalCareSupports': {
        const blockingIndex = this.blockingRowIndex(this.supports);
        if (blockingIndex > -1) {
          this.revealBlockingRow(this.supports, blockingIndex, '#cm_Support');
          break;
        }
        this.supports?.push(buildSupportRow(this.fb, this.cv, undefined, length));
        this.selectedSupportIndex = this.supports.length - 1;
        this.pendingSupportAddIndex = this.selectedSupportIndex;
        this.supportRowSelected.emit(this.selectedSupportIndex);
        this.detectChanges();
        this.revealNewRow(`#cm_Support${this.selectedSupportIndex}`);
        break;
      }
      case 'CriticalCareMonitors': {
        const blockingIndex = this.blockingRowIndex(this.monitors);
        if (blockingIndex > -1) {
          this.revealBlockingRow(this.monitors, blockingIndex, '#cm_Monitor');
          break;
        }
        this.monitors?.push(buildMonitorRow(this.fb, this.cv, undefined, length));
        this.selectedMonitorIndex = this.monitors.length - 1;
        this.pendingMonitorAddIndex = this.selectedMonitorIndex;
        this.monitorRowSelected.emit(this.selectedMonitorIndex);
        this.detectChanges();
        this.revealNewRow(`#cm_Monitor${this.selectedMonitorIndex}`);
        break;
      }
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
  /** Only user-driven blocks reach the parent's modal — see supportsUserActed. */
  public onSupportsCollapseAttempted(): void {
    if (!this.supportsUserActed) return;
    this.supportsCollapseAttempted.emit();
  }

  public onMonitorsCollapseAttempted(): void {
    if (!this.monitorsUserActed) return;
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
        tableHeader: { headerName: 'Support System', headerCssClass: 'col-4' },
        formControl: 'Support',
      },
      {
        tableHeader: { headerName: 'Start Date', headerCssClass: 'col-3' },
        formControl: 'SupportStartDate',
      },
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-3' }, formControl: 'SupportEndDate' },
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
      // Two mandatory columns (three under D-9) mean a fresh row is invalid the instant it is added, and
      // this gate only sees `theForm?.invalid` for the WHOLE array — a pre-existing loaded row can stay
      // legitimately invalid forever (e.g. End Date was optional under legacy), which would permanently
      // disable Add for a record no single new entry can fix. Add is instead guarded in onAddRow (see
      // its comment), which refuses the push and surfaces the blocking row's errors instead of relying
      // on either this flag or `[enableAddBtn]` (binding that dynamically re-triggers the grid's own
      // ngOnChanges restore dance and collapses the row mid-edit — see onAddRow).
      disableAddOnInvalid: false,
      // Deliberately NOT set (unlike an earlier revision): it marks a COLLAPSED row red purely from
      // `grid?.invalid`, with no touched/submitted gate. A brand-new row is invalid from construction
      // (blank required fields), so every collapse triggered by PrimeNG's `rowExpandMode="single"`
      // auto-swap (e.g. adding a 2nd entry auto-collapses the 1st) painted an untouched row red, and the
      // ~150ms window between the row's push and its rowExpand()-driven expand rendered it collapsed+red
      // for a moment on every Add. Blood Bank never sets this flag for the same reason.
    };

    // D-11: the design's column header is plural 'Monitors'; legacy's caption is singular 'Monitor'.
    this.monitorsTableData = [
      { tableHeader: { headerName: 'Monitors', headerCssClass: 'col-4' }, formControl: 'Monitor' },
      {
        tableHeader: { headerName: 'Start Date', headerCssClass: 'col-3' },
        formControl: 'MonitorStartDate',
      },
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-3' }, formControl: 'MonitorEndDate' },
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
