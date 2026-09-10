import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  Input,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { DxDataGridComponent } from 'devextreme-angular';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';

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

/**
 * The property each row FormGroup is stamped with so the grid has a **JSON-serialisable** key, and the
 * one thing `rowRenderingMode: 'virtual'` cannot work here without.
 *
 * Every scroll-driven viewport update goes through the grid's *changes-only* render path — the rows
 * scroll controller's `positionChanged` calls `m_virtual_scrolling`'s `loadViewport()`, which calls
 * `updateItems({ repaintChangesOnly: true })`, which lands in `m_data_controller._applyChangesOnly`.
 * That method diffs old against new rows by an identity string it builds as
 * `` `${row.rowType},${JSON.stringify(row.key)}` ``.
 *
 * With no key configured, DevExtreme's `key` for a row *is* the data item — here the row's `FormGroup`,
 * whose `parent`/`root` back-references make it circular. So the first scroll past the initially
 * rendered window threw `TypeError: Converting circular structure to JSON` from inside the scroll
 * handler, the viewport update was abandoned, and the DOM stayed frozen at the rows of the first
 * (full, non-diffing) render — a viewport plus `prerenderedRowCount`, i.e. ~25 rows, however long the
 * definition was. Note this is *not* specific to `scrolling.mode: 'virtual'`: `loadViewport` takes the
 * changes-only path for `isVirtualRowRendering(...)` too, which is what this grid switches on.
 *
 * A plain incrementing number sidesteps it: `JSON.stringify(7)` is `'7'`, and per-row identity is
 * exactly what the diff wants. It has to be a *property on the FormGroup* rather than a lookup of our
 * own, because `keyExpr` is compiled into a getter over the data item (`compileGetter`) and takes no
 * function form. `FieldID` cannot serve — it is a form *control*, not a property, so the getter would
 * read `undefined` for every row and every key would collide.
 */
const GRID_ROW_KEY = '__gridRowKey' as const;

/** A row FormGroup once `rowKey` has stamped it. See `GRID_ROW_KEY`. */
type KeyedRow = FormGroup & { [GRID_ROW_KEY]?: number };

/**
 * Source of the stamped keys. Module-level and never reset, so keys stay unique across a pill switch
 * that rebuilds this component against the same `theForm`, and across the two tabs coexisting.
 */
let gridRowKeySequence = 0;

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
export class FieldsTabV2Component extends MidasTabPushComponent<unknown> implements OnInit, AfterViewInit {
  /*
   * `theForm` and `theModel` are **decorator** inputs, not signal inputs, and cannot be converted.
   * `MidasTabComponent` already declares both as `@Input()` plain properties and its own helpers
   * dereference them directly (`isInvalid`, `isGridInvalid`, `getGridRowCount`, `addControllerToGroup`
   * all call `this.theForm.get(...)`). Turning either into a signal here would leave every inherited
   * method calling `.get()` on a function. They are redeclared only to narrow the base's
   * `UntypedFormGroup` and to keep the shell's binding contract visible at the top of the file.
   */
  @Input() theModel = [];
  @Input() theForm: FormGroup;

  /**
   * The inputs this component owns outright, as signals.
   *
   * `displayDeactivatedItems` is the one that pays for itself immediately: `rows` is a `computed` over
   * it, so switching the toggle re-derives the grid's data source by itself and the whole `ngOnChanges`
   * hook this component used to carry is gone.
   */
  readonly displayDeactivatedItems = input(false);
  readonly isInquiryMode = input(false);
  readonly screenModeValue = input<string>('');

  // `functionCode` (FD / RDEDP / ESD ...) is inherited from MidasTabComponent as a typed
  // `@Input() functionCode: MidasFunctions` — do not redeclare it here, and it cannot be a signal
  // input either: `resolveFunctionCode` *writes* to it when the shell leaves it unbound, and a signal
  // input is read-only. It drives the response-type list.

  // Not `readonly`: Angular assigns it after view init, and the specs substitute a stub instance.
  @ViewChild(DxDataGridComponent) private grid: DxDataGridComponent;

  private readonly destroyRef = inject(DestroyRef);

  /** Response-type options for a normal Form Definition. */
  readonly responseTypes = signal<ResponseTypeOption[]>([]);
  /** Response-type options for an RDE definition. */
  readonly rdeResponseTypes = signal<ResponseTypeOption[]>([]);
  /** The subset used when a field already stores a single-select value. */
  readonly singleResponseTypes = signal<ResponseTypeOption[]>([]);

  /**
   * Bumped by `markRowsChanged()` after every structural change to `fieldsTab`.
   *
   * The FormArray is the single source of truth (see the class comment) and a `FormArray` is not
   * reactive — nothing about pushing a control notifies a signal graph. So the array's *revision* is
   * the signal, and `rows` is a `computed` that reads it. That is what lets the grid's data source be
   * derived rather than assigned, and it is why there is no longer a `syncRows` that both rebuilds the
   * array and calls `detectChanges()` by hand.
   */
  private readonly rowsRevision = signal(0);

  /**
   * What the grid renders: the row FormGroups, minus any the visibility rule hides.
   *
   * A `computed`, which is safe here in a way a plain getter was not: DevExtreme reloads whenever the
   * `dataSource` reference changes, and a getter handed it a freshly-filtered array on every
   * change-detection pass and thrashed the grid. A computed memoises — the reference only changes when
   * `rowsRevision` or `displayDeactivatedItems` actually change.
   */
  readonly rows = computed<FormGroup[]>(() => {
    this.rowsRevision();
    const all = (this.fieldsTab?.controls ?? []) as FormGroup[];
    const visible = this.displayDeactivatedItems() ? [...all] : all.filter((row) => row.get('Active')?.value !== false);
    // Stamped here rather than where rows are built, because they are built in four places (hydration,
    // add, duplicate, copy-from) and only one of them is this component's — `populateFieldTable` is
    // shared with the legacy tab. This is the single point every row passes through on its way to the
    // grid, so keying it here is what guarantees the grid never sees an unkeyed row.
    visible.forEach((row) => this.rowKey(row));
    return visible;
  });

  /**
   * The grid key for a row, assigning one on first use. See `GRID_ROW_KEY` for why the grid needs one.
   *
   * Public because everything that hands the grid a key goes through it, and the specs drive those
   * paths (`onRowExpanded` receives a *key*, not a row).
   */
  public rowKey(row: FormGroup | null | undefined): number | undefined {
    const keyed = row as KeyedRow;
    if (!keyed) {
      return undefined;
    }
    keyed[GRID_ROW_KEY] ??= ++gridRowKeySequence;
    return keyed[GRID_ROW_KEY];
  }

  /**
   * The inverse: the row a grid key belongs to. `onRowExpanded`/`onRowCollapsed` carry only `key`
   * (`RowExpandedEvent` is `EventInfo & RowKeyInfo` — there is no `data` on it), so the row has to be
   * resolved before `setCustomizeFlag` can write to it.
   */
  private rowFromKey(key: unknown): FormGroup | null {
    return this.rows().find((row) => (row as KeyedRow)[GRID_ROW_KEY] === key) ?? null;
  }

  /**
   * Member Of options per row, keyed by FieldID — populated **on demand** by `memberOfOptionsFor` and
   * dropped wholesale by `invalidateMemberOfOptions` whenever the field set changes.
   *
   * Computing every row's list up front is what it used to do, and it was the single most expensive
   * thing about opening a large definition: `validateMemberOfList` filters the container-name list per
   * row and consults `isSelectedMemberOfIsGrid` per candidate, which itself scans every field — so the
   * cost is rows × containers × rows. At 1000 fields that is tens of millions of comparisons for lists
   * that are never read, because only the *active* row renders a Member Of editor (see `isRowActive`).
   *
   * Caching the result (including an empty one, hence `has` rather than a truthiness check at the read
   * site) also keeps the array identity stable across change-detection passes, which matters for the
   * `[items]` binding on `dx-select-box`.
   */
  private readonly memberOfOptionsByFieldId = new Map<number, string[]>();

  /**
   * Names of every field that can *contain* other fields (response type in `MemberOfTypes`). This is
   * the candidate list `validateMemberOfList` filters down per row — it is not itself an option list.
   */
  private memberOfNames: string[] = [];

  /** `memberOfNames` as a set, so the per-row "is this field a container?" test is not a list scan. */
  private readonly memberOfNameSet = new Set<string>();

  /**
   * Names of the fields whose response type is `GRID`, collected in the same pass as `memberOfNames`.
   *
   * This is what `isMemberOfDisabled` used to ask `isSelectedMemberOfIsGrid` for, once per row — and
   * each of those calls spread `fieldsData` into a fresh array *and* scanned it, so hydrating 1000
   * fields allocated 1000 thousand-element arrays before scanning them. Same answer, one pass.
   */
  private readonly gridFieldNames = new Set<string>();

  /** The response type that makes a container store its members as a grid. */
  private static readonly gridResponseType = 'GRID';

  /**
   * The row the user last selected — the row that shows editors, and the anchor the (currently
   * unexposed) "add above selected" insert would use.
   *
   * Held as the row itself rather than as an index because `isRowActive` is asked, per cell, on every
   * change-detection pass: comparing identities is O(1) where resolving an index means `indexOf` over
   * the whole FormArray (~6 cells × the windowed rows × 1000 controls, repeatedly). `selectedIndex`
   * stays as the public spelling — it is what the shell's "add above selected" reads.
   *
   * Invariant: this is either `null` or a row currently in `fieldsTab`. Every assignment below either
   * sets a row that was just inserted/found in the array, or clears it.
   */
  private readonly selectedRow = signal<FormGroup | null>(null);

  /**
   * The row whose Customizations panel is open, if any. Only ever one (see `setCustomizeFlag`).
   *
   * Tracked as a reference purely so `rowMenuItemsFor` can tell whether its cached items are still
   * good without scanning the FormArray: the shared menu builder disables "Customize row" while *any*
   * open row is invalid, so that state is part of every row's menu.
   */
  private readonly openConfigRow = signal<FormGroup | null>(null);

  /**
   * Whether the open row's Customizations panel has been given its turn to build.
   *
   * The panel is `cm-app-response-type-subtab-config` — a tabset over half a dozen response-type
   * sub-panels, and by far the most expensive thing this tab can render. Built inline, it lands inside
   * the same frame as the row expansion, which is what makes opening a row on a large definition drop
   * frames: DevExtreme reflows the grid *and* Angular instantiates that whole tree before anything
   * paints.
   *
   * So the expansion paints a skeleton first and the panel is built on the next animation frame (see
   * `onRowExpanded`). Nothing is fetched — the row's data has been in memory since hydration — so the
   * skeleton stands for a *render*, not a load, and is deliberately the only one in this tab. The rows
   * themselves never show one: their values are already there, and a placeholder in a grid cell would
   * be a flicker with nothing behind it.
   */
  readonly configReady = signal(false);

  /**
   * Row menu items, per row. The shared builder allocates a fresh array of fresh objects on every call
   * and walks the whole FormArray (`checkCustomizeErrors`) while it does it — and the template asks for
   * it once per rendered row per change-detection pass. Caching keeps both the work and the array
   * identity stable, so `sympl-quick-menu` is not handed a "new" list every pass.
   *
   * A `WeakMap` rather than a cleared cache: entries die with the rows they belong to.
   */
  private readonly rowMenuCache = new WeakMap<FormGroup, { signature: string; items: ISymplContextualMenuItem[] }>();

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

 
  private readonly prerenderedRowCount = 10;
  private readonly prerenderedRowChunkSize = 5;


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
      allowReordering: !this.isInquiryMode(),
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


  public onGridInitialized(event: { component?: { option?: (name: string, value: unknown) => void } }): void {
    event?.component?.option?.('scrolling.prerenderedRowCount', this.prerenderedRowCount);
    event?.component?.option?.('scrolling.prerenderedRowChunkSize', this.prerenderedRowChunkSize);
  }


  private initShellActions(): void {
    this.formDefinitionService?.addtopRow$?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.addRow(0));
    this.formDefinitionService?.addbottomRow$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.addRow(this.fieldsTab?.length ?? 0));
    this.formDefinitionService?.addaboveSelectedRow$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.addRow(this.selectedIndex >= 0 ? this.selectedIndex : 0));
    this.fieldTabService?.selectMultiple?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.selectedIndex >= 0) {
        this.expandConfig(this.selectedIndex);
      }
    });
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
  readonly hasNoFields = computed<boolean>(() => this.rows().length === 0);

  public get isRdeForm(): boolean {
    return this.fieldTabService?.isRDEForm(this.functionCode);
  }

  /** FormArray index of a row. The grid only ever hands back the FormGroup itself. */
  public indexOf(row: FormGroup): number {
    return this.fieldsTab?.controls?.indexOf(row) ?? -1;
  }

  /**
   * FormArray index of the selected row, or -1. Derived from `selectedRow` so there is one source of
   * truth for the selection and no index to go stale behind an insert, a delete or a drag.
   *
   * Kept assignable because that is how the row commands express "select what I just inserted", and
   * `at()` treats a negative index as an offset from the end — so a clear has to be spelt out rather
   * than left to `at(-1)`, which would select the *last* row.
   */
  public get selectedIndex(): number {
    return this.indexOf(this.selectedRow());
  }

  public set selectedIndex(index: number) {
    this.selectedRow.set(index >= 0 ? ((this.fieldsTab?.at(index) as FormGroup) ?? null) : null);
  }

  /**
   * Declare that `fieldsTab` has structurally changed, so everything derived from it re-derives.
   *
   * This replaces the old `syncRows()`, which rebuilt the row array by hand and then called
   * `detectChanges()`. Both jobs are now the signal graph's: `rows`, `hasNoFields` and
   * `enableVirtualScroll` are `computed` over this counter, and writing to a signal the template reads
   * schedules change detection without an explicit call.
   */
  private markRowsChanged(): void {
    this.rowsRevision.update((revision) => revision + 1);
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
      return this.singleResponseTypes();
    }
    return this.isRdeForm ? this.rdeResponseTypes() : this.responseTypes();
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

    this.formDefinitionService
      ?.ResponseType(this.functionCode)
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((response) => {
        // See the ResponseTypeMap note: the service's declared type is narrower than its payload.
        // No `detectChanges()`: the lists are signals, and the cell editors read them through
        // `responseTypeOptionsFor`, so writing them is what schedules the render.
        this.applyResponseTypes(code, response as unknown as ResponseTypeMap);
      });
  }

  private applyResponseTypes(code: string, source: ResponseTypeMap): void {
    this.singleResponseTypes.set(source?.Single ?? []);
    if (code === MidasFunctions.RDEDP) {
      this.rdeResponseTypes.set(source?.[MidasFunctions.RDEDP] ?? []);
    } else {
      this.responseTypes.set(source?.[MidasFunctions.FD] ?? []);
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
            this.markRowsChanged();
          }
          this.spinner?.hide();
        };
      } else {
        // No store was ever written — a brand-new definition. The empty state carries it from here.
        this.markRowsChanged();
        this.spinner?.hide();
      }
    };
  }

  /**
   * Build (or refresh) one FormGroup per stored field. Rows are always built by
   * `FieldTabService.populateFieldTable()` so the save payload stays identical to the legacy tab's.
   *
   * On a fresh hydration the rows are populated **while still detached** and only then pushed into
   * `fieldsTab`. That is not a stylistic preference: a write to an attached control walks its ancestors
   * and makes the FormArray re-derive its whole value and re-run its status calculation, so the five
   * writes each row needs used to cost O(rows) apiece — quadratic, and the bulk of the time it took to
   * open a large definition. A detached row has no ancestors to walk, so those writes cost nothing.
   * (`push` itself still reconciles the array — the FormArray API has no bulk add — but that is one
   * value collection per row rather than five, with no validators re-run underneath it.)
   *
   * `newForm` is the shell's post-save refresh: the controls already exist and are already attached, so
   * they are patched in place as before. `emitEvent: false` only suppresses the `valueChanges` storm —
   * editors still see the write, which reaches them through the value accessor rather than the stream.
   */
  private populateData(newForm: boolean): void {
    const stored = [...this.fieldsData];
    const deactivated = this.deactivatedNamesOf(stored);

    this.suppressRowEvents++;
    try {
      if (newForm) {
        stored.forEach((data, index) => {
          const row = this.fieldsTab?.at(index) as FormGroup;
          if (row) {
            this.applyStoredValues(row, data, deactivated);
          }
        });
      } else {
        const built = stored.map((data) => {
          const row = this.fieldTabService?.populateFieldTable(data);
          if (row) {
            this.applyStoredValues(row, data, deactivated);
          }
          return row;
        });
        this.fieldsTab?.clear({ emitEvent: false });
        built.forEach((row) => {
          if (row) {
            this.fieldsTab?.push(row, { emitEvent: false });
          }
        });
      }
    } finally {
      this.suppressRowEvents--;
    }
    // Nothing bubbled out of the rows while they were being filled in, so the array — and `theForm` above
    // it — are brought back in step here. No `onlySelf`: the shell gates Save on
    // `theForm.get('fieldsTab').status`, and the root's own status has to reflect these rows too.
    this.fieldsTab?.updateValueAndValidity({ emitEvent: false });
    this.invalidateMemberOfOptions();
    // A stored definition can already contain a clash — it has to fail here, not on the next save.
    this.refreshDuplicateNames();
    this.applyInquiryLock();
    this.publishTabValidity();
    this.markRowsChanged();
    this.queueOpenConfigRestore();
  }

  /** Write one stored field onto its row. Shared by the two `populateData` paths. */
  private applyStoredValues(row: FormGroup, data: Record<string, unknown>, deactivatedNames: Set<string>): void {
    row.patchValue(data, { emitEvent: false });
    row.get('Edited')?.setValue(data?.Edited, { emitEvent: false });
    row.get('isCustomize')?.setValue(!!data?.isCustomize, { emitEvent: false });
    row.get('MemberOfDisabled')?.setValue(this.isMemberOfDisabled(data), { emitEvent: false });
    this.applyActiveEnablement(row, deactivatedNames);
  }

  /**
   * Names of the deactivated fields in a set of stored rows — the lookup `applyActiveEnablement` needs
   * so that "is my container switched off?" is a hash probe rather than a scan of every field.
   *
   * Taken from the hydration source rather than from the FormArray because during a fresh hydration the
   * rows are not attached yet (see `populateData`), so there is nothing to scan.
   */
  private deactivatedNamesOf(stored: Record<string, unknown>[]): Set<string> {
    const names = new Set<string>();
    stored.forEach((data) => {
      if (data?.Active === false) {
        names.add(String(data?.Criteria ?? ''));
      }
    });
    return names;
  }

  /** The same set, read off the live rows — for the paths that run after the rows are attached. */
  private deactivatedNames(): Set<string> {
    const names = new Set<string>();
    this.fieldsTab?.controls?.forEach((row) => {
      if (row.get('Active')?.value === false) {
        names.add(String(row.get('Criteria')?.value ?? ''));
      }
    });
    return names;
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
    if (!this.isInquiryMode()) {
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


  private queueOpenConfigRestore(): void {
    this.rowToRestore =
      ((this.fieldsTab?.controls as FormGroup[]) ?? []).find((row) => !!row.get('isCustomize')?.value) ?? null;
    // Hydration is the one place the open row arrives already flagged rather than through
    // `setCustomizeFlag`, so the reference the row menus key off has to be picked up here too.
    this.openConfigRow.set(this.rowToRestore);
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
    this.selectedRow.set(row);
    this.grid.instance.selectRows([this.rowKey(row)], false);
    this.grid.instance.expandRow(this.rowKey(row));
    this.detectChanges();
  }

  /**
   * Decide whether a row's Active checkbox is editable: system and RDE DB-backed fields are locked,
   * and a member of a deactivated container follows its container.
   *
   * `deactivatedNames` is handed in rather than looked up per row: `isParentDeactivated` resolves the
   * container by scanning the whole FormArray, and this runs for every row on hydration and on every
   * Active toggle. The set is the same answer, precomputed once by the caller.
   */
  private applyActiveEnablement(row: FormGroup, deactivatedNames: Set<string>): void {
    const active = row.get('Active');
    const criteria = row.get('Criteria')?.value;
    const memberOfName = row.get('MemberOf')?.get('Name')?.value;

    if (
      this.fieldTabService?.fieldDisableCheck(row, this.isInquiryMode(), this.isRdeForm) ||
      this.fieldTabService?.checkRDEDBFormFields(row, this.isRdeForm, this.rdeFormMandatoryFields) ||
      (!active?.value && memberOfName !== '' && !this.memberOfNameSet.has(criteria)) ||
      (this.memberOfNameSet.has(criteria) &&
        this.fieldTabService?.isParentDeactivated(row, this.fieldsTab, deactivatedNames))
    ) {
      active?.disable({ emitEvent: false });
    } else {
      active?.enable({ emitEvent: false });
    }
  }

  /**
   * Member Of is fixed for system fields, for saved members of a GRID, and in inquiry mode.
   *
   * The GRID test reads the precomputed `gridFieldNames` instead of asking `isSelectedMemberOfIsGrid`,
   * which took the whole field list as an argument and scanned it — once per row, off a fresh copy.
   */
  private isMemberOfDisabled(data): boolean {
    return !!(
      data?.SystemField ||
      (data?.LocationToStore && this.gridFieldNames.has(data?.MemberOf?.Name)) ||
      this.isInquiryMode()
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
    this.memberOfNameSet.clear();
    this.gridFieldNames.clear();
    source.forEach((rowValue) => {
      const criteria = rowValue?.Criteria;
      const responseType = rowValue?.ResponseValidation?.Name;
      // Collected here rather than in its own pass: `isMemberOfDisabled` needs it for every row and this
      // is already the one place that walks the field set looking at response types.
      if (responseType === FieldsTabV2Component.gridResponseType && criteria) {
        this.gridFieldNames.add(criteria);
      }
      if (MemberOfTypes?.includes(responseType) && criteria?.trim() !== '' && !this.memberOfNameSet.has(criteria)) {
        this.memberOfNames.push(criteria);
        this.memberOfNameSet.add(criteria);
      }
    });
  }

  /**
   * Drop every precomputed Member Of list, so the next row that needs one recomputes it. Called from
   * each path that can change what a legal container is — a rename, a response-type change, an insert,
   * a delete, a reorder, a copy-in.
   *
   * This replaces an eager "recompute the list for all rows" pass. See `memberOfOptionsByFieldId` for
   * why: the lists are per-row, expensive, and all but one of them is never read.
   */
  private invalidateMemberOfOptions(): void {
    this.memberOfOptionsByFieldId.clear();
  }

  /**
   * Container options for one row's Member Of editor, computed on first ask and cached until something
   * invalidates it.
   *
   * `validateMemberOfList` takes the *candidate* name list and returns the permitted subset, so it must
   * always be handed `memberOfNames` — feeding it a previous result would narrow the list a little
   * further on every recompute. It is also handed a copy, because it prepends a blank entry to whatever
   * array it is given.
   *
   * The cast is deliberate: the service is annotated `SelectItem[]` but it filters the string list it
   * was passed and returns those strings (`form-definition.service.ts:224`). Correcting the signature
   * would touch every existing consumer, so the mismatch is pinned down here instead.
   */
  public memberOfOptionsFor(row: FormGroup): string[] {
    const fieldId = row?.get('FieldID')?.value;
    // `has`, not a falsy check on the value: an empty list is a real answer and must be cached too, or
    // the rows that have no legal container would recompute on every change-detection pass.
    if (this.memberOfOptionsByFieldId.has(fieldId)) {
      return this.memberOfOptionsByFieldId.get(fieldId);
    }
    if (!row || !this.memberOfNames.length) {
      return [];
    }
    const options = (this.formDefinitionService?.validateMemberOfList(
      row,
      [...this.memberOfNames],
      this.fieldsTab?.value,
    ) ?? []) as unknown as string[];
    this.memberOfOptionsByFieldId.set(fieldId, options);
    return options;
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
   * An identity comparison against `selectedRow`, not `selectedIndex === indexOf(row)`. The template
   * asks this once per cell per change-detection pass, and resolving either side to an index meant an
   * `indexOf` scan of the whole FormArray each time — the cost of which grows with the definition,
   * exactly where it can least be afforded.
   */
  public isRowActive(row: FormGroup): boolean {
    if (!row || this.isInquiryMode() || this.isConfigOpen(row)) {
      return false;
    }
    const selected = this.selectedRow();
    return !!selected && selected === row;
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
    return this.isInquiryMode() || !!row?.get('SystemField')?.value;
  }


  public isRowReadOnly(row: FormGroup): boolean {
    return this.isRowLocked(row) || this.isConfigOpen(row);
  }

  /** Field name is fixed for system fields, RDE facility fields and inquiry mode. */
  public isFieldNameLocked(row: FormGroup): boolean {
    return !!(
      this.isInquiryMode() ||
      row?.get('SystemField')?.value ||
      (this.isRdeForm && this.fieldTabService?.fieldFacilityCheckForRDE(row))
    );
  }

  /** Response type is fixed once the field is stored in a way that makes the type load-bearing. */
  public isResponseTypeLocked(row: AbstractControl): boolean {
    return !!this.fieldTabService?.isResponseTypeDisabled(row, this.isInquiryMode(), this.isRdeForm);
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
    this.selectedRow.set(event?.selectedRowsData?.[0] ?? null);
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
   *
   * The indices are resolved through `getVisibleRows()`, and that is the whole subtlety here.
   * DevExtreme's `fromIndex`/`toIndex` are **visible-row** indices — offsets into the rendered window,
   * not into the data — which is why the widget itself resolves the drag source as
   * `getVisibleRows()[e.fromIndex]` (`m_row_dragging`) and why it corrects `toIndex` by
   * `getRowIndexOffset()` when the grid scrolls mid-drag. Once rows are windowed that offset is
   * non-zero, so indexing `rows()` — the full filtered array — silently moves the wrong field the
   * moment the user has scrolled. Reading the same list DevExtreme numbered against is correct at any
   * offset and needs no offset arithmetic of its own.
   */
  public onReorder = (event: DxReorderEvent): void => {
    const visible = this.grid?.instance?.getVisibleRows?.() ?? [];
    // `getVisibleRows()` also carries an expanded row's detail row, which occupies an index of its own
    // while `data` still points at the FormGroup of the data row above it. Reading `data` for the target
    // whatever the row type is therefore the behaviour wanted anyway: a drop onto an open panel lands
    // where the row that owns it is. The source is required to be a data row — DevExtreme cancels a drag
    // that starts anywhere else (`m_row_dragging`), so this only ever guards against a shape change.
    const moved = visible[event?.fromIndex]?.rowType === 'data' ? (visible[event.fromIndex].data as FormGroup) : undefined;
    const target = visible[event?.toIndex]?.data as FormGroup;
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
    this.selectedRow.set(control as FormGroup);
    // Reordering changes nothing about who may contain whom, but the cached lists are keyed by FieldID
    // and the rule reads the array's order, so they are dropped rather than reasoned about.
    this.invalidateMemberOfOptions();
    this.markRowsChanged();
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
    this.setCustomizeFlag(this.rowFromKey(event?.key), true);
    this.deferConfigPanel();
    this.detectChanges();
  }

  public onRowCollapsed(event: DxRowEvent): void {
    this.setCustomizeFlag(this.rowFromKey(event?.key), false);
    this.configReady.set(false);
    this.detectChanges();
  }

  /**
   * Let the expanded row paint before the Customizations panel is built.
   *
   * The panel goes up behind a skeleton (see `configReady` and the `fieldConfig` template) and is
   * instantiated on the next frame. Without this, DevExtreme's row expansion and Angular's construction
   * of the whole sub-tab tree land in the same frame, and on a large definition that is the one
   * interaction in this tab that visibly drops frames.
   *
   * `requestAnimationFrame` rather than `setTimeout(0)`: the point is to yield until *after* the browser
   * has painted the expanded row, which is exactly what a frame callback guarantees and a macrotask does
   * not. It is patched by zone.js, so the signal write still lands inside Angular. Cancelled on teardown
   * because a pill switch can destroy this component mid-expansion.
   */
  private deferConfigPanel(): void {
    this.configReady.set(false);
    const frame = requestAnimationFrame(() => this.configReady.set(true));
    this.destroyRef.onDestroy(() => cancelAnimationFrame(frame));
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
    // Which row is open is part of every row's menu — the shared builder disables "Customize row" while
    // an open row is invalid — so `rowMenuItemsFor` needs to know without going looking for it.
    this.openConfigRow.set(expanded ? row : null);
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
      this.grid?.instance?.collapseRow(this.rowKey(row));
      return;
    }
    this.grid?.instance?.collapseAll(-1);
    this.grid?.instance?.expandRow(this.rowKey(row));
  }

  /** Open the config panel for a row programmatically (used by the multi-select response config). */
  private expandConfig(index: number): void {
    const row = this.fieldsTab?.at(index);
    if (!row) {
      return;
    }
    this.grid?.instance?.collapseAll(-1);
    this.grid?.instance?.expandRow(this.rowKey(row as FormGroup));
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
   *
   * Memoised per row against a signature of everything the builder's enablement rules read. The builder
   * allocates two fresh arrays and three fresh objects per call *and* walks the whole FormArray looking
   * for an invalid open row (`checkCustomizeErrors`) — and the template asks for it once per rendered
   * row, on every change-detection pass. Returning the same array back also stops `sympl-quick-menu`
   * from seeing a changed `[items]` input every pass and rewriting the property on the custom element.
   */
  public rowMenuItemsFor(row: FormGroup): ISymplContextualMenuItem[] {
    if (!row) {
      return [];
    }
    const signature = this.rowMenuSignature(row);
    const cached = this.rowMenuCache.get(row);
    if (cached?.signature === signature) {
      return cached.items;
    }
    const items =
      (this.fieldTabService?.setDefaultMenuItems(
        row,
        this.isInquiryMode(),
        this.isRdeForm,
        this.rdeFormMandatoryFields,
        this.fieldsTab,
      ) as ISymplContextualMenuItem[]) ?? [];
    const renamed = items.map((item) => (item?.key === 'CloneRow' ? { ...item, text: 'Duplicate row' } : item));
    this.rowMenuCache.set(row, { signature, items: renamed });
    return renamed;
  }

  /**
   * The inputs `setDefaultMenuItems` decides enablement from: the row's own response type, name and
   * system flag, plus inquiry mode and the state of the open Customizations panel — the one piece of
   * *global* state in there, since an invalid open row disables "Customize row" on every row.
   */
  private rowMenuSignature(row: FormGroup): string {
    // Serialised rather than concatenated: a field name is free text, so joining on any separator lets
    // two different states run together into the same signature and hand back a stale menu.
    return JSON.stringify([
      row.get('ResponseValidation')?.get('Name')?.value,
      row.get('Criteria')?.value,
      row.get('SystemField')?.value,
      row.get('LocationToStore')?.value,
      this.isInquiryMode(),
      this.fieldTabService?.formType,
      this.openConfigRow()?.status ?? '',
    ]);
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
    if (this.isInquiryMode()) {
      return;
    }
    const index = Math.min(Math.max(at, 0), this.fieldsTab?.length ?? 0);
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.insert(index, this.fieldTabService?.populateFieldTable({}));
      const row = this.fieldsTab?.at(index);
      row?.get('FieldID')?.setValue(this.nextFieldId());
      row?.markAsDirty();
      this.selectedRow.set(row as FormGroup);
    } finally {
      this.suppressRowEvents--;
    }
    this.invalidateMemberOfOptions();
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
  }

  /**
   * Duplicate a row directly beneath itself, with a fresh FieldID and a cleared LocationToStore so
   * the copy is a new field rather than a second reference to the same stored location. Its name gets
   * a " Copy" suffix — see `copyNameFor`.
   */
  public duplicateRow(index: number): void {
    const source = this.fieldsTab?.at(index);
    if (!source || this.isInquiryMode()) {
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
      this.selectedRow.set(source as FormGroup);
      this.publishTabValidity();
      this.markRowsChanged();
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
      this.selectedRow.set(copy);
    } finally {
      this.suppressRowEvents--;
    }
    this.invalidateMemberOfOptions();
    // Still scored: the " Copy" name is unique in the ordinary case, but duplicating the same row twice —
    // or duplicating a row whose "… Copy" already exists — clashes, and both sides need flagging.
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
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
    if (this.isInquiryMode()) {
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
  }

  /**
   * Fetch the chosen definition and copy its fields in. `getRdeUserFormData` is the read used for any
   * definition (`FocusService.getUserFormDefinition`) despite the RDE-flavoured name, and its `Criteria`
   * array is the same field shape this tab hydrates from IndexedDB — so the copied rows go through
   * exactly the same builder as loaded ones.
   */
  private copyFieldsFrom(focusOID: number): void {
    this.spinner?.show();
    this.formDefinitionService
      ?.getRdeUserFormData(focusOID)
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (definition) => {
          this.appendCopiedFields((definition?.Criteria ?? []) as unknown as Record<string, unknown>[]);
          this.spinner?.hide();
        },
        error: () => this.spinner?.hide(),
      });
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
    const deactivated = this.deactivatedNames();
    copied.forEach((row) => this.applyActiveEnablement(row, deactivated));
    this.refreshMemberOfNames();
    this.invalidateMemberOfOptions();
    // Copied names are the source definition's, so they can collide with anything already here.
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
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
    this.selectedRow.set(null);
    this.fieldsTab.markAsDirty();
    this.refreshMemberOfNames();
    this.invalidateMemberOfOptions();
    // Deleting one of two clashing rows makes the survivor unique again.
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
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
    this.invalidateMemberOfOptions();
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
    const deactivated = this.deactivatedNames();
    this.fieldsTab?.controls?.forEach((control) => this.applyActiveEnablement(control as FormGroup, deactivated));
    this.publishTabValidity();
    // A deactivated row may need to disappear (or reappear) depending on the display toggle.
    this.markRowsChanged();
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
    this.invalidateMemberOfOptions();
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

    this.applyActiveEnablement(row, this.deactivatedNames());
    this.markRowEdited(row);
    this.invalidateMemberOfOptions();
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
