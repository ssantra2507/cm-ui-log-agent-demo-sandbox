import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  Input,
  OnInit,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription } from 'rxjs';
import { TableModule } from 'primeng/table';
import { take } from 'rxjs/operators';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { DictFilter, DictTerm, Dictionary, MidasFunctions, SmarTrackRulesQualifyingConditions, SmarTrackVariableType } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { markControlPathsTouched, Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { decodeValues, emptyValueEntry, isDateLike, isLikeRow, modeOfRow, StValueMode } from '../condition-adapter';
import { SmartrackLogicTreeHost } from '../smartrack-logic-tree-host';
import { messageHtml, StConditionMessages } from '../smartrack-condition-builder.messages';
import { SMARTRACK_CONDITION_SOURCE } from '../smartrack-condition-source';
import { StConditionBlockTestIds } from '../smartrack-condition-builder.testids';

const FIELD_CHANGE_OK = 'ok';
const FIELD_CHANGE_CANCEL = 'cancel';

/**
 * One SmarTrack condition (the leaf body `cm-logic-tree` renders through the builder's `leafTemplate`).
 *
 * Module:Field picker → `ConditionNew` (the server decides `ConditionType`, `SetItems`, `ElapsedCombo`,
 * `ConditionDictionary`) → value mode radios → a values grid shaped by the type. Ports the per-condition
 * half of `IndicatorRuleDefn.vb` (`cboFields_Validated` `:2640-2700`, the values grid `:2520-2600`,
 * the elapsed grid, and `rdoValueMode` handling).
 */
/** A sortable column of the selected-values table. */
type ValuesSortField = 'value' | 'code';

@Component({
  standalone: true,
  selector: 'cm-st-condition-block',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './st-condition-block.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./st-condition-block.component.scss'],
})
export class StConditionBlockComponent implements OnInit {
  @Input({ required: true }) node: FormGroup;
  @Input() readOnly: boolean = false;
  @Input() functionCode: MidasFunctions;
  /** A blocked save: show required-style errors that are otherwise held back. */
  @Input() submittedInvalid: boolean = false;
  /** Id suffix (the tree path) so test ids stay unique per condition. */
  @Input() path: string = '';

  readonly testIds = StConditionBlockTestIds;
  readonly messages = StConditionMessages;

  /** Set while `ConditionNew` is in flight for a newly picked field. */
  loading = false;

  /**
   * The `DictionaryEnum` key `cm-dictionary` takes for a `Dictionary` condition's value lookup. The server
   * names the dictionary (legacy `DictionaryValueToEnum(qcond.ConditionDictionary)`, `:4068`); a FileMan
   * number cannot be mapped to a key here (131 is `Payer_31`, not `PhysicianQMNumAssign_131`).
   */
  readonly valueDictionaryKey = signal<string | null>(null);
  /** `loading` while the server names the dictionary, `error` when it names none we can open. */
  readonly dictionaryState = signal<'idle' | 'loading' | 'error'>('idle');

  private readonly dictionaryService = inject(DictionaryService);
  private readonly host = inject(SmartrackLogicTreeHost);
  private readonly source = inject(SMARTRACK_CONDITION_SOURCE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly modalService = inject(BsModalService);
  private fieldRequest: Subscription | null = null;

  ngOnInit(): void {
    this.node
      ?.get('Field')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((term: DictTerm) => this.onFieldChosen(term));
    this.ensureElapsedDraft();
    this.refreshSelectedValues();
    this.restoreValuesSort();
    this.dateDraft.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v) => this.onDateDrafted(v));
    this.node?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshSelectedValues());
    // A loaded definition arrives with its row already set
    this.resolveValueDictionary();
  }

  // -------------------------------------------------------------------------------------------
  // Readers
  // -------------------------------------------------------------------------------------------

  get row(): SmarTrackRulesQualifyingConditions | null {
    return (this.node?.get('Row')?.value as SmarTrackRulesQualifyingConditions) ?? null;
  }

  get mode(): StValueMode {
    return (this.node?.get('ValueMode')?.value as StValueMode) ?? 'has';
  }

  get values(): FormArray<FormGroup> {
    return this.node?.get('Values') as FormArray<FormGroup>;
  }

  /** The Module:Field picker stays editable after a pick (re-picking reloads the condition); it locks only while loading. */
  get fieldLocked(): boolean {
    return this.readOnly || this.loading;
  }

  get isDate(): boolean {
    return !!this.row && isDateLike(this.row);
  }

  get isElapsed(): boolean {
    return !!this.row?.ElapsedCombo;
  }

  get isDictionary(): boolean {
    return this.row?.ConditionType === SmarTrackVariableType.Dictionary;
  }

  get isSet(): boolean {
    return this.row?.ConditionType === SmarTrackVariableType.SetOfCodes;
  }

  /** The values grid shows for Has / Does Not Have, never for Is Not Entered. */
  get showValues(): boolean {
    return !!this.row && this.mode !== 'missing';
  }

  /** Tracking-list dictionaries filter with `SmarTrackDefnFilter` / "6" and hide deactivated terms. */
  get valueDictionaryFilter(): string {
    return this.row?.IsTrackingListCondition ? 'SmarTrackDefnFilter' : 'DefaultValue';
  }

  get valueDictionaryFilterParameter(): string {
    return this.row?.IsTrackingListCondition ? '6' : '';
  }

  /** Rebuilt only when the row changes, so the dropdown is not handed a fresh array every change-detection pass. */
  get modeOptions(): ISymplRadioGroupOption[] {
    const row = this.row;
    if (this.modeOptionsFor !== row || !this.modeOptionsCache) {
      const options: ISymplRadioGroupOption[] = [{ key: 'has', text: 'Has value' }];
      if (row && !isLikeRow(row)) {
        options.push({ key: 'not', text: 'Does not have value' }, { key: 'missing', text: 'Is not entered' });
      }
      this.modeOptionsFor = row;
      this.modeOptionsCache = options;
    }
    return this.modeOptionsCache;
  }

  private modeOptionsFor: SmarTrackRulesQualifyingConditions | null | undefined;
  private modeOptionsCache: ISymplRadioGroupOption[] | null = null;

  /** Dictionary and set-of-codes values are picked in a multi-select lookup and listed, not typed row by row. */
  get usesPicker(): boolean {
    return (
      this.showValues &&
      !this.isElapsed &&
      ((this.isDictionary && !!this.valueDictionaryKey()) || (this.isSet && this.setOptions.length > 0))
    );
  }

  /** Date conditions list their values in the same table; a date picked here is added to it and the box clears. */
  get usesDateList(): boolean {
    return this.showValues && !this.isElapsed && this.isDate;
  }

  /** The table shows for every condition whose values are picked rather than typed row by row. */
  get usesValueTable(): boolean {
    return this.usesPicker || this.usesDateList || (this.showValues && this.isElapsed);
  }

  /** The date being picked, before it joins the table. */
  readonly dateDraft = new FormControl<string>('');

  /** The "N selected" overlay steps aside while the date box is focused, so typing is not drawn over it. */
  dateFocused = false;

  /** Set when a complete `mm/dd/yyyy` was typed but is not a valid date; it stays in the box and does not join the table. */
  dateDraftError = '';

  /** A typed date emits as it is keyed; only a complete, valid `mm/dd/yyyy` joins the table. */
  private onDateDrafted(value: string | null): void {
    this.dateDraftError = '';
    const text = `${value ?? ''}`.trim();
    if (!this.usesDateList || this.readOnly || !/^\d{1,2}\/\d{1,2}\/\d{4}(\s.*)?$/.test(text)) {
      return;
    }
    const date = text.split(/\s/)[0];
    this.dateDraftError = StConditionBlockComponent.dateError(date);
    if (this.dateDraftError) {
      return;
    }
    this.addSelected([{ Name: date } as DictTerm]);
    this.dateDraft.setValue('', { emitEvent: false });
  }

  /**
   * A complete `mm/dd/yyyy` checked as every date field is: a real calendar date in 1800-2699 (legacy `validate.vb`
   * `CheckMinDate` / `MaxMinDateChecks` — dates before 1800 break Cache). The year is always four digits here, so it
   * is read literally: `dateSyntaxValidator` alone would take 0010-0099 as 20xx.
   */
  private static dateError(date: string): string {
    const control = new FormControl(date, { validators: [new CMValidators().dateSyntaxValidator()] });
    if (control.invalid) {
      return `${Utilities.validationError(control, '', true) || 'Invalid date'}`;
    }
    return +date.split('/')[2] < 1800 ? 'Invalid date' : '';
  }

  /**
   * The chosen values, with their index in the `Values` array. Cached and rebuilt only when the form value
   * changes: a getter returning a fresh array each change-detection pass makes `p-table` re-create every row
   * (and its remove button) between mouse-down and mouse-up, so the click is lost.
   */
  selectedValues: Array<{ index: number; text: string; term: DictTerm | null; sortKey: string | number; codeKey: string }> = [];

  /**
   * The values table sort: the column (Value, or Code when shown) and 1 ascending, -1 descending, 0 as entered. It
   * reorders `Values` itself rather than only the table rows, so the chosen order is what is saved and survives the
   * block re-rendering; values added later take their sorted place.
   */
  valuesSortOrder: 0 | 1 | -1 = 0;
  valuesSortField: ValuesSortField = 'value';

  /** The header's `aria-sort` for a values column. */
  valuesAriaSort(field: ValuesSortField): string {
    if (this.valuesSortField !== field || !this.valuesSortOrder) {
      return 'none';
    }
    return this.valuesSortOrder === 1 ? 'ascending' : 'descending';
  }

  /** The header's sort icon for a values column. */
  valuesSortIcon(field: ValuesSortField): string {
    if (this.valuesSortField !== field || !this.valuesSortOrder) {
      return 'si-arrow-up-down';
    }
    return this.valuesSortOrder === 1 ? 'si-arrow-up' : 'si-arrow-down';
  }

  /** The values table shows a Code column only for dictionary values that carry one; a set of codes or free text has none. */
  get showValueCode(): boolean {
    return this.isDictionary && this.selectedValues.some((v) => !!`${v.term?.Code ?? ''}`.trim());
  }

  /** The elapsed draft row: the one being typed into, beside Add value. Completed rows are the table. */
  private get elapsedDraft(): FormGroup | null {
    return (this.values?.controls ?? []).find((entry) => this.host.isDraft(entry)) ?? null;
  }

  isDraftEntry(entry: AbstractControl): boolean {
    return this.host.isDraft(entry);
  }

  /**
   * Gives an elapsed condition its draft row (a restored half-typed one if the pill held it). Run on load, field pick and mode
   * change, never while typing.
   */
  private ensureElapsedDraft(): void {
    if (!this.isElapsed || this.readOnly || !this.values || this.elapsedDraft) {
      return;
    }
    const pending = this.host.takePendingDraft(this.node);
    const last = this.values.length ? this.values.at(this.values.length - 1) : null;
    if (last && this.isEmptyEntry(last)) {
      if (pending) {
        last.patchValue(pending.entry, { emitEvent: false });
        markControlPathsTouched(last, pending.touched);
      }
      this.host.markDraft(last);
      return;
    }
    const draft = this.host.newValueEntry(this.row, pending ? { ...emptyValueEntry(), ...pending.entry } : undefined);
    markControlPathsTouched(draft, pending?.touched);
    this.host.markDraft(draft);
    this.values.push(draft);
  }

  private refreshSelectedValues(): void {
    this.selectedValues = (this.values?.controls ?? [])
      .map((entry, index) => {
        const raw = entry.getRawValue() as { text: string; term: DictTerm | null; attr: string; days: string; hours: string };
        if (this.isElapsed) {
          const days = `${raw.days ?? ''}`.trim();
          const hours = `${raw.hours ?? ''}`.trim();
          const caption =
            this.host.isDraft(entry) || (!days && !hours)
              ? ''
              : [raw.attr ?? '', days ? `${days} Days` : '', hours ? `${hours} Hours` : ''].filter((p) => !!p).join(' ');
          return { index, text: caption, term: null, sortKey: caption.toLowerCase(), codeKey: '' };
        }
        const text = this.isDictionary ? `${raw.term?.Name ?? ''}` : `${raw.text ?? ''}`.trim();
        // Dates sort chronologically, not as `mm/dd/yyyy` strings
        const time = this.isDate ? Date.parse(text) : NaN;
        const codeKey = this.isDictionary ? `${raw.term?.Code ?? ''}`.trim().toLowerCase() : '';
        return { index, text, term: raw.term, sortKey: Number.isNaN(time) ? text.toLowerCase() : time, codeKey };
      })
      .filter((v) => !!v.text);
    if (this.valuesSortOrder) {
      const order = this.valuesSortOrder;
      const field = this.valuesSortField;
      this.selectedValues.sort((a, b) => order * StConditionBlockComponent.compareValues(a, b, field));
    }
  }

  private static compareSortKeys(a: string | number, b: string | number): number {
    return typeof a === 'number' && typeof b === 'number' ? a - b : `${a}`.localeCompare(`${b}`);
  }

  /** Codes compare numerically where they are numbers (`2` before `10`); a tie on Code falls back to the Value. */
  private static compareValues(
    a: { sortKey: string | number; codeKey: string },
    b: { sortKey: string | number; codeKey: string },
    field: ValuesSortField
  ): number {
    if (field === 'code') {
      return (
        a.codeKey.localeCompare(b.codeKey, undefined, { numeric: true }) ||
        StConditionBlockComponent.compareSortKeys(a.sortKey, b.sortKey)
      );
    }
    return StConditionBlockComponent.compareSortKeys(a.sortKey, b.sortKey);
  }

  /**
   * Picks up the sort the values are already stored in, so a re-rendered, reopened or pill-restored block shows the
   * column and direction it was left with (neither is saved, only the order they produced). Value is checked first,
   * so an order both columns agree on shows as the Value sort.
   */
  private restoreValuesSort(): void {
    const byValue = this.sortOrderOfValues('value');
    const byCode = !byValue && this.showValueCode ? this.sortOrderOfValues('code') : 0;
    this.valuesSortField = byCode ? 'code' : 'value';
    this.valuesSortOrder = byCode || byValue;
  }

  /** The direction the values are stored in by `field`; 0 when unsorted or too few values to tell. */
  private sortOrderOfValues(field: ValuesSortField): 0 | 1 | -1 {
    const values = this.selectedValues;
    const steps = values.slice(1).map((v, i) => Math.sign(StConditionBlockComponent.compareValues(values[i], v, field)));
    if (!steps.some((s) => s !== 0)) {
      return 0;
    }
    if (steps.every((s) => s <= 0)) {
      return 1;
    }
    return steps.every((s) => s >= 0) ? -1 : 0;
  }

  /** Code / Value column header: a new column sorts ascending; the sorted one toggles ascending / descending. */
  sortValues(field: ValuesSortField = 'value'): void {
    this.valuesSortOrder = this.valuesSortField === field && this.valuesSortOrder === 1 ? -1 : 1;
    this.valuesSortField = field;
    this.refreshSelectedValues();
    this.applyValuesSort();
  }

  /** Moves the listed values into the displayed order; unlisted entries (the elapsed draft, blanks) stay after them. */
  private applyValuesSort(): void {
    if (!this.valuesSortOrder || this.readOnly || !this.values) {
      return;
    }
    const listed = new Set(this.selectedValues.map((v) => v.index));
    const controls = [
      ...this.selectedValues.map((v) => this.values.at(v.index)),
      ...this.values.controls.filter((_, i) => !listed.has(i)),
    ];
    if (controls.every((control, i) => control === this.values.at(i))) {
      return;
    }
    controls.forEach((control, i) => this.values.setControl(i, control, { emitEvent: false }));
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  /** Joins the listed values, worded as legacy's row captions: Has value matches any of them ("Or"); Does not have value excludes all of them ("Nor"). */
  get valueConnective(): string {
    return this.mode === 'not' ? 'Nor' : 'Or';
  }

  get selectedSummary(): string {
    const count = this.selectedValues.length;
    return count ? `${count} selected` : '';
  }

  /** Opens the multi-select lookup; values already chosen show checked and locked, as in the crosstab sidebar. */
  openValuePicker(): void {
    const row = this.row;
    if (this.readOnly || !row || !this.usesPicker) {
      return;
    }
    const chosen = this.selectedValues;
    const setTerms: DictTerm[] = this.setOptions.map((o, i) => ({ OID: i + 1, Code: '', Name: o.text }));
    const common = {
      // As on every other lookup, the heading is the label of the field being filled: here the condition's Module:Field.
      fieldLabelText: row.Variable?.Name || 'Value',
      selectionMode: 'multiple' as const,
    };
    // A dictionary names itself (the server's `GetFileName`, e.g. "ICD Diagnoses"), as legacy's lookup does; only the local set-of-codes list needs a title.
    const options = this.isSet
      ? {
          ...common,
          title: 'Select values',
          lookuptitle: 'Select values',
          searchSelectors: ['Description'],
          localDataSearch: true,
          showCodeColumn: false,
          data: {
            Title: 'Select values',
            Results: setTerms,
            ColumnHeaders: ['Name'],
            ColumnWidths: [100],
            PageCount: 0,
            NumResults: setTerms.length,
            CurrentPage: 1,
            WorkID: null,
          },
          ignoreList: chosen.map((v) => setTerms.find((t) => t.Name === v.text)).filter((t) => !!t),
        }
      : {
          ...common,
          dictionary: DictionaryEnum[this.valueDictionaryKey() as keyof typeof DictionaryEnum] as unknown as Dictionary,
          filter: this.valueDictionaryFilter as DictFilter,
          filterParameter: this.valueDictionaryFilterParameter,
          functionCode: this.functionCode,
          showDeactivate: !row.IsTrackingListCondition,
          addlParams: { LookupID: row.DictLookupID },
          ignoreList: chosen.map((v) => v.term).filter((t) => !!t),
        };
    const ref = this.modalService.show(
      DictlookupSelectValueComponent,
      Utilities.getModalOptions<DictlookupSelectValueComponent>(options, 'dictionary-lookup-modal', false)
    );
    ref.onHidden?.pipe(take(1)).subscribe(() => {
      if (ref.content?.isClosedByXButton === false) {
        this.addSelected(ref.content.selectedData ?? []);
      }
    });
  }

  /**
   * The summary box only opens the lookup (it is not `readonly`, which `cm-text` styles as disabled): Enter / Space open it,
   * typing and deleting are swallowed, and Tab, Escape and Ctrl/Cmd shortcuts keep their native behaviour.
   */
  onPickerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.openValuePicker();
    } else if (!event.ctrlKey && !event.metaKey && (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete')) {
      event.preventDefault();
    }
  }

  removeSelected(index: number): void {
    if (this.readOnly) {
      return;
    }
    this.values.removeAt(index);
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  get isLike(): boolean {
    return !!this.row && isLikeRow(this.row);
  }

  get setOptions(): Array<{ key: string; text: string }> {
    return (this.row?.SetItems ?? []).map((s) => ({ key: s.ExternalValue ?? '', text: s.ExternalValue ?? '' }));
  }

  /** Text and numeric entry (free text, range, is-like) take exactly one value; only elapsed rows repeat. */
  get isSingleValue(): boolean {
    return !this.isElapsed && !this.isDictionary && !this.isSet && !this.isDate;
  }

  error(control: AbstractControl | null, label: string = ''): string | boolean {
    if (!control || control.valid || control.pending) {
      return '';
    }
    if (!this.submittedInvalid && !control.dirty && !control.touched) {
      return '';
    }
    return Utilities.validationError(control, label, this.submittedInvalid);
  }

  get valueRequired(): boolean {
    return this.host.valueRequired();
  }

  /** Leaf-level problems (D-21 checkbox, missing value) surface after a blocked save. */
  get leafError(): string {
    if (!this.submittedInvalid || !this.row) {
      return '';
    }
    const errors = this.node?.errors;
    if (errors?.checkboxValueRequired) {
      return `${errors.checkboxValueRequired}`;
    }
    return '';
  }

  get fieldError(): string | boolean {
    const field = this.node?.get('Field');
    if (!field || field.valid) {
      return '';
    }
    return this.submittedInvalid ? this.messages.fieldRequired : '';
  }

  // -------------------------------------------------------------------------------------------
  // Mutators
  // -------------------------------------------------------------------------------------------

  /** The Condition dropdown (`cm-staticdropdown`): the detail is the picked option or its key. */
  onConditionChange(event: CustomEvent): void {
    const detail = event?.detail as unknown;
    const key = detail && typeof detail === 'object' ? (detail as { key?: string }).key : detail;
    if (key) {
      this.onModeChange(new CustomEvent<string>('change', { detail: `${key}` }));
    }
  }

  onModeChange(event: CustomEvent<string>): void {
    const mode = (event?.detail as StValueMode) || 'has';
    if (!this.row || this.readOnly || mode === this.mode) {
      return;
    }
    this.node.get('ValueMode')?.setValue(mode);
    if (mode === 'missing') {
      this.values.clear();
    } else if (this.values.length === 0) {
      this.values.push(this.host.newValueEntry(this.row));
      this.ensureElapsedDraft();
    }
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  /** The trailing elapsed draft row, once it has Days or Hours and passes validation. */
  get canAddElapsed(): boolean {
    const draft = this.isElapsed && !this.readOnly ? this.elapsedDraft : null;
    return !!draft && !this.isEmptyEntry(draft) && !draft.invalid && !draft.pending;
  }

  /** Elapsed: "Add value" moves the draft row into the table and starts a fresh draft. */
  addElapsed(): void {
    const draft = this.elapsedDraft;
    draft?.get('attr')?.updateValueAndValidity();
    draft?.markAllAsTouched();
    if (!draft || !this.canAddElapsed) {
      return;
    }
    this.host.unmarkDraft(draft);
    const next = this.host.newValueEntry(this.row);
    this.host.markDraft(next);
    this.values.push(next);
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
    this.applyValuesSort();
    this.cd.markForCheck();
  }

  removeValue(index: number): void {
    if (this.readOnly) {
      return;
    }
    this.values.removeAt(index);
    if (this.values.length === 0 && this.showValues) {
      this.values.push(this.host.newValueEntry(this.row));
    }
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  onSetValue(index: number, event: CustomEvent): void {
    const detail = event?.detail as unknown;
    const key = detail && typeof detail === 'object' ? `${(detail as { key?: string }).key ?? ''}` : `${detail ?? ''}`;
    const control = this.values.at(index)?.get('text');
    control?.setValue(key);
    control?.markAsDirty();
    this.node.updateValueAndValidity();
  }

  private addSelected(terms: DictTerm[]): void {
    // The untouched blank row a new condition starts with gives way to the picked values
    for (let i = this.values.length - 1; i >= 0; i--) {
      if (this.isEmptyEntry(this.values.at(i))) {
        this.values.removeAt(i);
      }
    }
    const have = new Set(this.selectedValues.map((v) => v.text.toUpperCase()));
    terms.forEach((t) => {
      const name = `${t?.Name ?? ''}`;
      if (!name || have.has(name.toUpperCase())) {
        return;
      }
      have.add(name.toUpperCase());
      const term = this.isDictionary ? { OID: t.OID ?? 0, Code: `${t.Code ?? ''}`.trim(), Name: name } : null;
      this.values.push(this.host.newValueEntry(this.row, { ...emptyValueEntry(), text: name, term }));
    });
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
    this.applyValuesSort();
    this.cd.markForCheck();
  }

  /** Elapsed: the attribute validator reads its row siblings, so a days/hours edit re-runs it. */
  revalidateRow(index: number): void {
    this.values.at(index)?.get('attr')?.updateValueAndValidity();
  }

  // -------------------------------------------------------------------------------------------
  // Private
  // -------------------------------------------------------------------------------------------

  private onFieldChosen(term: DictTerm): void {
    const oid = term?.OID ?? 0;
    const currentOid = this.row?.Variable?.OID ?? 0;
    // Re-picking the same field is a no-op; a different one (or none) replaces the row and its values.
    if (oid === currentOid || (!(oid > 0) && !this.row)) {
      return;
    }
    if (!this.host.hasValues(this.node)) {
      this.applyField(term);
      return;
    }
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: this.messages.changeFieldTitle,
          message: messageHtml(this.messages.changeField),
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: FIELD_CHANGE_CANCEL, buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'OK', value: FIELD_CHANGE_OK, buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    // CF-008: closing the dialog any way but OK counts as Cancel and puts the previous field back.
    ref.onHidden?.pipe(take(1)).subscribe(() => {
      if (ref.content?.value === FIELD_CHANGE_OK) {
        this.applyField(term);
      } else {
        this.node.get('Field')?.setValue(this.row?.Variable ?? null, { emitEvent: false });
      }
      this.cd.markForCheck();
    });
  }

  private applyField(term: DictTerm): void {
    const oid = term?.OID ?? 0;
    if (!(oid > 0)) {
      this.fieldRequest?.unsubscribe();
      this.loading = false;
      this.node.get('Row')?.setValue(null);
      this.node.get('ValueMode')?.setValue('has');
      this.values.clear();
      this.node.updateValueAndValidity();
      this.node.markAsDirty();
      this.resolveValueDictionary();
      this.cd.markForCheck();
      return;
    }
    this.loading = true;
    this.fieldRequest?.unsubscribe();
    this.fieldRequest = this.source
      .conditionNew(oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (row) => {
          this.loading = false;
          if (!row) {
            return;
          }
          const seeded: SmarTrackRulesQualifyingConditions = {
            ...row,
            Variable: row.Variable && (row.Variable.OID ?? 0) > 0 ? row.Variable : term,
            IsLike: isLikeRow(row),
          };
          this.node.get('Row')?.setValue(seeded);
          this.node.get('ValueMode')?.setValue(modeOfRow(seeded));
          this.values.clear();
          const decoded = decodeValues(seeded);
          if (decoded.length) {
            decoded.forEach((v) => this.values.push(this.host.newValueEntry(seeded, v)));
          } else {
            this.values.push(this.host.newValueEntry(seeded));
          }
          this.ensureElapsedDraft();
          this.node.updateValueAndValidity();
          this.node.markAsDirty();
          this.resolveValueDictionary();
          this.cd.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.node.get('Field')?.setValue(this.row?.Variable ?? null, { emitEvent: false });
          this.cd.markForCheck();
        },
      });
  }

  /** Asks the server which dictionary a `Dictionary` condition's values come from. Never falls back to free text. */
  private resolveValueDictionary(): void {
    const row = this.row;
    this.valueDictionaryKey.set(null);
    if (row?.ConditionType !== SmarTrackVariableType.Dictionary) {
      this.dictionaryState.set('idle');
      return;
    }
    const num = row.ConditionDictionary ?? 0;
    if (!(num > 0)) {
      this.dictionaryState.set('error');
      return;
    }
    this.dictionaryState.set('loading');
    this.dictionaryService
      .getFilemanDictionaryEnum(num)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dictionary) => {
          const key = dictionary ? this.dictionaryKeyByValue.get(`${dictionary}`) ?? null : null;
          this.valueDictionaryKey.set(key);
          this.dictionaryState.set(key ? 'idle' : 'error');
          this.cd.markForCheck();
        },
        error: () => {
          this.dictionaryState.set('error');
          this.cd.markForCheck();
        },
      });
  }

  private readonly dictionaryKeyByValue = new Map<string, string>(
    Object.keys(DictionaryEnum).map((key) => [`${DictionaryEnum[key as keyof typeof DictionaryEnum]}`, key])
  );

  private isEmptyEntry(entry: FormGroup): boolean {
    const raw = entry.getRawValue() as { text: string; term: DictTerm | null; attr: string; days: string; hours: string };
    if (this.isElapsed) {
      return !`${raw.days ?? ''}`.trim() && !`${raw.hours ?? ''}`.trim();
    }
    if (this.isDictionary) {
      return !raw.term || !((raw.term.OID ?? 0) > 0);
    }
    return !`${raw.text ?? ''}`.trim();
  }
}
