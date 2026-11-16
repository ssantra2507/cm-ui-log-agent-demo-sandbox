import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DxDataGridComponent } from 'devextreme-angular/ui/data-grid';
import { take } from 'rxjs/operators';
import { FocusCriteriaDefnCriteria, RuleOperator, UserFormDefnRule } from 'projects/cm-midas-api';
import {
  confirmDeleteRow,
  countInlineErrors,
  showProblemsFoundToast,
} from 'src/cm-core/classes/grid-messages';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import {
  MessageAction,
  MessageButtonType,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import {
  RuleBuilderMode,
  RuleMessages,
  RULE_EVENT_ON_LOAD_CHANGE,
  RULE_EVENT_OPTIONS,
  RulesTabService,
} from 'src/cm-services/core/rules-tab.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuleBuilderComponent } from './rule-builder/rule-builder.component';
import { RulesTabTestIds } from './rules-tab.testids';

/**
 * The property each row FormGroup is stamped with so the DevExtreme grid has a **JSON-serialisable**
 * key. See the identical note in `fields-tab-v2.component.ts`: the virtual `rowRenderingMode` diff
 * builds a per-row identity string with `JSON.stringify(row.key)`, and with no `keyExpr` the key *is*
 * the row's FormGroup — whose `parent`/`root` back-references are circular, so the first scroll past
 * the initially rendered window threw `TypeError: Converting circular structure to JSON` and froze the
 * DOM. A plain incrementing number sidesteps it, and it has to be a *property on the FormGroup* because
 * `keyExpr` compiles into a getter over the data item and takes no function form.
 */
const GRID_ROW_KEY = '__gridRowKey' as const;

/** A row FormGroup once `rowKey` has stamped it. See `GRID_ROW_KEY`. */
type KeyedRow = FormGroup & { [GRID_ROW_KEY]?: number };

/**
 * Source of the stamped keys. Module-level and never reset, so keys stay unique across a pill switch
 * that rebuilds this component against the same `theForm`, and across this tab coexisting with Fields.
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
  /** The dragged row's data, captured by the grid at drag start (`m_row_dragging` `onDragStart`). */
  itemData?: FormGroup;
}

/** What an invalid rule locks for one render pass — see `rowActionLock`. */
export interface RuleRowActionLock {
  /** Some rule is invalid: `Add rule` and every `Duplicate row` are off. */
  anyInvalid: boolean;
  /** The selected rule is invalid: `Delete row` is off on every other row except its duplicate-name partner. */
  selectedBlocked: boolean;
  /** Indices of every invalid rule — the only rows whose drag grip stays while `anyInvalid`. */
  blockedIndices: ReadonlySet<number>;
}

/**
 * Form Definition → **Rules** tab: a master/detail pair over `theForm.get('rulesTab')`.
 *
 * Left, a reorderable grid of rules — the order *is* the evaluation order, which is why the drag handle
 * and the Add-to-top/bottom choice are functional rather than cosmetic. Right, the rule builder for the
 * selected row.
 *
 * The left list is a DevExtreme DataGrid, following the sibling Fields tab (`fields-tab-v2`) as the
 * reference grid implementation: the FormArray remains the single source of truth (cells bind straight
 * into each row FormGroup, DevExtreme's own editing/data-cache is off), rows are served from a
 * `computed` over a revision signal, each row is stamped with a serialisable `keyExpr`, virtual row
 * rendering is on, and row-menu items are WeakMap-cached. The component is `OnPush`.
 *
 * The tab owns three things the two panes must agree on, so neither pane owns them:
 *  - **selection** (`selectedIndex`) — the grid's highlight and the builder's subject are one value;
 *  - **mode** (`builderMode`) — `empty | view | edit`;
 *  - **the read-only cascade** (D-3(b)) — recomputed per row from the definition's system fields.
 */
@Component({
  standalone: false,
  selector: 'cm-app-rules-tab',
  templateUrl: './rules-tab.component.html',
  styleUrls: ['./rules-tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RulesTabComponent
  extends MidasTabPushComponent<UserFormDefnRule[]>
  implements OnInit, OnChanges, AfterViewInit
{
  /** The definition's `Rules`, straight off the GET payload. */
  @Input() override theModel: UserFormDefnRule[];
  /** True when the whole definition is system-owned. Deliberately **not** a whole-tab lock (D-3(a)):
   * legacy `SysFocSetUp` (`UserFormDefinition.vb:8948-8960`) locks only the `SystemRule` rows and leaves
   * the add row open, so custom rules can still be added (and edited) on a system definition. */
  @Input() systemFocus: boolean = false;
  @Input() displayDeactivatedItems: boolean;
  /** The parent's screen-mode value, mirroring how the Fields tab is bound. */
  @Input() screenModeValue: string;
  /** The definition's criteria straight off the GET payload (`response.Criteria`), used as the field
   * domain **fallback** when the live `fieldsTab` FormArray hasn't been hydrated. The Alloy `sympl-tab`
   * renders only the active tab's content, so opening straight into Rules leaves the Fields-tab component
   * (and its `getFieldsData` hydration of `fieldsTab`) uninstantiated — `refreshCriteria` then read an empty
   * FormArray and the rule builder had no domain, so a condition field's response type couldn't resolve
   * (SELECT SINGLE etc. rendered a plain text value box with no Value/Field comparison, "fixing itself" only
   * after a save round-trip backfilled `FieldType`). The live FormArray is still preferred when populated so
   * in-session field additions/`SystemField` flags remain visible; this is the source of last resort. */
  @Input() fieldsCriteria: FocusCriteriaDefnCriteria[] = [];

  @ViewChild(DxDataGridComponent) private grid: DxDataGridComponent;
  @ViewChild(RuleBuilderComponent) private ruleBuilder: RuleBuilderComponent;

  /** Grid column headers, left to right. `SystemRule` is intentionally not a column — it is carried on
   * the row group and surfaced as the lock affordance instead (D-5). */
  public readonly columns = ['Rule Name', 'Apply Rule', 'Active', 'Always Apply'];
  readonly testIds: Readonly<Record<string, string>> = RulesTabTestIds;
  public readonly eventOptions = RULE_EVENT_OPTIONS;

  // -------------------------------------------------------------------------------------------
  // State — delegated to RulesTabService for cross-component coordination
  // -------------------------------------------------------------------------------------------

  public get selectedIndex(): number {
    return this.rulesTabService.selectedIndex();
  }
  public set selectedIndex(index: number) {
    this.rulesTabService.setSelectedIndex(index);
  }

  public get builderMode(): RuleBuilderMode {
    return this.rulesTabService.builderMode();
  }
  public set builderMode(mode: RuleBuilderMode) {
    this.rulesTabService.setBuilderMode(mode);
  }

  public get criteria(): FocusCriteriaDefnCriteria[] {
    return this.rulesTabService.criteria();
  }

  /** Visibility of the `Add rule` dropdown. The button is its own trigger (no ellipsis), so opening
   * the menu is a toggle on this flag rather than a control owned by a `sympl-quick-menu`. */
  public addRuleMenuVisible: boolean = false;

  /**
   * Bumped by `markRowsChanged()` after every structural change to `rulesArray` (add / duplicate /
   * delete / reorder / hydrate). A `FormArray` is not reactive, so its *revision* is the signal and
   * `rows` is a `computed` that reads it — the grid's data source is derived rather than assigned, and
   * the whole grid stays inside the OnPush signal graph.
   */
  private readonly rowsRevision = signal(0);

  /** Row FormGroups served to the grid, stamped with a serialisable key on the way through. */
  readonly rows = computed<FormGroup[]>(() => {
    this.rowsRevision();
    const all = (this.rulesArray?.controls ?? []) as FormGroup[];
    all.forEach((row) => this.rowKey(row));
    // A *fresh* array each time: `FormArray.controls` mutates in place (push/insert/removeAt keep the
    // same reference), so returning it directly would leave `[dataSource]` pointing at an object
    // DevExtreme has already seen and the grid would not re-render on a structural change.
    return [...all];
  });

  /**
   * The grid's selection, driven **declaratively** off `selectedIndex`. Bound to `[selectedRowKeys]`, so
   * DevExtreme owns the reconciliation: it re-applies this selection whenever its (async, virtual) data
   * source materialises the key — including right after a structural change that inserts a not-yet-loaded
   * row — which is what makes the highlight land without any imperative `selectRows` / `onContentReady`
   * fix-up. Reads `rowsRevision` so a re-key or reorder re-emits, and returns `[]` (clears) when nothing
   * is selected. This is one-way from our own state, so it has no echo back into `builderMode` — user
   * selection is still driven solely by `onRowClick`.
   */
  readonly selectedKeys = computed<number[]>(() => {
    this.rowsRevision();
    const index = this.rulesTabService.selectedIndex();
    const row = index >= 0 ? (this.rulesArray?.at(index) as FormGroup) : null;
    const key = row ? this.rowKey(row) : undefined;
    return key == null ? [] : [key];
  });

  /**
   * Grid height is bound `100%` in the template (`auto` when empty); the grid's list container is pinned
   * to the viewport in the SCSS (mirroring the Fields tab) so that percentage resolves and the grid's own
   * scroller — not the page — takes over a long list. See `rules-tab.component.scss`.
   */

  /** DevExtreme row-drag configuration, assembled in `ngOnInit`. */
  public rowDragging: Record<string, unknown> = {};

  /** Row-menu items cached per row FormGroup; recomputed only when the row's lock state changes. */
  private readonly rowMenuCache = new WeakMap<FormGroup, { signature: string; items: Array<{}> }>();

  /** Per rule: whether the condition tree that checking Apply Always cleared was a grouping (`true`) or
   * plain conditions (`false`), so unchecking re-seeds the same kind of empty block. */
  private readonly clearedTreeWasGroup = new WeakMap<FormGroup, boolean>();

  /** `Name` controls whose duplicate error has been committed for display — see `revealDuplicateNames`.
   * The validator is live, so without this the row being typed in showed "already exists" while its
   * partner stayed clean until blur; holding it back until focus-out flags both rows at once, matching
   * the Fields tab (`refreshDuplicateNames` on focus-out). */
  private readonly revealedDuplicateNames = new WeakSet<AbstractControl>();

  /** A "Cannot Save Form" toast is already queued for this tick — see `blockOnInvalidRow`. */
  private problemsToastQueued = false;

  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly toastService = inject(ToastNotificationService);

  constructor(
    protected modalService: BsModalService,
    public override cdRef: ChangeDetectorRef,
    public rulesTabService: RulesTabService
  ) {
    super(modalService, cdRef);
  }

  public override ngOnInit(): void {
    this.rowDragging = {
      allowReordering: !this.parentDisabled,
      // Our own grip column supplies the handle (see the template), so DevExtreme's built-in icon is
      // off and `handle` restricts the drag to that glyph — anywhere else in the row is a click-to-select
      // target for the builder.
      showDragIcons: false,
      handle: '.rules-tab__drag-handle',
      dropFeedbackMode: 'push',
      // Custom drag image. Without this DevExtreme deep-clones the whole row for the floating preview,
      // and the cloned `cm-staticdropdown` (a hydrated Alloy web component) re-renders as a stray, empty
      // open combobox over the row. A plain label preview avoids cloning the live cell controls entirely.
      dragTemplate: this.dragTemplate,
      onDragStart: this.onDragStart,
      onReorder: this.onReorder,
    };
    this.refreshCriteria();
    // The field domain is the *Fields* tab's live FormArray, not the GET payload's `Criteria`: a field
    // added or flagged `SystemField` earlier in the same session must be visible to the rule builder
    // before anything is saved.
    const fieldsTab = this.theForm?.get('fieldsTab');
    if (fieldsTab) {
      this.subSink.sink = fieldsTab.valueChanges.subscribe(() => {
        this.refreshCriteria();
        this.detectChanges();
      });
    }
    // `Copy fields from` on the Fields tab appends the source definition's rules straight into
    // `rulesArray`; re-key the grid, re-apply the lock cascade and land a selection if there was none.
    this.subSink.sink = this.rulesTabService.rulesAppended$.subscribe(() => {
      this.markRowsChanged();
      this.updateTabValidity();
      if (this.selectedIndex < 0) {
        this.selectFirstAvailableRow();
      }
      this.detectChanges();
      this.repaintGrid();
    });
  }

  public ngAfterViewInit(): void {
    super.ngAfterViewInit();
    // The rows were populated in `ngOnChanges`, before the grid existed, so sync the initial selection
    // onto the grid now that it is up.
    this.syncGridSelection();
    // Covers opening straight into Rules (e.g. a restored pill): the panel is visible at view-init, so a
    // deferred remeasure lands the correct dimensions. A tab *switch* into Rules is driven by the parent
    // calling `repaintGrid()` from its tab-select handler (the panel is hidden until then). See below.
    this.repaintGrid();
  }

  /**
   * Force DevExtreme to remeasure the grid. The Rules tab content is created eagerly (`@if (isDataLoaded)`)
   * while its `sympl-tab` panel is still hidden, so the grid initialises at 0px and caches that — the grid
   * body and its centred `noDataText` empty-state panel then render blank until a stray window resize
   * forces a remeasure (which is why it only appeared once DevTools opened). Deferred a tick so the panel's
   * post-switch layout is applied before we read dimensions. */
  public repaintGrid(): void {
    setTimeout(() => this.grid?.instance?.updateDimensions());
  }

  /** Called by the shell each time the Rules tab is selected. The tab stays instantiated while hidden, so
   * `ngOnInit` does not re-run on a tab switch, and the `fieldsTab.valueChanges` refresh misses
   * validity-only changes: the Fields tab re-scores duplicate names with `emitEvent: false`. Re-snapshotting
   * here drops a field that turned invalid since the last visit from the pickers, and restores one that
   * was fixed (AB#1794506). Skipped when the invalid set is unchanged, so a tab switch on a form whose
   * fields are all valid behaves exactly as before (no picker rebuild, no extra dictionary fetch). */
  public refreshFieldDomain(): void {
    const invalidFieldIds = this.rulesTabService.invalidFieldIdsIn(this.theForm?.get('fieldsTab'));
    if (this.rulesTabService.hasSameInvalidFieldIds(invalidFieldIds)) {
      return;
    }
    this.refreshCriteria();
    this.detectChanges();
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.theModel && this.theModel) {
      // Rules arrive as a plain array on the model; the FormArray is the single editable copy.
      this.rulesTabService.populateRules(this.rulesArray, this.theModel);
      this.markRowsChanged();
      this.selectFirstAvailableRow();
    }
    // The GET criteria can arrive after `ngOnInit` (or change on reload), so re-snapshot the field domain
    // when it does — otherwise the fallback below would stay empty on a Rules-first open.
    if (changes?.fieldsCriteria) {
      this.refreshCriteria();
    }
  }

  /** Re-snapshots the field domain into a *stable* array reference. Deliberately not a getter: the
   * snapshot is bound straight into OnPush children, and a getter minting a new array on every change
   * detection pass would trip NG0100 in dev mode and defeat their input checks in prod. */
  private refreshCriteria(): void {
    const fieldsTab = this.theForm?.get('fieldsTab') as FormArray;
    const live = ((fieldsTab?.getRawValue() ?? []) as FocusCriteriaDefnCriteria[]).filter((c) => !!c);
    // Rows the Fields tab still flags as invalid are kept out of the rule field pickers (AB#1794506).
    const invalidFieldIds = this.rulesTabService.invalidFieldIdsIn(fieldsTab);
    // Prefer the live Fields-tab FormArray (it reflects in-session field additions and `SystemField`
    // flags), but fall back to the GET criteria when it hasn't been hydrated — the Fields tab may never
    // have been instantiated (see `fieldsCriteria`), leaving the rule builder with no field domain.
    this.rulesTabService.setCriteria(
      live.length ? live : (this.fieldsCriteria ?? []).filter((c) => !!c),
      live.length ? invalidFieldIds : undefined
    );
    // Re-apply the row disable states after the field domain changes.
    this.syncRowLockStates();
  }

  // -------------------------------------------------------------------------------------------
  // Grid keying
  // -------------------------------------------------------------------------------------------

  /** The grid key for a row, assigning one on first use. See `GRID_ROW_KEY`. */
  public rowKey(row: FormGroup | null | undefined): number | undefined {
    const keyed = row as KeyedRow;
    if (!keyed) {
      return undefined;
    }
    keyed[GRID_ROW_KEY] ??= ++gridRowKeySequence;
    return keyed[GRID_ROW_KEY];
  }

  /** FormArray index of a row. The grid hands back the FormGroup itself.
   *
   * Cell templates must resolve their row through this, **never** `cell.rowIndex`: with
   * `rowRenderingMode="virtual"` DevExtreme's `rowIndex` counts from the first *rendered* row, so once the
   * list scrolls past its initial window it points at a different rule. Indexing `rulesArray` with it made
   * a new rule's Apply Rule write land on an existing rule (AB#1769602).
   *
   * O(1) in the common case: every rendered cell calls this on each change-detection pass (lock state,
   * disabled bindings), so a linear scan per call was O(rows²) per pass. The map is derived from `rows()`
   * and so rebuilt on every structural change; a hit is still verified against the live FormArray, and a
   * miss or stale hit (a mutation not yet followed by `markRowsChanged()`) falls back to the scan, so the
   * result is always the row's true position. */
  public indexOf(row: FormGroup | null | undefined): number {
    if (!row) {
      return -1;
    }
    const cached = this.rowIndexMap().get(row);
    if (cached !== undefined && this.rulesArray?.at(cached) === row) {
      return cached;
    }
    return this.rulesArray?.controls?.indexOf(row) ?? -1;
  }

  /** FormGroup → FormArray index for {@link indexOf}, recomputed only when `rows()` is. */
  private readonly rowIndexMap = computed(() => new Map(this.rows().map((row, index) => [row, index])));

  private markRowsChanged(): void {
    this.syncRowLockStates();
    this.rowsRevision.update((revision) => revision + 1);
  }

  /**
   * Reflect the row read-only lock (inquiry / `SystemRule`) onto each row's `formControlName`-bound
   * `Rule Name` control by disabling the FormControl itself, not the element.
   *
   * `cm-text` is a `ControlValueAccessor`, so Angular's reactive-forms directive drives its disabled
   * state from the FormControl via `setDisabledState()`. A `[disabled]` **input** on the element is
   * therefore overridden by the control's own enabled state — which left a locked system rule's name
   * editable despite the lock affordance. Disabling the control is the mechanism this tab already
   * assumes for read-only surfaces: `RulesTabService.toRulesPayload` uses `getRawValue()` precisely so a
   * disabled locked rule still round-trips (D-3, CF-018). It is re-applied from `refreshCriteria` as well
   * as every structural change.
   *
   * `Active`, `Apply Always` and `Apply Rule` are `[value]`-bound (not `formControlName`), so their
   * `[disabled]`/`[Isdisabled]` inputs already lock correctly; `Active`'s control is still disabled here
   * alongside `Name` so a locked row's flag can't be written through the model either.
   */
  private syncRowLockStates(): void {
    (this.rulesArray?.controls ?? []).forEach((row, index) => {
      const locked = this.isRowReadOnly(index);
      ['Name', 'Active'].forEach((key) => {
        const control = (row as FormGroup).get(key);
        if (!control) {
          return;
        }
        if (locked && control.enabled) {
          control.disable({ emitEvent: false });
        } else if (!locked && control.disabled) {
          control.enable({ emitEvent: false });
        }
      });
    });
  }

  // -------------------------------------------------------------------------------------------
  // Accessors
  // -------------------------------------------------------------------------------------------

  public get rulesArray(): FormArray {
    return this.theForm?.get('rulesTab') as FormArray;
  }

  public get selectedRule(): FormGroup | null {
    return (this.rulesArray?.at(this.selectedIndex) as FormGroup) ?? null;
  }

  /** True while a rule is open in the builder's Edit state — the CF-021 containment flag. */
  public get isEditing(): boolean {
    return this.builderMode === 'edit';
  }

  /** A whole-definition lock (inquiry) rather than a per-rule one. A system definition is not one: its
   * system rules lock per row via `SystemRule` (see `systemFocus`), so `Add rule` stays enabled. */
  public get parentDisabled(): boolean {
    return !!this.isInquiry;
  }

  /** The rule lock (inquiry or `SystemRule`), shared by the grid row and the builder pane so the two are
   * always editable together. A `SystemField` never locks a rule. */
  public isRowReadOnly(index: number): boolean {
    const rule = (this.rulesArray?.at(index) as FormGroup)?.getRawValue();
    return this.rulesTabService.isRuleReadOnly(rule, this.parentDisabled);
  }

  public rowReadOnlyReason(index: number): string {
    const rule = (this.rulesArray?.at(index) as FormGroup)?.getRawValue();
    return this.rulesTabService.getReadOnlyReason(rule, this.parentDisabled);
  }

  public get selectedReadOnly(): boolean {
    return this.selectedIndex >= 0 ? this.isRowReadOnly(this.selectedIndex) : true;
  }

  public get selectedReadOnlyReason(): string {
    return this.selectedIndex >= 0 ? this.rowReadOnlyReason(this.selectedIndex) : '';
  }

  /** `Add rule` stays clickable while a rule is open in the builder: adding another rule is now gated by
   * the confirmed validation toast (fired from `onAddRuleMenu`) rather than a silent disable, so only the
   * whole-definition lock removes the menu entirely. */
  public get addRuleMenuItems(): Array<{}> {
    return this.rulesTabService.getAddRuleMenuItems(this.parentDisabled, this.selectedIndex >= 0);
  }

  /** The first rule row that cannot be left as-is — legacy's row-change gate fails, or an Angular
   * validator (Rule Name / Apply Rule required, duplicate name, Action required) is unsatisfied — or
   * `-1` when every row is complete. Scans the whole grid, not just the selected row, so a still-blank
   * row the user scrolled away from still blocks (and gets scrolled back to) rather than being missed. */
  private firstInvalidRuleIndex(): number {
    const count = this.rulesArray?.length ?? 0;
    const responseTypes = this.rulesTabService.buildResponseTypeMap(this.criteria);
    for (let i = 0; i < count; i++) {
      if (this.isRuleBlocked(i, responseTypes)) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Save-time gate for this tab, called by the parent's `Save` / `Save & close` before anything reads
   * `theForm.valid`.
   *
   * Angular validity alone is not enough: legacy's row-change checks (at least one condition, mandatory
   * condition values, group conditions with children, mandatory action values — `getRowChangeBlockMessage`)
   * are business logic rather than validators, so a half-authored rule leaves `theForm` perfectly valid
   * and the definition saved with it. This reuses the one definition of "blocked" the Add-rule and
   * Copy-row guards already share (`isRuleBlocked`, which covers both that gate *and* the validators)
   * across every row, so Save honours exactly what those paths do.
   *
   * On a failure the first offending row gets the shared blocked-row treatment — inline row errors,
   * selection + Edit + scroll + focus, and the "Cannot Save Form" error toast — and `false` is
   * returned so the caller abandons the save.
   *
   * @returns `true` when every rule may be saved as-is.
   */
  public validateForSave(): boolean {
    const blockedIndex = this.firstInvalidRuleIndex();
    if (blockedIndex < 0) {
      this.updateTabValidity();
      return true;
    }
    this.rulesTabService.setTabValid(false);
    this.blockOnInvalidRow(blockedIndex);
    return false;
  }

  /** Whether the rule at `index` can't be left/copied as-is — legacy's row-change gate fails, or an
   * Angular validator (name required/duplicate) is unsatisfied. Shared by the add-rule and copy-row
   * toast guards so both use one definition of "blocked". */
  private isRuleBlocked(
    index: number,
    responseTypes: Map<number, string> = this.rulesTabService.buildResponseTypeMap(this.criteria)
  ): boolean {
    if (index < 0) {
      return false;
    }
    const row = this.rulesArray?.at(index) as FormGroup;
    return !!this.rulesTabService.getRowChangeBlockMessage(row, responseTypes) || !!row?.invalid;
  }

  /** Whether the rule at `index` may not be dragged because a *different* rule is invalid — matching the
   * Fields tab's `isLockedByInvalidRow`: the invalid rules themselves stay draggable, every other grip is
   * hidden. The template passes its once-per-pass `rowActionLock`, so no row rescans the rules. */
  public isDragLockedByInvalidRule(index: number, lock: RuleRowActionLock = this.rowActionLock()): boolean {
    return lock.anyInvalid && index >= 0 && !lock.blockedIndices.has(index);
  }

  /** Whether the user may leave the blocked selected rule for the rule at `other` because the two share a
   * (non-blank) name **and** that duplicate name is the selected rule's *only* problem. A duplicate name is
   * an error on both rows, so either may be renamed to fix it — the blocked-row guards (`onRowClick`,
   * `refuseWhileOtherRuleBlocked`) let the user move onto the partner instead of pinning them to the most
   * recently added one. Any other error on the selected rule still pins them there. Names are compared by
   * value, matching `addDuplicateNameValidator`, so this holds even before the partner's validator re-runs. */
  private isDuplicateNamePartner(selected: number, other: number): boolean {
    if (selected < 0 || other < 0 || selected === other) {
      return false;
    }
    const nameAt = (i: number): string =>
      (((this.rulesArray?.at(i) as FormGroup)?.get('Name')?.value as string) ?? '').trim().toUpperCase();
    const name = nameAt(selected);
    return !!name && name === nameAt(other) && this.isBlockedOnlyByDuplicateName(selected);
  }

  /** True when the rule's sole blocking reason is a `duplicate` error on `Name`: legacy's row-change gate
   * passes, the row has no group-level error, `Name` carries no other error, and every other control is
   * valid. The counterpart of `isRuleBlocked`, restricted to the duplicate-name case. */
  private isBlockedOnlyByDuplicateName(index: number): boolean {
    const row = this.rulesArray?.at(index) as FormGroup;
    const nameErrors = Object.keys(row?.get('Name')?.errors ?? {});
    if (!row || row.errors || nameErrors.length !== 1 || nameErrors[0] !== 'duplicate') {
      return false;
    }
    const responseTypes = this.rulesTabService.buildResponseTypeMap(this.criteria);
    if (this.rulesTabService.getRowChangeBlockMessage(row, responseTypes)) {
      return false;
    }
    return Object.entries(row.controls).every(([key, control]) => key === 'Name' || !control.invalid);
  }

  /**
   * What an invalid rule locks, for the template to read once per render pass through `@let` (the scan
   * walks every rule's raw value, so it is not repeated per row menu). The same restriction the Fields tab
   * puts on an invalid field: `Add rule` and `Duplicate row` are off while any rule is invalid, and while
   * the selected rule is, so is every other row's `Delete row` — the rows `refuseWhileOtherRuleBlocked`
   * would refuse anyway. The click guards (`onAddRuleMenu`, `duplicateRow`) stay as the fallback.
   */
  public rowActionLock(): RuleRowActionLock {
    const count = this.rulesArray?.length ?? 0;
    const responseTypes = this.rulesTabService.buildResponseTypeMap(this.criteria);
    const blockedIndices = new Set<number>();
    for (let i = 0; i < count; i++) {
      if (this.isRuleBlocked(i, responseTypes)) {
        blockedIndices.add(i);
      }
    }
    return {
      anyInvalid: blockedIndices.size > 0,
      selectedBlocked: blockedIndices.has(this.selectedIndex),
      blockedIndices,
    };
  }

  /** CF-021: `Delete` is the escape hatch — never disabled for the invalid rule itself (or its
   * duplicate-name partner), only for a genuinely locked (system) row or another row while the selected
   * rule is invalid — so an unfixable row can always be removed. `Duplicate row` is an add path, so it is
   * off whenever any rule is invalid, matching `Add rule` (see `rowActionLock`).
   *
   * WeakMap-cached per row FormGroup (matching the Fields tab): the signature is exactly the inputs
   * `getRowMenuItems` reads, so a row's menu array is rebuilt only when its lock state actually changes.
   */
  public rowMenuItemsFor(row: FormGroup, lock: RuleRowActionLock = this.rowActionLock()): Array<{}> {
    if (!row) {
      return [];
    }
    const index = this.indexOf(row);
    const rowLocked = this.isRowReadOnly(index);
    const deleteRefused = lock.selectedBlocked && this.isRefusedWhileOtherRuleBlocked(index);
    const signature = JSON.stringify([rowLocked, lock.anyInvalid, deleteRefused]);
    const cached = this.rowMenuCache.get(row);
    if (cached?.signature === signature) {
      return cached.items;
    }
    const items = this.rulesTabService.getRowMenuItems(rowLocked || lock.anyInvalid, rowLocked || deleteRefused);
    this.rowMenuCache.set(row, { signature, items });
    return items;
  }

  // -------------------------------------------------------------------------------------------
  // Selection
  // -------------------------------------------------------------------------------------------

  /**
   * User clicked a grid row. This — **not** `onSelectionChanged` — is what drives the selection→View
   * transition, because it fires only on a genuine user click and never on a programmatic `selectRows`.
   *
   * That distinction is the whole fix: `onSelectionChanged` cannot tell a user click from the async
   * echo of our own `selectRows` (nor from the grid re-emitting the previous selection while a changed
   * data source reloads), so routing user selection through it let those echoes clobber the mode a
   * programmatic path had just set — a freshly added rule flipped from Edit back to View, or onto the
   * previously selected rule. Driving user selection off `onRowClick` leaves the programmatic paths
   * (add / duplicate / delete / reorder / restore) as the sole authority over their own `builderMode`.
   *
   * When the currently selected rule has validation errors (rule-builder fields, Rule Name, Apply Rule),
   * the switch is blocked: the highlight stays on the offending row and its inline errors are surfaced, with
   * no "Cannot Save Form" toast (that is for Save / Add / Copy — nothing is being saved here). The user must
   * resolve the errors before navigating away.
   */
  public onRowClick(event: DxRowEvent): void {
    if (event?.rowType !== 'data') {
      return;
    }
    const index = this.indexOf(event.data ?? null);
    if (index < 0 || index === this.selectedIndex) {
      return;
    }
    if (
      this.selectedIndex >= 0 &&
      this.isRuleBlocked(this.selectedIndex) &&
      !this.isDuplicateNamePartner(this.selectedIndex, index)
    ) {
      // DevExtreme has already moved its own highlight to the clicked row before this handler runs, and
      // `[selectedRowKeys]` won't re-push because `selectedKeys()` never changed — so put the highlight
      // back on the invalid rule explicitly, or the grid and the builder show different rules (AB#1765473).
      this.grid?.instance?.selectRows([this.rowKey(this.selectedRule)], false);
      // Row-click variant: the builder mode is left as the user had it, and focus lands on the invalid
      // row's own error cell (Rule Name / Apply Rule) before falling back to the builder.
      this.blockOnInvalidRow(this.selectedIndex, true);
      return;
    }
    this.selectedIndex = index;
    this.builderMode = 'view';
    this.detectChanges();
  }

  /**
   * Bring the selected row into the grid's (virtual) render window. Selection *highlight* is declarative
   * now — `[selectedRowKeys]="selectedKeys()"` — so this only handles *scrolling*: on a top insert the
   * reloaded data source hasn't materialised the new row 0 yet, so `navigateToRow` forces the page
   * containing the key to load/render and land it in view (the "focus stuck on the old row after Add to
   * top" symptom). It is a no-op when the row is already visible.
   *
   * Deferred a tick because a row inserted this turn only lands in the grid's (async-reloaded) data source
   * on a later task. Called after every path that moves the selection programmatically, `selectedIndex`
   * set first.
   */
  private syncGridSelection(): void {
    if (!this.grid?.instance) {
      return;
    }
    setTimeout(() => {
      const instance = this.grid?.instance;
      if (!instance) {
        return;
      }
      const row = this.selectedIndex >= 0 ? (this.rulesArray?.at(this.selectedIndex) as FormGroup) : null;
      if (row) {
        instance.navigateToRow(this.rowKey(row));
      } else if (this.selectedIndex < 0) {
        // Nothing selected (last rule deleted / selection cleared). `selectedKeys()` already emits `[]`, but
        // a computed only re-emits on a dependency change, so DevExtreme's own internal selection can outlive
        // it across a data-source reload — clear it explicitly so no stale highlight lingers.
        instance.clearSelection();
      }
      this.detectChanges();
    }, 0);
  }

  /** D-12 — pill restore reinstates the selected row **and the builder mode**, so the user returns
   * exactly where they left off. If `mode` is omitted (older stored data), falls back to `'view'`.
   * Re-evaluates `blockedRowErrors` so inline validation messages survive a pill switch. */
  public restoreSelection(index: number, mode?: RuleBuilderMode): void {
    if (index >= 0 && index < (this.rulesArray?.length ?? 0)) {
      this.selectedIndex = index;
      this.builderMode = mode && mode !== 'empty' ? mode : 'view';
    } else {
      this.selectFirstAvailableRow();
    }
    if (this.selectedIndex >= 0 && this.isRuleBlocked(this.selectedIndex)) {
      this.blockedRowErrors = true;
      this.revealDuplicateNames();
      this.rulesArray?.at(this.selectedIndex)?.markAllAsTouched();
    }
    this.syncGridSelection();
    this.detectChanges();
  }

  private selectFirstAvailableRow(): void {
    this.selectedIndex = (this.rulesArray?.length ?? 0) > 0 ? 0 : -1;
    this.builderMode = this.selectedIndex >= 0 ? 'view' : 'empty';
    this.syncGridSelection();
  }

  // -------------------------------------------------------------------------------------------
  // Add / duplicate / delete / reorder
  // -------------------------------------------------------------------------------------------

  /** `Add rule` button click — opens (or closes) the position dropdown anchored to the button. The
   * whole-definition lock removes the menu entirely, matching the disabled button state. */
  public onAddRuleClick(): void {
    if (this.parentDisabled) {
      return;
    }
    this.addRuleMenuVisible = !this.addRuleMenuVisible;
  }

  /** `Add rule` menu → `Add to top` / `Add to bottom` / `Add below selected`. The position matters:
   * `Rules` is evaluated in array order, so where a rule lands changes when it fires relative to its
   * siblings (D-23). */
  public onAddRuleMenu(key: string): void {
    if (this.parentDisabled) {
      return;
    }
    // Confirmed UX: the "Cannot Save Form" error toast appears when starting a NEW rule while any existing
    // row is still invalid — the one place adding is blocked. Beyond the toast, surface the offending
    // row's inline errors (`blockedRowErrors` flips the required/duplicate messages on) and scroll it into
    // view, so the user is taken straight to the row they have to fix rather than left hunting.
    const blockedIndex = this.firstInvalidRuleIndex();
    if (blockedIndex >= 0) {
      this.blockOnInvalidRow(blockedIndex);
      return;
    }
    // Adding a fresh rule is not a blocked situation, so clear the error surface: the new empty row must
    // NOT show its `Rule Name` required error on sight (it renders only after a block or a save attempt).
    this.blockedRowErrors = false;
    // Always `On Load/Change`, whatever the existing rules use — a new rule never inherits `On Save` from
    // the rows above it (supersedes the AB#1769602 "all On Save study" inheritance).
    const group = this.rulesTabService.buildNewRuleGroup(RULE_EVENT_ON_LOAD_CHANGE);
    this.rulesTabService.addDuplicateNameValidator(group, this.rulesArray);
    if (key === 'AddTop') {
      this.rulesArray.insert(0, group);
      this.selectedIndex = 0;
    } else if (key === 'AddBelow' && this.selectedIndex >= 0) {
      const at = this.selectedIndex + 1;
      this.rulesArray.insert(at, group);
      this.selectedIndex = at;
    } else {
      this.rulesArray.push(group);
      this.selectedIndex = this.rulesArray.length - 1;
    }
    this.rulesArray.markAsDirty();
    // Straight into Edit: a newly added rule has nothing to view, and a View state on an empty rule
    // would make the user hunt for the Edit button before they can type anything.
    this.builderMode = 'edit';
    this.markRowsChanged();
    this.updateTabValidity();
    // `detectChanges` flushes the new row into the grid's `[dataSource]="rows()"` binding; the highlight
    // follows automatically from the `[selectedRowKeys]="selectedKeys()"` binding once that reload has
    // loaded the row. Neither disturbs `builderMode`: the selection binding is one-way from our own state
    // and user selection is driven by `onRowClick`, so nothing here echoes back through a selection handler.
    this.detectChanges();
    this.syncGridSelection();
    this.scrollSelectedRowIntoView();
  }

  public onRowMenuSelected(key: string | number, row: FormGroup): void {
    const index = this.indexOf(row);
    // Copy/Delete on a *different* row is refused while the selected rule is blocked (AB#1769341). Delete on
    // the invalid rule itself stays the CF-021 escape hatch, since it is the selected row.
    if (this.refuseWhileOtherRuleBlocked(index)) {
      return;
    }
    switch (key) {
      case 'CloneRow':
        this.duplicateRow(index);
        break;
      case 'Delete':
        this.deleteRow(index);
        break;
      default:
        break;
    }
  }

  /** `Copy & paste row` — inserts a copy directly below, with a distinguishable name. Legacy leaves the
   * name identical, which then fails its own duplicate-name check on save; renaming here means the copy
   * is valid the moment it exists. */
  private duplicateRow(index: number): void {
    // CF-021: the menu item is enabled, but copying a row that is itself invalid would stack bad data —
    // so the click reports through the shared "Cannot Save Form" error toast (as Add rule does) instead,
    // and scrolls the offending row into view.
    if (this.isRuleBlocked(index)) {
      this.blockOnInvalidRow(index);
      return;
    }
    const source = (this.rulesArray?.at(index) as FormGroup)?.getRawValue() as UserFormDefnRule;
    if (!source) {
      return;
    }
    const copy: UserFormDefnRule = {
      ...source,
      Name: this.nextCopyName(source.Name),
      // A duplicate is a user-authored rule even when its source was a system rule, so the flag is
      // deliberately dropped — otherwise the copy would be born locked and undeletable.
      SystemRule: false,
    };
    const copyGroup = this.rulesTabService.buildRuleGroup(copy);
    this.rulesTabService.addDuplicateNameValidator(copyGroup, this.rulesArray);
    this.rulesArray.insert(index + 1, copyGroup);
    this.rulesArray.markAsDirty();
    this.selectedIndex = index + 1;
    this.builderMode = 'edit';
    this.markRowsChanged();
    this.updateTabValidity();
    // See `onAddRuleMenu`: flush the inserted row into the grid; the `[selectedRowKeys]` binding lands the
    // highlight once the row loads. `builderMode` stays 'edit' — user selection is driven by `onRowClick`.
    this.detectChanges();
    this.syncGridSelection();
    this.scrollSelectedRowIntoView();
  }

  private deleteRow(index: number): void {
    this.subSink.sink = confirmDeleteRow(this.modalService, 'rule').subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      this.rulesArray.removeAt(index);
      this.rulesArray.markAsDirty();
      if (this.selectedIndex >= this.rulesArray.length) {
        this.selectedIndex = this.rulesArray.length - 1;
      }
      this.builderMode = this.selectedIndex >= 0 ? 'view' : 'empty';
      this.markRowsChanged();
      this.updateTabValidity();
      this.syncGridSelection();
      this.detectChanges();
    });
  }

  /**
   * A locked (system) row must not be draggable even though the grid allows reordering generally, and
   * neither may anything while the whole definition is locked.
   */
  /**
   * The floating drag image. DevExtreme's default clones the entire row DOM — including the live
   * `cm-staticdropdown` / `sympl-dropdown`, which re-renders as a stray empty open combobox in the clone.
   * A lightweight label preview (the rule name) is cloned instead, so no live cell control is duplicated.
   */
  public dragTemplate = (dragInfo: { itemData?: FormGroup }): HTMLElement => {
    const name = (dragInfo?.itemData?.get?.('Name')?.value as string)?.trim() || 'Rule';
    const preview = document.createElement('div');
    preview.className = 'rules-tab__drag-preview';
    const grip = document.createElement('i');
    grip.className = 'si-grip-vertical si-sm';
    grip.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = name;
    preview.appendChild(grip);
    preview.appendChild(label);
    return preview;
  };

  public onDragStart = (event: { fromIndex?: number; cancel?: boolean }): void => {
    if (this.parentDisabled) {
      event.cancel = true;
      return;
    }
    // DevExtreme only populates the event's `fromData` when `rowDragging.data` is set (it isn't here),
    // so the dragged row is resolved from the visible-row index instead — the same lookup `onReorder`
    // uses. A lookup miss must *not* cancel the drag (reading the absent `fromData` made `indexOf`
    // return -1 and cancelled every reorder); only a genuine per-row system lock does.
    const visible = this.grid?.instance?.getVisibleRows?.() ?? [];
    const moved =
      visible[event?.fromIndex]?.rowType === 'data' ? (visible[event.fromIndex].data as FormGroup) : undefined;
    const from = this.indexOf(moved);
    if (from >= 0 && (this.isRowReadOnly(from) || this.isDragLockedByInvalidRule(from))) {
      event.cancel = true;
    }
  };

  /** Reorder is a *semantic* change here, not a cosmetic one — evaluation order moves with it — so it
   * dirties the form and keeps the selection on the row the user dragged. Mirrors the Fields tab's
   * `onReorder`: the moved/target rows are resolved from the grid's visible rows, then the move is
   * applied to the FormArray (the single source of truth). The dragged row comes from `itemData`, not
   * `visible[fromIndex]`: under virtual row rendering `fromIndex` is relative to the window at drag start,
   * which a long auto-scrolling drag has since moved (AB#1785567). */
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
    const control = this.rulesArray.at(from);
    this.rulesArray.removeAt(from);

    let to = target ? this.indexOf(target) : this.rulesArray.length;
    if (to < 0) {
      to = this.rulesArray.length;
    }
    // Dragging downwards means the row lands *after* the row it was dropped onto.
    if (targetIndex > from) {
      to += 1;
    }
    this.rulesArray.insert(Math.min(to, this.rulesArray.length), control);
    this.rulesArray.markAsDirty();
    this.selectedIndex = this.indexOf(control as FormGroup);
    this.markRowsChanged();
    this.updateTabValidity();
    this.syncGridSelection();
    this.detectChanges();
  };

  // -------------------------------------------------------------------------------------------
  // Grid events
  // -------------------------------------------------------------------------------------------

  /** Tune the virtual-render buffer, matching the Fields tab. */
  public onGridInitialized(event: { component?: { option?: (name: string, value: unknown) => void } }): void {
    event?.component?.option?.('scrolling.prerenderedRowCount', 10);
    event?.component?.option?.('scrolling.prerenderedRowChunkSize', 5);
  }

  /** Flag invalid rows so the shared `.invalid-row` styling applies. */
  public onRowPrepared(event: DxRowEvent): void {
    if (event?.rowType === 'data' && event?.data?.invalid && event?.data?.touched) {
      event.rowElement?.classList?.add('invalid-row');
    }
  }

  // -------------------------------------------------------------------------------------------
  // Builder callbacks
  // -------------------------------------------------------------------------------------------

  public onBuilderModeChange(mode: RuleBuilderMode): void {
    this.builderMode = mode;
    this.detectChanges();
  }

  /** Done passed the gate. */
  public onBuilderDone(): void {
    this.updateTabValidity();
    this.detectChanges();
  }

  /** Done was blocked in the builder. The mandatory grid-column fields (Rule Name, Apply Rule) have no
   * home in the builder pane — they live on the grid row — so the builder drops them from its banner and
   * relies on this to surface them inline on the row instead. `blockedRowErrors` is what makes a lone
   * `required` render before any save attempt (matching `blockOnInvalidRow`); marking the selected row
   * touched + a change-detection pass paints the row's inline Name/Apply-Rule errors. */
  public onBuilderBlocked(): void {
    this.blockedRowErrors = true;
    this.revealDuplicateNames();
    this.selectedRule?.markAllAsTouched();
    this.detectChanges();
  }

  /** Cancel discarded the edit. A rule that was never named is a rule the user abandoned before it
   * existed, so it is removed rather than left as a nameless row failing validation forever. */
  public onBuilderCancelled(): void {
    const rule = this.selectedRule;
    if (rule && !rule.get('Name')?.value?.trim()) {
      this.rulesArray.removeAt(this.selectedIndex);
      this.selectedIndex = Math.min(this.selectedIndex, this.rulesArray.length - 1);
      this.builderMode = this.selectedIndex >= 0 ? 'view' : 'empty';
      this.markRowsChanged();
      this.syncGridSelection();
    }
    this.updateTabValidity();
    this.detectChanges();
  }

  public onTreeChanged(): void {
    this.updateTabValidity();
    this.detectChanges();
  }

  // -------------------------------------------------------------------------------------------
  // Row-level field handlers
  // -------------------------------------------------------------------------------------------

  /** AB#1769341 — the row-level counterpart of `onRowClick`'s guard. The per-row controls (Apply Rule,
   * Active, Always Apply, the `...` menu) mutate their own row without ever going through `onRowClick`, so
   * each consults this first: while the selected rule is blocked, acting on a *different* row is refused
   * and the user is returned to the invalid rule with the same treatment a refused row click gets. The
   * selected rule itself stays editable — that is how its errors get fixed.
   *
   * @returns `true` when the action was refused and the caller must not apply it. */
  private refuseWhileOtherRuleBlocked(index: number): boolean {
    if (!this.isRefusedWhileOtherRuleBlocked(index)) {
      return false;
    }
    // Interacting with a cell can also move DevExtreme's own highlight; put it back on the invalid rule.
    this.grid?.instance?.selectRows([this.rowKey(this.selectedRule)], false);
    this.blockOnInvalidRow(this.selectedIndex, true);
    return true;
  }

  /** The side-effect-free test behind `refuseWhileOtherRuleBlocked`, which the row menu also asks to
   * disable `Delete row` up front. */
  private isRefusedWhileOtherRuleBlocked(index: number): boolean {
    return (
      this.selectedIndex >= 0 &&
      index !== this.selectedIndex &&
      this.isRuleBlocked(this.selectedIndex) &&
      !this.isDuplicateNamePartner(this.selectedIndex, index)
    );
  }

  /** `Apply Rule` — reproduces legacy `grdRules_BeforeColUpdate`'s `APPLYRULE_COLIDX` branch
   * (`UserFormDefinition.vb:20826-20875`). Changing the event type can leave the rule's action unavailable
   * (`Prevent Save` exists only on `On Save`; `On Save` offers only `Prevent Save`/`Warning`). Legacy then
   * asks `OKToRemoveActionValues` first (default Cancel): OK clears the action and its values
   * (`ClearActionControls(True)`), Cancel leaves the Apply Rule unchanged. An action both event types offer
   * (`Warning`), or no action yet, changes silently — exactly legacy's two conditions. */
  public onEventTypeChange(index: number, value: string): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    // Ignore `sympl-dropdown`'s re-bind echo (see logic-block `onOperatorChange`): an empty echo would
    // blank EventType and then cascade into a forced action reset below. `showClear` is off, so a genuine
    // pick is never empty; a no-op re-selection is also skipped.
    if (!row || !value || value === row.get('EventType')?.value) {
      return;
    }
    if (this.refuseWhileOtherRuleBlocked(index)) {
      this.repaintRuleRow(row);
      return;
    }
    const actionGroup = (row.get('Actions') as FormArray)?.at(0) as FormGroup;
    const legal = this.rulesTabService.getActionsForEventType(value, !!row.get('ApplyAlways')?.value);
    const currentAction = actionGroup?.get('Action')?.value;
    if (!currentAction || legal.some((o) => o.key === currentAction)) {
      this.commitEventType(row, value, false);
      return;
    }
    this.subSink.sink = this.openMessage(
      'Apply Rule',
      RuleMessages.applyRuleChangeDeletesActions,
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.value === 'OK') {
          this.commitEventType(row, value, true);
        } else {
          // The dropdown already shows the new pick, but the model never changed, so `[value]` won't re-push.
          this.repaintRuleRow(row);
          this.detectChanges();
        }
      });
  }

  /** Commit an Apply Rule change, optionally clearing the action the new event type no longer offers. */
  private commitEventType(row: FormGroup, value: string, clearActions: boolean): void {
    row.get('EventType')?.setValue(value);
    if (clearActions) {
      this.rulesTabService.clearRuleActions(row);
    }
    row.markAsDirty();
    this.updateTabValidity();
    this.detectChanges();
  }

  /** `Active` — bound by `[value]` rather than `formControlName` so the change can be refused while another
   * rule is blocked (AB#1769341): a CVA write has already landed by the time we would hear about it, the
   * same reason `Always Apply` is unbound. Guards the echo the `[value]` re-sync emits. */
  public onActiveChange(index: number, checked: boolean): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    const control = row?.get('Active');
    if (!control || checked === !!control.value) {
      return;
    }
    if (this.refuseWhileOtherRuleBlocked(index)) {
      this.repaintRuleRow(row);
      return;
    }
    control.setValue(checked);
    row.markAsDirty();
    this.updateTabValidity();
    this.detectChanges();
  }

  /** `Always Apply` — reproduces legacy `grdRules_BeforeColUpdate`'s `APPLYALWAYS_COLIDX` branch
   * (`UserFormDefinition.vb:20891-20951`).
   *
   * Checking it:
   *  1. is vetoed when the action is `Prevent Save` (an always-applied Prevent-Save rule would make the
   *     form unsaveable) — `:20908`, this exact message;
   *  2. deletes the rule's condition tree, because an always-applied rule evaluates no conditions
   *     (`:20926-20929`). When real conditions exist that is destructive, so — matching legacy's
   *     `OKToRemoveConditions` (`:15793`) — it is confirmed first (default Cancel); Cancel leaves the box
   *     unchecked and the conditions intact. Without this the conditions stayed hidden but rode along in
   *     the save payload.
   *
   * Unchecking it re-seeds an empty condition placeholder (legacy `ResetTvwConditions`, `:20949-20950`) so
   * the builder reopens editable and the "at least one condition" save gate is satisfiable.
   *
   * Enforced at the point of change, not at save: at save time the user has lost the context for which of
   * the two settings they meant to keep. */
  public onApplyAlwaysChange(index: number, checked: boolean): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    if (!row) {
      return;
    }

    // Swallow the echo `[value]` emits when we re-sync the box after a commit/revert (and DevExtreme's
    // cell re-render): the model already holds `checked`, so there is nothing to do and re-processing it
    // would re-seed / re-clear conditions or loop.
    if (checked === !!row.get('ApplyAlways')?.value) {
      return;
    }

    if (this.refuseWhileOtherRuleBlocked(index)) {
      this.repaintRuleRow(row);
      return;
    }

    if (!checked) {
      row.get('ApplyAlways')?.setValue(false);
      // Re-seed an empty placeholder (legacy `ResetTvwConditions`'s "<Add New Condition>") so the builder
      // reopens on the When/Then logic block rather than collapsing to the new-rule start state, which
      // would also hide the rule's existing Then action. The placeholder takes the shape of the tree
      // Apply Always cleared — an empty grouping if it was grouped, else a single empty condition. It
      // carries no picked field, so re-checking Apply Always clears it silently.
      this.seedEmptyConditions(row);
      row.markAsDirty();
      this.markRowsChanged();
      // The rule now needs a condition authored, so open the builder in Edit (selecting the row first,
      // mirroring `blockOnInvalidRow`).
      this.selectedIndex = index;
      if (!this.isRowReadOnly(index)) {
        this.builderMode = 'edit';
      }
      this.syncGridSelection();
      this.updateTabValidity();
      this.detectChanges();
      return;
    }

    const action = (row.get('Actions') as FormArray)?.at(0)?.get('Action')?.value;
    if (this.rulesTabService.applyAlwaysConflictsWithAction(checked, action)) {
      this.revertApplyAlways(row);
      this.openMessage('Apply Always', RuleMessages.applyAlwaysVsPreventSave, MessageIcon.warning);
      this.detectChanges();
      return;
    }

    // Deleting a populated condition tree is destructive, so confirm it (legacy `OKToRemoveConditions`).
    if (this.rulesTabService.ruleHasRealConditions(row)) {
      const ruleName = row.get('Name')?.value || '';
      this.subSink.sink = this.openMessage(
        'Apply Always',
        RuleMessages.applyAlwaysDeletesConditions(ruleName),
        MessageIcon.warning,
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]
      )
        .pipe(take(1))
        .subscribe(() => {
          if (this.messageRef?.content?.value === 'OK') {
            this.commitApplyAlwaysOn(row);
          } else {
            this.revertApplyAlways(row);
            this.detectChanges();
          }
        });
      return;
    }

    this.commitApplyAlwaysOn(row);
  }

  /** Commit `Always Apply = on`: set the flag and clear the (now irrelevant) condition tree so it can't
   * ride along on save. */
  private commitApplyAlwaysOn(row: FormGroup): void {
    row.get('ApplyAlways')?.setValue(true);
    const conditions = row.get('RootCondition.Conditions') as FormArray;
    if (conditions?.length) {
      this.clearedTreeWasGroup.set(
        row,
        conditions.controls.some((c) => c.get('Operator')?.value === RuleOperator.Group)
      );
    }
    this.rulesTabService.clearRuleConditions(row);
    row.markAsDirty();
    this.markRowsChanged();
    this.updateTabValidity();
    this.detectChanges();
  }

  /** Unchecking Apply Always: give an empty root one placeholder matching the cleared tree's kind — a
   * group seeded with one empty condition (as `Add grouping` builds it), or a single empty condition. */
  private seedEmptyConditions(row: FormGroup): void {
    const root = row.get('RootCondition') as FormGroup;
    const conditions = root?.get('Conditions') as FormArray;
    if (!conditions || conditions.length) {
      return;
    }
    if (this.clearedTreeWasGroup.get(row)) {
      const logicalOperator = (root.get('LogicalOperator')?.value as string) || undefined;
      const group = this.rulesTabService.buildGroupCondition(0, logicalOperator);
      (group.get('Conditions') as FormArray).push(this.rulesTabService.buildConditionGroup());
      conditions.push(group);
    } else {
      conditions.push(this.rulesTabService.buildConditionGroup());
    }
  }

  /** Force the checkbox back to unchecked after a veto or a cancelled delete-conditions confirm. The box
   * is unbound (`[value]`) and the user's click already flipped its visual state, but the model never
   * left `false`, so re-setting `false` is a no-op the `[value]` binding won't re-push. Repaint the row so
   * DevExtreme recreates the cell and the fresh `sympl-check-box` initialises unchecked from `[value]`. */
  private revertApplyAlways(row: FormGroup): void {
    row.get('ApplyAlways')?.setValue(false);
    this.markRowsChanged();
    this.repaintRuleRow(row);
  }

  /** Recreate a row's cells so its `[value]`-bound controls (Apply Rule, Active, Always Apply) re-initialise
   * from the model after a refused/cancelled change the user's click had already painted. */
  private repaintRuleRow(row: FormGroup): void {
    // `repaintRows` takes a *rendered*-row index, not a FormArray index — under virtual row rendering the
    // two differ by the grid's row offset (AB#1769602), so resolve it from the row's key.
    const visibleIndex = this.grid?.instance?.getRowIndexByKey?.(this.rowKey(row)) ?? -1;
    if (visibleIndex >= 0) {
      this.grid.instance.repaintRows([visibleIndex]);
    }
  }

  /** Revalidates all rule names on blur so that fixing a duplicate clears the error on both
   * sides, and turns on the inline error surface when one is detected. */
  public onNameBlur(index: number): void {
    let anyChanged = false;
    (this.rulesArray?.controls ?? []).forEach((sibling) => {
      const nameCtrl = (sibling as FormGroup).get('Name');
      const hadError = nameCtrl?.hasError('duplicate');
      nameCtrl?.updateValueAndValidity({ emitEvent: false });
      if (hadError !== nameCtrl?.hasError('duplicate')) {
        anyChanged = true;
      }
    });
    if (anyChanged) {
      this.markRowsChanged();
    }
    this.revealDuplicateNames();
    const row = this.rulesArray?.at(index) as FormGroup;
    // A duplicate name surfaces only as the inline error under the field — no popup.
    if (row?.get('Name')?.hasError('duplicate')) {
      this.blockedRowErrors = true;
    }
    this.updateTabValidity();
    this.detectChanges();
  }

  /** Commits every current duplicate-name error for display (both rows of a pair) and re-arms any `Name`
   * that is no longer a duplicate, so a later re-entry is again held back until focus-out. */
  private revealDuplicateNames(): void {
    (this.rulesArray?.controls ?? []).forEach((row) => {
      const nameCtrl = (row as FormGroup).get('Name');
      if (!nameCtrl) {
        return;
      }
      if (nameCtrl.hasError('duplicate')) {
        this.revealedDuplicateNames.add(nameCtrl);
      } else {
        this.revealedDuplicateNames.delete(nameCtrl);
      }
    });
  }

  /** A `Name` whose only error is a not-yet-committed duplicate — still being typed, not blurred. */
  private isPendingDuplicate(field: AbstractControl): boolean {
    const errors = Object.keys(field?.errors ?? {});
    return errors.length === 1 && errors[0] === 'duplicate' && !this.revealedDuplicateNames.has(field);
  }

  public override hasError(field: AbstractControl): boolean {
    return !this.isPendingDuplicate(field) && super.hasError(field);
  }

  public override validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return this.isPendingDuplicate(field) ? '' : super.validationError(field, fieldLabel);
  }

  // -------------------------------------------------------------------------------------------
  // Validity
  // -------------------------------------------------------------------------------------------

  /** Re-runs the array's validity and clears the blocked-row error surface once everything resolves.
   * `blockedRowErrors` is what makes a lone `required` error render before the user has tried to save
   * (CF-001) — leaving it on after the row validates would keep unrelated messages visible. It is only
   * ever turned ON by an actual block (`blockOnInvalidRow`) or a duplicate-name (`onNameBlur`); this method
   * only turns it OFF once the array is valid. It must NOT set the flag from `invalid` alone, or simply
   * adding a new (still-blank) rule would immediately surface that row's `Rule Name` required error. */
  private updateTabValidity(): void {
    this.updateFormValidity(this.rulesArray);
    const valid = !this.rulesArray?.invalid;
    this.rulesTabService.setTabValid(valid);
    if (valid) {
      this.blockedRowErrors = false;
    }
  }

  private nextCopyName(name: string): string {
    const base = `${name ?? ''} - Copy`.trim();
    const existing = new Set(
      (this.rulesArray?.controls ?? []).map((c) => (((c as FormGroup).get('Name')?.value as string) ?? '').trim())
    );
    if (!existing.has(base)) {
      return base.substring(0, 100);
    }
    let suffix = 2;
    while (existing.has(`${base} ${suffix}`)) {
      suffix++;
    }
    return `${base} ${suffix}`.substring(0, 100);
  }

  private scrollSelectedRowIntoView(): void {
    this.scrollRuleRowIntoView(this.selectedIndex);
  }

  /** Shared blocked-row handling for the add / copy paths: surface the offending row's inline errors,
   * select it, open it in Edit mode so the builder expands, scroll it into view, and focus the first error
   * field in the builder. A "Cannot Save Form" error toast reads "A problem was found" or "Multiple
   * problems found" by the number of inline errors shown.
   *
   * @param fromRowClick The refused grid row-click path: the builder keeps its current mode (a refused swap
   *   only holds the selection, it doesn't open the rule in Edit), focus tries the row's own error cell
   *   before the builder's, and no "Cannot Save Form" toast is raised — nothing is being saved, and the held
   *   highlight plus the inline errors already show why the click was refused. Either way the other surface
   *   is the focus fallback, so a rule whose only error is on the grid row still gets focus. */
  private blockOnInvalidRow(index: number, fromRowClick: boolean = false): void {
    this.blockedRowErrors = true;
    this.revealDuplicateNames();
    this.rulesArray?.at(index)?.markAllAsTouched();
    this.selectedIndex = index;
    if (!fromRowClick && !this.isRowReadOnly(index)) {
      this.builderMode = 'edit';
    }
    this.scrollRuleRowIntoView(index);
    this.syncGridSelection();
    this.detectChanges();
    // After detectChanges: the builder clears its banner when its `rule` input changes.
    if (!fromRowClick) {
      this.ruleBuilder?.showGateBanner();
    }
    // Save / Add / Copy only. Deferred a tick so the builder has rendered the row's inline errors before
    // they are counted; a toast already queued this tick is not queued again.
    if (!fromRowClick && !this.problemsToastQueued) {
      this.problemsToastQueued = true;
      setTimeout(() => {
        this.problemsToastQueued = false;
        showProblemsFoundToast(this.toastService, countInlineErrors(this.elementRef.nativeElement));
      });
    }
    this.focusFirstInvalidField(index, fromRowClick);
  }

  /** Brings a specific rule row into view via the grid's own navigation. Deferred a frame so a
   * just-inserted row is in the grid's data source before it is navigated to. */
  private scrollRuleRowIntoView(index: number): void {
    const row = this.rulesArray?.at(index) as FormGroup;
    if (!row) {
      return;
    }
    setTimeout(() => {
      this.grid?.instance?.navigateToRow(this.rowKey(row));
      this.detectChanges();
    }, 0);
  }

  /** The builder pane's own error fields. `.ng-invalid` *ancestors* are deliberately NOT matched (same as
   * the builder's D-22 scroll): the builder sits under the rule's FormGroup, which is `ng-invalid` while
   * only the grid row's Rule Name is blank, so `.ng-invalid input` matched the first (valid) builder input —
   * the condition's Field name — and stole focus from the Rule Name cell. */
  private static readonly INVALID_SELECTOR =
    'input.form-icon-field-invalid, select.form-icon-field-invalid, ' +
    '.form-icon-field-invalid input:not([type="hidden"]), .form-icon-field-invalid select, ' +
    'input.ng-invalid:not([type="hidden"]), select.ng-invalid';

  /**
   * The grid row's own error cells: `cm-text` stamps `form-icon-field-invalid` on its input and
   * `cm-staticdropdown` on its `sympl-dropdown` host, both only while `hasError()` is true. Deliberately
   * narrower than `INVALID_SELECTOR`: its `.ng-invalid input` branch also matches through the tab's
   * `<form [formGroup]>`, which is `ng-invalid` whenever *any* rule is, so it would match every row's input.
   */
  private static readonly ROW_INVALID_SELECTOR =
    'input.form-icon-field-invalid, .form-icon-field-invalid input:not([type="hidden"])';

  /** Focuses the first invalid field of the blocked rule — in the rule builder pane and/or on the rule's
   * grid row, in the order `rowFirst` picks, falling back to the other when the first has none. Deferred
   * so that the builder has rendered in edit mode, the row has been navigated into the grid's render
   * window, and Angular has applied the error classes before the DOM queries run. */
  private focusFirstInvalidField(index: number, rowFirst: boolean): void {
    setTimeout(() => {
      const inBuilder = (): HTMLElement | null =>
        document.querySelector('.rules-tab-builder')?.querySelector<HTMLElement>(RulesTabComponent.INVALID_SELECTOR) ??
        null;
      const inRow = (): HTMLElement | null => {
        const instance = this.grid?.instance;
        const key = this.rowKey(this.rulesArray?.at(index) as FormGroup);
        const rowIndex = instance && key !== undefined ? instance.getRowIndexByKey(key) : -1;
        const rowElement = rowIndex >= 0 ? (instance.getRowElement(rowIndex)?.[0] as HTMLElement) : undefined;
        return rowElement?.querySelector<HTMLElement>(RulesTabComponent.ROW_INVALID_SELECTOR) ?? null;
      };
      const target = rowFirst ? inRow() ?? inBuilder() : inBuilder() ?? inRow();
      target?.focus();
    }, 150);
  }
}
