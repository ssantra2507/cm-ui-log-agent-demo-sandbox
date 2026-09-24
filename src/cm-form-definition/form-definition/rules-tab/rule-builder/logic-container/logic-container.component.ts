import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { merge, Observable, Subscription } from 'rxjs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { Dictionary, DictTerm, FocusCriteriaDefnCriteria, RuleAction } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { AuthenticationService } from 'src/cm-services/public-api';
import { RuleOption, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { LogicGroupComponent } from '../logic-group/logic-group.component';
import { LogicPillComponent } from '../logic-pill/logic-pill.component';
import { LogicContainerTestIds } from './logic-container.testids';

/**
 * The `If … Then …` shell: the condition tree on top, the single action card below.
 *
 * It exists as its own component so the *rule* concerns (name, mode, save gating, the grid's selection)
 * stay in `RuleBuilderComponent` while the *logic* concerns (what the rule tests and does) live here.
 * Both panes — View and Edit — render this same component with `readOnly` flipped, which is what keeps
 * the two presentations from drifting into different field sets.
 *
 * The action half carries most of legacy's conditional shape: which actions are even offered depends on
 * the rule's event type and its `Apply Always` flag, and the action then decides whether its payload is a
 * field list, a message, or a field + value pair. All three come from `RulesTabService` rather than being
 * re-derived here.
 */
@Component({
  standalone: true,
  selector: 'cm-fd-logic-container',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    TooltipModule,
    CmCoreModule,
    SymplBindingModule,
    SymplFormBindingModule,
    LogicGroupComponent,
    LogicPillComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-container.component.html',
  styleUrls: ['./logic-container.component.scss'],
})
export class LogicContainerComponent implements OnChanges {
  /** The rule row `FormGroup` from `RulesTabService.buildRuleGroup`. */
  @Input() rule: FormGroup;
  @Input() criteria: FocusCriteriaDefnCriteria[] = [];
  @Input() readOnly: boolean = false;

  @Output() treeChanged = new EventEmitter<void>();

  readonly testIds: Readonly<Record<string, string>> = LogicContainerTestIds;

  public actionOptions: RuleOption[] = [];
  public actionFieldOptions: RuleOption[] = [];
  /** The action-field domain wrapped for `cm-dictionarylocal` — legacy `dicActionField.UseLocalDataSource
   * = True` / `DictDataSource = mActionHideVisList`; the "dictionary" is the definition's own criteria. */
  public actionFieldDict: DictLookupAndLookupResults = { Results: { Results: [], ColumnHeaders: ['Name'] } };

  private readonly destroyRef = inject(DestroyRef);
  /** Live subscription to the selected rule's `EventType` / `Apply Always` changes; re-armed whenever the
   * `rule` input swaps to a different row, torn down on the previous rule before re-subscribing. */
  private ruleWatch?: Subscription;

  constructor(
    public rulesTabService: RulesTabService,
    private cdRef: ChangeDetectorRef,
    private authService: AuthenticationService
  ) {}

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.rule || changes?.criteria) {
      this.refreshActionOptions();
      this.refreshActionFieldOptions();
    }
    if (changes?.rule) {
      this.watchEventType();
    }
  }

  /**
   * Keep the Action dropdown's domain in step with the rule's `EventType` (Apply Rule) and `Apply Always`.
   *
   * Both are edited in the *grid*, on the very same rule `FormGroup` this pane already holds — so the
   * `[rule]` input stays reference-equal and Angular's `ngOnChanges` never fires for those edits. Without
   * this, switching Apply Rule to **On Save** left the Action dropdown still offering the On Load/Change
   * actions (Disable, Visible, …) instead of On Save's `Prevent Save` / `Warning`. Subscribing to the two
   * controls' `valueChanges` re-derives `actionOptions` (via `getActionsForEventType`, which withholds
   * `Prevent Save` while Apply Always is on) the moment either changes, and marks for check (OnPush).
   */
  private watchEventType(): void {
    this.ruleWatch?.unsubscribe();
    const streams = [this.rule?.get('EventType')?.valueChanges, this.rule?.get('ApplyAlways')?.valueChanges].filter(
      (s): s is Observable<unknown> => !!s
    );
    if (!streams.length) {
      return;
    }
    this.ruleWatch = merge(...streams)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshActionOptions();
        // A stale action the new event type no longer offers is reset to a legal one by the grid's
        // `onEventTypeChange`; refresh the payload field-domain here so it stays in step with it.
        this.refreshActionFieldOptions();
        this.cdRef.markForCheck();
      });
  }

  /** The `DictTerm` the `Set Value` focus-field picker shows. Legacy holds a Set Value action's target
   * field in `RuleAction.FieldIDs(0)` — a single element, exactly like the field-list actions — not in a
   * `FieldTerm` (`UserFormDefinition.vb:13148-13152`), so this reads the same slot `actionFieldTerm` does. */
  public get setValueFieldTerm(): DictTerm {
    const term = this.fieldIds?.at(0)?.value as DictTerm;
    return term?.OID ? term : { OID: 0, Code: '', Name: '' };
  }

  /** The `DictTerm` the field-list action's picker shows inside its input. A field-list action targets a
   * single field, held as `FieldIDs[0]`, so this is the selected field (or empty). */
  public get actionFieldTerm(): DictTerm {
    const term = this.fieldIds?.at(0)?.value as DictTerm;
    return term?.OID ? term : { OID: 0, Code: '', Name: '' };
  }

  public get rootCondition(): FormGroup {
    return this.rule?.get('RootCondition') as FormGroup;
  }

  public get actionGroup(): FormGroup {
    return (this.rule?.get('Actions') as FormArray)?.at(0) as FormGroup;
  }

  public get eventType(): string {
    return (this.rule?.get('EventType')?.value as string) ?? '';
  }

  public get applyAlways(): boolean {
    return !!this.rule?.get('ApplyAlways')?.value;
  }

  public get selectedAction(): RuleAction {
    return this.actionGroup?.get('Action')?.value as RuleAction;
  }

  /** Whether the Action dropdown is still empty. Legacy's `MandatoryActionValues` requires an Action;
   * the control carries `Validators.required`, but the dropdown surfaced neither invalid styling nor an
   * inline message when blank, so Done was blocked with no cue on the Action field itself. */
  public get actionMissing(): boolean {
    return !this.selectedAction;
  }

  public get isFieldListAction(): boolean {
    return this.rulesTabService.isFieldListAction(this.selectedAction);
  }

  public get isMessageAction(): boolean {
    return this.rulesTabService.isMessageAction(this.selectedAction);
  }

  public get isSetValueAction(): boolean {
    return this.rulesTabService.isSetValueAction(this.selectedAction);
  }

  /** The selected Set Value focus field's response type, resolved from the criteria. */
  public get setValueResponseType(): string {
    const fieldId = Number((this.fieldIds?.at(0)?.value as DictTerm)?.OID) || 0;
    if (!fieldId) {
      return '';
    }
    const row = (this.criteria ?? []).find((c) => c?.FieldID === fieldId);
    return (row?.ResponseValidation?.Name ?? '').toUpperCase();
  }

  /** True when the Set Value focus field has a fixed value list (Checkbox, Yes/No family). */
  public get setValueHasFixedOptions(): boolean {
    return this.rulesTabService.responseTypeHasFixedValueList(this.setValueResponseType);
  }

  /** The fixed dropdown options for the Set Value's value slot (e.g. True/False for Checkbox). */
  public get setValueFixedOptions(): RuleOption[] {
    return this.rulesTabService.getFixedValueOptions(this.setValueResponseType);
  }

  /** True when the Set Value focus field's value is a **local coded list** (RADIO GROUP) — its value
   * picker is a dropdown of the field's own options, not a free-text box (legacy `dicActionValue` with
   * `UseLocalDataSource = True`, `UserFormDefinition.vb:13355-13366`). */
  public get setValueUsesLocalCodedList(): boolean {
    return this.rulesTabService.setValueUsesLocalCodedList(this.setValueResponseType);
  }

  /** The coded options for a local-coded (RADIO GROUP) Set Value field, from the field's own definition
   * (`getCategoricalValueOptions`). Any already-selected coded value is folded in so it always renders. */
  public get setValueCodedOptions(): RuleOption[] {
    const fieldId = Number(this.setValueFieldTerm.OID) || 0;
    const options = fieldId
      ? this.rulesTabService.getCategoricalValueOptions(fieldId, this.criteria) ?? []
      : [];
    const merged = [...options];
    const held = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    const code = held?.Code ? String(held.Code) : '';
    if (code && !merged.some((o) => o.key === code)) {
      merged.push({ key: code, text: held?.Name ?? code });
    }
    return merged;
  }

  /** The local-lookup dictionary `cm-dictionarylocal` binds through for a coded (RADIO GROUP) Set Value —
   * the field's options as a synthetic lookup result, mirroring the condition side's `categoricalValueDict`. */
  public get setValueCodedDict(): DictLookupAndLookupResults {
    const options = this.setValueCodedOptions;
    return {
      Results: {
        Title: '',
        ColumnHeaders: ['Name'],
        NumResults: options.length,
        Results: options.map((o, i) => ({ OID: i + 1, Code: o.key, Name: o.text })),
      },
    };
  }

  /** The `DictTerm` the coded (RADIO GROUP) Set Value dropdown shows — the persisted re-display helper
   * (`FieldTerm`, legacy `UserFormDefinition.vb:13173-13178`) resolved back to its option, carrying the
   * matching synthetic OID (see {@link setValueCodedDict}) so `cm-dictionarylocal` doesn't treat it as blank. */
  public get setValueCodedTerm(): DictTerm {
    const held = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    const code = held?.Code ? String(held.Code) : '';
    if (!code) {
      return { OID: 0, Code: '', Name: '' };
    }
    const i = this.setValueCodedOptions.findIndex((o) => o.key === code);
    return { OID: i >= 0 ? i + 1 : 0, Code: code, Name: held?.Name ?? '' };
  }

  /** True when the Set Value focus field is Multi Select — its value is a live dictionary lookup on the
   * field's own dictionary (legacy `dicActionValue`, `UserFormDefinition.vb:13317-13339`), not a free-text
   * box. Mirrors the condition side's `'dictlookup'` case (`RulesTabService.conditionValueKind`). */
  public get setValueUsesDictLookup(): boolean {
    return this.rulesTabService.setValueUsesDictLookup(this.setValueResponseType);
  }

  /** The Set Value focus field's own dictionary, as a cm-midas-api `Dictionary` VALUE — legacy's
   * `CondObj.Dictionary = dicObj.DictNum`. Resolved off the same `criteria` row {@link setValueResponseType}
   * reads. */
  private get setValueDictionaryValue(): Dictionary | '' {
    const fieldId = Number(this.setValueFieldTerm.OID) || 0;
    if (!fieldId) {
      return '';
    }
    const row = (this.criteria ?? []).find((c) => c?.FieldID === fieldId);
    return (row?.DictionaryNumber as Dictionary) ?? '';
  }

  /** Reverse-maps a `Dictionary` VALUE to a `DictionaryEnum` KEY — `cm-dictionary` resolves its
   * `[dictionary]` input through `DictionaryEnum[key]`, mirroring `LogicBlockComponent.dictionaryEnumKeyFor`. */
  private dictionaryEnumKeyFor(value: Dictionary): string | undefined {
    return Object.keys(DictionaryEnum).find(
      (k) => DictionaryEnum[k as keyof typeof DictionaryEnum] === value
    );
  }

  /** The `DictionaryEnum` KEY the Set Value `cm-dictionary` picker searches. Empty when the field's
   * dictionary isn't resolved yet, so the picker stays inert rather than pointed at a wrong one. */
  public get setValueDictionary(): string {
    const value = this.setValueDictionaryValue;
    if (!value) {
      return '';
    }
    return this.dictionaryEnumKeyFor(value) ?? DictionaryEnum.NotDefinedInEnum;
  }

  /** `DictLookupID` for the Set Value `cm-dictionary` picker when its dictionary isn't a `^MIDIC(0` enum
   * member — the server session id joined to the field's `DictionaryNo`, mirroring
   * `LogicBlockComponent.valueDictLookupID`. */
  public get setValueDictLookupID(): string {
    const value = this.setValueDictionaryValue;
    if (!value || this.dictionaryEnumKeyFor(value)) {
      return '';
    }
    const fieldId = Number(this.setValueFieldTerm.OID) || 0;
    const row = (this.criteria ?? []).find((c) => c?.FieldID === fieldId);
    const no = Number(row?.DictionaryNo) || 0;
    return no ? `${this.authService.getSessionId()}.${no}` : '';
  }

  /** A Set Value Multi Select dictionary pick, written to `DictionaryTerm` (OID + display name, no
   * `Code`) — the same slot legacy's SELECT-family Value save persists, mirroring
   * `LogicBlockComponent.onDictLookupValueChange`. */
  public onSetValueDictLookupChange(term: DictTerm): void {
    const oid = Number(term?.OID) || 0;
    const held = this.actionGroup?.get('DictionaryTerm')?.value as DictTerm;
    // Ignore `cm-dictionary`'s initial `[value]`-bind echo (see `onSetValueFieldChange`): re-entering Edit
    // re-binds the held term, and re-writing it would needlessly dirty the rule.
    if (oid === (Number(held?.OID) || 0) && (term?.Name ?? '') === (held?.Name ?? '')) {
      return;
    }
    this.actionGroup?.get('DictionaryTerm')?.setValue({ OID: oid, Code: '', Name: term?.Name ?? '' });
    this.actionGroup?.get('Value')?.setValue('');
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** The Set Value value shown in the read-only "Then … to …" summary pill. Every type persists the
   * display text in `Value` (legacy `RuleAction.Value`, the slot Cache stores), so read that; a coded
   * (RADIO GROUP) value's `FieldTerm.Name` or a Multi Select dictionary pick's `DictionaryTerm.Name` are
   * equivalent backstops. */
  public get setValueDisplay(): string {
    const value = (this.actionGroup?.get('Value')?.value as string) ?? '';
    return (
      value ||
      ((this.actionGroup?.get('FieldTerm')?.value as DictTerm)?.Name ?? '') ||
      ((this.actionGroup?.get('DictionaryTerm')?.value as DictTerm)?.Name ?? '')
    );
  }

  /** A coded (RADIO GROUP) Set Value pick. Legacy persists it in two slots
   * (`UserFormDefinition.vb:13038-13052`): `Value` = the display text (the value stored in Cache) and
   * `FieldTerm` = `{OID, Name}` the re-display helper read back on load. We also stash the option `Code` on
   * `FieldTerm` so the dropdown re-resolves its option after a save-and-reopen. Ignores `cm-dictionarylocal`'s
   * `[value]`-bind echo of the held code so merely opening a hydrated rule doesn't dirty it. */
  public onSetValueCodedChange(term: DictTerm): void {
    const code = term?.Code ? String(term.Code) : '';
    const held = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    if (code === (held?.Code ? String(held.Code) : '')) {
      return;
    }
    const name = term?.Name ?? '';
    this.actionGroup?.get('FieldTerm')?.setValue({ OID: Number(term?.OID) || 0, Code: code, Name: name });
    this.actionGroup?.get('Value')?.setValue(name);
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  public get fieldIds(): FormArray {
    return this.actionGroup?.get('FieldIDs') as FormArray;
  }

  /** Read-only pills for the action's target fields. */
  public get actionFieldPills(): string[] {
    return ((this.fieldIds?.value ?? []) as DictTerm[]).map((f) => f?.Name).filter((n) => !!n);
  }

  public get actionLabel(): string {
    return this.rulesTabService.getActionLabel(this.selectedAction);
  }

  /** Action change — swap the payload slot and clear the slots that no longer apply.
   *
   * Clearing matters: `Message`, `Value` and `FieldIDs` are all persisted, so a value left behind from a
   * previously-chosen action would still be written on save and would then be read back by legacy
   * against an action that never uses it. */
  public onActionChange(key: string): void {
    // Ignore `sympl-dropdown`'s re-bind echo (see `logic-block.onOperatorChange`): on re-entering Edit the
    // recreated Action dropdown re-emits its value — empty — and writing that back would blank the action.
    // That is doubly visible here: the control reads "undefined" (its `[value]` mirrors the model), and the
    // payload slot below it (Fields / Message / Value) keys off the action, so it collapses and the field
    // row "disappears" after editing a saved rule. `showClear` is off, so a real selection is never empty.
    if (!key || key === this.actionGroup?.get('Action')?.value) {
      return;
    }
    this.actionGroup?.get('Action')?.setValue(key);
    const action = key as RuleAction;
    if (!this.rulesTabService.isMessageAction(action)) {
      this.actionGroup?.get('Message')?.setValue('');
    }
    this.actionGroup?.get('Value')?.setValue('');
    this.actionGroup?.get('FieldTerm')?.setValue(null);
    this.actionGroup?.get('DictionaryTerm')?.setValue(null);
    this.actionGroup?.get('Dictionary')?.setValue(null);
    this.fieldIds?.clear();
    // The action's payload slot (Fields / Message / Focus field / Value) only renders *after* an action is
    // picked, so it must not inherit the touched state stamped on the whole rule by the first blocked Done.
    // Without this reset the newly-revealed payload field showed "A value is mandatory…" the instant the
    // action was selected — before it existed and without the user touching it. Clearing touched here means
    // the payload re-validates only on the next Done (which re-runs `markAllAsTouched`).
    this.actionGroup?.markAsUntouched();
    this.refreshActionFieldOptions();
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** Field-list action's single target field. The picker shows the selection inside its input (no chip
   * row), so a pick replaces `FieldIDs[0]`. Mirrors `onSetValueFieldChange`: `cm-dictionarylocal` emits
   * `changed` when its `[value]` is first bound, so ignore an echo of the field already held. */
  public onActionFieldChange(term: DictTerm): void {
    const oid = Number(term?.OID) || 0;
    if (oid === (Number((this.fieldIds?.at(0)?.value as DictTerm)?.OID) || 0)) {
      return;
    }
    this.fieldIds?.clear();
    if (oid) {
      this.fieldIds?.push(new FormControl<DictTerm>({ OID: oid, Code: '', Name: term?.Name ?? '' }));
    }
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** `Set Value`'s single target field.
   *
   * Legacy persists a Set Value action's target field in `RuleAction.FieldIDs(0)` — one element, exactly
   * like a field-list action (`UserFormDefinition.vb:13016-13017`, load :13148-13152) — not in `FieldTerm`.
   * Writing it into `FieldIDs` here (rather than `FieldTerm`) is what makes it round-trip: `toActionDto`
   * persists `FieldIDs`, so a saved-and-reopened Set Value rule keeps its focus field instead of coming
   * back blank (the legacy-roundtrip "saves in Angular, blank in legacy" silent-data-loss class). */
  public onSetValueFieldChange(term: DictTerm): void {
    const oid = Number(term?.OID) || 0;
    // `cm-dictionarylocal` emits `changed` when its `[value]` is first bound, so ignore an echo of the
    // field already held — otherwise merely opening a hydrated Set Value rule would dirty the form.
    if (oid === (Number((this.fieldIds?.at(0)?.value as DictTerm)?.OID) || 0)) {
      return;
    }
    this.fieldIds?.clear();
    if (oid) {
      this.fieldIds?.push(new FormControl<DictTerm>({ OID: oid, Code: '', Name: term?.Name ?? '' }));
    }
    this.actionGroup?.get('Value')?.setValue('');
    // A Set Value action's coded (RADIO GROUP) value is held in `FieldTerm` (`UserFormDefinition.vb:13048`)
    // — clear it with the value so a value from the previously-picked field can't ride along onto a
    // different field's value slot.
    this.actionGroup?.get('FieldTerm')?.setValue(null);
    this.actionGroup?.get('DictionaryTerm')?.setValue(null);
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** True when a Set Value action has a focus field selected but no value, and its response type is not
   * one legacy exempts from the mandatory-value check (`msAllowBlankSetValue`,
   * `UserFormDefinition.vb:5867`). Drives the inline error beside the Value control (legacy
   * `MandatoryActionValues`), so "value is mandatory" sits next to the field rather than only in the
   * builder's top banner. */
  public get setValueValueMissing(): boolean {
    if (!this.isSetValueAction || !this.setValueFieldTerm.OID) {
      return false;
    }
    const value = ((this.actionGroup?.get('Value')?.value as string) ?? '').toString().trim();
    // A coded (RADIO GROUP) value also carries its coded term in `FieldTerm`; a SELECT value a
    // `DictionaryTerm`. Treat any of them as "has value".
    const fieldTerm = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    const hasDict =
      !!fieldTerm?.Code || !!fieldTerm?.OID || !!(this.actionGroup?.get('DictionaryTerm')?.value as DictTerm)?.OID;
    if (value || hasDict) {
      return false;
    }
    const rt = this.setValueResponseType;
    // A coded (RADIO GROUP) focus field always requires a value (deliberate divergence from legacy's
    // allow-blank exemption — a rule that sets the radio to nothing isn't useful); other allow-blank
    // types keep the legacy exemption.
    return this.rulesTabService.setValueUsesLocalCodedList(rt) || !this.rulesTabService.allowsBlankSetValue(rt);
  }

  /** Recomputed whenever the event type or `Apply Always` changes — see `getActionsForEventType`. */
  public refreshActionOptions(): void {
    this.actionOptions = this.rulesTabService.getActionsForEventType(this.eventType, this.applyAlways);
  }

  private refreshActionFieldOptions(): void {
    this.actionFieldOptions = this.rulesTabService.getActionFieldOptions(this.selectedAction, this.criteria);
    this.actionFieldDict = this.rulesTabService.toLocalFieldDict(this.actionFieldOptions);
  }

}
