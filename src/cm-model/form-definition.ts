import { DictMaint, FocusCriteriaDefnCriteria, MidasFunctions, UserFormDefnRule } from 'projects/cm-midas-api';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { PillEntity } from './core';

/**
 * The name of the Form Designer's own `<ngx-spinner>` overlay.
 *
 * Deliberately **not** the default (`primary`) spinner. `ModuleComponent` toggles `primary` from
 * places that are mid-load for this screen — `assignFields()` hides it once the app-var/user-field
 * round trip settles (`modulecomponent.ts:1639`), which for a definition happens while `loadData` is
 * still waiting on the IndexedDB write that reveals the Fields tab. Sharing `primary` therefore made
 * the overlay come down and go straight back up when the tab started hydrating: two loaders for one
 * open. Naming it hands this screen sole ownership of its overlay, so the shell can hold it open for
 * the whole load and drop it exactly once.
 */
export const FORM_DEFINITION_SPINNER = 'form-definition';

export interface FormDefinitionStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  patientOID: number;
  episodeOID: number;
  formOID: number;
  formName: string;
  encounterOID: number;
  rdeSaveOptions: {};
  qualifyingCriteria?: string;
  forms: {};
  Criteria?: [];
  /** The Rules tab's rules, so a restored pill keeps unsaved rule edits (D-12). Untyped like `Criteria`
   * beside it, because what goes to storage is the raw FormArray value, not the API DTO. */
  Rules?: UserFormDefnRule[];
  /** The rule row that was selected when the pill was minimised, so the user returns to the same rule. */
  selectedRuleIndex?: number;
  /** The rule builder mode (`'empty'|'view'|'edit'`) when the pill was minimised, so an in-progress
   * edit reopens in edit mode rather than collapsing to view. */
  ruleBuilderMode?: string;
  focusRestrictionFeild?: string;
  displayDeactivatedItems: boolean;
  draft?: boolean;
  authentication?: boolean;
  preview?: boolean;
  theData?: {};
  /** The definition's work-copy handle (`^TPO("SESSION")`) returned by the definition GET. Persisted so a
   * pill/tab restore (which skips `loadData`) can re-seat `FieldTabService.workId` — the Rules-tab field
   * lookup keys its `FocusDefnConditions` `LookupID` on `SessionID.WorkID`, and without it the server
   * returns an empty list (500 in the typeahead branch). */
  workId?: number;
  /** Whether the pill's Access entry log (`accessLogID`) already has its exit log, so a restored pill
   * does not post a second one. See `FormDefinitionComponent.closeAccessLog`. */
  accessExitPosted?: boolean;
  defType?: string;
  existingName?: string;
  newFormStatus?: boolean;
  fieldActiveStatusChanged?: boolean;
  /**
   * Read-only mode for a definition pill, which has no inquiry function code to carry it (see
   * `CMFunctionsTree.FocusDefinitionDef`). The route is identical to the editable pill's, so this flag
   * is the *only* thing that survives a pill switch — `Navigation` hands it over once as
   * `navParams.readOnly` and every later restore reads it from here.
   */
  readOnly?: boolean;
  /** RDE (Task 11.11, S3): the required DB rows were pre-loaded, so a restore never re-adds them. */
  rdeRequiredPreloaded?: boolean;
  /** RDE (L-F13): `DDFieldLFN` -> FieldID of DB rows added/removed this session (legacy `mhtRDEDDLFNs`). */
  rdeFieldIdByLfn?: Record<string, number>;
  /**
   * Medical Records Definition (engg-task 11.12, Q3): the Settings `Display inactive items` toggle is a
   * **UI-only** grid filter for `MRS` — never written to the `displayDeactivatedItems` control, never
   * persisted, never dirtying the form. Kept in the pill state only so a pill switch keeps the view.
   */
  showInactiveItems?: boolean;
}

export enum UFDTabs {
  'Fields',
  'Rules',
  'Form',
}

export enum RDETabs {
  'Fields',
  'Rules',
  'Description',
  'Form',
  'Save Options',
}

export interface CriteriaDefn extends FocusCriteriaDefnCriteria {
  Edited?: boolean;
  isCustomize?: boolean;
}

export interface FormModel {
  Criteria: FormControl<string>;
  ResponseValidation: FormGroup;
  Active: FormControl<Boolean>;
  Edited: FormControl<Boolean>;
  MemberOfDisabled: FormControl<Boolean>;
  MemberOf: FormGroup;
  Saved: FormControl<Boolean>;
  Draft: FormControl<string>;
  FieldID: FormControl<string>;
  Readonly: FormControl<Boolean>;
  LocationToStore: FormControl<string>;
  isCustomize: FormControl<Boolean>;
  SystemField: FormControl<Boolean>;
  Mandatory: FormControl<Boolean>;
  PromptAlignment: FormGroup;
  DataEntryPrompt: FormControl<string>;
  PromptID: FormControl<string>;
  CriteriaInstructions: FormControl<string>;
  PromptIsBlank: FormControl<Boolean>;
  contextVisible: FormControl<string>;
  PromptWidth: FormControl<string>;
  LayoutRow: FormControl<string>;
  FieldWidth: FormControl<string>;
  LayoutColumn: FormControl<string>;
  FieldHeight: FormControl<string>;
  LineColor: FormGroup;
  LineWidth: FormGroup;
  LineAlignment: FormGroup;
  Font: FormGroup;
  FontStyle: FormGroup;
  FontSize: FormGroup;
  LabelColor: FormGroup;
  SubCriteria?: FormArray<FormGroup<SubCriteria>>;
  DictTermsToUse?: FormControl<string>;
}

export interface SubCriteria {
  SubCriteria: FormGroup<FormItem>;
}

export interface FormItem {
  Code: FormControl<string>;
  Name: FormControl<string>;
  OID: FormControl<string>;
}

export enum FieldSubTabsUFD {
  'CATEGORICAL' = 'Categorical|Instructions|Prompt|Layout',
  'CHECKBOX' = 'Instructions|Prompt|Layout',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout',
  'COMMENTS' = 'Comments|Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout',
  'DATE' = 'Instructions|Prompt|Layout',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'LINE' = 'Line',
  'NUMERIC' = 'Numeric|Instructions|Prompt|Layout',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Text|Instructions|Prompt|Layout',
  'TIME' = 'Instructions|Prompt|Layout',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout',
}
export enum FieldSubTabsRDE {
  'CATEGORICAL' = 'Categorical|Instructions|Prompt|Layout',
  'CHECKBOX' = 'Instructions|Prompt|Layout',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout',
  'COMMENTS' = 'Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout',
  'DATE' = 'Instructions|Prompt|Layout',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'LINE' = 'Line',
  'NUMERIC' = 'Numeric|Instructions|Prompt|Layout',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Text|Instructions|Prompt|Layout',
  'TIME' = 'Instructions|Prompt|Layout',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout',
}
export enum FocusSubTabProcess {
  'CATEGORICAL' = 'Categorical|Instructions|Prompt|Layout|Lookup',
  'CHECKBOX' = 'Instructions|Prompt|Layout|Lookup',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout|Lookup',
  'COMMENTS' = 'Comments|Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout|Lookup',
  'DATE' = 'Instructions|Prompt|Layout|Lookup',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions|Prompt|Layout|Lookup',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout|Lookup',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout|Lookup',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout|Lookup',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'LINE' = 'Line',
  'NUMERIC' = 'Numeric|Instructions|Prompt|Layout|Lookup',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout|Lookup',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout|Lookup',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Text|Instructions|Prompt|Layout|Lookup',
  'TIME' = 'Instructions|Prompt|Layout|Lookup',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout|Lookup',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout|Lookup',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout|Lookup',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout|Lookup',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout|Lookup',
}

export enum FocusSubTabPatient {
  'CATEGORICAL' = 'Categorical|Instructions|Prompt|Layout|Explorer',
  'CHECKBOX' = 'Instructions|Prompt|Layout|Explorer',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout|Explorer',
  'COMMENTS' = 'Comments|Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout|Explorer',
  'DATE' = 'Instructions|Prompt|Layout|Explorer',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions|Prompt|Layout|Explorer',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout|Explorer',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout|Explorer',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout|Explorer',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'LINE' = 'Line',
  'NUMERIC' = 'Numeric|Instructions|Prompt|Layout|Explorer',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout|Explorer',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout|Explorer',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Text|Instructions|Prompt|Layout|Explorer',
  'TIME' = 'Instructions|Prompt|Layout|Explorer',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout|Explorer',
}

export enum FocusSubTabEncounter {
  'CATEGORICAL' = 'Categorical|Instructions|Prompt|Layout|Explorer',
  'CHECKBOX' = 'Instructions|Prompt|Layout|Explorer',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout|Explorer',
  'COMMENTS' = 'Comments|Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout|Explorer',
  'DATE' = 'Instructions|Prompt|Layout|Explorer',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions|Prompt|Layout|Explorer',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout|Explorer',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout|Explorer',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout|Explorer',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'LINE' = 'Line',
  'NUMERIC' = 'Numeric|Instructions|Prompt|Layout|Explorer',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout|Explorer',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout|Explorer',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Text|Instructions|Prompt|Layout|Explorer',
  'TIME' = 'Instructions|Prompt|Layout|Explorer',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout|Explorer',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout|Explorer',
}

/**
 * Medical Records Definition (`MRS`). Legacy `FocusDefinition.SetupSubCategory` (`FocusDefinition.vb:2530-2601`)
 * shows only the response type's own tab (Categorical / Computed / Elapsed / Single/Multi-Select) plus
 * Instructions. The Restrictions tab never shows for MRS (`FacilityRestrictionInvisible`, `:3391-3432`), and
 * the legacy form has no Text / Prompt / Layout / Explorer / Comments tabs.
 */
export enum FocusSubTabMRS {
  'CATEGORICAL' = 'Categorical|Instructions',
  'CHECKBOX' = 'Instructions',
  'COMBINED DATE/TIME' = 'Instructions',
  'COMMENTS' = 'Instructions',
  'COMPUTED' = 'Computed|Instructions',
  'DATE' = 'Instructions',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions',
  'ELAPSED TIME' = 'Elapsed Time|Instructions',
  'NUMERIC' = 'Instructions',
  'RADIO GROUP' = 'Instructions',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions',
  'TEXT' = 'Instructions',
  'TIME' = 'Instructions',
  'WORD PROCESSING' = 'Instructions',
  'YES/NO' = 'Instructions',
  'YES/NO/BLANK' = 'Instructions',
  'YES/NO/NA/BLANK' = 'Instructions',
  'YES/NO/UNKNOWN' = 'Instructions',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions',
}

export const responseTypeSubTabCommonConfig = {
  FieldSubTabsUFD,
  FieldSubTabsRDE,
  FocusSubTabProcess,
  FocusSubTabPatient,
  FocusSubTabEncounter,
  FocusSubTabMRS,
};

export const responseTypeSubtabMap = [
  {
    name: 'ESD',
    key: 'FieldSubTabsUFD',
  },
  {
    name: 'RDE',
    key: 'FieldSubTabsRDE',
  },
  {
    name: 'Process',
    key: 'FocusSubTabProcess',
  },
  {
    name: 'Patient',
    key: 'FocusSubTabPatient',
  },
  {
    name: 'Encounter',
    key: 'FocusSubTabEncounter',
  },
  // Must stay after `Encounter`: an MRS definition is saved as type Encounter, and the last match wins in
  // `FormDefinitionService.getResponseTypeSubtabConfig`.
  {
    name: 'MRS',
    key: 'FocusSubTabMRS',
  },
];

export enum FDTabs {
  'Fields',
  'Rules',
  'Qualifying Criteria',
  'Form',
}

export const DynamicSubTabItems = [
  'Single/Multi-Select',
  'Radio Group',
  'Text',
  'Numeric',
  'Comments',
  'Computed',
  'Categorical',
  'Elapsed Combo',
  'Elapsed Days',
  'Elapsed Time',
  'Image',
  'HTML',
  'Line',
  'Explorer',
  'Lookup',
  'Label',
];

export interface tDynamicColumn {
  name: string;
  required?: boolean;
}

export const UFDResponseTypes = [
  { label: 'CATEGORICAL', value: 'CATEGORICAL' },
  { label: 'CHECKBOX', value: 'CHECKBOX' },
  { label: 'COMBINED DATE/TIME', value: 'COMBINED DATE/TIME' },
  { label: 'COMMENTS', value: 'COMMENTS' },
  { label: 'COMPUTED', value: 'COMPUTED' },
  { label: 'DATE', value: 'DATE' },
  { label: 'DROP DOWN SINGLE SELECT', value: 'DROP DOWN SINGLE SELECT' },
  { label: 'ELAPSED COMBINED DAYS/TIME', value: 'ELAPSED COMBINED DAYS/TIME' },
  { label: 'ELAPSED DAYS', value: 'ELAPSED DAYS' },
  { label: 'ELAPSED TIME', value: 'ELAPSED TIME' },
  { label: 'GRID', value: 'GRID' },
  { label: 'GROUP', value: 'GROUP' },
  { label: 'HTML CODE', value: 'HTML CODE' },
  { label: 'IMAGE', value: 'IMAGE' },
  { label: 'LABEL', value: 'LABEL' },
  { label: 'LINE', value: 'LINE' },
  { label: 'NUMERIC', value: 'NUMERIC' },
  { label: 'RADIO GROUP', value: 'RADIO GROUP' },
  { label: 'SELECT MULTIPLE', value: 'SELECT MULTIPLE' },
  { label: 'SELECT SINGLE', value: 'SELECT SINGLE' },
  { label: 'SPACE', value: 'SPACE' },
  { label: 'TAB', value: 'TAB' },
  { label: 'TEXT', value: 'TEXT' },
  { label: 'TIME', value: 'TIME' },
  { label: 'WORD PROCESSING', value: 'WORD PROCESSING' },
  { label: 'YES/NO', value: 'YES/NO' },
  { label: 'YES/NO/BLANK', value: 'YES/NO/BLANK' },
  { label: 'YES/NO/NA/BLANK', value: 'YES/NO/NA/BLANK' },
  { label: 'YES/NO/UNKNOWN', value: 'YES/NO/UNKNOWN' },
  { label: 'YES/NO/UNKNOWN/BLANK', value: 'YES/NO/UNKNOWN/BLANK' },
];

export const ResponseSingleSelectDropDownType = [
  { label: 'DROP DOWN SINGLE SELECT', value: 'DROP DOWN SINGLE SELECT' },
  { label: 'SELECT SINGLE', value: 'SELECT SINGLE' },
];

export const FieldTypeTableColWidth = {
  fieldName: '30%',
  responseType: '30%',
  active: '10%',
  memberof: '20%',
  config: '10%',
};
export const RDEResponseTypes = [
  { label: 'GROUP', value: 'GROUP' },
  { label: 'HTML CODE', value: 'HTML CODE' },
  { label: 'IMAGE', value: 'IMAGE' },
  { label: 'LABEL', value: 'LABEL' },
  { label: 'LINE', value: 'LINE' },
  { label: 'SPACE', value: 'SPACE' },
  { label: 'TAB', value: 'TAB' },
];

/** Standing note on the Elapsed Combo / Elapsed Days / Elapsed Time customization tabs, telling the
 * designer up front what an elapsed field needs rather than waiting for the operands to be left empty. */
export const ELAPSED_RANGE_REQUIRED_MESSAGE =
  'Calculation cannot be performed until the Start and End range is defined';

/** Response types that take a Field Height (legacy `msAllowFieldHeight`, `UserFormDefinition.vb:5645`). */
export const LayoutFieldHeightTypes = ['COMMENTS', 'GRID', 'SELECT MULTIPLE', 'SPACE', 'TAB', 'WORD PROCESSING', 'MULTI-TEXT'];

/** Response types that take no Field Width (legacy `msExcludeFieldWidth`, `UserFormDefinition.vb:5648`). */
export const LayoutNoFieldWidthTypes = ['HTML CODE', 'IMAGE', 'LABEL', 'LINE', 'TAB'];

/**
 * Default Field Width / Field Height per response type, keyed like the server table (`DefineDefaults^mmUserForm`).
 * `FieldTabService.layoutDefaultFor` falls back to this while the server table is unavailable, so a type change
 * still fills the Layout tab. Only sizes the type takes are listed; GRID width stays blank (sum of its columns).
 */
export const ResponseTypeLayoutDefaults: Record<string, { Width?: string; Height?: number }> = {
  CHECKBOX: { Width: '50' },
  CATEGORICAL: { Width: '210' },
  CATAGORICAL: { Width: '210' },
  'COMBINED DATE/TIME': { Width: '180' },
  COMMENTS: { Width: '300', Height: 120 },
  COMPUTED: { Width: '210' },
  DATE: { Width: '100' },
  'DROP DOWN SINGLE SELECT': { Width: '210' },
  'ELAPSED DAYS': { Width: '90' },
  'ELAPSED TIME': { Width: '90' },
  'ELAPSED COMBINED DAYS/TIME': { Width: '210' },
  GRID: { Height: 125 },
  GROUP: { Width: '210' },
  'MULTI-TEXT': { Width: '210', Height: 75 },
  NUMERIC: { Width: '210' },
  'RADIO GROUP': { Width: '210' },
  'SELECT MULTIPLE': { Width: '210', Height: 75 },
  'SELECT SINGLE': { Width: '210' },
  SPACE: { Width: '50', Height: 25 },
  TAB: { Height: 150 },
  TEXT: { Width: '210' },
  TIME: { Width: '70' },
  'WORD PROCESSING': { Width: '210', Height: 60 },
  'YES/NO': { Width: '95' },
  'YES/NO/BLANK': { Width: '230' },
  'YES/NO/NA/BLANK': { Width: '230' },
  'YES/NO/UNKNOWN': { Width: '175' },
  'YES/NO/UNKNOWN/BLANK': { Width: '230' },
};

export const MemberOfTypes = ['GROUP', 'TAB', 'GRID'];
export const ConditionalMemberOfTypes = ['GROUP', 'TAB'];
/** Response types whose Customizations panel drops the Explorer tab once the field is a member of a GRID
 * container — a GRID row's own subcriteria explorer already covers that field, so a second Explorer tab
 * on the member itself would be redundant. */
export const YesNoResponseTypes = ['YES/NO', 'YES/NO/BLANK', 'YES/NO/NA/BLANK', 'YES/NO/UNKNOWN', 'YES/NO/UNKNOWN/BLANK'];
export const ExcludeGridFromListedResponseType = [
  'GRID',
  'TAB',
  'SPACE',
  'SELECT MULTIPLE',
  'RADIO GROUP',
  'LINE',
  'LABEL',
  'IMAGE',
  'HTML CODE',
  'GROUP',
];
export const ExcludeList = {
  ExcludeFromMandatory: [
    'CHECKBOX',
    'COMPUTED',
    'CATEGORICAL',
    'ELAPSED DAYS',
    'ELAPSED COMBINED DAYS/TIME',
    'ELAPSED TIME',
    'GROUP',
    'HTML CODE',
    'IMAGE',
    'LABEL',
    'LINE',
    'SPACE',
    'TAB',
  ],
  ExcludeFromActiveResponseType: [
    'GROUP',
    'HTML CODE',
    'IMAGE',
    'LABEL',
    'LINE',
    'SPACE',
    'TAB',
    'SELECT SINGLE',
    'DROP DOWN SINGLE SELECT',
  ],
  ExcludeFromNew: ['COMPUTED', 'CATEGORICAL', 'ELAPSED DAYS', 'ELAPSED COMBINED DAYS/TIME', 'ELAPSED TIME'],
};

/**
 * RDE type (the `focusDefnType` value `FormDefinitionService.getFormDefinitionType` gives each code) → the
 * per-type entry code. The combined listing creates under `RDED`; the type picked in the create modal is
 * mapped back through this to the code the editor then runs under (Task 11.11, 3.3).
 */
export const RDEEntryCodeByType: Readonly<Record<string, MidasFunctions>> = {
  Risk: MidasFunctions.RDEDR,
  'Patient Relations': MidasFunctions.RDEDP,
  'Employee Health': MidasFunctions.RDEEHE,
};

export const RDEFormTypeWithMandatory = {
  RDEDR: 11,
  RDEDP: 36,
  RDEEHE: 40,
  RDEDRI: 11,
  RDEEHEI: 40,
  RDEDPI: 36,
};
export enum FocusFormDefinitionTabs {
  fieldsTab,
  rulesTab,
  qualifyingTab,
  formTab,
}
export enum UFFormDefinitionTabs {
  fieldsTab,
  rulesTab,
  formTab,
}
export enum RDEFormDefinitionTabs {
  fieldsTab,
  rulesTab,
  qualifyingTab,
  formTab,
  rdeSaveOptions,
}
export const GetFocusFormDefinition = () => {
  return {
    ByField: {
      fieldsTab: FocusFormDefinitionTabs.fieldsTab,
      rulesTab: FocusFormDefinitionTabs.rulesTab,
      qualifyingTab: FocusFormDefinitionTabs.qualifyingTab,
      formTab: FocusFormDefinitionTabs.formTab,
    },
  };
};
export const GetUFFormDefinition = () => {
  return {
    ByField: {
      fieldsTab: UFFormDefinitionTabs.fieldsTab,
      rulesTab: UFFormDefinitionTabs.rulesTab,
      formTab: UFFormDefinitionTabs.formTab,
    },
  };
};
export const GetRDEFormDefinition = () => {
  return {
    ByField: {
      fieldsTab: FocusFormDefinitionTabs.fieldsTab,
      rulesTab: FocusFormDefinitionTabs.rulesTab,
      qualifyingTab: FocusFormDefinitionTabs.qualifyingTab,
      formTab: FocusFormDefinitionTabs.formTab,
      rdeSaveOptions: RDEFormDefinitionTabs.rdeSaveOptions,
    },
  };
};

/**
 * Medical Records Definition (`MRS`, engg-task 11.12) has two tabs: `Criteria` (the Fields tab under its
 * `MRS` label — the tab *key* stays `Fields`) and `Qualifying Criteria`. No Rules / Form tabs (U7).
 */
export enum MRSFormDefinitionTabs {
  fieldsTab,
  qualifyingTab,
}
export const GetMRSFormDefinition = () => {
  return {
    ByField: {
      fieldsTab: MRSFormDefinitionTabs.fieldsTab,
      qualifyingTab: MRSFormDefinitionTabs.qualifyingTab,
    },
  };
};

export const FormDefinitionCodes = ['FD', 'RDEDR', 'RDEEHE', 'RDEDP', 'ESD', 'URE', 'MRS'];
export interface DictMaint_Ext extends DictMaint {
  DisplayValue?: string;
  Code?: string;
}
export interface DictionaryObject {
  OID?: number;
  Name?: string;
  Code?: string;
  DisplayValue?: string;
}

export interface ResponseTypeObjectAPI {
  OID?: number;
  Description?: string;
  Code?: string;
  DisplayValue?: string;
}
export interface ResponseTypeObject {
  index: string;
  responseType: string;
}
export const validationMessage = {
  No_Child_Grid_Error:
    'The following grids have no members. You must add a member or delete the grid.' +
    '\n <br/>' +
    'Corrective action must be taken before the definition can be saved.' +
    '\n <br/> \n <br/>',
  Computed_Warning:
    'One or more calculated fields has been added or modified.' +
    '\n <br/>' +
    'Re-process calculated fields for this definition?' +
    '\n <br/>' +
    'The definition cannot be modified until the processing is complete.',
  Active_Checkbox_Warning:
    'You may need to update any user-defined reporting templates which reference this definition. ',
  // MRS (legacy `FocusDefinition.vb:2376`) names the criteria, not the definition.
  Active_Checkbox_Warning_MRS:
    'You may need to update any user-defined reporting templates which reference criteria modified in this definition.',
  Definition_not_Save_Warning: 'Definition will be saved but will not be renamed',
  Activated: ' and activated.',
  Deactivated: ' and deactivated.',
  Or_Activated: ' or activated.',
  Or_Deactivated: ' or deactivated.',
  Renamed_From: 'The definition will be renamed from ',
  To: ' to ',
  UserField_UncheckDraft:
    'Once you activate and save this definition, you can no longer make certain modifications to the data on the Fields tab.' +
    '<br/><br/>' +
    'This definition cannot be returned to the draft mode. Click the Help button for additional information.' +
    '<br/><br/>' +
    'Do you want to continue?',
  RDE_Mandatory_Start: 'The below database',
  RDE_Mandatory_Middle:
    ' missing. Click the Database Fields button to add all required fields to the form before saving the definition:',
  // eslint-disable-next-line quotes
  RDE_Change_Msg: "The changes you've made to this form have not yet been saved.",
  No_Fields_Added_Error: 'No fields have been added to the form. You must add at least one field before the definition can be saved.',
  // AB#1773998: shown on create when the RDE type has no required DB fields (legacy `UserFormDefinition.vb:9418`
  // wording, naming the "Add Database fields" button).
  RDE_Select_Database_Fields:
    'All required Field Names are missing. Click the Add Database fields button to add them to the form before saving the definition.' +
    '<br>Any changes made to the data on this form were not saved.',
};
