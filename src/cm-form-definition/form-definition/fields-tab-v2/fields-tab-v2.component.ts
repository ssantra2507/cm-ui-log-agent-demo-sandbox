import {
  AfterViewInit,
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
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { DxDataGridComponent } from 'devextreme-angular';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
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
export class FieldsTabV2Component
  extends MidasTabPushComponent<unknown>
  implements OnInit, AfterViewInit, OnChanges, OnDestroy
{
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

  /**
   * Index into the FormArray of the row the user last selected: the row that shows editors, and the
   * anchor the (currently unexposed) "add above selected" insert would use.
   */
  public selectedIndex = -1;

  /**
   * The grid's `rowDragging` option, passed as one object. See the template comment: its handlers
   * cannot be supplied as `[onDragStart]`/`[onReorder]` bindings because Angular blocks `[on…]`
   * property bindings (NG0306). Assembled in `ngOnInit`, once `isInquiryMode` has been bound.
   */
  public rowDragging: Record<string, unknown> = {};

  /**
   * Form OID from the route. `0` means an unsaved definition and therefore no IndexedDB store yet. The
   * parent shell rewrites it after the first successful save (see `rewriteURL`) and reads it back, so
   * it stays public even though the hydration path no longer branches on it.
   */
  public formOID: number;

  /** Field rows as read out of IndexedDB — the hydration source, not the edit surface. */
  private fieldsData: Set<Record<string, unknown>> = new Set();

  /** RDE form types whose DB-backed fields must stay enabled/undeletable. */
  private rdeFormMandatoryFields;

  /** Field name before the current rename, so Member Of references can follow the rename. */
  private previousFieldName = '';

  /**
   * The row whose Customizations panel was open when this tab was last torn down, waiting to be
   * reopened. Set during hydration and consumed by `restoreOpenConfig` once the grid exists.
   */
  private rowToRestore: FormGroup = null;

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
      // Our own grip column supplies the handle (see the template), so DevExtreme's built-in icon is
      // off and `handle` restricts the drag to that glyph — a row is otherwise click-to-edit, and a
      // whole-row drag surface would fight with selecting a row to edit it.
      showDragIcons: false,
      handle: '.fields-tab-v2__drag-handle',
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

  /**
   * The grid only exists from here on, so a restore that hydration asked for while the view was still
   * being created is applied now. Hydration is an IndexedDB callback and can land on either side of
   * view init, so `restoreOpenConfig` is driven from both and no-ops when it has nothing to do.
   */
  ngAfterViewInit(): void {
    this.restoreOpenConfig();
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

  /**
   * Whether to show the empty state instead of a list of fields. Keyed off `rows` — what the grid is
   * actually rendering — rather than off the FormArray, so hiding the last deactivated field with the
   * "display deactivated items" toggle shows it too.
   *
   * Not `isEmpty`: `MidasTabPushComponent` already owns that name for its `(obj) => boolean` helper.
   */
  public get hasNoFields(): boolean {
    return this.rows.length === 0;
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
   * Nothing is inserted when there is no stored field — not even for a brand-new definition (`formOID`
   * 0, no store). An earlier version called `addRow(0)` in both of those cases; the design instead
   * asks for the empty state ("copy fields from an existing focus study or start a new fresh one"), and
   * a pre-inserted blank row would suppress it. So the first row is always one the user asks for.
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
            // Store exists but holds no field: the empty state, same as a new definition.
            this.syncRows();
          }
          this.spinner?.hide();
        };
      } else {
        // No store was ever written — a brand-new definition. The empty state carries it from here.
        this.syncRows();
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
    // A stored definition can already contain a clash — it has to fail here, not on the next save.
    this.refreshDuplicateNames();
    this.applyInquiryLock();
    this.publishTabValidity();
    this.syncRows();
    this.queueOpenConfigRestore();
  }

  /**
   * Re-apply the shell's read-only state to the rows this tab has just built.
   *
   * `setInquiryMode` (`modulecomponent.ts`) calls `theForm.disable()` once, at the point the definition
   * is assigned — and `disable()` is a snapshot of the tree as it stands. These rows are not in that
   * tree yet: hydration is an IndexedDB callback, so `populateData` pushes them in afterwards. Worse
   * than merely arriving enabled, an enabled child *un*-disables its ancestors — `_calculateStatus()`
   * only reports DISABLED when `_allControlsDisabled()` — so the first pushed row takes `fieldsTab`,
   * and `theForm` with it, back out of the disabled state the shell put them in.
   *
   * Hence the explicit disable rather than trusting the parent. It is what makes the row controls
   * read-only *as controls*, which the template alone cannot do: the open Customizations panel is a
   * separate shared component tree (`cm-app-response-type-subtab-config` and its sub-tabs) bound to
   * these same row controls, and "Customize row" stays enabled in inquiry mode by design — see
   * `FieldTabService.setDefaultMenuItems`, where only Duplicate and Delete are gated on it. So a read-only
   * definition can and should still be opened to *read* its customizations.
   *
   * Nothing is lost from the payload: every consumer of the rows reads `getRawValue()`
   * (`form-definition.component.ts` — `buildTheData`, `updateApply`, the explorer/elapsed checks), which
   * includes disabled controls, so the pill-state write on teardown still round-trips a full definition.
   *
   * `emitEvent: false` because a bare `disable()` raises `valueChanges` on every control, which is what
   * DevExtreme's editors and `markRowEdited` listen for — a read-only definition must not come back from
   * this looking edited.
   */
  private applyInquiryLock(): void {
    if (!this.isInquiryMode) {
      return;
    }
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.disable({ emitEvent: false });
    } finally {
      this.suppressRowEvents--;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Pill state
  // ---------------------------------------------------------------------------------------------

  /**
   * Restore the row the user was working on when they switched pills.
   *
   * Switching away from a pill destroys this component; the shell writes the rows out on teardown
   * (`form-definition.component.ts` — `updateIndexDBData` → `getSessionData`, whose `Criteria` is
   * `theForm.fieldsTab`) and coming back re-creates the tab, which hydrates from that store. So the
   * *rows* already survive a pill switch, including their unsaved edits.
   *
   * What did not survive is which row was open: `isCustomize` rides along in the persisted row — and
   * `populateData` restores the control — but the DevExtreme grid keeps master-detail expansion in its
   * own state, and nothing was re-expanding it. The row therefore came back in the half-restored state
   * where it read as customized — read-only cells, close button in place of the "..." menu — with no
   * Customizations panel below it to explain why. Reopening it here also re-selects the row, so the
   * highlight and "add above selected"
   * target line up with what the user left behind.
   */
  private queueOpenConfigRestore(): void {
    this.rowToRestore =
      ((this.fieldsTab?.controls as FormGroup[]) ?? []).find((row) => !!row.get('isCustomize')?.value) ?? null;
    this.restoreOpenConfig();
  }

  /** Applies a queued restore, if there is one and the grid is up. Safe to call more than once. */
  private restoreOpenConfig(): void {
    const row = this.rowToRestore;
    if (!row || !this.grid?.instance) {
      return;
    }
    // Clear first: expandRow re-enters this component through onRowExpanded, and the restore is one-shot.
    this.rowToRestore = null;
    this.selectedIndex = this.indexOf(row);
    this.grid.instance.selectRows([row], false);
    this.grid.instance.expandRow(row);
    this.detectChanges();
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

  /**
   * Keep the shell's Apply/Save enablement in step with the rows' validity. `tabvalid` is inverted —
   * the shell reads it as "there is a problem".
   *
   * DISABLED counts as no problem: an inquiry-mode FormArray reports DISABLED rather than VALID (see
   * `applyInquiryLock`), and reporting that as a validation failure would light up the invalid-tab
   * treatment on a definition the user is only reading.
   */
  private publishTabValidity(): void {
    const status = this.fieldsTab?.status;
    this.fieldTabService?.tabvalid?.next(status !== 'VALID' && status !== 'DISABLED');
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

  /**
   * Whether a row shows editors instead of plain text. Only one row does at a time — the design puts a
   * single row "under edit" and leaves the rest as a readable list, the same split the legacy tab gets
   * from `p-cellEditor`'s input/output templates.
   *
   * In inquiry mode *no* row is ever active. Selecting a row is still allowed (it is how the grid
   * highlights and how the Customizations panel is reached to read it), so without this clause clicking
   * a row in a read-only definition grew a full set of editors. This is the same switch the legacy tab
   * throws with `[editMode]="isInquiryMode ? '' : 'row'"` — PrimeNG's row-edit mode off means
   * `p-cellEditor` never leaves its output template. The individual `[readOnly]`/`[disabled]` bindings
   * on the editors are *not* enough on their own: they are per-control and each has its own rule, so
   * they neither cover every editor nor stop the row from reading as an edit surface.
   *
   * `isRowLocked` is deliberately not used here — a system field keeps its editors (locked one by one,
   * as before), because only its name and response type are fixed, not the whole row.
   *
   * A row whose Customizations panel is open is *never* active either: opening the panel makes the row
   * itself read-only (see `isRowReadOnly`). Expanding a row also selects it, so the selection clause
   * below would otherwise keep its editors up — hence the explicit early return rather than just
   * dropping a clause.
   *
   * Cheap enough to call from a cell template — `indexOf` is an array scan over the FormArray, and it
   * only runs for rendered rows.
   */
  public isRowActive(row: FormGroup): boolean {
    if (!row || this.isInquiryMode || this.isConfigOpen(row)) {
      return false;
    }
    return this.selectedIndex >= 0 && this.selectedIndex === this.indexOf(row);
  }

  /**
   * Whether this row's Customizations panel is open, which is what swaps the row's overflow ("...") menu
   * for a close button (see the `actionsCell` template).
   *
   * Reads `isCustomize` rather than asking the grid (`isRowExpanded`) so the answer comes from the form —
   * the same control `onRowExpanded`/`onRowCollapsed` keep in step and `queueOpenConfigRestore` restores
   * from. That matters on a pill switch, where the row comes back open from storage and the cells are
   * rendered before `restoreOpenConfig` has told the grid to re-expand it; asking the grid at that moment
   * would answer "collapsed" and the button would flicker back to the menu.
   */
  public isConfigOpen(row: FormGroup): boolean {
    return !!row?.get('isCustomize')?.value;
  }

  /** System fields are read-only: no rename, no reorder, no delete. */
  public isRowLocked(row: FormGroup): boolean {
    return this.isInquiryMode || !!row?.get('SystemField')?.value;
  }

  /**
   * Whether the row's own cells are read-only — locked outright, or locked *for now* because its
   * Customizations panel is open.
   *
   * The panel is a second editing surface for the same field, and it already carries the field's
   * Required checkbox (`response-type-subtab-config`, bound to the same `Mandatory` control). Leaving
   * the grid row editable alongside it gives the same control two live editors on screen at once, and
   * lets the response type — which is what decides *which* sub-tabs the panel shows — be changed from
   * under the open panel. So while the panel is open the row reads as the header for it: plain text
   * cells (`isRowActive` returns false), disabled checkboxes, no drag handle.
   *
   * Only the open row is affected; every other row stays editable, and the row goes back to normal the
   * moment the panel is closed.
   */
  public isRowReadOnly(row: FormGroup): boolean {
    return this.isRowLocked(row) || this.isConfigOpen(row);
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

  /**
   * Single-row selection drives the row highlight *and* which row shows editors, so the cell templates
   * have to be re-evaluated: the row being left goes back to plain text and the row being entered
   * grows its editors.
   */
  public onSelectionChanged(event: { selectedRowsData?: FormGroup[] }): void {
    this.selectedIndex = this.indexOf(event?.selectedRowsData?.[0]);
    this.detectChanges();
  }

  /** Flag invalid rows so the shared `.invalid-row` styling applies. */
  public onRowPrepared(event: DxRowEvent): void {
    if (event?.rowType === 'data' && event?.data?.invalid && event?.data?.touched) {
      event.rowElement?.classList?.add('invalid-row');
    }
  }

  /**
   * A system field must not be draggable even though the grid allows reordering generally, and neither
   * must the row whose Customizations panel is open — its handle is hidden, but the drop target the
   * grid computes is the *rendered* row, and dragging it would slide the panel out from under the
   * pointer mid-edit.
   */
  public onDragStart = (event: { fromData?: FormGroup; cancel?: boolean }): void => {
    if (this.isRowReadOnly(event?.fromData)) {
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

  /**
   * `isCustomize` feeds `isRowActive`, so both handlers re-run change detection to swap the row's cells
   * between text and editors.
   *
   * Neither reaches into the row's DOM to mark it. An earlier version added a
   * `fields-tab-v2__row--expanded` class to tint the row behind an open Customizations panel, but that
   * tint is gone — an open panel is no longer highlighted — and expanding a row selects it anyway, so
   * the ordinary selection treatment already covers it.
   */
  public onRowExpanded(event: DxRowEvent): void {
    this.setCustomizeFlag(event?.key as FormGroup, true);
    this.detectChanges();
  }

  public onRowCollapsed(event: DxRowEvent): void {
    this.setCustomizeFlag(event?.key as FormGroup, false);
    this.detectChanges();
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

  /**
   * Items for a row's `sympl-quick-menu` overflow ("...") button — the redesign's single row-action
   * affordance, replacing the three standalone icon buttons the previous layout used. Delegated to
   * `FieldTabService.setDefaultMenuItems`, the same builder the legacy Fields tab uses, so the icons and
   * — more importantly — the enablement rules stay identical between the two tabs.
   *
   * Only the clone item's *text* is overridden. The shared builder calls it "Copy & paste row", which
   * describes neither half of what the command does here: nothing is put on a clipboard and nothing is
   * pasted anywhere — `duplicateRow` inserts a copy directly beneath the source in one step. "Duplicate
   * row" is also what every other grid in the app calls this exact action (`tab-component.ts`,
   * `expandable-row.ts`, `avoidable-denied/grid`, the claims grids), so the redesign brings this tab in
   * line with them rather than inventing a name.
   *
   * Renamed here and not in the service because `setDefaultMenuItems` is shared: the legacy Fields tab
   * renders the same items, and its wording is not this tab's to change. The `CloneRow` key is left alone
   * — it is what `onRowMenuSelected` dispatches on.
   */
  public rowMenuItemsFor(row: FormGroup): ISymplContextualMenuItem[] {
    const items =
      (this.fieldTabService?.setDefaultMenuItems(
        row,
        this.isInquiryMode,
        this.isRdeForm,
        this.rdeFormMandatoryFields,
        this.fieldsTab,
      ) as ISymplContextualMenuItem[]) ?? [];
    return items.map((item) => (item?.key === 'CloneRow' ? { ...item, text: 'Duplicate row' } : item));
  }

  /** Dispatches a quick-menu selection to the same commands the legacy tab's context menu uses. */
  public onRowMenuSelected(key: string | number, row: FormGroup): void {
    const index = this.indexOf(row);
    switch (key) {
      case 'CloneRow':
        this.duplicateRow(index);
        return;
      case 'Customize':
        this.toggleConfig(row);
        return;
      case 'Delete':
        this.deleteRow(index);
        return;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Row commands
  // ---------------------------------------------------------------------------------------------

  /**
   * Insert a blank row. `at` defaults to the end; the shell's "Add Row" menu passes an explicit
   * position (top or bottom). It still accepts any index, which is what keeps the
   * `addaboveSelectedRow$` subscription working should that option be offered again.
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
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.syncRows();
  }

  /**
   * Duplicate a row directly beneath itself, with a fresh FieldID and a cleared LocationToStore so
   * the copy is a new field rather than a second reference to the same stored location. Its name gets
   * a " Copy" suffix — see `copyNameFor`.
   */
  public duplicateRow(index: number): void {
    const source = this.fieldsTab?.at(index);
    if (!source || this.isInquiryMode) {
      return;
    }
    /*
     * Refuse to clone an invalid row (CF-021). Cloning one produces two failing rows where there was
     * one, and since `Criteria` validates for uniqueness the copy's most likely defect is the one the
     * clone itself creates. Blocking it and surfacing the source row's errors is more useful than a
     * second broken row.
     *
     * `markAllAsTouched()` is what makes those errors appear: the inline messages are gated on
     * `touched`, so without it the refusal would read as the menu item doing nothing at all. Selecting
     * the row puts it in edit mode so there is something to act on.
     */
    if (source.invalid) {
      source.markAllAsTouched();
      this.selectedIndex = index;
      this.publishTabValidity();
      this.syncRows();
      return;
    }
    this.suppressRowEvents++;
    try {
      const copy = this.fieldTabService?.populateFieldTable(source.value);
      copy.patchValue(source.value);
      copy.get('Criteria')?.setValue(this.copyNameFor(source.get('Criteria')?.value));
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
    // Still scored: the " Copy" name is unique in the ordinary case, but duplicating the same row twice —
    // or duplicating a row whose "… Copy" already exists — clashes, and both sides need flagging.
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.syncRows();
  }

  // ---------------------------------------------------------------------------------------------
  // Copy fields from another definition (the empty state's first action)
  // ---------------------------------------------------------------------------------------------

  /**
   * Open the focus-definition dictionary so the user can pick the definition to copy fields from.
   *
   * This is dictionary 27 (`FocusCriteriaDefn`) — the same dictionary of focus definitions the focus
   * login screen picks a study from — opened through `DictLookupComponent` directly rather than through
   * a `cm-dictionary` control, because there is no field here to hold the choice: the definition is a
   * one-shot argument to the copy, not part of the saved form. `certification.component.ts`'s
   * `showDictLookup()` is the precedent for driving the lookup modal without a control.
   */
  public openCopyFieldsLookup(): void {
    if (this.isInquiryMode) {
      return;
    }
    const selectionMode: 'single' | 'multiple' = 'single';
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.FocusCriteriaDefn,
        lookuptitle: 'Focus Study Definition',
        fieldLabelText: 'Copy fields from',
        selectionMode,
        searchSelectors: ['Code', 'Description'],
        functionCode: this.functionCode,
        showDeactivate: false,
      },
      'dictionary-lookup-modal',
      false,
    );
    const modalRef = this.modalService?.show(DictLookupComponent, modalOptions);

    // Same `onHide` handshake the dictionary control and `certification` use: the lookup reports its
    // result by leaving it on the modal instance, not through an output.
    const onHide = this.modalService?.onHide?.subscribe(() => {
      onHide?.unsubscribe();
      const selected = modalRef?.content?.selectedData?.[0];
      const focusOID = Number(selected?.OID);
      if (focusOID) {
        this.copyFieldsFrom(focusOID);
      }
    });
    this.subscriptions.add(onHide);
  }

  /**
   * Fetch the chosen definition and copy its fields in. `getRdeUserFormData` is the read used for any
   * definition (`FocusService.getUserFormDefinition`) despite the RDE-flavoured name, and its `Criteria`
   * array is the same field shape this tab hydrates from IndexedDB — so the copied rows go through
   * exactly the same builder as loaded ones.
   */
  private copyFieldsFrom(focusOID: number): void {
    this.spinner?.show();
    this.subscriptions.add(
      this.formDefinitionService?.getRdeUserFormData(focusOID)?.subscribe({
        next: (definition) => {
          this.appendCopiedFields((definition?.Criteria ?? []) as unknown as Record<string, unknown>[]);
          this.spinner?.hide();
        },
        error: () => this.spinner?.hide(),
      }),
    );
  }

  /**
   * Append copied fields to this definition. Each row is reissued as a *new* field, the way
   * `duplicateRow` does it: a fresh FieldID and a cleared `LocationToStore`, so the copy stores its own
   * data instead of pointing at the source definition's storage.
   *
   * Reissuing the IDs breaks `MemberOf.OID`, which holds the container's FieldID — so the old-to-new ID
   * map is kept and the references repointed afterwards. `MemberOf.Name` needs no such fixing: the
   * whole set is copied together, so every container name still resolves.
   */
  private appendCopiedFields(fields: Record<string, unknown>[]): void {
    if (!fields.length) {
      return;
    }
    const newIdBySourceId = new Map<number, number>();
    const copied: FormGroup[] = [];

    this.suppressRowEvents++;
    try {
      fields.forEach((data) => {
        const row = this.fieldTabService?.populateFieldTable(data);
        if (!row) {
          return;
        }
        row.patchValue(data);
        const fieldId = this.nextFieldId();
        this.fieldsTab?.push(row);
        row.get('FieldID')?.setValue(fieldId);
        row.get('LocationToStore')?.setValue('');
        row.get('isCustomize')?.setValue(false);
        // Copied fields have never been saved here, so they are all pending changes.
        row.get('Edited')?.setValue(true);
        row.markAsDirty();
        newIdBySourceId.set(Number(data?.FieldID), fieldId);
        copied.push(row);
      });

      copied.forEach((row) => {
        const memberOfOID = row.get('MemberOf')?.get('OID');
        const remapped = newIdBySourceId.get(Number(memberOfOID?.value));
        if (remapped) {
          memberOfOID.setValue(remapped);
        }
      });
    } finally {
      this.suppressRowEvents--;
    }

    this.fieldsTab?.markAsDirty();
    copied.forEach((row) => this.applyActiveEnablement(row));
    this.refreshMemberOfNames();
    this.refreshMemberOfOptions();
    // Copied names are the source definition's, so they can collide with anything already here.
    this.refreshDuplicateNames();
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
    // Deleting one of two clashing rows makes the survivor unique again.
    this.refreshDuplicateNames();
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
    this.refreshDuplicateNames();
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
   * Comparison key for a field name. Names are matched case- and whitespace-insensitively, and the
   * `deact - ` prefix the server puts on a deactivated field's name is stripped first — otherwise
   * reusing a deactivated field's name would pass here and then be rejected on save, which is exactly
   * what the legacy tab guards against when it compares two names
   * (`fields-tab.component.ts` — `rowdataCriteria.startsWith('deact - ')`).
   */
  private static readonly deactivatedPrefix = 'deact - ';

  /** " Copy", and the 80 characters `Criteria` is allowed (`populateFieldTable`, and the cell's editor). */
  private static readonly copySuffix = ' Copy';
  private static readonly nameMaxLength = 80;

  /**
   * The name a duplicated row starts with: the source's, suffixed. Without it the copy arrived carrying
   * the source's exact name, which `refreshDuplicateNames` immediately flagged on both rows — so the one
   * action that always produces two rows also always produced two errors and blocked Save, before the
   * user had touched anything. A suffixed name is valid on arrival and still says what the row is.
   *
   * The base is truncated so the result cannot exceed the 80 characters `Criteria` validates for:
   * appending blind to an at-length name would hand back a row that is invalid for a reason the user did
   * not cause and cannot see (the editor caps typing at 80, so the overflow is not even reachable to
   * delete). `trimEnd` covers the truncation landing mid-space, which would read as a double space.
   */
  private copyNameFor(value: unknown): string {
    const name = String(value ?? '').trim();
    const room = FieldsTabV2Component.nameMaxLength - FieldsTabV2Component.copySuffix.length;
    return `${name.substring(0, room).trimEnd()}${FieldsTabV2Component.copySuffix}`;
  }

  private duplicateKey(value: unknown): string {
    const name = String(value ?? '')
      .trim()
      .toLowerCase();
    return name.startsWith(FieldsTabV2Component.deactivatedPrefix)
      ? name.substring(FieldsTabV2Component.deactivatedPrefix.length).trim()
      : name;
  }

  /**
   * Flag every field name that appears more than once, and clear the flag from the ones that no longer
   * do. `duplicateName` lands on the row's own `Criteria` control, so the grid renders it as an inline
   * error on the offending cell and the FormArray goes INVALID — which is what `publishTabValidity`
   * reports to the shell, so Save is blocked while a duplicate exists.
   *
   * This replaces the legacy tab's treatment, which is a modal that reverts the rename outright
   * (`fields-tab.component.ts` — `getModalOptions`/`duplicateWarningRef`), and the .NET screen's
   * save-time "X is a duplicate Field Name … changes were not saved" alert. Failing validation on the
   * cell keeps the user's typing where they left it instead of discarding it.
   *
   * Three things it deliberately does, each covering a case the previous single-row check missed:
   *
   *  - it scores *all* rows rather than the one just edited, so both sides of a clash are marked, and
   *    renaming either one clears the other's error;
   *  - it runs over the FormArray, not `rows`, so a duplicate that the grid has virtualised away — or
   *    that the "display deactivated items" filter is hiding — is still caught;
   *  - it is called from every path that introduces rows (hydration, add, clone, copy-from-definition)
   *    and not only from the rename handler, so a definition that *arrives* with duplicates, or one
   *    that gains them through "Copy fields from", fails here rather than on the server.
   *
   * The shell also calls it as the first thing `saveForm` does, which is what makes Save itself safe:
   * `duplicateName` is applied with `setErrors` rather than by a validator, so it would otherwise be
   * dropped the next time anything revalidated the control — and a name typed but never blurred was
   * never checked at all. Recomputing on the save gate means `theForm.valid` cannot be true while a
   * duplicate exists.
   *
   * @returns the names that appear more than once, in the casing of their first occurrence, so the
   *          caller can name them in a message. Empty when the definition is clean.
   */
  public refreshDuplicateNames(): string[] {
    const controls = this.fieldsTab?.controls ?? [];
    const counts = new Map<string, number>();
    const labels = new Map<string, string>();
    controls.forEach((row) => {
      const value = row.get('Criteria')?.value;
      const key = this.duplicateKey(value);
      if (key) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        if (!labels.has(key)) {
          labels.set(key, String(value ?? '').trim());
        }
      }
    });

    const duplicated: string[] = [];
    controls.forEach((row) => {
      const control = row.get('Criteria');
      const key = this.duplicateKey(control?.value);
      const isDuplicate = !!key && (counts.get(key) ?? 0) > 1;

      if (isDuplicate) {
        control?.setErrors({ ...(control.errors ?? {}), duplicateName: true });
        /*
         * The inline message is not gated on `touched`, but the row tint is (`onRowPrepared`), and so is
         * the "Field name is required" case. Marking the control touched keeps a row the user never
         * visited — a copied or cloned one — from failing validation invisibly.
         */
        control?.markAsTouched();
        if (!duplicated.includes(labels.get(key))) {
          duplicated.push(labels.get(key));
        }
      } else if (control?.errors?.duplicateName) {
        // Clear only our own error key; leave any Validators errors (required/maxLength/...) intact.
        const rest = { ...control.errors };
        delete rest.duplicateName;
        control.setErrors(Object.keys(rest).length ? rest : null);
      }
    });
    this.detectChanges();
    return duplicated;
  }

  /**
   * Highest existing FieldID + 1, delegated to the shared `ReturnMax` so IDs are allocated the same
   * way everywhere in the designer.
   */
  private nextFieldId(): number {
    return this.formDefinitionService?.ReturnMax(this.fieldsTab?.getRawValue());
  }
}
