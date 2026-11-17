import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, inject, Input, OnDestroy, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { delay, of, take } from 'rxjs';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { QMService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { BloodBankEvent } from 'src/cm-model/public-api';
import { buildComponentRow, buildReactionRow, buildReviewRow, buildTestRow } from '../blood-bank-row-builders';
import { ComponentCriteriaComponent } from '../component-criteria/component-criteria.component';
import { GeneralTabTestIds } from './general-tab.testids';

/**
 * Blood Bank — General tab (grid-heavy child, MidasTabPushComponent for the extra detectChanges).
 *
 * Owns the four grid definitions: the parent `Components` grid plus the three per-component child
 * grids (Reactions / Reviews / Tests) that live inside the `More Data Entry` accordions. The parent
 * FormGroup and its FormArrays are owned by BloodBankComponent — this child only renders and wires
 * them. Row-add flows come through CmCaseManagementService.getNewRow() (the shared cm-app-grid emits
 * `setNewRow` on `+ Add`); each grid is disambiguated by its pTableParam.id.
 *
 * Four grids ⇒ four `attemptCollapse` scopes, each keyed to *its own* current row form.
 */
@Component({
  standalone: true,
  selector: 'cm-app-blood-bank-general-tab',
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, GridComponent, SelectFirstInvalidDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class GeneralTabComponent extends MidasTabPushComponent<BloodBankEvent> implements OnInit, OnDestroy {
  readonly testIds: Readonly<Record<string, string>> = GeneralTabTestIds;


  /** Index of the currently selected / expanded Components row (owned by the parent). */
  @Input() selectedRowIndex = 0;
  /**
   * Which Components row cm-app-grid should render expanded, owned by the parent so it survives a
   * pill switch (blood-bank.component.ts getDataToStore/assignDataFromStorage). The grid only
   * re-expands a row on (re)creation when `[expandedRowIndex]` is bound — it reads
   * `expandedRowIndex.ID`/`.Status` in its ngAfterViewInit and ngOnChanges. This binding was
   * missing, so switching pills away and back — which destroys and recreates this whole tab —
   * always rebuilt the grid collapsed even though the selected index was restored correctly.
   * Defaults to collapsed so a freshly opened record looks exactly as it did before.
   */
  @Input() componentsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  /**
   * Same contract as componentsExpandedRow, for the three child grids nested in the More Data Entry
   * accordions: Transfusion Reaction Details, Blood bank test results, and Review & Disposition.
   * Also parent-owned so they survive a pill switch. Each child array belongs to the *selected*
   * Components row, so these are only meaningful next to a matching componentsExpandedRow —
   * switching Components rows resets all three (see onComponentRowSelected).
   */
  @Input() reactionsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  @Input() testsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  @Input() reviewsExpandedRow: { ID: number; Status: boolean } = { ID: -1, Status: false };
  /** Secured-comment flags for the two child comment fields + the ESCM override. */
  @Input() secureComponentComments = false;
  @Input() secureReviewComments = false;
  @Input() secureOverride = false;

  /** Emits the newly selected Components row index up to the parent. */
  @Output() rowSelected = new EventEmitter<number>();
  /** Emits the Components grid's expanded/collapsed row so the parent can persist it to the pill. */
  @Output() expandedRowChanged = new EventEmitter<{ ID: number; Status: boolean }>();
  /** Emits each child grid's expanded/collapsed row for the same reason. */
  @Output() reactionExpandedRowChanged = new EventEmitter<{ ID: number; Status: boolean }>();
  @Output() testExpandedRowChanged = new EventEmitter<{ ID: number; Status: boolean }>();
  @Output() reviewExpandedRowChanged = new EventEmitter<{ ID: number; Status: boolean }>();
  /** Emits when a collapse was blocked by an invalid open row (parent shows the modal + focuses). */
  @Output() collapseAttempted = new EventEmitter<void>();

  /** Grid column defs + table params, one set per grid. */
  public componentsTableData: Array<customTable> = [];
  public componentsTableParam: pTableParameters;
  public reactionsTableData: Array<customTable> = [];
  public reactionsTableParam: pTableParameters;
  public testsTableData: Array<customTable> = [];
  public testsTableParam: pTableParameters;
  public reviewsTableData: Array<customTable> = [];
  public reviewsTableParam: pTableParameters;

  /** Accordion open/closed state — the More Data Entry stack. */
  public isAccordionExpanded = {
    TransfusionDetails: true,
    TestResults: true,
    ReviewDisposition: true,
  };

  /**
   * Static options for the Justified dropdown. sympl-dropdown consumes ISymplDropdownValueOption
   * ({ key, text }) — a { name, code } shape renders every option blank, which read as "the dropdown
   * is missing". `key` is the persisted value: a 1-char string, not a boolean (cboJustified MaxLength = 1).
   */
  public justifiedOptions: Array<{ key: string; text: string }> = [
    { key: 'Y', text: 'Yes' },
    { key: 'N', text: 'No' },
  ];

  /** Two-way flag for the appSelectFirstInvalid directive — focuses the first invalid entry field. */
  public focusInvalidInEntry = false;

  /** Extra deps beyond the base class's super() signature — injected via inject(), not the constructor. */
  private fb = inject(UntypedFormBuilder);
  private cv = inject(CMValidators);
  private caseManagementService = inject(CmCaseManagementService);
  private qmService = inject(QMService);
  private uiControlService = inject(UIControlComponentService);

  constructor(modalService: BsModalService, cdRef: ChangeDetectorRef) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.initGridConfigs();
    // Shared cm-app-grid raises setNewRow on '+ Add' — one stream, disambiguated by pTableId.
    this.subSink.sink = this.caseManagementService.getNewRow().subscribe((value: { length: number; pTableId: string }) => {
      this.onAddRow(value?.pTableId, value?.length);
    });
    // Configure comment templates for Review & Disposition comments (AB#1724534)
    this.setReviewCommentsTemplate();
  }

  /* -------- FormArray accessors -------- */
  get components(): UntypedFormArray {
    return this.theForm?.get('Components') as UntypedFormArray;
  }

  /** The currently selected Components row (the accordions bind to its child arrays). */
  get currentComponent(): UntypedFormGroup {
    return this.components?.at(this.selectedRowIndex) as UntypedFormGroup;
  }

  get reactions(): UntypedFormArray {
    return this.currentComponent?.get('Reactions') as UntypedFormArray;
  }

  get reviews(): UntypedFormArray {
    return this.currentComponent?.get('Reviews') as UntypedFormArray;
  }

  get tests(): UntypedFormArray {
    return this.currentComponent?.get('Tests') as UntypedFormArray;
  }

  /**
   * Override: `saveForm()` calls `theForm.markAllAsTouched()` on every Save attempt
   * (blood-bank.component.ts), touching whatever Components/Reactions/Reviews/Tests rows exist AT
   * THAT MOMENT. A row added via "Add entry" AFTER that Save is a fresh, untouched/pristine
   * FormGroup, but the base `hasError()` (utilities.ts:432) only checks `submittedInvalid` — which is
   * still `true` from the earlier failed Save — so the new row's blank required fields show red
   * instantly. Suppress that lone-required-error case until the control is actually touched/dirty;
   * every other error combination (and any row present at the last Save) is unaffected.
   *
   * `touched` is trustworthy across a pill switch only because the parent explicitly puts it back:
   * `growComponentArrays()` rebuilds every row of every level untouched, and `restoreRowTouchedState()`
   * (blood-bank.component.ts) re-applies the flags captured into the pill. Do NOT swap this check for
   * the row's `isNew` flag — that round-trips through `theData` via `getRawValue()`, so it reads `true`
   * for a row added *before* the failed Save just as much as one added after it.
   */
  public override hasError(field: AbstractControl): boolean {
    const soleRequiredError = field?.errors && Object.keys(field.errors).length === 1 && field.hasError('required');
    if (soleRequiredError && !field.touched && !field.dirty) {
      return false;
    }
    return super.hasError(field);
  }

  /** Caption for the dependent Details Comments field — tracks the selected review's Review Date. */
  get selectedReviewDate(): string {
    const dateOfReviewControl = (this.reviews?.at(this.selectedReviewIndex) as UntypedFormGroup)?.get('DateOfReview');
    if (dateOfReviewControl?.errors) {
      return '';
    }
    return (dateOfReviewControl?.value as string) || '';
  }

  /** Currently selected Reviews row — the single ReviewComments editor binds to it (CF-017). */
  public selectedReviewIndex = 0;
  /** Currently selected row per child grid — each collapse block keys to *its own* row, not the last one. */
  public selectedReactionIndex = 0;
  public selectedTestIndex = 0;

  /* -------- Row selection -------- */
  /**
   * cm-app-grid emits `selectedRowIndex` from EVERY rowExpand() call, including the two lifecycle
   * restore calls (grid.component.ts ngAfterViewInit / ngOnChanges) which pass the bound
   * `expandedRowIndex.ID` — that is -1 while nothing is expanded. A negative index must not become
   * the selection: `components.at(-1)` is undefined, which would hide the whole More Data Entry
   * section. Clamp it, the same way the previous `?? 0` handled the unbound-input `undefined` case.
   *
   * This handler must NOT write `componentsExpandedRow`: that field is bound back into the grid as
   * `[expandedRowIndex]`, so assigning a fresh object here would re-trigger the grid's ngOnChanges,
   * which emits `selectedRowIndex` again — an endless 100ms expand/scroll loop. Expanded-state
   * writes belong on `getExpandedRowIndexFromStore` (see onComponentExpandedRowChanged), which the
   * grid raises only for genuine user expand/collapse/sort/delete actions.
   */
  public onComponentRowSelected(index: number): void {
    // `?? 0` alone no longer suffices now that [expandedRowIndex] is bound. The guard is `> 0`, not
    // `>= 0`, on purpose: `null >= 0` is true in JS, so `>=` would let a null index through and
    // regress the original `?? 0` behaviour.
    const next = index > 0 ? index : 0;
    // Moving to a different Components row swaps all three child arrays underneath their grids, so a
    // child row expanded against the previous component would point at the wrong row (or one that no
    // longer exists). Reset only on a genuine change: the grid's lifecycle restore path re-emits the
    // current index, and resetting there would discard the state just restored from the pill.
    if (next !== this.selectedRowIndex) this.resetChildExpandedRows();
    this.selectedRowIndex = next;
    this.rowSelected.emit(this.selectedRowIndex);
    this.detectChanges();
  }

  /** Collapse every child grid and tell the parent, so nothing stale is persisted to the pill. */
  private resetChildExpandedRows(): void {
    this.onReactionExpandedRowChanged({ ID: -1, Status: false });
    this.onTestExpandedRowChanged({ ID: -1, Status: false });
    this.onReviewExpandedRowChanged({ ID: -1, Status: false });
  }

  /** User expanded or collapsed a Components row — the one signal worth persisting to the pill. */
  public onComponentExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.componentsExpandedRow = status;
    this.expandedRowChanged.emit(status);
    this.onComponentRowSelected(status?.ID);
  }

  /* The child grids follow the same split as the Components grid: the `selectedRowIndex` handler is
   * restore-safe and never writes the bound expanded-row object (that would loop), while the
   * `getExpandedRowIndexFromStore` handler records the expanded row and reports it to the parent.
   * Every index guard is `> 0` rather than `>= 0` because `null >= 0` is true in JS. */
  public onReactionRowSelected(index: number): void {
    this.selectedReactionIndex = index > 0 ? index : 0;
    this.detectChanges();
  }

  public onReactionExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.reactionsExpandedRow = status;
    this.reactionExpandedRowChanged.emit(status);
    this.onReactionRowSelected(status?.ID);
  }

  public onTestRowSelected(index: number): void {
    this.selectedTestIndex = index > 0 ? index : 0;
    this.detectChanges();
  }

  public onTestExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.testsExpandedRow = status;
    this.testExpandedRowChanged.emit(status);
    this.onTestRowSelected(status?.ID);
  }

  public onReviewRowSelected(index: number): void {
    this.selectedReviewIndex = index > 0 ? index : 0;
    this.setReviewCommentsTemplate(); // AB#1724534: Reconfigure template params when review row changes
    this.detectChanges();
  }

  public onReviewExpandedRowChanged(status: { ID: number; Status: boolean }): void {
    this.reviewsExpandedRow = status;
    this.reviewExpandedRowChanged.emit(status);
    this.onReviewRowSelected(status?.ID);
  }

  /**
   * Justified selection. sympl-dropdown reports the chosen option's `key` on event.detail — reading
   * `$event.value.code` (the previous binding) always yielded undefined and never wrote the control.
   *
   * sympl-dropdown's `symplvalue` fires from a Stencil @Watch on its `value` property — that includes
   * the very first Angular [value] binding, not just user selections. Without the equality guard, any
   * row that already has a saved Justified ("Y"/"N", e.g. every record opened from Patient Explorer)
   * dirtied the form on load, showing the pill's unsaved-changes icon before the user touched anything.
   */
  public onJustifiedChanged(event: CustomEvent<string>): void {
    const control = this.currentComponent?.get('Justified');
    const newValue = event?.detail ?? '';
    if (control?.value === newValue) return;
    control?.setValue(newValue);
    control?.markAsDirty();
  }

  /* -------- Accordion toggle -------- */
  public toggleAccordion(key: 'TransfusionDetails' | 'TestResults' | 'ReviewDisposition'): void {
    this.isAccordionExpanded[key] = !this.isAccordionExpanded[key];
  }

  /** Whether Add should be enabled for a given grid — exposed for the spec/hint text; the actual
   * Add-click guard lives in onAddRow (see its comment for why this is NOT wired to `[enableAddBtn]`).
   * `blockingRowIndex` (the first still-invalid `isNew` row, or -1) lives on `Utilities` — see its
   * doc comment there for why it's scoped to `isNew` rows rather than `hasError`/whole-array checks. */
  public canAddRow(array: UntypedFormArray): boolean {
    return Utilities.blockingRowIndex(array) === -1;
  }

  /** Surface the still-incomplete row's errors instead of adding another one. markAllAsTouched() is
   * what flips `hasError()` back on for a lone `required` error before any Save attempt (see the
   * override above) — without it the row would refuse the click but show no red box. */
  private revealBlockingRow(array: UntypedFormArray, index: number, selectorPrefix: string): void {
    (array?.at(index) as UntypedFormGroup)?.markAllAsTouched();
    this.detectChanges();
    this.revealNewRow(`${selectorPrefix}${index}`);
  }

  /* -------- Add-row (shared grid → service → here) -------- */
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
      case 'BloodComponents': {
        const blockingIndex = Utilities.blockingRowIndex(this.components);
        if (blockingIndex > -1) {
          this.revealBlockingRow(this.components, blockingIndex, '#cm_Component');
          break;
        }
        this.components?.push(buildComponentRow(this.fb, this.cv, undefined, length));
        const newIndex = this.components.length - 1;
        this.onComponentRowSelected(newIndex);
        this.recordExpandedRowForPill(this.componentsExpandedRow, newIndex, this.expandedRowChanged);
        this.expandAccordion('TransfusionDetails');
        this.detectChanges();
        this.revealNewRow(`#cm_Component${this.selectedRowIndex}`);
        break;
      }
      case 'BloodReactions': {
        const blockingIndex = Utilities.blockingRowIndex(this.reactions);
        if (blockingIndex > -1) {
          this.revealBlockingRow(this.reactions, blockingIndex, '#cm_Reaction');
          break;
        }
        this.reactions?.push(buildReactionRow(this.fb, this.cv, undefined, length));
        const newIndex = this.reactions.length - 1;
        this.onReactionRowSelected(newIndex);
        this.recordExpandedRowForPill(this.reactionsExpandedRow, newIndex, this.reactionExpandedRowChanged);
        this.expandAccordion('TransfusionDetails');
        this.revealNewRow(`#cm_Reaction${this.selectedReactionIndex}`);
        break;
      }
      case 'BloodReviews': {
        const blockingIndex = Utilities.blockingRowIndex(this.reviews);
        if (blockingIndex > -1) {
          this.revealBlockingRow(this.reviews, blockingIndex, '#cm_DateOfReview');
          break;
        }
        this.reviews?.push(buildReviewRow(this.fb, this.cv, undefined, length));
        const newIndex = this.reviews.length - 1;
        this.onReviewRowSelected(newIndex);
        this.recordExpandedRowForPill(this.reviewsExpandedRow, newIndex, this.reviewExpandedRowChanged);
        this.expandAccordion('ReviewDisposition');
        this.revealNewRow(`#cm_DateOfReview${this.selectedReviewIndex}`);
        break;
      }
      case 'BloodTests': {
        const blockingIndex = Utilities.blockingRowIndex(this.tests);
        if (blockingIndex > -1) {
          this.revealBlockingRow(this.tests, blockingIndex, '#cm_DateOfTest');
          break;
        }
        this.tests?.push(buildTestRow(this.fb, this.cv, undefined, length));
        const newIndex = this.tests.length - 1;
        this.onTestRowSelected(newIndex);
        this.recordExpandedRowForPill(this.testsExpandedRow, newIndex, this.testExpandedRowChanged);
        this.expandAccordion('TestResults');
        this.revealNewRow(`#cm_DateOfTest${this.selectedTestIndex}`);
        break;
      }
    }
  }

  private recordExpandedRowForPill(
    row: { ID: number; Status: boolean },
    index: number,
    changed: EventEmitter<{ ID: number; Status: boolean }>
  ): void {
    row.ID = index;
    row.Status = true;
    changed.emit(row);
  }

  /** Expand the target accordion on add, mirroring avoidable-denied.component.ts:1242-1244 —
   * a newly added row must be visible without a separate manual expand click. */
  private expandAccordion(key: 'TransfusionDetails' | 'TestResults' | 'ReviewDisposition'): void {
    if (!this.isAccordionExpanded[key]) this.isAccordionExpanded[key] = true;
  }

  /**
   * Scroll the freshly added row into view and focus its first field.
   *
   * cm-app-grid only does this on its `else if` branch: because every mandatory row builder attaches
   * its validator at construction, a brand-new row is already INVALID, so rowExpand() takes the
   * `isExpandInError` branch — which opens the row but never calls setFocus(). Done here instead of
   * relying on that branch, so it holds for all four grids.
   * The delay lets the grid's own 150ms expand animation finish before we measure/focus.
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

  /* -------- Collapse-block per grid (each keyed to its own current row) -------- */
  public onComponentsCollapseAttempted(): void {
    this.collapseAttempted.emit();
  }

  /** The three child grids force-surface their own inline errors, keyed to their own current invalid
   * row. AB#1728762: no blocking modal — bubble to the parent's collapseAttempted so it runs the same
   * processInvalidSave() the Components grid uses, which flows submittedInvalid back down through
   * [submittedInvalid] and reveals this row's inline errors without an extra dialog. */
  public onChildCollapseAttempted(row: AbstractControl): void {
    if (row?.invalid) {
      this.collapseAttempted.emit();
    }
  }

  /* -------- Component Criteria modal (read-only; enabled in inquiry — Blood.vb:602-603) -------- */
  public openComponentCriteria(row: UntypedFormGroup): void {
    const componentOID = Number(row?.get('Component')?.value?.OID ?? 0);
    if (!componentOID) return;
    this.subSink.sink = this.qmService.getBloodComponentCriteria(componentOID).subscribe({
      next: (criteria: string) => {
        const modalOptions = {
          initialState: {
            componentName: row?.get('Component')?.value?.Name ?? '',
            // Trimmed: the Cache string carries trailing newlines/padding that white-space: pre-wrap
            // preserves verbatim, so short criteria still overflowed and showed a scrollbar.
            criteriaText: (criteria ?? '').trim(),
          },
          class: 'modal-lg modal-dialog-centered blood-component-criteria-modal',
        };
        this.modalService.show(ComponentCriteriaComponent, modalOptions);
      },
      error: (err) => console.log(err),
    });
  }

  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return super.validationError(field, fieldLabel);
  }

  /* -------- Grid configs -------- */
  private initGridConfigs(): void {
    // Column widths sum to 12 (the Actions column is frozen outside the grid at a fixed 65px), so the
    // headers fill the available width evenly instead of leaving ragged trailing whitespace.
    this.componentsTableData = [
      { tableHeader: { headerName: 'Component', headerCssClass: 'col-3', isMandatory: true }, formControl: 'Component' },
      { tableHeader: { headerName: 'Order Type', headerCssClass: 'col-3' }, formControl: 'OrderType' },
      { tableHeader: { headerName: 'No. Transfusion', headerCssClass: 'col-2' }, formControl: 'UnitsTransfused' },
      { tableHeader: { headerName: 'Date', headerCssClass: 'col-2' }, formControl: 'DateOfTransfusion' },
      { tableHeader: { headerName: 'Time', headerCssClass: 'col-2' }, formControl: 'TimeOfTransfusion' },
    ];
    this.componentsTableParam = {
      cssClass: 'color-table',
      id: 'BloodComponents',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No components have been added.',
      actionsRowFrozen: false,
      addText: 'Add Component',
      editText: 'Edit Component',
      deleteText: 'component',
      tableHeight: '240px',
      heightPro: '240px',
      deleteTitle: 'component?',
      SelectionRequired: true,
      isExpandInError: true,
      // Component is mandatory — this gate only sees `theForm?.invalid` for the WHOLE array, which
      // would permanently disable Add over a pre-existing invalid row. Add is instead guarded in
      // onAddRow (see its comment for why that's NOT wired through `[enableAddBtn]`).
      disableAddOnInvalid: false,
    };

    this.reactionsTableData = [
      { tableHeader: { headerName: 'Reaction', headerCssClass: 'col-4', isMandatory: true }, formControl: 'Reaction' },
      { tableHeader: { headerName: 'Unit ID Number', headerCssClass: 'col-4' }, formControl: 'IDNumber' },
      { tableHeader: { headerName: 'Confirmed', headerCssClass: 'col-4' }, formControl: 'Confirmed', isCheckbox: true },
    ];
    this.reactionsTableParam = {
      cssClass: 'color-table',
      id: 'BloodReactions',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'reaction',
      tableHeight: '220px',
      heightPro: '220px',
      deleteTitle: 'reaction?',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };

    this.testsTableData = [
      { tableHeader: { headerName: 'Date', headerCssClass: 'col-4' }, formControl: 'DateOfTest' },
      { tableHeader: { headerName: 'Test', headerCssClass: 'col-4', isMandatory: true }, formControl: 'Test' },
      { tableHeader: { headerName: 'Result', headerCssClass: 'col-4' }, formControl: 'Result' },
    ];
    this.testsTableParam = {
      cssClass: 'color-table',
      id: 'BloodTests',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'test',
      tableHeight: '220px',
      heightPro: '220px',
      deleteTitle: 'test?',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };

    this.reviewsTableData = [
      { tableHeader: { headerName: 'Review Date', headerCssClass: 'col-2', isMandatory: true }, formControl: 'DateOfReview' },
      { tableHeader: { headerName: 'Reviewed By', headerCssClass: 'col-3' }, formControl: 'Reviewer' },
      { tableHeader: { headerName: 'Provider Review', headerCssClass: 'col-2' }, formControl: 'ProviderReview' },
      { tableHeader: { headerName: 'Review Disposition', headerCssClass: 'col-3' }, formControl: 'ReviewDisposition' },
      { tableHeader: { headerName: 'Service/Committee', headerCssClass: 'col-2' }, formControl: 'Committee' },
    ];
    this.reviewsTableParam = {
      cssClass: 'color-table',
      id: 'BloodReviews',
      tooltipEnable: true,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No data has been added.',
      actionsRowFrozen: false,
      addText: 'Add entry',
      editText: 'Edit entry',
      deleteText: 'review',
      tableHeight: '220px',
      heightPro: '220px',
      deleteTitle: 'review?',
      SelectionRequired: true,
      isExpandInError: true,
      disableAddOnInvalid: false,
    };
  }

  /**
   * Configure comment template functionality for Review & Disposition comments.
   * Called on ngOnInit() and whenever a review row is selected.
   * Enables the template dropdown + "Add" button for the BloodReviewComments field.
   * AB#1724534 — Add comment template option missing in Review & Disposition grid
   *
   * Note: Legacy BloodMore.vb:703 sets TemplateType = CommentTemplateFunction.BloodBank,
   * which maps to Dictionary #538 (BloodReviewTemplates_538) WITHOUT a filter
   * (TemplateSelection.vb:140-141). This differs from AB#1722885 (EpisodeComments),
   * which correctly has TemplateType = None.
   */
  private setReviewCommentsTemplate(): void {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true, // AB#1724534: Enable templates for ReviewComments
      templateOrigin: Dictionary.BloodReviewTemplates538,
      filterTemplates: DictFilter.DefaultValue, // No specific filter - legacy TemplateSelection.vb:140-141 doesn't set one
      templateFunction: 'BloodBank',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'BloodReviewComments',
    });
  }
}
