import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { EMPTY, merge, Observable, Subject, Subscription } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { Dictionary, DictTerm, FocusCriteriaDefnCriteria, RuleAction } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RuleOption, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { LogicGroupComponent } from '../logic-group/logic-group.component';
import { LogicPillComponent } from '../logic-pill/logic-pill.component';
import { LogicContainerTestIds } from './logic-container.testids';

/**
 * The "nothing picked" term the pickers' `[value]` getters hand back. One shared instance, not a fresh
 * literal per read: `cm-dictionary`'s `value` setter runs on every new reference and resets the input's
 * `valueName` to `null`, so a getter that builds a new empty term each change-detection pass wiped the
 * typed text between keystroke and lookup — the request then went out with no `Input` and the server
 * returned the whole dictionary (the action Value typeahead "not filtering"). Frozen because it is shared.
 */
const EMPTY_TERM: DictTerm = Object.freeze({ OID: 0, Code: '', Name: '' }) as DictTerm;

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
  private readonly formDefinitionService = inject(FormDefinitionService);

  /** Emits the Set Value focus field whose dictionary must come from the server (`0` cancels). Piped
   * through `switchMap` so a re-pick cancels the in-flight request, exactly like the condition side's
   * `fieldPickSubject` (`logic-block.component.ts`). See {@link syncSetValueDictionary}. */
  private readonly setValueDictFetch = new Subject<number>();

  constructor(
    public rulesTabService: RulesTabService,
    private cdRef: ChangeDetectorRef,
    private authService: AuthenticationService
  ) {
    this.setValueDictFetch
      .pipe(
        switchMap((fieldId) => {
          const workId = this.rulesTabService.condDictWorkId();
          if (!fieldId || !workId) {
            return EMPTY;
          }
          return this.formDefinitionService.getUserFormDefnConditionNew(fieldId, workId).pipe(
            map((ruleCondition) => ({ fieldId, dictionary: ruleCondition?.Dictionary ?? null })),
            // A failed fetch leaves the picker inert — never break the stream for the next pick.
            catchError(() => EMPTY)
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ fieldId, dictionary }) => this.applyServerSetValueDictionary(fieldId, dictionary));

    // The `FocusDefnConditions` WorkID is staged asynchronously and is the server call's key, so a rule
    // hydrated before staging lands is re-checked once it does.
    effect(() => {
      this.rulesTabService.condDictWorkId();
      untracked(() => this.syncSetValueDictionary());
    });
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.rule || changes?.criteria) {
      this.refreshActionOptions();
      this.refreshActionFieldOptions();
      this.syncSetValueDictionary();
    }
    if (changes?.rule) {
      this.watchEventType();
      this.actionGroup?.get('Value')?.addValidators(this.numericValueValidator);
    }
  }

  /**
   * Fetch the Set Value focus field's dictionary from the server when the client can't resolve one.
   *
   * The condition side always gets its dictionary corrected by `GetUserFormDefnConditionNew`
   * (`logic-block.component.ts` `applyConditionNewResponse`); the action side only had the criteria row.
   * For a field whose dictionary is held only in `MidicDictionary` (e.g. the FOCUS-SUBCRITERIA default),
   * the row's `DictionaryNumber` is `'None'` and the live Fields-tab row carries no `DictionaryNo`, so the
   * picker was pointed at `NotDefinedInEnum` with no `LookupID` and `dictionarylookup` failed with a server
   * error. The server already resolves `MidicDictionary` → `DictNum` (`FocusController`
   * `BuildUserFormDefnCondDict`), so the same endpoint the condition side uses is the authority here too.
   *
   * Only fires when the client-side resolve is unusable, so a field that already resolves keeps its
   * existing behaviour and makes no extra request. Emits `0` otherwise, cancelling any stale fetch.
   */
  private syncSetValueDictionary(): void {
    const fieldId = Number(this.setValueFieldTerm.OID) || 0;
    const needsServer =
      fieldId > 0 &&
      this.isSetValueAction &&
      this.rulesTabService.setValueUsesDictionaryLookup(this.setValueResponseType) &&
      !this.setValueDictionary;
    this.setValueDictFetch.next(needsServer ? fieldId : 0);
  }

  /** Stamps the server-resolved dictionary onto `RuleAction.Dictionary` — the slot the picker binding and
   * the legacy client both read. Ignored when the user has since moved to another field, or when the server
   * has no usable dictionary either. Written with `emitEvent: false` and without marking the rule dirty:
   * this corrects metadata for the field already chosen, it is not a user edit, so merely opening a rule
   * must not flag unsaved changes. */
  private applyServerSetValueDictionary(fieldId: number, dictionary: Dictionary | null): void {
    if (!dictionary || dictionary === Dictionary.None || fieldId !== (Number(this.setValueFieldTerm.OID) || 0)) {
      return;
    }
    const control = this.actionGroup?.get('Dictionary');
    if (!control || control.value === dictionary) {
      return;
    }
    control.setValue(dictionary, { emitEvent: false });
    this.cdRef.markForCheck();
  }

  /** NUMERIC Set Value can't end in `-` or `.` (onSetValueBeforeInput already limits input to a partial number).
   * A stable reference, so repeated `addValidators` calls on the same control are de-duplicated. */
  private readonly numericValueValidator: ValidatorFn = (c) =>
    this.setValueResponseType === 'NUMERIC' && /[-.]$/.test(c.value) ? { invalidNumber: true } : null;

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
    return term?.OID ? term : EMPTY_TERM;
  }

  /** The `DictTerm` the field-list action's picker shows inside its input. A field-list action targets a
   * single field, held as `FieldIDs[0]`, so this is the selected field (or empty). */
  public get actionFieldTerm(): DictTerm {
    const term = this.fieldIds?.at(0)?.value as DictTerm;
    return term?.OID ? term : EMPTY_TERM;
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

  /** The selected Set Value focus field's response type — from the criteria, or from the Focus
   * application-variable fields the API adds to the action list (see `actionFieldResponseType`). */
  public get setValueResponseType(): string {
    const fieldId = Number((this.fieldIds?.at(0)?.value as DictTerm)?.OID) || 0;
    return this.rulesTabService.actionFieldResponseType(fieldId, this.criteria);
  }

  /** NUMERIC Set Value: reject typed/pasted input that wouldn't leave a valid (partial) number. */
  public onSetValueBeforeInput(event: InputEvent): void {
    const { value, selectionStart, selectionEnd } = event.target as HTMLInputElement;
    const next = value.slice(0, selectionStart) + (event.data ?? '') + value.slice(selectionEnd);
    if (this.setValueResponseType === 'NUMERIC' && !/^-?\d*\.?\d*$/.test(next)) {
      event.preventDefault();
    }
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
    const code = this.heldCodedKey(options);
    if (code && !merged.some((o) => o.key === code)) {
      merged.push({ key: code, text: held?.Code ? held?.Name ?? code : code });
    }
    return merged;
  }

  /** The option key of the held coded (RADIO GROUP) Set Value.
   *
   * `FieldTerm.Code` is set by a pick made in this session, but it is a target-only helper: legacy stores
   * only `Value` in Cache (`UserFormDefinition.vb:13051-13052`) and the GET returns the action with no
   * `FieldTerm` at all — so after a save-and-reopen the code is gone and keying on it alone rendered the
   * dropdown blank. Without a code the held value is resolved from what *does* round-trip: the display text
   * (`FieldTerm.Name`, else `Value`) against the option text, then a legacy `FieldTerm.OID` against the
   * option's `RadioButtonID`. A held text that matches no current option (renamed / removed / deactivated)
   * is returned as-is so it is folded into the list and still shows. */
  private heldCodedKey(options: RuleOption[]): string {
    const held = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    if (held?.Code) {
      return String(held.Code);
    }
    const norm = (s: unknown): string => (s ?? '').toString().trim().toUpperCase();
    const text = ((held?.Name || (this.actionGroup?.get('Value')?.value as string)) ?? '').toString().trim();
    if (text) {
      return options.find((o) => norm(o.text) === norm(text) || norm(o.key) === norm(text))?.key ?? text;
    }
    const oid = Number(held?.OID) || 0;
    return (oid && options.find((o) => !!o.id && Number(o.id) === oid)?.key) || '';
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
    const options = this.setValueCodedOptions;
    const code = this.heldCodedKey(options);
    if (!code) {
      return EMPTY_TERM;
    }
    const i = options.findIndex((o) => o.key === code);
    // A pick made this session carries its own Name; a reloaded value has only the option text to show.
    const name = held?.Code ? held?.Name ?? '' : options[i]?.text ?? code;
    const oid = i >= 0 ? i + 1 : 0;
    // Same reference while the term is unchanged — see `EMPTY_TERM` for why a fresh object per read breaks
    // the picker.
    const cached = this.codedTermCache;
    if (cached?.OID !== oid || cached?.Code !== code || cached?.Name !== name) {
      this.codedTermCache = { OID: oid, Code: code, Name: name };
    }
    return this.codedTermCache;
  }

  /** Memo for {@link setValueCodedTerm}. */
  private codedTermCache?: DictTerm;

  /** True when the Set Value focus field is Multi Select — its value is a live dictionary lookup on the
   * field's own dictionary (legacy `dicActionValue`, `UserFormDefinition.vb:13317-13339`), not a free-text
   * box. Mirrors the condition side's `'dictlookup'` case (`RulesTabService.conditionValueKind`). */
  public get setValueUsesDictLookup(): boolean {
    return this.rulesTabService.setValueUsesDictLookup(this.setValueResponseType);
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

  /** The Set Value value shown in the read-only "Then … to …" summary pill.
   *
   * Which slot holds the display text depends on the target field's type, because legacy writes a
   * different one per type (`WrapUpActionValues`, `UserFormDefinition.vb:13019-13057`): NUMERIC and the
   * Yes/No + Checkbox family use `Value`; RADIO GROUP writes *both* `Value` and the `FieldTerm` re-display
   * helper; and the **SELECT family writes only `DictionaryTerm` and never `Value`** (:13023-13031), so the
   * pill has to read it or a dictionary-valued rule renders blank in View mode. */
  public get setValueDisplay(): string {
    const value = (this.actionGroup?.get('Value')?.value as string) ?? '';
    return (
      value ||
      ((this.actionGroup?.get('DictionaryTerm')?.value as DictTerm)?.Name ?? '') ||
      ((this.actionGroup?.get('FieldTerm')?.value as DictTerm)?.Name ?? '')
    );
  }

  // -------------------------------------------------------------------------------------------------
  // Set Value on a SELECT-family (dictionary-backed) focus field
  //
  // Legacy treats the SELECT family as a first-class case across all four steps, and the target had only
  // a free-text box — so a rule could set a dictionary field to an arbitrary string that the Focus form
  // would never accept, and it was persisted into the wrong slot:
  //
  //  1. domain   `CreateActionHashTables` builds the value domain from the field's **SubCriteria** — the
  //              defined subset of its dictionary the field itself accepts — as a LOCAL data source
  //              (`ValueObj.UseSubCriteriaList = True` / `DictDataSource = sSubCriteriaList`,
  //              `UserFormDefinition.vb:11936-11958`); a field that defines NO SubCriteria falls back to its
  //              own dictionary resolved into `ActionValues.Dictionary` / `.LookupID` (:11897-11932)
  //  2. display  `DisplayActionSetValueControls` shows `dicActionValue` over that local list, or bound to the
  //              resolved dictionary when there is none (:13317-13340)
  //  3. save     `WrapUpActionValues` writes `RuleAction.Dictionary` (always, even when the value is blank)
  //              and `RuleAction.DictionaryTerm = {OID, Name}` (only when picked) — and deliberately does
  //              NOT write `Value` (:13023-13031)
  //  4. load     `LoadActionControls` re-displays from `DictionaryTerm` (:13164-13169)
  //
  // Either way the value is PICKED, never typed: it has to be one the Focus field will accept — the field's
  // SubCriteria subset when it declares one, otherwise any term in the field's dictionary.
  // -------------------------------------------------------------------------------------------------

  /** True when the Set Value target is a dictionary-backed SELECT-family field, so its value is picked from
   * a dictionary rather than typed into a free-text box (step 2 above). */
  public get setValueUsesDictionaryLookup(): boolean {
    return (
      !!this.setValueFieldTerm.OID && this.rulesTabService.setValueUsesDictionaryLookup(this.setValueResponseType)
    );
  }

  /** The target field's SubCriteria terms — the defined subset its value must come from. */
  public get setValueSubCriteriaOptions(): RuleOption[] {
    return this.rulesTabService.getSubCriteriaOptions(Number(this.setValueFieldTerm.OID) || 0, this.criteria);
  }

  /** Legacy's `ActionValues.UseSubCriteriaList` (`UserFormDefinition.vb:11936`): when the field declares
   * SubCriteria the picker is a LOCAL list of exactly those terms, so a rule can't set a value the field
   * itself rejects. With none declared the field is unrestricted and the picker falls back to a live lookup
   * on the field's own dictionary ({@link setValueDictionary}). */
  public get setValueUsesSubCriteriaList(): boolean {
    return this.setValueUsesDictionaryLookup && this.setValueSubCriteriaOptions.length > 0;
  }

  /** The SubCriteria terms wrapped as a synthetic lookup result for `cm-dictionarylocal` — legacy's
   * `dicActionValue.DictDataSource = ValueObj.DictDataSource` (`UserFormDefinition.vb:13328`). The terms
   * carry their real dictionary `OID`s (unlike the RADIO GROUP list, whose options have no OIDs and need
   * synthetic ones), which is what lets the save write a genuine `DictionaryTerm`.
   *
   * The list is named `FieldValues`, not the underlying dictionary: these terms are the Focus field's own
   * declared values, a subset of that dictionary, so naming it after the dictionary would claim the picker
   * offers the whole thing. The lookup modal's subtitle is driven by the matching `lookuptitle` in the
   * template (`Title` is inert while that is set, but kept in step so any other reader reports the same
   * name); with neither, `cm-dictionarylocal` falls back to the generic `'ID Type'`
   * (`dictionarylocal.component.ts:587`). */
  public get setValueSubCriteriaDict(): DictLookupAndLookupResults {
    const options = this.setValueSubCriteriaOptions;
    return {
      Results: {
        Title: 'FieldValues',
        ColumnHeaders: ['Name'],
        NumResults: options.length,
        Results: options.map((o) => ({ OID: Number(o.key) || 0, Code: '', Name: o.text })),
      },
    };
  }

  /** The `DictionaryEnum` KEY the live Set Value picker searches when the field declares no SubCriteria —
   * legacy `dicActionValue.Dictionary = ValueObj.Dictionary` (`UserFormDefinition.vb:13327`). Resolved by the
   * shared owner {@link RulesTabService.resolveFieldDictionary}, the same cascade the condition side's value
   * picker uses. Empty until the field's dictionary resolves, so the picker stays inert rather than pointing
   * at the wrong dictionary. */
  public get setValueDictionary(): string {
    return this.setValueDictBinding.dictionary;
  }

  /** `DictLookupID` for a Set Value picker whose dictionary isn't a `^MIDIC(0` enum member — legacy's
   * `dicActionValue.DictLookupID = ValueObj.LookupID` in the `NotDefinedInEnum` branch
   * (`UserFormDefinition.vb:13332-13334`), built as `SessionID.<DictionaryNo>` at :11921-11931. Empty for
   * an enum dictionary, where legacy sets no LookupID. */
  public get setValueDictLookupID(): string {
    const no = this.setValueDictBinding.dictionaryNo;
    return no ? `${this.authService.getSessionId()}.${no}` : '';
  }

  /** Memo for {@link setValueDictBinding}, keyed on that resolve's own three inputs. */
  private dictBindingCache?: {
    fieldId: number;
    criteria: FocusCriteriaDefnCriteria[];
    persisted: Dictionary | null;
    value: { dictionary: string; dictionaryNo: number };
  };

  /**
   * The field's resolved dictionary binding, shared by both public bindings.
   *
   * Memoized because {@link setValueDictionary} and {@link setValueDictLookupID} are *both* bound in the
   * template and both read this same `{dictionary, dictionaryNo}` pair, while `resolveFieldDictionary` is an
   * O(n) scan of `criteria` — so an un-memoized getter scans twice per change-detection cycle. Sharing one
   * result also means the two bindings can never disagree by pairing a key from one scan with a LookupID
   * from another.
   *
   * The key is the resolve's three inputs by identity, so it re-resolves the moment the focus field, the
   * `criteria` array or the persisted `Dictionary` changes. `criteria` is compared by reference (it arrives
   * as an `@Input()` and is replaced, not mutated in place); a caller that mutated the same array in place
   * would keep the previous result until one of the three changes.
   */
  private get setValueDictBinding(): { dictionary: string; dictionaryNo: number } {
    const fieldId = Number(this.setValueFieldTerm.OID) || 0;
    const persisted = (this.actionGroup?.get('Dictionary')?.value as Dictionary) ?? null;
    const cached = this.dictBindingCache;
    if (cached && cached.fieldId === fieldId && cached.criteria === this.criteria && cached.persisted === persisted) {
      return cached.value;
    }
    // `'None'` is the "no dictionary" member, not a dictionary — let the criteria row (or the server, see
    // `syncSetValueDictionary`) decide instead of letting it win as the persisted value.
    const resolved = this.rulesTabService.resolveFieldDictionary(
      fieldId,
      this.criteria,
      (persisted === Dictionary.None ? null : persisted) as Dictionary
    );
    // `NotDefinedInEnum` is only searchable through its `SessionID.<DictionaryNo>` LookupID; without a
    // number the lookup can only fail server-side, so keep the picker inert until a real dictionary lands.
    const value = resolved.dictionary === DictionaryEnum.NotDefinedInEnum && !resolved.dictionaryNo
      ? { dictionary: '', dictionaryNo: 0 }
      : resolved;
    this.dictBindingCache = { fieldId, criteria: this.criteria, persisted, value };
    return value;
  }

  /** The `DictTerm` the Set Value dictionary picker displays — legacy's load step reads
   * `RuleAction.DictionaryTerm` (`UserFormDefinition.vb:13164-13169`). */
  public get setValueDictTerm(): DictTerm {
    const term = this.actionGroup?.get('DictionaryTerm')?.value as DictTerm;
    return term?.OID ? term : EMPTY_TERM;
  }

  /** A dictionary-backed (SELECT-family) Set Value pick.
   *
   * Legacy persists it as `RuleAction.DictionaryTerm = {OID, Name}` and leaves `Value` alone
   * (`WrapUpActionValues`, `UserFormDefinition.vb:13023-13031`) — the opposite of the RADIO GROUP case
   * next door, which writes `Value` *and* `FieldTerm`. Writing `Value` here instead would round-trip into
   * a slot legacy never reads for this type, so the value would reappear blank in the WinForms client (the
   * legacy-roundtrip silent-data-loss class). `Dictionary` is stamped by
   * {@link onSetValueFieldChange}, not here, because legacy records it from the *field* whether or not a
   * value was ever picked.
   *
   * Clearing is explicit: the picker legitimately clears to nothing (a blank Set Value is allowed for this
   * family, legacy `msAllowBlankSetValue`), so an empty pick writes `null` rather than being ignored.
   * An echo of the term already held is ignored, so merely opening a hydrated rule doesn't dirty it. */
  public onSetValueDictChange(term: DictTerm): void {
    const oid = Number(term?.OID) || 0;
    if (oid === (Number(this.setValueDictTerm.OID) || 0)) {
      return;
    }
    this.actionGroup
      ?.get('DictionaryTerm')
      ?.setValue(oid ? { OID: oid, Code: term?.Code ?? '', Name: term?.Name ?? '' } : null);
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** A coded (RADIO GROUP) Set Value pick. Legacy persists it in two slots
   * (`UserFormDefinition.vb:13038-13052`): `Value` = the display text (the value stored in Cache) and
   * `FieldTerm` = `{OID, Name}` the re-display helper read back on load. We also stash the option `Code` on
   * `FieldTerm` so the dropdown re-resolves its option after a save-and-reopen. Ignores `cm-dictionarylocal`'s
   * `[value]`-bind echo of the held code so merely opening a hydrated rule doesn't dirty it. */
  public onSetValueCodedChange(term: DictTerm): void {
    const code = term?.Code ? String(term.Code) : '';
    // Compare against the *resolved* held option, not the raw `FieldTerm.Code`: a reloaded value has no
    // code (see `heldCodedKey`), so the control's bind echo of it would otherwise read as a new pick and
    // dirty a rule the user merely opened.
    if (code === this.setValueCodedTerm.Code) {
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
    // `RuleAction.Dictionary` belongs to the *field*, not the value: legacy stamps it from the target
    // field's own dictionary whenever the target is a SELECT-family field, and does so unconditionally —
    // before and independently of any value being picked (`WrapUpActionValues`,
    // `UserFormDefinition.vb:13026`, resolved at `CreateActionHashTables`:11915). Setting it here (rather
    // than in the value handler) is what keeps it persisted for the blank-value case legacy explicitly
    // allows. It is cleared for every other response type so a dictionary can't linger from a previous
    // target field.
    this.actionGroup
      ?.get('Dictionary')
      ?.setValue(oid ? this.fieldDictionaryOrNull(oid) : null);
    this.rule?.markAsDirty();
    this.treeChanged.emit();
    this.syncSetValueDictionary();
  }

  /** The field's own dictionary from the criteria row, with the `'None'` member treated as absent so it is
   * never persisted onto `RuleAction.Dictionary` as though it were a real dictionary. */
  private fieldDictionaryOrNull(fieldId: number): Dictionary | null {
    const dictionary = this.rulesTabService.fieldDictionaryValue(fieldId, this.criteria);
    return dictionary === Dictionary.None ? null : dictionary;
  }

  /** Whether a Set Value action's value is mandatory **at all** for the selected focus field — the single
   * owner of that question, read by both the mandatory asterisk on the `Value` label and
   * {@link setValueValueMissing}. The two used to disagree: the label's asterisk was hardcoded while the
   * gate exempted whole response-type families, so the UI promised a rule nothing enforced.
   *
   * Everything a value is *picked* for is mandatory; only `NUMERIC` (free text, where blank is how legacy
   * clears the field) is exempt — see {@link RulesTabService.allowsBlankSetValue}. Before a focus field is
   * picked the value is treated as mandatory: Done is blocked in that state anyway (the focus field is
   * mandatory), so Value shows its asterisk and inline error alongside Focus field's. */
  public get setValueValueRequired(): boolean {
    if (!this.isSetValueAction) {
      return false;
    }
    if (!this.setValueFieldTerm.OID) {
      return true;
    }
    const rt = this.setValueResponseType;
    return this.rulesTabService.setValueUsesLocalCodedList(rt) || !this.rulesTabService.allowsBlankSetValue(rt);
  }

  /** True when a Set Value action's value is mandatory ({@link setValueValueRequired}) but empty. Drives
   * both the invalid highlight on the Value control and the inline error beside it (legacy
   * `MandatoryActionValues`), so "value is mandatory" sits next to the field rather than only in the
   * builder's top banner. `RulesTabService.checkAction` runs the same test as the Done gate, so a Done that
   * blocks always has an inline cue to go with it. */
  /** Message for a control's first error (e.g. the action `Value`'s `invalidCacheCharacters`), same as logic-block. */
  // `string` (not `Utilities.validationError`'s loose `string | boolean`), so a template interpolation can
  // never render a boolean as the text "true" / "false".
  public validationError(field: AbstractControl | null): string {
    const message = field ? Utilities.validationError(field) : '';
    return typeof message === 'string' ? message : '';
  }

  public get setValueValueMissing(): boolean {
    if (!this.setValueValueRequired) {
      return false;
    }
    const value = ((this.actionGroup?.get('Value')?.value as string) ?? '').toString().trim();
    // A coded (RADIO GROUP) value also carries its coded term in `FieldTerm`; a SELECT value a
    // `DictionaryTerm`. Treat any of them as "has value".
    const fieldTerm = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    const hasDict =
      !!fieldTerm?.Code || !!fieldTerm?.OID || !!(this.actionGroup?.get('DictionaryTerm')?.value as DictTerm)?.OID;
    return !value && !hasDict;
  }

  /** Recomputed whenever the event type or `Apply Always` changes — see `getActionsForEventType`. */
  public refreshActionOptions(): void {
    this.actionOptions = this.rulesTabService.getActionsForEventType(this.eventType, this.applyAlways);
  }

  /** The action field picker (Fields / Focus field) lists its options in ascending name order. */
  private refreshActionFieldOptions(): void {
    this.actionFieldOptions = [...this.rulesTabService.getActionFieldOptions(this.selectedAction, this.criteria)].sort(
      (a, b) => (a.text ?? '').localeCompare(b.text ?? '', undefined, { sensitivity: 'base', numeric: true })
    );
    this.actionFieldDict = this.rulesTabService.toLocalFieldDict(this.actionFieldOptions);
  }

}
