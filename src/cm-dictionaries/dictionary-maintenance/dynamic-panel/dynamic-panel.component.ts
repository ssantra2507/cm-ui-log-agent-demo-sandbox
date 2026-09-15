import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, Input, input, NgZone } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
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

  constructor(private cdr: ChangeDetectorRef, private ngZone: NgZone) {}

  /** The Screen C form group, keyed by absolute Fields index (CF-017). */
  @Input() theForm: UntypedFormGroup;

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

  /** validationError surfaces the same message text the rest of the app uses. */
  validationError(control: UntypedFormControl, label: string): string | boolean {
    return Utilities.validationError(control, label, true);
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

  addGridRow(renderField: DictMaintRenderField): void {
    // Pass validators so newly added grid rows get the same date range and field validation as initial rows
    addGridRow(this.arrayFor(renderField), renderField, this.validators);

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
    this.arrayFor(renderField).removeAt(index);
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
}
