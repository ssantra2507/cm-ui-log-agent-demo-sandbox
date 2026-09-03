import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DxDataGridComponent } from 'devextreme-angular';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { warningMessages } from 'src/cm-core/classes/constant';
import { MemberOfTypes } from 'src/cm-model/form-definition';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';

/** One selectable response type as returned by `FormDefinitionService.ResponseType()`. */
interface ResponseTypeOption {
  DisplayValue?: string;
  OID?: string;
  Code?: string;
}

/**
 * Response-type lists keyed by function code (`FD`, `RDEDP`), plus the shared `Single` list. This is
 * the shape actually returned at runtime and the shape cached in `sessionStorage.responseType`.
 *
 * NOTE: `FormDefinitionService.ResponseType()` is *declared* as `Observable<ResponseTypeObjectAPI>`
 * — a single flat `{OID, Description, Code, DisplayValue}`. That annotation does not match the
 * runtime payload, which is this map, hence the explicit localised cast at the call site below.
 * Correcting the service signature is a separate change and would touch every existing consumer.
 */
type ResponseTypeMap = Record<string, ResponseTypeOption[]>;

/** Minimal shape of the DevExtreme grid events this component handles. */
interface DxRowEvent {
  key?: unknown;
  data?: FormGroup;
  rowElement?: HTMLElement;
  rowType?: string;
}

interface DxReorderEvent {
  fromIndex: number;
  toIndex: number;
}

/**
 * FieldsTabV2Component — the Form Designer **Fields** tab, rendered with the DevExtreme DataGrid.
 *
 * The grid is presentation only. `theForm.fieldsTab` (a `FormArray` of row `FormGroup`s built by the
 * shared `FieldTabService.populateFieldTable()`) remains the single source of truth for order,
 * membership and validation, and is what the shell serialises into `SetUserFormDefinition`. Cells
 * bind to it directly with `formControlName`, so the persisted contract is unchanged; DevExtreme's
 * own editing/data-cache features are intentionally left off so there is no second copy to diff.
 *
 * The `@Input()` surface and the three members the shell reaches into (`getFieldsData`,
 * `updateApply`, `formOID`) are fixed by `form-definition.component.ts` and must not be renamed.
 *
 * Not re-implemented here — these are separate components/services, reused as-is: the response-type
 * sub-tab config panels (reached through `cm-app-response-type-subtab-config` in the master-detail
 * row) and the categorical/radio-group/explorer menu builders on `FieldTabService`.
 */
@Component({
  standalone: false,
  selector: 'cm-app-fields-tab-v2',
  templateUrl: './fields-tab-v2.component.html',
  styleUrls: ['./fields-tab-v2.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldsTabV2Component extends MidasTabPushComponent<unknown> implements OnInit, OnChanges, OnDestroy {
  @Input() theModel = [];
  @Input() theForm: FormGroup;
  @Input() displayDeactivatedItems;
  @Input() isInquiryMode: boolean;
  @Input() screenModeValue: string;
  // `functionCode` (FD / RDEDP / ESD ...) is inherited from MidasTabComponent as a typed
  // `@Input() functionCode: MidasFunctions` — do not redeclare it here. It drives the
  // response-type list.

  // Not `readonly`: Angular assigns it after view init, and the specs substitute a stub instance.
  @ViewChild(DxDataGridComponent) private grid: DxDataGridComponent;

  /** Response-type options for a normal Form Definition. */
  public responseTypes: ResponseTypeOption[] = [];
  /** Response-type options for an RDE definition. */
  public rdeResponseTypes: ResponseTypeOption[] = [];
  /** The subset used when a field already stores a single-select value. */
  public singleResponseTypes: ResponseTypeOption[] = [];

  /**
   * What the grid renders: the row FormGroups, minus any the visibility rule hides. A concrete array
   * rather than a getter, because DevExtreme reloads whenever the `dataSource` reference changes —
   * a getter would hand it a new array on every change-detection pass and thrash the grid.
   */
  public rows: FormGroup[] = [];

  /**
   * Member Of options per row, keyed by FieldID. Precomputed because the cell template asks for them
   * during render and `validateMemberOfList` walks the whole field set.
   */
  private readonly memberOfOptionsByFieldId = new Map<number, string[]>();

  /**
   * Names of every field that can *contain* other fields (response type in `MemberOfTypes`). This is
   * the candidate list `validateMemberOfList` filters down per row — it is not itself an option list.
   */
  private memberOfNames: string[] = [];

  /** Index into the FormArray of the row the user last selected; drives "add above selected". */
  public selectedIndex = -1;

  /**
   * The two placements offered by the toolbar's Add row button. These mirror the shell's own
   * contextual add-row menu (`addtopRow$` / `addbottomRow$`) so the tab and the shell can't disagree
   * about where a new field goes.
   */
  public readonly addRowOptions: { key: 'top' | 'bottom'; text: string; icon: string }[] = [
    { key: 'top', text: 'Add to top', icon: 'arrowup' },
    { key: 'bottom', text: 'Add to bottom', icon: 'arrowdown' },
  ];

  /**
   * The grid's `rowDragging` option, passed as one object. See the template comment: its handlers
   * cannot be supplied as `[onDragStart]`/`[onReorder]` bindings because Angular blocks `[on…]`
   * property bindings (NG0306). Assembled in `ngOnInit`, once `isInquiryMode` has been bound.
   */
  public rowDragging: Record<string, unknown> = {};

  /**
   * Form OID from the route. `0` means an unsaved definition, which is the signal that there is no
   * IndexedDB store yet and the tab should open with one blank row. The parent shell rewrites this
   * after the first successful save (see `rewriteURL`).
   */
  public formOID: number;

  /** Field rows as read out of IndexedDB — the hydration source, not the edit surface. */
  private fieldsData: Set<Record<string, unknown>> = new Set();

  /** RDE form types whose DB-backed fields must stay enabled/undeletable. */
  private rdeFormMandatoryFields;

  /** Field name before the current rename, so Member Of references can follow the rename. */
  private previousFieldName = '';

  /**
   * DevExtreme editors raise `onValueChanged` for programmatic writes as well as user edits, so
   * hydrating or inserting a row would otherwise flag every touched row as Edited. Raised while this
   * component is the one doing the writing.
   */
  private suppressRowEvents = 0;

  /**
   * Virtualisation threshold. The whole field set is already in memory (one `GetUserFormDefinition`
   * hydrates the FormArray) — virtual mode windows the **DOM**, it does not page the data. Left off
   * for small definitions so their scroll and print behaviour is unchanged.
   */
  public readonly virtualThreshold = 100;

  private readonly subscriptions = new Subscription();

  constructor(
    private readonly fieldTabService: FieldTabService,
    private readonly formDefinitionService: FormDefinitionService,
    private readonly rdeService: RdeService,
    private readonly spinner: NgxSpinnerService,
    private readonly route: ActivatedRoute,
    modalService: BsModalService,
    cdRef: ChangeDetectorRef,
  ) {
    super(modalService, cdRef);
  }

  ngOnInit(): void {
    this.rowDragging = {
      allowReordering: !this.isInquiryMode,
      showDragIcons: true,
      dropFeedbackMode: 'push',
      onDragStart: this.onDragStart,
      onReorder: this.onReorder,
    };
    this.resolveFunctionCode();
    this.formOID = parseInt(this.route?.snapshot?.paramMap?.get('FormOID'), 10);
    this.loadResponseTypes();
    this.getFieldsData(false);
    this.initShellActions();
  }

  /** Showing or hiding deactivated fields changes which rows the grid is given. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.displayDeactivatedItems && !changes.displayDeactivatedItems.firstChange) {
      this.syncRows();
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  /**
   * The shell's "add row" contextual menu and the multi-select response config drive this tab through
   * service subjects rather than `@Output()`s, so those controls are wired here.
   */
  private initShellActions(): void {
    this.subscriptions.add(this.formDefinitionService?.addtopRow$?.subscribe(() => this.addRow(0)));
    this.subscriptions.add(
      this.formDefinitionService?.addbottomRow$?.subscribe(() => this.addRow(this.fieldsTab?.length ?? 0)),
    );
    this.subscriptions.add(
      this.formDefinitionService?.addaboveSelectedRow$?.subscribe(() =>
        this.addRow(this.selectedIndex >= 0 ? this.selectedIndex : 0),
      ),
    );
    this.subscriptions.add(
      this.fieldTabService?.selectMultiple?.subscribe(() => {
        if (this.selectedIndex >= 0) {
          this.expandConfig(this.selectedIndex);
        }
      }),
    );
  }

  /**
   * The shell does **not** bind `functionCode` on the Fields tab, so it is read off the route: the
   * only way into this screen is
   * `formdefinition/entry/:FunctionCode/:PatientOID/:EncounterOID/:FormOID/:EpisodeOID`. An
   * explicitly bound input still wins, so the component stays testable outside the route.
   */
  private resolveFunctionCode(): void {
    if (!this.functionCode) {
      this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    }
  }

  /** The rows FormArray. Single source of truth for order, membership and validation. */
  public get fieldsTab(): FormArray {
    return this.theForm?.get('fieldsTab') as FormArray;
  }

  /** Window the DOM only once a definition is big enough to need it. */
  public get enableVirtualScroll(): boolean {
    return (this.fieldsTab?.length ?? 0) > this.virtualThreshold;
  }

  public get isRdeForm(): boolean {
    return this.fieldTabService?.isRDEForm(this.functionCode);
  }

  /** FormArray index of a row. The grid only ever hands back the FormGroup itself. */
  public indexOf(row: FormGroup): number {
    return this.fieldsTab?.controls?.indexOf(row) ?? -1;
  }

  /**
   * Rebuild the grid's data source from the FormArray. Called after every structural change; a new
   * array reference is what tells DevExtreme to reload.
   */
  private syncRows(): void {
    const all = (this.fieldsTab?.controls ?? []) as FormGroup[];
    this.rows = this.displayDeactivatedItems ? [...all] : all.filter((row) => row.get('Active')?.value !== false);
    this.detectChanges();
  }

  // ---------------------------------------------------------------------------------------------
  // Response types
  // ---------------------------------------------------------------------------------------------

  /**
   * Response-type list for a given row: a field that already *stores* a single-select value is
   * restricted to the single-select list, because widening it would orphan the stored value.
   */
  public responseTypeOptionsFor(row: FormGroup): ResponseTypeOption[] {
    const current = row?.get('ResponseValidation')?.get('Name')?.value;
    const isSingle = current === 'SELECT SINGLE' || current === 'DROP DOWN SINGLE SELECT';
    if (row?.get('LocationToStore')?.value && isSingle) {
      return this.singleResponseTypes;
    }
    return this.isRdeForm ? this.rdeResponseTypes : this.responseTypes;
  }

  /** Prefer the sessionStorage cache so this tab and the legacy one share a single fetch. */
  private loadResponseTypes(): void {
    if (!this.functionCode) {
      return;
    }
    const code = this.isRdeForm ? MidasFunctions.RDEDP : MidasFunctions.FD;
    const cached = JSON.parse(sessionStorage?.getItem('responseType')) || {};

    if (cached[code]) {
      this.applyResponseTypes(code, cached);
      return;
    }

    this.subscriptions.add(
      this.formDefinitionService?.ResponseType(this.functionCode)?.subscribe((response) => {
        // See the ResponseTypeMap note: the service's declared type is narrower than its payload.
        this.applyResponseTypes(code, response as unknown as ResponseTypeMap);
        this.detectChanges();
      }),
    );
  }

  private applyResponseTypes(code: string, source: ResponseTypeMap): void {
    this.singleResponseTypes = source?.Single ?? [];
    if (code === MidasFunctions.RDEDP) {
      this.rdeResponseTypes = source?.[MidasFunctions.RDEDP] ?? [];
    } else {
      this.responseTypes = source?.[MidasFunctions.FD] ?? [];
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Hydration
  // ---------------------------------------------------------------------------------------------

  /**
   * Hydrate `fieldsTab` from the IndexedDB store the shell writes after `GetUserFormDefinition`.
   * `IndexDbService` exposes write and delete only, so the store is opened directly here.
   *
   * Public because the shell calls it with `newForm = true` after a successful save: at that point
   * the controls already exist and only their values need refreshing from the saved payload.
   */
  public getFieldsData(newForm: boolean): void {
    const store = this.functionCode;
    if (!store) {
      return;
    }
    this.spinner?.show();
    const request = window?.indexedDB?.open(store);
    request.onsuccess = (event) => {
      const database = (event.target as IDBOpenDBRequest)?.result;
      if (database?.objectStoreNames?.contains(store)) {
        const objectStore = database.transaction(store, 'readonly')?.objectStore(store);
        const dataRequest = objectStore?.getAll();
        dataRequest.onsuccess = () => {
          this.fieldsData = new Set(dataRequest?.result?.[0]?.Criteria ?? []);
          if (this.fieldsData.size) {
            if (this.isRdeForm) {
              this.rdeFormMandatoryFields = this.rdeService?.getRDEFormTypeMandatoryFields(this.functionCode);
            }
            this.refreshMemberOfNames();
            this.populateData(newForm);
            this.revealInvalidRows();
          } else {
            this.addRow(0);
          }
          this.spinner?.hide();
        };
      } else if (this.formOID === 0) {
        // Brand-new definition: no store was ever written, so start the user off with one row.
        this.addRow(0);
        this.spinner?.hide();
      } else {
        this.spinner?.hide();
      }
    };
  }

  /**
   * Build (or refresh) one FormGroup per stored field. Rows are always built by
   * `FieldTabService.populateFieldTable()` so the save payload stays identical to the legacy tab's.
   */
  private populateData(newForm: boolean): void {
    this.suppressRowEvents++;
    try {
      if (!newForm) {
        this.fieldsTab?.clear();
      }
      [...this.fieldsData].forEach((data, index) => {
        if (!newForm) {
          this.fieldsTab?.push(this.fieldTabService?.populateFieldTable(data));
        }
        const row = this.fieldsTab?.at(index) as FormGroup;
        if (!row) {
          return;
        }
        row.patchValue(data);
        row.get('Edited')?.setValue(data?.Edited);
        row.get('isCustomize')?.setValue(!!data?.isCustomize);
        row.get('MemberOfDisabled')?.setValue(this.isMemberOfDisabled(data));
        this.applyActiveEnablement(row);
      });
    } finally {
      this.suppressRowEvents--;
    }
    this.refreshMemberOfOptions();
    this.publishTabValidity();
    this.syncRows();
  }

  /**
   * Decide whether a row's Active checkbox is editable: system and RDE DB-backed fields are locked,
   * and a member of a deactivated container follows its container.
   */
  private applyActiveEnablement(row: FormGroup): void {
    const active = row.get('Active');
    const criteria = row.get('Criteria')?.value;
    const memberOfName = row.get('MemberOf')?.get('Name')?.value;

    if (
      this.fieldTabService?.fieldDisableCheck(row, this.isInquiryMode, this.isRdeForm) ||
      this.fieldTabService?.checkRDEDBFormFields(row, this.isRdeForm, this.rdeFormMandatoryFields) ||
      (!active?.value && memberOfName !== '' && !this.memberOfNames.includes(criteria)) ||
      (this.memberOfNames.includes(criteria) && this.fieldTabService?.isParentDeactivated(row, this.fieldsTab))
    ) {
      active?.disable();
    } else {
      active?.enable();
    }
  }

  /** Member Of is fixed for system fields, for saved members of a GRID, and in inquiry mode. */
  private isMemberOfDisabled(data): boolean {
    return !!(
      data?.SystemField ||
      (data?.LocationToStore &&
        this.formDefinitionService?.isSelectedMemberOfIsGrid(data?.MemberOf?.Name, [...this.fieldsData], 'GRID')) ||
      this.isInquiryMode
    );
  }

  /** Mark rows that arrived invalid as touched so their inline errors show without a click. */
  private revealInvalidRows(): void {
    this.fieldsTab?.controls?.forEach((row) => {
      if (row.get('Criteria')?.invalid || row.get('ResponseValidation')?.get('Name')?.invalid) {
        row.markAsTouched();
      }
    });
  }

  /** Keep the shell's Apply/Save enablement in step with the rows' validity. */
  private publishTabValidity(): void {
    this.fieldTabService?.tabvalid?.next(this.fieldsTab?.status !== 'VALID');
  }

  /** Clear the per-row edited flags once the parent has applied the changes. */
  public updateApply(): void {
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.controls?.forEach((row) => row.get('Edited')?.setValue(false));
    } finally {
      this.suppressRowEvents--;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Membership
  // ---------------------------------------------------------------------------------------------

  /**
   * Recompute the container-field name list, and — when a field has just been renamed — repoint every
   * row that named the old value as its container. Runs over the FormArray, so rows the grid has
   * virtualised away are still included.
   */
  private refreshMemberOfNames(renamedTo: string = null): void {
    if (renamedTo !== null && this.previousFieldName !== '' && renamedTo.trim() !== '') {
      this.suppressRowEvents++;
      try {
        this.fieldsTab?.controls?.forEach((row) => {
          const memberOf = row.get('MemberOf')?.get('Name');
          if (memberOf?.value === this.previousFieldName) {
            memberOf.setValue(renamedTo);
          }
        });
      } finally {
        this.suppressRowEvents--;
      }
    }

    // Before hydration the FormArray is still empty, so seed from the stored rows instead.
    const source = this.fieldsTab?.length ? this.fieldsTab.getRawValue() : [...this.fieldsData];
    this.memberOfNames = [];
    source.forEach((rowValue) => {
      const criteria = rowValue?.Criteria;
      if (
        MemberOfTypes?.includes(rowValue?.ResponseValidation?.Name) &&
        criteria?.trim() !== '' &&
        !this.memberOfNames.includes(criteria)
      ) {
        this.memberOfNames.push(criteria);
      }
    });
  }

  /**
   * Precompute each row's legal containers. `validateMemberOfList` takes the *candidate* name list
   * and returns the permitted subset, so it must always be handed `memberOfNames` — feeding it a
   * previous result would narrow the list a little further on every recompute. It is also handed a
   * copy, because it prepends a blank entry to whatever array it is given.
   *
   * The cast is deliberate: the service is annotated `SelectItem[]` but it filters the string list it
   * was passed and returns those strings (`form-definition.service.ts:224`). Correcting the signature
   * would touch every existing consumer, so the mismatch is pinned down here instead.
   */
  private refreshMemberOfOptions(): void {
    this.memberOfOptionsByFieldId.clear();
    if (!this.memberOfNames.length) {
      return;
    }
    const allValues = this.fieldsTab?.value;
    this.fieldsTab?.controls?.forEach((row) => {
      const options = (this.formDefinitionService?.validateMemberOfList(row, [...this.memberOfNames], allValues) ??
        []) as unknown as string[];
      this.memberOfOptionsByFieldId.set(row.get('FieldID')?.value, options);
    });
  }

  /** Container options for one row's Member Of editor. */
  public memberOfOptionsFor(row: FormGroup): string[] {
    return this.memberOfOptionsByFieldId.get(row?.get('FieldID')?.value) ?? [];
  }

  // ---------------------------------------------------------------------------------------------
  // Row state predicates (also drive the grid's button visibility)
  // ---------------------------------------------------------------------------------------------

  /** System fields are read-only: no rename, no reorder, no delete. */
  public isRowLocked(row: FormGroup): boolean {
    return this.isInquiryMode || !!row?.get('SystemField')?.value;
  }

  /** Field name is fixed for system fields, RDE facility fields and inquiry mode. */
  public isFieldNameLocked(row: FormGroup): boolean {
    return !!(
      this.isInquiryMode ||
      row?.get('SystemField')?.value ||
      (this.isRdeForm && this.fieldTabService?.fieldFacilityCheckForRDE(row))
    );
  }

  /** Response type is fixed once the field is stored in a way that makes the type load-bearing. */
  public isResponseTypeLocked(row: AbstractControl): boolean {
    return !!this.fieldTabService?.isResponseTypeDisabled(row, this.isInquiryMode, this.isRdeForm);
  }

  // ---------------------------------------------------------------------------------------------
  // Grid events
  // ---------------------------------------------------------------------------------------------

  /** Single-row selection is what "add above selected" and the row highlight are driven from. */
  public onSelectionChanged(event: { selectedRowsData?: FormGroup[] }): void {
    this.selectedIndex = this.indexOf(event?.selectedRowsData?.[0]);
  }

  /** Flag invalid rows so the shared `.invalid-row` styling applies. */
  public onRowPrepared(event: DxRowEvent): void {
    if (event?.rowType === 'data' && event?.data?.invalid && event?.data?.touched) {
      event.rowElement?.classList?.add('invalid-row');
    }
  }

  /** A system field must not be draggable even though the grid allows reordering generally. */
  public onDragStart = (event: { fromData?: FormGroup; cancel?: boolean }): void => {
    if (this.isRowLocked(event?.fromData)) {
      event.cancel = true;
    }
  };

  /**
   * Apply a drag to the FormArray — field order *is* array order, so this is the persisted change.
   * Positions are translated through the row objects rather than the grid's indices, because the grid
   * may be showing a filtered subset (deactivated fields hidden).
   */
  public onReorder = (event: DxReorderEvent): void => {
    const moved = this.rows[event?.fromIndex];
    const target = this.rows[event?.toIndex];
    const from = this.indexOf(moved);
    if (from < 0) {
      return;
    }
    const control = this.fieldsTab.at(from);
    this.fieldsTab.removeAt(from);

    let to = target ? this.indexOf(target) : this.fieldsTab.length;
    if (to < 0) {
      to = this.fieldsTab.length;
    }
    // Dragging downwards means the row lands *after* the row it was dropped onto.
    if (event.toIndex > event.fromIndex) {
      to += 1;
    }
    this.fieldsTab.insert(Math.min(to, this.fieldsTab.length), control);
    this.fieldsTab.markAsDirty();
    this.selectedIndex = this.indexOf(control as FormGroup);
    this.syncRows();
  };

  /** The config panel is a single shared surface, so only one row may be expanded at a time. */
  public onRowExpanding(): void {
    this.grid?.instance?.collapseAll(-1);
  }

  public onRowExpanded(event: DxRowEvent): void {
    this.setCustomizeFlag(event?.key as FormGroup, true);
  }

  public onRowCollapsed(event: DxRowEvent): void {
    this.setCustomizeFlag(event?.key as FormGroup, false);
  }

  /**
   * Mirror the expanded state onto the row's `isCustomize` control. The sub-tab config components and
   * the saved payload both read it, so grid state and form state must not diverge.
   */
  private setCustomizeFlag(row: FormGroup, expanded: boolean): void {
    if (!row?.get) {
      return;
    }
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.controls?.forEach((control) => control.get('isCustomize')?.setValue(false));
      row.get('isCustomize')?.setValue(expanded);
    } finally {
      this.suppressRowEvents--;
    }
  }

  /**
   * The chevron row action. Only one row's config panel may be open, so expanding one collapses the
   * rest; `isCustomize` is kept in step by the expanded/collapsed handlers rather than set here.
   */
  public toggleConfig(row: FormGroup): void {
    if (!row) {
      return;
    }
    if (row.get('isCustomize')?.value) {
      this.grid?.instance?.collapseRow(row);
      return;
    }
    this.grid?.instance?.collapseAll(-1);
    this.grid?.instance?.expandRow(row);
  }

  /** Open the config panel for a row programmatically (used by the multi-select response config). */
  private expandConfig(index: number): void {
    const row = this.fieldsTab?.at(index);
    if (!row) {
      return;
    }
    this.grid?.instance?.collapseAll(-1);
    this.grid?.instance?.expandRow(row);
  }

  // ---------------------------------------------------------------------------------------------
  // Row commands
  // ---------------------------------------------------------------------------------------------

  /** Toolbar Add row menu: place the new field at the top or the bottom of the field list. */
  public onAddRowOption(event: { itemData?: { key?: 'top' | 'bottom' } }): void {
    this.addRow(event?.itemData?.key === 'top' ? 0 : (this.fieldsTab?.length ?? 0));
  }

  /**
   * Insert a blank row. `at` defaults to the end; the toolbar menu and the shell's contextual menu
   * both pass an explicit position (top / bottom / above selected).
   */
  public addRow(at: number = this.fieldsTab?.length ?? 0): void {
    if (this.isInquiryMode) {
      return;
    }
    const index = Math.min(Math.max(at, 0), this.fieldsTab?.length ?? 0);
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.insert(index, this.fieldTabService?.populateFieldTable({}));
      const row = this.fieldsTab?.at(index);
      row?.get('FieldID')?.setValue(this.nextFieldId());
      row?.markAsDirty();
      this.selectedIndex = index;
    } finally {
      this.suppressRowEvents--;
    }
    this.refreshMemberOfOptions();
    this.publishTabValidity();
    this.syncRows();
  }

  /**
   * Duplicate a row directly beneath itself, with a fresh FieldID and a cleared LocationToStore so
   * the copy is a new field rather than a second reference to the same stored location.
   */
  public duplicateRow(index: number): void {
    const source = this.fieldsTab?.at(index);
    if (!source || this.isInquiryMode) {
      return;
    }
    this.suppressRowEvents++;
    try {
      const copy = this.fieldTabService?.populateFieldTable(source.value);
      copy.patchValue(source.value);
      copy.get('FieldID')?.setValue(this.nextFieldId());
      copy.get('LocationToStore')?.setValue('');
      copy.get('isCustomize')?.setValue(false);
      this.fieldsTab.insert(index + 1, copy);
      copy.markAsDirty();
      this.selectedIndex = index + 1;
    } finally {
      this.suppressRowEvents--;
    }
    this.refreshMemberOfOptions();
    this.publishTabValidity();
    this.syncRows();
  }

  /** Confirm, then remove the row and any rows that named it as their container. */
  public deleteRow(index: number): void {
    const row = this.fieldsTab?.at(index);
    if (!row || this.isRowLocked(row as FormGroup)) {
      return;
    }
    const message = warningMessages.warningStart + row.get('Criteria')?.value + warningMessages.responseDeleteWarning;
    const modalOptions = this.formDefinitionService?.modalWindowConfig(message, true, true);
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService?.show(MessageComponent, modalOptions);

    // The message modal reports its outcome on hide rather than through an output, so follow the
    // established `modalServiceResposeCheck` handshake instead of inventing a second pattern.
    const onHide = this.modalService?.onHide?.subscribe(() => {
      if (this.fieldTabService?.modalServiceResposeCheck(modalRef)) {
        this.removeRowAndChildren(index);
      }
      onHide?.unsubscribe();
    });
    this.subscriptions.add(onHide);
  }

  /**
   * Remove a row plus its members. Children are resolved from the FormArray, never from rendered
   * rows, so this stays correct for rows the grid has virtualised away.
   */
  private removeRowAndChildren(index: number): void {
    const name = this.fieldsTab?.at(index)?.get('Criteria')?.value;
    this.fieldsTab.removeAt(index);
    if (name) {
      for (let i = this.fieldsTab.length - 1; i >= 0; i--) {
        if (this.fieldsTab.at(i)?.get('MemberOf')?.get('Name')?.value === name) {
          this.fieldsTab.removeAt(i);
        }
      }
    }
    this.selectedIndex = -1;
    this.fieldsTab.markAsDirty();
    this.refreshMemberOfNames();
    this.refreshMemberOfOptions();
    this.publishTabValidity();
    this.syncRows();
  }

  // ---------------------------------------------------------------------------------------------
  // Cell edits
  // ---------------------------------------------------------------------------------------------

  /** Flag the row edited so the shell's dirty tracking and save path pick it up. */
  public markRowEdited(row: FormGroup): void {
    if (this.suppressRowEvents > 0) {
      return;
    }
    row?.get('Edited')?.setValue(true);
    row?.markAsDirty();
  }

  /**
   * Response type changed. The editor binds `DisplayValue` only, so the matching option's `OID` and
   * `Code` have to be patched back onto `ResponseValidation` — the save payload carries all three and
   * a Name without its OID is rejected downstream.
   */
  public onResponseTypeChange(row: FormGroup): void {
    if (this.suppressRowEvents > 0) {
      return;
    }
    const selected = row?.get('ResponseValidation')?.get('Name')?.value;
    const match = this.responseTypeOptionsFor(row)?.find((option) => option?.DisplayValue === selected);
    if (match) {
      this.suppressRowEvents++;
      try {
        row.get('ResponseValidation')?.patchValue(match);
      } finally {
        this.suppressRowEvents--;
      }
    }
    // A row can become (or stop being) a container purely by changing its response type.
    this.refreshMemberOfNames();
    this.refreshMemberOfOptions();
    this.markRowEdited(row);
    this.publishTabValidity();
    this.detectChanges();
  }

  /** Active toggled: members follow their container, so enablement has to be re-evaluated. */
  public onActiveChange(row: FormGroup): void {
    if (this.suppressRowEvents > 0) {
      return;
    }
    this.markRowEdited(row);
    this.fieldsTab?.controls?.forEach((control) => this.applyActiveEnablement(control as FormGroup));
    this.publishTabValidity();
    // A deactivated row may need to disappear (or reappear) depending on the display toggle.
    this.syncRows();
  }

  /** Remember the pre-edit field name so Member Of references can follow a rename. */
  public onFieldNameFocus(row: FormGroup): void {
    this.previousFieldName = row?.get('Criteria')?.value ?? '';
  }

  /** Field name committed: flag duplicates, then repoint anything that referenced the old name. */
  public onFieldNameChange(row: FormGroup): void {
    const index = this.indexOf(row);
    if (index < 0) {
      return;
    }
    this.checkDuplicateName(index);
    this.refreshMemberOfNames(row?.get('Criteria')?.value ?? '');
    this.previousFieldName = '';
    this.refreshMemberOfOptions();
    this.markRowEdited(row);
    this.publishTabValidity();
    this.detectChanges();
  }

  /**
   * Member Of changed: bind the container's FieldID into `MemberOf.OID`, reject a circular pairing,
   * and make the member follow its container's active state.
   */
  public onMemberOfChange(row: FormGroup): void {
    if (this.suppressRowEvents > 0) {
      return;
    }
    const memberOfName = row?.get('MemberOf')?.get('Name');
    const target = this.fieldsTab?.getRawValue()?.find((value) => value?.Criteria === memberOfName?.value);

    if (target) {
      row.get('MemberOf')?.get('OID')?.setValue(target.FieldID);
      if (target.MemberOf?.Name && target.MemberOf.Name === row.get('Criteria')?.value) {
        const message = `${row.get('Criteria')?.value} cannot be a member of ${target.Criteria}, ${
          target.Criteria
        } already a member of ${row.get('Criteria')?.value}`;
        const modalOptions = this.formDefinitionService?.modalWindowConfig(message, false, false);
        modalOptions.ignoreBackdropClick = true;
        this.modalService?.show(MessageComponent, modalOptions);
        this.suppressRowEvents++;
        try {
          memberOfName?.setValue('');
        } finally {
          this.suppressRowEvents--;
        }
        row.get('MemberOf')?.get('OID')?.setValue('');
      }
    } else if (!memberOfName?.value) {
      row.get('MemberOf')?.get('OID')?.setValue('');
    }

    this.applyActiveEnablement(row);
    this.markRowEdited(row);
    this.refreshMemberOfOptions();
    this.detectChanges();
  }

  /**
   * Surface a duplicate field name on the row itself. Runs against the whole FormArray so a
   * duplicate outside the rendered window is still caught.
   */
  public checkDuplicateName(index: number): void {
    const control = this.fieldsTab?.at(index)?.get('Criteria');
    const value = (control?.value ?? '').trim().toLowerCase();
    if (!value) {
      return;
    }
    const duplicate = this.fieldsTab?.controls?.some(
      (row, i) => i !== index && (row.get('Criteria')?.value ?? '').trim().toLowerCase() === value,
    );
    if (duplicate) {
      control?.setErrors({ ...(control.errors ?? {}), duplicateName: true });
    } else if (control?.errors?.duplicateName) {
      // Clear only our own error key; leave any Validators errors (required/maxLength/...) intact.
      const rest = { ...control.errors };
      delete rest.duplicateName;
      control.setErrors(Object.keys(rest).length ? rest : null);
    }
    this.detectChanges();
  }

  /**
   * Highest existing FieldID + 1, delegated to the shared `ReturnMax` so IDs are allocated the same
   * way everywhere in the designer.
   */
  private nextFieldId(): number {
    return this.formDefinitionService?.ReturnMax(this.fieldsTab?.getRawValue());
  }
}
