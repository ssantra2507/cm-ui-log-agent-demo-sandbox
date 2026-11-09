import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  Input,
  OnChanges,
  Signal,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Observable, of, Subject } from 'rxjs';
import { map, switchMap, take } from 'rxjs/operators';
import {
  Dictionary,
  DictTerm,
  FocusCriteriaDefnCriteria,
  MidasFunctions,
  RuleOperator,
  UserFormDefnRuleConditionValue,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import {
  ConditionValueKind,
  RULE_EVENT_ON_LOAD_CHANGE,
  RULE_EVENT_ON_SAVE,
  RuleMessages,
  RuleOption,
  RulesTabService,
} from 'src/cm-services/core/rules-tab.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { LogicPillComponent } from '../logic-pill/logic-pill.component';
import { LogicBlockTestIds } from './logic-block.testids';

/** Condition field OIDs above this are Database Appvar fields (`^MIDIC(2044)` LFN + 50000) — legacy's
 * `If dicCondField.OID > 49999` (`UserFormDefinition.vb:22396`). */
const CONDITION_APPVAR_MIN_OID = 49999;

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
  providers: [CMValidators],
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

  /** The local condition-field domain — the definition's criteria plus the async DB appvar fields — used
   * only to *reconcile* a picked server term back to its definition `FieldID` and to resolve the response
   * type / operator / categorical-value chain. The Field-name picker itself is a SERVER
   * `FocusDefnConditions` lookup (see the template), so this list no longer feeds a control. */
  public fieldOptions: RuleOption[] = [];
  /** The domain for a `Comparison = Field` value picker. Legacy's `dicCondValueField` offers the
   * definition's criteria plus the underlying database comparison fields, **filtered to the selected
   * field's compatible response-type group** (Rules spec "Response Type for Field", via
   * `getTypedComparisonFieldOptions`) and excluding the condition's own field — a date compares only
   * against date fields, a numeric against numeric fields, etc. Empty for a response type that offers
   * no field comparison. */
  public valueFieldOptions: RuleOption[] = [];
  public valueFieldDict: DictLookupAndLookupResults = { Results: { Results: [], ColumnHeaders: ['Name'] } };
  /** The local condition-field domain (criteria — including fields added on the Fields tab this session —
   * plus DB comparison fields) as `DictTerm[]`, merged into the server `FocusDefnConditions` typeahead so
   * a live-added, not-yet-saved field is selectable before the server dictionary is re-staged. The
   * control de-dupes these against the server rows, so only fields the lookup doesn't already return show. */
  public condExtraLocalTerms: DictTerm[] = [];
  public operatorOptions: RuleOption[] = [];
  /** Coded value domain for a CATEGORICAL / RADIO-GROUP / SELECT field (empty for other types). */
  public categoricalValueOptions: RuleOption[] = [];
  /** Fixed value-dropdown options for the Yes/No family and Checkbox response types (legacy's
   * `cboCondValue` items). The selected option's literal is written to `UserEntered`. Empty otherwise. */
  public fixedValueOptions: RuleOption[] = [];
  public responseType: string = '';
  readonly testIds: Readonly<Record<string, string>> = LogicBlockTestIds;

  /** The condition's Field-name picker, so a cancelled field change can push the held field term back
   * through the control's value setter and revert its visible text (the pick landed inside the control,
   * not through the one-way `[value]` binding, so re-running change detection alone won't restore it). */
  @ViewChild('fieldDict') private fieldDict?: DictionaryComponent;

  private destroyRef = inject(DestroyRef);
  private formDefinitionService = inject(FormDefinitionService);

  /** Emits when the user picks a new condition field; piped through `switchMap` so a rapid re-pick
   * cancels the in-flight `GetUserFormDefnConditionNew` request rather than letting a stale response
   * overwrite the current field's metadata. */
  private readonly fieldPickSubject = new Subject<{ fieldId: number; workId: number; responseTypeName: string; pickedRow: FocusCriteriaDefnCriteria | undefined }>();

  constructor(
    public rulesTabService: RulesTabService,
    private cdRef: ChangeDetectorRef,
    private authService: AuthenticationService,
    private fieldTabService: FieldTabService,
    private customValidators: CMValidators,
    private modalService: BsModalService
  ) {
    // The `Field name` picker's domain includes the definition's underlying database appvar fields
    // (`UserFormDefnCondDBFieldsGet`), which arrive from an async fetch that usually resolves *after* this
    // block has already prebuilt its pickers in `ngOnChanges`. `condComparisonFields` is a signal, so react
    // to it here and rebuild the domains when the fetch lands — otherwise the picker stays on the
    // criteria-only list and the DB appvar fields (e.g. `PATIENT:RACES:Race`) never appear. Reads the signal
    // so this effect re-runs only when those supplemental fields actually change.
    effect(() => {
      this.rulesTabService.condComparisonFields();
      this.rebuildPickerDomains();
      this.cdRef.markForCheck();
    });

    // A blocked Done marks the rule touched, which emits nothing into this OnPush view — repaint on the
    // builder's reveal signal so the "Required" errors (and `form-icon-field-invalid` markers the Done
    // scroll targets) render, including for blocks nested inside groups.
    effect(() => {
      this.rulesTabService.revealErrorsTick();
      this.cdRef.markForCheck();
    });

    this.fieldPickSubject
      .pipe(
        switchMap(({ fieldId, workId, responseTypeName, pickedRow }) =>
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          this.formDefinitionService.getUserFormDefnConditionNew(fieldId, workId).pipe(
            switchMap((ruleCondition) => {
              if (ruleCondition) {
                this.applyConditionNewResponse(ruleCondition, responseTypeName, pickedRow);
              }
              return [];
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  /** The full condition field-name domain — the definition's own criteria plus the `^MIDIC(2044)`
   * database application-variable fields legacy adds to the same picker. Response type, operators,
   * categorical values and the picked-field reconciliation must all resolve against this combined list,
   * not `criteria` alone, or a picked DB appvar field would resolve to a blank response type and offer
   * no operators. */
  private get conditionFields(): FocusCriteriaDefnCriteria[] {
    return this.effectiveConditionFields;
  }

  /** The condition's own selected field, synthesized as a criteria row from what the rule already
   * stores: the `FieldTerm`/`ApplicationVariable` (name + id — legacy's `dicCondField`, populated from
   * either at `UserFormDefinition.vb:12854-12861`) and the `FieldType` response type the GET returns.
   *
   * A Database Appvar condition field (e.g. `PATIENT:RACES:Race`) is absent from the base domain until
   * the async `UserFormDefnCondDBFieldsGet` supplemental fetch resolves — and never on a pill/tab restore
   * path, which skips that fetch entirely. Without this row a hydrated condition's Field-name picker,
   * operator list and value editor all render blank in edit mode even though the rule carries the data.
   * Returns `undefined` for an unhydrated (new) condition, which has no field yet. */
  private get selectedFieldRow(): FocusCriteriaDefnCriteria | undefined {
    const term = this.condition?.get('FieldTerm')?.value as DictTerm;
    const appVar = this.condition?.get('ApplicationVariable')?.value as DictTerm;
    // The field's display name may be carried on `FieldTerm` OR `ApplicationVariable`, and the GET often
    // populates `FieldTerm.Name` while leaving its `OID` at 0 (the id lives in `FieldID`). Keying `source`
    // off `.OID` therefore dropped a name-only `FieldTerm`, so the row wasn't synthesized and the Edit
    // picker rendered blank even though the View pane — which reads `FieldTerm.Name` directly — showed it.
    // Select by whichever member actually carries a name.
    const name = term?.Name || appVar?.Name || '';
    const fieldId = this.effectiveFieldId;
    if (!fieldId || !name) {
      return undefined;
    }
    const responseType = (this.condition?.get('FieldType')?.value as DictTerm)?.Name ?? '';
    return {
      FieldID: fieldId,
      Criteria: name,
      ResponseValidation: { OID: 0, Code: '', Name: responseType },
      SystemField: false,
    } as FocusCriteriaDefnCriteria;
  }

  /** The base condition-field domain (criteria + supplemental DB appvar fields) with the condition's own
   * selected field guaranteed present — so response type, operators, categorical values and the picked
   * field always resolve against a list that contains the field the rule points at. */
  private get effectiveConditionFields(): FocusCriteriaDefnCriteria[] {
    const domain = this.rulesTabService.getConditionFieldDomain(this.criteria, this.eventType);
    const self = this.selectedFieldRow;
    if (self && !domain.some((c) => Number(c?.FieldID) === Number(self.FieldID))) {
      return [...domain, self];
    }
    return domain;
  }

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.criteria || changes?.eventType || changes?.condition) {
      this.rebuildPickerDomains();
    }
  }

  /** Rebuilds every picker domain from `effectiveConditionFields` — the criteria + supplemental DB appvar
   * fields *plus* the condition's own selected field — so a hydrated DB Appvar condition resolves even
   * before (or without) the async supplemental fetch, and the picker gains the DB appvar fields once that
   * fetch lands (driven from the `condComparisonFields` effect). */
  private rebuildPickerDomains(): void {
    const fields = this.effectiveConditionFields;
    this.fieldOptions = this.toFieldOptions(fields);
    this.condExtraLocalTerms = fields
      .filter((c) => !!c?.FieldID && !!c?.Criteria)
      .map((c) => ({ OID: Number(c.FieldID) || 0, Code: '', Name: c.Criteria }));
    // Response type first: the `Comparison = Field` picker is type-filtered against the selected field's
    // response type (Rules spec "Response Type for Field"), so the domain must be resolved before it.
    this.refreshOperators();
    this.valueFieldOptions = this.rulesTabService.getTypedComparisonFieldOptions(
      fields,
      this.responseType,
      this.effectiveFieldId
    );
    this.valueFieldDict = this.rulesTabService.toLocalFieldDict(this.valueFieldOptions);
    this.fixedValueOptions = this.rulesTabService.getFixedValueOptions(this.responseType);
    // SET-type fields (e.g. Patient Sex) carry their value domain on the condition's own SetItems
    // (from UserFormDefnConditionNewGet), not from a hardcoded list. Legacy populates cboCondValue
    // with ExternalValue items (UserFormDefinition.vb:12538-12556, :14331-14370).
    if (!this.fixedValueOptions.length && (this.responseType ?? '').toUpperCase() === 'SET') {
      const setItems = (this.condition?.get('SetItems')?.value ?? []) as Array<{ ExternalValue?: string; InternalValue?: string }>;
      this.fixedValueOptions = setItems
        .filter((s) => s?.ExternalValue != null)
        .map((s) => ({ key: s.ExternalValue ?? '', text: s.ExternalValue ?? '' }));
    }
    this.refreshCategoricalOptions();
    this.syncValueValidators();
  }

  /** Keeps each value row's reactive validators in step with the current editor kind — the target's
   * equivalent of legacy's `FieldValidator1.SetFieldType` calls in `PositionConditionControls`
   * (`UserFormDefinition.vb:14024`, :14053-14061). Applied via FormControl validators (never on the shared
   * `cm-*` controls), mirroring the CCM Time fields (`concurrent-review-entry.component.ts:1028`).
   *
   * The editor kind is dynamic (a re-pick of the field, operator or Value/Field comparison can change it), so
   * this runs on every domain rebuild rather than once at build time:
   *  - `time`   → `validateTime()` on `UserEntered` (single time control).
   *  - `integer`→ `integer()` on `UserEntered` (ELAPSED DAYS single integer box).
   *  - `elapsedtime` / `elapsedcombined` → the two transient `ElapsedPart1`/`ElapsedPart2` box controls
   *    carry the validators (Hours/Minutes both Integer; Days Integer + Hours Numeric); `UserEntered` holds
   *    only the composed total and stays unvalidated.
   *  - anything else → validators cleared and any elapsed part controls removed.
   * `UserEntered` carries no other reactive validators, so clearing is safe. */
  private syncValueValidators(): void {
    const kind = this.valueKind;
    const isElapsedTwoBox = kind === 'elapsedtime' || kind === 'elapsedcombined';
    (this.valuesArray?.controls ?? []).forEach((g, index) => {
      const group = g as FormGroup;
      const userEntered = group?.get('UserEntered');
      if (!userEntered) {
        return;
      }
      if (kind === 'time') {
        userEntered.setValidators([this.customValidators.validateTime() as ValidatorFn]);
      } else if (kind === 'integer') {
        userEntered.setValidators([this.customValidators.integer() as ValidatorFn]);
      } else if (kind === 'text') {
        // Free-typed literal — Cache rejects `~`, `^` and `\` in a stored string. Only the text editor:
        // every other kind's `UserEntered` comes from a picker, a date/time control or a numeric box.
        userEntered.setValidators([this.customValidators.noInvalidCacheCharacters() as ValidatorFn]);
      } else {
        userEntered.clearValidators();
      }
      userEntered.updateValueAndValidity({ emitEvent: false });

      if (isElapsedTwoBox) {
        this.ensureElapsedControls(group, index, kind);
      } else {
        this.removeElapsedControls(group);
      }
    });
  }

  /** Adds (or refreshes) the two transient box controls a two-box ELAPSED editor binds to. On first add the
   * parts are seeded from the stored total (the round-trip load, {@link decomposeElapsed}); on later syncs
   * only the validators are refreshed so an in-progress edit isn't clobbered. The parts are NOT in the save
   * DTO (`toConditionValueDto` reads only `UserEntered`/`DictionaryTerm`/…), so they never reach the server —
   * `UserEntered` alone carries the composed total, exactly as legacy persists it. Part1 (Days/Hours) is
   * always Integer; Part2 is Integer for ELAPSED TIME (Minutes) and Numeric for ELAPSED COMBINED (Hours). */
  private ensureElapsedControls(group: FormGroup, index: number, kind: ConditionValueKind): void {
    const part1Validators = [this.customValidators.integer() as ValidatorFn];
    const part2Validators = [
      (kind === 'elapsedtime'
        ? this.customValidators.integer()
        : this.customValidators.validNumber()) as ValidatorFn,
    ];
    if (!group.get('ElapsedPart1')) {
      const [p1, p2] = this.decomposeElapsed(index);
      group.addControl('ElapsedPart1', new FormControl(p1, part1Validators));
      group.addControl('ElapsedPart2', new FormControl(p2, part2Validators));
    } else {
      group.get('ElapsedPart1')?.setValidators(part1Validators);
      group.get('ElapsedPart2')?.setValidators(part2Validators);
      group.get('ElapsedPart1')?.updateValueAndValidity({ emitEvent: false });
      group.get('ElapsedPart2')?.updateValueAndValidity({ emitEvent: false });
    }
  }

  /** Removes the transient elapsed box controls when the editor kind is no longer a two-box ELAPSED type,
   * so a value group that switched away (e.g. a new field of a different response type) doesn't leave stale
   * controls the template no longer binds. */
  private removeElapsedControls(group: FormGroup): void {
    if (group.get('ElapsedPart1')) {
      group.removeControl('ElapsedPart1');
    }
    if (group.get('ElapsedPart2')) {
      group.removeControl('ElapsedPart2');
    }
  }

  /** Inline validation message for a value control (e.g. the TIME editor's `invalidTime` → "Invalid time"),
   * mirroring the CCM general tab's `validationError` (`general-tab.component.ts:65`). */
  // `string` (not `Utilities.validationError`'s loose `string | boolean`), so a template interpolation can
  // never render a boolean as the text "true" / "false".
  public validationError(field: AbstractControl | null): string {
    const message = field ? Utilities.validationError(field) : '';
    return typeof message === 'string' ? message : '';
  }

  /** Maps a condition-field domain to `{ key, text }` picker options (legacy `dicCondField`). */
  private toFieldOptions(fields: FocusCriteriaDefnCriteria[]): RuleOption[] {
    return (fields ?? []).map((c) => ({ key: String(c.FieldID), text: c.Criteria }));
  }

  /** The `DictTerm` the condition's field picker shows — the persisted `FieldTerm`, the
   * `ApplicationVariable` (a Database Appvar field like `PATIENT:RACES:Race`, which legacy stores there
   * rather than in `FieldTerm` — `UserFormDefinition.vb:12854-12861`), or one resolved from `FieldID`
   * when only the id is present (a hydrated rule). */
  public get fieldTerm(): DictTerm {
    return this.stableFieldTerm(this.resolveFieldTerm());
  }

  /** Last term handed to the picker's `[value]` — see {@link stableFieldTerm}. */
  private lastFieldTerm: DictTerm | null = null;

  /** Returns the previous term object when the resolved term is unchanged. `cm-dictionary`'s `value`
   * setter re-runs on every new reference and blanks `valueName` for an empty term, so a fresh
   * `{ OID: 0, Name: '' }` per change detection (a new condition) wiped what the user was typing before
   * the typeahead debounce fired — the lookup then went out with the default `Input: '?'`. */
  private stableFieldTerm(next: DictTerm): DictTerm {
    const prev = this.lastFieldTerm;
    if (
      prev &&
      (prev.OID ?? 0) === (next?.OID ?? 0) &&
      (prev.Name ?? '') === (next?.Name ?? '') &&
      (prev.Code ?? '') === (next?.Code ?? '')
    ) {
      return prev;
    }
    this.lastFieldTerm = next;
    return next;
  }

  private resolveFieldTerm(): DictTerm {
    const term = this.condition?.get('FieldTerm')?.value as DictTerm;
    if (term?.OID) {
      return term;
    }
    const appVar = this.condition?.get('ApplicationVariable')?.value as DictTerm;
    if (appVar?.OID) {
      return appVar;
    }
    // A term with a name but `OID === 0` still carries the picked field — but `cm-dictionary`'s value
    // setter blanks any `OID === 0` term, so it renders empty on re-entering Edit even though the model
    // holds the name (the "field name doesn't retain / doesn't append for mapped data" symptom). Backfill
    // a non-zero OID: the condition's own `FieldID`, else the id matched from the field domain by name
    // (recovering data an earlier save wrote with both ids at 0). Only when no id can be found anywhere
    // does the raw term fall through unchanged.
    const resolvedId = this.effectiveFieldId || this.fieldIdForName(term?.Name);
    if (term?.Name) {
      return { ...term, OID: resolvedId || term.OID };
    }
    return this.rulesTabService.fieldTermForId(resolvedId, this.fieldOptions);
  }

  /** Resolves a field's `FieldID` from its display name against the condition-field domain — a last-resort
   * id source for a hydrated term that carries only a `Name` (no usable OID). Matches case-insensitively
   * on the criteria `Criteria`, exactly as `resolveCriteriaFieldId` does for a picked term. */
  private fieldIdForName(name: string): number {
    const key = (name ?? '').trim().toUpperCase();
    if (!key) {
      return 0;
    }
    const match = this.conditionFields.find((c) => (c?.Criteria ?? '').trim().toUpperCase() === key);
    return Number(match?.FieldID) || 0;
  }

  /** `LookupID` for the `FocusDefnConditions` field-name lookup — legacy sends `SessionID.WorkID`
   * (`UserFormDefinition.vb:12770`, `UserFormDefnBuildCondDict(ConditionObj, SessionID, WorkID)`), which
   * scopes the on-the-fly per-session dictionary the server stages for this open definition. `WorkID` is
   * the definition's work id (`FieldTabService.workId`, set from the GET in `form-definition.component`);
   * empty until the definition has loaded, in which case the lookup is deliberately not issued.
   *
   * `SessionID` is the *server session* that staged the dictionary — the current user's session id
   * (`AuthenticationService.getSessionId()`, i.e. `MidasUser.SessionID`, the same value the sibling
   * Fields-tab pickers use at `categorical-tab.component.ts:40` / `elapsed.component.ts:32`). The staged
   * `FocusDefnConditions.<SessionID>.<WorkID>` dictionary is keyed on this session id; an empty/wrong
   * session id produced an unstaged key → empty list → HTTP 500. */
  public readonly condDictLookupID: Signal<string> = computed(() => {
    // Use the WorkID the `BuildUserFormDefnCondDict` endpoint staged the dictionary under (published to
    // `RulesTabService.condDictWorkId`), not the GET's raw WorkID — so the lookup only fires against a
    // dictionary the server has actually staged. `0` until staging lands; the lookup is suppressed until then.
    const workId = this.rulesTabService.condDictWorkId();
    if (!workId) {
      return '';
    }
    return `${this.authService.getSessionId()}.${workId}`;
  });

  /** The definition's MIDAS function code (FD / ESD / RDED…), sent on the `FocusDefnConditions` lookup so
   * the server scopes it to this definition type — legacy's `dicCondField.FunctionCode`. */
  public get condFunctionCode(): MidasFunctions {
    return this.fieldTabService.functionCode;
  }

  /** The field id that drives the response-type / operator / categorical-value lookups, mirroring
   * legacy's `dicCondField.OID`: the condition's own `FieldID`, or — for a Database Appvar field, which
   * legacy stores in `ApplicationVariable` rather than `FieldTerm` (`UserFormDefinition.vb:12858-12860`,
   * OID = `LFN + 50000`) — the application variable's OID. Without this an appvar condition resolves to a
   * blank response type and offers no operators. */
  private get effectiveFieldId(): number {
    const fieldId = Number(this.condition?.get('FieldID')?.value) || 0;
    if (fieldId) {
      return fieldId;
    }
    // Fall back to whichever term carries the id — the appvar's OID, or the persisted `FieldTerm.OID`
    // (a criteria condition hydrated with the id on the term rather than in `FieldID`). Without this a
    // condition that stores its id only on the term resolves to a blank response type and no operators.
    return (
      Number((this.condition?.get('ApplicationVariable')?.value as DictTerm)?.OID) ||
      Number((this.condition?.get('FieldTerm')?.value as DictTerm)?.OID) ||
      0
    );
  }

  /** The `DictTerm` a `Comparison = Field` value row shows. */
  /** The picked comparison field for a Comparison = Field row. Read back the way legacy re-displays it
   * (`UserFormDefinition.vb:16346-16351`): `FieldTerm` first, then `ApplicationVariable` (a Database Appvar
   * target, OID > 49999 — see {@link onValueFieldChange}), then the bare `FieldID`. A term that comes back
   * with its OID but a blank `Name` (the GET doesn't always hydrate it) is resolved against the field
   * options by id, so the picker doesn't render empty for a value that is in fact stored. */
  public valueFieldTerm(index: number): DictTerm {
    const group = this.valuesArray?.at(index) as FormGroup;
    const stored =
      ((group?.get('FieldTerm')?.value as DictTerm)?.OID && (group?.get('FieldTerm')?.value as DictTerm)) ||
      ((group?.get('ApplicationVariable')?.value as DictTerm)?.OID &&
        (group?.get('ApplicationVariable')?.value as DictTerm)) ||
      null;
    if (stored?.Name) {
      return stored;
    }
    const id = Number(stored?.OID) || Number(group?.get('FieldID')?.value) || 0;
    const term = this.rulesTabService.fieldTermForId(id, this.valueFieldOptions);
    // `valueFieldOptions` omits a field still in error on the Fields tab (AB#1794506); a value that already
    // points at one must keep showing it. Only that case falls back to the full criteria — any other miss
    // (e.g. the response-type filter) resolves exactly as before.
    if (term?.Name || !this.rulesTabService.isInvalidField(id)) {
      return term;
    }
    return this.rulesTabService.fieldTermForId(id, this.toFieldOptions(this.criteria));
  }

  public get valuesArray(): FormArray {
    return this.condition?.get('Values') as FormArray;
  }

  /** Whether a single value row is empty. Mirrors the service's `conditionHasValue` presence test applied
   * to one row: a value is present as a typed string (`UserEntered`), a coded value (`DictionaryTerm`) or a
   * field reference (`FieldTerm`). */
  public valueMissing(index: number): boolean {
    const v = (this.valuesArray?.at(index) as FormGroup)?.getRawValue() as UserFormDefnRuleConditionValue;
    return !(
      !!v?.UserEntered?.toString().trim() ||
      !!v?.DictionaryTerm?.OID ||
      !!v?.DictionaryTerm?.Code?.toString().trim() ||
      !!v?.DictionaryTerm?.Name?.toString().trim() ||
      !!v?.FieldTerm?.OID ||
      !!v?.ApplicationVariable?.OID
    );
  }

  /** Whether the value slot is mandatory but empty — for the inline error and red border. Legacy's rule is
   * "at least one value" (`conditionHasValue` uses `.some`), so a list is only in error when *every* row is
   * empty; a single-value operator collapses to the one row. `Has Any/No Value` operators take no value. */
  public get valuesMissing(): boolean {
    if (this.needsNoValue) {
      return false;
    }
    const rows = this.valuesArray?.controls ?? [];
    return rows.length > 0 && rows.every((_, i) => this.valueMissing(i));
  }

  /** 'value' | 'field' — the comparison choice, for the mandatory-value message wording. */
  public get valueKindWord(): 'value' | 'field' {
    return this.condition?.get('IsValue')?.value === false ? 'field' : 'value';
  }

  /** Label over the value slot — follows the Comparison choice (`Field` when comparing against another
   * field, legacy `rbField`), pluralised for list operators. */
  public get valueLabel(): string {
    const word = this.valueKindWord === 'field' ? 'Field' : 'Value';
    return this.takesList ? `${word}s` : word;
  }

  /** The field name shown in the mandatory-value message. */
  public get valueFieldName(): string {
    return (
      (this.condition?.get('FieldTerm')?.value as DictTerm)?.Name ||
      (this.condition?.get('ApplicationVariable')?.value as DictTerm)?.Name ||
      this.fieldLabel ||
      ''
    );
  }

  /** Whether a condition field is actually selected, for the mandatory-field validation. Mirrors
   * {@link effectiveFieldId} rather than reading the raw `FieldID` control: a hydrated Database Appvar
   * condition (e.g. `PATIENT:RACES:Race`) carries its id on `ApplicationVariable.OID`/`FieldTerm.OID`
   * with `FieldID` left at 0, so keying the "A Field entry is mandatory" error off `FieldID` alone fired
   * a false error on re-entering Edit and clicking Done without changes. */
  public get hasFieldSelected(): boolean {
    return this.effectiveFieldId > 0;
  }

  /** Whether the Condition (operator) dropdown is still empty. Mirrors legacy's `MandatoryCondValues`
   * operator check (`!Operator || Operator === None`) so the Condition dropdown surfaces its own inline
   * error like Field name and Value do — without it a rule with a picked field but no operator lit up
   * neither the dropdown nor an inline message, so Done was blocked with nothing to point at. */
  /** The Condition dropdown's `[value]`. `null` while no operator is picked — never the `None` sentinel:
   * `None` is not an option, so `sympl-dropdown`'s `dropdownText` resolves to `undefined` and its
   * `resetFilter()` (run on blur/close, and on any window scroll — e.g. leaving and returning to the tab)
   * assigns that straight to the input's `value`, which the browser stringifies to the text "undefined".
   * `null` takes the dropdown's empty-value path instead (`dropdownText = ''`), so the field stays blank. */
  public get operatorValue(): string | null {
    return this.operatorMissing ? null : (this.condition?.get('Operator')?.value as string);
  }

  public get operatorMissing(): boolean {
    const op = this.condition?.get('Operator')?.value as RuleOperator;
    return !op || op === RuleOperator.None;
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

  /** Whether the selected condition field is the special "Current User and Role" system field, whose value
   * is a live users/roles dictionary lookup rather than a coded customization list or a typed literal
   * (`UserFormDefinition.vb:14232-14225` — a `SELECT SINGLE` field bound to `CondObj.Dictionary`). */
  public get isUserRoleField(): boolean {
    return this.rulesTabService.isUserRoleConditionField(this.valueFieldName);
  }

  /** The condition's dictionary binding, resolved by the shared owner
   * {@link RulesTabService.resolveFieldDictionary} — legacy's `CreateCondHashTables` cascade
   * (`CondObj.Dictionary = dicObj.DictNum`, `UserFormDefinition.vb:12491-12502`): the condition's own
   * persisted `Dictionary` wins, else the field-domain row's `DictionaryNumber`, and a non-enum /
   * DataVision dictionary degrades to the `NotDefinedInEnum` sentinel plus the field's `DictionaryNo`.
   *
   * The action side (`LogicContainerComponent`) runs the identical cascade for its `Set Value` picker
   * (`CreateActionHashTables`, :11897-11932), which is why it lives in the service rather than here. */
  private get valueDictBinding(): { dictionary: string; dictionaryNo: number } {
    return this.rulesTabService.resolveFieldDictionary(
      this.effectiveFieldId,
      this.conditionFields,
      this.condition?.get('Dictionary')?.value as Dictionary
    );
  }

  /** The `DictionaryEnum` KEY the `'dictlookup'` value picker searches — legacy binds
   * `dicCondValue.Dictionary = CondObj.Dictionary` (`UserFormDefinition.vb:14213`, :14296). Shared by the
   * "Current User and Role" system field and every Select Single / Drop Down Single Select field, whose
   * Value comparison is a live dictionary lookup rather than a local coded list. A known enum dictionary is
   * passed by its key; a non-enum / DataVision dictionary falls back to the `NotDefinedInEnum` key and is
   * resolved by {@link valueDictLookupID} instead (legacy `UserFormDefinition.vb:12493`, :12501). Empty when
   * the field's dictionary isn't resolved yet, so the picker is inert rather than pointed at a wrong one. */
  public get valueDictionary(): string {
    return this.valueDictBinding.dictionary;
  }

  /** `DictLookupID` for a `'dictlookup'` picker whose dictionary isn't a `^MIDIC(0` enum member — legacy's
   * `CondObj.LookupID = MidasObj.SessionID.ToString & "." & objDependent.DictionaryNo.ToString`
   * (`UserFormDefinition.vb:12494`, :12502), surfaced onto `dicCondValue.DictLookupID` in the
   * `NotDefinedInEnum` branch (:14216-14218, :14299-14301). It is the server session id joined to the field's
   * `DictionaryNo` (the same `SessionID.<n>` shape the field-name picker uses at {@link condDictLookupID}),
   * NOT the bare number — sending `DictionaryNo` alone was the second cause of the 500. Empty for an enum
   * dictionary (legacy sets no LookupID there) or before the field's `DictionaryNo` is resolved. */
  public get valueDictLookupID(): string {
    const no = this.valueDictBinding.dictionaryNo;
    return no ? `${this.authService.getSessionId()}.${no}` : '';
  }

  /** The condition field's SubCriteria terms — the subset of its dictionary picked under the Customize
   * row's Single/Multi-Select `Selected` option. Empty for the "Current User and Role" system field, which
   * always searches its live users/roles dictionary. */
  public get valueSubCriteriaOptions(): RuleOption[] {
    if (this.isUserRoleField) {
      return [];
    }
    return this.rulesTabService.getSubCriteriaOptions(this.effectiveFieldId, this.conditionFields);
  }

  /** Legacy's `CondObj.UseSubCriteriaList` (`UserFormDefinition.vb:12355-12373` SELECT MULTIPLE,
   * :12507-12523 SELECT SINGLE / DROP DOWN SINGLE SELECT): when the field declares SubCriteria, the Value
   * picker is a LOCAL list of exactly those terms (`dicCondValue.UseLocalDataSource = True` /
   * `DictDataSource = CondObj.DictDataValueSource`, :14189-14223, :14264-14306), so a condition can only
   * test a value the field itself offers. With none declared it stays the live lookup on the whole
   * dictionary ({@link valueDictionary}). Mirrors the Set Value side's `setValueUsesSubCriteriaList`. */
  public get valueUsesSubCriteriaList(): boolean {
    return this.valueKind === 'dictlookup' && this.valueSubCriteriaOptions.length > 0;
  }

  /** The SubCriteria terms wrapped as a synthetic lookup result for `cm-dictionarylocal`. The terms carry
   * their real dictionary `OID`s, so a pick writes a genuine `DictionaryTerm` through
   * {@link onDictLookupValueChange}, the same slot the live lookup writes. */
  public get valueSubCriteriaDict(): DictLookupAndLookupResults {
    const options = this.valueSubCriteriaOptions;
    return {
      Results: {
        Title: 'FieldValues',
        ColumnHeaders: ['Name'],
        NumResults: options.length,
        Results: options.map((o) => ({ OID: Number(o.key) || 0, Code: '', Name: o.text })),
      },
    };
  }

  /** Memo for {@link valueBeginEndTerms}, so the `[leadingTerms]` / `[trailingTerms]` bindings keep one
   * reference while the field's terms are unchanged. Keyed on references, not content: the field-domain
   * rows are the criteria objects themselves (`getConditionFieldDomain` filters, it doesn't copy), and they
   * are only replaced by `RulesTabService.setCriteria`, so a changed term always arrives as a new array. */
  private beginEndCache?: {
    fieldId: number;
    mode: unknown;
    begin: unknown;
    end: unknown;
    value: { begin: DictTerm[]; end: DictTerm[] };
  };

  /** The condition field's `Begin With` / `End With` terms when its Customize row uses `Begin/End`
   * ({@link RulesTabService.getBeginEndTerms}). Empty for the "Current User and Role" system field. */
  private get valueBeginEndTerms(): { begin: DictTerm[]; end: DictTerm[] } {
    const fieldId = this.isUserRoleField ? 0 : this.effectiveFieldId;
    const row = fieldId ? this.conditionFields.find((c) => Number(c?.FieldID) === fieldId) : undefined;
    const cache = this.beginEndCache;
    if (
      cache &&
      cache.fieldId === fieldId &&
      cache.mode === row?.DictTermsToUse &&
      cache.begin === row?.SubCriteriaBeginWith &&
      cache.end === row?.SubCriteriaEndWith
    ) {
      return cache.value;
    }
    this.beginEndCache = {
      fieldId,
      mode: row?.DictTermsToUse,
      begin: row?.SubCriteriaBeginWith,
      end: row?.SubCriteriaEndWith,
      value: this.rulesTabService.getBeginEndTerms(fieldId, row ? [row] : []),
    };
    return this.beginEndCache.value;
  }

  /** Terms the live Value lookup shows first: the field's `Begin With` terms. */
  public get valueLeadingTerms(): DictTerm[] {
    return this.valueBeginEndTerms.begin;
  }

  /** Terms the live Value lookup shows last: the field's `End With` terms. */
  public get valueTrailingTerms(): DictTerm[] {
    return this.valueBeginEndTerms.end;
  }

  /** Which editor the value slot renders — the target's `PositionConditionControls`. `IsValue === false`
   * (legacy `rbField`) forces the field-comparison editor regardless of response type. The "Current User
   * and Role" system field carries no local customization list, so it too resolves to the live dictionary
   * lookup ('dictlookup') rather than a coded/text editor. */
  public get valueKind(): ConditionValueKind {
    const kind = this.rulesTabService.conditionValueKind(
      this.responseType,
      this.condition?.get('Operator')?.value as RuleOperator,
      this.condition?.get('IsValue')?.value !== false
    );
    if (kind !== 'none' && kind !== 'field' && this.isUserRoleField) {
      return 'dictlookup';
    }
    return kind;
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
    // The `FocusDefnConditions` server dictionary is an on-the-fly, per-session list that commonly returns
    // name-only terms with `OID = 0`, and `resolveCriteriaFieldId` returns 0 when such a term also fails to
    // match a local criteria row by name. Keep the *display* OID non-zero by falling back to the picked
    // term's own OID — otherwise `cm-dictionary`'s value setter blanks any `OID === 0` term on the next
    // `[value]` bind (re-entering Edit after Done), so the field name "doesn't retain".
    const displayOid = fieldId || Number(term?.OID) || 0;
    // A blank term against an already-held field is a clear (or a no-match blur, which `cm-dictionary` also
    // reports as blank) — never a new pick, so it must not reach the discard-confirm below. Legacy
    // `dicCondField_Validating` → `MandatoryCondValues(..., bRequireCond:=True)` (`UserFormDefinition.vb:22315`,
    // :14732-14746) warns that the Field is mandatory and restores the previous field.
    if (this.effectiveFieldId > 0 && !term?.OID && !term?.Name) {
      if (this.eventType === RULE_EVENT_ON_SAVE || this.eventType === RULE_EVENT_ON_LOAD_CHANGE) {
        this.showFieldMandatoryWarning()
          .pipe(take(1), takeUntilDestroyed(this.destroyRef))
          .subscribe(() => this.revertFieldPick());
      } else {
        this.revertFieldPick();
      }
      return;
    }
    // `cm-dictionary` emits `changed` when its `[value]` is first bound, so a hydrated condition entering
    // edit mode would otherwise re-run the full field-change cascade against the field it already holds —
    // and `resetValues()` would wipe the value the reload just restored. Bail when the re-bind echoes the
    // field already held; only a genuine re-pick should reset the operator and value slots.
    //
    // The echo test differs by whether a field is ALREADY held:
    //  - Hydrated condition (`effectiveFieldId > 0`): an **id match alone** is an echo. The display name
    //    is NOT reliable here — a DB Appvar field (e.g. `ENCOUNTER:Admitting Physician`) can round-trip
    //    with its name on `ApplicationVariable`, or blank on `FieldTerm`, while the echo's `term.Name` is
    //    the name the picker *resolved* from the loaded domain. Requiring the name to match too (the prior
    //    behaviour) let that mismatch fall through and `resetValues()` wiped the value on reopen — the
    //    "value empty (sometimes) after save" symptom, "sometimes" being whether the async DB-fields fetch
    //    had resolved the name in time to break the name check.
    //  - New condition (`effectiveFieldId === 0`): fall back to id+name so a real first pick that
    //    reconciles to id 0 (a name-only server term) isn't mistaken for the empty-field echo.
    const heldFieldId = this.effectiveFieldId;
    const storedName =
      (this.condition.get('FieldTerm')?.value as DictTerm)?.Name ||
      (this.condition.get('ApplicationVariable')?.value as DictTerm)?.Name ||
      '';
    const echoesHeldField =
      heldFieldId > 0 ? fieldId === heldFieldId : fieldId === heldFieldId && (term?.Name ?? '') === storedName;
    if (echoesHeldField) {
      // The reload may have returned the field with a blank/idless `FieldTerm` (server carried the DB
      // appvar on `ApplicationVariable`). Backfill the resolved display name/OID onto `FieldTerm` so the
      // picker keeps rendering it AND the next save re-persists it — without running the reset cascade.
      // A DB appvar is backfilled onto `ApplicationVariable` instead (see `setConditionField`), so a rule
      // legacy saved correctly isn't rewritten with the appvar's id on `FieldTerm` merely by re-editing it.
      const isAppVar = displayOid > CONDITION_APPVAR_MIN_OID;
      const heldTerm = this.condition.get(isAppVar ? 'ApplicationVariable' : 'FieldTerm')?.value as DictTerm;
      if (term?.Name && displayOid && (!heldTerm?.Name || !heldTerm?.OID)) {
        this.setConditionField(fieldId, displayOid, term.Name);
      }
      return;
    }

    // Legacy `dicCondField_Validated` (`UserFormDefinition.vb:14349-14364`): changing the Field of a
    // condition that already has an operator and/or values discards those, so it is confirmed first
    // (`OKToRemoveCondValues`, default Cancel). A fresh, unconfigured condition has nothing to lose, so it
    // changes silently. On Cancel the field pick is reverted so the operator and values stay intact.
    // `wasConfigured` also decides whether the cleared Condition/Value are *promoted* to showing their
    // mandatory errors after the change: a configured condition being discarded already had
    // touched-and-dirty entries, so both errors surface to prompt re-entry. It never *suppresses* an error
    // already on screen — see `applyFieldChange`.
    const wasConfigured = this.conditionIsConfigured();
    if (wasConfigured) {
      this.confirmClearCondition()
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe((confirmed) => {
          if (confirmed) {
            this.applyFieldChange(term, fieldId, displayOid, wasConfigured);
            // OnPush: applyFieldChange runs here inside the modal's `onHide` callback, not inside the
            // `cm-dictionary` change event, so the reset it performs (cleared Condition + value slots)
            // isn't repainted until the next CD tick. Without this the values-cleared only surfaced after
            // the user clicked elsewhere on a *repeat* field change (the first, unconfigured change runs
            // synchronously in the change event and so repainted on its own).
            this.cdRef.markForCheck();
          } else {
            this.revertFieldPick();
          }
        });
      return;
    }

    this.applyFieldChange(term, fieldId, displayOid, wasConfigured);
  }

  /** Whether the condition already carries an operator or any entered value — legacy's
   * `bIncludecboCondType OrElse <any value control non-empty>` guard in `OKToRemoveCondValues`
   * (`UserFormDefinition.vb:14575-14578`). Only then does changing the Field warrant the confirm. */
  private conditionIsConfigured(): boolean {
    const op = this.condition?.get('Operator')?.value as RuleOperator;
    if (!!op && op !== RuleOperator.None) {
      return true;
    }
    const rows = this.valuesArray?.controls ?? [];
    return rows.some((_, i) => !this.valueMissing(i));
  }

  /** The "…current Condition values will be deleted." OK/Cancel confirm (default Cancel), mirroring the
   * sibling Apply-Always confirm in `rules-tab.component`. Resolves true only on OK. */
  private confirmClearCondition(): Observable<boolean> {
    const modalRef = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Field name',
          message: RuleMessages.condFieldChangeDeletesValues,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    // Resolve off *this* modal's own `onHide`, not the app-wide `modalService.onHide` — the global stream
    // fires for any modal closing anywhere, so `take(1)` on it could consume an unrelated hide and silently
    // resolve this confirm as Cancel without the user answering it.
    if (!modalRef?.onHide) {
      return of(false);
    }
    return modalRef.onHide.pipe(
      take(1),
      map(() => {
        const confirmed = modalRef?.content?.value === 'OK';
        modalRef?.hide();
        return confirmed;
      })
    );
  }

  /** OK-only "A Field entry is mandatory for a Condition…" warning; emits once the user dismisses it. */
  private showFieldMandatoryWarning(): Observable<void> {
    const modalRef = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Field name',
          message: RuleMessages.condFieldMandatoryDelete,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      )
    );
    if (!modalRef?.onHide) {
      return of(undefined);
    }
    return modalRef.onHide.pipe(
      take(1),
      map((): void => undefined)
    );
  }

  /** Reverts a cancelled field pick. The model was never touched, but the `cm-dictionary` already changed
   * its own visible text when the user picked (that happened inside the control, not through the one-way
   * `[value]` binding, so change detection alone won't restore it — see legacy restoring
   * `dicCondField.Text`/`OID` at `UserFormDefinition.vb:14354-14355`). Re-push the held field term through
   * the control's value setter to repaint the original field; the `changed` it re-emits re-enters
   * `onFieldChange` and is swallowed by the echo guard above. */
  private revertFieldPick(): void {
    if (this.fieldDict) {
      this.fieldDict.value = this.fieldTerm;
    }
    this.cdRef.markForCheck();
  }

  /** Writes the picked field onto the condition in the slot legacy persists it in (`dicCondField_Validated`,
   * `UserFormDefinition.vb:22393-22401`): an OID over 49999 is a Database Appvar field (`^MIDIC(2044)` LFN +
   * 50000, e.g. `ENCOUNTER:DRG`) and goes on `ApplicationVariable` with `FieldID`/`FieldTerm` left empty;
   * anything else is a user-defined field — `FieldTerm` for display, `FieldID` stored in Cache.
   *
   * AB#1770282: writing an appvar as `FieldID = 50xxx` + `FieldTerm` saved an id the server can't resolve
   * against the definition's fields, so the Field name came back blank on reopen. The read side
   * (`effectiveFieldId`, `resolveFieldTerm`, `selectedFieldRow`) already falls back to `ApplicationVariable`. */
  private setConditionField(fieldId: number, displayOid: number, name: string): void {
    if (displayOid > CONDITION_APPVAR_MIN_OID) {
      this.condition.get('FieldID')?.setValue(0);
      this.condition.get('FieldTerm')?.setValue(null);
      this.condition.get('ApplicationVariable')?.setValue({ OID: displayOid, Code: '', Name: name });
      return;
    }
    this.condition.get('FieldID')?.setValue(fieldId);
    this.condition.get('FieldTerm')?.setValue({ OID: displayOid, Code: '', Name: name });
    this.condition.get('ApplicationVariable')?.setValue(null);
  }

  /** Commits a confirmed (or unconfigured) field change: keeps `FieldID`/`FieldTerm` in step, refreshes the
   * field's dictionary/response-type metadata and every dependent picker domain, blanks the operator so the
   * Condition must be re-picked for the new field, clears the now-mismatched values, and fetches the field's
   * authoritative metadata from the server. */
  private applyFieldChange(term: DictTerm, fieldId: number, displayOid: number, wasConfigured: boolean): void {
    this.setConditionField(fieldId, displayOid, term?.Name ?? '');
    // Persist the field's own dictionary onto the condition (legacy `CondObj.Dictionary =
    // RuleCond.Dictionary`) so a dictionary-backed value (Select Single / Drop Down Single Select) round-
    // trips — the value editor and the legacy client both read the condition's `Dictionary` to know which
    // dictionary the coded `DictionaryTerm` came from. Cleared for a field that carries none.
    const pickedRow = this.conditionFields.find((c) => Number(c?.FieldID) === fieldId);
    this.condition.get('Dictionary')?.setValue((pickedRow?.DictionaryNumber as Dictionary) ?? null);
    // Seed `FieldType` from the picked field's response type — the server-supplied metadata `selectedFieldRow`
    // and the value editor resolve the response type from (`FieldType.Name`). Legacy/the server only backfill
    // `FieldType` from `FieldID` on save, so before the first save the client is the only source: without this
    // a freshly-picked SELECT SINGLE (etc.) field resolved its response type to blank and rendered the plain
    // `@default` text box with no `Value`/`Field` comparison radio, then "corrected itself" to the dictlookup
    // editor + radio only after a save round-trip returned the field type. Set it here so the pick-time render
    // matches the reload render and the saved payload carries the type rather than depending on the server to
    // derive it. Cleared to null for a field whose response type can't be resolved locally.
    const responseTypeName = pickedRow?.ResponseValidation?.Name ?? '';
    this.condition
      .get('FieldType')
      ?.setValue(responseTypeName ? { OID: 0, Code: '', Name: responseTypeName } : null);
    // Rebuild EVERY picker domain, not just operators + categorical values: the new field's response type
    // also decides the fixed-value dropdown (`fixedValueOptions` — Yes/No family, Checkbox) and the
    // `Comparison = Field` picker (`valueFieldOptions`/`valueFieldDict`). Refreshing only operators left
    // those two stale from the pre-selection build, so a freshly-picked CHECKBOX field rendered its
    // `@case ('select')` value dropdown empty ("No results found") and the Field picker offered nothing.
    this.rebuildPickerDomains();
    // Blank the operator on a field change: legacy re-derives the Condition dropdown for the new field's
    // response type with the operator defaulted to "None" (`UpdatecboConditionTypes`,
    // `UserFormDefinition.vb:14410`), so the user must re-pick a Condition for the new field rather than
    // carry over one the previous field's response type made legal. `operatorMissing` surfaces the
    // mandatory error until they do.
    this.condition.get('Operator')?.setValue(RuleOperator.None);
    // The value editor kind is a function of the new field's response type; a value carried over from
    // the previous field would be the wrong shape (a typed string against a coded field, say), so clear
    // it rather than persist a value the new editor can't display or the evaluator can't read.
    this.resetValues();
    this.condition.markAsDirty();
    // Surface the cleared Condition/Value mandatory errors when this change discarded a configured
    // condition. The Condition dropdown is a `cm-staticdropdown` bound by `[value]` (not `formControlName`),
    // so it and the values array are only marked touched on a Done attempt — mark both explicitly here so
    // the discarded entries prompt re-entry.
    //
    // Touched is only ever ADDED here, never cleared. A blocked Done marks the whole rule touched
    // (`rule-builder.onDone` → `markAllAsTouched`), so un-touching on an unconfigured change wiped the
    // Condition and Value "Required" errors the moment the user picked a Field name — an error disappearing
    // while the control is still empty. Those two are still empty after a field change, so their errors must
    // stay until they actually hold a value.
    if (wasConfigured) {
      this.condition.get('Operator')?.markAsTouched();
      this.valuesArray?.markAsTouched();
    }

    // Fetch the field's authoritative FieldType + Dictionary from the server (legacy
    // `UserFormDefnConditionNewGet`, UserFormDefinition.vb:22381). The subject is piped through switchMap
    // so a rapid re-pick cancels any in-flight request — without it, a stale response arriving after the
    // user has already moved to a different field would silently overwrite the current field's metadata.
    const workId = this.rulesTabService.condDictWorkId();
    if (fieldId > 0 && workId > 0) {
      this.fieldPickSubject.next({ fieldId, workId, responseTypeName, pickedRow });
    }
  }

  private applyConditionNewResponse(
    ruleCondition: { FieldType?: DictTerm; Dictionary?: Dictionary; SetItems?: Array<{ ExternalValue?: string; InternalValue?: string }> },
    responseTypeName: string,
    pickedRow: FocusCriteriaDefnCriteria | undefined
  ): void {
    const serverFieldType = ruleCondition.FieldType?.Name ?? '';
    const serverDict = ruleCondition.Dictionary ?? null;
    const serverSetItems = ruleCondition.SetItems ?? null;
    let changed = false;
    if (serverFieldType && serverFieldType !== responseTypeName) {
      this.condition.get('FieldType')?.setValue({ OID: 0, Code: '', Name: serverFieldType });
      changed = true;
    }
    if (serverDict && serverDict !== (pickedRow?.DictionaryNumber as Dictionary)) {
      this.condition.get('Dictionary')?.setValue(serverDict);
      changed = true;
    }
    if (serverSetItems?.length) {
      this.condition.get('SetItems')?.setValue(serverSetItems);
      changed = true;
    }
    if (changed) {
      this.rebuildPickerDomains();
      this.cdRef.markForCheck();
    }
  }

  /** `Comparison = Field` value pick — the value slot is another Focus field, so keep `FieldID` and
   * `FieldTerm` in step exactly as the condition field does. */
  /** Comparison = Field pick. Persisted the way legacy does (`UserFormDefinition.vb:15090-15100`): a
   * Database Appvar target (OID > 49999) goes in `ApplicationVariable`, any other field in `FieldTerm` +
   * `FieldID` — and the unused slot is cleared, so a re-pick across the two kinds never leaves a stale one
   * behind. Writing an appvar into `FieldTerm`/`FieldID` instead was dropped on save, so the reopened rule
   * showed an empty Field. */
  public onValueFieldChange(index: number, term: DictTerm): void {
    const fieldId = this.resolveCriteriaFieldId(term);
    const group = this.valuesArray?.at(index) as FormGroup;
    const heldId =
      Number(group?.get('FieldID')?.value) || Number((group?.get('ApplicationVariable')?.value as DictTerm)?.OID) || 0;
    // Ignore the initial `[value]`-bind echo (see `onFieldChange`).
    if (fieldId === heldId) {
      return;
    }
    const picked: DictTerm = { OID: fieldId, Code: '', Name: term?.Name ?? '' };
    if (fieldId > CONDITION_APPVAR_MIN_OID) {
      group?.get('ApplicationVariable')?.setValue(picked);
      group?.get('FieldTerm')?.setValue(null);
      group?.get('FieldID')?.setValue(0);
    } else {
      group?.get('FieldID')?.setValue(fieldId);
      group?.get('FieldTerm')?.setValue(picked);
      group?.get('ApplicationVariable')?.setValue(null);
    }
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
      (!!serverId && this.conditionFields.find((c) => Number(c?.FieldID) === serverId)) ||
      (!!name && this.conditionFields.find((c) => (c?.Criteria ?? '').trim().toUpperCase() === name));
    return Number((match as FocusCriteriaDefnCriteria)?.FieldID) || serverId;
  }

  /** The field's own coded-value domain as a local `cm-dictionarylocal` data source — legacy's
   * `CondObj.DictDataValueSource` fed to `dicCondValue` with `UseLocalDataSource = True`
   * (`UserFormDefinition.vb:13861-13868`, :14160-14167). Each option gets a **stable synthetic OID**
   * (its 1-based index): `cm-dictionarylocal` blanks any term whose `OID === 0` (`dictionarylocal.component
   * .ts:320-322`), so a code-only value (RADIO GROUP / CATEGORICAL values have no server OID) would never
   * display without one. The OID is display-only — the coded value persists via `FieldTerm`/`UserEntered`
   * (see {@link onDictLocalValueChange}). */
  public get categoricalValueDict(): DictLookupAndLookupResults {
    return {
      Results: {
        Title: '',
        ColumnHeaders: ['Name'],
        NumResults: this.categoricalValueOptions.length,
        Results: this.categoricalValueOptions.map((o, i) => ({ OID: i + 1, Code: o.key, Name: o.text })),
      },
    };
  }

  /** The coded value a `'dictionary'` (CATEGORICAL / RADIO GROUP) value row holds. Legacy persists it in
   * `FieldTerm.Name` and `UserEntered` (save `UserFormDefinition.vb:15032-15080` / :15289-15300, load
   * :16571-16575), so read those first; `DictionaryTerm.Code` is the slot this editor previously wrote and is
   * kept only as a last fallback for a rule still held in that shape. */
  private dictLocalHeldCode(group: FormGroup): string {
    const fieldTerm = group?.get('FieldTerm')?.value as DictTerm;
    const dictTerm = group?.get('DictionaryTerm')?.value as DictTerm;
    const userEntered = group?.get('UserEntered')?.value as string;
    return String(fieldTerm?.Name || userEntered || dictTerm?.Code || '');
  }

  /** The option id (`FieldTerm.OID` / `FieldID` — the CATEGORICAL `Identifier` / RADIO GROUP `RadioButtonID`)
   * a `'dictionary'` value row holds, or `undefined` when none was persisted (e.g. a rule held in the old
   * `DictionaryTerm` shape). */
  private dictLocalHeldId(group: FormGroup): string | undefined {
    const id = Number((group?.get('FieldTerm')?.value as DictTerm)?.OID) || Number(group?.get('FieldID')?.value) || 0;
    return id > 0 ? String(id) : undefined;
  }

  /** The `DictTerm` a `'dictionary'` (CATEGORICAL / RADIO GROUP) value row shows — the persisted coded value
   * (see {@link dictLocalHeldCode}) resolved back to its option so `cm-dictionarylocal` can render it, carrying
   * the matching synthetic OID (see {@link categoricalValueDict}) so the control doesn't treat it as blank. */
  public dictLocalValueTerm(index: number): DictTerm {
    const code = this.dictLocalHeldCode(this.valuesArray?.at(index) as FormGroup);
    if (!code) {
      return { OID: 0, Code: '', Name: '' };
    }
    const i = this.categoricalValueOptions.findIndex((o) => o.key === code);
    return { OID: i >= 0 ? i + 1 : 0, Code: code, Name: i >= 0 ? this.categoricalValueOptions[i].text : code };
  }

  /** A `'dictionary'` (CATEGORICAL / RADIO GROUP) value pick from the local dictionary lookup — written to the
   * slots legacy persists: `FieldTerm = {OID: option id, Name: coded value}`, `FieldID = option id` and
   * `UserEntered = coded value` (the string the Cache evaluator reads) — `UserFormDefinition.vb:15032-15080`
   * CATEGORICAL, :15289-15300 RADIO GROUP. `DictionaryTerm` is cleared: it is not round-tripped for these
   * types, so a value held only there saved blank and the rule never fired. */
  public onDictLocalValueChange(index: number, term: DictTerm): void {
    const code = term?.Code ? String(term.Code) : '';
    const group = this.valuesArray?.at(index) as FormGroup;
    // Ignore `cm-dictionarylocal`'s `[value]`-bind echo on re-entering Edit: re-writing the held code
    // would needlessly dirty the rule. A genuine re-pick has a different code and proceeds.
    if (code === this.dictLocalHeldCode(group)) {
      return;
    }
    const option = this.categoricalValueOptions.find((o) => o.key === code);
    const optionId = Number(option?.id) || 0;
    group?.get('FieldTerm')?.setValue(code ? { OID: optionId, Code: '', Name: code } : null);
    group?.get('FieldID')?.setValue(code ? optionId : 0);
    group?.get('UserEntered')?.setValue(code);
    group?.get('DictionaryTerm')?.setValue(null);
    this.condition.markAsDirty();
  }

  /** The `DictTerm` a `'dictlookup'` value row shows — the persisted `DictionaryTerm` (a dictionary term
   * picked from the field's own dictionary; a user/role for the system field, a coded term for a Select
   * Single / Drop Down Single Select field). */
  public dictLookupValueTerm(index: number): DictTerm {
    return (this.valuesArray?.at(index) as FormGroup)?.get('DictionaryTerm')?.value as DictTerm;
  }

  /** A `'dictlookup'` value pick — a term from the field's own dictionary (a user/role, or a Select Single /
   * Drop Down Single Select coded term), written to `DictionaryTerm` (OID + display name, no `Code`) to
   * mirror legacy's SELECT-SINGLE Value save `dic.OID = dicCondValue.OID; dic.Name = dicCondValue.Text;
   * RuleCondval.DictionaryTerm = dic` (`UserFormDefinition.vb:15400-15414`) — the same slot the load reads
   * back, so it round-trips. */
  public onDictLookupValueChange(index: number, term: DictTerm): void {
    const group = this.valuesArray?.at(index) as FormGroup;
    const oid = Number(term?.OID) || 0;
    const held = group?.get('DictionaryTerm')?.value as DictTerm;
    // Ignore `cm-dictionary`'s initial `[value]`-bind echo (see `onFieldChange`): re-entering Edit re-binds
    // the held term, and re-writing it would needlessly dirty the rule. Only a genuine re-pick proceeds.
    if (oid === (Number(held?.OID) || 0) && (term?.Name ?? '') === (held?.Name ?? '')) {
      return;
    }
    group?.get('DictionaryTerm')?.setValue({ OID: oid, Code: '', Name: term?.Name ?? '' });
    group?.get('UserEntered')?.setValue('');
    this.condition.markAsDirty();
  }

  /** A fixed-list value pick (Yes/No family, Checkbox) — writes the selected display literal to
   * `UserEntered`, mirroring legacy's `RuleCondval.UserEntered = cboCondValue.Text`
   * (`UserFormDefinition.vb:15578`). */
  public onSelectValueChange(index: number, key: string): void {
    // Ignore `sympl-dropdown`'s empty re-bind echo (see `onOperatorChange`): an empty echo on re-entering
    // Edit would blank the persisted value. `showClear` is off, so a real pick is never empty, and the
    // `<blank>` option is a non-empty literal, so it is not swallowed here.
    const group = this.valuesArray?.at(index) as FormGroup;
    if (!key || key === (group?.get('UserEntered')?.value ?? '')) {
      return;
    }
    group?.get('UserEntered')?.setValue(key);
    this.condition.markAsDirty();
  }

  /** The currently-selected literal for a fixed-list value row, for the dropdown's `[value]` — read from
   * `UserEntered`, the slot legacy persists (`UserFormDefinition.vb:16889`). */
  public selectValueKey(index: number): string {
    return String((this.valuesArray?.at(index) as FormGroup)?.get('UserEntered')?.value ?? '');
  }

  /** Splits a COMBINED DATE/TIME row's persisted `UserEntered` into its `[date, time]` parts. Legacy joins
   * the two controls as `datCondValue.Text & "#" & timCondValue.Text` (`UserFormDefinition.vb:15104`) and
   * splits back on '#' when loading (:16357-16360). A value with no '#' (e.g. a date saved by the earlier
   * date-only editor) is treated as the date part, so old data still shows. */
  private dateTimeParts(index: number): [string, string] {
    const raw = String((this.valuesArray?.at(index) as FormGroup)?.get('UserEntered')?.value ?? '');
    const hashIdx = raw.indexOf('#');
    if (hashIdx < 0) {
      return [raw, ''];
    }
    return [raw.substring(0, hashIdx), raw.substring(hashIdx + 1)];
  }

  /** The date portion of a COMBINED DATE/TIME value row, for the `cm-date`'s `[value]`. */
  public dateTimeDatePart(index: number): string {
    return this.dateTimeParts(index)[0];
  }

  /** The time portion of a COMBINED DATE/TIME value row, for the `cm-time`'s `[value]`. */
  public dateTimeTimePart(index: number): string {
    return this.dateTimeParts(index)[1];
  }

  /** Recombines the date + time parts into the one persisted `UserEntered` slot as `date#time` — matching
   * legacy's save format (`UserFormDefinition.vb:15104`). When both parts are empty the slot is cleared to
   * `''` (not a bare `'#'`), so the mandatory-value check ({@link valueMissing}) still treats it as empty. */
  private setDateTime(index: number, date: string, time: string): void {
    const group = this.valuesArray?.at(index) as FormGroup;
    const d = date ?? '';
    const t = time ?? '';
    const combined = d || t ? `${d}#${t}` : '';
    // Ignore the initial `[value]`-bind echo: a control re-emits `changed` on bind, and rewriting the same
    // value would needlessly dirty the rule.
    if (combined === (group?.get('UserEntered')?.value ?? '')) {
      return;
    }
    group?.get('UserEntered')?.setValue(combined);
    this.condition.markAsDirty();
  }

  /** `cm-date` change for a COMBINED DATE/TIME row — preserves the existing time part. */
  public onDateTimeDateChange(index: number, date: string): void {
    this.setDateTime(index, date, this.dateTimeParts(index)[1]);
  }

  /** `cm-time` change for a COMBINED DATE/TIME row — preserves the existing date part. */
  public onDateTimeTimeChange(index: number, time: string): void {
    this.setDateTime(index, this.dateTimeParts(index)[0], time);
  }

  /** The first box's label for a two-box ELAPSED editor — legacy's `lblCondHour`
   * (`UserFormDefinition.vb:14051`, :14058): "Days" for ELAPSED COMBINED DAYS/TIME, "Hours" for ELAPSED TIME. */
  public get elapsedPart1Label(): string {
    return this.valueKind === 'elapsedtime' ? 'Hours' : 'Days';
  }

  /** The second box's label for a two-box ELAPSED editor — legacy's `lblCondMinute`
   * (`UserFormDefinition.vb:14052`, :14059): "Hours" for ELAPSED COMBINED DAYS/TIME, "Minutes" for ELAPSED TIME. */
  public get elapsedPart2Label(): string {
    return this.valueKind === 'elapsedtime' ? 'Minutes' : 'Hours';
  }

  /** Splits a two-box ELAPSED row's stored `UserEntered` total into its `[part1, part2]` display values,
   * mirroring legacy's load math (`UserFormDefinition.vb:16466-16508`). ELAPSED TIME stores total minutes
   * (`hours*60 + minutes`), so it splits back to `[hours, minutes]`; ELAPSED COMBINED DAYS/TIME stores total
   * hours (`days*24 + hours`, possibly decimal), splitting to `[days, hours]` with the fractional hours
   * preserved. An unparseable total falls through to `[raw, '']` so nothing is silently discarded. */
  private decomposeElapsed(index: number): [string, string] {
    const raw: string = ((this.valuesArray?.at(index) as FormGroup)?.get('UserEntered')?.value ?? '')
      .toString()
      .trim();
    if (!raw) {
      return ['', ''];
    }
    if (this.valueKind === 'elapsedtime') {
      const totalMinutes = parseInt(raw, 10);
      if (isNaN(totalMinutes)) {
        return [raw, ''];
      }
      return [String(Math.trunc(totalMinutes / 60)), String(totalMinutes % 60)];
    }
    // ELAPSED COMBINED DAYS/TIME — total hours (integer or decimal). Legacy splits the whole-hours part into
    // days/hours and re-appends the decimal fraction onto the hours box (`UserFormDefinition.vb:16477-16507`).
    if (raw.indexOf('.') >= 0) {
      const [left, right] = raw.split('.');
      const leftNum = parseInt(left, 10);
      if (!isNaN(leftNum)) {
        return [String(Math.trunc(leftNum / 24)), `${leftNum % 24}.${right}`];
      }
      return ['0', `0.${right}`];
    }
    const totalHours = parseInt(raw, 10);
    if (isNaN(totalHours)) {
      return [raw, ''];
    }
    return [String(Math.trunc(totalHours / 24)), String(totalHours % 24)];
  }

  /** Recomposes the two ELAPSED box controls into the single stored `UserEntered` total, mirroring legacy's
   * save math (`UserFormDefinition.vb:15205-15228`): ELAPSED TIME → `hours*60 + minutes`; ELAPSED COMBINED
   * DAYS/TIME → `days*24 + hours`. Both boxes empty clears the slot to `''` (not `'0'`) so the mandatory-value
   * check ({@link valueMissing}) still treats the row as empty. A non-numeric part is left uncomposed so the
   * box control's own integer/numeric validator surfaces the error rather than storing `NaN`. The two boxes
   * bind by `formControlName` to the transient `ElapsedPart1`/`ElapsedPart2` controls (validated per box); only
   * the composed `UserEntered` reaches the save DTO. */
  public onElapsedPartChange(index: number): void {
    const group = this.valuesArray?.at(index) as FormGroup;
    const p1 = (group?.get('ElapsedPart1')?.value ?? '').toString().trim();
    const p2 = (group?.get('ElapsedPart2')?.value ?? '').toString().trim();
    let combined = '';
    if (p1 !== '' || p2 !== '') {
      const n1 = Number(p1 || 0);
      const n2 = Number(p2 || 0);
      if (isNaN(n1) || isNaN(n2)) {
        // Leave the raw value in place; the part controls' Integer/Numeric validators flag it inline.
        combined = p1 || p2;
      } else if (this.valueKind === 'elapsedtime') {
        combined = String(Math.trunc(n1) * 60 + n2);
      } else {
        combined = String(Math.trunc(n1) * 24 + n2);
      }
    }
    if (combined === (group?.get('UserEntered')?.value ?? '')) {
      return;
    }
    group?.get('UserEntered')?.setValue(combined, { emitEvent: false });
    this.condition.markAsDirty();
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
    // A `Has Any/No Value` ↔ value-taking operator switch changes the value editor kind; keep the TIME
    // validator in step even on the paths above that don't call `resetValues`.
    this.syncValueValidators();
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
    // A newly-added row's `UserEntered` needs the TIME validator too when the editor kind is 'time'.
    this.syncValueValidators();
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

  /** The read-only summary's field name. Mirrors {@link fieldTerm}: a hydrated condition often arrives with
   * only `FieldID` set (the GET populates the value's `DictionaryTerm.Name` and the action's `FieldTerm`,
   * but leaves the *condition* field's `FieldTerm.Name` blank), so fall back to resolving the id against the
   * field options — otherwise the View pane renders "When <blank> Equal <value>". */
  public get fieldLabel(): string {
    const stored = (this.condition?.get('FieldTerm')?.value as DictTerm)?.Name as string;
    return stored || (this.fieldTerm?.Name as string) || '';
  }

  private refreshOperators(): void {
    const fieldId = this.effectiveFieldId;
    const field = this.conditionFields.find((c) => Number(c?.FieldID) === fieldId);
    const fieldName = field?.Criteria
      || (this.condition?.get('FieldTerm')?.value as DictTerm)?.Name
      || '';
    this.responseType = this.rulesTabService.resolveResponseType(
      field?.ResponseValidation?.Name ?? '',
      fieldName
    );
    this.operatorOptions = this.rulesTabService.getOperatorsForResponseType(this.responseType);
  }

  private refreshCategoricalOptions(): void {
    const fieldId = this.effectiveFieldId;
    const options = this.rulesTabService.getCategoricalValueOptions(fieldId, this.conditionFields) ?? [];
    // A DB Appvar dictionary field's coded-value domain isn't returned by the supplemental fetch, so a
    // stored value (e.g. `Caucasian`) would have no matching option and the dropdown would read blank.
    // Guarantee every already-selected coded value is displayable by folding it into the option list.
    const merged = [...options];
    // Only a coded ('dictionary') row's held value is a member of this domain — a text/field row's
    // `UserEntered`/`FieldTerm` must not leak into it.
    // Keep the held option id so re-picking a folded value (another In List row's, or one absent from the
    // current option list) writes its real `FieldTerm.OID`/`FieldID` rather than 0.
    const heldRows = this.valueKind === 'dictionary' ? (this.valuesArray?.controls ?? []) : [];
    heldRows.forEach((c) => {
      const key = this.dictLocalHeldCode(c as FormGroup);
      if (key && !merged.some((o) => o.key === key)) {
        const id = this.dictLocalHeldId(c as FormGroup);
        merged.push({ key, text: key, ...(id ? { id } : {}) });
      }
    });
    this.categoricalValueOptions = merged;
  }

  private resetValues(): void {
    this.valuesArray?.clear();
    this.valuesArray?.push(this.rulesTabService.buildConditionValueGroup());
    this.syncValueValidators();
  }
}
