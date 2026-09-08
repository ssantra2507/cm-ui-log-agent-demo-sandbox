import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import {
  DictTerm,
  FocusCriteriaDefnCriteria,
  RuleOperator,
  UserFormDefnRuleConditionValue,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { ConditionValueKind, RuleOption, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { LogicPillComponent } from '../logic-pill/logic-pill.component';

/**
 * One **leaf condition** — `<field> <operator> <value>` — in either edit or read-only presentation.
 *
 * The three dropdowns are chained, and the chain is the point: picking a field determines its response
 * type, the response type determines which operators are legal (`getOperatorsForResponseType`), and the
 * operator determines whether a value slot appears at all (`Has Any Value` takes none) and whether it
 * accepts one value or a list. Legacy enforces the same chain across four separate handlers; keeping it
 * in one component is what stops the combinations drifting apart.
 *
 * Read-only rendering is a genuinely different tree, not a disabled form: the View pane shows a prose
 * summary with value pills, which a greyed-out set of dropdowns would not communicate.
 */
@Component({
  standalone: true,
  selector: 'cm-fd-logic-block',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    TooltipModule,
    CmCoreModule,
    SymplBindingModule,
    SymplFormBindingModule,
    LogicPillComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-block.component.html',
  styleUrls: ['./logic-block.component.scss'],
})
export class LogicBlockComponent implements OnChanges {
  /** The condition `FormGroup` built by `RulesTabService.buildConditionGroup`. */
  @Input() condition: FormGroup;
  /** The definition's criteria — the domain for the field dropdown and the response-type lookup. */
  @Input() criteria: FocusCriteriaDefnCriteria[] = [];
  /** `On Load/Change` or `On Save` — narrows the condition-field domain (grid members are excluded on save). */
  @Input() eventType: string = '';
  /** True in the View pane, in inquiry mode, or when the rule hit the D-3(b) system cascade. */
  @Input() readOnly: boolean = false;
  /** Index within the parent's sibling list, for the ids the D-22 scroll-into-view targets. */
  @Input() blockId: string = '';
  /** Read-only only: a leading label ("When") rendered inline at the start of the summary pill row, so the
   * first condition reads "When <field> <op> <value>" inside its own card — matching the prototype's
   * ViewMode, where the label lives inside the box rather than floating above it. Empty for every other
   * condition (the connective for those is rendered above the card by the parent group). */
  @Input() leadingLabel: string = '';

  // Delete / duplicate / group affordances now live on the parent card frame (`cm-fd-logic-group`), so
  // CDK's drag handle resolves within one component — this block emits no lifecycle events of its own.

  /** Legacy's `rbValue` / `rbField` pair, as a two-option radio group. */
  public readonly comparisonOptions: RuleOption[] = [
    { key: 'value', text: 'Value' },
    { key: 'field', text: 'Field' },
  ];

  public fieldOptions: RuleOption[] = [];
  /** The condition/value Field pickers' domain, wrapped for `cm-dictionarylocal`. Legacy's `dicCondField`
   * is a *server* `FocusDefnConditions` lookup, but that lookup is only ever populated after the client
   * stages the `^TPO(...,"COND")` node via `UserFormDefnBuildCondDict` — and no WebAPI endpoint exposes
   * that staging call, so the server lookup returns empty. The definition's own criteria list is the same
   * source legacy stages *from* (its `CreateConditionObj` walks `grdFocus`), and `getConditionFieldOptions`
   * already reproduces legacy's `FocusDefnNotMemberOfGrid` "On Save" filter — so a local dictionary yields
   * the identical field list without the missing round-trip. Mirrors the action Fields picker
   * (`dicActionField.UseLocalDataSource = True`, `logic-container.component.html`). */
  public fieldDict: DictLookupAndLookupResults = { Results: { Results: [], ColumnHeaders: ['Name'] } };
  public operatorOptions: RuleOption[] = [];
  /** Coded value domain for a CATEGORICAL / RADIO-GROUP / SELECT field (empty for other types). */
  public categoricalValueOptions: RuleOption[] = [];
  public responseType: string = '';

  constructor(public rulesTabService: RulesTabService) {}

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.criteria || changes?.eventType || changes?.condition) {
      // The criteria list is still the authoritative domain — it drives the response-type / operator /
      // value chain and the D-3(b) cascade, and it is what a server-picked term is reconciled against.
      this.fieldOptions = this.rulesTabService.getConditionFieldOptions(this.criteria, this.eventType);
      this.fieldDict = this.rulesTabService.toLocalFieldDict(this.fieldOptions);
      this.refreshOperators();
      this.refreshCategoricalOptions();
    }
  }

  /** The `DictTerm` the condition's field picker shows — the persisted `FieldTerm`, or one resolved from
   * `FieldID` when only the id is present (a hydrated rule). */
  public get fieldTerm(): DictTerm {
    const term = this.condition?.get('FieldTerm')?.value as DictTerm;
    if (term?.OID) {
      return term;
    }
    return this.rulesTabService.fieldTermForId(this.condition?.get('FieldID')?.value, this.fieldOptions);
  }

  /** The `DictTerm` a `Comparison = Field` value row shows. */
  public valueFieldTerm(index: number): DictTerm {
    const group = this.valuesArray?.at(index) as FormGroup;
    const term = group?.get('FieldTerm')?.value as DictTerm;
    if (term?.OID) {
      return term;
    }
    return this.rulesTabService.fieldTermForId(group?.get('FieldID')?.value, this.fieldOptions);
  }

  public get valuesArray(): FormArray {
    return this.condition?.get('Values') as FormArray;
  }

  /** The operator's own semantics decide the value slot, so the template asks these rather than
   * re-deriving the operator comparison in three places. */
  public get needsNoValue(): boolean {
    return this.rulesTabService.operatorNeedsNoValue(this.condition?.get('Operator')?.value);
  }

  public get takesList(): boolean {
    return this.rulesTabService.operatorTakesList(this.condition?.get('Operator')?.value);
  }

  public get hasComparisonChoice(): boolean {
    return this.rulesTabService.responseTypeHasComparisonChoice(this.responseType);
  }

  /** Which editor the value slot renders — the target's `PositionConditionControls`. `IsValue === false`
   * (legacy `rbField`) forces the field-comparison editor regardless of response type. */
  public get valueKind(): ConditionValueKind {
    return this.rulesTabService.conditionValueKind(
      this.responseType,
      this.condition?.get('Operator')?.value as RuleOperator,
      this.condition?.get('IsValue')?.value !== false
    );
  }

  /** Field pick → keep `FieldID` and `FieldTerm` in step, then re-derive the operator domain.
   * Both members must move together: `FieldID` is what the D-3(b) system-field cascade and the server
   * join on, `FieldTerm` is what renders — writing only one is how a rule ends up locked-looking with a
   * blank field name, or editable while pointing at a system field. */
  public onFieldChange(term: DictTerm): void {
    // Reconcile the server `FocusDefnConditions` term back to the definition's own `FieldID` (OID match
    // first, then Criteria name) — the operator/value chain and the D-3(b) cascade join on the local
    // FieldID, not the dictionary OID, so a picked term is stored as its reconciled definition FieldID.
    const fieldId = this.resolveCriteriaFieldId(term);
    // `cm-dictionary` emits `changed` when its `[value]` is first bound, so a hydrated condition entering
    // edit mode would otherwise re-run the full field-change cascade against the field it already holds —
    // and `resetValues()` would wipe the values the user is trying to edit. Bail when the (reconciled)
    // field id is unchanged; only a genuine re-pick should reset the operator and value slots.
    if (fieldId === (Number(this.condition.get('FieldID')?.value) || 0)) {
      return;
    }
    this.condition.get('FieldID')?.setValue(fieldId);
    this.condition.get('FieldTerm')?.setValue({ OID: fieldId, Code: '', Name: term?.Name ?? '' });
    this.refreshOperators();
    this.refreshCategoricalOptions();
    // A response-type change can invalidate the selected operator; fall back to the first legal one
    // rather than leaving an operator the new field cannot evaluate.
    const current = this.condition.get('Operator')?.value;
    if (!this.operatorOptions.some((o) => o.key === current)) {
      this.condition.get('Operator')?.setValue(this.operatorOptions[0]?.key ?? RuleOperator.Equal);
    }
    // The value editor kind is a function of the new field's response type; a value carried over from
    // the previous field would be the wrong shape (a typed string against a coded field, say), so clear
    // it rather than persist a value the new editor can't display or the evaluator can't read.
    this.resetValues();
    this.condition.markAsDirty();
  }

  /** `Comparison = Field` value pick — the value slot is another Focus field, so keep `FieldID` and
   * `FieldTerm` in step exactly as the condition field does. */
  public onValueFieldChange(index: number, term: DictTerm): void {
    const fieldId = this.resolveCriteriaFieldId(term);
    const group = this.valuesArray?.at(index) as FormGroup;
    // Ignore the initial `[value]`-bind echo (see `onFieldChange`).
    if (fieldId === (Number(group?.get('FieldID')?.value) || 0)) {
      return;
    }
    group?.get('FieldID')?.setValue(fieldId);
    group?.get('FieldTerm')?.setValue({ OID: fieldId, Code: '', Name: term?.Name ?? '' });
    this.condition.markAsDirty();
  }

  /** Maps a picked `FocusDefnConditions` term to the definition's own criteria `FieldID`. The server
   * dictionary is the *source* of the picklist; every downstream join (response type, operators,
   * categorical values, the D-3(b) system-field cascade, the save payload) keys on the definition
   * `FieldID`, so a term is resolved by matching its OID to a criteria `FieldID` first, then its Name to
   * a criteria `Criteria`, and only falls back to the raw server OID when neither matches. */
  private resolveCriteriaFieldId(term: DictTerm): number {
    const serverId = Number(term?.OID) || 0;
    const name = (term?.Name ?? '').trim().toUpperCase();
    const match =
      (!!serverId && (this.criteria ?? []).find((c) => Number(c?.FieldID) === serverId)) ||
      (!!name && (this.criteria ?? []).find((c) => (c?.Criteria ?? '').trim().toUpperCase() === name));
    return Number((match as FocusCriteriaDefnCriteria)?.FieldID) || serverId;
  }

  /** A coded value pick (CATEGORICAL / RADIO GROUP / SELECT) — writes the `DictionaryTerm` legacy stores,
   * not `UserEntered`. `Code` carries the coded value the evaluator joins on; `Name` is the display. */
  public onDictionaryValueChange(index: number, key: string): void {
    // Ignore `sympl-dropdown`'s re-bind echo (see `onOperatorChange`): an empty echo on re-entering Edit
    // would blank the persisted coded value. `showClear` is off, so a real pick is never empty.
    if (!key || key === this.dictionaryValueKey(index)) {
      return;
    }
    const option = this.categoricalValueOptions.find((o) => o.key === key);
    const group = this.valuesArray?.at(index) as FormGroup;
    group?.get('DictionaryTerm')?.setValue({ OID: 0, Code: key, Name: option?.text ?? key });
    group?.get('UserEntered')?.setValue('');
    this.condition.markAsDirty();
  }

  /** The currently-selected coded value key for a value row, for the dropdown's `[value]`. */
  public dictionaryValueKey(index: number): string {
    const term = (this.valuesArray?.at(index) as FormGroup)?.get('DictionaryTerm')?.value as DictTerm;
    return term?.Code ? term.Code.toString() : '';
  }

  public onOperatorChange(key: string): void {
    // `sympl-dropdown` re-emits `symplvalue` whenever its `[value]` is re-bound — which happens every time
    // the edit controls are recreated (re-entering Edit after Done rebuilds the `@else` branch). That echo
    // arrives empty, and writing it back would blank the persisted operator; because `[value]` mirrors the
    // model, the control itself then reads "undefined". Ignore an empty echo and a no-op re-selection —
    // `showClear` is off, so a real pick is never empty. Mirrors the initial-bind guards on the field
    // pickers (`onFieldChange`) and the comparison radio (`onComparisonChange`).
    if (!key || key === this.condition.get('Operator')?.value) {
      return;
    }
    this.condition.get('Operator')?.setValue(key);
    // `Has Any/No Value` carries no value; clear the slot so a stale value can't be persisted against
    // an operator that ignores it (and then reappear if the operator changes back).
    if (this.rulesTabService.operatorNeedsNoValue(key as RuleOperator)) {
      this.resetValues();
    }
    // Leaving a list operator collapses the list back to a single value slot.
    if (!this.rulesTabService.operatorTakesList(key as RuleOperator) && this.valuesArray?.length > 1) {
      while (this.valuesArray.length > 1) {
        this.valuesArray.removeAt(this.valuesArray.length - 1);
      }
    }
    this.condition.markAsDirty();
  }

  /** `Comparison` — legacy's `rbValue` / `rbField` pair, persisted as `IsValue`. */
  public onComparisonChange(isValue: boolean): void {
    // `sympl-radio-group` emits `symplvalue` when its `[value]` is first bound — the same initial echo the
    // field pickers guard against in `onFieldChange` / `onSetValueFieldChange`. Without this bail that echo
    // runs `resetValues()` immediately after the value editor rendered, replacing the value group the editor
    // is bound to. With the `@for`'s stable tracking the editor rebinds, but a bail here also stops the
    // spurious dirty/reset — only a genuine Value↔Field switch should clear the value slot.
    if (isValue === (this.condition.get('IsValue')?.value !== false)) {
      return;
    }
    this.condition.get('IsValue')?.setValue(isValue);
    this.resetValues();
    this.condition.markAsDirty();
  }

  public addValue(): void {
    this.valuesArray?.push(this.rulesTabService.buildConditionValueGroup());
    this.condition.markAsDirty();
  }

  public removeValue(index: number): void {
    if (this.valuesArray?.length > 1) {
      this.valuesArray.removeAt(index);
      this.condition.markAsDirty();
    }
  }

  /** Read-only summary text for the operator. */
  public get operatorLabel(): string {
    return this.rulesTabService.getOperatorLabel(this.condition?.get('Operator')?.value as RuleOperator);
  }

  /** Read-only summary pills for the condition's value(s). */
  public get valuePills(): Array<{ text: string; treatment: 'field' | 'value' }> {
    const isValue = this.condition?.get('IsValue')?.value !== false;
    return (this.valuesArray?.controls ?? [])
      .map((c) => (c as FormGroup).getRawValue() as UserFormDefnRuleConditionValue)
      .map((v) => ({
        text: v?.FieldTerm?.Name || v?.DictionaryTerm?.Name || v?.ApplicationVariable?.Name || v?.UserEntered || '',
        treatment: (isValue ? 'value' : 'field') as 'field' | 'value',
      }))
      .filter((p) => !!p.text);
  }

  public get fieldLabel(): string {
    return ((this.condition?.get('FieldTerm')?.value as DictTerm)?.Name as string) || '';
  }

  private refreshOperators(): void {
    const fieldId = this.condition?.get('FieldID')?.value;
    this.responseType =
      (this.criteria ?? []).find((c) => c?.FieldID === fieldId)?.ResponseValidation?.Name ?? '';
    this.operatorOptions = this.rulesTabService.getOperatorsForResponseType(this.responseType);
  }

  private refreshCategoricalOptions(): void {
    const fieldId = this.condition?.get('FieldID')?.value;
    this.categoricalValueOptions = this.rulesTabService.getCategoricalValueOptions(fieldId, this.criteria);
  }

  private resetValues(): void {
    this.valuesArray?.clear();
    this.valuesArray?.push(this.rulesTabService.buildConditionValueGroup());
  }
}
