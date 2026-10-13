import { Injectable, Signal, computed, signal } from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import {
  Dictionary,
  DictTerm,
  FocusCriteriaDefnCriteria,
  FocusDefnCriteriaOrigin,
  RuleAction,
  RuleOperator,
  UserFormDefnCondDataBaseFields,
  UserFormDefnRule,
  UserFormDefnRuleAction,
  UserFormDefnRuleActionAvailAppVars,
  UserFormDefnRuleCondition,
  UserFormDefnRuleConditionValue,
} from 'projects/cm-midas-api';
import { Observable, Subject } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum, DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';

/** Option shape consumed by `cm-staticdropdown` (`[optionList]`). */
export interface RuleOption {
  key: string;
  text: string;
  /** The coded option's own identifier (CATEGORICAL `Identifier` / RADIO GROUP `RadioButtonID`) — the
   * value legacy persists as the condition value's `FieldTerm.OID`/`FieldID`. Absent for other lists. */
  id?: string;
}

/** One application-variable action field, mapped from `UserFormDefnRuleActionAppVar`. `responseType` is
 * the app-var's field type name (`AppVarFieldType.Name`), used to run the same per-action response-type
 * exclusion the definition's criteria go through. */
export interface RuleActionAppVarField {
  fieldId: number;
  name: string;
  responseType: string;
}

/** The two `EventType` strings the legacy resx value list stores — NOT the `RuleEvent` enum names.
 * `UserFormDefinition.vb` writes these literal strings into `UserFormDefnRule.EventType`, so the
 * round-trip depends on them being byte-identical (see the task's legacy round-trip contract).
 *
 * KNOWN UNRESOLVED PARITY RISK — `UserFormDefinition.vb:15637` reads
 * `Rule.EventType = grdRules.CellText(APPLYRULE_COLIDX, nRow).Replace("/", "")`, i.e. legacy hands the
 * *slashless* `On LoadChange` to `UserFormDefnSet`, whereas this tab sends `On Load/Change` verbatim.
 * Which form is canonical on the wire cannot be settled from either repo: the display↔storage translation
 * lives in `TranslateEnum^mmUserFormDefnRules`, Cache-side (legacy's own comment at
 * `UserFormDefinition.vb:8713-8718` says exactly that), and neither the WebAPI setter nor
 * `FocusController.SetUserFormDefinition` touches the value. The literal here follows the task's closed
 * divergence decision (D-row: persist the resx strings). It needs **one live round-trip** — save a rule
 * here, reopen it in the WinForms client — to confirm the `Apply Rule` cell repopulates; a mismatch shows
 * up as a rule that saves cleanly and then never fires. */
export const RULE_EVENT_ON_LOAD_CHANGE = 'On Load/Change';
export const RULE_EVENT_ON_SAVE = 'On Save';

/** `Apply Rule` column domain. */
export const RULE_EVENT_OPTIONS: RuleOption[] = [
  { key: RULE_EVENT_ON_LOAD_CHANGE, text: RULE_EVENT_ON_LOAD_CHANGE },
  { key: RULE_EVENT_ON_SAVE, text: RULE_EVENT_ON_SAVE },
];

/** Legacy's `msRootLogicalOperator` domain — the strings stored on `LogicalOperator`. */
export const LOGICAL_AND = 'And';
export const LOGICAL_OR = 'Or';

/** Verbatim legacy mandatory messages (`MandatoryActionValues`:14615, `MandatoryCondValues`:14695,
 * `grdRules_BeforeRowColChange`:20502, `grdRules_BeforeColUpdate`:20819). These are the user-visible
 * contract — reuse the strings rather than re-wording them. */
export const RuleMessages = {
  actionMandatory: (ruleName: string) => `An Action is mandatory for Rule ${ruleName}.`,
  setValueFieldMandatory: 'A Focus Field is mandatory for Action Set Value.',
  actionValueMandatory: (field: string) => `An Action value is mandatory for Focus Field ${field}.`,
  valueMandatoryForAction: (actionType: string) => `A value is mandatory for Action ${actionType}.`,
  condFieldMandatory: 'A Field entry is mandatory for a Condition.',
  condFieldMandatoryDelete:
    'A Field entry is mandatory for a Condition.  If you want to delete it use the Delete Condition button.',
  condMandatoryForField: (field: string) => `A Condition is mandatory for Field ${field}.`,
  condValueMandatoryForField: (kind: 'value' | 'field', field: string) =>
    `A Condition ${kind} is mandatory for Field ${field}.`,
  atLeastOneCondition: (ruleName: string) => `At least one Condition is required for Rule ${ruleName}.`,
  applyAlwaysVsPreventSave: 'Apply Always cannot be selected when the Action is Prevent Save.',
  /** Legacy `OKToRemoveConditions`:15838 — the confirm shown when checking Apply Always would discard an
   * existing condition tree. Verbatim legacy wording (the "Apply Always" phrasing matches the sibling
   * `applyAlwaysVsPreventSave` message). */
  applyAlwaysDeletesConditions: (ruleName: string) =>
    `Checking Apply Always will delete all Conditions and Condition values for Rule ${ruleName}.`,
  /** Legacy `OKToRemoveCondValues("Field for this Condition", …)` (`UserFormDefinition.vb:14579`) — the
   * confirm shown when changing an already-configured condition's Field discards its operator and values.
   * Verbatim legacy wording. */
  condFieldChangeDeletesValues:
    'If you change the Field for this Condition, current Condition values will be deleted.',
  /** Legacy `OKToRemoveActionValues(True, "Apply Rule Entry")` (`UserFormDefinition.vb:13465`, called from
   * `grdRules_BeforeColUpdate`:20836/20855) — the confirm shown when changing a rule's Apply Rule would
   * discard an action the new event type no longer offers. Verbatim legacy wording. */
  applyRuleChangeDeletesActions: 'If you change the Apply Rule Entry, the current Action values will be deleted.',
};

/** The six ordered comparisons legacy offers as a block. */
const SIX_COMPARISONS: RuleOperator[] = [
  RuleOperator.Equal,
  RuleOperator.NotEqual,
  RuleOperator.GreaterThan,
  RuleOperator.GreaterThanOrEqual,
  RuleOperator.LessThan,
  RuleOperator.LessThanOrEqual,
];
const EQUALITY_ONLY: RuleOperator[] = [RuleOperator.Equal, RuleOperator.NotEqual];
const HAS_VALUE: RuleOperator[] = [RuleOperator.HasAnyValue, RuleOperator.HasNoValue];
const IN_LIST: RuleOperator[] = [RuleOperator.InList, RuleOperator.NotInList];

/** Display labels for `RuleOperator`, matching legacy's `cboCondType` item text (D-17: legacy's
 * labels and domain win over the UX prototype's flat 10-item list). */
const OPERATOR_LABELS: Partial<Record<RuleOperator, string>> = {
  Equal: 'Equal',
  NotEqual: 'Not Equal',
  GreaterThan: 'Greater Than',
  GreaterThanOrEqual: 'Greater Than Or Equal',
  LessThan: 'Less Than',
  LessThanOrEqual: 'Less Than Or Equal',
  HasAnyValue: 'Has Any Value',
  HasNoValue: 'Has No Value',
  InList: 'In List',
  NotInList: 'Not In List',
};

/** Display labels for `RuleAction`, verbatim from legacy `UpdatecboActionTypes` (:13586) — D-18
 * closed this in legacy's favour, so `Invisible` stays `Invisible` and `Read only` is never offered. */
const ACTION_LABELS: Partial<Record<RuleAction, string>> = {
  Disable: 'Disable',
  DisableAndDelete: 'Disable And Delete',
  Enable: 'Enable',
  Invisible: 'Invisible',
  InvisibleAndDelete: 'Invisible And Delete',
  Visible: 'Visible',
  Mandatory: 'Mandatory',
  NotMandatory: 'Not Mandatory',
  SetValue: 'Set Value',
  Warning: 'Warning',
  PreventSave: 'Prevent Save',
};

/** `ON LOAD/CHANGE` action domain, in legacy's order. */
const ON_LOAD_CHANGE_ACTIONS: RuleAction[] = [
  RuleAction.Disable,
  RuleAction.DisableAndDelete,
  RuleAction.Enable,
  RuleAction.Invisible,
  RuleAction.InvisibleAndDelete,
  RuleAction.Visible,
  RuleAction.Mandatory,
  RuleAction.NotMandatory,
  RuleAction.SetValue,
  RuleAction.Warning,
];

/** `ON SAVE` action domain. `Prevent Save` is offered only when `Apply Always` is off. */
const ON_SAVE_ACTIONS: RuleAction[] = [RuleAction.PreventSave, RuleAction.Warning];

/** The eight field-list actions — those whose payload is `FieldIDs[]` rather than a message or a value. */
const FIELD_LIST_ACTIONS: RuleAction[] = [
  RuleAction.Invisible,
  RuleAction.InvisibleAndDelete,
  RuleAction.Visible,
  RuleAction.Enable,
  RuleAction.Disable,
  RuleAction.DisableAndDelete,
  RuleAction.Mandatory,
  RuleAction.NotMandatory,
];

/** Actions whose payload is the free-text `Message` (`wpActionMessage`, MaxLength 240). */
const MESSAGE_ACTIONS: RuleAction[] = [RuleAction.PreventSave, RuleAction.Warning];

/** Action-field response-type exclusion filters. A field whose response type appears in the filter is
 * **excluded** from that action's field list. Transcribed from legacy `UserFormDefinition.vb:5820-5867`
 * and reconciled against the Rules spec matrix (`Rules(Focus Fields).csv`). The one deliberate divergence
 * from legacy is `Enable` + `Computed` — see {@link FILTER_ENABLE}. */
const FILTER_HIDE_VIS = ['HTML CODE'];
const FILTER_DELETE = [
  ...FILTER_HIDE_VIS,
  'IMAGE',
  'LINE',
  'LABEL',
  'SPACE',
  'CATEGORICAL',
  'COMPUTED',
  'ELAPSED DAYS',
  'ELAPSED TIME',
  'ELAPSED COMBINED DAYS/TIME',
];
/** `Disable` / `Disable And Delete` — the calculated types (incl. `COMPUTED`) are excluded, matching both
 * legacy and the spec matrix's `Disable` row. */
const FILTER_DISABLE = FILTER_DELETE;
/** `Enable` — identical to `FILTER_DISABLE` **except `COMPUTED` is allowed**. Legacy shared one list for
 * Enable and Disable (`msActionEnableDisableFilter = msActionDeleteFilter`, a 5/09 bug-4127 change that
 * added the calculated types to both), but the Rules spec matrix (`Rules(Focus Fields).csv`, "Enable" row)
 * allows Enable on a Computed field while every other enable/disable-family action forbids it. The spec
 * wins here. */
const FILTER_ENABLE = FILTER_DISABLE.filter((t) => t !== 'COMPUTED');
const FILTER_SET_VALUE = [
  ...FILTER_DELETE,
  'COMMENTS',
  'COMBINED DATE/TIME',
  'DATE',
  'GRID',
  'GROUP',
  'MULTI-TEXT',
  'TAB',
  'TEXT',
  'TIME',
  'WORD PROCESSING',
];
const FILTER_MAND_NOT_MAND = [...FILTER_DELETE, 'CHECKBOX', 'GROUP', 'TAB'];

/** Response types for which `Set Value` is exempt from the mandatory-value check — legacy's
 * `msAllowBlankSetValue` (`UserFormDefinition.vb:5867`), which lists
 * `NUMERIC, SELECT SINGLE, DROP DOWN SINGLE SELECT, SELECT MULTIPLE, RADIO GROUP`.
 *
 * **Intended divergence:** the three SELECT-family types are NOT exempt here. A `Set Value` with no value
 * is a rule that does nothing, and on a dictionary-backed field the value is *picked*, not typed — there is
 * no "typed it and it didn't take" case to be lenient about. Legacy's exemption let Done close the panel
 * silently on a blank dictionary value, leaving an inert rule with no cue that anything was missing; the
 * `Value` label carried its mandatory asterisk regardless, so the UI already promised this rule.
 * RADIO GROUP is likewise required (its value is picked from the field's own coded options). `NUMERIC` keeps
 * legacy's exemption: its value is free text, and a blank one is how legacy clears a numeric field. */
const ALLOW_BLANK_SET_VALUE = ['NUMERIC'];

/** Response types that offer the `Value` / `Field` comparison choice — legacy's `lblComparison` +
 * `rbValue`/`rbField` pair (`PositionConditionControls`:13771). Per the Rules spec (Rules.xlsx,
 * "Condition Comparison": these are the rows where both `Value = Y` and `Field = Y`), the comparison can
 * target another Focus field of a compatible type, so the radio is shown. Every other response type is
 * value-only and shows no radio. `Focus Number of Episodes` is a system field that reports a `NUMERIC`
 * response type, so it is covered by `NUMERIC`. */
const COMPARISON_CHOICE_RESPONSE_TYPES = [
  'DATE',
  'COMBINED DATE/TIME',
  'NUMERIC',
  'TEXT',
  'TIME',
  'DROP DOWN SINGLE SELECT',
  'SELECT SINGLE',
];

/** Response types legacy excludes from the condition field-name picker — a field of one of these types
 * can never be a rule condition (`CreateConditionObj`, `UserFormDefinition.vb:12645`). */
const CONDITION_INELIGIBLE_RESPONSE_TYPES = [
  'HTML CODE',
  'LINE',
  'LABEL',
  'IMAGE',
  'GRID',
  'GROUP',
  'SPACE',
  'TAB',
];

/** Response types that carry a **dictionary/coded** value domain — legacy fills the condition value slot
 * from the field's own value list (`CondObj.DictDataValueSource`, `PositionConditionControls`:13771)
 * rather than a free-text box. A value here is a coded `DictionaryTerm`, not a typed string. */
const CATEGORICAL_RESPONSE_TYPES = [
  'CATEGORICAL',
  'RADIO GROUP',
  'SELECT SINGLE',
  'DROP DOWN SINGLE SELECT',
  'SELECT MULTIPLE',
  'SET',
];

/** Fixed value-dropdown items for the Yes/No family and Checkbox response types — legacy's `cboCondValue`
 * items, transcribed verbatim from `UserFormDefinition.vb:14479-14503` (note `N/A` with the slash and the
 * literal `<blank>`). These are value-only types (Equal / Not Equal only, no Field comparison); legacy
 * persists the selected item's display text directly to `UserEntered` (save `:15578`, load `:16889`), so
 * the option key === text === stored literal — the same slot the free-text value box already writes. */
const FIXED_VALUE_OPTIONS: Record<string, string[]> = {
  'YES/NO': ['Yes', 'No'],
  'YES/NO/BLANK': ['Yes', 'No', '<blank>'],
  'YES/NO/NA/BLANK': ['Yes', 'No', 'N/A', '<blank>'],
  'YES/NO/UNKNOWN': ['Yes', 'No', 'Unknown'],
  'YES/NO/UNKNOWN/BLANK': ['Yes', 'No', 'Unknown', '<blank>'],
  CHECKBOX: ['True', 'False'],
};

/** The kind of editor the condition value slot must render, resolved from the field's response type and
 * the chosen comparison. Legacy's `PositionConditionControls` swaps between these; the target renders
 * one control per kind rather than a single text box (the "date/categorical value saves blank" gap).
 * `'select'` is a fixed-list dropdown that writes `UserEntered` (Yes/No family, Checkbox); `'dictionary'`
 * is a coded dropdown that writes `DictionaryTerm` from a **local** coded list (Categorical, Radio Group);
 * `'dictlookup'` is a live **dictionary lookup** bound to the field's own dictionary, also writing
 * `DictionaryTerm` (Select Single, Drop Down Single Select — legacy's `dicCondValue` with
 * `Dictionary = CondObj.Dictionary`, `UserFormDefinition.vb:14290-14309`). */
export type ConditionValueKind =
  | 'none'
  | 'field'
  | 'dictionary'
  | 'dictlookup'
  | 'select'
  | 'numeric'
  | 'date'
  | 'datetime'
  | 'time'
  | 'integer'
  | 'elapsedtime'
  | 'elapsedcombined'
  | 'text';

/** The name of the special "Current User and Role" system condition field. Its value is picked from a
 * users/roles dictionary rather than a typed literal or a customization list — legacy renders the standard
 * `dicCondValue` dictionary picker for it (`UserFormDefinition.vb`, help "Defining an If Statement with
 * Users and Roles"). Matched case-insensitively on the field name. */
const USER_ROLE_CONDITION_FIELD = 'CURRENT USER AND ROLE';

/** Empty `DictTerm`, matching `MidasTabComponent.emptyDictEntry`. */
const EMPTY_DICT: DictTerm = { OID: 0, Code: '', Name: '' };

/** The three modes the rule builder pane can be in. Defined here (the service) so external
 * consumers can read `RulesTabService.builderMode` without importing the component. */
export type RuleBuilderMode = 'empty' | 'view' | 'edit';

/**
 * Form model + legacy business-logic owner for the Form Definition **Rules** tab.
 *
 * Everything about the shape of a rule lives here rather than in the components, for the same reason
 * `FieldTabService` owns the Fields tab's row builder: the grid, the rule builder and the parent's
 * save path all have to agree on it, and three copies would drift.
 *
 * The one rule that governs every mapping here: **round-trip everything**. `UserFormDefnRule` carries
 * server-supplied metadata the builder only reads (`FieldType`, `SetItems`, `Dictionary`) and flags the
 * UI renders read-only (`SystemRule`) — dropping any of them is the CF-018 / CF-027 silent-data-loss
 * shape, and for `SystemRule` specifically it would silently demote CDSS content into a customer rule.
 */
/** R-2 (legacy `CreateActionFieldsLists` `UserFormDefinition.vb:11700-11716`): RDE module fields that are
 * never a rule-action target when DB-mandatory. */
export const RDE_MODULE_ACTION_EXCLUDED: readonly string[] = [
  'Facility',
  'Event No.',
  'Event Date',
  'Non-Patient Name',
  'Event Number',
];

/** R-9 (legacy L-R8, D-17): the per-origin integrity-check title and definition name. */
export interface RuleIntegrityTitles {
  title: string;
  conditionTitle: string;
  definitionName: string;
}

const RDE_INTEGRITY_TITLES: Partial<Record<FocusDefnCriteriaOrigin, RuleIntegrityTitles>> = {
  [FocusDefnCriteriaOrigin.RiskManagement]: {
    title: 'RDE Risk Management Rule Integrity Check',
    conditionTitle: 'RDE Risk Management Rule Condition Integrity Check',
    definitionName: 'RDE Risk Management Definition',
  },
  [FocusDefnCriteriaOrigin.PatientRelations]: {
    title: 'RDE Patient Relations Rule Integrity Check',
    conditionTitle: 'RDE Patient Relations Rule Condition Integrity Check',
    definitionName: 'RDE Patient Relations Definition',
  },
  // D-17: blank in legacy; follows the Risk / Pat Rel pattern.
  [FocusDefnCriteriaOrigin.RiskRdeEmphealth]: {
    title: 'RDE Employee Health Rule Integrity Check',
    conditionTitle: 'RDE Employee Health Rule Condition Integrity Check',
    definitionName: 'RDE Employee Health Definition',
  },
};

/** Escapes a user-entered name before it goes into a `[innerHTML]` message. */
export const escapeRuleMessageHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

@Injectable({ providedIn: 'root' })
export class RulesTabService {
  private customValidators = new CMValidators();

  // ---------------------------------------------------------------------------------------------
  // Supplemental field domains (fetched per definition on load)
  // ---------------------------------------------------------------------------------------------

  /** Extra comparison targets for a condition's **field-to-field** value slot. Legacy fetches these via
   * `UserFormDefnCondDBFieldsGet` (`UserFormDefinition.vb:11388`) — the definition's underlying database
   * fields, grouped by response type — and offers them alongside the definition's own criteria when the
   * condition compares one field against another. Populated by {@link setCondComparisonFields}; empty
   * until the definition loads. These are synthetic criteria rows carrying `FieldID` (from the term
   * `OID`), `Criteria` (the term name) and a `ResponseValidation.Name` so the value-editor kind resolves
   * the same way a real criteria row's does.
   *
   * **Reactive on purpose.** These arrive from the async `UserFormDefnCondDBFieldsGet` fetch, which
   * typically resolves *after* the rule builder's condition blocks have already rendered and prebuilt
   * their `Field name` picker domains. A plain array would leave those pickers stuck on the criteria-only
   * list (the DB appvar fields never appearing), so this is a signal: consumers that prebuild a picker in
   * `ngOnChanges` also react to this signal and rebuild when the fetch lands, matching legacy's single
   * combined `FocusDefnConditions` dictionary that already carries both sets. */
  private readonly _condComparisonFields = signal<FocusCriteriaDefnCriteria[]>([]);
  public readonly condComparisonFields: Signal<FocusCriteriaDefnCriteria[]> =
    this._condComparisonFields.asReadonly();

  /** The WorkID the per-session `FocusDefnConditions` on-the-fly dictionary was **staged** under — the value
   * returned by the `BuildUserFormDefnCondDict` endpoint (legacy `UserFormDefnBuildCondDict`), set once the
   * server has actually built the dictionary. The Rules-tab field-name picker composes its lookup key as
   * `SessionID.WorkID` from this, so the lookup only fires against a dictionary that has been staged — not
   * merely the WorkID the GET happened to return. `0` until staging completes; the picker suppresses the
   * lookup until then. Reactive so the picker's `condDictLookupID` getter recomputes when staging lands. */
  private readonly _condDictWorkId = signal<number>(0);
  public readonly condDictWorkId: Signal<number> = this._condDictWorkId.asReadonly();

  /** Records the WorkID the `FocusDefnConditions` dictionary was staged under (see {@link condDictWorkId}). */
  public setCondDictWorkId(workId: number): void {
    this._condDictWorkId.set(workId ?? 0);
  }

  /** Extra `Field name` options for a rule **action**. Legacy fetches these via
   * `UserFormDefnActionAppVarsGet` (`UserFormDefinition.vb:11743`, Focus origin only) — application
   * variables such as `:COMPLETED` and `:FOCUS ID NUMBER` — and merges them into the action field lists
   * via `AddActionToFieldsLists`, with per-variable action restrictions (`:COMPLETED` can never be
   * mandatory; `:FOCUS ID NUMBER` is mandatory/not-mandatory only). Populated by
   * {@link setActionAppVarFields}; empty until the definition loads. */
  public actionAppVarFields: RuleActionAppVarField[] = [];

  // ---------------------------------------------------------------------------------------------
  // RDE action-field hooks (Task 11.11, R-2 / R-3 / R-8). The editor host seats these on every
  // activation, empty / default for FD and ESD, so an RDE pill never leaves them behind (S4).
  // ---------------------------------------------------------------------------------------------

  /** `LocationToStore` of every RDE DB-mandatory field (legacy `mhtDBMand`). Empty for FD / ESD. */
  private rdeMandatoryLocs = new Set<string>();

  /** The action-field caption: `Focus field` for FD / ESD, `Field` for RDE (legacy `SetUpRDEDForm`
   * `UserFormDefinition.vb:9264-9267`). Read by the Set Value field picker. */
  private readonly _actionFieldLabel = signal<string>('Focus field');
  public readonly actionFieldLabel: Signal<string> = this._actionFieldLabel.asReadonly();

  /**
   * R-2 / R-3: publish the RDE DB-mandatory `LocationToStore` keys. Pass `[]` for FD / ESD.
   * R-2 (legacy `CreateActionFieldsLists` `:11700-11716`): a module field (`RDE_MODULE_ACTION_EXCLUDED`)
   * whose key is DB-mandatory is never an action target. R-3 (legacy `AddActionToFieldsLists` `:11813`):
   * no DB-mandatory field is offered to Mandatory / Not Mandatory.
   */
  public setRdeActionExclusions(mandatoryLocs: string[] = []): void {
    this.rdeMandatoryLocs = new Set((mandatoryLocs ?? []).filter((l) => !!l));
  }

  /** R-8: the Set Value field caption (`'Field'` in RDE, `'Focus field'` otherwise). */
  public setActionFieldLabel(label: string): void {
    this._actionFieldLabel.set(label || 'Focus field');
  }

  /** R-9: the integrity-check titles for an RDE origin; `null` for FD / ESD. */
  public getIntegrityTitles(origin: FocusDefnCriteriaOrigin | undefined): RuleIntegrityTitles | null {
    return (origin && RDE_INTEGRITY_TITLES[origin]) || null;
  }

  /**
   * R-6 (legacy `FieldIDUsedInRules` `UserFormDefinition.vb:17906-18018`): the names of the rules that use
   * any of `fieldIds` in a condition (recursively) or an action. Joined on `FieldID` / `DictTerm.OID`.
   */
  public getRulesUsingFields(rules: UserFormDefnRule[] = [], fieldIds: Set<number>): string[] {
    if (!fieldIds?.size) {
      return [];
    }
    const walk = (c?: UserFormDefnRuleCondition): boolean =>
      !!c && (fieldIds.has(Number(c.FieldID)) || (c.Conditions ?? []).some(walk));
    return (rules ?? [])
      .filter(
        (r) =>
          walk(r?.RootCondition) ||
          (r?.Actions ?? []).some((a) => (a?.FieldIDs ?? []).some((f) => fieldIds.has(Number(f?.OID))))
      )
      .map((r) => r?.Name ?? '');
  }

  /**
   * R-5 (legacy `FinalRuleDelDeacCheck` `UserFormDefinition.vb:10006-10208`, with the `FinalCondDelDeacCheck`
   * recursion): the blocking message for rules that use a deleted or deactivated field, or `''` when there
   * is none. Deleted fields are reported for every rule; deactivated fields for active rules only. A field
   * id that belongs to the database comparison domain (`condComparisonFields`) is never a Fields-grid row,
   * so it is not reported as deleted.
   */
  public getOrphanedRuleMessage(
    rules: UserFormDefnRule[] = [],
    criteria: FocusCriteriaDefnCriteria[] = [],
    titles: RuleIntegrityTitles,
    definitionText: string,
    isRde: boolean
  ): string {
    const all = new Map<number, FocusCriteriaDefnCriteria>();
    (criteria ?? []).filter((c) => !!c?.FieldID).forEach((c) => all.set(Number(c.FieldID), c));
    const dbIds = new Set((this.condComparisonFields() ?? []).map((c) => Number(c?.FieldID)).filter((id) => !!id));
    const six = '&nbsp;'.repeat(6);
    const esc = escapeRuleMessageHtml;
    let ruleMsg = '';
    (rules ?? []).forEach((rule) => {
      const active = rule?.Active !== false;
      const condDeac = new Map<number, string>();
      const condDel = new Map<number, string>();
      const actDeac = new Map<number, string>();
      const actDel = new Map<number, string>();
      const classify = (id: number, name: string, deac: Map<number, string>, del: Map<number, string>): void => {
        if (!(id > 0)) {
          return;
        }
        const row = all.get(id);
        if (row && row.Active === false) {
          if (active) {
            deac.set(id, name || row.Criteria || '');
          }
        } else if (!row && !dbIds.has(id)) {
          del.set(id, name);
        }
      };
      const walk = (c?: UserFormDefnRuleCondition): void => {
        if (!c) {
          return;
        }
        if (c.Conditions?.length) {
          c.Conditions.forEach(walk);
        } else {
          classify(Number(c.FieldID), c.FieldTerm?.Name ?? '', condDeac, condDel);
        }
      };
      (rule?.RootCondition?.Conditions ?? []).forEach(walk);
      (rule?.Actions ?? []).forEach((a) =>
        (a?.FieldIDs ?? []).forEach((f) => classify(Number(f?.OID), f?.Name ?? '', actDeac, actDel))
      );
      const sections: Array<[string, Map<number, string>]> = [
        ['Condition Field Names Deactivated:', condDeac],
        ['Condition Field Names Deleted:', condDel],
        ['Action Field Names Deactivated:', actDeac],
        ['Action Field Names Deleted:', actDel],
      ];
      if (sections.some(([, m]) => m.size)) {
        ruleMsg += `<br>Rule: ${esc(rule?.Name)}<br>`;
        sections
          .filter(([, m]) => m.size)
          .forEach(([label, m]) => {
            ruleMsg += `&nbsp;&nbsp;${label}<br>`;
            m.forEach((name) => (ruleMsg += `${six}${esc(name)}<br>`));
            ruleMsg += '<br>';
          });
      }
    });
    if (!ruleMsg) {
      return '';
    }
    let head = `Problems have been found in ${esc(titles?.definitionName)} ${esc(definitionText)}.<br>`;
    head += '&nbsp;&nbsp;&nbsp;&nbsp;These Rules contain Conditions or Actions with deactivated and/or deleted fields.<br><br>';
    head += 'One of the following actions must be taken before the definition can be saved:<br><br>';
    head += 'Deleted Fields:<br>';
    if (isRde) {
      head += `${six}Restore the field using the Database Fields button<br>`;
    }
    head += `${six}Remove the field from the Rule<br>${six}Delete the Rule<br><br>`;
    head += `Deactivated Fields:<br>${six}Remove the field from the Rule<br>${six}Delete or deactivate the Rule<br>`;
    head += `${six}Activate the field<br><br>`;
    return head + ruleMsg;
  }

  /** R-2: a criteria row that is one of the RDE module fields and is DB-mandatory (key **and** name, as legacy). */
  private isRdeModuleField(c: FocusCriteriaDefnCriteria): boolean {
    const loc = c?.LocationToStore ?? '';
    if (!loc || !this.rdeMandatoryLocs.has(loc)) {
      return false;
    }
    const name = String(c?.Criteria ?? '').trim().toUpperCase();
    return RDE_MODULE_ACTION_EXCLUDED.some((m) => m.toUpperCase() === name);
  }

  // ---------------------------------------------------------------------------------------------
  // Coordination state (signals for cross-component consumption)
  // ---------------------------------------------------------------------------------------------

  /** The currently selected rule row index (-1 = nothing selected). Readable by the parent shell
   * (e.g. for pill storage) without a `@ViewChild`. */
  private readonly _selectedIndex = signal(-1);
  readonly selectedIndex: Signal<number> = this._selectedIndex.asReadonly();

  /** The rule builder's mode — `empty` (no rule), `view` (read-only pane), `edit` (active editing). */
  private readonly _builderMode = signal<RuleBuilderMode>('empty');
  readonly builderMode: Signal<RuleBuilderMode> = this._builderMode.asReadonly();

  /** True while a rule is open in the builder's Edit state — the CF-021 containment flag. */
  readonly isEditing: Signal<boolean> = computed(() => this._builderMode() === 'edit');

  /** Bumped when a blocked Done has just marked the rule touched. The builder's nested nodes are OnPush and
   * render off `touched` (which emits nothing), so `logic-group` / `logic-block` react to this signal to
   * repaint their inline errors before the builder scrolls to the first one. */
  private readonly _revealErrorsTick = signal(0);
  readonly revealErrorsTick: Signal<number> = this._revealErrorsTick.asReadonly();

  /** Whether the Rules tab as a whole is valid (all rules pass validation). The parent reads this
   * for save-gating and tab-validity indicators. */
  private readonly _tabValid = signal(true);
  readonly tabValid: Signal<boolean> = this._tabValid.asReadonly();

  /** The field domain the rule builder picks from — a snapshot of the *Fields* tab's FormArray
   * (or the GET payload's `Criteria` as a fallback). Reactive so condition/action field pickers
   * recompute when the field list changes during the session. */
  private readonly _criteria = signal<FocusCriteriaDefnCriteria[]>([]);
  readonly criteria: Signal<FocusCriteriaDefnCriteria[]> = this._criteria.asReadonly();

  /** `FieldID`s flagged `SystemField`, derived from `criteria`. Drives the D-3(b) read-only
   * cascade — a rule referencing any of these is locked. */
  readonly systemFieldIds: Signal<Set<number>> = computed(() => this.buildSystemFieldIdSet(this._criteria()));

  /** Emits after {@link appendCopiedRules} has pushed rows into the Rules FormArray from outside the Rules
   * tab (the Fields tab's `Copy fields from`). The FormArray isn't reactive, so the Rules tab listens for
   * this to re-key its grid, re-apply lock states and pick up a selection. */
  private readonly _rulesAppended = new Subject<void>();
  readonly rulesAppended$: Observable<void> = this._rulesAppended.asObservable();

  // -- Mutators -------

  setSelectedIndex(index: number): void {
    this._selectedIndex.set(index);
  }

  setBuilderMode(mode: RuleBuilderMode): void {
    this._builderMode.set(mode);
  }

  setTabValid(valid: boolean): void {
    this._tabValid.set(valid);
  }

  setCriteria(criteria: FocusCriteriaDefnCriteria[]): void {
    this._criteria.set(criteria);
  }

  /** Resets all coordination state — called when loading a new definition so stale state from a
   * previously opened definition never leaks. Also clears supplemental fields. */
  resetState(): void {
    this._selectedIndex.set(-1);
    this._builderMode.set('empty');
    this._tabValid.set(true);
    this._criteria.set([]);
    this.clearSupplementalFields();
    this.rdeMandatoryLocs = new Set<string>();
  }

  // ---------------------------------------------------------------------------------------------
  // Form model
  // ---------------------------------------------------------------------------------------------

  /** Builds the grid row + full rule payload `FormGroup` for one `UserFormDefnRule`. */
  public buildRuleGroup(rule: UserFormDefnRule = {}): FormGroup {
    return new FormGroup({
      Name: new FormControl(rule?.Name ?? '', {
        validators: [
          Validators.required,
          Validators.maxLength(100),
          this.customValidators.noInvalidCacheCharacters(),
        ],
      }),
      EventType: new FormControl(this.normalizeEventType(rule?.EventType), {
        validators: [Validators.required],
      }),
      Active: new FormControl(rule?.Active ?? false),
      ApplyAlways: new FormControl(rule?.ApplyAlways ?? false),
      // Read-only in the UI, but MUST round-trip (D-3, CF-027). Never a disabled control: a disabled
      // control is excluded from `form.value`, which is exactly how the flag gets dropped.
      SystemRule: new FormControl(rule?.SystemRule ?? false),
      RootCondition: this.buildConditionGroup(rule?.RootCondition, true),
      Actions: new FormArray(
        (rule?.Actions?.length ? rule.Actions : [{}]).map((action) => this.buildActionGroup(action))
      ),
      /** Grid-only state for the row kebab; stripped before the save payload is built. */
      contextVisible: new FormControl(false),
    });
  }

  /** Builds a recursive condition `FormGroup`. `isRoot` applies legacy's root defaults
   * (`Operator = Group`, `IsValue = True`, `LogicalOperator = "And"`; `:15643-15645`). */
  public buildConditionGroup(condition?: UserFormDefnRuleCondition, isRoot: boolean = false): FormGroup {
    return new FormGroup({
      FieldID: new FormControl(condition?.FieldID ?? 0),
      /** `cm-dictionary` / `cm-staticdropdown` bind through this; `FieldID` is kept in step with its OID. */
      FieldTerm: new FormControl(condition?.FieldTerm ?? { ...EMPTY_DICT }),
      /** Server-supplied metadata that chooses the value editor — echoed back unchanged. */
      FieldType: new FormControl(condition?.FieldType ?? null),
      // Root conditions are structural groups (`Group`); a new *leaf* condition starts with no operator
      // selected so the Condition dropdown shows no default value — the user must pick one explicitly.
      Operator: new FormControl(
        condition?.Operator ?? (isRoot ? RuleOperator.Group : null)
      ),
      IsValue: new FormControl(condition?.IsValue ?? true),
      LogicalOperator: new FormControl(condition?.LogicalOperator || LOGICAL_AND),
      // `required` only on a real (non-root) group: leaves and the root carry `GroupName = ''` by design, and
      // requiring it there would leave every rule permanently invalid. A node's `Operator` is fixed at build
      // time for groups (no UI turns a leaf into a group or back), so deciding it here is safe.
      GroupName: new FormControl(condition?.GroupName ?? '',{
        validators: [
          ...(!isRoot && condition?.Operator === RuleOperator.Group ? [Validators.required] : []),
          Validators.maxLength(100),
          this.customValidators.noInvalidGroupNameCharacters(),
        ],
      }),
      // D-13: group expand state is a *persisted* field. Top-level groups default true to match
      // legacy's `LoadRules` override (:16953); nested groups honour what was saved.
      ExpandNode: new FormControl(condition?.ExpandNode ?? true),
      Dictionary: new FormControl(condition?.Dictionary ?? null),
      ApplicationVariable: new FormControl(condition?.ApplicationVariable ?? null),
      SetItems: new FormControl(condition?.SetItems ?? null),
      Values: new FormArray(
        (condition?.Values?.length ? condition.Values : [{}]).map((v) => this.buildConditionValueGroup(v))
      ),
      Conditions: new FormArray((condition?.Conditions ?? []).map((c) => this.buildConditionGroup(c))),
    });
  }

  /** Builds one entry of a condition's `Values[]`. */
  public buildConditionValueGroup(value: UserFormDefnRuleConditionValue = {}): FormGroup {
    return new FormGroup({
      UserEntered: new FormControl(value?.UserEntered ?? ''),
      DictionaryTerm: new FormControl(value?.DictionaryTerm ?? null),
      FieldTerm: new FormControl(value?.FieldTerm ?? null),
      FieldID: new FormControl(value?.FieldID ?? 0),
      ApplicationVariable: new FormControl(value?.ApplicationVariable ?? null),
    });
  }

  /** Builds the single `Actions[0]` group (D-9 — legacy `ReDim Rule.Actions(0)` fixes the length at 1). */
  public buildActionGroup(action: UserFormDefnRuleAction = {}): FormGroup {
    return new FormGroup({
      // No default Action for a new action group — the dropdown shows no default value and `required`
      // forces an explicit pick before save.
      Action: new FormControl(action?.Action ?? null, { validators: [Validators.required] }),
      Message: new FormControl(action?.Message ?? '', {
        validators: [Validators.maxLength(240), this.customValidators.noInvalidCacheCharacters()],
      }),
      // `Message` and Set Value's free-text `Value` are typed strings — Cache rejects `~`, `^` and `\`.
      Value: new FormControl(action?.Value ?? '', {
        validators: [this.customValidators.noInvalidCacheCharacters()],
      }),
      FieldTerm: new FormControl(action?.FieldTerm ?? null),
      DictionaryTerm: new FormControl(action?.DictionaryTerm ?? null),
      Dictionary: new FormControl(action?.Dictionary ?? null),
      FieldIDs: new FormArray((action?.FieldIDs ?? []).map((f) => new FormControl<DictTerm>(f))),
    });
  }

  /** A brand-new rule for the `Add rule` flow: `Active` on, **`Always Apply` off**, and **no conditions**.
   * The builder opens on just its `Add grouping` / `Add condition` buttons and renders the logic block once
   * the user picks one, so the first entry can be a grouping — a pre-seeded leaf made that impossible. The
   * "At least one Condition is required" gate (`getRowChangeBlockMessage`) still blocks Done on an empty rule.
   *
   * `Always Apply` starts **off** so the `If`/condition card is visible the moment the rule is added
   * (confirmed UX). Turning it on still hides the condition pane (legacy semantics — an always-applied
   * rule evaluates no conditions), and `applyAlwaysConflictsWithAction` still vetoes the `Prevent Save`
   * pairing when either changes. */
  public buildNewRuleGroup(eventType: string = RULE_EVENT_ON_LOAD_CHANGE): FormGroup {
    return this.buildRuleGroup({
      Name: '',
      EventType: eventType,
      Active: true,
      ApplyAlways: false,
      SystemRule: false,
    });
  }

  // ---------------------------------------------------------------------------------------------
  // DTO <-> form
  // ---------------------------------------------------------------------------------------------

  /** Hydrates the grid `FormArray` from the GET payload's `Rules`. */
  /** Maps whatever `EventType` the server returns onto one of the two dropdown options.
   *
   * The reverse-direction guard (legacy-roundtrip §5a comparison 5): a rule authored in the WinForms
   * client can arrive as the slashless `On LoadChange` (see the note on `RULE_EVENT_ON_LOAD_CHANGE`), and
   * an unrecognised value would leave the mandatory `Apply Rule` dropdown blank — a validation error on a
   * field the user never edited, blocking save on a record they only opened to read. Matching
   * case-insensitively on the slash-stripped form accepts both spellings; a genuinely unknown value falls
   * back to the legacy default rather than to empty. */
  private normalizeEventType(eventType?: string): string {
    const key = (eventType ?? '').replace(/\//g, '').replace(/\s+/g, '').toUpperCase();
    if (key === RULE_EVENT_ON_SAVE.replace(/\s+/g, '').toUpperCase()) {
      return RULE_EVENT_ON_SAVE;
    }
    return RULE_EVENT_ON_LOAD_CHANGE;
  }

  public populateRules(rulesArray: FormArray, rules: UserFormDefnRule[] = []): void {
    rulesArray.clear();
    (rules ?? []).forEach((rule) => rulesArray.push(this.buildRuleGroup(rule)));
    this.attachDuplicateNameValidators(rulesArray);
  }

  /**
   * Appends another definition's rules to this one — the Rules half of the Fields tab's `Copy fields from`.
   *
   * The copied fields were given fresh `FieldID`s, so every field reference in a rule is re-pointed through
   * `newIdBySourceId` (source `FieldID` → new `FieldID`): the condition's field, a `Comparison = Field`
   * value's field, and an action's `FieldIDs[]`. IDs with no entry (database appvar fields, coded values)
   * are left alone. A name that collides with a rule already here gets a ` - Copy` suffix so the copy is
   * valid on arrival, and `SystemRule` is dropped — as with `Copy & paste row`, a copy is user-authored.
   *
   * @returns the number of rules appended.
   */
  public appendCopiedRules(
    rulesArray: FormArray,
    rules: UserFormDefnRule[] = [],
    newIdBySourceId: Map<number, number> = new Map()
  ): number {
    if (!rulesArray || !rules?.length) {
      return 0;
    }
    const remap = (id: number | undefined): number | undefined => newIdBySourceId.get(Number(id)) ?? id;
    const remapTerm = (term: DictTerm | undefined): DictTerm | undefined =>
      term?.OID && newIdBySourceId.has(Number(term.OID)) ? { ...term, OID: remap(term.OID) } : term;
    const remapCondition = (condition?: UserFormDefnRuleCondition): UserFormDefnRuleCondition | undefined =>
      condition && {
        ...condition,
        FieldID: remap(condition.FieldID),
        // A DB appvar condition carries its id on `ApplicationVariable`; only a criteria field's term moves.
        FieldTerm: condition.ApplicationVariable?.OID ? condition.FieldTerm : remapTerm(condition.FieldTerm),
        // Values only hold a field reference under `Comparison = Field`; otherwise `FieldID`/`FieldTerm`
        // carry a coded option's identifier, which must not be remapped.
        Values:
          condition.IsValue === false
            ? (condition.Values ?? []).map((v) => ({ ...v, FieldID: remap(v.FieldID), FieldTerm: remapTerm(v.FieldTerm) }))
            : condition.Values,
        Conditions: (condition.Conditions ?? []).map(remapCondition),
      };

    const existing = new Set(
      (rulesArray.controls ?? []).map((c) => (((c as FormGroup).get('Name')?.value as string) ?? '').trim().toUpperCase())
    );
    const toAppend = rules.filter((rule) => !!rule);
    if (!toAppend.length) {
      return 0;
    }
    toAppend.forEach((rule) => {
      const name = this.uniqueRuleName(rule.Name ?? '', existing);
      existing.add(name.trim().toUpperCase());
      const group = this.buildRuleGroup({
        ...rule,
        Name: name,
        SystemRule: false,
        RootCondition: remapCondition(rule.RootCondition),
        Actions: (rule.Actions ?? []).map((a) => ({ ...a, FieldIDs: (a?.FieldIDs ?? []).map(remapTerm) })),
      });
      rulesArray.push(group);
      this.addDuplicateNameValidator(group, rulesArray);
      group.markAsDirty();
    });
    rulesArray.markAsDirty();
    this._rulesAppended.next();
    return toAppend.length;
  }

  /** `name`, or `name - Copy` / `name - Copy 2`… when it's already taken (`existing` is upper-cased). */
  private uniqueRuleName(name: string, existing: Set<string>): string {
    const taken = (value: string): boolean => existing.has(value.trim().toUpperCase());
    if (!name.trim() || !taken(name)) {
      return name;
    }
    const base = `${name} - Copy`.trim();
    let candidate = base;
    for (let suffix = 2; taken(candidate); suffix++) {
      candidate = `${base} ${suffix}`;
    }
    return candidate.substring(0, 100);
  }

  /** Attaches the duplicate-name validator to every rule's `Name` control in the array, and to any
   * rule added later. Call once after populating — the validator closure captures the `FormArray`
   * reference, so it checks against the live sibling set on every revalidation. */
  public attachDuplicateNameValidators(rulesArray: FormArray): void {
    (rulesArray?.controls ?? []).forEach((row) => {
      this.addDuplicateNameValidator(row as FormGroup, rulesArray);
    });
  }

  /** Attaches the duplicate-name validator to a single rule's `Name` control. Call after inserting
   * a new rule into the array (Add / Copy). */
  public addDuplicateNameValidator(row: FormGroup, rulesArray: FormArray): void {
    const nameControl = row?.get('Name');
    if (!nameControl) {
      return;
    }
    nameControl.addValidators((control: AbstractControl): ValidationErrors | null => {
      const name = ((control.value as string) ?? '').trim().toUpperCase();
      if (!name) {
        return null;
      }
      const isDuplicate = (rulesArray?.controls ?? []).some(
        (other) => other !== row && ((other as FormGroup).get('Name')?.value ?? '').trim().toUpperCase() === name
      );
      return isDuplicate ? { duplicate: true } : null;
    });
    nameControl.updateValueAndValidity({ emitEvent: false });
  }

  /** Rebuilds the wire payload from the grid `FormArray`.
   *
   * Uses `getRawValue()` deliberately: read-only surfaces on this tab are implemented with `disable()`,
   * and `form.value` excludes disabled controls — the precise mechanism by which `SystemRule` and a
   * system rule's whole condition tree would otherwise vanish on save (D-3, CF-018). */
  public toRulesPayload(rulesArray: FormArray): UserFormDefnRule[] {
    return (rulesArray?.controls ?? [])
      .map((row) => (row as FormGroup).getRawValue() as UserFormDefnRule)
      .filter((row) => !!row?.Name?.trim() || this.hasAnyCondition(row?.RootCondition))
      .map((row) => this.toRuleDto(row));
  }

  private hasAnyCondition(root): boolean {
    return !!(root?.Conditions ?? []).length;
  }

  private toRuleDto(row): UserFormDefnRule {
    return {
      Name: row?.Name,
      EventType: row?.EventType,
      Active: !!row?.Active,
      ApplyAlways: !!row?.ApplyAlways,
      SystemRule: !!row?.SystemRule,
      RootCondition: this.toConditionDto(row?.RootCondition),
      // Exactly one action on the wire, as legacy enforces.
      Actions: [this.toActionDto(row?.Actions?.[0])],
    };
  }

  /** `parentLogicalOperator` is the connective of the group this condition sits in. The UI keeps one
   * connective per sibling set on the parent (`logic-group`), but legacy stamps it onto every leaf at
   * that level too (`ChangeTreeNodeOperator`, `UserFormDefinition.vb:23360-23376`) and draws the And/Or
   * node above each leaf from the leaf's own value (`LoadIndivConditionIntoTree`, `:16060`). A leaf left
   * at its default "And" therefore shows as And in legacy even when the group is Or (AB#1772888).
   * Group children keep their own value — for them it is their inner connective.
   *
   * The node's own connective is resolved once, with `||`, and used both for its own field and as what its
   * children inherit — so a blank (`''`) can never go out on a group while its leaves go out as "And".
   * Blank must not reach the wire: legacy reads anything other than "And" as Or (`:15915-15921`). */
  private toConditionDto(condition, parentLogicalOperator?: string): UserFormDefnRuleCondition {
    if (!condition) {
      return undefined;
    }
    const isGroup = condition?.Operator === RuleOperator.Group;
    const ownLogicalOperator: string = condition?.LogicalOperator || LOGICAL_AND;
    const logicalOperator = (!isGroup && parentLogicalOperator) || ownLogicalOperator;
    return {
      FieldID: condition?.FieldID || 0,
      FieldTerm: condition?.FieldTerm ?? undefined,
      FieldType: condition?.FieldType ?? undefined,
      Operator: condition?.Operator ?? undefined,
      IsValue: condition?.IsValue ?? undefined,
      LogicalOperator: logicalOperator,
      GroupName: condition?.GroupName ?? '',
      ExpandNode: condition?.ExpandNode ?? undefined,
      Dictionary: condition?.Dictionary ?? undefined,
      ApplicationVariable: condition?.ApplicationVariable ?? undefined,
      SetItems: condition?.SetItems ?? undefined,
      Values: (condition?.Values ?? []).map((v) => this.toConditionValueDto(v)),
      Conditions: (condition?.Conditions ?? []).map((c) => this.toConditionDto(c, logicalOperator)),
    };
  }

  private toConditionValueDto(value): UserFormDefnRuleConditionValue {
    return {
      UserEntered: value?.UserEntered ?? '',
      DictionaryTerm: value?.DictionaryTerm ?? undefined,
      FieldTerm: value?.FieldTerm ?? undefined,
      FieldID: value?.FieldID || 0,
      ApplicationVariable: value?.ApplicationVariable ?? undefined,
    };
  }

  private toActionDto(action): UserFormDefnRuleAction {
    return {
      Action: action?.Action ?? undefined,
      Message: action?.Message ?? '',
      Value: action?.Value ?? '',
      FieldTerm: action?.FieldTerm ?? undefined,
      DictionaryTerm: action?.DictionaryTerm ?? undefined,
      Dictionary: action?.Dictionary ?? undefined,
      FieldIDs: (action?.FieldIDs ?? []).filter((f) => !!f?.OID),
    };
  }

  // ---------------------------------------------------------------------------------------------
  // Legacy business logic — domains
  // ---------------------------------------------------------------------------------------------

  /** Response-type → field-id lookup, built once per load from the Fields tab's criteria plus the Focus
   * application-variable action fields ({@link actionAppVarFields}), which are action targets too but are
   * not criteria rows. A criteria row wins over an app-var with the same id. */
  public buildResponseTypeMap(criteria: FocusCriteriaDefnCriteria[] = []): Map<number, string> {
    const map = new Map<number, string>();
    (this.actionAppVarFields ?? []).forEach((v) => {
      if (v?.fieldId) {
        map.set(v.fieldId, (v.responseType ?? '').toUpperCase());
      }
    });
    (criteria ?? []).forEach((c) => {
      map.set(c?.FieldID, (c?.ResponseValidation?.Name ?? '').toUpperCase());
    });
    return map;
  }

  /** The upper-cased response type of an **action** target field — a criteria row's `ResponseValidation`,
   * else a Focus application variable's `AppVarFieldType` (e.g. `:COMPLETED` is `YES/NO`). Legacy gives
   * app-var Set Value targets the same fixed value list as a criteria field of that type
   * (`CreateActionHashTables`, `UserFormDefinition.vb:11979-11985`); resolving from criteria alone left
   * them typed `''`, so the value slot fell through to a free-text box. */
  public actionFieldResponseType(fieldId: number, criteria: FocusCriteriaDefnCriteria[] = []): string {
    const id = Number(fieldId) || 0;
    if (!id) {
      return '';
    }
    const row = (criteria ?? []).find((c) => c?.FieldID === id);
    if (row) {
      return (row.ResponseValidation?.Name ?? '').toUpperCase();
    }
    const appVar = (this.actionAppVarFields ?? []).find((v) => v?.fieldId === id);
    return (appVar?.responseType ?? '').toUpperCase();
  }

  /** The set of `FieldID`s flagged `SystemField` (D-3(b) cascade input). */
  public buildSystemFieldIdSet(criteria: FocusCriteriaDefnCriteria[] = []): Set<number> {
    return new Set((criteria ?? []).filter((c) => c?.SystemField).map((c) => c?.FieldID));
  }

  private static readonly RESPONSE_TYPE_OVERRIDES: Record<string, string> = {
    'CURRENT USER AND ROLE': 'SELECT SINGLE',
    'NEW EPISODE?': 'YES/NO',
  };

  public resolveResponseType(responseType: string, fieldName: string): string {
    const key = (fieldName ?? '').trim().toUpperCase();
    return RulesTabService.RESPONSE_TYPE_OVERRIDES[key] ?? responseType ?? '';
  }

  /** Legacy's `UpdatecboConditionTypes` (:13670) operator domain, keyed on the selected field's
   * response type. This table is the only thing preventing a nonsensical condition, so it is
   * reproduced exactly — the UX prototype's flat list is deliberately ignored (D-17). */
  public getOperatorsForResponseType(responseType: string): RuleOption[] {
    const rt = (responseType ?? '').toUpperCase();
    let operators: RuleOperator[];
    switch (rt) {
      case 'CATEGORICAL':
      case 'COMPUTED':
      case 'DATE':
      case 'NUMERIC':
        operators = [...SIX_COMPARISONS, ...HAS_VALUE, ...IN_LIST];
        break;
      case 'COMMENTS':
      case 'WORD PROCESSING':
        operators = [...HAS_VALUE];
        break;
      case 'ELAPSED DAYS':
      case 'ELAPSED TIME':
      case 'ELAPSED COMBINED DAYS/TIME':
      case 'COMBINED DATE/TIME':
      case 'TIME':
        operators = [...SIX_COMPARISONS, ...HAS_VALUE];
        break;
      case 'RADIO GROUP':
        operators = [...EQUALITY_ONLY, ...IN_LIST];
        break;
      case 'SELECT SINGLE':
      case 'DROP DOWN SINGLE SELECT':
      case 'SELECT MULTIPLE':
      case 'TEXT':
      case 'MULTI-TEXT':
        operators = [...EQUALITY_ONLY, ...HAS_VALUE, ...IN_LIST];
        break;
      case 'SET':
        operators = [...EQUALITY_ONLY, ...HAS_VALUE];
        break;
      case 'YES/NO/NA/BLANK':
      case 'YES/NO':
      case 'YES/NO/BLANK':
      case 'CHECKBOX':
      case 'YES/NO/UNKNOWN/BLANK':
      case 'YES/NO/UNKNOWN':
        operators = [...EQUALITY_ONLY];
        break;
      default:
        // No field picked yet (or an unmapped response type): offer the full domain rather than an
        // empty dropdown, so the seeded `Equal` default is always selectable.
        operators = [...SIX_COMPARISONS, ...HAS_VALUE, ...IN_LIST];
    }
    return operators.map((op) => ({ key: op, text: OPERATOR_LABELS[op] ?? op }));
  }

  /** Legacy's `UpdatecboActionTypes` (:13586) action domain, keyed on the rule's event type.
   * `Prevent Save` is withheld while `Apply Always` is on, exactly as legacy withholds it. */
  public getActionsForEventType(eventType: string, applyAlways: boolean): RuleOption[] {
    const actions =
      eventType === RULE_EVENT_ON_SAVE
        ? ON_SAVE_ACTIONS.filter((a) => a !== RuleAction.PreventSave || !applyAlways)
        : ON_LOAD_CHANGE_ACTIONS;
    return actions.map((a) => ({ key: a, text: ACTION_LABELS[a] ?? a }));
  }

  /** Display label for an action, for the read-only View pane's action pill. */
  public getActionLabel(action: RuleAction): string {
    return ACTION_LABELS[action] ?? (action as string) ?? '';
  }

  /** Display label for an operator, for the read-only View pane's condition pill. */
  public getOperatorLabel(operator: RuleOperator): string {
    return OPERATOR_LABELS[operator] ?? (operator as string) ?? '';
  }

  /** The `Field name` options for an action's payload, filtered by legacy's per-action response-type
   * exclusion lists (`UserFormDefinition.vb:5820-5867`).
   *
   * This is a **locally built list**, not a dictionary lookup — legacy sets
   * `dicActionField.UseLocalDataSource = True` / `DictDataSource = mActionHideVisList` (:11442-11443),
   * so the domain is the definition's own criteria rather than a Cache dictionary. Building it from
   * `theModel.Criteria` also guarantees the `FieldID` join the D-3(b) cascade depends on. */
  public getActionFieldOptions(
    action: RuleAction,
    criteria: FocusCriteriaDefnCriteria[] = [],
    systemFocus: boolean = false
  ): RuleOption[] {
    const filter = this.getActionFieldFilter(action);
    const isMandatoryAction = action === RuleAction.Mandatory || action === RuleAction.NotMandatory;
    const criteriaOptions = (criteria ?? [])
      .filter((c) => !!c?.FieldID && !!c?.Criteria)
      // Legacy's `AddActionToFieldsLists` excludes system fields when the whole focus is a system focus.
      .filter((c) => !(systemFocus && c?.SystemField))
      .filter((c) => !filter.includes((c?.ResponseValidation?.Name ?? '').toUpperCase()))
      // RDE only (both sets are empty for FD / ESD): R-2 module fields, then R-3 DB-mandatory fields.
      .filter((c) => !this.isRdeModuleField(c))
      .filter((c) => !(isMandatoryAction && this.rdeMandatoryLocs.has(c?.LocationToStore ?? '')))
      .map((c) => ({ key: String(c.FieldID), text: c.Criteria }));

    // Legacy `AddActionToFieldsLists` also merges the Focus application variables (`:COMPLETED`,
    // `:FOCUS ID NUMBER`) into the action field lists, subject to the same response-type filter plus
    // per-variable action restrictions (`UserFormDefinition.vb:11753-11763`).
    const appVarOptions = (this.actionAppVarFields ?? [])
      .filter((v) => !!v?.fieldId && !!v?.name)
      .filter((v) => !filter.includes((v.responseType ?? '').toUpperCase()))
      .filter((v) => this.appVarAllowedForAction(v.name, action))
      .map((v) => ({ key: String(v.fieldId), text: v.name }));

    return [...criteriaOptions, ...appVarOptions];
  }

  /** Per-variable action restrictions from legacy `AddActionToFieldsLists`
   * (`UserFormDefinition.vb:11753-11763`): `:COMPLETED` (a Yes/No field) can never be made mandatory or
   * non-mandatory; `:FOCUS ID NUMBER` is offered **only** for the mandatory/not-mandatory actions. Any
   * other app-var falls through the response-type filter alone. */
  private appVarAllowedForAction(name: string, action: RuleAction): boolean {
    const upper = (name ?? '').toUpperCase();
    const isMandatoryAction = action === RuleAction.Mandatory || action === RuleAction.NotMandatory;
    if (upper.includes('COMPLETED')) {
      return !isMandatoryAction;
    }
    if (upper.includes('FOCUS ID NUMBER')) {
      return isMandatoryAction;
    }
    return true;
  }

  /** The full **condition field-name domain** — the rows that populate the `dicCondField` picker and are
   * the authoritative source for a picked field's response type, operators and categorical values.
   *
   * Legacy builds this dictionary in `UserFormDefnBuildCondDict` (`UserFormDefinition.vb:12770`) as the
   * definition's own criteria **plus** the eligible `^MIDIC(2044)` database application-variable fields
   * (`UserFormDefinition.vb:12160-12161` — a Field Name's `OID` is its `FieldID` for a user-defined field
   * *or* `LFN + 50000` for a Database Appvar field). Those are the same DB fields
   * `UserFormDefnCondDBFieldsGet` returns, merged in {@link setCondComparisonFields}. The criteria half is
   * subject to the `FocusDefnNotMemberOfGrid` `On Save` restriction (`:16993`); the DB appvar fields are
   * never grid members and are always offered. Response types legacy excludes from conditions
   * (HTML CODE, LINE, LABEL, IMAGE, GRID, GROUP, SPACE, TAB — `:12645`) are dropped. */
  public getConditionFieldDomain(
    criteria: FocusCriteriaDefnCriteria[] = [],
    eventType: string = RULE_EVENT_ON_LOAD_CHANGE
  ): FocusCriteriaDefnCriteria[] {
    const eligibleCriteria = (criteria ?? [])
      .filter((c) => !!c?.FieldID && !!c?.Criteria)
      .filter((c) => !CONDITION_INELIGIBLE_RESPONSE_TYPES.includes((c?.ResponseValidation?.Name ?? '').toUpperCase()))
      .filter((c) => eventType !== RULE_EVENT_ON_SAVE || !this.isGridMember(c, criteria));
    const dbFields = (this.condComparisonFields() ?? []).filter((c) => !!c?.FieldID && !!c?.Criteria);
    return [...eligibleCriteria, ...dbFields];
  }

  /** The `Field name` options for a condition — the definition's own criteria **plus** the `^MIDIC(2044)`
   * database application-variable fields legacy adds to the same picker (see {@link getConditionFieldDomain}).
   * The complaint "the field dropdown only shows the field defined on the Fields tab" was this list being
   * built from `criteria` alone; the DB appvar fields (from `UserFormDefnCondDBFieldsGet`) belong here too. */
  public getConditionFieldOptions(
    criteria: FocusCriteriaDefnCriteria[] = [],
    eventType: string = RULE_EVENT_ON_LOAD_CHANGE
  ): RuleOption[] {
    return this.getConditionFieldDomain(criteria, eventType).map((c) => ({
      key: String(c.FieldID),
      text: c.Criteria,
    }));
  }

  /** The `Field name` options for a condition's **field-to-field comparison value** slot. Legacy's value
   * picker (`dicCondValueField`) draws from the same combined domain as the condition field-name picker —
   * the definition's criteria plus the database comparison fields — so a condition can compare against
   * either another criteria field or a raw DB field. Delegates to {@link getConditionFieldOptions}. */
  public getComparisonFieldOptions(
    criteria: FocusCriteriaDefnCriteria[] = [],
    eventType: string = RULE_EVENT_ON_LOAD_CHANGE
  ): RuleOption[] {
    return this.getConditionFieldOptions(criteria, eventType);
  }

  /** Stores the underlying-database comparison fields for the current definition, flattening the
   * `UserFormDefnCondDBFieldsGet` response (`UserFormDefinition.vb:11388`) into synthetic criteria rows.
   * Each response-type bucket becomes rows whose `ResponseValidation.Name` carries the legacy type
   * literal, so {@link ConditionValueKind} resolution behaves identically to a real criteria row. */
  public setCondComparisonFields(dbFields?: UserFormDefnCondDataBaseFields): void {
    this._condComparisonFields.set(this.condDbFieldsToCriteria(dbFields));
  }

  /** Stores the Focus application-variable action fields for the current definition, mapping the
   * `UserFormDefnActionAppVarsGet` response (`UserFormDefinition.vb:11743`). */
  public setActionAppVarFields(appVars?: UserFormDefnRuleActionAvailAppVars): void {
    this.actionAppVarFields = (appVars?.AppVars ?? [])
      .filter((v) => !!v?.AppVarFieldID && !!v?.AppVarName)
      .map((v) => ({
        fieldId: v.AppVarFieldID ?? 0,
        name: v.AppVarName ?? '',
        responseType: v.AppVarFieldType?.Name ?? '',
      }));
  }

  /** Flattens a `UserFormDefnCondDataBaseFields` payload into synthetic criteria rows, tagging each
   * bucket with the legacy response-type literal its {@link ConditionValueKind} resolves from. */
  private condDbFieldsToCriteria(dbFields?: UserFormDefnCondDataBaseFields): FocusCriteriaDefnCriteria[] {
    if (!dbFields) {
      return [];
    }
    const rows: FocusCriteriaDefnCriteria[] = [];
    const push = (term: DictTerm | undefined, responseType: string): void => {
      if (!term?.OID || !term?.Name) {
        return;
      }
      rows.push({
        FieldID: term.OID,
        Criteria: term.Name,
        ResponseValidation: { OID: 0, Code: '', Name: responseType },
        SystemField: false,
      } as FocusCriteriaDefnCriteria);
    };
    (dbFields.Dates ?? []).forEach((d) => push(d?.Date, 'DATE'));
    (dbFields.Times ?? []).forEach((t) => push(t?.Time, 'TIME'));
    (dbFields.CombDateTimes ?? []).forEach((cd) => push(cd?.CombDateTime, 'COMBINED DATE/TIME'));
    (dbFields.Numerics ?? []).forEach((n) => push(n?.Numeric, 'NUMERIC'));
    (dbFields.Texts ?? []).forEach((t) => push(t?.Text, 'TEXT'));
    (dbFields.Dictionaries ?? []).forEach((d) => {
      const term = d?.Dictionary;
      if (!term?.OID || !term?.Name) {
        return;
      }
      const dictNum = d?.DictionaryNumber;
      const noMatch = typeof dictNum === 'string' ? dictNum.match(/_(\d+)$/) : null;
      rows.push({
        FieldID: term.OID,
        Criteria: term.Name,
        // DB dictionary fields carry a DictionaryNumber (e.g. Payer_31) and need a live server
        // dictionary lookup — legacy resolves them as SELECT SINGLE via UserFormDefnConditionNewGet.
        // Mapping them as CATEGORICAL routed them to cm-dictionarylocal (blank, no local data).
        ResponseValidation: { OID: 0, Code: '', Name: 'SELECT SINGLE' },
        SystemField: false,
        DictionaryNumber: dictNum,
        DictionaryNo: noMatch ? Number(noMatch[1]) : 0,
      } as FocusCriteriaDefnCriteria);
    });
    return rows;
  }

  /** Resets the supplemental field domains — called before (re)loading a definition so stale fields from
   * a previously opened definition never leak into the pickers. */
  public clearSupplementalFields(): void {
    this._condComparisonFields.set([]);
    this.actionAppVarFields = [];
    this._condDictWorkId.set(0);
  }

  /** True when the criteria row is a member of a GRID field — the population legacy's
   * `FocusDefnNotMemberOfGrid` filter removes for `On Save` rules. */
  public isGridMember(row: FocusCriteriaDefnCriteria, criteria: FocusCriteriaDefnCriteria[] = []): boolean {
    const memberOf = row?.MemberOf?.Name;
    if (!memberOf) {
      return false;
    }
    const parent = (criteria ?? []).find((c) => c?.Criteria === memberOf);
    return (parent?.ResponseValidation?.Name ?? '').toUpperCase() === 'GRID';
  }

  private getActionFieldFilter(action: RuleAction): string[] {
    switch (action) {
      case RuleAction.Visible:
      case RuleAction.Invisible:
        return FILTER_HIDE_VIS;
      case RuleAction.InvisibleAndDelete:
      case RuleAction.DisableAndDelete:
        return FILTER_DELETE;
      case RuleAction.Enable:
        return FILTER_ENABLE;
      case RuleAction.Disable:
        return FILTER_DISABLE;
      case RuleAction.Mandatory:
      case RuleAction.NotMandatory:
        return FILTER_MAND_NOT_MAND;
      case RuleAction.SetValue:
        return FILTER_SET_VALUE;
      default:
        return FILTER_HIDE_VIS;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Legacy business logic — predicates
  // ---------------------------------------------------------------------------------------------

  /** True when the action's payload is a list of fields (`FieldIDs[]`). */
  public isFieldListAction(action: RuleAction): boolean {
    return FIELD_LIST_ACTIONS.includes(action);
  }

  /** True when the action's payload is the free-text `Message`. */
  public isMessageAction(action: RuleAction): boolean {
    return MESSAGE_ACTIONS.includes(action);
  }

  /** True when the action's payload is `Set Value`'s field + value pair. */
  public isSetValueAction(action: RuleAction): boolean {
    return action === RuleAction.SetValue;
  }

  /** Legacy `grdRules_BeforeColUpdate`:20819 — `Apply Always` and `Prevent Save` are mutually exclusive. */
  public applyAlwaysConflictsWithAction(applyAlways: boolean, action: RuleAction): boolean {
    return !!applyAlways && action === RuleAction.PreventSave;
  }

  /** Legacy `OKToRemoveConditions`:15793 — does the rule carry any *real* condition (a leaf whose field is
   * picked, or a group containing one), as opposed to only the empty seeded placeholder? Checking Apply
   * Always deletes the condition tree, so this decides whether that deletion needs confirming. A bare
   * `<Add New Condition>` placeholder (`FieldID`/`ApplicationVariable`/`FieldTerm` all empty) has no Tag
   * in legacy and is cleared silently. */
  public ruleHasRealConditions(row: FormGroup): boolean {
    const conditions = (row?.getRawValue()?.RootCondition?.Conditions ?? []) as UserFormDefnRuleCondition[];
    const walk = (list: UserFormDefnRuleCondition[]): boolean =>
      (list ?? []).some((c) =>
        c?.Operator === RuleOperator.Group ? walk(c?.Conditions ?? []) : !!this.conditionFieldId(c)
      );
    return walk(conditions);
  }

  /** Legacy: checking Apply Always clears the whole condition tree
   * (`grdRules.CellObjectValue(RULEOBJ_COLIDX, e.Row) = Nothing` + `ResetTvwConditions`,
   * `UserFormDefinition.vb:20926-20929`), because an always-applied rule evaluates no conditions. Emptying
   * the root group's children stops the stale conditions from riding along in the save payload
   * (`toConditionDto` otherwise walks them verbatim). */
  public clearRuleConditions(row: FormGroup): void {
    (row?.get('RootCondition.Conditions') as FormArray)?.clear();
  }

  /** Legacy `ClearActionControls(True)` (`UserFormDefinition.vb`, called from `grdRules_BeforeColUpdate`
   * once the Apply Rule confirm is accepted): blanks the action type and every action value. Cleared in
   * place rather than by swapping in a fresh `buildActionGroup()`, because the builder's logic-container
   * holds the existing controls. The blank `Action` is `required`, so the user must re-pick one — it is
   * marked touched because the logic-container only flags a missing Action once touched, and a loaded
   * action never was. Only `Action`: touching the whole row would light up fields the user hasn't reached. */
  public clearRuleActions(row: FormGroup): void {
    const actionGroup = (row?.get('Actions') as FormArray)?.at(0) as FormGroup;
    if (!actionGroup) {
      return;
    }
    actionGroup.patchValue({
      Action: null,
      Message: '',
      Value: '',
      FieldTerm: null,
      DictionaryTerm: null,
      Dictionary: null,
    });
    (actionGroup.get('FieldIDs') as FormArray)?.clear();
    actionGroup.get('Action')?.markAsTouched();
  }

  /** Legacy: unchecking Apply Always resets the tree to a single empty condition placeholder
   * (`ResetTvwConditions` → "If: <Add New Condition>", `UserFormDefinition.vb:20949-20950`), so the builder
   * reopens with an editable condition and the "at least one condition" gate is satisfiable. No-op when
   * conditions already exist. */
  public seedEmptyCondition(row: FormGroup): void {
    const conditions = row?.get('RootCondition.Conditions') as FormArray;
    if (conditions && conditions.length === 0) {
      conditions.push(this.buildConditionGroup());
    }
  }

  /** True when the operator needs no value at all (`Has Any Value` / `Has No Value`). */
  public operatorNeedsNoValue(operator: RuleOperator): boolean {
    return operator === RuleOperator.HasAnyValue || operator === RuleOperator.HasNoValue;
  }

  /** True when the operator takes a **list** of values (`In List` / `Not In List`). */
  public operatorTakesList(operator: RuleOperator): boolean {
    return operator === RuleOperator.InList || operator === RuleOperator.NotInList;
  }

  /** True for the response types whose value slot offers legacy's `rbValue`/`rbField` comparison
   * choice (and therefore writes `IsValue`). */
  public responseTypeHasComparisonChoice(responseType: string): boolean {
    return COMPARISON_CHOICE_RESPONSE_TYPES.includes((responseType ?? '').toUpperCase());
  }

  /** The response types a `Comparison = Field` value picker may target, for a field of `responseType` —
   * the compatible-type group from the Rules spec (Rules.xlsx "Condition Comparison" → "Response Type
   * for Field"): a field compares only against other fields of a like type (a date against date fields,
   * a numeric against numeric fields, a single-select against the select family). Returns an empty list
   * for any response type that offers no field comparison. */
  public comparisonFieldTypesFor(responseType: string): string[] {
    switch ((responseType ?? '').toUpperCase()) {
      case 'DATE':
        return ['DATE'];
      case 'COMBINED DATE/TIME':
        return ['COMBINED DATE/TIME'];
      case 'NUMERIC':
        return ['NUMERIC'];
      case 'TEXT':
        return ['TEXT'];
      case 'TIME':
        return ['TIME'];
      case 'DROP DOWN SINGLE SELECT':
      case 'SELECT SINGLE':
        return ['DROP DOWN SINGLE SELECT', 'SELECT SINGLE', 'SELECT MULTIPLE'];
      default:
        return [];
    }
  }

  /** The `Comparison = Field` value-picker options for a field of `responseType` — the definition's
   * fields filtered to {@link comparisonFieldTypesFor}'s compatible-type group, with the condition's own
   * field excluded so a field is never compared against itself. Empty when the response type offers no
   * field comparison. */
  public getTypedComparisonFieldOptions(
    fields: FocusCriteriaDefnCriteria[] = [],
    responseType: string,
    excludeFieldId?: number
  ): RuleOption[] {
    const allowed = this.comparisonFieldTypesFor(responseType);
    if (!allowed.length) {
      return [];
    }
    const exclude = Number(excludeFieldId) || 0;
    return (fields ?? [])
      .filter((c) => !!c?.FieldID && !!c?.Criteria)
      .filter((c) => allowed.includes((c.ResponseValidation?.Name ?? '').toUpperCase()))
      .filter((c) => Number(c.FieldID) !== exclude)
      .map((c) => ({ key: String(c.FieldID), text: c.Criteria }));
  }

  /** True when a `Set Value` action on this response type may be left without a value — see
   * {@link ALLOW_BLANK_SET_VALUE} for the one type that qualifies and why the SELECT family no longer does. */
  public allowsBlankSetValue(responseType: string): boolean {
    return ALLOW_BLANK_SET_VALUE.includes((responseType ?? '').toUpperCase());
  }

  /** True for the response types whose value is coded (a `DictionaryTerm`), not typed free text. */
  public responseTypeIsCategorical(responseType: string): boolean {
    return CATEGORICAL_RESPONSE_TYPES.includes((responseType ?? '').toUpperCase());
  }

  /** True for the value-only response types whose value is a **fixed-list dropdown** (Yes/No family,
   * Checkbox) rather than a coded dictionary or a free text box — legacy's `cboCondValue`. */
  public responseTypeHasFixedValueList(responseType: string): boolean {
    return !!FIXED_VALUE_OPTIONS[(responseType ?? '').toUpperCase()];
  }

  /** True when a **Set Value** action's value comes from the focus field's own **local coded list**
   * (its radio buttons), rather than a free-text box. Legacy renders `dicActionValue` with
   * `UseLocalDataSource = True` for a RADIO GROUP target field (`UserFormDefinition.vb:13355-13366`) —
   * so the value picker offers exactly the field's defined options. Its coded options come from
   * {@link getCategoricalValueOptions}. SELECT-family target fields also pick their value from a dictionary,
   * but through a different domain — see {@link setValueUsesDictionaryLookup}. */
  public setValueUsesLocalCodedList(responseType: string): boolean {
    return (responseType ?? '').toUpperCase() === 'RADIO GROUP';
  }

  /** True when a **Set Value** action's target field is Multi Select — its value is a live dictionary
   * lookup on the field's own dictionary, not a free-text box. Legacy renders `dicActionValue` bound to
   * the field's dictionary for this response type (`UserFormDefinition.vb:13317-13339`), a single pick —
   * no checkbox/multi-pick list, no delimiter-joined value. */
  public setValueUsesDictLookup(responseType: string): boolean {
    return (responseType ?? '').toUpperCase() === 'SELECT MULTIPLE';
  }

  /** The fixed value-dropdown options for a Yes/No-family or Checkbox field ({@link FIXED_VALUE_OPTIONS}).
   * The option key equals its display text — legacy stores that literal in `UserEntered`. Empty for any
   * other response type. */
  public getFixedValueOptions(responseType: string): RuleOption[] {
    return (FIXED_VALUE_OPTIONS[(responseType ?? '').toUpperCase()] ?? []).map((v) => ({ key: v, text: v }));
  }

  /** True for the special "Current User and Role" system condition field ({@link USER_ROLE_CONDITION_FIELD}).
   * Its value is picked from the field's own users/roles dictionary — a `SELECT SINGLE` field with no
   * customization value list — so the coded-dictionary editor ('dictionary'), which reads a local
   * categorical option list, would render blank; the value slot must be a live dictionary lookup instead.
   * Matched case-insensitively on the field's display name (there is no distinct DTO flag for it). */
  public isUserRoleConditionField(fieldName: string): boolean {
    return (fieldName ?? '').trim().toUpperCase() === USER_ROLE_CONDITION_FIELD;
  }

  /** Which editor the condition value slot must render, given the field's response type, the chosen
   * operator, and the `IsValue` comparison choice. This is the target's `PositionConditionControls`:
   * legacy shows a date picker for a DATE field, a coded dropdown for a CATEGORICAL, a numeric box for a
   * COMPUTED, and a plain text box otherwise — a single text control (the previous behaviour) silently
   * dropped the coded/temporal value on save.
   *
   * `isValue === false` is legacy's `rbField` — the value is another Focus field regardless of type. */
  public conditionValueKind(
    responseType: string,
    operator: RuleOperator,
    isValue: boolean
  ): ConditionValueKind {
    if (this.operatorNeedsNoValue(operator)) {
      return 'none';
    }
    if (isValue === false) {
      return 'field';
    }
    const rt = (responseType ?? '').toUpperCase();
    if (this.responseTypeHasFixedValueList(rt)) {
      return 'select';
    }
    // SELECT SINGLE / DROP DOWN SINGLE SELECT / SELECT MULTIPLE are dictionary-backed: their value
    // comparison is a live dictionary lookup against the field's own dictionary, not a local coded list —
    // legacy renders the `dicCondValue` DictLookup (`UserFormDefinition.vb:14206-14225` for SELECT MULTIPLE,
    // :14290-14309 for SELECT SINGLE / DROP DOWN SINGLE SELECT). A field of one of these types has no local
    // `CategoricalFields`/`RadioGroups` list, so the coded `'dictionary'` dropdown would render empty; route
    // it to the dictionary-lookup editor instead. (SELECT MULTIPLE is value-only — no Field/Value radio.)
    if (rt === 'SELECT SINGLE' || rt === 'DROP DOWN SINGLE SELECT' || rt === 'SELECT MULTIPLE') {
      return 'dictlookup';
    }
    // SET is a fixed-list dropdown populated from SetItems (e.g. Patient Sex → Female/Male/Unknown),
    // not a dictionary lookup — legacy renders `cboCondValue` (UserFormDefinition.vb:14331-14370).
    if (rt === 'SET') {
      return 'select';
    }
    if (this.responseTypeIsCategorical(rt)) {
      return 'dictionary';
    }
    if (rt === 'COMBINED DATE/TIME') {
      return 'datetime';
    }
    // A TIME field's value is a single time control (legacy `timCondValue`, `UserFormDefinition.vb:14446-14451`)
    // persisted to `UserEntered` (:15560) — not a free-text box, which accepted any string.
    if (rt === 'TIME') {
      return 'time';
    }
    if (rt === 'DATE') {
      return 'date';
    }
    if (rt === 'COMPUTED' || rt === 'NUMERIC') {
      return 'numeric';
    }
    // ELAPSED DAYS is a single integer value box (legacy `txtCondValue`,
    // `FieldValidator1.SetFieldType(txtCondValue, FieldTypeConstants.Integer)`, `UserFormDefinition.vb:14024`),
    // persisted straight to `UserEntered` (:15249) — a plain text box accepted any string.
    if (rt === 'ELAPSED DAYS') {
      return 'integer';
    }
    // ELAPSED TIME / ELAPSED COMBINED DAYS/TIME each render TWO value boxes (legacy `txtCondHour` +
    // `txtCondMinute`, `UserFormDefinition.vb:14050-14079`): Hours+Minutes (both Integer) for ELAPSED TIME,
    // Days (Integer)+Hours (Numeric) for ELAPSED COMBINED DAYS/TIME. The two are composed into the single
    // `UserEntered` total on save (`hours*60+minutes` :15211 / `days*24+hours` :15224) and decomposed back on
    // load (:16466-16508) — a single text box showed only one field and dropped the second.
    if (rt === 'ELAPSED TIME') {
      return 'elapsedtime';
    }
    if (rt === 'ELAPSED COMBINED DAYS/TIME') {
      return 'elapsedcombined';
    }
    return 'text';
  }

  /** The coded value options for a CATEGORICAL / RADIO-GROUP / SELECT field, read from the criteria row's
   * own value list — legacy's `CondObj.DictDataValueSource`. Built locally from `theModel.Criteria` (the
   * same list the field dropdown uses) so the coded value written back is a member of the field's
   * real domain and its `OID`/`Code`/`Name` join the way the evaluator expects. */
  public getCategoricalValueOptions(
    fieldId: number,
    criteria: FocusCriteriaDefnCriteria[] = []
  ): RuleOption[] {
    const row = (criteria ?? []).find((c) => c?.FieldID === fieldId);
    if (!row) {
      return [];
    }
    // CATEGORICAL fields carry `CategoricalFields[]` (coded/display pairs); RADIO GROUP fields carry
    // `RadioGroups[]` (button value/label). Both collapse to the same {key,text} option shape.
    // A RADIO GROUP option displays the button VALUE, not its label: legacy keys `sRadioGroupList` on
    // `RadioButtonValue` (value = `RadioButtonID`) and the local lookup shows that key
    // (`UserFormDefinition.vb:12267-12270`) — the label never enters the list.
    const categorical = (row?.CategoricalFields ?? [])
      .filter((c) => (c?.CodedValue ?? c?.DisplayValue) != null)
      .map((c) => ({
        key: (c?.CodedValue ?? c?.DisplayValue ?? '').toString(),
        text: (c?.DisplayValue ?? c?.CodedValue ?? '').toString(),
        ...(c?.Identifier != null ? { id: c.Identifier } : {}),
      }));
    if (categorical.length) {
      return categorical;
    }
    return (row?.RadioGroups ?? [])
      .filter((r) => r?.RadioButtonActive !== false && (r?.RadioButtonValue ?? r?.RadioButtonLabel) != null)
      .map((r) => ({
        key: (r?.RadioButtonValue ?? r?.RadioButtonLabel ?? '').toString(),
        text: (r?.RadioButtonValue ?? r?.RadioButtonLabel ?? '').toString(),
        ...(r?.RadioButtonID != null ? { id: r.RadioButtonID } : {}),
      }));
  }

  // ---------------------------------------------------------------------------------------------
  // Focus-field dictionary resolution — the one owner, shared by the condition and action sides
  // ---------------------------------------------------------------------------------------------

  /** Reverse-maps a `Dictionary` VALUE (e.g. `'RiskEventTypes_8'`) to its `DictionaryEnum` KEY.
   *
   * `cm-dictionary` resolves its `[dictionary]` input through `DictionaryEnum[key]`
   * (`commondictionary.component.ts`, `getDictionary(this.dictionaryList[this.dictionary], …)`), so that
   * input must be a KEY, not a value — passing a raw `Dictionary` value yields `undefined` and an HTTP 500.
   * Returns `undefined` for a value that isn't a `^MIDIC(0` enum member (a DataVision dictionary, or the
   * `NotDefinedInEnum` sentinel), which routes to the `LookupID` path instead. */
  public dictionaryEnumKeyFor(value: Dictionary): string | undefined {
    return Object.keys(DictionaryEnum).find((k) => DictionaryEnum[k as keyof typeof DictionaryEnum] === value);
  }

  /** Resolve the dictionary a `cm-dictionary` must point at for a given Focus field.
   *
   * This is legacy's shared dictionary-resolution step, written once for both sides of a rule: the
   * condition value picker (`CreateCondHashTables`, `CondValues.Dictionary` / `.LookupID`,
   * `UserFormDefinition.vb:12491-12502`) and the `Set Value` action value picker
   * (`CreateActionHashTables`, `ActionValues.Dictionary` / `.LookupID`, :11897-11932) run the *identical*
   * cascade — persisted dictionary first, else the field-domain row's `DictionaryNumber`; a non-enum or
   * DataVision dictionary degrades to the `NotDefinedInEnum` sentinel plus the field's `DictionaryNo`.
   *
   * `dictionaryNo` is returned rather than a finished `LookupID` because the session id belongs to the
   * component's `AuthenticationService`, not here; callers join it as `` `${sessionId}.${dictionaryNo}` ``
   * (legacy `MidasObj.SessionID.ToString & "." & objDependent.DictionaryNo.ToString`, :12494, :11922).
   *
   * @param fieldId the Focus field's `FieldID`
   * @param criteria the definition's own criteria (the field domain)
   * @param persisted the dictionary already persisted on the condition/action, which wins when present
   * @returns `dictionary` — the `DictionaryEnum` KEY for `[dictionary]`, `''` when nothing is resolved yet
   *          (so the picker stays inert rather than pointing at a wrong dictionary); `dictionaryNo` —
   *          non-zero only when the dictionary needs the session-staged `LookupID` path. */
  public resolveFieldDictionary(
    fieldId: number,
    criteria: FocusCriteriaDefnCriteria[] = [],
    persisted?: Dictionary
  ): { dictionary: string; dictionaryNo: number } {
    if (!fieldId) return { dictionary: '', dictionaryNo: 0 };
    const row = (criteria ?? []).find((c) => Number(c?.FieldID) === Number(fieldId));
    const value = (persisted || (row?.DictionaryNumber as Dictionary) || '') as Dictionary | '';
    if (!value) {
      return { dictionary: '', dictionaryNo: 0 };
    }
    const key = this.dictionaryEnumKeyFor(value);
    // A real `^MIDIC(0` enum member is bound by key and carries no LookupID (legacy sets none there).
    if (key && value !== Dictionary.NotDefinedInEnum) {
      return { dictionary: key, dictionaryNo: 0 };
    }
    return { dictionary: DictionaryEnum.NotDefinedInEnum, dictionaryNo: Number(row?.DictionaryNo) || 0 };
  }

  /** The Focus field's own `Dictionary` VALUE, as legacy stamps onto `RuleAction.Dictionary` /
   * `RuleCondition.Dictionary` at save time (`ValueObj.Dictionary = dicObj.DictNum`,
   * `UserFormDefinition.vb:11915`). Returns `null` when the field has no dictionary. Unlike
   * {@link resolveFieldDictionary} this is the raw persisted VALUE, not the control-binding key. */
  public fieldDictionaryValue(fieldId: number, criteria: FocusCriteriaDefnCriteria[] = []): Dictionary | null {
    const row = (criteria ?? []).find((c) => Number(c?.FieldID) === (Number(fieldId) || 0));
    if (row?.DictionaryNumber) {
      return row.DictionaryNumber as Dictionary;
    }
    // DataVision definitions carry a hardcoded `DictionaryNo` above 2500 that may not be in `^MIDIC(0`;
    // legacy records those as the `NotDefinedInEnum` sentinel (`UserFormDefinition.vb:11928-11931`).
    return Number(row?.DictionaryNo) > 0 ? Dictionary.NotDefinedInEnum : null;
  }

  /** True when a **Set Value** action's value is picked from a **live dictionary lookup** — the SELECT
   * family. Legacy makes `dicActionValue` visible and binds it to `ValueObj.Dictionary`
   * (`DisplayActionSetValueControls`, `UserFormDefinition.vb:13317-13340`), exactly as the condition side
   * does for the same response types. A free-text box here silently accepted any string into a slot
   * legacy only ever fills from a dictionary term. */
  public setValueUsesDictionaryLookup(responseType: string): boolean {
    const rt = (responseType ?? '').toUpperCase();
    return rt === 'SELECT SINGLE' || rt === 'DROP DOWN SINGLE SELECT' || rt === 'SELECT MULTIPLE';
  }

  /** The Focus field's `Begin With` / `End With` terms, when its Customize row uses `Begin/End`.
   *
   * Begin/End doesn't narrow the dictionary: the whole dictionary stays available, with the Begin With terms
   * first and the End With terms last. The condition Value picker pins them the same way
   * (`CommonDictionaryComponent.leadingTerms` / `trailingTerms`). Legacy's rule picker ignores them and shows
   * the plain dictionary (`UserFormDefinition.vb:14210-14218`); this ordering is a requested divergence.
   * Terms with `OID = 0` (the blank row a fresh grid holds) are skipped. Empty for any other mode. */
  public getBeginEndTerms(
    fieldId: number,
    criteria: FocusCriteriaDefnCriteria[] = []
  ): { begin: DictTerm[]; end: DictTerm[] } {
    const row = (criteria ?? []).find((c) => Number(c?.FieldID) === (Number(fieldId) || 0));
    if (row?.DictTermsToUse !== 'BeginEnd') {
      return { begin: [], end: [] };
    }
    const terms = (list: unknown[] | undefined, key: 'SubCriteriaBeginWith' | 'SubCriteriaEndWith'): DictTerm[] =>
      (list ?? [])
        .map((s) => ((s as Record<string, DictTerm>)?.[key] ?? (s as DictTerm)) as DictTerm)
        .filter((t) => !!Number(t?.OID))
        .map((t) => ({ OID: Number(t.OID), Code: t?.Code ?? '', Name: t?.Name ?? '' }));
    return {
      begin: terms(row.SubCriteriaBeginWith, 'SubCriteriaBeginWith'),
      end: terms(row.SubCriteriaEndWith, 'SubCriteriaEndWith'),
    };
  }

  /** The Focus field's **SubCriteria** terms, as `{key: OID, text: Name}` options.
   *
   * When a SELECT-family field restricts itself to a defined subset of its dictionary, legacy switches the
   * value picker from the live dictionary to a LOCAL data source over exactly those terms —
   * `ValueObj.UseSubCriteriaList = True` / `DictDataSource = sSubCriteriaList`
   * (`UserFormDefinition.vb:11936-11958`), consumed at `:13323-13329`. Without this the picker offers the
   * whole dictionary and a rule can set a value the field itself won't accept. Terms with `OID = 0` are
   * skipped and names de-duplicated, both matching legacy's guards. */
  public getSubCriteriaOptions(fieldId: number, criteria: FocusCriteriaDefnCriteria[] = []): RuleOption[] {
    const row = (criteria ?? []).find((c) => Number(c?.FieldID) === (Number(fieldId) || 0));
    const seen = new Set<string>();
    return (row?.SubCriteria ?? [])
      // Each entry is `{ SubCriteria: DictTerm }` on both paths the field domain can arrive by (the GET
      // payload and the live Fields-tab FormArray, `FieldTabService.getSubCriteria`), but tolerate a bare
      // term so a shape change on either side degrades to "no terms" rather than a runtime throw.
      .map((s) => (s?.SubCriteria ?? (s as unknown as DictTerm)) as DictTerm)
      .filter((t) => !!Number(t?.OID))
      .filter((t) => {
        const name = t?.Name ?? '';
        if (seen.has(name)) {
          return false;
        }
        seen.add(name);
        return true;
      })
      .map((t) => ({ key: String(t.OID), text: t?.Name ?? '' }));
  }

  /** D-3(b) — the single read-only predicate for a rule. Any of the three system flags locks it.
   *
   * Deliberately stricter than legacy in two ways, both recorded as intended divergences:
   * `SystemRule` locks the row even in a non-system definition (legacy leaves the name and `Active`
   * editable), and the `SystemField` cascade covers **every** system field rather than legacy's
   * hardcoded `If i = 1` (`:8932`), which fires on the second criteria row only. */
  public isRuleReadOnly(rule: UserFormDefnRule, systemFieldIds: Set<number>, parentDisabled: boolean): boolean {
    return parentDisabled || !!rule?.SystemRule || this.touchesSystemField(rule, systemFieldIds);
  }

  /** True when the rule references a `SystemField` anywhere — recursively through the condition tree
   * and across the action's `FieldIDs[]` (joined on `DictTerm.OID`, never `Name`/`Code`). */
  public touchesSystemField(rule: UserFormDefnRule, systemFieldIds: Set<number>): boolean {
    if (!systemFieldIds?.size) {
      return false;
    }
    const walk = (c?: UserFormDefnRuleCondition): boolean =>
      !!c && (systemFieldIds.has(c.FieldID) || (c.Conditions ?? []).some(walk));
    return (
      walk(rule?.RootCondition) ||
      (rule?.Actions ?? []).some((a) => (a?.FieldIDs ?? []).some((f) => systemFieldIds.has(f?.OID)))
    );
  }

  /** The reason a rule is locked, for the `si-lock` tooltip. Legacy surfaces nothing at all — it
   * repaints the row its existing background colour (`:8957`) — so an unexplained dead row would be a
   * support call. Returns `''` when the rule is editable. */
  public getReadOnlyReason(
    rule: UserFormDefnRule,
    systemFieldIds: Set<number>,
    parentDisabled: boolean
  ): string {
    if (parentDisabled) {
      return 'This definition is a system definition and cannot be changed.';
    }
    if (rule?.SystemRule) {
      return 'This is a system rule and cannot be changed.';
    }
    if (this.touchesSystemField(rule, systemFieldIds)) {
      return 'This rule references a system field and cannot be changed.';
    }
    return '';
  }

  /** Legacy's row-change gate (`grdRules_BeforeRowColChange`:20502), in legacy's order:
   * (1) at-least-one-condition, (2) mandatory condition values, (3) group conditions have children,
   * (4) mandatory action values. Returns the first failing message, or `''` when the row may be left.
   *
   * @param row the rule row `FormGroup` being left
   * @param responseTypes FieldID → response type, for the value-presence checks
   */
  public getRowChangeBlockMessage(row: FormGroup, responseTypes: Map<number, string>): string {
    const rule = row?.getRawValue();
    const name = rule?.Name || '';
    const conditions = rule?.RootCondition?.Conditions ?? [];

    // (1) At least one condition, unless Apply Always short-circuits the condition pane entirely.
    if (!rule?.ApplyAlways && !conditions.length) {
      return RuleMessages.atLeastOneCondition(name);
    }

    // (2) + (3) walk the tree.
    const condMessage = this.checkConditions(conditions);
    if (condMessage) {
      return condMessage;
    }

    // (4) action.
    return this.checkAction(rule, responseTypes);
  }

  /** The condition-only slice of the row-change gate, for the add-condition / add-group guard: legacy
   * re-validates the current condition before letting a new one be started, but the action section is
   * irrelevant to that decision, so this deliberately stops short of `checkAction`. Returns the first
   * blocking message, or `''` when a new condition/group may be added. */
  public getConditionsBlockMessage(row: FormGroup): string {
    const rule = row?.getRawValue();
    return this.checkConditions(rule?.RootCondition?.Conditions ?? []);
  }

  /** The condition gate scoped to one group's subtree — the same "mandatory Field name / Condition / Value"
   * and "group has children" checks Done runs, but only for the conditions inside `group`. Those checks
   * are not Angular validators, so `group.invalid` alone never reflects them. Returns the first failing
   * message, or `''` when the whole group is complete. */
  public getGroupBlockMessage(group: AbstractControl | null): string {
    return group ? this.checkConditions([group.getRawValue() as UserFormDefnRuleCondition]) : '';
  }

  /** Asks every rendered builder node to repaint its inline errors (see `revealErrorsTick`). */
  public revealErrors(): void {
    this._revealErrorsTick.update((n) => n + 1);
  }

  /** Re-expands every group under `node` that holds a problem (invalid control or failing condition gate),
   * so a blocked Done can scroll to the offending field — a collapsed group does not render its children.
   * Groups that are complete keep whatever collapse state the user chose. */
  public expandGroupsWithProblems(node: AbstractControl | null): void {
    const conditions = node?.get('Conditions') as FormArray;
    for (const child of conditions?.controls ?? []) {
      if (child.get('Operator')?.value !== RuleOperator.Group) {
        continue;
      }
      if (child.invalid || this.getGroupBlockMessage(child)) {
        child.get('ExpandNode')?.setValue(true);
        this.expandGroupsWithProblems(child);
      }
    }
  }

  /** True when any group under `node` has an invalid `GroupName` (blank, too long, or invalid characters).
   * Walks the live controls, not `getRawValue()`, because it is the control's validators that decide. */
  public hasInvalidGroupName(node: AbstractControl | null): boolean {
    const conditions = node?.get('Conditions') as FormArray;
    return (conditions?.controls ?? []).some(
      (child) =>
        (child.get('Operator')?.value === RuleOperator.Group && !!child.get('GroupName')?.invalid) ||
        this.hasInvalidGroupName(child)
    );
  }

  private checkConditions(conditions: UserFormDefnRuleCondition[]): string {
    for (const condition of conditions ?? []) {
      if (condition?.Operator === RuleOperator.Group) {
        // (3) GroupCondHasChildren
        if (!(condition?.Conditions ?? []).length) {
          return RuleMessages.condFieldMandatoryDelete;
        }
        const nested = this.checkConditions(condition.Conditions);
        if (nested) {
          return nested;
        }
        continue;
      }
      // (2) MandatoryCondValues — a Database Appvar condition (e.g. `PATIENT:RACES:Race`) carries its id on
      // `ApplicationVariable.OID`/`FieldTerm.OID` with `FieldID` left at 0, so keying the mandatory-field
      // gate off `FieldID` alone falsely blocked Done on re-entering Edit with no changes. Resolve the
      // effective id the same way `LogicBlockComponent.effectiveFieldId` does.
      const effectiveFieldId = this.conditionFieldId(condition);
      if (!effectiveFieldId) {
        return RuleMessages.condFieldMandatory;
      }
      const fieldName = condition?.FieldTerm?.Name || condition?.ApplicationVariable?.Name || String(effectiveFieldId);
      if (!condition?.Operator || condition.Operator === RuleOperator.None) {
        return RuleMessages.condMandatoryForField(fieldName);
      }
      if (!this.operatorNeedsNoValue(condition.Operator) && !this.conditionHasValue(condition)) {
        return RuleMessages.condValueMandatoryForField(condition?.IsValue === false ? 'field' : 'value', fieldName);
      }
    }
    return '';
  }

  /** The condition's effective field id — its own `FieldID`, else the id carried on `ApplicationVariable`
   * (a Database Appvar field like `PATIENT:RACES:Race`, whose id legacy stores there, not in `FieldID`) or
   * on the persisted `FieldTerm`. Mirrors `LogicBlockComponent.effectiveFieldId` so the mandatory-field
   * gate and the picker agree on whether a field is selected. */
  private conditionFieldId(condition: UserFormDefnRuleCondition): number {
    return (
      Number(condition?.FieldID) ||
      Number(condition?.ApplicationVariable?.OID) ||
      Number(condition?.FieldTerm?.OID) ||
      0
    );
  }

  private conditionHasValue(condition: UserFormDefnRuleCondition): boolean {
    return (condition?.Values ?? []).some(
      (v) =>
        !!v?.UserEntered?.toString().trim() ||
        // A coded value may carry a string `Code`/`Name` rather than a numeric `OID` (categorical codes
        // are strings), so presence can't be judged on `OID` alone.
        !!v?.DictionaryTerm?.OID ||
        !!v?.DictionaryTerm?.Code?.toString().trim() ||
        !!v?.DictionaryTerm?.Name?.toString().trim() ||
        !!v?.FieldTerm?.OID ||
        // Comparison = Field against a Database Appvar (OID > 49999) is held here, not in `FieldTerm`.
        !!v?.ApplicationVariable?.OID
    );
  }

  private checkAction(rule: UserFormDefnRule, responseTypes: Map<number, string>): string {
    const action = rule?.Actions?.[0];
    if (!action?.Action) {
      return RuleMessages.actionMandatory(rule?.Name || '');
    }
    if (this.isMessageAction(action.Action) && !action?.Message?.trim()) {
      return RuleMessages.valueMandatoryForAction(this.getActionLabel(action.Action));
    }
    if (this.isFieldListAction(action.Action) && !(action?.FieldIDs ?? []).length) {
      return RuleMessages.valueMandatoryForAction(this.getActionLabel(action.Action));
    }
    if (this.isSetValueAction(action.Action)) {
      // Legacy holds a Set Value action's target field in `FieldIDs(0)` (one element), not `FieldTerm`
      // (`UserFormDefinition.vb:13148-13152`) — read it from the same slot the picker now writes.
      const field = action?.FieldIDs?.[0];
      if (!field?.OID) {
        return RuleMessages.setValueFieldMandatory;
      }
      const responseType = responseTypes?.get(field.OID);
      // Legacy persists the value in `Value` for every Set Value type; a coded (RADIO GROUP) value also
      // carries a `FieldTerm` re-display helper (`UserFormDefinition.vb:13038-13052`). A SELECT-type value
      // is a `DictionaryTerm`. Accept any of them as "has value".
      const hasValue =
        !!action?.Value?.trim() || !!action?.FieldTerm?.OID || !!action?.DictionaryTerm?.OID;
      // A coded (RADIO GROUP) focus field always requires a value — deliberate divergence from legacy's
      // `msAllowBlankSetValue` exemption (a "set the radio to nothing" rule is not useful); other
      // allow-blank types (Select / Numeric) keep the legacy exemption.
      const valueRequired =
        this.setValueUsesLocalCodedList(responseType) || !this.allowsBlankSetValue(responseType);
      if (!hasValue && valueRequired) {
        return RuleMessages.actionValueMandatory(field.Name || '');
      }
    }
    return '';
  }

  /** The row kebab's two items (D-7). `Delete row` is **never** disabled — it is the CF-021 escape
   * hatch out of an invalid row; the read-only cascade is the one thing that does suppress it, because
   * a system rule must not be deletable either. */
  /** Copy and Delete carry independent disabled flags (CF-021 §Fix-to-reuse 1): `Delete` is the escape
   * hatch and must stay enabled on an invalid row so an unfixable row can never trap the user — it is
   * gated only by a genuine per-row/system lock. `Copy & paste` is an "add" path, so on an invalid grid
   * it stays clickable and is guarded at click time by the shared "Unresolved errors" popup (as `Add
   * rule` is), rather than a silent disable. */
  public getRowMenuItems(cloneDisabled: boolean, deleteDisabled: boolean): Array<{}> {
    return [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled: cloneDisabled,
      },
      {
        text: 'Delete row',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: deleteDisabled,
      },
    ];
  }

  /** The `Add rule` menu (D-23) — the button is a menu trigger, not a direct action, and the chosen
   * position decides array index, which *is* evaluation order (`Rules` is positional end-to-end).
   *
   * `Add below selected` needs a row to be relative to: it is disabled when nothing is selected, so the
   * menu never offers an insert point it can't resolve (it would otherwise have to silently fall back to
   * top or bottom, which is exactly the kind of invisible reinterpretation the position choice exists to
   * avoid). */
  public getAddRuleMenuItems(disabled: boolean, hasSelection: boolean = false): Array<{}> {
    return [
      { text: 'Add to top', icon: 'pi si-arrow-up', key: 'AddTop', disabled },
      { text: 'Add to bottom', icon: 'pi si-arrow-down', key: 'AddBottom', disabled },
      { text: 'Add below selected', icon: 'pi si-arrow-down-right', key: 'AddBelow', disabled: disabled || !hasSelection },
    ];
  }

  /** Wraps a locally-built `RuleOption[]` in the `DictLookupAndLookupResults` shape `cm-dictionarylocal`
   * consumes, so the field pickers render as a **dictionary control fed from a local data source** —
   * legacy's `UseLocalDataSource = True` / `DictDataSource = mActionHideVisList` (`UserFormDefinition.vb`
   * :11442-11443), where the "dictionary" is the definition's own criteria rather than a Cache
   * dictionary. `OID` carries the `FieldID` the D-3(b) system-field cascade and the server join on;
   * `Name` is the display text; `Code` is left blank because a criteria row has no coded value here.
   * `ColumnHeaders = ['Name']` keeps `parseDictionary` to the single visible column. */
  public toLocalFieldDict(options: RuleOption[] = []): DictLookupAndLookupResults {
    return {
      Results: {
        Title: '',
        ColumnHeaders: ['Name'],
        NumResults: options.length,
        Results: options.map((o) => ({ OID: Number(o.key) || 0, Name: o.text, Code: '' })),
      },
    };
  }

  /** The `DictTerm` a field picker should show for a given `FieldID`, resolved against its option list —
   * so a hydrated rule (or one whose field was picked elsewhere) displays its name rather than a blank
   * box. Returns an empty term when nothing matches. */
  public fieldTermForId(fieldId: number, options: RuleOption[] = []): DictTerm {
    const option = options.find((o) => o.key === String(fieldId));
    return fieldId && option ? { OID: fieldId, Code: '', Name: option.text } : { ...EMPTY_DICT };
  }

  /** Default name for a newly grouped condition — legacy never leaves `GroupName` empty. */
  public nextGroupName(existingCount: number): string {
    return `New Group Condition ${existingCount + 1}`;
  }

  /** Builds a new **group** node (`Operator = Group`) for a parent condition, named from how many groups
   * the parent already has and inheriting the parent's connective. Deliberately **unseeded** — callers
   * that start a fresh group push an empty condition into it (so it can't be born failing the
   * "a group must have children" check), while `groupChildAt` wraps an existing child instead. Shared by
   * `logic-group` and the builder-level `Add grouping` button so a group is built one way everywhere. */
  public buildGroupCondition(existingGroupCount: number, logicalOperator: string = LOGICAL_AND): FormGroup {
    return this.buildConditionGroup({
      Operator: RuleOperator.Group,
      LogicalOperator: logicalOperator,
      GroupName: this.nextGroupName(existingGroupCount),
      ExpandNode: true,
    });
  }
}
