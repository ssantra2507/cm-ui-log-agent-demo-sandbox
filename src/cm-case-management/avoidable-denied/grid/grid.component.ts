import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  OnInit,
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  Renderer2,
  SimpleChanges,
  TemplateRef,
  ViewChild,
  ViewEncapsulation,
  HostBinding,
  ChangeDetectionStrategy
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import {
  AbstractControl,
  FormArray,
  FormGroup,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
import { Table } from 'primeng/table';
import { CmCoreModule } from 'src/cm-core/public_api';
import { isIOSDevice, Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { debounceTime, delay, of } from 'rxjs';
import { SortEvent } from 'primeng/api';
import { SubSink } from 'subsink';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import {
  HIDDEN_INVALID_ROW_MESSAGE,
  UNRESOLVED_ERRORS_MESSAGE,
  hasInvalidRow,
  revalidateRow,
} from 'src/cm-core/classes/grid-messages';
import { customTable, pTableParameters } from '../../cm-case-management';
import { CmCaseManagementService } from '../../cm-case-management.service';

@Component({
  selector: 'cm-app-grid',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule, NgTemplateOutlet, TooltipModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './grid.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './grid.component.scss',
})
export class GridComponent implements OnInit, OnInit, AfterViewInit, OnChanges, OnDestroy {
  @Input() expandedRowTemplateRef: TemplateRef<unknown> = null;
  /**
   * Optional consumer-supplied actions rendered in the expanded row's action strip, BEFORE
   * Delete/Duplicate/Close. The strip itself is owned by this template, so a form that needs a
   * per-row action there (e.g. Blood Bank's "Component Criteria") has no other way in. Defaults to
   * null, so every existing consumer renders exactly as before.
   * Context: { data: <row FormGroup>, row: <index> }.
   */
  @Input() rowActionsTemplateRef: TemplateRef<unknown> = null;
  @Input() tableInfo: Array<customTable> = [];
  @Input() pTableParam: pTableParameters;
  @Input() theForm: FormGroup;
  @Input() isSideBarExpanded: boolean;
  @Input() enableAddBtn: boolean = false;
  @Input() expandedRowIndex: { ID; Status };
  @Input() isInquiry: boolean;
  @Input() entrySelectedRow;
  @Input() requiredExpandRowValidation: boolean = false;
  @Input() enableSearch: boolean = false;
  @Input() sortFieldDocument: string;
  @Input() sortOrderDocument: number;
  @Input() fromUtility: boolean = false;
  /** CF-021 containment. Opt-in: when true the grid
   *  - blocks Add / Duplicate / Close / chevron with the shared "Unresolved errors" modal instead of
   *    `setErrors({ required: true })` (which masks dateSyntax / invalidCacheCharacters as "Required"),
   *  - never auto-expands a row on load (that steals focus and fights restore-from-pill),
   *  - mirrors the blocked-row message to the host through `blockedRowErrorsChange`.
   *  Left false so `avoidable-denied` and `discharge-planning` keep their current behaviour. */
  @Input() containRowErrors: boolean = false;
  /** Emits the blocked-row message when an affordance is refused, and null once the row validates (CF-021). */
  @Output() blockedRowErrorsChange = new EventEmitter<string>();
  @Output() getExpandedRowIndexFromStore = new EventEmitter<{ ID; Status }>();
  @Output() selectedRowIndex = new EventEmitter<number>();
  @Output() getDeletedRow = new EventEmitter<number>();
  @Output() collapseAttempted = new EventEmitter<void>();
  @Output() newRowAdded = new EventEmitter<void>();
  @ViewChild('customGrid') customGrid: Table;
  visible = true;
  public tooltipVar: boolean;
  @Output() trackingLinkData = new EventEmitter<{ trackingNumber: string; CarrierCode: number; control; index }>();
  @Output() pageChange = new EventEmitter<{ page: number; pageSize: number }>();
  @Output() sortChange = new EventEmitter<SortEvent>();
  @HostBinding('class.isFromDocUtility') get isStyleGrid() {
    return this.fromUtility;
  }
  public isIpadAir: boolean = false;
  public isQualityManagementRoute: boolean = false;
  public isQualityReviewRoute: boolean = false;
  isExpanded = false;
  isTabDevice: boolean;
  selectedRow: number = -1;
  public contextMenuList: Array<{}> = [];
  private currentIndex = -1;
  theformData;
  tableHeight: string = 'none';
  private subSink = new SubSink();
  private attachModalRef: BsModalRef;
  formArray$;
  totalRows = 0;
  isSuTable;
  pageEvent: SymplPaginationEvent;
  currentPage: number;
  pageSize: number;
  // Custom sorting icon variables
  sortField: string = '';
  sortOrder: number = 1;
  PaginateFieldSort: string;
  isPortrait: boolean;
  initialLoadComplete: boolean = false;
  constructor(
    public elementRef: ElementRef,
    public caseManagementService: CmCaseManagementService,
    private renderer: Renderer2,
    protected modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    private router: Router,
    private cdRef: ChangeDetectorRef
  ) {
    this.isTabDevice = isIOSDevice();
  }
  ngOnInit() {
    this.updateRouteFlags();
    this.setDefaultMenuItems();

    this.subSink.add(
      this.router.events.subscribe((event) => {
        if (event instanceof NavigationEnd) {
          this.updateRouteFlags();
        }
      })
    );

    /* AB#1730494 - `contextMenuList` is one array shared by every row's `sympl-quick-menu`, so its
     * `Duplicate row.disabled` is only ever as fresh as the last `setDefaultMenuItems()` call. That call
     * previously only happened at a few fixed points (init, after a duplicate, before a delete even
     * committed) - so a row that became invalid/valid from a plain edit, an added row, or a completed
     * delete never refreshed it, leaving Duplicate wrongly enabled or wrongly stuck disabled on other
     * rows. `theForm` here is the grid's own FormArray, so its `statusChanges` fires on every add /
     * remove / edit that changes overall validity - recomputing the menu there keeps it live instead of
     * relying on every call site to remember to refresh it. */
    this.subSink.sink = this.theForm?.statusChanges?.pipe(debounceTime(0)).subscribe(() => this.setDefaultMenuItems());
  }
  private updateRouteFlags(): void {
    // Drug Therapy moved from /qualitymanagement to /clinicaldatamanagement — keep prior padding.
    this.isQualityManagementRoute =
      this.router.url.includes('qualitymanagement') || this.router.url.includes('drug-therapy');
    this.isQualityReviewRoute = this.router.url.includes('qualityreview');
  }

  @HostListener('document:mouseup')
  onMouseUp() {
    const currentTable = this.elementRef?.nativeElement?.querySelector('#' + this.pTableParam?.id);
    currentTable?.addEventListener('scroll', this.tableScrollBar.bind(this), true);
  }

  ngAfterViewInit() {
    this.tableHeight = this.pTableParam.tableHeight;
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        // Defer to the next macrotask so the [value]="formArray$" binding set by ngOnChanges
        // is processed by Angular's CD before toggleRow is called (otherwise customGrid.value
        // is null and the restore branch is silently skipped).
        setTimeout(() => {
          // Force this grid's own view to render the [value]="formArray$" binding BEFORE rowExpand
          // reads customGrid.value. Under an OnPush ancestor (e.g. Surgery, Drug Therapy) this async
          // tick would otherwise skip the subtree, leaving customGrid.value undefined so the pill-restore
          // expand branch silently bails. detectChanges() is local to this grid, so it is safe/cheap.
          if (!this.containRowErrors || this.expandedRowIndex?.Status) {
            this.cdRef.detectChanges();
            this.rowExpand(this.expandedRowIndex?.ID, true, this.expandedRowIndex?.Status);
            this.selectedRow = this.expandedRowIndex?.ID;
          }
        });
      });
    this.theForm?.valueChanges?.subscribe((formContols) => {
      if (this.enableSearch && this.totalRows !== formContols.length) {
        this.totalRows = formContols.length;
        this.triggerSearch(this.pTableParam.searchData.searchValue);
      }
    });
  }

  ngOnChanges(changes?: SimpleChanges) {
    // The row-actions menu can't be built once in ngOnInit: `isInquiry` is usually resolved AFTER this
    // grid is created. A host whose ngOnInit is `async` (e.g. blood-bank.component.ts:202-206 awaits
    // beforeOnInit()) returns a pending promise, so Angular finishes the same synchronous CD pass —
    // creating this grid and running our ngOnInit — before the continuation assigns the flag. We'd
    // snapshot `disabled: false` and never recompute, leaving Duplicate row / Delete live in inquiry
    // mode even though the expanded-row buttons ([disabled]="isInquiry") were correctly disabled.
    //
    // Scoped to the two inputs the disabled state reads: rebuilding assigns a fresh array to every
    // row's sympl-quick-menu [items], and `expandedRowIndex` alone changes on each expand/collapse.
    if (!changes || changes.isInquiry || changes.theForm) {
      this.setDefaultMenuItems();
    }

    if (
      !this.initialLoadComplete &&
      this.pTableParam?.pagination &&
      !this.pTableParam?.isLoading &&
      this.pTableParam?.documentTotalCount > 0
    ) {
      this.initialLoadComplete = true;
    }
    if (this.pTableParam?.documentList && this.theForm?.valid) {
      this.tableHeight = this.pTableParam.tableHeight;
    }
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        this.formArray$ = this.formArray;
        this.totalRows = this.formArray?.length;
        // Defer rowExpand to the next macrotask so Angular processes [value]="formArray$"
        // before toggleRow reads customGrid.value — critical for pill-restore scenarios
        // where expandedRowIndex has Status:true on the very first ngOnChanges (the grid
        // data and the binding update land in the same CD cycle, making customGrid.value
        // null when rowExpand runs inline).
        setTimeout(() => {
          // Local view render so the p-table picks up formArray$ even under an OnPush ancestor
          // (Surgery / Drug Therapy) — otherwise customGrid.value stays undefined and the restore
          // branch in rowExpand bails, losing the expanded-row state on pill switch-back.
          if (!this.containRowErrors || this.expandedRowIndex?.Status) {
            this.cdRef.detectChanges();
            this.rowExpand(this.expandedRowIndex?.ID, true, this.expandedRowIndex?.Status);
            this.selectedRow = this.expandedRowIndex?.ID;
          }
          if (this.enableSearch && this.pTableParam?.searchData?.searchValue) {
            this.triggerSearch(this.pTableParam?.searchData?.searchValue);
          }
        });
      });
  }

  ngOnDestroy() {
    this.subSink.unsubscribe();
  }

  searchValue(formGroup, searchVal) {
    return this.tableInfo.some((tableCol) => {
      const formValue = formGroup.get(tableCol?.formControl).value;
      return (
        tableCol.isSearchable &&
        (typeof formValue === 'object'
          ? (formValue?.Name?.toLowerCase()?.includes(searchVal?.toLowerCase()) as boolean)
          : (formValue?.toLowerCase()?.includes(searchVal?.toLowerCase()) as boolean))
      );
    });
  }
  get formArray() {
    return (this.theForm as unknown as FormArray)?.controls;
  }

  /** CF-021: explains a disabled Add button by naming that a collapsed row still has errors. */
  get hasHiddenInvalidRow(): boolean {
    return this.containRowErrors && hasInvalidRow(this.formArray);
  }

  /** CF-021: shared hint text for a collapsed invalid row. */
  get hiddenInvalidRowMessage(): string {
    return HIDDEN_INVALID_ROW_MESSAGE;
  }

  isEmptyRow(formGroup) {
    return this.tableInfo.some((tableCol) => {
      const formValue = formGroup.get(tableCol?.formControl).value;
      return tableCol.isSearchable && (typeof formValue === 'object' ? formValue?.Name === '' : formValue === '');
    });
  }

  triggerSearch(searchText) {
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        this.formArray$ = this.formArray.filter(
          (formGroup) =>
            (formGroup.get('isNew').value !== true && this.isEmptyRow(formGroup)) ||
            this.searchValue(formGroup, searchText)
        );
        this.pTableParam.searchData.searchValue = searchText;
      });
  }

  getSelectedGrid(index) {
    const selectGrid = this.customGrid?.value.filter((formCtrl) => formCtrl.get('FieldID')?.value === index);
    return (selectGrid.length > 0 && this.enableSearch ? selectGrid[0] : this.customGrid?.value[index]) as unknown;
  }

  public rowExpand(index: number, isRowExpanded: boolean = false, status: boolean = true) {
    let expandRowIndex = index;
    if (this.enableSearch && index !== -1) {
      expandRowIndex = this.customGrid.value[index]?.get('FieldID').value;
    }
    // if requiredExpandRowValidation is enabled, validating the expanded row.
    // `selectedRow >= 0` is required, not defensive: it is seeded from `expandedRowIndex.ID`, whose initial
    // value is -1 ("nothing open"), and `FormArray.at()` resolves a NEGATIVE index from the end — so
    // without the guard the gate validates the LAST row instead of the open one.
    // CF-021: only a *swap* between two different rows is refused. Expanding when nothing is open, and
    // re-opening the same row, must always be allowed or the offending row becomes unreachable.
    const isRowSwap = !this.containRowErrors || (this.selectedRow >= 0 && this.selectedRow !== index);
    if (this.requiredExpandRowValidation && !isRowExpanded && this.selectedRow >= 0 && isRowSwap) {
      let selectedGrid = this.theForm as unknown as UntypedFormArray;
      const originalFormGroup = selectedGrid.at(this.selectedRow) as UntypedFormGroup;
      if (this.triggerExpandRowValidation(originalFormGroup)) {
        // CF-021: the row swap is refused because the OPEN row is invalid. Announce it — returning
        // silently here (before both collapseAttempted and selectedRowIndex) made a click on another
        // row do nothing at all, with no feedback. selectedRowIndex is deliberately NOT emitted: the
        // selection must stay on the still-open invalid row so the host's message names that row.
        this.collapseAttempted.emit();
        return;
      }
    }
    if (this.pTableParam?.isExpandInError && this.theForm?.controls[index]?.invalid && index >= 0 && !isRowExpanded) {
      this.customGrid?.toggleRow(this.getSelectedGrid(expandRowIndex));
      this.entrySelectedRow = this.getSelectedRow(expandRowIndex);
      /* AB#1755478 issue 3: `selectedRow` must track the row this branch just toggled open REGARDLESS of
       * `containRowErrors` — it is this grid's own bookkeeping of "which row is actually expanded", read
       * back by `removeRow`'s own-row guard (`rowExpandedID !== rowIndex`) and by `rowExpand`'s row-swap
       * guard. Leaving it stale (at whatever it was before this row opened — often another row, or -1)
       * made `removeRow` on THIS row's own Delete button toggle the STALE row instead: with
       * `rowExpandMode="single"` that both opened a previously-closed row and, as a side effect, forced
       * this row closed. Every consumer of `isExpandInError` opens a row that starts out invalid (a
       * freshly-added row's required fields are blank), so this was never actually optional.
       * `getExpandedRowIndexFromStore` (telling the HOST) stays `containRowErrors`-gated below — only
       * the grid's own internal tracking moves out from under the gate. */
      this.selectedRow = index;
      if (this.containRowErrors) {
        this.getExpandedRowIndexFromStore.emit({ ID: index, Status: true });
      }
    } else if (
      this.tableInfo?.length > 0 &&
      index >= 0 &&
      !isRowExpanded &&
      /* CF-021 containment: a *valid* row must still open (and persist its state) when a different row
       * of the same grid is invalid - `theForm` here is the grid's FormArray, so one bad row would
       * otherwise make every other row unopenable. */
      (!this.theForm.invalid || this.containRowErrors)
    ) {
      this.customGrid?.toggleRow(this.getSelectedGrid(expandRowIndex));
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + expandRowIndex + ` input`, index);

      this.entrySelectedRow = this.pTableParam.SelectionRequired
        ? this.getSelectedRow(expandRowIndex)
        : (this.entrySelectedRow = []);

      this.getExpandedRowIndexFromStore.emit({ ID: index, Status: true });
      this.selectedRow = index;
    } else if (isRowExpanded && this.tableInfo?.length > 0 && index >= 0 && this.customGrid?.value) {
      const isExpanded = this.customGrid?.isRowExpanded(this.getSelectedGrid(expandRowIndex));
      if (isExpanded !== status) {
        this.customGrid?.toggleRow(this.customGrid.value[index]);
      }
      this.entrySelectedRow = this.pTableParam.SelectionRequired
        ? this.getSelectedRow(expandRowIndex)
        : (this.entrySelectedRow = []);
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + expandRowIndex + ` input`, index);
    } else {
      this.setFocus(`#cm_` + this.tableInfo[0]?.formControl + this.selectedRow + ` input`, this.selectedRow);
      // Only a real row index means the user actually attempted to collapse a row. `index` is
      // undefined on the automatic ngAfterViewInit/ngOnChanges restore call (no [expandedRowIndex]
      // bound), and without this guard that lifecycle call — not a user click — was popping the
      // "Unresolved errors" modal every time the form was invalid, including on pill re-activation.
      if (index >= 0 && this.theForm?.invalid) {
        this.entrySelectedRow = [];
        setTimeout(() => {
          this.collapseAttempted.emit();
          this.entrySelectedRow = this.getSelectedRow(this.selectedRow);
        }, 10);
      }
    }
    this.scrollToTop();
    this.selectedRowIndex.emit(index);
  }

  getSelectedRow(fieldID) {
    const theForm = this.theForm as unknown as UntypedFormArray;
    const selectedRow = theForm.controls.filter((formCtrl) => formCtrl?.get('FieldID')?.value === fieldID);
    return selectedRow.length > 0 && this.enableSearch ? selectedRow[0] : this.theForm.controls[fieldID];
  }

  public scrollToTop() {
    requestAnimationFrame(() => {
      const documentNameHeader = this.elementRef?.nativeElement?.querySelector('.document-name-header');
      const InputField =
        this.selectedRow === 0 || (this.isTabDevice && this.pTableParam?.documentLength && this.pTableParam?.isPortrait)
          ? this.elementRef?.nativeElement?.querySelector(`#${this.pTableParam?.id}`)
          : documentNameHeader || this.elementRef?.nativeElement?.querySelector('.expandedBackground');
      if (InputField !== null) {
        if (!this.pTableParam.expandViewGrid) {
          (InputField as HTMLElement).scrollIntoView({ behavior: 'instant', block: 'start' });
        } else {
          (InputField as HTMLElement).scrollIntoView({ behavior: 'instant', block: 'center' });
        }
      }
    });
  }

  public isAnObject(val: object | string | number): boolean {
    return typeof val === 'object';
  }

  public closeRowExpansion(index: number): void {
    if (this.customGrid?.value?.length > 0) {
      if (this.requiredExpandRowValidation) {
        let selectedGrid = this.theForm as unknown as UntypedFormArray;
        const originalFormGroup = selectedGrid.at(index) as UntypedFormGroup;
        if (this.triggerExpandRowValidation(originalFormGroup)) return;
      }
      this.customGrid?.toggleRow(this.customGrid.value[index]);
      this.entrySelectedRow = this.pTableParam.SelectionRequired
        ? this.theForm?.controls[index]
        : (this.entrySelectedRow = []);
      /* CF-021 containment: an explicit close retains nothing - the host stores "no row expanded" rather
       * than the closed row's index, and `selectedRow` is released so the next expand of a *different*
       * row is not treated as a swap away from a row that is no longer open. Gated on `containRowErrors`
       * so `avoidable-denied` / `discharge-planning` keep emitting the closed row's index. */
      if (this.containRowErrors) {
        this.selectedRow = -1;
        this.getExpandedRowIndexFromStore.emit({ ID: -1, Status: false });
      } else {
        this.getExpandedRowIndexFromStore.emit({ ID: index, Status: false });
      }
    }
    this.collapseAttempted.emit();
  }

  public onRowExpand(state) {
    if (state && !this.pTableParam.expandViewGrid) {
      this.tableHeight = 'none';
    } else {
      this.tableHeight = this.pTableParam.tableHeight;
    }
    this.isExpanded = state;
  }

  public addNewRow(pTableId: string) {
    // CF-021: guard before mutating - a disabled Alloy button still has a live (click) and a keyboard path.
    // No modal - focus the invalid row already open, so the user lands on the fix directly.
    // `revalidateRow` first: consumers gate their inline errors on `touched`, so a row the user added and
    // never edited has to be marked touched here or the refusal would have nothing visible to point at
    // (and `focusFirstInvalidField` would find no `.form-icon-field-invalid` to focus).
    if (this.containRowErrors && (this.isInquiry || this.theForm?.invalid)) {
      const openRow = (this.theForm as unknown as UntypedFormArray)?.at?.(this.selectedRow) as UntypedFormGroup;
      revalidateRow(openRow);
      this.blockedRowErrorsChange.emit(UNRESOLVED_ERRORS_MESSAGE);
      this.focusFirstInvalidField(this.selectedRow);
      return;
    }
    const gridLength = this.enableSearch
      ? this.customGrid.value.length
      : (this.theForm?.controls?.length as unknown as number);
    const length = this.getFieldID();
    this.caseManagementService.setNewRow({ length, pTableId });
    setTimeout(() => {
      this.rowExpand(gridLength);
      this.theForm?.markAsTouched();
      this.theForm?.markAsDirty();
      this.setDefaultMenuItems();
    }, 150);
    this.newRowAdded.emit();
  }

  handleExpand(event) {
    event?.stopPropagation();
  }

  setDefaultMenuItems(rowIndex?: number) {
    const isRowInvalid =
      rowIndex != null && this.theForm?.controls?.[rowIndex]
        ? this.theForm.controls[rowIndex].invalid
        : this.theForm?.invalid;
    this.contextMenuList = [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'Duplicate',
        disabled: this.isInquiry || isRowInvalid || this.pTableParam?.disableDuplicate ? true : false,
      },
      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: this.isInquiry ? true : false,
      },
    ];
  }

  private setFocus(element: string, rowIndex: number) {
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        let focusEle = this.elementRef?.nativeElement?.querySelector(
          `#expandedRow_${this.pTableParam?.id}${rowIndex} .expandedContainer ${element}`
        );
        if (focusEle !== null) {
          this.renderer?.selectRootElement(focusEle)?.focus();
        }
      });
  }

  /** CF-021 (contained mode) - focuses the first invalid input in the given row's expanded panel,
   *  instead of a modal, when an affordance (row swap / Add / Duplicate) is refused. Scrolls it into
   *  view first since the offending row may not be visible.
   * @param rowIndex the row whose expanded panel holds the unresolved error
   */
  private focusFirstInvalidField(rowIndex: number): void {
    if (rowIndex === undefined || rowIndex === null || rowIndex < 0) {
      return;
    }
    of({})
      .pipe(delay(100))
      .subscribe(() => {
        const invalidField = this.elementRef?.nativeElement?.querySelector(
          `#expandedRow_${this.pTableParam?.id}${rowIndex} .expandedContainer .form-icon-field-invalid`
        );
        if (invalidField) {
          invalidField.scrollIntoView({ behavior: 'smooth', block: 'center' });
          this.renderer?.selectRootElement(invalidField)?.focus();
        }
      });
  }

  customSort(event?: SortEvent) {
    if (event) {
      this.sortField = event.field;
      this.sortOrder = event.order;
    }

    // For paginated grids, emit sort event to parent component
    if (this.pTableParam?.pagination) {
      const sortEvents: SortEvent = {
        field: this.sortField,
        order: this.sortOrder,
      };
      this.sortChange.emit(sortEvents);
      return;
    }

    // For non-paginated grids, handle sorting locally
    let selectedFieldID = this.entrySelectedRow?.value?.FieldID;
    const sortEvent: SortEvent =
      event ||
      ({
        field: this.PaginateFieldSort,
        order: this.sortOrder,
      } as SortEvent);

    const sortedObject = Utilities.customSort(
      sortEvent,
      this.theForm?.controls,
      this.pTableParam?.headerConfigSort
    ) as unknown;
    let selectedGrid = this.theForm as unknown as UntypedFormArray;

    const sortedIndex = this.enableSearch
      ? this.customGrid.value.findIndex((value) => value.value?.FieldID === selectedFieldID)
      : selectedGrid?.controls?.findIndex((value) => value.value?.FieldID === selectedFieldID);
    this.getExpandedRowIndexFromStore.emit({ ID: sortedIndex, Status: this.isExpanded });
    return sortedObject;
  }

  public oncontextMenuClick(menuItemKey: string, rowIndex): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateRow(rowIndex);
        return;
      case 'Delete':
        this.removeRow(rowIndex);
        return;
    }
  }

  toggleContext(index) {
    this.currentIndex = index;
    this.setDefaultMenuItems(index);
    const currentElement = this.elementRef?.nativeElement?.querySelector(
      '#contextMenuSelector_' + this.pTableParam?.id + index
    );
    if (this.currentIndex === 0) {
      const currentTable = this.elementRef?.nativeElement?.querySelector(
        '#' + this.pTableParam?.id + ' .p-datatable-thead'
      );
      if (currentTable) {
        this.renderer?.setAttribute(currentTable, 'style', 'z-index:0 !important;');
      }
    }
    if (currentElement?.lastElementChild) {
      currentElement.lastElementChild.directionalHint = 'bottom-end';
    }
  }

  tableScrollBar(event) {
    //to hide context menu on table scroll
    if (event?.target?.className === 'p-datatable-wrapper') {
      of({})
        .pipe(debounceTime(200))
        .subscribe(() => {
          const currentElement = this.elementRef?.nativeElement?.querySelector(
            '#contextMenuSelector_' + this.pTableParam?.id + this.currentIndex
          );
          if (currentElement?.lastChild) {
            /* `hide()` (not the `visible` property) - setting `visible` directly only updates
             * `sympl-contextual-menu`'s internal state and skips its `menuClose` emit, so
             * `sympl-quick-menu` never learns the menu closed and its ellipsis button is stuck
             * showing the `--open` (selected-looking) state with no popup left to dismiss it. */
            void (currentElement.lastChild as HTMLElement & { hide?: () => Promise<void> })?.hide?.();
            const currentTable = this.elementRef?.nativeElement?.querySelector(
              '#' + this.pTableParam?.id + ' .p-datatable-thead'
            );
            if (currentTable) {
              // fixed context-menu toggle issue for first row of table
              this.renderer?.setAttribute(currentTable, 'style', 'z-index:566 !important;');
            }
          }
        });
    }
  }

  /**
   * Re-runs validation over the open row and reports whether it must stay open.
   *
   * CF-021: this used to `setErrors({ required: true })` over every invalid child, which OVERWROTE the
   * real error — a `dateSyntax` or `invalidCacheCharacters` failure then reported as "Required", and a
   * lone `required` error is hidden by `Utilities.hasError` until a save is attempted, so the block had
   * no visible cause at all. `updateFormValidity` already re-evaluates each control, so the errors the
   * validators actually produced are the ones that survive and render.
   */
  triggerExpandRowValidation(selectedRowGrid): boolean {
    // CF-021: contained mode revalidates without rewriting the children's errors, and explains the block.
    // No modal - focus the offending field directly, so the user lands on the fix rather than an extra
    // dialog to dismiss first.
    if (this.containRowErrors) {
      const blocked = revalidateRow(selectedRowGrid);
      this.blockedRowErrorsChange.emit(blocked ? UNRESOLVED_ERRORS_MESSAGE : null);
      if (blocked) {
        this.focusFirstInvalidField(this.selectedRow);
      }
      return blocked;
    }
    let isRestrictDuplicate = false;
    updateFormValidity(selectedRowGrid);
    Object.keys(selectedRowGrid?.controls).forEach((formKey) => {
      if (selectedRowGrid?.controls[formKey]?.invalid) {
        selectedRowGrid?.controls[formKey]?.markAsTouched();
        isRestrictDuplicate = true;
      }
    });
    return isRestrictDuplicate;
  }

  duplicateRow(rowIndex: number) {
    let selectedGrid = this.theForm as unknown as UntypedFormArray;
    const originalFormGroup = selectedGrid.at(rowIndex) as UntypedFormGroup;

    // CF-021: guard before mutating; a refused Duplicate must not move the expansion index.
    if (this.containRowErrors && this.isInquiry) {
      return;
    }
    if (this.requiredExpandRowValidation && this.triggerExpandRowValidation(originalFormGroup)) {
      return;
    }

    this.isSuTable = true;
    this.subSink.sink = of({})
      .pipe(delay(150))
      .subscribe(() => {
        this.entrySelectedRow = this.pTableParam.SelectionRequired
          ? this.theForm?.controls[rowIndex]
          : (this.entrySelectedRow = []);
        this.setDefaultMenuItems();
      });

    // Clone the original form group, including the group-level validator
    const clonedFormGroup = this.fb.group(
      {},
      {
        validator: originalFormGroup?.validator, // Copy synchronous validators
        asyncValidator: originalFormGroup?.asyncValidator, // Copy asynchronous validators
      }
    );

    // Copy controls and their values
    for (const controlName in originalFormGroup.controls) {
      if (originalFormGroup.controls.hasOwnProperty(controlName)) {
        const control = originalFormGroup.get(controlName);
        if (this.isFormArray(control)) {
          let clonedForm = this.duplicatedFormArray(control);
          clonedFormGroup.addControl(controlName, clonedForm);
        } else {
          clonedFormGroup.addControl(
            controlName,
            this.fb.control(control?.value, control?.validator, control?.asyncValidator)
          );
        }
      }
    }

    // Insert the cloned form group into the form array
    selectedGrid.insert(rowIndex + 1, clonedFormGroup);

    // Set specific values for the cloned row
    const newFieldId = this.getFieldID();
    clonedFormGroup.get('FieldID')?.setValue(newFieldId);
    clonedFormGroup.get('isNew')?.setValue(true);

    // Expand the new row if needed
    this.rowExpand(rowIndex + 1);
    this.theForm?.markAsTouched();
    this.theForm?.markAsDirty();
    this.theForm?.updateValueAndValidity();
  }

  duplicatedFormArray(control: AbstractControl): AbstractControl {
    if (control instanceof FormGroup) {
      const group = {};
      Object.keys(control.controls).forEach((key) => {
        group[key] = this.duplicatedFormArray(control.get(key));
      });
      return this.fb.group(group, { validators: control.validator, asyncValidators: control.asyncValidator });
    } else if (control instanceof UntypedFormArray) {
      const controls = control.controls.map((c) => this.duplicatedFormArray(c));
      return this.fb.array(controls, { validators: control.validator, asyncValidators: control.asyncValidator });
    } else if (control instanceof UntypedFormControl) {
      const clonedControl = this.fb.control(control.value, control.validator, control.asyncValidator);
      clonedControl.updateValueAndValidity();
      return clonedControl;
    }
  }

  isFormArray(control): boolean {
    return control && Array.isArray(control.controls);
  }

  private getFieldID() {
    let selectedGrid = this.theForm as unknown as UntypedFormArray;
    let latestIndex = selectedGrid?.value?.map((obj) => obj?.FieldID as unknown);
    let newIndex = latestIndex?.length ? Math.max(...latestIndex) : -1;
    return newIndex + 1;
  }

  public removeRow(rowIndex, isContextClick: boolean = false, event?) {
    let rowExpandedID = this.selectedRow;
    if (rowExpandedID !== rowIndex && this.isExpanded && this.pTableParam.SelectionRequired) {
      this.customGrid.toggleRow(this.customGrid.value[rowExpandedID]);
    }
    const message = 'Are you sure you want to delete this ' + this.pTableParam?.deleteText + '?';
    const modalOptions = this.modelWindow(message, true);
    modalOptions.ignoreBackdropClick = true;
    const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

    let deletedRow = rowIndex;
    let removeData = this.modalService?.onHide?.subscribe(() => {
      this.setDefaultMenuItems();
      if (this.modalServiceResponseCheck(responseTypeChangeModelRef, removeData)) {
        if (this.customGrid?.value?.length > 0 && isContextClick) {
          this.customGrid.toggleRow(this.customGrid.value[rowIndex]);
        }
        let form = this.theForm as unknown as UntypedFormArray;
        if (!this.enableSearch) {
          form.removeAt(rowIndex);
        } else {
          let formGrid = this.customGrid.value;
          const removeItem = formGrid.splice(rowIndex, 1);
          if (removeItem.length > 0) {
            const findIndex = form.controls.findIndex(
              (formGroup) => formGroup.get('FieldID')?.value === removeItem[0].get('FieldID')?.value
            );
            if (findIndex !== -1) form.removeAt(findIndex);
          }
        }
        this.selectedRow = -1;
        deletedRow = rowIndex === 0 ? 0 : rowIndex - 1;
        this.getDeletedRow.emit(rowIndex);

        this.theForm?.markAsTouched();
        this.theForm?.markAsDirty();
        this.theForm?.updateValueAndValidity();
        this.setDefaultMenuItems();
      }
      if (this.pTableParam.SelectionRequired && !this.theForm?.controls[deletedRow]?.invalid) {
        this.entrySelectedRow = this.pTableParam.SelectionRequired
          ? this.theForm?.controls[deletedRow]
          : (this.entrySelectedRow = []);
        this.getExpandedRowIndexFromStore.emit({
          ID: this.expandedRowIndex?.ID,
          Status: responseTypeChangeModelRef.content?.value === 'OK' ? false : this.expandedRowIndex?.Status,
        });
      }
    });
    event?.stopPropagation();
  }
  /**
   * Common method used to handle model config
   * @param windowMessage Message for modal
   * @param canButton Cancel button required or not - boolean
   * @returns Modal object
   */
  public modelWindow(windowMessage, canButton: boolean = false) {
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Delete' + ' ' + this.pTableParam?.deleteTitle,
        message: windowMessage,
        icon: MessageIcon?.warning,
        responseButtons: canButton
          ? [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]
          : [{ text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
  }
  /**
   * This method is used to handle user clik on warning message
   * @param responseTypeSubscribe model object
   * @param subscribe subscription
   * @returns true or false based on user click
   */
  public modalServiceResponseCheck(responseTypeSubscribe, subscribe): boolean {
    let modelResponse = false;
    if (responseTypeSubscribe) {
      responseTypeSubscribe.hide();
      if (responseTypeSubscribe.content?.value === 'OK') {
        modelResponse = true;
      }
    }
    subscribe.unsubscribe();
    return modelResponse;
  }

  trackLink(trackingNumber: string, CarrierCode: number, control, index) {
    this.trackingLinkData.emit({ trackingNumber, CarrierCode, control, index });
  }

  public CountFiles(rowData) {
    const f = new Filefunctions();
    return rowData ? f.CountFiles(rowData) : 0;
  }

  public AttachFiles(rowData) {
    const f = new Filefunctions();
    f.AttachFile(
      rowData,
      this.attachModalRef,
      this.isInquiry,
      this.caseManagementService.getAttachmentHeader(rowData),
      this.modalService,
      []
    );
  }
  protected disableTooltip(selector: string | HTMLElement) {
    let cm_TooltipElement =
      typeof selector === 'string' ? this.elementRef?.nativeElement?.querySelector(selector) : selector;
    this.tooltipVar = cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
  }
  onPageChange(event?: CustomEvent<SymplPaginationEvent>): void {
    this.pageEvent = event.detail;
    this.pageSize = this.pageEvent.pageSize;
    this.currentPage = this.pageEvent.page;
    this.sortOrder = 1;
    this.pageChange.emit({ page: this.currentPage, pageSize: this.pageSize });
  }
}
