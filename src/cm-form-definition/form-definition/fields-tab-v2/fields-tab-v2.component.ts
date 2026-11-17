import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  Input,
  OnInit,
  ViewChild,
  ViewEncapsulation,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { DxDataGridComponent } from 'devextreme-angular/ui/data-grid';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  DictDisplayFields,
  DictFilter,
  FocusCriteriaDefnCriteria,
  MidasFunctions,
  UserFormDefnGrid,
} from 'projects/cm-midas-api';
import { Observable, Subscription, catchError, forkJoin, map, of, skip, take } from 'rxjs';

import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  warningMessages,
  DICTIONARY_BACKED_RESPONSE_TYPES,
  constantMedicalRecordsDefinition,
} from 'src/cm-core/classes/constant';
import { countInlineErrors, showProblemsFoundToast } from 'src/cm-core/classes/grid-messages';
import {
  ExcludeList,
  FORM_DEFINITION_SPINNER,
  MemberOfTypes,
  RDEFormTypeWithMandatory,
} from 'src/cm-model/form-definition';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { RulesTabService, escapeRuleMessageHtml } from 'src/cm-services/core/rules-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldsTabV2TestIds } from './fields-tab-v2.testids';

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

/**
 * Response types that are incomplete until their Customizations panel is filled in: the Categorical /
 * Radio Group tables, the Elapsed family's start/end fields, and the dictionary types' dictionary. Picking
 * one of these is what makes the panel mandatory, so `onResponseTypeChange` opens it rather than leaving a
 * half-configured field behind a collapsed chevron.
 *
 * The `DICTIONARY_BACKED_RESPONSE_TYPES` members are here even though `syncDefaultDictionary` pre-fills
 * their dictionary: `FieldTabService.dictionaryRequiredForDictionaryTypes` makes `MidicDictionary` genuinely
 * required, so the panel is opened for the user to confirm or replace the default rather than accept it
 * blind.
 *
 * Deliberately *not* Computed: its reference-field table has no required fields
 * (`FieldTabService.getComputedGroup`), so a COMPUTED row is already valid with an empty table and does not
 * need the panel forced open.
 */
const CONFIG_REQUIRED_RESPONSE_TYPES = new Set([
  'CATEGORICAL',
  'RADIO GROUP',
  'ELAPSED DAYS',
  'ELAPSED TIME',
  'ELAPSED COMBINED DAYS/TIME',
  ...DICTIONARY_BACKED_RESPONSE_TYPES,
]);

/** A row FormGroup once `rowKey` has stamped it. See `GRID_ROW_KEY`. */
type KeyedRow = FormGroup & { [GRID_ROW_KEY]?: number };

/** `lockingRows` when nothing is invalid. One shared instance, so the computed settles on it. */
const NO_ROWS: ReadonlySet<FormGroup> = new Set();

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
  /**
   * `RowExpandingEvent`/`RowCollapsingEvent` are `Cancelable`; the expanded/collapsed pair are not.
   * Setting it aborts the state change *and* suppresses the matching past-tense event.
   */
  cancel?: boolean;
}

interface DxReorderEvent {
  fromIndex: number;
  toIndex: number;
  /** The dragged row's data, captured by the grid at drag start (`m_row_dragging` `onDragStart`). */
  itemData?: FormGroup;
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
  readonly testIds: Readonly<Record<string, string>> = FieldsTabV2TestIds;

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
  readonly isDraft = input(false);
  readonly screenModeValue = input<string>('');

  /**
   * The IndexedDB store holding this pill's field rows, supplied by the shell
   * (`FormDefinitionComponent.storeName`). It carries the pill discriminator, so two definitions
   * open at once no longer read each other's rows. Empty when unbound, and there is no fallback:
   * `getFieldsData` then reads nothing rather than opening the shared pre-pill database.
   */
  readonly storeName = input<string>('');

  /**
   * Fires once every `getFieldsData` run has settled — rows built, or the empty state accepted, or the
   * read failed. The shell holds the load overlay open until this arrives, so it must be emitted on
   * **every** exit of `getFieldsData`, success or not; a missed emit leaves the overlay up for good.
   *
   * This tab used to raise and drop the overlay itself, which is what produced the second loader: the
   * shell's cycle had already been cut short by `ModuleComponent.assignFields()` (see
   * `FORM_DEFINITION_SPINNER`), so the tab's own `show()` read as a fresh loader rather than a
   * continuation. Reporting instead of showing leaves exactly one owner.
   */
  readonly fieldsLoaded = output<void>();

  @ViewChild(DxDataGridComponent) private grid: DxDataGridComponent;

  private readonly destroyRef = inject(DestroyRef);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly ngZone = inject(NgZone);

  /**
   * The "Cannot Save Form" toast raised when a row-creating action is refused. Injected rather than
   * constructor-taken because the constructor's parameter list is already the shell's contract surface,
   * and this is the same shape the Rules tab uses for the identical guard (`RulesTabComponent`).
   */
  private readonly toastService = inject(ToastNotificationService);
  /**
   * R-6: the rule-usage check before a row delete. `Copy fields from` also uses it to bring the source
   * definition's rules across into the Rules tab's FormArray.
   */
  private readonly rulesTabService = inject(RulesTabService);

  /** Response-type options for a normal Form Definition. */
  readonly responseTypes = signal<ResponseTypeOption[]>([]);
  /** Response-type options for an RDE definition. */
  readonly rdeResponseTypes = signal<ResponseTypeOption[]>([]);
  /** The subset used when a field already stores a single-select value. */
  readonly singleResponseTypes = signal<ResponseTypeOption[]>([]);

  /**
   * `responseTypes`/`rdeResponseTypes`/`singleResponseTypes` as `sympl-dropdown`'s `{key, text}` shape.
   * Kept as `computed`s rather than mapped inline in `responseTypeItemsFor`, because that method runs on
   * every cell re-render: a `computed` hands back the *same* array while its source signal has not
   * changed, and a fresh `.map()` on every call would not — which would reopen/reposition the dropdown's
   * callout on every change-detection pass instead of just when the option list actually changes.
   */
  private readonly responseTypeItems = computed<ISymplDropdownOption[]>(() =>
    this.toDropdownOptions(this.responseTypes())
  );
  private readonly rdeResponseTypeItems = computed<ISymplDropdownOption[]>(() =>
    this.toDropdownOptions(this.rdeResponseTypes())
  );
  private readonly singleResponseTypeItems = computed<ISymplDropdownOption[]>(() =>
    this.toDropdownOptions(this.singleResponseTypes())
  );
  /** `withCurrentResponseType`'s per-(list, value) arrays; keyed weakly so a reloaded list drops its entries. */
  private readonly currentResponseTypeItemsCache = new WeakMap<ISymplDropdownOption[], Map<string, ISymplDropdownOption[]>>();

  private readonly rowsRevision = signal(0);
  private readonly isFieldsLoading = signal(false);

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

  private readonly memberOfOptionsByFieldId = new Map<number, string[]>();

  /** `memberOfOptionsByFieldId`, as the `{key, text}` options `sympl-dropdown` takes. */
  private readonly memberOfItemsByFieldId = new Map<number, ISymplDropdownOption[]>();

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

  /** Characters a field name may never contain; mirrored by the strip regex in `stripInvalidFieldNameChars`. */
  private static readonly INVALID_FIELD_NAME_KEYS: readonly string[] = ['`', '~', '\\', '|', '^'];

  /**
   * Each row's own `Mandatory` value, kept while `applyMandatoryEnablement` forces Required on — so
   * changing the response type back to one that *can* be left blank restores what the user chose rather
   * than the forced tick. A `WeakMap` rather than a control on the row: rows are serialised for save with
   * `getRawValue()`, and this is view state that must not reach the payload.
   */
  private readonly mandatoryBeforeLock = new WeakMap<FormGroup, boolean>();

  private readonly selectedRow = signal<FormGroup | null>(null);

  private readonly openConfigRow = signal<FormGroup | null>(null);

  readonly configReady = signal(false);

  /**
   * Whether the open panel's *row value* holds validation errors, ignoring the grid-row `Criteria`
   * cell. Cached in a signal rather than computed in the template: the answer comes from
   * `FieldTabService.customizeFormValidate`, which rebuilds a whole row FormGroup through
   * `populateFieldTable`, and the close button's `[disabled]` binding is read on every pass.
   */
  private readonly panelValueInvalid = signal(false);

  /**
   * Errors the open panel is showing that the row value does not know about yet.
   *
   * `cm-comment` (the Prompt/Instructions/HTML text areas) only writes through to the row control in
   * `updateValues()`, which its template calls on **blur** — so `CriteriaInstructions` and friends stay
   * clean while the control itself is already rendering `Cannot contain …` for an invalid cache
   * character. Watching the row alone therefore left the close button enabled until the user clicked
   * out of the text area. The control publishes that live verdict on every keystroke through
   * `CommonPropertiesService.inlineError`, which is the same channel the legacy Fields tab's
   * `PromptTabComponent.onChange` feeds into `validateAddrow`.
   */
  private readonly panelInlineError = signal(false);

  /**
   * Whether the open Customizations panel currently holds validation errors — the close button's
   * `[disabled]`, and the tooltip that explains it.
   */
  readonly panelInvalid = computed(() => this.panelValueInvalid() || this.panelInlineError());

  /** Live subscriptions behind `panelInvalid`, one set at a time — only one panel can be open. */
  private panelValiditySub: Subscription | null = null;

  /**
   * The rows that were INVALID when `refreshInvalidRows` last ran. A snapshot because row validity is not
   * a signal and `lockingRows` is read by per-row cell bindings on every pass. Refreshed on the discrete
   * row events `publishTabValidity` already runs on (a name commit, a response-type pick, add / duplicate /
   * delete, hydration), on every edit in the open panel, and before any guard that acts on it.
   */
  private readonly invalidRows = signal<ReadonlySet<FormGroup>>(NO_ROWS);

  /**
   * The rows holding a validation error (a duplicate or missing name, a missing response type, an
   * unresolved Customizations panel). While there are any, every *other* row is locked — not selectable,
   * editable, draggable or deletable — and Add Row, Duplicate row and Customize row are off: the restriction
   * the Rules tab puts on an invalid rule. These rows stay editable and deletable, since that is how the
   * error gets resolved; a duplicate name is an error on both of its rows, so either side can be fixed.
   *
   * Visible rows only: a hidden deactivated row cannot be reached to fix, so it must not lock the grid.
   */
  private readonly lockingRows = computed<ReadonlySet<FormGroup>>(() => {
    const invalid = this.invalidRows();
    const open = this.openConfigRow();
    const openInvalid = !!open && this.panelInvalid();
    if (!invalid.size && !openInvalid) {
      return NO_ROWS;
    }
    const locking = new Set(this.rows().filter((row) => invalid.has(row)));
    if (openInvalid) {
      locking.add(open);
    }
    return locking.size ? locking : NO_ROWS;
  });

  private readonly rowMenuCache = new WeakMap<FormGroup, { signature: string; items: ISymplContextualMenuItem[] }>();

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

  /** RDE grid DB fields -> predefined members, keyed by `GridDDFieldLfn` (legacy `mhtRDEGrids`). */
  private rdeGrids: Record<string, UserFormDefnGrid> = {};

  /**
   * L-F13: `DDFieldLFN` -> FieldID for every DB row added or removed this session (legacy `mhtRDEDDLFNs`),
   * so a DB field removed and added again gets its old FieldID back. The shell owns the object (it is
   * mutated in place here) and keeps it in the pill state.
   */
  @Input() rdeFieldIdByLfn: Record<string, number> = {};

  /**
   * D-19: whether the required DB rows were already pre-loaded for this new definition. Bound by the
   * shell from the pill state, so a restore (or a user who deleted every row) never re-adds them.
   */
  @Input() rdeRequiredPreloaded = false;

  /** Raised after DB rows are pushed into `fieldsTab` (modal Select or the D-19 pre-load). */
  readonly databaseRowsAdded = output<{ preloaded: boolean }>();

  /** Raised by the Employee Health RDE empty state's "Add Database fields"; the shell opens its lookup. */
  readonly databaseFieldsRequested = output<void>();

  /**
   * Whether the shell's RDE Type (`focusDefnType`) is valid, gating the empty state's "Add Database fields"
   * exactly as the header button is gated. Bound by the shell, which owns the control: an input change
   * re-renders this OnPush tab, where a Type change on the shell's form alone would not.
   */
  readonly rdeTypeChosen = input(false);

  /** A D-19 pre-load asked for while the IndexedDB read was still in flight; run when it settles. */
  private pendingPreloadWorkId: number | null = null;

  /** Pat Rel *Person Interviewed*: only ever added as a member of the Interview grid (legacy `:9725-9728`). */
  private static readonly RDE_GRID_ONLY_FIELD = '36.037||3';

  /** Field name before the current rename, so Member Of references can follow the rename. */
  private previousFieldName = '';

  private rowToRestore: FormGroup = null;

  private suppressRowEvents = 0;

  private readonly prerenderedRowCount = 10;
  private readonly prerenderedRowChunkSize = 5;

  constructor(
    private readonly fieldTabService: FieldTabService,
    private readonly formDefinitionService: FormDefinitionService,
    private readonly rdeService: RdeService,
    private readonly commonProperties: CommonPropertiesService,
    private readonly spinner: NgxSpinnerService,
    private readonly route: ActivatedRoute,
    modalService: BsModalService,
    cdRef: ChangeDetectorRef
  ) {
    super(modalService, cdRef);
    this.destroyRef.onDestroy(() => {
      clearTimeout(this.repaintTimer);
      clearTimeout(this.lockResyncTimer);
    });
  }

  ngOnInit(): void {
    this.fieldTabService.loadLayoutDefaults();
    this.rowDragging = {
      allowReordering: !this.isInquiryMode(),
      // Our own grip column supplies the handle (see the template), so DevExtreme's built-in icon is
      // off and `handle` restricts the drag to that glyph — a row is otherwise click-to-edit, and a
      // whole-row drag surface would fight with selecting a row to edit it.
      showDragIcons: false,
      handle: '.fields-tab-v2__drag-handle',
      dropFeedbackMode: 'push',
      // Custom drag image. Without this DevExtreme deep-clones the whole row for the floating preview,
      // and the cloned Alloy web components (`cm-staticdropdown`, `sympl-quick-menu`) re-hydrate inside
      // the clone, doubling every dropdown and the ellipsis menu. Same fix as the Rules tab.
      dragTemplate: this.dragTemplate,
      onDragStart: this.onDragStart,
      onReorder: this.onReorder,
    };
    this.resolveFunctionCode();
    this.formOID = parseInt(this.route?.snapshot?.paramMap?.get('FormOID'), 10);
    this.loadResponseTypes();
    if (this.isRdeForm) {
      this.prepareRdeContext().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
    // The single load owner for this tab. Every path that reveals the tab (definition loaded, new
    // definition, pill restore) comes through here exactly once; the shell no longer pushes a load.
    this.getFieldsData(false);
    this.initShellActions();
  }

  ngAfterViewInit(): void {
    this.restoreOpenConfig();
    // Hydration can finish before the grid exists, in which case both restores above deferred to here.
    this.restoreSelection();
    this.containDropdownWheel();
    this.forwardIframeWheelToGrid();
    this.repaintGrid();
  }

  /**
   * Force DevExtreme to remeasure the grid (AB#1767922). The grid is created the moment the shell flips
   * `isDataLoaded`, inside a `sympl-tab` panel that lays itself out on its own schedule, and its height
   * is a `100%` chain through that panel. When DevExtreme measures before the panel has its size it caches
   * 0px, and with `rowRenderingMode: 'virtual'` it then renders no rows until something makes it remeasure
   * — the intermittent "data loaded but the grid stays blank until I click" symptom. Deferred a tick so
   * the panel's layout is applied first. Same fix as `RulesTabComponent.repaintGrid`.
   */
  private repaintTimer: ReturnType<typeof setTimeout> | undefined;

  public repaintGrid(): void {
    // One pending remeasure at a time (view-init and hydration can both ask in the same tick), and never
    // after the view is gone — the timer would otherwise reach a disposed grid instance.
    clearTimeout(this.repaintTimer);
    this.repaintTimer = setTimeout(() => this.grid?.instance?.updateDimensions());
  }

  /**
   * Keep a wheel over an open Response Type / Member Of dropdown scrolling the *list*, not the grid.
   *
   * The dropdown callout (`cm-staticdropdown` → `sympl-dropdown` → `sympl-callout`) renders inline in
   * the grid's light DOM and is its own bounded scroller. But DevExtreme's DataGrid attaches its own
   * `wheel` listener to the grid's scroll container (an ancestor of the callout), so a wheel over the
   * callout bubbles up to that listener and DevExtreme scrolls — and `preventDefault`s — the grid,
   * cancelling the callout's native scroll. CSS `overscroll-behavior` cannot stop this: it governs
   * native scroll chaining, not the propagation of the wheel *event* to an ancestor's JS listener.
   *
   * A capture-phase listener on this component's host runs before any descendant listener (DevExtreme's
   * included), so stopping propagation there when the wheel originates inside a `.sympl-callout` keeps
   * the event from ever reaching the grid. `stopPropagation` does not cancel the browser's default
   * scroll action, so the callout still scrolls natively; the listener is `passive` (it never calls
   * `preventDefault`). Scoped to callouts only, so a wheel anywhere else in the grid scrolls it as before.
   */
  private containDropdownWheel(): void {
    const el = this.host?.nativeElement as HTMLElement | undefined;
    if (!el) {
      return;
    }
    const onWheel = (event: Event): void => {
      if ((event.target as HTMLElement | null)?.closest?.('.sympl-callout')) {
        event.stopPropagation();
      }
    };
    el.addEventListener('wheel', onWheel, { capture: true, passive: true });
    this.destroyRef.onDestroy(() => el.removeEventListener('wheel', onWheel, { capture: true }));
  }

  /**
   * Keep the wheel scrolling the grid while the pointer is over a spell-check iframe in a Customizations panel.
   *
   * `cm-comment` (the Instructions / Prompt / Comments tabs) swaps its textarea for a Keyoti spell-check
   * `<iframe>`. On Windows desktops DevExtreme does not scroll the grid natively: `scrolling.useNative: 'auto'`
   * resolves to its simulated scroller, which moves the grid from a JS `wheel` listener. A wheel over an iframe
   * fires in the iframe's own document and never reaches that listener, so the grid stops scrolling under the
   * pointer. That is what you see on the Instructions tab, the tab a panel opens on.
   *
   * Each iframe that appears in the grid gets a listener in its own window. A wheel the iframe's content cannot
   * use itself (it has no overflow, or is already at the edge in that direction) is passed on to the grid's
   * scrollable, but only while that scrollable is simulated (`useNative === false`); a native one already
   * receives the chained scroll from the browser. Runs outside Angular: scrolling needs no change detection.
   */
  private forwardIframeWheelToGrid(): void {
    const el = this.host?.nativeElement as HTMLElement | undefined;
    if (!el || typeof MutationObserver === 'undefined') {
      return;
    }
    const wired = new WeakSet<HTMLIFrameElement>();
    const lineHeight = 40;

    const canScrollInside = (doc: Document, deltaY: number): boolean =>
      [doc.scrollingElement, doc.body].some((node) => {
        if (!node || node.scrollHeight <= node.clientHeight) {
          return false;
        }
        return deltaY < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1;
      });

    // One shared handler, and it reads the window's *current* document per event. A load can keep the same
    // Window (same-origin navigation from the initial about:blank) while replacing its document. Re-adding the
    // same function to the same target is a no-op, so re-wiring on load never stacks listeners. Reading the
    // document from `currentTarget` means no listener holds on to a detached document (which reports no
    // overflow and would forward a wheel the new content should have scrolled).
    const onIframeWheel = (event: WheelEvent): void => {
      const doc = (event.currentTarget as Window | null)?.document;
      if (!doc || !event.deltaY || event.ctrlKey || canScrollInside(doc, event.deltaY)) {
        return;
      }
      // Only the simulated scroller misses iframe wheels. With native scrolling (macOS, touch devices) the
      // browser already chains the iframe's leftover scroll to the grid, so forwarding would scroll it twice.
      const scrollable = this.grid?.instance?.getScrollable?.();
      if (!scrollable || scrollable.option('useNative') !== false) {
        return;
      }
      const scale = event.deltaMode === 1 ? lineHeight : event.deltaMode === 2 ? el.clientHeight : 1;
      scrollable.scrollBy({ top: event.deltaY * scale });
    };

    const wireWindow = (iframe: HTMLIFrameElement): void => {
      let win: Window | null = null;
      try {
        win = iframe.contentWindow;
      } catch {
        return; // Cross-origin: nothing we can listen to.
      }
      win?.addEventListener('wheel', onIframeWheel, { passive: true });
    };

    const wire = (iframe: HTMLIFrameElement): void => {
      if (wired.has(iframe)) {
        return;
      }
      wired.add(iframe);
      wireWindow(iframe);
      // A load may hand the iframe a new Window (listeners lost) or keep the old one; either way this is safe.
      iframe.addEventListener('load', () => wireWindow(iframe));
    };

    const scan = (node: Node): void => {
      if (node instanceof HTMLIFrameElement) {
        wire(node);
      } else if (node instanceof HTMLElement) {
        node.querySelectorAll('iframe').forEach(wire);
      }
    };

    this.ngZone.runOutsideAngular(() => {
      scan(el);
      const observer = new MutationObserver((mutations) =>
        mutations.forEach((mutation) => mutation.addedNodes.forEach(scan))
      );
      observer.observe(el, { childList: true, subtree: true });
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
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
    // The shell disables the menu item without a selection; falling back to the bottom matches the Rules tab.
    this.formDefinitionService?.addbelowSelectedRow$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.addRow(this.selectedIndex >= 0 ? this.selectedIndex + 1 : (this.fieldsTab?.length ?? 0)));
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
   *
   * Gated on `isFieldsLoading` too: while hydration is still in flight `rows()` is empty because
   * nothing has arrived yet, not because the definition has no fields, and the two must not read the
   * same to the template.
   */
  readonly hasNoFields = computed<boolean>(() => !this.isFieldsLoading() && this.rows().length === 0);

  /**
   * Whether all fields are inactive (hidden when displayDeactivatedItems is off). True when there are
   * fields in the FormArray but none are visible because they're all deactivated.
   */
  readonly hasOnlyInactiveFields = computed<boolean>(
    () =>
      !this.isFieldsLoading() &&
      this.rows().length === 0 &&
      (this.fieldsTab?.length ?? 0) > 0 &&
      !this.displayDeactivatedItems()
  );

  /** User Fields Definition (`ESD`): no Copy-from, and its own empty-state wording (Figma `17639:111781`). */
  public get isUserFieldsForm(): boolean {
    return this.functionCode === MidasFunctions.ESD;
  }

    public get isRdeForm(): boolean {
    return this.fieldTabService?.isRDEForm(this.functionCode);
  }

  /** Employee Health RDE (`RDEEHE`): its empty state offers Add formatting / Add Database fields. */
  public get isEmployeeHealthRde(): boolean {
    return this.rdeFilemanNo === RDEFormTypeWithMandatory.RDEEHE;
  }

  /**
   * Medical Records Definition (`MRS`, engg-task 11.12): the `Criteria` tab. Adds the Provider Type column,
   * the 99-per-type cap, deactivate-only for saved criteria, and its own empty state / Copy-from lookup.
   * Every MRS-only behaviour below is gated on this, so FD / RDE / ESD are unchanged.
   */
  public get isMrsForm(): boolean {
    return this.functionCode === MidasFunctions.MRS;
  }

  /**
   * Legacy's reserved Medical Records criteria names (`FocusDefinition.vb:3489-3495`): the entry screen
   * stores these itself, so a criterion may not take one. Matched whole and case-insensitively, plus any
   * name ending `_PROVIDER`.
   */
  private static readonly MRS_RESERVED_NAMES: readonly string[] = [
    'PATIENT',
    'SERVICE',
    'LOCATION',
    'PHYSICIANS',
    'DATE OF FOCUS',
    'ACCTNO',
    'COMMENTS',
    'COMPLETED',
  ];

  /**
   * MRS only: a reserved criteria name is refused with legacy's message, and the cell goes back to the
   * name it had before this edit (legacy cancels the cell edit).
   */
  private refuseReservedMrsName(row: FormGroup): void {
    if (!this.isMrsForm) {
      return;
    }
    const name = String(row?.get('Criteria')?.value ?? '').trim();
    const upper = name.toUpperCase();
    if (!name || !(FieldsTabV2Component.MRS_RESERVED_NAMES.includes(upper) || upper.includes('_PROVIDER'))) {
      return;
    }
    row.get('Criteria')?.setValue(this.previousFieldName ?? '');
    const modalOptions = this.formDefinitionService?.modalWindowConfig(
      `${name} is a reserved name. Enter a different criteria name.`,
      false,
      false
    );
    if (modalOptions) {
      modalOptions.ignoreBackdropClick = true;
      this.modalService?.show(MessageComponent, modalOptions);
    }
  }

  /** The MRS empty-state copy and its Copy-from label (Q4, D-16). */
  public readonly mrsEmptyCriteriaText = constantMedicalRecordsDefinition.emptyCriteriaText;
  public readonly mrsCopyCriteriaLabel = constantMedicalRecordsDefinition.copyCriteriaLabel;
  public readonly mrsNoActiveCriteriaText = constantMedicalRecordsDefinition.noActiveCriteriaText;

  /**
   * One row `FormGroup`, built through the shared `populateFieldTable`. For `MRS` it also carries the
   * `ProviderType` control: legacy persists and reads it per criterion (`FocusDefinition.vb:2956-2958`,
   * `FocusCriteriaDefn_Criteria.ProviderType`), and the shared group has no such control — without it
   * `getRawValue()` would drop the value and a save would erase every criterion's Provider Type (CF-027).
   * Added here rather than in `populateFieldTable` so the FD / RDE / ESD payloads gain no new member.
   */
  private buildRow(data: unknown): FormGroup {
    const row = this.fieldTabService?.populateFieldTable(data);
    if (row && this.isMrsForm && !row.get('ProviderType')) {
      const providerType = (data as { ProviderType?: unknown } | null)?.ProviderType ?? null;
      row.addControl('ProviderType', new FormControl(providerType), { emitEvent: false });
    }
    return row;
  }

  /**
   * A duplicated or copied MRS criterion is a **new** one: never saved, and no criteria code of its own —
   * Cache allocates `<code><nn>` on save. Carrying the source's `CriteriaCode` across would give two
   * criteria the same code, which the legacy `MRE` entry screen keys on.
   */
  private resetCopiedMrsRow(row: AbstractControl): void {
    row.get('Saved')?.setValue('');
    row.get('CriteriaCode')?.setValue('');
  }

  /**
   * Whether this MRS criterion was saved — legacy's hidden `Saved Criteria` column. A saved criterion keeps
   * its response type and can only be deactivated (`FocusDefinition.vb:3512-3520`, `:3596-3599`), which is
   * also what keeps Cache's criteria codes at two digits (round 2, R1).
   */
  private isSavedMrsCriterion(row: AbstractControl | null | undefined): boolean {
    return this.isMrsForm && (!!row?.get('Saved')?.value || !!String(row?.get('LocationToStore')?.value ?? '').trim());
  }

  /**
   * The MRS 99-per-type cap (U10, D-11): refuses — with legacy's message — when adding one criterion of each
   * type in `addedTypes` would take any type past `maxCriteriaPerResponseType`. Counts **every** row of the
   * type, active and inactive, as legacy's session counter did. `exclude` is a row whose own type is being
   * replaced, so it is not counted twice. No-op (returns `false`) for every non-MRS definition.
   */
  private refuseOverResponseTypeLimit(addedTypes: readonly string[], exclude?: AbstractControl): boolean {
    if (!this.isMrsForm) {
      return false;
    }
    const counts = new Map<string, number>();
    const bump = (type: string): void => {
      const key = String(type ?? '').trim().toUpperCase();
      if (key) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    };
    (this.fieldsTab?.controls ?? [])
      .filter((row) => row !== exclude)
      .forEach((row) => bump(row.get('ResponseValidation')?.get('Name')?.value));
    addedTypes.forEach(bump);
    const max = constantMedicalRecordsDefinition.maxCriteriaPerResponseType;
    const over = addedTypes.find((type) => (counts.get(String(type ?? '').trim().toUpperCase()) ?? 0) > max);
    if (!over) {
      return false;
    }
    const modalOptions = this.formDefinitionService?.modalWindowConfig(
      constantMedicalRecordsDefinition.responseTypeLimitMsg(over),
      false,
      false
    );
    if (modalOptions) {
      modalOptions.ignoreBackdropClick = true;
      this.modalService?.show(MessageComponent, modalOptions);
    }
    return true;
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
    this.selectedRow.set(index >= 0 ? (this.fieldsTab?.at(index) as FormGroup) ?? null : null);
  }

  private markRowsChanged(): void {
    this.rowsRevision.update((revision) => revision + 1);
  }

  // ---------------------------------------------------------------------------------------------
  // RDE database fields (Task 11.11, 3.5)
  // ---------------------------------------------------------------------------------------------

  /** Fileman file number for the RDE type (11 Risk, 36 Pat Rel, 40 Emp Health); 0 outside RDE. */
  public get rdeFilemanNo(): number {
    return this.isRdeForm ? Number(RDEFormTypeWithMandatory[this.functionCode] ?? 0) : 0;
  }

  /**
   * D-31: an RDE row backed by a database field (module, user field or Employee Health sub-field). Its
   * Field Name, Active, Required and Member Of are editable (Active / Required are locked only on a required
   * DB row, D-20; Member Of follows `MemberOfDisabled`, as in the legacy tab); the other cells are locked by
   * binding, never `control.disable()`.
   */
  public isRdeDbRow(row: AbstractControl): boolean {
    return this.isRdeForm && this.fieldTabService?.rdeFieldKind(row, this.functionCode) !== 'formatting';
  }

  /** D-20: an RDE row whose `LocationToStore` is on the type's required DB-field list. */
  private isRdeRequiredRow(row: AbstractControl): boolean {
    return !!this.fieldTabService?.checkRDEDBFormFields(row, this.isRdeForm, this.rdeFormMandatoryFields);
  }

  /**
   * The editor swapped the function code from the grouped `RDED` to the chosen type (Task 3.3). The
   * response types and the RDE context were resolved under `RDED` at init, so resolve them again.
   */
  public applyRdeFunctionCode(code: MidasFunctions): void {
    this.functionCode = code;
    this.loadResponseTypes();
    if (this.isRdeForm) {
      this.prepareRdeContext().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
  }

  /**
   * S2: wait for the required DB-field list and the grid map before the locks, D-20 and grid expansion
   * rely on them. Both are cached in `RdeService` per file number, so a pill restore reuses them. Replaces
   * the synchronous cache read the hydration path did on a first-ever open.
   */
  private prepareRdeContext(): Observable<void> {
    const filemanNo = this.rdeFilemanNo;
    if (!filemanNo) {
      return of(undefined);
    }
    return forkJoin([
      this.rdeService.getRDEFOrmMandatoryFields(filemanNo).pipe(catchError(() => of(null))),
      this.rdeService.getRdeGrids(filemanNo).pipe(catchError(() => of({} as Record<string, UserFormDefnGrid>))),
    ]).pipe(
      map(([mandatory, grids]) => {
        this.rdeFormMandatoryFields = mandatory ?? this.rdeFormMandatoryFields;
        this.rdeGrids = grids ?? {};
        // The required list decides Active / Required enablement and the D-20 menu, so re-apply them now it is here.
        const deactivated = this.deactivatedNames();
        this.fieldsTab?.controls?.forEach((row) => {
          this.applyActiveEnablement(row as FormGroup, deactivated);
          this.applyMandatoryEnablement(row as FormGroup);
        });
        this.markRowsChanged();
      })
    );
  }

  /** Keys (L-F14) of the DB rows already on the definition, for the modal's exclusion and the add skip. */
  public existingDbKeys(): string[] {
    return (this.fieldsTab?.controls ?? [])
      .map((row) => this.fieldTabService?.rdeDbFieldKey(row, this.functionCode))
      .filter((key) => !!key);
  }

  /**
   * L-F13: the FieldID a DB field is added under: its old one if it was on this definition earlier in
   * the session, else the next free id. Never one another row now holds.
   */
  private rdeFieldIdFor(data: FocusCriteriaDefnCriteria): number {
    const lfn = String(data?.DDFieldLFN ?? '');
    const used = new Set((this.fieldsTab?.controls ?? []).map((row) => Number(row.get('FieldID')?.value)));
    const remembered = lfn ? this.rdeFieldIdByLfn[lfn] : undefined;
    if (remembered && !used.has(remembered)) {
      return remembered;
    }
    const highestRemembered = Math.max(0, ...Object.values(this.rdeFieldIdByLfn).map(Number));
    const fieldId = Math.max(Number(this.nextFieldId()) || 1, highestRemembered + 1);
    if (lfn) {
      this.rdeFieldIdByLfn[lfn] = fieldId;
    }
    return fieldId;
  }

  /**
   * Push selected DB fields into `fieldsTab` (the Rules tab's field domain, so never a side array). Legacy
   * add path exactly (`UpdateFocusGrid` -> `LoadRDEDBFieldIntoObject`, `UserFormDefinition.vb:18820-18872`):
   * each field is appended Active; a grid field is followed at once by its predefined members, each with
   * `MemberOf` = the grid (recursive). A key already on the grid is skipped. `36.037||3` is never added
   * on its own. Used by the DB-fields modal's Select and by the D-19 pre-load.
   */
  public addDatabaseRows(rows: FocusCriteriaDefnCriteria[], preloaded = false): void {
    if (!this.isRdeForm || this.isInquiryMode() || !rows?.length || this.blockedByOpenPanel()) {
      return;
    }
    const existing = new Set(this.existingDbKeys());
    const added: FormGroup[] = [];

    const append = (data: FocusCriteriaDefnCriteria, memberOf?: { Name: string; OID: number }): void => {
      const key = this.fieldTabService?.rdeDbFieldKey(data, this.functionCode);
      if (key && existing.has(key)) {
        return;
      }
      if (key) {
        existing.add(key);
      }
      const row = this.fieldTabService?.populateFieldTable(data);
      if (!row) {
        return;
      }
      row.patchValue(data);
      this.fieldTabService?.applyDefaultDictionary(row);
      this.fieldTabService?.normalizeCommentLineEndings(row);
      const fieldId = this.rdeFieldIdFor(data);
      row.get('FieldID')?.setValue(fieldId);
      row.get('Active')?.setValue(true);
      if (memberOf) {
        row.get('MemberOf')?.patchValue({ Name: memberOf.Name, OID: memberOf.OID });
      }
      row.get('Edited')?.setValue(true);
      this.applyMandatoryEnablement(row);
      row.markAsDirty();
      this.fieldsTab?.push(row);
      added.push(row);

      const grid = data?.DDFieldLFN ? this.rdeGrids[data.DDFieldLFN] : undefined;
      (grid?.Grid?.Criteria ?? []).forEach((member) =>
        append({ ...member }, { Name: row.get('Criteria')?.value, OID: fieldId })
      );
    };

    this.suppressRowEvents++;
    try {
      rows
        .filter((data) => data?.LocationToStore !== FieldsTabV2Component.RDE_GRID_ONLY_FIELD)
        .forEach((data) => append({ ...data }));
    } finally {
      this.suppressRowEvents--;
    }
    if (!added.length) {
      return;
    }
    this.fieldsTab?.markAsDirty();
    this.refreshMemberOfNames();
    const deactivated = this.deactivatedNames();
    added.forEach((row) => this.applyActiveEnablement(row, deactivated));
    this.invalidateMemberOfOptions();
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
    this.databaseRowsAdded.emit({ preloaded });
  }

  /**
   * D-19: on a brand-new RDE definition, add every field on the type's required DB-field list, through the
   * same path as the modal's Select. Only on create (`FormOID <= 0`), only once (`rdeRequiredPreloaded`),
   * and only onto an empty grid after the IndexedDB read has settled; a pill restore is not a create.
   * A required key with no lookup row is not invented; the editor's save gate then names it.
   */
  public preloadRequiredDbRows(workID: number): void {
    if (!this.isRdeForm || this.rdeRequiredPreloaded || !(this.formOID <= 0) || !workID) {
      return;
    }
    if (this.isFieldsLoading()) {
      this.pendingPreloadWorkId = workID;
      return;
    }
    if ((this.fieldsTab?.length ?? 0) > 0) {
      return;
    }
    const filemanNo = this.rdeFilemanNo;
    forkJoin([
      this.rdeService.getRDEFOrmMandatoryFields(filemanNo),
      this.rdeService.getDatabaseFields(filemanNo, workID),
      this.rdeService.getRdeGrids(filemanNo),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([mandatory, lookup, grids]) => {
          this.rdeFormMandatoryFields = mandatory;
          this.rdeGrids = grids ?? {};
          const required = new Set(
            (mandatory?.Fields ?? []).map((field) => field?.LocatationToStore).filter((key) => !!key)
          );
          const rows = (lookup?.Criteria ?? []).filter((row) => required.has(row?.LocationToStore));
          this.rdeRequiredPreloaded = true;
          this.addDatabaseRows(rows, true);
        },
        error: () => this.toastService.genericToast('Required database fields could not be loaded.', '', 'error'),
      });
  }

  /**
   * Legacy `RDEBeforeDelete` (`UserFormDefinition.vb:19627-19673`): release a removed *saved* DB field
   * from the work area's LOADED list so the lookup offers it again. Unsaved rows were never loaded, so
   * there is nothing to release. The FieldID is remembered for L-F13.
   */
  private releaseRemovedDbRow(row: AbstractControl): void {
    if (!this.isRdeDbRow(row)) {
      return;
    }
    const lfn = String(row.get('DDFieldLFN')?.value ?? '');
    if (lfn) {
      this.rdeFieldIdByLfn[lfn] = Number(row.get('FieldID')?.value);
    }
    const workId = Number(this.fieldTabService?.workId) || 0;
    if (lfn && workId && row.get('Saved')?.value) {
      this.rdeService
        .unloadDatabaseField(lfn, workId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => undefined });
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Response types
  // ---------------------------------------------------------------------------------------------

  /**
   * Response-type list for a given row: a field that already *stores* a single-select value is
   * restricted to the single-select list, because widening it would orphan the stored value.
   */
  public responseTypeOptionsFor(row: FormGroup): ResponseTypeOption[] {
    if (this.isStoredSingleSelectRow(row)) {
      return this.singleResponseTypes();
    }
    return this.isRdeForm ? this.rdeResponseTypes() : this.responseTypes();
  }

  /** `responseTypeOptionsFor`, but as the `{key, text}` options `sympl-dropdown` takes. */
  public responseTypeItemsFor(row: FormGroup): ISymplDropdownOption[] {
    let items: ISymplDropdownOption[];
    if (this.isStoredSingleSelectRow(row)) {
      items = this.singleResponseTypeItems();
    } else {
      items = this.isRdeForm ? this.rdeResponseTypeItems() : this.responseTypeItems();
    }
    return this.withCurrentResponseType(items, row?.get('ResponseValidation')?.get('Name')?.value);
  }

  /**
   * A dropdown whose value is absent from its options renders blank. An RDE DB row keeps its database
   * type (TEXT, DATE, YES/NO/UNKNOWN…), which is on neither the RDE formatting list (`FocusDefnLabelTypes`)
   * nor the single-select list, and its type is locked — so on selection the cell went empty with no way
   * to pick anything. The current type is kept on the list it is shown with. Cached per (list, value) so
   * the array identity is stable across change-detection passes (see `responseTypeItems`).
   */
  private withCurrentResponseType(items: ISymplDropdownOption[], current: string): ISymplDropdownOption[] {
    if (!current || items.some((item) => item.key === current)) {
      return items;
    }
    let byValue = this.currentResponseTypeItemsCache.get(items);
    if (!byValue) {
      byValue = new Map();
      this.currentResponseTypeItemsCache.set(items, byValue);
    }
    let withCurrent = byValue.get(current);
    if (!withCurrent) {
      withCurrent = [{ key: current, text: current }, ...items];
      byValue.set(current, withCurrent);
    }
    return withCurrent;
  }

  /**
   * A saved (`LocationToStore`) row whose type is single-select — or has just been cleared. A saved row
   * of any other storing type is locked (`isResponseTypeLocked`) and cannot be cleared, so a saved row
   * the user *has* blanked was single-select; keeping it on the single-select list means re-picking a
   * type cannot widen it to one that orphans the stored value.
   */
  private isStoredSingleSelectRow(row: FormGroup): boolean {
    const current = row?.get('ResponseValidation')?.get('Name')?.value;
    const isSingle = !current || current === 'SELECT SINGLE' || current === 'DROP DOWN SINGLE SELECT';
    // L-F1: in RDE every select-type DB row gets the single list, stored or not (legacy).
    return (!!row?.get('LocationToStore')?.value || (this.isRdeDbRow(row) && !!current)) && isSingle;
  }

  /**
   * "New" here means *never saved*, not "no rows cached". `fieldsData` is seeded from this pill's
   * IndexedDB store, and the shell writes the in-progress `fieldsTab` straight back into that same store
   * (`FormDefinitionComponent.getSessionData()` → `Criteria`, on pill switch / navigate away), so a
   * brand-new definition the user has already added one row to comes back with a *non-empty*
   * `fieldsData`. Testing `size === 0` therefore stopped warning as soon as the tab had been touched —
   * which is the ELAPSED/COMPUTED/CATEGORICAL warning going missing.
   *
   * The server stamps `LocationToStore` when a field is really saved (`copyRow` clears it again for the
   * copy, line ~1649), so "no stored row carries a `LocationToStore`" is the test for a definition with
   * nothing saved behind it — regardless of how many unsaved rows are cached.
   */
  private hasSavedFields(): boolean {
    for (const data of this.fieldsData) {
      if (data?.LocationToStore) {
        return true;
      }
    }
    return false;
  }

  /**
   * Has this Focus Definition ever been saved? The OID is the primary answer and `hasSavedFields()` only
   * a fallback: the server does **not** stamp `LocationToStore` on every saved field — a definition still
   * in Draft leaves it empty (`mmFocusDD.MAC`: `I (LocationToStore="")&(DraftMode) Q`) — so rows alone
   * left the ELAPSED/COMPUTED/CATEGORICAL warning firing *after* a successful save, telling the user to
   * do the thing they had just done.
   *
   * `formOID` is `<= 0` only for a definition with nothing behind it on the server (a new pill takes a
   * synthetic negative slot, see `FormDefinitionComponent.isNewFormSlot`), and the shell writes the real
   * OID straight onto this component the moment the first save returns (`rewriteURL`, line ~2684) — so
   * the warning stops on the same tick the definition becomes saveable-against, with no store re-read.
   */
  private isSavedDefinition(): boolean {
    return this.formOID > 0 || this.hasSavedFields();
  }

  private isExcludedForNewDefinition(responseType: string): boolean {
    return !this.isSavedDefinition() && ExcludeList.ExcludeFromNew.includes(responseType);
  }

  private warnExcludedFromNew(responseType: string): void {
    const message = warningMessages?.computaionStart + responseType + warningMessages?.computaionChangeWarning;
    const modalOptions = this.formDefinitionService?.modalWindowConfig(message, false, false);
    modalOptions.ignoreBackdropClick = true;
    this.modalService?.show(MessageComponent, modalOptions);
  }

  private toDropdownOptions(options: ResponseTypeOption[]): ISymplDropdownOption[] {
    return (options ?? [])
      .filter((option) => option?.DisplayValue)
      .map((option) => ({ key: option.DisplayValue, text: option.DisplayValue }));
  }

  /** Prefer the sessionStorage cache so this tab and the legacy one share a single fetch. */
  private loadResponseTypes(): void {
    if (!this.functionCode) {
      return;
    }
    // MRS has its own bucket — the `FocusDefnMedRecQATypes` whitelist (D-7) — keyed under `MRS`.
    const code = this.isRdeForm ? MidasFunctions.RDEDP : this.isMrsForm ? MidasFunctions.MRS : MidasFunctions.FD;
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
    } else if (code === MidasFunctions.MRS) {
      this.responseTypes.set(source?.[MidasFunctions.MRS] ?? []);
    } else {
      this.responseTypes.set(source?.[MidasFunctions.FD] ?? []);
    }
  }

  public getFieldsData(newForm: boolean): void {
    // No fallback to `functionCode`: that is the shared database name the per-pill store replaced,
    // nothing writes it any more, and `indexedDB.open` would silently *create* it — so falling back
    // would read an empty (or pre-fix, stale) store instead of failing visibly.
    const store = this.storeName();
    if (!store) {
      // Still a completed run as far as the shell is concerned — there is nothing to read, so the
      // overlay it is holding open on this tab's behalf has to be released.
      this.fieldsLoaded.emit();
      return;
    }
    this.isFieldsLoading.set(true);
    const finishLoading = (): void => {
      this.isFieldsLoading.set(false);
      this.fieldsLoaded.emit();
      // The rows (and the `hasNoFields`-driven height) reach the grid only now, after it was first
      // measured empty — remeasure so it lays them out against its real height. See `repaintGrid`.
      this.repaintGrid();
      if (this.pendingPreloadWorkId !== null) {
        const workId = this.pendingPreloadWorkId;
        this.pendingPreloadWorkId = null;
        this.preloadRequiredDbRows(workId);
      }
    };
    const request = window?.indexedDB?.open(store);
    if (!request) {
      // No IndexedDB at all (blocked storage / private browsing). Nothing cached to read, so this is
      // the empty state — and the shell's overlay must still come down.
      this.markRowsChanged();
      finishLoading();
      return;
    }
    request.onsuccess = (event) => {
      const database = (event.target as IDBOpenDBRequest)?.result;
      // Every exit below has to close this connection. `open()` *creates* the database when it does
      // not exist yet - an empty one, with no object store - so a read that leaves the connection
      // open holds a version-1 handle on a store-less database. The next write then needs a version
      // change to create the store, and a version change is blocked by any open connection: the
      // write is rejected and the caller's catch swallows it, so the tab renders empty and the
      // field list is silently never cached.
      const closeAndFinish = (): void => {
        database?.close();
        finishLoading();
      };
      if (database?.objectStoreNames?.contains(store)) {
        const objectStore = database.transaction(store, 'readonly')?.objectStore(store);
        const dataRequest = objectStore?.getAll();
        if (!dataRequest) {
          this.markRowsChanged();
          closeAndFinish();
          return;
        }
        dataRequest.onsuccess = () => {
          const record = dataRequest?.result?.[0];
          this.fieldsData = new Set(record?.Criteria ?? []);
          // Read off the same record as the rows, so restoring the caret needs no plumbing through the
          // shell. Absent on the record `loadData` writes (`{ Criteria }` alone): a fresh load of a
          // definition selects the first row, so `Add below selected` is available straight away. An empty
          // definition has no first row, so it queues nothing (-1) rather than a stale 0 a later row would take.
          this.indexToSelect = this.fieldsData.size ? (record?.selectedFieldIndex ?? 0) : -1;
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
          closeAndFinish();
        };
        dataRequest.onerror = () => closeAndFinish();
      } else {
        // No store was ever written — a brand-new definition. The empty state carries it from here.
        this.markRowsChanged();
        closeAndFinish();
      }
    };
    request.onerror = () => finishLoading();
  }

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
          const row = this.buildRow(data);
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
    this.lockResyncPending = true;
    this.queueOpenConfigRestore();
    this.queueSelectionRestore();
  }

  /**
   * Set by hydration; consumed by the grid's next `onContentReady` (`resyncRowLockAfterRender`).
   *
   * `publishTabValidity` above snapshots `invalidRows` *before* the grid has rendered, and rows can still
   * be settling at that point — categorical rows were measured invalid in the snapshot yet valid moments
   * later. A stale snapshot locks every other row (no drag grip, no selection) until some user event
   * happens to re-take it; and since DevExtreme does not re-render a cell template on its own, the grips
   * stay missing even after the lock is gone.
   */
  private lockResyncPending = false;

  private lockResyncTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * One-shot after the first render following hydration: re-take the invalid-row snapshot and, only if
   * the lock actually changed, repaint so the drag / Active / Required cells re-read `isRowReadOnly`.
   * Deferred a tick so the cell components' own init writes onto their rows have landed first.
   */
  public resyncRowLockAfterRender(): void {
    if (!this.lockResyncPending) {
      return;
    }
    this.lockResyncPending = false;
    clearTimeout(this.lockResyncTimer);
    this.lockResyncTimer = setTimeout(() => {
      const before = this.lockingRows();
      this.refreshInvalidRows();
      if (this.lockingRows() !== before) {
        this.grid?.instance?.repaint();
      }
    });
  }

  /** Write one stored field onto its row. Shared by the two `populateData` paths. */
  private applyStoredValues(row: FormGroup, data: Record<string, unknown>, deactivatedNames: Set<string>): void {
    row.patchValue(data, { emitEvent: false });
    row.get('Edited')?.setValue(data?.Edited, { emitEvent: false });
    row.get('isCustomize')?.setValue(!!data?.isCustomize, { emitEvent: false });
    row.get('MemberOfDisabled')?.setValue(this.isMemberOfDisabled(data), { emitEvent: false });
    // A dictionary-backed row saved before the dictionary was required carries no dictionary at all
    // (`Dictionary: 'None'`), and `dictionaryRequiredForDictionaryTypes` would fail it the moment it
    // loaded — a definition that used to save cleanly arriving invalid, with the only way back being to
    // open every such row's Customizations panel so `ResponseSelectMultipleComponent` fills the default
    // in. It is filled in here instead, so the row loads with the same working default a newly typed row
    // gets and the save gate is never blocked by data the user never had a chance to fix.
    this.fieldTabService?.applyDefaultDictionary(row, { emitEvent: false });
    this.fieldTabService?.normalizeCommentLineEndings(row, { emitEvent: false });
    this.applyActiveEnablement(row, deactivatedNames);
    this.applyMandatoryEnablement(row);
  }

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
    this.watchPanelValidity(this.rowToRestore);
    this.restoreOpenConfig();
  }

  /**
   * FormArray index of the row that was being edited when the pill was switched away, or -1. Read from
   * the store in `getFieldsData`, applied by `restoreSelection`.
   */
  private indexToSelect = -1;

  /**
   * Queue the selected-row restore, unless a Customizations panel is being reopened.
   *
   * A row with its panel open is never "active" (`isRowActive` returns false for it), so the two restores
   * are mutually exclusive and the panel wins. Keyed on `openConfigRow()` rather than `rowToRestore`,
   * because `queueOpenConfigRestore` may already have *consumed* the latter by the time this runs.
   */
  private queueSelectionRestore(): void {
    if (this.openConfigRow()) {
      this.indexToSelect = -1;
      return;
    }
    this.restoreSelection();
  }

  /**
   * Put the caret back on the row the user was editing, so it renders its editors (`nameCell`'s
   * `cm-text`, `responseCell`'s dropdown) rather than the read-only label template.
   *
   * Without this an unfinished row came back from a pill switch as a blank line carrying two `Required`
   * messages and nothing to type in — the errors were restored but the editing surface they belong to was
   * not. Like `restoreOpenConfig`, it is one-shot and safe to call before the grid exists: `ngAfterViewInit`
   * calls it again once there is an instance to select on.
   */
  private restoreSelection(): void {
    const index = this.indexToSelect;
    if (index < 0) {
      return;
    }
    const row = this.fieldsTab?.at(index) as FormGroup;
    if (!row) {
      // The stored index no longer addresses a row (fewer rows came back than were cached). Nothing to
      // restore, and retrying cannot change that.
      this.indexToSelect = -1;
      return;
    }
    if (!this.grid?.instance) {
      return;
    }
    this.indexToSelect = -1;
    this.selectedRow.set(row);
    this.grid.instance.selectRows([this.rowKey(row)], false);
    this.detectChanges();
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

    // A member is locked only while its container is switched off — never merely because it is itself
    // inactive. Keying off the row's own `Active` locked a member the user had just unticked (e.g. a
    // non-required DB field under its grid), so it came back greyed out under "Display inactive items".
    if (
      this.fieldTabService?.fieldDisableCheck(row, this.isInquiryMode(), this.isRdeForm) ||
      this.fieldTabService?.checkRDEDBFormFields(row, this.isRdeForm, this.rdeFormMandatoryFields) ||
      this.fieldTabService?.isParentDeactivated(row, this.fieldsTab, deactivatedNames)
    ) {
      active?.disable({ emitEvent: false });
    } else {
      active?.enable({ emitEvent: false });
    }
    // `categoricalSourceFieldRequired` skips an inactive row, but Angular re-runs a control's validators
    // only when that control changes — so after a load (`patchValue` may set the term before `Active`) or
    // an Active toggle (cascaded members included), the term has to be asked to recheck itself.
    row.get('CategoricalSourceField')?.updateValueAndValidity({ emitEvent: false });
  }

  /**
   * Required (legacy `Mandatory`) is not answerable for the response types in
   * `ExcludeList.ExcludeFromMandatory`: those rows show an unticked, greyed box — the value is *forced*
   * off, not merely locked, so a disabled box never reads as a checked Required.
   *
   * The value the row had before the lock is kept in `mandatoryBeforeLock` so changing the response type
   * back to an answerable one restores what the user actually chose.
   *
   * It has to be the *control*, not only the cell's `[disabled]` binding: `sympl-check-box` +
   * `formControlName` resolves Alloy's `SymplValueAccessorDirective`, whose `setDisabledState` writes
   * the element's `disabled` property from the control's state — and that write lands *after* the
   * template's own `[disabled]` binding in the same change-detection pass, so a `[disabled]="true"` on
   * an enabled control was immediately overwritten with `false` and never re-applied (the binding's
   * cached value was already `true`, so Angular saw nothing to update). Disabling the control makes
   * both writes agree.
   *
   * Enabling is skipped in inquiry mode: `applyInquiryLock` disables the whole FormArray, and an
   * enabled child takes its ancestors back out of DISABLED.
   */
  private applyMandatoryEnablement(row: FormGroup): void {
    const mandatory = row?.get('Mandatory');
    if (!mandatory) {
      return;
    }
    // An RDE required DB field (D-20) is always Required: forced on and locked, whatever its response type.
    if (this.isRdeForm && this.isRdeRequiredRow(row)) {
      this.mandatoryBeforeLock.delete(row);
      mandatory.setValue(true, { emitEvent: false });
      mandatory.disable({ emitEvent: false });
      return;
    }
    if (ExcludeList.ExcludeFromMandatory?.includes(row.get('ResponseValidation')?.get('Name')?.value)) {
      if (!this.mandatoryBeforeLock.has(row)) {
        this.mandatoryBeforeLock.set(row, !!mandatory.value);
      }
      // Set before disabling: a greyed box must read as "not applicable", never as a checked Required, and a
      // disabled control still reports its value through `getRawValue()`, which is how the save payload is built.
      mandatory.setValue(false, { emitEvent: false });
      mandatory.disable({ emitEvent: false });
    } else {
      if (this.mandatoryBeforeLock.has(row)) {
        mandatory.setValue(this.mandatoryBeforeLock.get(row), { emitEvent: false });
        this.mandatoryBeforeLock.delete(row);
      }
      if (!this.isInquiryMode()) {
        mandatory.enable({ emitEvent: false });
      }
    }
  }

  /**
   * Put the response type's Layout defaults onto the row (`FieldTabService.layoutDefaultFor`: the server
   * table, legacy `mhtLayoutDefaults`). Called only when the type actually changes, so it never overwrites
   * the sizes of a row that is reopened or re-rendered; like legacy, a type change resets them.
   */
  private applyLayoutDefaults(row: FormGroup, responseType: string): void {
    const defaults = this.fieldTabService.layoutDefaultFor(responseType);
    if (!defaults) {
      return;
    }
    if (defaults.FieldWidth !== undefined) {
      row.get('FieldWidth')?.setValue(defaults.FieldWidth, { emitEvent: false });
    }
    if (defaults.FieldHeight !== undefined) {
      row.get('FieldHeight')?.setValue(defaults.FieldHeight, { emitEvent: false });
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

  /** Whether `row`'s Member Of container is a GRID — the Customizations panel uses this to drop the
   * Explorer tab for the Yes/No family (a GRID member's subcriteria are already covered by the GRID
   * row's own Explorer, so a second one on the member is redundant). */
  public isMemberOfGrid(row: FormGroup): boolean {
    return this.gridFieldNames.has(row?.get('MemberOf')?.get('Name')?.value);
  }

  /**
   * Mark rows that arrived invalid as touched so their inline errors show without a click.
   *
   * The failing controls are marked too, not only the row: a group's `touched` is not sticky. Any
   * later `enable()`/`disable()` on one of its children (the enablement passes, the editors binding
   * after a pill switch restores the row) re-derives it via `_updateTouched` as "is any child
   * touched" — and with only the group marked that answer is `false`, which silently dropped both
   * `Required` messages after a failed save once the user switched pills and came back.
   *
   * Walks the whole row rather than naming the controls, so a control added to the row later is
   * covered without touching this. Valid controls are left alone, so the reveal never splashes
   * anything onto them.
   */
  private revealInvalidRows(): void {
    this.fieldsTab?.controls?.forEach((row) => this.markInvalidLeavesTouched(row));
  }

  /** Marks every invalid leaf under `control` as touched; `markAsTouched` carries it up to the row. */
  private markInvalidLeavesTouched(control: AbstractControl): void {
    if (!control?.invalid) {
      return;
    }
    if (control instanceof FormGroup || control instanceof FormArray) {
      Object.values(control.controls).forEach((child) => this.markInvalidLeavesTouched(child));
      return;
    }
    control.markAsTouched();
  }

  /**
   * Whether any row has never been saved. The server returns every stored field with `Saved: true`;
   * a row from `addRow()` keeps `populateFieldTable`'s `''`. `addRow()` deliberately leaves the form
   * pristine, so this is what tells the shell's `Preview` that legacy's Save button would be enabled.
   */
  public hasUnsavedRows(): boolean {
    return !!this.fieldsTab?.controls?.some((row) => {
      const ctrl = row.get('Saved');
      return ctrl != null && ctrl.value !== true;
    });
  }

  /**
   * Whether an open Customizations panel is holding unresolved errors, and so has not committed its row
   * to the FormArray yet. Reveals the panel's own inline errors as a side effect, so the caller only has
   * to add whatever message suits its own action (`CF-021`).
   *
   * Public because the shell's `Preview` has to ask: it can bypass the save path entirely, and nothing
   * else on that route would ever notice the uncommitted row.
   */
  public hasBlockingOpenPanel(): boolean {
    const blocking = this.blockingPanelRow(null);
    if (!blocking) {
      return false;
    }
    this.revealBlockingPanel(blocking);
    return true;
  }

  /**
   * Collapse the open Customizations panel, if there is one. Called by the shell as a save goes ahead: the
   * panel is a transient editing surface, so the definition the user gets back — and the copy the server
   * stores — should have it closed rather than re-opened by hydration off `isCustomize`.
   *
   * Nothing is committed here. The panel edits the row's *own* controls, so whatever was typed in it is
   * already in the FormArray by the time Save is clicked.
   *
   * An invalid panel is left open: it is what the user has to go back to, and the save it would have been
   * closed for cannot have got this far (the row is INVALID, so `theForm` is too).
   */
  public closeOpenConfigPanel(): void {
    const row = this.openConfigRow();
    if (!row || this.isOpenPanelInvalid(row)) {
      return;
    }
    this.collapseConfigPanel(row);
  }

  /**
   * Collapse `row`'s panel, whatever state it is in. Callers own the decision to close; the only one that
   * may close an *invalid* panel is the excluded-for-new revert in `onResponseTypeChange`, where the errors
   * belong to a response type the row no longer has.
   */
  private collapseConfigPanel(row: FormGroup): void {
    // `isCustomize` is cleared here rather than left to the grid's `rowCollapsed` handler: `collapseRow`
    // settles asynchronously, and the save payload — which reads that flag — is built from this same call
    // stack. The handler still runs afterwards and is idempotent.
    this.setCustomizeFlag(row, false);
    this.grid?.instance?.collapseRow(this.rowKey(row));
    this.configReady.set(false);
    this.detectChanges();
  }

  /**
   * Refuse a row-creating action while the open Customizations panel holds unresolved errors, and take the
   * user to what they have to fix.
   *
   * An elapsed row with no start/end range is deliberately not one of those errors. Nothing on it is an
   * Angular validator, so it is not INVALID, and the requirement is stated in place by
   * `ELAPSED_RANGE_REQUIRED_MESSAGE` on the elapsed customization tabs — an incomplete range is an accepted
   * state end to end: no toast here, no warning on leaving the row, and no save block. The field simply
   * never calculates.
   *
   * Adding a field on top of an uncommitted panel is the one case the shell's own `Add Row` button
   * cannot catch: it is disabled on `FieldTabService.tabvalid`, which this component publishes from
   * `fieldsTab.status` on discrete *row* events only — a panel edit (an empty Calculation row, a
   * backtick in Prompt) never republishes it, so the button stays enabled over a broken panel.
   *
   * The reveal plus the toast together are what make the refusal legible; the panel can be scrolled far
   * out of the viewport, where marking its controls touched on its own would be invisible. Same shape as
   * the Rules tab's `onAddRuleMenu` → `blockOnInvalidRow` guard.
   */
  private blockedByOpenPanel(): boolean {
    const blocking = this.blockingPanelRow(null);
    if (blocking) {
      this.revealBlockingPanel(blocking);
      // Deferred a tick so the errors `revealBlockingPanel` just revealed have rendered before they are
      // counted for the toast's wording ("A problem was found" vs "Multiple problems found").
      setTimeout(() => showProblemsFoundToast(this.toastService, countInlineErrors(this.host?.nativeElement)));
      return true;
    }
    return false;
  }

  /**
   * Bring a blocking panel back to the user: select its row, make sure it is still expanded, show its
   * inline errors and scroll it into view. No toast — each caller words its own (the shell's `Preview`
   * raises one of its own after `hasBlockingOpenPanel`).
   */
  private revealBlockingPanel(row: FormGroup): void {
    const key = this.rowKey(row);
    this.selectedRow.set(row);
    this.grid?.instance?.selectRows?.([key], false);
    // Defensive, and explicitly against `false`: a grid whose `isRowExpanded` is unavailable must be left
    // alone rather than expanded, since `openConfigRow` is only ever set from the expanded handler and the
    // panel is therefore already open on every path that reaches here.
    if (this.grid?.instance?.isRowExpanded?.(key) === false) {
      this.grid?.instance?.expandRow?.(key);
    }
    // Before `revealPanelErrors`, which runs change detection: the scroll captures the grid instance up
    // front and measures in a promise callback, so the errors are rendered by the time it positions.
    this.scrollPanelIntoView(row);
    this.revealPanelErrors(row);
  }

  /**
   * Open a row's Customizations panel because its response type needs configuring, and scroll it into
   * view. Idempotent, and never *steals* the panel: when another row's panel is refusing to close, that
   * row is revealed instead, exactly as `toggleConfig` does for a manual chevron click.
   *
   * Deferred a tick by the caller: the response type is changed from a grid cell editor, and expanding
   * the row while DevExtreme is still closing that editor drops the expand.
   */
  private openConfigForRequiredType(row: FormGroup): void {
    if (!row || this.isInquiryMode() || this.isConfigOpen(row)) {
      return;
    }
    const blocking = this.blockingPanelRow(row);
    if (blocking) {
      this.revealPanelErrors(blocking);
      return;
    }
    this.selectedRow.set(row);
    this.grid?.instance?.collapseAll?.(-1);
    this.grid?.instance?.expandRow?.(this.rowKey(row));
    this.scrollPanelIntoView(row);
  }

  /**
   * Scroll a row's Customizations panel into view. `navigateToRow` positions the row even when virtual
   * row rendering has dropped it from the DOM; `scrollIntoView` only supplies the smooth animation
   * afterwards, and only when the row is not already fully in view.
   *
   * `block: 'start'` rather than `focusRowNameInput`'s `'nearest'`: the panel renders as a second DOM row
   * *below* the data row, so aligning the data row to the top is what brings the panel itself into view.
   * Deliberately not `revealAndFocusRow` — that focuses the Field Name input, which is outside the panel
   * and so the wrong target when the errors are inside it.
   */
  private scrollPanelIntoView(row: FormGroup): void {
    const instance = this.grid?.instance;
    const key = this.rowKey(row);
    if (!instance || key === undefined) {
      return;
    }
    Promise.resolve(instance.navigateToRow?.(key)).then(() => {
      const rowIndex = this.rows().indexOf(row);
      const rowElement = rowIndex >= 0 ? (instance.getRowElement?.(rowIndex)?.[0] as HTMLElement) : undefined;
      if (rowElement && !this.isRowFullyVisible(rowElement)) {
        rowElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  /** Public entry point for external (save-handler) calls to mark all invalid rows as touched on failed save. */
  public markInvalidRowsAsTouched(): void {
    this.revealInvalidRows();
    this.publishTabValidity();
    this.scrollFirstInlineErrorIntoView();
  }

  /**
   * The error line makes its row taller than the row it was measured at, so on the last row of the grid
   * it lands just below the viewport — the red border shows but the message needs a scroll. Deferred to
   * the next frame so the error line has rendered; `block: 'nearest'` scrolls only as far as it takes.
   */
  private scrollFirstInlineErrorIntoView(): void {
    // The destroy hook is dropped once the frame has run, so repeated failed saves do not pile them up.
    let frame = 0;
    const unregister = this.destroyRef.onDestroy(() => cancelAnimationFrame(frame));
    frame = requestAnimationFrame(() => {
      unregister();
      this.host?.nativeElement
        ?.querySelector<HTMLElement>('.dx-data-row .fields-tab-v2__error')
        ?.scrollIntoView({ block: 'nearest' });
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
    this.refreshInvalidRows();
  }

  /** Re-take the `invalidRows` snapshot, writing the signal only when the membership actually changed. */
  private refreshInvalidRows(): void {
    const invalid = this.isInquiryMode()
      ? []
      : ((this.fieldsTab?.controls ?? []) as FormGroup[]).filter((row) => row.invalid);
    const current = this.invalidRows();
    if (invalid.length !== current.size || invalid.some((row) => !current.has(row))) {
      this.invalidRows.set(invalid.length ? new Set(invalid) : NO_ROWS);
    }
  }

  /** Whether `row` is locked because a *different* row holds a validation error — see `lockingRows`. */
  public isLockedByInvalidRow(row: FormGroup | null | undefined): boolean {
    const locking = this.lockingRows();
    return locking.size > 0 && !!row && !locking.has(row);
  }

  /**
   * Active and Required are off on *every* row while any row holds a validation error — the invalid rows
   * included, which otherwise stay editable (`lockingRows`). Neither checkbox resolves an error, and
   * unticking Active on an invalid row would hide it, and its error, from the grid.
   */
  public areCheckboxesLocked(): boolean {
    return this.lockingRows().size > 0;
  }

  /**
   * Refuse an action because a row holds a validation error, and take the user to that row: the selected
   * row when it is one of them, else the first. Its errors are shown, it is re-selected (the grid has
   * already moved its own highlight on a refused click) and its Field Name is focused. `toast` is for the
   * row-creating actions, matching `blockedByOpenPanel`; a refused click explains itself in place.
   *
   * An invalid `target` is let through unless `action` names a row-menu item `isActionLockedByInvalidRow`
   * disables on it (Duplicate, or Customize while the error is outside the panel); that row is then the one
   * revealed, since its own errors are what refused the action.
   *
   * @returns `true` when the action was refused and the caller must not apply it.
   */
  private refuseWhileRowInvalid(target: FormGroup | null, toast: boolean, action?: string | number): boolean {
    this.refreshInvalidRows();
    const locking = this.lockingRows();
    if (!locking.size) {
      return false;
    }
    const targetInvalid = !!target && locking.has(target);
    if (targetInvalid && (action === undefined || !this.isActionLockedByInvalidRow(action, target))) {
      return false;
    }
    const selected = this.selectedRow();
    const row = targetInvalid
      ? target
      : selected && locking.has(selected)
        ? selected
        : this.rows().find((r) => locking.has(r));
    if (!row) {
      return false;
    }
    this.markInvalidLeavesTouched(row);
    this.selectedRow.set(row);
    const key = this.rowKey(row);
    this.grid?.instance?.selectRows?.([key], false);
    // Repainted so `onRowPrepared` applies the `.invalid-row` tint to a row that has only now been touched.
    const rowIndex = this.grid?.instance?.getRowIndexByKey?.(key) ?? -1;
    if (rowIndex >= 0) {
      this.grid?.instance?.repaintRows?.([rowIndex]);
    }
    this.detectChanges();
    this.scheduleRevealAndFocus(row);
    if (toast) {
      setTimeout(() => showProblemsFoundToast(this.toastService, countInlineErrors(this.host?.nativeElement)));
    }
    return true;
  }

  /**
   * Clear the per-row edited flags once the parent has applied the changes.
   *
   * Silent writes, then one notification (AB#1797485). An emitting `setValue` per row bubbled to
   * `fieldsTab.valueChanges`, which the Rules tab answers with a full `getRawValue()` re-snapshot plus a
   * change-detection pass (`RulesTabComponent.refreshCriteria`) — `suppressRowEvents` does not gate it —
   * so Apply on Study details was O(rows²) and froze the page for seconds on a large definition. Only rows
   * whose flag is set are written, and the single `updateValueAndValidity()` is the one emission the Rules
   * tab and the root form get, as `appendCopiedFields` does (AB#1792569).
   */
  public updateApply(): void {
    let changed = false;
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.controls?.forEach((row) => {
        const edited = row.get('Edited');
        if (edited?.value) {
          edited.setValue(false, { emitEvent: false });
          changed = true;
        }
      });
      if (changed) {
        this.fieldsTab?.updateValueAndValidity();
      }
    } finally {
      this.suppressRowEvents--;
    }
  }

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
    this.memberOfItemsByFieldId.clear();
  }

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
      this.fieldsTab?.value
    ) ?? []) as unknown as string[];
    this.memberOfOptionsByFieldId.set(fieldId, options);
    return options;
  }

  /**
   * `memberOfOptionsFor`, but as the `{key, text}` options `sympl-dropdown` takes. `validateMemberOfList`
   * returns plain field names, so `key` and `text` are both that name.
   *
   * `validateMemberOfList` always prepends `''` as a "no selection" placeholder for the legacy
   * `dx-select-box`, which renders a blank item natively. `sympl-dropdown` has no such affordance — it
   * already gets a clear button from `[showClear]` — so an unfiltered `''` becomes a real, selectable,
   * blank-looking option instead of the built-in "No results found" state.
   *
   * Cached the same way as `memberOfOptionsFor` and invalidated alongside it, rather than mapped inline
   * on every call — see `responseTypeItems` for why a fresh array per render is the wrong shape for a
   * `sympl-dropdown`'s `[options]`.
   */
  public memberOfItemsFor(row: FormGroup): ISymplDropdownOption[] {
    const fieldId = row?.get('FieldID')?.value;
    if (this.memberOfItemsByFieldId.has(fieldId)) {
      return this.memberOfItemsByFieldId.get(fieldId);
    }
    const items = this.memberOfOptionsFor(row)
      .filter((name) => name !== '')
      .map((name) => ({ key: name, text: name }));
    this.memberOfItemsByFieldId.set(fieldId, items);
    return items;
  }

  public isRowActive(row: FormGroup): boolean {
    if (!row || this.isInquiryMode() || this.isConfigOpen(row)) {
      return false;
    }
    const selected = this.selectedRow();
    return !!selected && selected === row;
  }

  /**
   * Field Name stays editable even while the row's Customizations panel is open: `Criteria` is edited
   * outside the panel (see `customizeFormValidate`'s clone-minus-`Criteria`), and a response type that
   * auto-opens the panel on first pick (`CONFIG_REQUIRED_RESPONSE_TYPES`) must not strand the name field
   * on the read-only span the way `isRowActive` does for Response Type/Member Of, which the panel does own.
   */
  public isNameActive(row: FormGroup): boolean {
    if (!row || this.isInquiryMode()) {
      return false;
    }
    const selected = this.selectedRow();
    return !!selected && selected === row;
  }

  public isConfigOpen(row: FormGroup): boolean {
    return !!row?.get('isCustomize')?.value;
  }

  /**
   * Panel-only validity for a row: the fields *inside* the Customizations panel, excluding the
   * grid-row `Criteria` cell, which is edited outside the panel and so must never hold it open.
   *
   * `customizeFormValidate` is the same clone-minus-`Criteria` the row menu's own customize guard
   * (`FieldTabService.checkCustomizeErrors`) is based on, so the two cannot disagree. Optionally
   * *invoked* because the service stub the specs use does not implement it.
   *
   * Inquiry mode is never blocking: `applyInquiryLock` disables the live rows, but the clone is built
   * enabled, so any imperfect stored value would report INVALID and permanently disable the close
   * button on a screen where the user can change nothing.
   */
  private isPanelInvalid(row: FormGroup | null | undefined): boolean {
    if (!row || this.isInquiryMode()) {
      return false;
    }
    return !!this.fieldTabService?.customizeFormValidate?.(row)?.invalid;
  }

  /**
   * `isPanelInvalid` plus the errors only the open panel's own controls know about — see
   * `panelInlineError`. Every guard that refuses to *give up* an open panel asks this, so the refusal
   * and the disabled close button always agree; `isPanelInvalid` on its own stays the right question for
   * a row whose panel is not on screen, which has no live controls to ask.
   */
  private isOpenPanelInvalid(row: FormGroup | null | undefined): boolean {
    return this.isPanelInvalid(row) || (!!row && row === this.openConfigRow() && this.panelInlineError());
  }

  /**
   * The open row that refuses to give up the panel, or null. `target` is the row a caller is trying to
   * open — re-opening the row that is already open is never blocked by itself, which is what keeps the
   * pill restore in `restoreOpenConfig` working for a definition that hydrates invalid.
   */
  private blockingPanelRow(target: FormGroup | null | undefined): FormGroup | null {
    const open = this.openConfigRow();
    return open && open !== target && this.isOpenPanelInvalid(open) ? open : null;
  }

  /**
   * Best-effort reveal for a refused close: mark everything except `Criteria` touched so the panel's
   * inline errors show. Best-effort because `customizeFormValidate` re-derives validators from the
   * row's current *value*, so the clone can be invalid where the live control is not.
   */
  private revealPanelErrors(row: FormGroup | null | undefined): void {
    Object.keys(row?.controls ?? {}).forEach((name) => {
      if (name !== 'Criteria') {
        row.get(name)?.markAllAsTouched();
      }
    });
    this.detectChanges();
  }

  /** System fields are read-only: no rename, no reorder, no delete. */
  public isRowLocked(row: FormGroup): boolean {
    return this.isInquiryMode() || !!row?.get('SystemField')?.value;
  }

  public isRowReadOnly(row: FormGroup): boolean {
    return this.isRowLocked(row) || this.isConfigOpen(row) || this.isLockedByInvalidRow(row);
  }

  /**
   * Field name is fixed for system fields, RDE facility fields and inquiry mode. The RDE `Event Date` name stays
   * editable: legacy `LockFocusGridCellsForRDE` (the load path) clears its read-only flag rather than setting it.
   */
  public isFieldNameLocked(row: FormGroup): boolean {
    return !!(
      this.isInquiryMode() ||
      row?.get('SystemField')?.value ||
      (this.isRdeForm && this.fieldTabService?.fieldFacilityCheckForRDE(row))
    );
  }

  /**
   * Required (legacy `Mandatory`) is meaningless for response types that store nothing the user answers
   * — containers (Group, Tab), decorations (Label, Line, Space, Image, HTML code) and derived values
   * (Computed, Categorical, the Elapsed types) — plus Check box, which is always answerable. The list is
   * `ExcludeList.ExcludeFromMandatory`, the same source the legacy tab's config panel reads.
   *
   * The response-type test is `applyMandatoryEnablement`'s job (see there for why it must disable the
   * control rather than rely on this binding); reading `disabled` here is what keeps the cell in step
   * with it, the same shape the Active cell uses.
   */
  public isRequiredLocked(row: AbstractControl): boolean {
    // RDE: only a required DB row's Required is locked, and `applyMandatoryEnablement` disables that control.
    // A non-required DB row's Required stays editable.
    return this.isRowReadOnly(row as FormGroup) || this.areCheckboxesLocked() || !!row?.get('Mandatory')?.disabled;
  }

  /**
   * Required toggled. Written onto the control here because the cell is bound with `[value]`/`(symplvalue)`
   * (see the template for why not `formControlName`); the equality check swallows the `[value]` re-sync echo.
   * A click that beat the `isRequiredLocked` binding is refused and the box re-synced.
   */
  public onRequiredChange(row: FormGroup, checked: boolean): void {
    const mandatory = row?.get('Mandatory');
    if (!mandatory || checked === !!mandatory.value) {
      return;
    }
    this.refreshInvalidRows();
    if (this.isRequiredLocked(row)) {
      this.markRowsChanged();
      this.detectChanges();
      return;
    }
    mandatory.setValue(checked);
    mandatory.markAsDirty();
    this.markRowEdited(row);
  }

  /**
   * Response type is fixed once the field is stored in a way that makes the type load-bearing.
   *
   * A cleared type is not a locking type: the service tests the *current* name against the changeable
   * list, and `''` is not on it, so a saved single-select row the user blanked would lock itself on
   * focus-out with no way to pick a type again (and fail the Required save gate). Only the row-level
   * locks (inquiry, system field, RDE facility) apply to a blank type.
   */
  public isResponseTypeLocked(row: AbstractControl): boolean {
    // MRS: a saved criterion never changes type (legacy `FocusDefinition.vb:3512-3520`) — keyed on `Saved`,
    // which the server stamps on every stored criterion whether or not it carries a `LocationToStore`.
    if (this.isSavedMrsCriterion(row) && !!row?.get('ResponseValidation')?.get('Name')?.value) {
      return true;
    }
    if (!row?.get('ResponseValidation')?.get('Name')?.value) {
      return !!this.fieldTabService?.fieldDisableCheck(row, this.isInquiryMode(), this.isRdeForm);
    }
    return !!this.fieldTabService?.isResponseTypeDisabled(row, this.isInquiryMode(), this.isRdeForm);
  }

  // ---------------------------------------------------------------------------------------------
  // Grid events
  // ---------------------------------------------------------------------------------------------

  /**
   * Single-row selection drives the row highlight *and* which row shows editors, so the cell templates
   * have to be re-evaluated: the row being left goes back to plain text and the row being entered
   * grows its editors.
   *
   * Moving onto another row is refused while a row holds a validation error (see `lockingRows`), the
   * Fields-tab counterpart of the Rules tab's `onRowClick` guard.
   */
  public onSelectionChanged(event: { selectedRowsData?: FormGroup[] }): void {
    const target = event?.selectedRowsData?.[0] ?? null;
    if (target && this.refuseWhileRowInvalid(target, false)) {
      return;
    }
    this.selectedRow.set(target);
    this.detectChanges();
  }

  /** Flag invalid rows so the shared `.invalid-row` styling applies. */
  public onRowPrepared(event: DxRowEvent): void {
    if (event?.rowType === 'data' && event?.data?.invalid && event?.data?.touched) {
      event.rowElement?.classList?.add('invalid-row');
    }
  }

  /**
   * The floating drag image: a name chip instead of DevExtreme's full row clone, so no live cell control
   * (dropdown, quick menu) is duplicated mid-drag. Mirrors `RulesTabComponent.dragTemplate`.
   */
  public dragTemplate = (dragInfo: { itemData?: FormGroup }): HTMLElement => {
    const name = (dragInfo?.itemData?.get?.('Criteria')?.value as string)?.trim() || 'Field';
    const preview = document.createElement('div');
    preview.className = 'fields-tab-v2__drag-preview';
    const grip = document.createElement('i');
    grip.className = 'si-grip-vertical si-sm';
    grip.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = name;
    preview.appendChild(grip);
    preview.appendChild(label);
    return preview;
  };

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
   * With `rowRenderingMode: 'virtual'`, `getVisibleRows()` is only the rendered window, and that window
   * moves when a drag auto-scrolls the grid. `toIndex` is relative to the window at drop time, but
   * `fromIndex` is the raw index from drag start — so after a long drag `visible[fromIndex]` is a
   * different row or nothing at all (AB#1785567). The dragged row is therefore taken from `itemData`,
   * which the grid captures at drag start, and the direction is decided from FormArray positions rather
   * than by comparing indexes from two different windows.
   */
  public onReorder = (event: DxReorderEvent): void => {
    const visible = this.grid?.instance?.getVisibleRows?.() ?? [];
    const moved =
      event?.itemData ??
      (visible[event?.fromIndex]?.rowType === 'data' ? (visible[event.fromIndex].data as FormGroup) : undefined);
    const target = visible[event?.toIndex]?.data as FormGroup;
    const from = this.indexOf(moved);
    if (from < 0 || target === moved) {
      return;
    }
    const targetIndex = target ? this.indexOf(target) : -1;
    const control = this.fieldsTab.at(from);
    this.fieldsTab.removeAt(from);

    let to = target ? this.indexOf(target) : this.fieldsTab.length;
    if (to < 0) {
      to = this.fieldsTab.length;
    }
    // Dragging downwards means the row lands *after* the row it was dropped onto.
    if (targetIndex > from) {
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

  /**
   * The config panel is a single shared surface, so only one row may be expanded at a time — and the
   * collapse that enforces that is refused while the open panel has errors.
   *
   * This, rather than `onRowCollapsing`, is where the refusal has to bite: DevExtreme's master-detail
   * extender intercepts `collapseAll(-1)` before it reaches `changeRowExpand` (see
   * `grid_core/master_detail/m_master_detail.js`), so that call raises no collapsing/collapsed event
   * and cannot be vetoed. The only way to stop it is to not open the new row at all.
   */
  public onRowExpanding(event?: DxRowEvent): void {
    const blocking = this.blockingPanelRow(this.rowFromKey(event?.key));
    if (blocking) {
      if (event) {
        event.cancel = true;
      }
      this.revealPanelErrors(blocking);
      return;
    }
    this.grid?.instance?.collapseAll(-1);
  }

  /**
   * Covers the collapses that *do* go through `changeRowExpand` — `collapseRow(key)` and DevExtreme's
   * keyboard expand toggle. Not the `collapseAll(-1)` path; see `onRowExpanding`.
   */
  public onRowCollapsing(event: DxRowEvent): void {
    const row = this.rowFromKey(event?.key);
    if (this.isOpenPanelInvalid(row)) {
      event.cancel = true;
      this.revealPanelErrors(row);
    }
  }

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

  private deferConfigPanel(): void {
    this.configReady.set(false);
    const frame = requestAnimationFrame(() => this.configReady.set(true));
    this.destroyRef.onDestroy(() => cancelAnimationFrame(frame));
  }

  /**
   * Track the open row's panel validity. Subscribed rather than computed per render because
   * `isPanelInvalid` clones the row.
   *
   * `valueChanges` only, and deliberately not `statusChanges` as well. The verdict is a pure function
   * of `row.value`: `customizeFormValidate` rebuilds the group through `populateFieldTable(row.value)`,
   * so it derives its own validators from scratch and a live status transition cannot change the
   * answer. Subscribing to both did the clone twice for every keystroke, since `setValue` emits on
   * `valueChanges` and `statusChanges` in the same tick. `statusChanges` is also not the safety net it
   * looks like: a write with `emitEvent: false` raises neither.
   *
   * The row's own status would be the wrong input regardless — it also weighs the grid-row `Criteria`
   * cell, so it can stay INVALID across a panel becoming clean and emit nothing.
   *
   * No `detectChanges()` here: `panelInvalid` is read in the template, so writing it is what marks the
   * view dirty, and the panel children mutate the row *during* change detection (the sub-tab config
   * disables/enables `Mandatory` on init), where a re-entrant `detectChanges` throws. Same reasoning as
   * `configReady` in `deferConfigPanel`.
   */
  private watchPanelValidity(row: FormGroup | null): void {
    this.panelValiditySub?.unsubscribe();
    this.panelValiditySub = null;
    this.panelValueInvalid.set(this.isPanelInvalid(row));
    // Never inherited across panels: the flag belongs to a text area that is being destroyed with the
    // panel it lived in.
    this.panelInlineError.set(false);
    if (!row) {
      return;
    }
    this.panelValiditySub = row.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.panelValueInvalid.set(this.isPanelInvalid(row));
        // A panel edit is not one of `publishTabValidity`'s row events, but it can make the row valid.
        this.refreshInvalidRows();
      });
    // `skip(1)`: `inlineError` is a `BehaviorSubject`, so subscribing replays whatever the last comment
    // control anywhere on the screen left behind. Only emissions raised while *this* panel is open —
    // i.e. by its own text areas — are ours to act on.
    this.panelValiditySub.add(
      this.commonProperties?.inlineError
        ?.pipe(skip(1), takeUntilDestroyed(this.destroyRef))
        .subscribe((invalid) => this.panelInlineError.set(!!invalid && !this.isInquiryMode()))
    );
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
      // Only rows whose flag actually changes are written (AB#1767922). Every `setValue` emits up through
      // `fieldsTab`, and the Rules tab answers each `fieldsTab.valueChanges` with a full `getRawValue()`
      // re-snapshot plus a change-detection pass (`RulesTabComponent.refreshCriteria`) — so clearing the
      // flag on every row made each open/close O(rows²): seconds on KPGA's 465 fields, before the panel's
      // first request could even leave. At most one row is open, so this is now one or two writes.
      this.fieldsTab?.controls?.forEach((control) => {
        const flag = control.get('isCustomize');
        if (control !== row && flag?.value) {
          flag.setValue(false);
        }
      });
      const own = row.get('isCustomize');
      if (own && own.value !== expanded) {
        own.setValue(expanded);
      }
    } finally {
      this.suppressRowEvents--;
    }
    // Which row is open is part of every row's menu — the shared builder disables "Customize row" while
    // an open row is invalid — so `rowMenuItemsFor` needs to know without going looking for it.
    this.openConfigRow.set(expanded ? row : null);
    this.watchPanelValidity(expanded ? row : null);
  }

  /**
   * Forget every row's last-selected Customizations sub-tab (AB#1791231). Called by the shell as a save goes
   * ahead: `subTabKey` exists so an open panel survives a pill switch, but after a save the next open must
   * land on the response type's first tab, not the last one used. A close without saving keeps it.
   *
   * Silent writes: every emitting `setValue` would reach the Rules tab's `fieldsTab.valueChanges` re-snapshot
   * (AB#1767922), which `suppressRowEvents` does not gate. Nothing listens for this key — the panel reads it
   * when it next opens, and the IndexedDB snapshot reads the form directly.
   */
  public resetSubTabs(): void {
    ((this.fieldsTab?.controls as AbstractControl[]) ?? []).forEach((row) => {
      const subTabKey = row?.get('subTabKey');
      if (subTabKey?.value) {
        subTabKey.setValue('', { emitEvent: false });
      }
    });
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
      // Silent refusal. The close button is already disabled while the panel is invalid, so this only
      // catches the menu/programmatic path and a one-tick-stale `panelInvalid`.
      if (this.isOpenPanelInvalid(row)) {
        this.revealPanelErrors(row);
        return;
      }
      this.grid?.instance?.collapseRow(this.rowKey(row));
      return;
    }
    // Checked *before* `collapseAll(-1)`: that call is silent, so a later cancel in `onRowExpanding`
    // would otherwise leave the refused panel collapsed with its `isCustomize` still set.
    const blocking = this.blockingPanelRow(row);
    if (blocking) {
      this.revealPanelErrors(blocking);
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
    // Same ordering hazard as `toggleConfig`: the silent `collapseAll(-1)` has to be gated up front.
    const blocking = this.blockingPanelRow(row as FormGroup);
    if (blocking) {
      this.revealPanelErrors(blocking);
      return;
    }
    this.grid?.instance?.collapseAll(-1);
    this.grid?.instance?.expandRow(this.rowKey(row as FormGroup));
  }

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
        // Legacy never gates Delete on Draft mode: a row saved to ^DD is refused inside `deleteRow`
        // (legacy `:19491-19500`) with its explanation, and an unsaved row (e.g. a duplicate) deletes.
        true,
      ) as ISymplContextualMenuItem[]) ?? [];
    const rdeDbRow = this.isRdeDbRow(row);
    const rdeRequired = this.isRdeForm && this.isRdeRequiredRow(row);
    // MRS keeps Delete on a saved criterion, like a saved Focus Definition field: `deleteRow` refuses it with
    // the legacy message (`FocusDefinition.vb:3596-3599`).
    const renamed = items
      // D-22: no Duplicate on an RDE DB row. D-20: no Delete on an RDE required row.
      .filter((item) => !(rdeDbRow && item?.key === 'CloneRow') && !(rdeRequired && item?.key === 'Delete'))
      .map((item) => (item?.key === 'CloneRow' ? { ...item, text: 'Duplicate row' } : item))
      .map((item) => this.lockForInvalidRow(item, row));
    this.rowMenuCache.set(row, { signature, items: renamed });
    return renamed;
  }

  /**
   * The row-menu restriction while a row holds a validation error (see `lockingRows`), matching the Rules
   * tab: Duplicate row is off on every row, and Delete row on every row but the invalid ones — deleting
   * one is how its error goes away. Customize row is off too, except on an invalid row whose name and
   * response type are fine: its error can only be in the Customizations panel, so that is where the fix is.
   */
  private lockForInvalidRow(item: ISymplContextualMenuItem, row: FormGroup): ISymplContextualMenuItem {
    return !item?.disabled && this.isActionLockedByInvalidRow(item?.key, row) ? { ...item, disabled: true } : item;
  }

  /**
   * Whether row-menu action `key` on `row` is locked by `lockingRows` — the one rule behind both the
   * disabled menu item (`lockForInvalidRow`) and the click guard in `onRowMenuSelected`, so the two
   * cannot disagree.
   */
  private isActionLockedByInvalidRow(key: string | number | undefined, row: FormGroup): boolean {
    const locking = this.lockingRows();
    if (!locking.size) {
      return false;
    }
    const invalidRow = locking.has(row);
    const panelOnlyError = invalidRow && !row.get('Criteria')?.invalid && !row.get('ResponseValidation')?.invalid;
    return key === 'CloneRow' || (key === 'Customize' && !panelOnlyError) || (key === 'Delete' && !invalidRow);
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
      row.get('DDFieldLFN')?.value,
      // Rebuilds a menu cached before the RDE required list arrived (D-20).
      this.rdeFormMandatoryFields?.Fields?.length ?? 0,
      this.isInquiryMode(),
      this.fieldTabService?.formType,
      this.openConfigRow()?.status ?? '',
      // `lockForInvalidRow`'s inputs.
      this.lockingRows().size > 0,
      this.lockingRows().has(row),
      !!row.get('Criteria')?.invalid,
      !!row.get('ResponseValidation')?.invalid,
    ]);
  }

  /** Dispatches a quick-menu selection to the same commands the legacy tab's context menu uses. */
  public onRowMenuSelected(key: string | number, row: FormGroup): void {
    const index = this.indexOf(row);
    // The menu already disables these items; this catches a menu opened a tick before the lock, and
    // applies the same per-action rule (`isActionLockedByInvalidRow`) to the invalid row itself.
    if (this.refuseWhileRowInvalid(row, false, key)) {
      return;
    }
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

  public addRow(at: number = this.fieldsTab?.length ?? 0): void {
    if (this.isInquiryMode()) {
      return;
    }
    // Ahead of every mutation below, so a refusal leaves the tab exactly as it was — no inserted row, no
    // moved selection, no republished validity. Covers all five callers: the four shell subjects
    // (`initShellActions`) and the empty-state Add Row button.
    if (this.blockedByOpenPanel()) {
      return;
    }
    // A row with a validation error: the shell's Add Row is already disabled on `tabvalid`, so this is the
    // fallback for a subject fired regardless.
    if (this.refuseWhileRowInvalid(null, true)) {
      return;
    }
    // The panel survived the guard above, so it is clean — and a clean panel has nothing left to hold the
    // user: the new row is what they are being taken to (`scheduleRevealAndFocus` puts the caret in its
    // Field Name), and leaving a second editing surface open behind it means two rows claim to be the one
    // being edited. Closing here rather than in `blockedByOpenPanel` keeps that guard a pure predicate,
    // which the duplicate/copy-from callers rely on.
    this.closeOpenConfigPanel();
    const index = Math.min(Math.max(at, 0), this.fieldsTab?.length ?? 0);
    let row: FormGroup;
    this.suppressRowEvents++;
    try {
      this.fieldsTab?.insert(index, this.buildRow({}));
      row = this.fieldsTab?.at(index) as FormGroup;
      row?.get('FieldID')?.setValue(this.nextFieldId());
      row?.get('Active')?.setValue(true);
      // Deliberately *not* marked dirty. An empty row the user asked for but has not filled in is not an
      // edit yet, and `theForm.dirty` is what `getDataToStore` publishes as `isDirty` — dirtying here put
      // the whole definition into unsaved-changes state on a bare Add to Row / Add to Bottom. The first
      // keystroke in any of the row's editors marks it dirty through its own CVA, and the row is in
      // `fieldsTab` either way, so nothing about what gets saved depends on this call.
      this.selectedRow.set(row);
    } finally {
      this.suppressRowEvents--;
    }
    this.invalidateMemberOfOptions();
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
    this.scheduleRevealAndFocus(row);
  }

  private scheduleRevealAndFocus(row: FormGroup): void {
    const frame = requestAnimationFrame(() => this.revealAndFocusRow(row));
    this.destroyRef.onDestroy(() => cancelAnimationFrame(frame));
  }

  private revealAndFocusRow(row: FormGroup): void {
    const instance = this.grid?.instance;
    const key = this.rowKey(row);
    if (!instance || key === undefined) {
      return;
    }
    Promise.resolve(instance.navigateToRow(key)).then(() => this.focusRowNameInput(row));
  }

  private focusRowNameInput(row: FormGroup): void {
    const rowIndex = this.rows().indexOf(row);
    const rowElement = rowIndex >= 0 ? (this.grid?.instance?.getRowElement(rowIndex)?.[0] as HTMLElement) : undefined;
    const inputElement = rowElement?.querySelector<HTMLInputElement>('.fields-tab-v2__cell--name input');
    if (!rowElement || !inputElement) {
      return;
    }
    // navigateToRow already positioned the row; scrollIntoView only supplies the smooth animation, and
    // only when the row isn't already fully in view.
    if (!this.isRowFullyVisible(rowElement)) {
      rowElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    inputElement.focus();
  }

  /** True if `rowElement` is entirely within the grid's scrollable viewport already. */
  private isRowFullyVisible(rowElement: HTMLElement): boolean {
    const viewport = rowElement.closest('.dx-datagrid-rowsview');
    if (!viewport) {
      return true;
    }
    const rowRect = rowElement.getBoundingClientRect();
    const viewportRect = viewport.getBoundingClientRect();
    return rowRect.top >= viewportRect.top && rowRect.bottom <= viewportRect.bottom;
  }

  public duplicateRow(index: number): void {
    const source = this.fieldsTab?.at(index);
    if (!source || this.isInquiryMode() || this.isRdeDbRow(source)) {
      return;
    }
    // Before the `source.invalid` branch: an open panel elsewhere blocks the duplicate regardless of
    // whether the row being duplicated is itself clean.
    if (this.blockedByOpenPanel()) {
      return;
    }
    // Any row with a validation error, the source included: the menu item is already disabled for it.
    if (this.refuseWhileRowInvalid(null, true)) {
      return;
    }
    // MRS 99-per-type cap (U10): the copy is one more criterion of the source's type (legacy Paste Row).
    const sourceType = String(source.get('ResponseValidation')?.get('Name')?.value ?? '');
    if (this.refuseOverResponseTypeLimit([sourceType])) {
      return;
    }

    if (source.invalid) {
      source.markAllAsTouched();
      this.selectedRow.set(source as FormGroup);
      this.publishTabValidity();
      this.markRowsChanged();
      return;
    }
    this.suppressRowEvents++;
    try {
      const copy = this.buildRow(source.value);
      copy.patchValue(source.value);
      copy.get('Criteria')?.setValue(this.copyNameFor(source.get('Criteria')?.value));
      copy.get('FieldID')?.setValue(this.nextFieldId());
      this.clearSavedIdentity(copy);
      copy.get('isCustomize')?.setValue(false);
      // The copy carries the source's response type, so it inherits the source's Required lock too.
      this.applyMandatoryEnablement(copy);
      this.fieldsTab.insert(index + 1, copy);
      copy.markAsDirty();
      this.selectedRow.set(copy);
    } finally {
      this.suppressRowEvents--;
    }
    this.invalidateMemberOfOptions();
    // Still scored: the " - Copy" name is unique in the ordinary case, but duplicating the same row twice —
    // or duplicating a row whose "… - Copy" already exists — clashes, and both sides need flagging.
    this.refreshDuplicateNames();
    this.publishTabValidity();
    this.markRowsChanged();
  }

  public openCopyFieldsLookup(): void {
    if (this.isInquiryMode()) {
      return;
    }
    // Refused up front rather than after the lookup has been answered: `appendCopiedFields` pushes rows
    // the same way `addRow` inserts one, and letting the user pick a definition first only to drop the
    // result would read as the lookup having failed.
    if (this.blockedByOpenPanel()) {
      return;
    }
    const selectionMode: 'single' | 'multiple' = 'single';
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum.FocusCriteriaDefn,
        lookuptitle: this.isMrsForm ? constantMedicalRecordsDefinition.title : 'Focus Definition',
        fieldLabelText: this.isMrsForm ? constantMedicalRecordsDefinition.copyCriteriaLabel : 'Copy fields from',
        selectionMode,
        searchSelectors: ['Code', 'Description'],
        functionCode: this.functionCode,
        showDeactivate: false,
        // Legacy's `dicCopyFrom` lists Focus definitions only (`FocusDefnFocus`, `FocusDefinition.vb:389`); MRS
        // (D-16, R5) narrows that to Medical Records definitions (`FocusDefinition.vb:3091`). Without a filter
        // every definition type in `^MIDPFC` (RDE, Assessment, …) is offered.
        // `DictLookupComponent.filter` is what reaches the lookup as `Filter` (`dictlookup.component.ts:524`).
        filter: this.isMrsForm ? DictFilter.FocusDefnMedRecQA : DictFilter.FocusDefnFocus,
        // Legacy shows the definition's name alone (`DictDisplayFields.Name`, `FocusDefinition.vb:387`), not the
        // `TypeName` pair the lookup otherwise defaults this dictionary to.
        addlParams: { DisplayFields: DictDisplayFields.Name },
      },
      'dictionary-lookup-modal',
      false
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
   * Read the picked definition's fields into this one.
   *
   * `inquiryMode: true` is load-bearing, not a hint: the server's `UserFormDefnGet` takes an edit lock on
   * the definition whenever it is false, and the only thing that ever releases that lock is the editor
   * saving or cancelling *that* definition. Copying is a read — nothing here owns the source's lock or has
   * any way to give it back — so without this the source definition stays locked for the rest of the
   * session and every other user is refused edit access to it.
   */
  private copyFieldsFrom(focusOID: number): void {
    // Resolve the request *before* raising the overlay. Both links in this chain are optional, so if
    // either yields nothing there is no subscription to ever hide it again — showing first would leave
    // the screen behind an overlay with nothing running.
    const request = this.formDefinitionService?.getRdeUserFormData(focusOID, true);
    if (!request) {
      return;
    }
    // `FORM_DEFINITION_SPINNER`, not the default spinner: this screen's only `<ngx-spinner>` element is
    // the named one, so an unnamed `show()` here would raise no overlay at all.
    this.spinner?.show(FORM_DEFINITION_SPINNER, { color: 'var(--alloy-alias-color-graphic-brand)' });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (definition) => {
        // `finally`, not just the `error` handler: RxJS doesn't route a throw from inside `next` to
        // `error`, so a failure while appending would otherwise leave the screen behind the overlay.
        try {
          // MRS 99-per-type cap (U10): the copy is refused whole rather than truncated, before any row lands.
          const copiedTypes = (definition?.Criteria ?? []).map((crit) => String(crit?.ResponseValidation?.Name ?? ''));
          if (this.refuseOverResponseTypeLimit(copiedTypes)) {
            return;
          }
          const newIdBySourceId = this.appendCopiedFields(
            (definition?.Criteria ?? []) as unknown as Record<string, unknown>[]
          );
          // Medical Records Definition has no Rules tab (U7), so no rules are carried across into it.
          if (this.isMrsForm) {
            return;
          }
          // The source's rules come along, re-pointed at the copied fields' new `FieldID`s.
          this.rulesTabService.appendCopiedRules(
            this.theForm?.get('rulesTab') as FormArray,
            definition?.Rules ?? [],
            newIdBySourceId
          );
        } finally {
          this.spinner?.hide(FORM_DEFINITION_SPINNER);
        }
      },
      error: () => this.spinner?.hide(FORM_DEFINITION_SPINNER),
    });
  }

  /**
   * Make a copied row a new field, as legacy's paste does (`UserFormDefinition.vb:20180-20194`): clear the
   * response code (`CriteriaCode`, e.g. `HT01`), the saved flag and `LocationToStore`. The server allocates a
   * code only for a blank one, so a copy that kept its source's code would share it, and two HTML CODE fields
   * with one code overwrite each other's HTML when stored. A cleared `Saved` also stops RDE's L-F2 from
   * locking the copy's type, and lets `hasUnsavedRows` see it.
   */
  private clearSavedIdentity(row: AbstractControl): void {
    row.get('CriteriaCode')?.setValue('');
    row.get('Saved')?.setValue('');
    row.get('LocationToStore')?.setValue('');
  }

  /**
   * @returns source `FieldID` → the copied row's new `FieldID`, for re-pointing the copied rules.
   *
   * Every row is finished *before* it joins `fieldsTab`, and joins it silently (AB#1792569). A change on a
   * row already in the FormArray bubbles to `fieldsTab.valueChanges`, which the Rules tab answers with a
   * full `getRawValue()` of every row (`RulesTabComponent.refreshCriteria`) — so pushing first and then
   * setting the row's controls cost ~7 re-snapshots per row, quadratic in the copy size (1,007 fields took
   * close to a minute). A detached row emits nothing, and the single `updateValueAndValidity()` at the end
   * is the one notification the Rules tab and the root form get. `suppressRowEvents` only silences this
   * component's own row subscriptions, never that one.
   */
  private appendCopiedFields(fields: Record<string, unknown>[]): Map<number, number> {
    const newIdBySourceId = new Map<number, number>();
    if (!fields.length) {
      return newIdBySourceId;
    }
    const copied: FormGroup[] = [];
    // Read once: `nextFieldId` scans every row's raw value, so calling it per row was quadratic on its own.
    // The copied rows are not in `fieldsTab` until the end, so their ids are counted up from here.
    let fieldId = (Number(this.nextFieldId()) || 1) - 1;

    this.suppressRowEvents++;
    try {
      fields.forEach((data) => {
        const row = this.buildRow(data);
        if (!row) {
          return;
        }
        row.patchValue(data);
        const rowFieldId = ++fieldId;
        row.get('FieldID')?.setValue(rowFieldId);
        // Same heal as `applyStoredValues`: the definition being copied from can be as old as any other.
        this.fieldTabService?.applyDefaultDictionary(row);
        this.fieldTabService?.normalizeCommentLineEndings(row);
        this.clearSavedIdentity(row);
        row.get('isCustomize')?.setValue(false);
        if (this.isMrsForm) {
          this.resetCopiedMrsRow(row);
        }
        // Copied fields have never been saved here, so they are all pending changes.
        row.get('Edited')?.setValue(true);
        // Copied with their response type, so with that type's Required lock.
        this.applyMandatoryEnablement(row);
        row.markAsDirty();
        newIdBySourceId.set(Number(data?.FieldID), fieldId);
        copied.push(row);
      });

      // Still detached, so re-pointing a member at its copied container emits nothing either.
      copied.forEach((row) => {
        const memberOfOID = row.get('MemberOf')?.get('OID');
       const remapped = newIdBySourceId.get(Number(memberOfOID?.value));
        if (remapped) {
          memberOfOID.setValue(remapped);
        }
      });

      copied.forEach((row) => this.fieldsTab?.push(row, { emitEvent: false }));
      // The one notification for the whole copy: the Rules tab re-reads the field domain once, here.
      this.fieldsTab?.updateValueAndValidity();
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
    return newIdBySourceId;
  }

  /**
   * Confirm, then remove the row. An RDE grid takes its members with it; any other container only
   * releases them (see `deletesMembersWith`).
   */
  public deleteRow(index: number): void {
    const row = this.fieldsTab?.at(index);
    if (!row || this.isRowLocked(row as FormGroup)) {
      return;
    }
    // MRS (legacy `FocusDefinition.vb:3596-3599`, round 2 R1): a saved criterion can only be deactivated.
    // Deleting one would free its number and let Cache's `max+1` push a later code past two digits.
    if (this.isSavedMrsCriterion(row)) {
      const savedModalOptions = this.formDefinitionService?.modalWindowConfig(
        constantMedicalRecordsDefinition.savedCriteriaDeleteMsg,
        false,
        false
      );
      savedModalOptions.ignoreBackdropClick = true;
      this.modalService?.show(MessageComponent, savedModalOptions);
      return;
    }
    // Legacy `RDEBeforeDelete` (`UserFormDefinition.vb:19627-19652`), for any path the menu doesn't cover.
    if (this.isRdeForm && this.isRdeRequiredRow(row)) {
      this.toastService.genericToast(`You can't delete ${row.get('Criteria')?.value}. It is a required Field Name.`, '', 'error');
      return;
    }
    if (this.isRdeForm && this.isRdeDbRow(row) && this.isMemberOfGrid(row as FormGroup)) {
      this.toastService.genericToast('You can deactivate but not delete a member of a grid.', '', 'error');
      return;
    }
    // R-6 (Task 11.11, legacy `FieldIDUsedInRules` `:17906-18018`): a field a rule uses can't be deleted.
    // It runs before the confirm and before any DB-row unload, so a blocked delete unloads nothing (D-16).
    if (this.isRdeForm && this.blockDeleteUsedInRules(row)) {
      return;
    }
    // Legacy `:19491-19500`: outside RDE, a field saved in non-Draft mode (it carries a `LocationToStore`)
    // can only be deactivated. RDE is excluded because its non-mandatory DB fields always carry one.
    if (!this.isRdeForm && String(row.get('LocationToStore')?.value ?? '').trim() !== '') {
      const nonDraftModalOptions = this.formDefinitionService?.modalWindowConfig(warningMessages.nonDraftModeWarning, false, false);
      nonDraftModalOptions.ignoreBackdropClick = true;
      this.modalService?.show(MessageComponent, nonDraftModalOptions);
      return;
    }
    // Legacy `:19538-19550` asks only when a container has members; any other row goes without a prompt.
    if (!this.memberRowsOf(row).length) {
      this.removeRowAndChildren(index);
      return;
    }
    const warning = this.deletesMembersWith(row) ? warningMessages.rdeGridDeleteWarning : warningMessages.responseDeleteWarning;
    const message = warningMessages.warningStart + row.get('Criteria')?.value + warning;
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

  /** R-6: show the legacy message and return `true` when a rule uses the row (or one of its members). */
  private blockDeleteUsedInRules(row: AbstractControl): boolean {
    const rulesArray = this.theForm?.get('rulesTab') as FormArray;
    if (!rulesArray?.length) {
      return false;
    }
    const name = row.get('Criteria')?.value;
    const ids = new Set<number>();
    const add = (control: AbstractControl): void => {
      const id = Number(control?.get('FieldID')?.value);
      if (id > 0) {
        ids.add(id);
      }
    };
    add(row);
    // Members are only checked when they go with the row; a released member stays on the form (legacy `:19556`).
    if (this.deletesMembersWith(row)) {
      this.memberRowsOf(row).forEach(add);
    }
    const ruleNames = this.rulesTabService.getRulesUsingFields(this.rulesTabService.toRulesPayload(rulesArray), ids);
    if (!ruleNames.length) {
      return false;
    }
    const message =
      `The following Rule(s) use ${escapeRuleMessageHtml(name)} in a Condition and/or Action. ` +
      'It must be removed from each Rule before deleting the field.<br><br>' +
      ruleNames.map(escapeRuleMessageHtml).join('<br>');
    this.formDefinitionService?.userResponseModal(message, false).pipe(take(1)).subscribe();
    return true;
  }

  /**
   * The rows that name `row` as their container. Membership is by name (`MemberOf.Name`), but while a
   * copy shares its source's name (the user removed the " - Copy" suffix) the name no longer says which
   * of the two is the container, so fall back to `MemberOf.OID` against the row's own `FieldID`.
   * Otherwise deleting the duplicate would also delete — and first confirm deleting — the original's members.
   */
  private memberRowsOf(row: AbstractControl | null | undefined): AbstractControl[] {
    const name = String(row?.get('Criteria')?.value ?? '');
    const controls = this.fieldsTab?.controls ?? [];
    if (!name) {
      return [];
    }
    const nameIsShared = controls.some((c) => c !== row && String(c.get('Criteria')?.value ?? '') === name);
    const id = String(row?.get('FieldID')?.value ?? '');
    return controls.filter(
      (c) =>
        c !== row &&
        c.get('MemberOf')?.get('Name')?.value === name &&
        (!nameIsShared || (!!id && String(c.get('MemberOf')?.get('OID')?.value ?? '') === id))
    );
  }

  /**
   * Legacy `grdFocus_BeforeDelete` (`UserFormDefinition.vb:19506-19552`): only an RDE grid deletes its
   * members, because they are predefined. Any other container (a tab or group, or a grid outside RDE)
   * keeps its members and clears their Member Of (`RemoveMembersFromContainer`).
   */
  private deletesMembersWith(row: AbstractControl): boolean {
    return this.isRdeForm && row?.get('ResponseValidation')?.get('Name')?.value === FieldsTabV2Component.gridResponseType;
  }

  /**
   * Remove a row, then delete or release its members (`deletesMembersWith`). Members are resolved
   * from the FormArray, never from rendered rows, so this stays correct for rows the grid has
   * virtualised away.
   */
  private removeRowAndChildren(index: number): void {
    const row = this.fieldsTab?.at(index);
    const members = this.memberRowsOf(row);
    const deleteMembers = this.deletesMembersWith(row);
    this.releaseRemovedDbRow(row);
    this.fieldsTab.removeAt(index);
    if (deleteMembers) {
      for (let i = this.fieldsTab.length - 1; i >= 0; i--) {
        if (members.includes(this.fieldsTab.at(i))) {
          // An RDE grid's predefined members go with it, and are released too (legacy `:19590-19598`).
          this.releaseRemovedDbRow(this.fieldsTab.at(i));
          this.fieldsTab.removeAt(i);
        }
      }
    } else {
      // Only the direct members: a member that is itself a container keeps its own members (Bug 1784786).
      members.forEach((member) => {
        member.get('MemberOf')?.patchValue({ Name: '', OID: '', Code: '' });
        member.get('MemberOfDisabled')?.setValue(this.isMemberOfDisabled(member.getRawValue()));
        this.markRowEdited(member as FormGroup);
      });
    }
    this.selectedRow.set(null);
    // A removed row must not go on holding the panel: `openConfigRow` outlives the FormArray entry and
    // `collapseAll(-1)` raises no collapsed event, so without this a deleted *invalid* open row would
    // keep `blockingPanelRow` returning a detached group and cancel every later expand.
    if (this.openConfigRow() && this.indexOf(this.openConfigRow()) < 0) {
      this.grid?.instance?.collapseAll(-1);
      this.openConfigRow.set(null);
      this.watchPanelValidity(null);
      this.configReady.set(false);
    }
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
   * Provider Type changed. `cm-dictionary` emits `(changed)` from `writeValue` too — a fresh instance
   * starts at `null`, so rendering a row whose criterion already has a Provider Type emits it — which
   * re-dirtied the definition on every load and right after Save & continue's row rebuild. A user pick
   * goes through the ControlValueAccessor `onChange`, which dirties the control; the initial write does
   * not, so the control's own `dirty` tells the two apart.
   */
  public onProviderTypeChanged(row: FormGroup): void {
    if (row?.get('ProviderType')?.dirty) {
      this.markRowEdited(row);
    }
  }

  /**
   * Response type changed. `sympl-dropdown` is not a `ControlValueAccessor` — it is bound with `[value]`
   * / `(symplvalue)` like every other `sympl-dropdown` in the app (see `comment.component.html`,
   * `standard-report-tab.component.html`) — so the new `DisplayValue` is written onto `Name` here rather
   * than arriving already patched. From there the matching option's `OID` and `Code` still have to be
   * patched back onto `ResponseValidation` — the save payload carries all three and a Name without its
   * OID is rejected downstream.
   *
   * `value` is optional so existing callers that pre-set `Name` themselves (the specs) keep working.
   */
  public onResponseTypeChange(row: FormGroup, value?: string): void {
    if (this.suppressRowEvents > 0) {
      return;
    }
    const responseValidation = row?.get('ResponseValidation');
    const nameControl = responseValidation?.get('Name');
    const previous = nameControl?.value;
    // Snapshot of the whole term, not just its `Name`: the excluded-for-new branch below puts the row back
    // the way it was, and `ResponseValidation` carries the `OID` and `Code` the save payload needs beside it.
    const previousTerm = responseValidation?.value as { Name: string; OID: string; Code: string };
    // Echo guard, like `onMemberOfChange`'s: the dropdown echoes every `[value]` write back as a change,
    // so the post-save re-render of an edited row lands here with the type it already has. Carrying on
    // would re-flag the row Edited and leave the pill's save icon up after a successful save (Bug 1765430).
    if (value !== undefined && value !== '' && value === previous) {
      return;
    }
    if (value !== undefined) {
      this.suppressRowEvents++;
      try {
        nameControl?.setValue(value);
      } finally {
        this.suppressRowEvents--;
      }
    }
    const selected = nameControl?.value;
    if (selected !== previous && this.isExcludedForNewDefinition(selected)) {
      this.warnExcludedFromNew(selected);
      setTimeout(() => {
        this.suppressRowEvents++;
        try {
          // Back onto the type the row already had, rather than blanking it (legacy's `previousResponseType`):
          // the warning's own instruction is "Save the Focus Definition first", so the definition has to stay
          // saveable — and `ResponseValidation.Name` is `Validators.required`, so a blanked row would fail the
          // save gate and leave the user with no way to follow it. A row that never had a type still ends up
          // blank; there is nothing valid to go back to.
          responseValidation?.patchValue(previousTerm);
        } finally {
          this.suppressRowEvents--;
        }
        // The panel belongs to the type the user has just been refused, so it closes with the revert. Closed
        // even when invalid, unlike `closeOpenConfigPanel`: its errors are for a response type this row no
        // longer has, and left open it would block every later expand through `blockingPanelRow`.
        if (this.isConfigOpen(row)) {
          this.collapseConfigPanel(row);
        }
        // Deliberately no `publishTabValidity()` here: the refusal is a warning, not a validation failure,
        // and republishing would disable the shell's Add Row (it reads `tabvalid`) off the back of a change
        // that was undone. The revert puts the row back on the type it already had, so there is no new
        // problem to report.
        this.detectChanges();
      });
      return;
    }
    // MRS 99-per-type cap (U10, legacy `FocusDefinition.vb:3522-3530`): fires on a type change, counting
    // every other row of the new type; refused → the cell goes back to the type it had, as legacy cancels.
    if (selected && selected !== previous && this.refuseOverResponseTypeLimit([selected], row)) {
      setTimeout(() => {
        this.suppressRowEvents++;
        try {
          responseValidation?.patchValue(previousTerm);
        } finally {
          this.suppressRowEvents--;
        }
        this.detectChanges();
      });
      return;
    }
    const match = this.responseTypeOptionsFor(row)?.find((option) => option?.DisplayValue === selected);
    if (match) {
      this.suppressRowEvents++;
      try {
        row.get('ResponseValidation')?.patchValue(match);
      } finally {
        this.suppressRowEvents--;
      }
    }
    this.syncDefaultDictionary(row, selected, previous);
    // Required is answerable for some types and not others, so the new type decides whether that
    // checkbox stays live.
    this.suppressRowEvents++;
    try {
      if (selected !== previous) {
        this.applyLayoutDefaults(row, selected);
      }
      this.applyMandatoryEnablement(row);
    } finally {
      this.suppressRowEvents--;
    }
    // A row can become (or stop being) a container purely by changing its response type.
    this.refreshMemberOfNames();
    this.invalidateMemberOfOptions();
    this.markRowEdited(row);
    // `CategoricalSourceField` is required *conditionally* on the response type (see
    // `FieldTabService.categoricalSourceFieldRequired`), and Angular re-runs a control's validators only
    // when that control itself changes — so switching a row into (or out of) CATEGORICAL has to ask for the
    // recheck, or the row's status keeps whatever the previous type left behind and the save gate reads it
    // as clean. `emitEvent: false` still propagates the new status up to the row and the FormArray.
    row?.get('CategoricalSourceField')?.updateValueAndValidity({ emitEvent: false });
    // Same reasoning, for `dictionaryRequiredForDictionaryTypes`: switching a row into (or out of) a
    // dictionary type has to ask `MidicDictionary` to recheck itself against the new type.
    row?.get('MidicDictionary')?.updateValueAndValidity({ emitEvent: false });
    // On an RDE the type decides whether a name may repeat (only TAB / GROUP names must be unique, D-27).
    if (this.isRdeForm) {
      this.refreshDuplicateNames();
    }
    this.publishTabValidity();
    this.detectChanges();
    // The panel is where this type's required configuration lives, so it is opened for the user rather
    // than left behind a chevron — a Categorical field with no source field, or an Elapsed field with no
    // start/end, is only invalid *once the panel has been visited*, which is how such a row used to reach
    // save. See `CONFIG_REQUIRED_RESPONSE_TYPES`.
    if (selected !== previous && CONFIG_REQUIRED_RESPONSE_TYPES.has(selected)) {
      setTimeout(() => this.openConfigForRequiredType(row));
    }
  }

  /**
   * Dictionary-backed types default to the `FOCUS-SUBCRITERIA` dictionary / `All` terms. That default used
   * to be applied only when `ResponseSelectMultipleComponent` rendered (i.e. the row's detail panel was
   * opened), so a row saved without opening it went out with an empty `MidicDictionary`, persisted as
   * `Dictionary: 'None'`, and rendered in Preview as an empty dropdown (or a 500 from `dictionarylookup`).
   * Switching a row *away* from a dictionary type clears both back to their initial values so a row that
   * no longer has a dictionary doesn't persist one.
   *
   * All three dictionary types get the default and all three keep the required check
   * (`FieldTabService.dictionaryRequiredForDictionaryTypes`), so clearing the dictionary still invalidates
   * the row while a freshly typed row starts from a working dictionary instead of an empty one — and
   * `CONFIG_REQUIRED_RESPONSE_TYPES` opens their panel so the default is visible, not silent.
   *
   * The fill itself is `FieldTabService.applyDefaultDictionary`, shared with the hydration paths
   * (`applyStoredValues`, `appendCopiedFields`) so a row that arrives from storage without a dictionary is
   * healed the same way a row that has just been typed is.
   */
  private syncDefaultDictionary(row: FormGroup, responseType: string | undefined, previous: string | undefined): void {
    const dictionary = row?.get('MidicDictionary');
    if (!DICTIONARY_BACKED_RESPONSE_TYPES.has(responseType)) {
      if (dictionary && DICTIONARY_BACKED_RESPONSE_TYPES.has(previous)) {
        this.suppressRowEvents++;
        try {
          dictionary.setValue('');
          row.get('DictTermsToUse')?.setValue(null);
        } finally {
          this.suppressRowEvents--;
        }
      }
      return;
    }
    this.suppressRowEvents++;
    try {
      this.fieldTabService?.applyDefaultDictionary(row);
    } finally {
      this.suppressRowEvents--;
    }
  }

  /**
   * Active toggled: members follow their container, so enablement has to be re-evaluated.
   *
   * `sympl-check-box` is bound with `[value]`/`(symplvalue)` (not a CVA `formControlName`) so the new
   * state arrives as `checked` and is written onto the control here — the same shape the Rules tab uses
   * for Always Apply. `checked` is optional so existing callers that toggle the control directly (the
   * specs) keep working. The equality check swallows the echo the `[value]` binding emits when the row
   * re-renders after this enablement pass, so re-processing can't loop.
   */
  public onActiveChange(row: FormGroup, checked?: boolean): void {
    // Backstop: Active is read-only only on an RDE required DB row; a non-required DB row can toggle it.
    if (this.suppressRowEvents > 0 || (this.isRdeForm && this.isRdeRequiredRow(row))) {
      return;
    }
    if (checked !== undefined) {
      if (checked === !!row.get('Active')?.value) {
        return;
      }
      // Backstop for the `areCheckboxesLocked` binding: a click that beat the refresh is refused, and the
      // re-render re-syncs the box to the unchanged value.
      this.refreshInvalidRows();
      if (this.areCheckboxesLocked()) {
        this.markRowsChanged();
        this.detectChanges();
        return;
      }
      row.get('Active')?.setValue(checked);
    }
    // The row's own toggle raises the save-time reporting-templates warning, not just a cascade onto
    // members (`cascadeActiveValue` no-ops for a plain field). Legacy `UserFormDefinition.vb:19274-19277`
    // sets `mbWarnAboutADHOC` on any Active change; only a saved definition warns (`If Not mbAddNew`).
    if (this.formOID > 0) {
      this.formDefinitionService.fieldActiveStatusChanged = true;
    }
    this.markRowEdited(row);
    this.selectDeselectActiveItem(row);
  }

  /**
   * Deactivating a container that already has members is confirmed first, mirroring the legacy tab's
   * `FieldsTabComponent.selectDeselectActiveItem`: turning a container off silently would deactivate
   * everything inside it with no way to tell the user why their fields just went read-only.
   *
   * Every other case — reactivating a container, or deactivating one that isn't a used container (no
   * members to warn about) — cascades with no prompt, mirroring the row's own new `Active` value rather
   * than forcing it true: a container being turned off must turn its members off too, not on.
   * `cascadeActiveValue` no-ops for a row that turns out to have no live members, so calling it
   * unconditionally here is safe.
   */
  private selectDeselectActiveItem(row: FormGroup): void {
    const criteria = row?.get('Criteria')?.value;
    const isDeactivatingUsedContainer =
      row?.get('Active')?.value === false &&
      criteria !== '' &&
      this.fieldTabService?.isItContainerField(row, this.fieldsTab?.controls ?? []) &&
      this.memberOfNameSet.has(criteria);

    if (!isDeactivatingUsedContainer) {
      this.cascadeActiveValue(criteria, !!row?.get('Active')?.value);
      this.finishActiveChange();
      return;
    }

    const message = warningMessages?.warningStart + criteria + warningMessages?.activeChangeWarning;
    const modalOptions = this.formDefinitionService?.modalWindowConfig(message, true, true);
    modalOptions.ignoreBackdropClick = true;
    const modalRef = this.modalService?.show(MessageComponent, modalOptions);

    const onHide = this.modalService?.onHide?.subscribe(() => {
      onHide?.unsubscribe();
      if (this.fieldTabService?.modalServiceResposeCheck(modalRef)) {
        this.cascadeActiveValue(criteria, false);
      } else {
        this.suppressRowEvents++;
        try {
          row.get('Active')?.setValue(true);
        } finally {
          this.suppressRowEvents--;
        }
      }
      this.finishActiveChange();
    });
  }

  /**
   * Push `active` onto every direct and indirect member of the container named `criteria`, and flag
   * the save-time "an Active checkbox changed" warning the shell reads off
   * `FormDefinitionService.fieldActiveStatusChanged` (`validateAnyActiveStatusChange`) for members that
   * actually moved — mirrors the legacy tab's `setActiveChekBoxStatus` / `updateActiveCheckStatus` pair.
   * Only a *saved* definition (`formOID > 0`) sets the flag, matching the legacy guard.
   */
  private cascadeActiveValue(criteria: string, active: boolean): void {
    if (!criteria) {
      return;
    }
    this.fieldsTab?.controls?.forEach((control) => {
      const child = control as FormGroup;
      if (child.get('MemberOf')?.get('Name')?.value !== criteria) {
        return;
      }
      child.get('Edited')?.setValue(true);
      if (this.formOID > 0) {
        this.formDefinitionService.fieldActiveStatusChanged = true;
      }
      this.suppressRowEvents++;
      try {
        child.get('Active')?.setValue(active);
      } finally {
        this.suppressRowEvents--;
      }
      const childCriteria = child.get('Criteria')?.value;
      if (childCriteria && this.memberOfNameSet.has(childCriteria)) {
        this.cascadeActiveValue(childCriteria, active);
      }
    });
  }

  /** Re-derive editability across the grid and republish validity once an Active toggle has settled. */
  private finishActiveChange(): void {
    const deactivated = this.deactivatedNames();
    this.fieldsTab?.controls?.forEach((control) => this.applyActiveEnablement(control as FormGroup, deactivated));
    this.publishTabValidity();
    // A deactivated row may need to disappear (or reappear) depending on the display toggle.
    this.markRowsChanged();
  }

  /**
   * Whether the Field Name cell may show its failure yet: the control's own `touched`, or the row's,
   * which `revealInvalidRows` sets on a save attempt and `revealPanelErrors` on opening the panel.
   *
   * The control alone is not enough: `UIControlComponent.runChange` only calls `onTouchedFn` once the
   * user actually edits, so a row added and never typed in would stay silent through a save — the very
   * case the message exists for. Hence the row as a fallback, which is also what the Response Type cell
   * already keys off.
   */
  public isFieldNameTouched(row: FormGroup): boolean {
    return !!(row?.get('Criteria')?.touched || row?.touched);
  }

  /** Remember the pre-edit field name so Member Of references can follow a rename. */
  public onFieldNameFocus(row: FormGroup): void {
    this.previousFieldName = row?.get('Criteria')?.value ?? '';
  }

  /**
   * Backtick, tilde, backslash, pipe and caret break downstream Cache lookups / delimiters on the field
   * name, so keystrokes for them are swallowed.
   */
  public blockInvalidFieldNameKeys(event: KeyboardEvent): void {
    if (FieldsTabV2Component.INVALID_FIELD_NAME_KEYS.includes(event?.key)) {
      event.preventDefault();
    }
  }

  /**
   * Catches paste/IME input that bypasses keydown by stripping the same disallowed characters.
   *
   * `cm-text` commits the raw keystroke to `Criteria` via its own CVA before this native `(input)`
   * listener on the host even runs, so the fix has to go back through `setValue` rather than the
   * DOM node cm-text wraps — writing to the input directly would desync it from the control.
   *
   * `emitEvent: false` because the write is a correction to the emission the CVA just made, not an
   * edit of its own: the commit path (`onFieldNameChange` on focusout) is what publishes the final
   * name, and nothing here derives state from `Criteria`'s `valueChanges` — `isPanelInvalid` skips
   * `Criteria` outright. Suppressing only the notification: `setValue` still revalidates, and the
   * model→view write is governed by `emitModelToViewChange`, so the input still shows the stripped
   * text.
   */
  public stripInvalidFieldNameChars(row: FormGroup): void {
    const value = row?.get('Criteria')?.value ?? '';
    const stripped = value.replace(/[`~\\|^]/g, '');
    if (stripped !== value) {
      row.get('Criteria')?.setValue(stripped, { emitEvent: false });
    }
  }

  /** Field name committed: flag duplicates, then repoint anything that referenced the old name. */
  public onFieldNameChange(row: FormGroup): void {
    const index = this.indexOf(row);
    if (index < 0) {
      return;
    }
    this.refuseReservedMrsName(row);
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
   *
   * `sympl-dropdown` is bound with `[value]`/`(symplvalue)`, not `formControlName` (see
   * `onResponseTypeChange`), so `newName` is written onto `MemberOf.Name` here. Optional so the specs,
   * which pre-set `Name` themselves, keep working.
   *
   * The container is resolved by name, so both ends of that lookup have to be non-blank and has to be a
   * *different* row. Without those guards the row found itself — a row whose `MemberOf.Name` somehow
   * equalled its own `Criteria` matched itself, `target.MemberOf.Name === Criteria` was then trivially
   * true, and the circular-pairing modal fired reading "X cannot be a member of X, X already a member of
   * X" on a field the user had never given a container. A blank name was just as bad: it matched the
   * first unnamed row (an Add Row that has not been typed into yet) and bound that row's `FieldID` into
   * `MemberOf.OID`, quietly making an empty Member Of point at something. `isMemberChained` in the
   * legacy tab guards the same two cases (`data?.Criteria !== ''`, `data.MemberOf?.Name !== ''`).
   */
  public onMemberOfChange(row: FormGroup, newName?: string): void {
    if (this.suppressRowEvents > 0) {
      return;
    }
    const memberOfName = row?.get('MemberOf')?.get('Name');
    const ownName = row?.get('Criteria')?.value;
    // Snapshot for the saved-field refusal below, which puts the row back on the container it already had.
    const previousMemberOf = row?.get('MemberOf')?.value as { Name: string; OID: string };
    if (newName !== undefined) {
      // A field can never contain itself, so its own name is not a container — it is "no container".
      // `validateMemberOfList` already keeps the row's own name out of the options, so this only ever
      // rejects a value the control was never offered.
      const picked = newName === ownName ? '' : newName ?? '';
      // Echo guard, like `onActiveChange`'s: `sympl-dropdown` emits `symplvalue` from a `@Watch('value')`,
      // so *every* write to the `[value]` binding comes back as a change event — a rename propagating
      // into the cell, or the grid re-rendering the row, not only a pick. Re-entering on those would
      // flag the row Edited on a pure re-render, and re-run the container lookup against whichever row
      // the reused cell context now points at. Nothing changed, so there is nothing to apply.
      if (picked === (memberOfName?.value ?? '')) {
        return;
      }
      this.suppressRowEvents++;
      try {
        memberOfName?.setValue(picked);
      } finally {
        this.suppressRowEvents--;
      }
    }
    const selectedName = memberOfName?.value;
    const target = selectedName
      ? this.fieldsTab?.getRawValue()?.find((value) => value?.Criteria === selectedName && value?.Criteria !== ownName)
      : undefined;

    if (target && this.isSavedFieldBlockedFromContainer(row, target)) {
      this.refuseSavedFieldMemberOf(row, target, previousMemberOf);
      return;
    }

    if (target) {
      row.get('MemberOf')?.get('OID')?.setValue(target.FieldID);
      if (target.MemberOf?.Name && target.MemberOf.Name === ownName) {
        const message = `${ownName} cannot be a member of ${target.Criteria}, ${target.Criteria} already a member of ${ownName}`;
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
   * A field already saved to ^DD (`LocationToStore` stamped) cannot be moved into a container. Legacy
   * (`UserFormDefinition.vb` `grdFocus_BeforeColUpdate`, `MEMBEROF_COLIDX`) enforces this for GRID only;
   * AB#1760409 extends it to every `MemberOfTypes` container (GRID, TAB, GROUP). A pick that leaves the
   * row on the container it already had is not an "add", so it is not refused.
   */
  private isSavedFieldBlockedFromContainer(row: FormGroup, target): boolean {
    return (
      !!row?.get('LocationToStore')?.value &&
      MemberOfTypes.includes(target?.ResponseValidation?.Name) &&
      String(target?.FieldID) !== String(row?.get('MemberOf')?.get('OID')?.value ?? '')
    );
  }

  /**
   * Show legacy's "A saved Field Name cannot be added to a Grid Response Type." (with the container's own
   * type) and put Member Of back — legacy's `e.CancelAction`. The revert runs on the next tick, like the
   * excluded-for-new revert in `onResponseTypeChange`: `cm-staticdropdown` is a plain `[value]` input, so
   * restoring the control in the same tick leaves the binding unchanged and the dropdown keeps showing the
   * refused pick.
   */
  private refuseSavedFieldMemberOf(row: FormGroup, target, previousMemberOf: { Name: string; OID: string }): void {
    const responseType: string = target?.ResponseValidation?.Name ?? '';
    const typeLabel = responseType.charAt(0) + responseType.slice(1).toLowerCase();
    const message = warningMessages.savedFieldMemberOfStart + typeLabel + warningMessages.savedFieldMemberOfEnd;
    const modalOptions = this.formDefinitionService?.modalWindowConfig(message, false, false);
    modalOptions.ignoreBackdropClick = true;
    this.modalService?.show(MessageComponent, modalOptions);
    setTimeout(() => {
      this.suppressRowEvents++;
      try {
        row.get('MemberOf')?.patchValue({ Name: previousMemberOf?.Name ?? '', OID: previousMemberOf?.OID ?? '' });
      } finally {
        this.suppressRowEvents--;
      }
      this.invalidateMemberOfOptions();
      this.detectChanges();
    });
  }

  /** " - Copy" (the Rules tab's format, so a duplicate reads the same on every tab), and the 80 characters
   * `Criteria` is allowed (`populateFieldTable`, and the cell's editor). */
  private static readonly copySuffix = ' - Copy';
  private static readonly nameMaxLength = 80;

  private copyNameFor(value: unknown): string {
    const name = String(value ?? '').trim();
    const room = FieldsTabV2Component.nameMaxLength - FieldsTabV2Component.copySuffix.length;
    return `${name.substring(0, room).trimEnd()}${FieldsTabV2Component.copySuffix}`;
  }

  private duplicateKey(value: unknown): string {
    const name = String(value ?? '')
      .trim()
      .toLowerCase();
    return name.startsWith(CMValidators.deactivatedFieldNamePrefix)
      ? name.substring(CMValidators.deactivatedFieldNamePrefix.length).trim()
      : name;
  }

  /**
   * The normalised names currently held by more than one row. Recomputed by `refreshDuplicateNames` and
   * read by the per-row validator below.
   *
   * A precomputed set rather than a sibling scan inside the validator: the validator runs on every
   * revalidation of every `Criteria` control, and a scan there would make a single `refreshDuplicateNames`
   * pass O(n²) — this screen hydrates definitions with a thousand fields (see `gridFieldNames`). Scoring
   * stays one O(n) pass; the validator is a set lookup.
   */
  private readonly duplicateNameKeys = new Set<string>();

  /** Rows whose `Criteria` already carries the validator, so re-scoring never stacks a second copy. */
  private readonly duplicateValidatorAttached = new WeakSet<FormGroup>();

  /**
   * Attach the duplicate-name check as a real Angular **validator**, once per row.
   *
   * It used to be written straight onto the control with `setErrors({ duplicateName: true })`, and an
   * imperative error survives only until something revalidates that control — any `updateValueAndValidity`,
   * `enable()`/`disable()`, or a rebuild of the row group recomputes `errors` from the validators alone and
   * the flag is gone with no trace. That is why the clash the user was looking at came back unflagged after
   * a pill switch: hydration *does* re-score (`populateData` → `refreshDuplicateNames`), but the rows are
   * then revalidated on their way to the grid, which silently dropped the only record of the duplicate —
   * leaving a definition that looks clean and fails on save instead. As a validator the verdict is
   * recomputed *by* every one of those passes rather than erased by them.
   *
   * Same shape as the Rules tab's rule-name check (`RulesTabService.addDuplicateNameValidator`).
   */
  private attachDuplicateNameValidator(row: FormGroup): void {
    const control = row?.get('Criteria');
    if (!control || this.duplicateValidatorAttached.has(row)) {
      return;
    }
    this.duplicateValidatorAttached.add(row);
    // Keyed off the row, not just the name: on an RDE the response type decides whether a name may repeat (D-27).
    control.addValidators((): ValidationErrors | null => {
      const key = this.rowDuplicateKey(row);
      return key && this.duplicateNameKeys.has(key) ? { duplicateName: true } : null;
    });
  }

  /** RDE response types whose names must still be unique among rows of the same type (D-27). */
  private static readonly rdeUniqueNameTypes = ['TAB', 'GROUP'];

  /**
   * The key two rows must share to count as duplicates. A Focus Definition compares every name. An RDE
   * allows duplicate field names, as legacy does: only two TAB rows, or two GROUP rows, with the same
   * name clash, so the key carries the type and a TAB and a GROUP may share a name (D-27).
   */
  private rowDuplicateKey(row: AbstractControl): string {
    const key = this.duplicateKey(row.get('Criteria')?.value);
    if (!key || !this.isRdeForm) {
      return key;
    }
    const type = String(row.get('ResponseValidation')?.get('Name')?.value ?? '').toUpperCase();
    return FieldsTabV2Component.rdeUniqueNameTypes.includes(type) ? `${type}|${key}` : '';
  }

  /** The row's duplicate-name error: per-type on an RDE ("Tab field names must be unique."), else generic. */
  public duplicateNameMessage(row: AbstractControl): string {
    if (this.isRdeForm) {
      const type = String(row?.get('ResponseValidation')?.get('Name')?.value ?? '').toLowerCase();
      return `${type.charAt(0).toUpperCase()}${type.slice(1)} field names must be unique.`;
    }
    return 'Field name must be unique.';
  }

  public refreshDuplicateNames(): string[] {
    const controls = (this.fieldsTab?.controls ?? []) as FormGroup[];
    const counts = new Map<string, number>();
    const labels = new Map<string, string>();
    controls.forEach((row) => {
      const value = row.get('Criteria')?.value;
      const key = this.rowDuplicateKey(row);
      if (key) {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        if (!labels.has(key)) {
          labels.set(key, String(value ?? '').trim());
        }
      }
    });

    // Rewritten in place: the validator closures capture this set, so replacing it would orphan every
    // validator already attached.
    this.duplicateNameKeys.clear();
    counts.forEach((count, key) => {
      if (count > 1) {
        this.duplicateNameKeys.add(key);
      }
    });

    const duplicated: string[] = [];
    controls.forEach((row) => {
      const control = row.get('Criteria');
      this.attachDuplicateNameValidator(row);
      // `emitEvent: false`: scoring is not an edit, and the row-level subscriptions this tab and the shell
      // hold on `fieldsTab` must not see one. Validity still propagates to the array and to `theForm`,
      // which is what the shell's Save gate reads.
      control?.updateValueAndValidity({ emitEvent: false });
      if (control?.errors?.duplicateName) {
        control.markAsTouched();
        const key = this.rowDuplicateKey(row);
        if (!duplicated.includes(labels.get(key))) {
          duplicated.push(labels.get(key));
        }
      }
    });
    this.detectChanges();
    return duplicated;
  }

  private nextFieldId(): number {
    return this.formDefinitionService?.ReturnMax(this.fieldsTab?.getRawValue());
  }
}
