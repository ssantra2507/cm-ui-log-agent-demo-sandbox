import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  Input,
  input,
  NgZone,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  ReactiveFormsModule,
  StatusChangeEvent,
  TouchedChangeEvent,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  ValueChangeEvent,
} from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import type { ISymplTree } from '@symplr-ux/alloy-components';
import moment from 'moment';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, EMPTY } from 'rxjs';
import { filter, startWith, switchMap, take } from 'rxjs/operators';
import { DictTerm } from 'projects/cm-midas-api';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import {
  addGridRow,
  buildPanelSections,
  DictMaintRenderField,
  isFullRowField,
  StructuredItemKey,
} from '../dictionary-maintenance.model';
import type { PayerGridCellError } from '../payer-grid.validators';

/**
 * `DictionaryEnum` id -> key, built once.
 *
 * Several keys share one id (`Actions` and `Action` are both `Action_189`), and either resolves back to
 * the same id, so the first one wins rather than the map trying to pick a winner.
 */
const DICTIONARY_KEY_BY_ID: Map<string, string> = Object.keys(DictionaryEnum).reduce((map, key) => {
  const id = String(DictionaryEnum[key]);
  return map.has(id) ? map : map.set(id, key);
}, new Map<string, string>());

/** PrivacyProfile's two min-chars fields, gated by the "Lookup By Name" checkbox (`isNameLookupMinCharsLocked`). */
const NAME_LOOKUP_MIN_CHARS_KEYS = ['MinCharsForLastnameLookup', 'MinCharsForFirstnameLookup'];

/**
 * The Dictionary Maintenance dynamic field panel — legacy `pnlFields` (DictMaintenance.vb), a
 * 640x394 scrollable panel built at runtime from the server's BaseField array.
 *
 * This renderer is deliberately **local to this feature** rather than an extraction of
 * `src/cm-form-definition/.../form-definition.component.ts` or the Formly User-Fields builder: the
 * two existing renderers carry their own screen contracts, and promoting either into `cm-core` is a
 * separate, explicitly-confirmed decision.
 *
 * It renders presentation only. The form group, the control keys, the value round trip and the save
 * payload all belong to the parent, so there is exactly one place that knows how a value gets back
 * into `Fields[index]`.
 */
@Component({
  selector: 'cm-dict-maint-dynamic-panel',
  templateUrl: './dynamic-panel.component.html',
  styleUrls: ['./dynamic-panel.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicPanelComponent {
  private readonly validators = inject(CMValidators);
  private readonly modalService = inject(BsModalService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly theForm$ = new BehaviorSubject<UntypedFormGroup | null>(null);

  /** Bumped on every value/status change of the form (and when the form itself is swapped). */
  private readonly formRevision = signal(0);

  constructor(private cdr: ChangeDetectorRef, private ngZone: NgZone) {
    // `OnPush`: the parent's own Save calls `markAllAsTouched()` on this form, which changes nothing this
    // component's inputs see — so touched-gated cell errors would stay hidden until some other check.
    this.theForm$
      .pipe(
        switchMap((form) => form?.events ?? EMPTY),
        filter((event) => event instanceof TouchedChangeEvent),
        takeUntilDestroyed()
      )
      .subscribe(() => this.cdr.markForCheck());
    // A lookup modal writes its pick outside this component's own DOM events, and the grids' Add buttons
    // have to re-evaluate when it does — via `formRevision` -> `blockedGridAdds`, so the view is only
    // dirtied when an Add actually flips, not on every keystroke.
    this.theForm$
      .pipe(
        switchMap((form) =>
          (form?.events ?? EMPTY).pipe(
            filter((event) => event instanceof ValueChangeEvent || event instanceof StatusChangeEvent),
            startWith(null)
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(() => this.formRevision.update((n) => n + 1));
  }

  /** The Screen C form group, keyed by absolute Fields index (CF-017). */
  @Input()
  set theForm(form: UntypedFormGroup) {
    this.theForm$.next(form ?? null);
  }
  get theForm(): UntypedFormGroup {
    return this.theForm$.value;
  }

  /**
   * The dynamic slice of DictMaint.Fields, already described.
   *
   * A signal input so `sections` can be a `computed()`: the split is pure, and recomputing it on every
   * change-detection pass would hand the template a new section array — and so new `fields` arrays —
   * each time, which under `OnPush` is the one thing worth avoiding here.
   */
  readonly renderFields = input<DictMaintRenderField[]>([]);

  /**
   * The same fields, split on whatever `Tab`/`Group` dividers the payload carries.
   *
   * Derived rather than an input of its own: the parent already owns the descriptor list, and a second
   * input would let the two drift apart. No payload sends dividers today, so this is one unlabelled
   * block in practice — the split is here so a divider renders as a heading rather than as an
   * unsupported field the day the WebAPI starts sending them.
   */
  readonly sections = computed(() => buildPanelSections(this.renderFields()));

  /**
   * Keys of the `'grid'` fields whose Add is blocked (`cannotAddGridRow`), for the template's `[disabled]`.
   * Memoised on `formRevision` + `renderFields` so the form walk runs once per form change rather than
   * once per grid per change-detection pass; `equal` keeps an unchanged result from re-rendering the view.
   */
  readonly blockedGridAdds = computed(
    () => {
      this.formRevision();
      return new Set(
        this.renderFields()
          .filter((rf) => rf.kind === 'grid' && this.cannotAddGridRow(rf))
          .map((rf) => rf.key)
      );
    },
    { equal: (a, b) => a.size === b.size && [...a].every((key) => b.has(key)) }
  );

  /** Read-only mode, from the payload's ReadOnly/LockID rather than from a second function code. */
  @Input() isInquiry: boolean = false;

  /**
   * Secured state per comment field, keyed by absolute Fields index, and whether this user holds the
   * 'ESCM' override (CF-006). The map is per field because the secure-comment id is derived from that
   * field's own `SQLTableOrView.SQLColumn` — two comment fields on one term can differ.
   */
  @Input() secureFields: Record<number, boolean> = {};
  @Input() commentOverride: boolean = false;

  /**
   * How a label sits against its control.
   *
   * `rows` is legacy's own shape and Screen C's: a label column sized to the longest label, with the
   * control beside it. `stacked` puts the label above the control for the Edit Term drawer, where that
   * column is the problem — a 30%-wide panel with a label sized to "Authorization Interface Vendor:"
   * leaves the field itself too narrow to read what has been typed into it. `rows` stays the default
   * so Screen C is unaffected.
   */
  @Input() layout: 'rows' | 'stacked' = 'rows';

  /**
   * Label column width. Legacy sizes the column to the longest label (`LongestLabel`), so the width
   * is data-driven rather than fixed; `ch` keeps it in text units the way the WinForms measure did.
   *
   * `null` when stacked, which removes the inline width rather than overriding it — the stylesheet
   * cannot win against an inline style without `!important`.
   */
  get labelWidth(): string | null {
    if (this.layout === 'stacked') {
      return null;
    }

    const longest = this.renderFields().reduce((max, item) => Math.max(max, item.label?.length ?? 0), 0);
    return `${Math.max(longest, 8)}ch`;
  }

  /**
   * isSecure fails **closed**: an index the parent could not resolve renders as secured rather than
   * as plain text, because a wrong secure-comment id returns `Secured: false` indistinguishably from
   * "not configured" (CF-006).
   */
  isSecure(renderField: DictMaintRenderField): boolean {
    return this.secureFields?.[renderField.index] ?? true;
  }

  /** control resolves one dynamic field's control. */
  control(renderField: DictMaintRenderField): UntypedFormControl {
    return this.theForm?.get(renderField.key) as UntypedFormControl;
  }

  /**
   * multiParentArray is `cm-multitext`'s own `[parentArray]`, for a `'textmulti'` field — see the doc
   * comment on that binding in the template for why: `cm-multitext` always rebuilds from `parentArray`
   * on mount, so the live control's own rows (preserved by a pill switch's park/restore) are used
   * whenever there are any, falling back to the field's original snapshot only for a first load.
   */
  multiParentArray(renderField: DictMaintRenderField): Record<string, unknown>[] {
    const current = this.control(renderField)?.value as Record<string, unknown>[] | undefined;
    return current?.length ? current : renderField.multi?.rows ?? [];
  }

  /** validationError surfaces the same message text the rest of the app uses. */
  validationError(control: UntypedFormControl, label: string): string | boolean {
    return Utilities.validationError(control, label, true);
  }

  /**
   * multiRowError is a `'lookupmulti'` field's own error message — its name column carries the same
   * `noInvalidCacheCharacters` validator every other typed field has (`prepareMultiValue`), but that's a
   * per-*row* control inside the FormArray, so the array's own `.invalid`/`.errors` never reflects it and
   * the generic catch-all below every field's control area never shows anything for it. Kept here rather
   * than inside `cm-dictionarymultr` itself, since that control has no error display of its own and other
   * features rely on that file staying as it is.
   */
  /**
   * getNumericFieldMaxlength returns the appropriate maxlength for numeric fields based on structuredKey.
   * Different dictionaries and fields have different restrictions.
   */
  getNumericFieldMaxlength(renderField: DictMaintRenderField): number | null {
    const structuredKey = renderField.structuredKey ?? '';
    const fieldWidth = renderField.field?.FieldWidth;

    // Agency dict - Bed count fields: TotalBeds, MedicareBeds, PrivateBeds (maxlength 8)
    if (/^(TotalBeds|MedicareBeds|PrivateBeds)$/.test(structuredKey)) {
      return 8;
    }

    // Privacy dict - Minimum Characters fields (maxlength 2)
    if (/^MinCharsFor(Lastname|Firstname)Lookup$/.test(structuredKey)) {
      return 2;
    }

    // Use field width if available, otherwise no restriction
    return fieldWidth || null;
  }

  multiRowError(renderField: DictMaintRenderField): string {
    const nameKey = renderField.multi?.nameKey ?? `${renderField.key}Name`;
    return this.firstInvalidRowError(renderField, nameKey);
  }

  /**
   * textMultiRowError is `multiRowError`'s own counterpart for a `'textmulti'` field: same per-row
   * `noInvalidCacheCharacters` validator, same reason the array's own `.invalid` never surfaces a message
   * on its own (`multiRequired`/`noDuplicateValidator` are the only *array*-level validators the generic
   * catch-all can see). Kept here rather than inside `cm-multitext` itself, for the same reason.
   */
  textMultiRowError(renderField: DictMaintRenderField): string {
    const valueKey = renderField.multi?.valueKey ?? renderField.key;
    return this.firstInvalidRowError(renderField, valueKey);
  }

  private firstInvalidRowError(renderField: DictMaintRenderField, rowKey: string): string {
    const array = this.control(renderField) as unknown as UntypedFormArray;
    for (const row of array?.controls ?? []) {
      const rowControl = row.get(rowKey);
      // `dirty`, not `touched`: typing already marks a control dirty on the first keystroke, while
      // `touched` only flips on blur — the message showing up only after clicking away read as broken.
      if (rowControl?.invalid && rowControl?.dirty) {
        return Utilities.validationError(rowControl) as string;
      }
    }
    return '';
  }

  /**
   * onDropdownChange bridges `cm-staticdropdown`, which is not a ControlValueAccessor: it takes a
   * `value` in and emits the Alloy CustomEvent out, so the control has to be written by hand.
   */
  onDropdownChange(renderField: DictMaintRenderField, event: CustomEvent): void {
    const control = this.control(renderField);
    control?.setValue(event?.detail ?? '');
    control?.markAsDirty();
  }

  /** onGridDropdownChange is `onDropdownChange`'s own counterpart for a `'grid'` row's own dropdown
   * cell — same manual-write bridge, just against that cell's control instead of the field's own. */
  onGridDropdownChange(row: AbstractControl, key: string, event: CustomEvent): void {
    const control = this.gridCellControl(row, key);
    control?.setValue(event?.detail ?? '');
    control?.markAsDirty();
  }

  /**
   * The term set for a lookup field comes from the payload at runtime — never hardcoded (CF-015).
   *
   * What comes back has to be a `DictionaryEnum` **key**, not the id: both dictionary controls resolve
   * the id themselves with `DictionaryEnum[this.dictionary]`, so handing them the id they were going to
   * look up returns undefined and the typeahead silently queries nothing. `BaseField.Dictionary` is the
   * id (`'ServiceRegion_517'`), hence the reverse lookup rather than a cast.
   *
   * `DictionaryName` is only a fallback, and only when it is itself a key: it is a display name on some
   * payloads ('AGENCY') and an enum key on others, and one of those two is not a dictionary.
   */
  dictionaryName(renderField: DictMaintRenderField): string {
    const id = renderField.field?.Dictionary;
    const key = id ? DICTIONARY_KEY_BY_ID.get(String(id)) : undefined;
    if (key) {
      return key;
    }

    const name = renderField.field?.DictionaryName ?? '';
    return name && DictionaryEnum[name] ? name : '';
  }

  /** gridColumnDictionaryName is `dictionaryName`'s own id-to-key reverse lookup, for a `'grid'` column
   * configured with its own dictionary (`StructuredItemKey.lookupDictionary`) rather than the whole
   * field's `BaseField.Dictionary` — Provider's Facility Restrictions has three such columns in one row. */
  gridColumnDictionaryName(itemKey: StructuredItemKey): string {
    return itemKey.lookupDictionary ? DICTIONARY_KEY_BY_ID.get(String(itemKey.lookupDictionary)) ?? '' : '';
  }

  /** gridCellLabel prefers the same human-readable name `gridSummaryHeaders` already gives this column
   * (e.g. "Identifier" instead of the raw `OtherID`) over the raw key every other cell falls back to —
   * so the expanded fields read consistently with the collapsed summary line above them. */
  gridCellLabel(renderField: DictMaintRenderField, itemKey: StructuredItemKey): string {
    const index = renderField.gridSummaryKeys?.indexOf(itemKey.key) ?? -1;
    if (index >= 0) {
      return renderField.gridSummaryHeaders?.[index] ?? itemKey.key;
    }
    return renderField.gridColumnLabels?.[itemKey.key] ?? itemKey.key;
  }

  /**
   * isFullRow decides whether a field spans its block or shares the row with the next one.
   *
   * Only meaningful in the drawer: `rows` layout is one column anyway, so `--wide` changes nothing
   * there and the template can bind it unconditionally.
   */
  isFullRow(renderField: DictMaintRenderField): boolean {
    return isFullRowField(renderField);
  }

  /** arrayFor resolves a `'grid'` field's own FormArray, for its Add/Remove buttons and repeating rows. */
  arrayFor(renderField: DictMaintRenderField): UntypedFormArray {
    return this.theForm?.get(renderField.key) as UntypedFormArray;
  }

  /** gridHeaderTitle is a `gridExpandable` field's own title, with its current row count — "CME (10)",
   * matching the reference design's "Facility Restrictions (2)". `renderField.label` always carries the
   * trailing colon `buildRenderFields` appends to every label, which this doesn't want. */
  gridHeaderTitle(renderField: DictMaintRenderField): string {
    return `${renderField.label.replace(/:\s*$/, '')} (${this.arrayFor(renderField)?.length ?? 0})`;
  }

  /** gridCellControl resolves one `'grid'` row's own control for a given `gridItemKeys` entry. */
  gridCellControl(row: AbstractControl, key: string): UntypedFormControl {
    return row?.get(key) as UntypedFormControl;
  }

  /** gridCellShowsError gates a grid cell's red border on the same condition as its error message —
   * invalid **and** touched — so a freshly added row starts clean. */
  gridCellShowsError(row: AbstractControl, key: string): boolean {
    const control = this.gridCellControl(row, key);
    return !!control?.invalid && !!control.touched;
  }

  /** gridErrorRowIndex — the row a grid's own cross-row error (`PayerGridCellError`) lands on; `null` when
   * the grid has none, or its error isn't tied to a cell. */
  gridErrorRowIndex(renderField: DictMaintRenderField): number | null {
    const rowIndex = (this.control(renderField)?.errors as Partial<PayerGridCellError> | null)?.rowIndex;
    return typeof rowIndex === 'number' ? rowIndex : null;
  }

  /** gridCellGridError — that cross-row error's message, only on the cell it lands on. */
  gridCellGridError(renderField: DictMaintRenderField, rowIndex: number, key: string): string | null {
    const error = this.control(renderField)?.errors as Partial<PayerGridCellError> | null;
    return this.gridErrorRowIndex(renderField) === rowIndex && error?.column === key ? (error.message ?? null) : null;
  }

  /** gridErrorShownOnCell — true while that cell is on screen (its row expanded), so the copy below the grid
   * steps aside; a collapsed row keeps it there, with its header marked. */
  gridErrorShownOnCell(renderField: DictMaintRenderField): boolean {
    const rowIndex = this.gridErrorRowIndex(renderField);
    return rowIndex !== null && (!renderField.gridExpandable || this.expandedGridIndices(renderField).includes(rowIndex));
  }

  /** gridCellFilterParameter — Payer Version Items' own `Version` lookup (`DictionaryVersions`) lists the
   * versions of whichever dictionary the server was last told (legacy `DictionaryVersionsDLUSet`), so it
   * sends its row's own hidden `Dictionary` OID for the Web API to set that first. `null` everywhere else. */
  gridCellFilterParameter(renderField: DictMaintRenderField, row: AbstractControl, itemKey: StructuredItemKey): string | null {
    if (renderField.structuredKey !== 'VersionItems' || itemKey.key !== 'Version') {
      return null;
    }
    const oid = (this.gridCellControl(row, 'Dictionary')?.value as { OID?: number | string } | null)?.OID;
    return oid ? String(oid) : null;
  }

  /** visibleGridItemKeys is `gridItemKeys` minus any `hidden` column (`StructuredItemKey.hidden`) —
   * used for the single-column label-suppression check, so a hidden column doesn't itself count toward
   * "more than one column, so each cell needs its own label". */
  visibleGridItemKeys(renderField: DictMaintRenderField): StructuredItemKey[] {
    return (renderField.gridItemKeys ?? []).filter((itemKey) => !itemKey.hidden);
  }

  /** checklistControl resolves one `'checklist'` item's own boolean control, by its position in
   * `checklistItems` — the FormArray holds plain booleans, one per item, in the same order. */
  checklistControl(renderField: DictMaintRenderField, index: number): UntypedFormControl {
    return this.arrayFor(renderField)?.at(index) as UntypedFormControl;
  }

  /**
   * isNameLookupMinCharsLocked keeps PrivacyProfile's two "Minimum Characters Required for … Name Lookup"
   * boxes disabled on load unless "Patient Lookup -> Lookup By Name" in the Care Management tree loaded
   * checked (`checklistItems`' server snapshot). Otherwise they enable once that checkbox is changed and
   * stay enabled — keyed on the control's own `dirty` flag (set by `applyChecklistLeafState`), not its
   * value, so unchecking it again does not re-disable them.
   */
  isNameLookupMinCharsLocked(renderField: DictMaintRenderField): boolean {
    if (!NAME_LOOKUP_MIN_CHARS_KEYS.includes(renderField.structuredKey ?? '')) {
      return false;
    }
    const checklist = this.renderFields().find((rf) => rf.kind === 'checklist' && this.showChecklistBlockHeading(rf));
    const index =
      checklist?.checklistItems?.findIndex((item) => /patient\s*lookup/i.test(item.group) && /lookup\s*by\s*name/i.test(item.label)) ?? -1;
    if (!checklist || index < 0) {
      return true;
    }
    return !checklist.checklistItems?.[index]?.checked && !this.checklistControl(checklist, index)?.dirty;
  }

  /** checklistBranchLabel strips the "Block List" suffix `DICT_CHECKLIST_FIELD_MAP`'s own label carries
   * (e.g. "Care Management Block List:") down to the tree root name legacy itself shows ("Care
   * Management") — the branch node renders this instead of the raw field label. */
  checklistBranchLabel(renderField: DictMaintRenderField): string {
    return renderField.label.replace(/:\s*$/, '').replace(/\s*block\s*list\s*$/i, '');
  }

  /** showChecklistBlockHeading is true only for the first of PrivacyProfile's two checklist fields —
   * legacy's own "Block the following:" heading sits once above both trees (Care Management, Seeker),
   * not once per field. Matched by label, not `structuredKey`: `injectStructuredChecklists` overwrites
   * that with the shared *target* key (`'SystemSecurity'`, `DICT_CHECKLIST_FIELD_MAP`'s own `targetKey`)
   * once the field becomes a `'checklist'`, so both fields carry the same value there. */
  showChecklistBlockHeading(renderField: DictMaintRenderField): boolean {
    return /care\s*management\s*block\s*list/i.test(renderField.label);
  }

  /**
   * `sympl-tree-list`'s own tri-state parent/child rollup (`toggleParents`/`toggleChildren`/
   * `areAllChildrenSelected` in its source) is exactly legacy's own tree behaviour, so the checklist is
   * built as one three-level `ISymplTree[]` (branch -> group -> item) and handed to that component
   * instead of the hand-rolled checkbox rows this used to render.
   *
   * Cached per `renderField.key`, keyed additionally on the `checklistItems` array's own identity: the
   * component clones `[links]` into its own internal state on load and on every *new* array reference
   * (`linksWatcher`), so handing it a fresh array on every change-detection pass — which a plain method
   * call in the template would — would reset the user's in-progress clicks back to the server's last
   * snapshot after every click. A new `checklistItems` reference only happens when a different term's
   * data has actually loaded, which is exactly when the reset is wanted.
   */
  private readonly checklistTreeCache = new Map<
    string,
    { itemsRef: DictMaintRenderField['checklistItems']; links: ISymplTree[] }
  >();

  checklistTreeLinks(renderField: DictMaintRenderField): ISymplTree[] {
    const cached = this.checklistTreeCache.get(renderField.key);
    if (cached && cached.itemsRef === renderField.checklistItems) {
      return cached.links;
    }
    const links = this.buildChecklistTree(renderField);
    this.checklistTreeCache.set(renderField.key, { itemsRef: renderField.checklistItems, links });
    return links;
  }

  private buildChecklistTree(renderField: DictMaintRenderField): ISymplTree[] {
    const items = renderField.checklistItems ?? [];
    // The live FormArray, not `item.checked`: `checklistItems` is the server's original snapshot and
    // never updated after a click (`onChecklistTreeSelect` only ever writes to the FormArray), and this
    // component itself — the only thing caching this tree — is destroyed and recreated on a pill switch.
    // Without reading the live value back here, returning to the pill would rebuild the tree from
    // whatever was checked when the term first loaded, silently discarding the user's own toggles.
    const liveValues = this.control(renderField)?.value as boolean[] | undefined;
    const groups: ISymplTree[] = [];
    let currentGroupName: string | null = null;
    let currentGroup: ISymplTree | undefined;

    items.forEach((item, index) => {
      if (currentGroup == null || item.group !== currentGroupName) {
        currentGroupName = item.group;
        currentGroup = { key: `${renderField.key}-group-${groups.length}`, name: item.group, isExpanded: true, links: [] };
        groups.push(currentGroup);
      }
      currentGroup.links?.push({
        key: `${renderField.key}-item-${index}`,
        name: item.label,
        isSelected: liveValues?.[index] ?? item.checked,
      });
    });

    // Collapsed by default: the drawer opens with every branch ("Care Management", "Seeker") closed,
    // matching the prototype, rather than dumping every checkbox on screen at once.
    return [{ key: `${renderField.key}-branch`, name: this.checklistBranchLabel(renderField), isExpanded: false, links: groups }];
  }

  /** onChecklistTreeSelect syncs the tree's own leaf selection state — the only state this screen
   * persists, `checklistControl`'s FormArray — back from whichever node's click cascaded down to it.
   * `link` is the clicked node itself: a leaf if a leaf was clicked, or a branch/group whose own
   * `toggleChildren` (inside `sympl-tree-list`) already applied the same new state to every leaf beneath
   * it, so walking down to the leaves here is enough regardless of which level was actually clicked. */
  onChecklistTreeSelect(renderField: DictMaintRenderField, link: ISymplTree): void {
    if (this.isInquiry || renderField.field?.ReadOnly) {
      return;
    }
    this.applyChecklistLeafState(renderField, link);
  }

  private applyChecklistLeafState(renderField: DictMaintRenderField, link: ISymplTree): void {
    if (link.links?.length) {
      link.links.forEach((child) => this.applyChecklistLeafState(renderField, child));
      return;
    }
    const match = /-item-(\d+)$/.exec(link.key);
    if (!match) {
      return;
    }
    const index = Number(match[1]);
    const control = this.checklistControl(renderField, index);
    control?.setValue(!!link.isSelected);
    control?.markAsDirty();

    const item = renderField.checklistItems?.[index];
    if (
      this.showChecklistBlockHeading(renderField) &&
      item &&
      /patient\s*lookup/i.test(item.group) &&
      /lookup\s*by\s*number/i.test(item.label)
    ) {
      this.resetNameLookupMinChars();
    }
  }

  /** resetNameLookupMinChars puts PrivacyProfile's min-chars pair back to legacy's defaults — Last Name 2,
   * First Name 0 — whenever "Patient Lookup -> Lookup By Number" is changed. */
  private resetNameLookupMinChars(): void {
    const defaults: Record<string, string> = { MinCharsForLastnameLookup: '2', MinCharsForFirstnameLookup: '0' };
    this.renderFields()
      .filter((rf) => rf.structuredKey && rf.structuredKey in defaults)
      .forEach((rf) => {
        const control = this.control(rf);
        control?.setValue(defaults[rf.structuredKey as string]);
        control?.markAsDirty();
      });
  }

  /**
   * cannotAddGridRow gates a `'grid'` field's own Add button: no new row while an existing one (or the
   * grid's own cross-row rule) still has an error, so the user finishes the row in front of them first.
   * Payer adds two rules on top — Version Items needs a Versioned Dictionary to belong to (when the
   * screen has that field at all) and every row to have a Version; Base Rate needs every row to have a
   * Facility. A column the grid doesn't carry is never "missing", or one row would lock Add for good.
   *
   * Read from the **live** FormArrays (`arrayFor`), not `gridRows`: that is the server's original
   * snapshot and never reflects a row the user has added, removed or picked into since the term loaded.
   */
  cannotAddGridRow(renderField: DictMaintRenderField): boolean {
    const array = this.arrayFor(renderField);
    if (!array || array.invalid) {
      return true;
    }
    const hasTerm = (value: unknown): boolean => !!(value as { OID?: unknown } | null)?.OID;
    const anyRowMissing = (key: string): boolean =>
      !!renderField.gridItemKeys?.some((k) => k.key === key) &&
      array.controls.some((row) => !hasTerm(this.gridCellControl(row, key)?.value));

    if (renderField.structuredKey === 'VersionItems') {
      const versionedDictField = this.renderFields().find((rf) => rf.structuredKey === 'VersionedDictionaries');
      if (versionedDictField) {
        const versionedDictRows = (this.arrayFor(versionedDictField)?.value as Record<string, unknown>[] | undefined) ?? [];
        if (!versionedDictRows.some((row) => hasTerm(row?.[versionedDictField.key]))) {
          return true;
        }
      }
      return anyRowMissing('Version');
    }
    if (renderField.structuredKey === 'BaseRate') {
      return anyRowMissing('Facility');
    }
    return false;
  }

  addGridRow(renderField: DictMaintRenderField): void {
    if (this.cannotAddGridRow(renderField)) {
      return;
    }
    // Payer's own Base Rate: legacy's Facility lookup allows multi-select on the add row
    // (`AllowMultipleSelectInLookup`) and adds one row per facility picked.
    if (renderField.structuredKey === 'BaseRate') {
      this.addBaseRateRows(renderField);
      return;
    }
    this.appendGridRow(renderField);
  }

  /**
   * addBaseRateRows opens the Facility lookup in multi-select mode — same modal and options
   * `cm-dictionarymultr` opens from its own add row — and appends one row per facility picked. Closing
   * it without picking (Cancel, the X, Esc) adds nothing.
   * Duplicates are allowed: one facility can carry several date ranges.
   */
  private addBaseRateRows(renderField: DictMaintRenderField): void {
    const facilityKey = renderField.gridItemKeys?.find((k) => k.key === 'Facility');
    const dictionaryKey = facilityKey ? this.gridColumnDictionaryName(facilityKey) : '';
    if (!dictionaryKey) {
      this.appendGridRow(renderField);
      return;
    }
    const modalOptions = Utilities.getModalOptions<DictLookupComponent>(
      {
        dictionary: DictionaryEnum[dictionaryKey],
        selectionMode: 'multiple',
        ignoreList: [],
        searchSelectors: ['Code', 'Description'],
        dictSearchBy: 'Description',
        addlParams: {},
        fieldLabelText: 'Facility',
      },
      'dictionary-lookup-modal',
      false
    );
    const modalRef = this.modalService.show(DictLookupComponent, modalOptions);
    modalRef.onHide.pipe(take(1)).subscribe(() => {
      // `selectedData` is only filled by the modal's own Done, so empty means it was dismissed.
      const picked = (modalRef.content?.selectedData ?? []) as DictTerm[];
      if (!picked.length) {
        return;
      }
      picked.forEach((facility) => this.appendGridRow(renderField, { Facility: facility }));
      this.arrayFor(renderField).markAsDirty();
      this.cdr.markForCheck();
    });
  }

  private appendGridRow(renderField: DictMaintRenderField, values?: Record<string, unknown>): void {
    // Pass validators so newly added grid rows get the same date range and field validation as initial rows
    const array = this.arrayFor(renderField);
    addGridRow(array, renderField, this.validators);
    array.markAsDirty();
    if (values) {
      array.at(array.length - 1)?.patchValue(values);
    }

    // Payer Version Items rows need to be assigned to a Versioned Dictionary. Default to the first one —
    // read from `VersionedDictionaries`' own **live** FormArray (`arrayFor`), not `gridRows` (see
    // `cannotAddGridRow`'s own doc comment for why that snapshot is stale): its rows are the native
    // lookupmulti shape, one DictTerm keyed by the field's own control key, not by `'Dictionary'`.
    if (renderField.structuredKey === 'VersionItems') {
      const newRowIndex = this.arrayFor(renderField).length - 1;
      const newRow = this.arrayFor(renderField).at(newRowIndex) as UntypedFormGroup;
      const versionedDictField = this.renderFields().find((rf) => rf.structuredKey === 'VersionedDictionaries');
      const versionedDictRows = versionedDictField
        ? (this.arrayFor(versionedDictField)?.value as Record<string, unknown>[] | undefined)
        : undefined;
      const firstDictEntry = versionedDictField && versionedDictRows?.[0]
        ? versionedDictRows[0][versionedDictField.key]
        : null;
      if (firstDictEntry && newRow) {
        newRow.patchValue({ Dictionary: firstDictEntry }, { emitEvent: false });
      }
    }

    if (renderField.gridExpandable) {
      const newIndex = this.arrayFor(renderField).length - 1;
      const indices = this.expandedGridIndices(renderField);
      // Always expand newly added rows so users can immediately see/fill the input fields
      this.expandedGridRows.set(renderField.key, [...indices, newIndex]);
      // Force change detection and wait for DOM to update before signaling the accordion
      this.cdr.markForCheck();
      this.ngZone.runOutsideAngular(() => {
        setTimeout(() => this.ngZone.run(() => this.cdr.markForCheck()), 50);
      });
    }
  }

  removeGridRow(renderField: DictMaintRenderField, index: number): void {
    const array = this.arrayFor(renderField);
    array.removeAt(index);
    array.markAsDirty();
    if (renderField.gridExpandable) {
      this.expandedGridRows.set(
        renderField.key,
        this.expandedGridIndices(renderField)
          .filter((i) => i !== index)
          .map((i) => (i > index ? i - 1 : i))
      );
    }
  }

  /**
   * onMultiLookupChanged — Payer's Version Items are children of their Versioned Dictionary (the hidden
   * `Dictionary` cell on each row), so once a dictionary is no longer in the Versioned Dictionary list
   * (removed, cut, cleared, or swapped for another) its version rows are removed too rather than left
   * orphaned and saved again. Read from both **live** FormArrays; OIDs compared as strings because a
   * freshly picked term carries a string OID and a loaded one a number (see `normalizeTermRef`).
   */
  onMultiLookupChanged(renderField: DictMaintRenderField): void {
    if (renderField.structuredKey !== 'VersionedDictionaries') {
      return;
    }
    const itemsField = this.renderFields().find((rf) => rf.structuredKey === 'VersionItems');
    const itemsArray = itemsField ? this.arrayFor(itemsField) : null;
    // No live Versioned Dictionary array means nothing to compare against — not "every dictionary was
    // removed" — so bail rather than let an empty `liveOids` wipe every version item.
    const versionedArray = this.arrayFor(renderField);
    if (!itemsField || !itemsArray || !versionedArray) {
      return;
    }
    const hasOid = (oid: unknown): boolean => oid != null && oid !== '';
    // Rows are keyed by the field's own control key — `prepareMultiValue`'s `valueKey` is
    // `renderField.key`, and `cm-dictionarymultr` reads its key from that same template.
    const liveOids = new Set(
      ((versionedArray.value as Record<string, unknown>[] | undefined) ?? [])
        .map((row) => (row?.[renderField.key] as { OID?: unknown } | null)?.OID)
        .filter(hasOid)
        .map(String)
    );
    let removed = false;
    for (let i = itemsArray.length - 1; i >= 0; i--) {
      const oid = (this.gridCellControl(itemsArray.at(i), 'Dictionary')?.value as { OID?: unknown } | null)?.OID;
      if (hasOid(oid) && !liveOids.has(String(oid))) {
        this.removeGridRow(itemsField, i);
        removed = true;
      }
    }
    if (removed) {
      this.cdr.markForCheck();
    }
  }

  /**
   * Which of a `gridExpandable` field's own rows are currently open — presentation-only state, not part
   * of the form: `sympl-accordion`'s `expandedIndex` is the one thing the row-level markup below can't
   * derive from the form value itself.
   */
  private readonly expandedGridRows = new Map<string, number[]>();

  expandedGridIndices(renderField: DictMaintRenderField): number[] {
    return this.expandedGridRows.get(renderField.key) ?? [];
  }

  /**
   * toggleGridRow drives the hand-rolled collapsible header below — `sympl-accordion-item`'s own
   * `header` is a plain string (confirmed against Alloy's own component doc, and empirically: a
   * `slot="header"` div rendered `hidden` in the live DOM), so it can never show a real two-column
   * summary line aligned with `.dict-maint-grid-summary-header`'s own columns above it. The `<button>`
   * below reads `gridSummaryValue` directly instead.
   */
  toggleGridRow(renderField: DictMaintRenderField, index: number): void {
    const indices = this.expandedGridIndices(renderField);
    // Collapsing a row means the user has left it — mark its cells touched so any error it still has
    // shows (under the cell) the next time the row is opened.
    if (indices.includes(index)) {
      this.arrayFor(renderField)?.at(index)?.markAllAsTouched();
    }
    this.expandedGridRows.set(
      renderField.key,
      indices.includes(index) ? indices.filter((i) => i !== index) : [...indices, index]
    );
  }

  /**
   * gridSummaryValue is one column of a `gridExpandable` row's own collapsed summary line — the row
   * still holds every column's control regardless of whether it's currently rendered (collapsed just
   * means the body isn't in the DOM, not that the FormGroup lost its controls), so this reads live. A
   * lookup column's control holds the whole term (see `StructuredItemKey.lookupDictionary`), so only
   * `.Name` is read from it; every other column is read as typed.
   */
  gridSummaryValue(renderField: DictMaintRenderField, row: AbstractControl, key: string): string {
    const itemKey = renderField.gridItemKeys?.find((k) => k.key === key);
    const value = this.gridCellControl(row, key)?.value;
    return itemKey?.lookupDictionary ? ((value as { Name?: string })?.Name ?? '') : String(value ?? '');
  }

  /** rowErrors returns group-level validation errors for a grid row (e.g., date range validation). */
  rowErrors(row: AbstractControl): string | null {
    if (!row.errors) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const error = (row.errors as any).dateRangeInvalid;
    return typeof error === 'string' ? error : null;
  }

  /** isEndDateKey singles out the End Date column so `rowErrors`' own start/end range message renders
   * next to the two fields it's actually about, rather than detached at the row's bottom. */
  isEndDateKey(itemKey: StructuredItemKey): boolean {
    return /end\s*date/i.test(itemKey.key);
  }

  /**
   * Legacy `chkDisplayCurrent` ("Display Current Base Rates", DictMaintPayer.vb): presentation-only, like
   * `expandedGridRows` — never part of the form or the save, and unchecked whenever the panel is built.
   */
  private readonly displayCurrentControls = new Map<string, UntypedFormControl>();

  /** displayCurrentControl is the checkbox's own standalone control — deliberately not added to `theForm`. */
  displayCurrentControl(renderField: DictMaintRenderField): UntypedFormControl {
    let control = this.displayCurrentControls.get(renderField.key);
    if (!control) {
      control = new UntypedFormControl(false);
      // Created lazily from the template, outside an injection context — hence the captured `DestroyRef`.
      control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cdr.markForCheck());
      this.displayCurrentControls.set(renderField.key, control);
    }
    return control;
  }

  isDisplayCurrent(renderField: DictMaintRenderField): boolean {
    return !!this.displayCurrentControls.get(renderField.key)?.value;
  }

  /**
   * isGridRowHidden — with Display Current on, a row whose End Date has already passed is hidden (legacy:
   * `EndDate < Now`). The row stays in the FormArray, so it is still validated and saved. Legacy unchecks
   * the box before every save so a bad row is never hidden behind it; here the filter is simply ignored
   * while the grid is invalid, so whichever row an error is about is always on screen.
   */
  isGridRowHidden(renderField: DictMaintRenderField, row: AbstractControl): boolean {
    if (!this.isDisplayCurrent(renderField) || this.arrayFor(renderField)?.invalid) {
      return false;
    }
    const endKey = renderField.gridItemKeys?.find((k) => /end\s*date/i.test(k.key))?.key;
    const end = endKey ? String(this.gridCellControl(row, endKey)?.value ?? '').trim() : '';
    if (!end) {
      return false;
    }
    const endDate = moment(end, ['MM/DD/YYYY', 'M/D/YYYY', 'YYYY-MM-DD', moment.ISO_8601], true);
    return endDate.isValid() && endDate.isBefore(moment());
  }

  /**
   * onGridDateChange — legacy `grdVersionData_AfterColUpdate` (DictMaintPayer.vb): entering a Start Date
   * on a version that isn't the first fills the previous version's blank End Date with the day before. The
   * "previous version" is the previous row of the same hidden `Dictionary` — legacy shows one versioned
   * dictionary at a time; here they share one grid. Only user edits count (`dirty`), so loading a term
   * never rewrites its data.
   */
  onGridDateChange(renderField: DictMaintRenderField, index: number, itemKey: StructuredItemKey): void {
    if (renderField.structuredKey !== 'VersionItems' || !/start\s*date/i.test(itemKey.key)) {
      return;
    }
    const array = this.arrayFor(renderField);
    const row = array?.at(index);
    const startControl = row ? this.gridCellControl(row, itemKey.key) : null;
    if (!startControl?.dirty) {
      return;
    }
    const start = moment(String(startControl.value ?? '').trim(), ['MM/DD/YYYY', 'M/D/YYYY'], true);
    if (!start.isValid()) {
      return;
    }
    const dictionaryOf = (control: AbstractControl): unknown =>
      (this.gridCellControl(control, 'Dictionary')?.value as { OID?: unknown } | null)?.OID;
    const dictionary = dictionaryOf(row);
    for (let i = index - 1; i >= 0; i--) {
      const previous = array.at(i);
      if (dictionaryOf(previous) !== dictionary) {
        continue;
      }
      const endControl = this.gridCellControl(previous, 'EndDate');
      if (endControl && !String(endControl.value ?? '').trim()) {
        endControl.setValue(start.clone().subtract(1, 'day').format('MM/DD/YYYY'));
        endControl.markAsDirty();
        this.cdr.markForCheck();
      }
      return;
    }
  }
}
