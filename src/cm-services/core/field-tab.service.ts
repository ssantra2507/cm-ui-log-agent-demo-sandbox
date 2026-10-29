import { Injectable } from '@angular/core';
import { FormArray, FormControl, FormGroup, ValidatorFn, Validators, NonNullableFormBuilder } from '@angular/forms';
import { DictTerm, MidasFunctions, UserFormDefnLayoutDefault } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  LayoutFieldHeightTypes,
  LayoutNoFieldWidthTypes,
  RDEResponseTypes,
  ResponseTypeLayoutDefaults,
} from 'src/cm-model/form-definition';
import { FormDefinitionConstants } from 'src/cm-form-definition/form-definition.constant';
import { CustomizationTabs } from 'src/cm-model/field-tab';
import { BehaviorSubject } from 'rxjs';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import {
  constantSubTabs,
  warningMessages,
  DICTIONARY_BACKED_RESPONSE_TYPES,
  DEFAULT_FOCUS_DICTIONARY,
} from 'src/cm-core/classes/constant';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FormDefinitionService } from './form-definition.service';

/** Legacy `UserFormDefinition` locks this RDE DB field's name (L-F7). */
const RDE_EVENT_DATE_FIELD = 'Event Date';
/** Row fields edited through `cm-comment` (Prompt / Instructions / HTML tabs). */
const COMMENT_TEXT_FIELDS = ['DataEntryPrompt', 'CriteriaInstructions', 'HTMLCode'];
@Injectable({
  providedIn: 'root',
})
export class FieldTabService {
  constructor(
    private customValidators: CMValidators,
    protected modalService: BsModalService,
    private formDefinitionService: FormDefinitionService,
    private nonNullFormBuilder: NonNullableFormBuilder
  ) {}
  public tabvalid = new BehaviorSubject(false);
  public CriteriaInvalid = new BehaviorSubject(false);
  public selectMultiple = new BehaviorSubject(false);
  public explorerLookUpStatus = new BehaviorSubject(false);
  public selectTerm = new BehaviorSubject(false);
  public formType;
  public workId;
  /** The screen's MIDAS function code (FD / ESD / RDEDP …) — the "type of definition", passed on the
   * `FocusDefnConditions` field-name lookup so the server scopes it to this definition type (legacy sends
   * `FunctionCode` on that DictLookup). Set from the route in `form-definition.component.loadData`. */
  public functionCode: MidasFunctions;
  public elapsStatus: boolean = false;

  public populateFieldTable(rowData): FormGroup {
    const fieldFormGroup = new FormGroup({
      Criteria: new FormControl('', {
        validators: [
          Validators.required,
          this.customValidators.noInvalidCacheCharacters(),
          this.customValidators.noInvalidFieldNameCharacters(),
          this.customValidators.fieldNameMaxLength(80),
          Validators.minLength(1),
        ],
      }),
      ResponseValidation: new FormGroup({
        Name: new FormControl('', [Validators.required]),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Active: new FormControl(''),
      Edited: new FormControl(false),
      MemberOfDisabled: new FormControl(false),
      MemberOf: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Saved: new FormControl(''),
      Draft: new FormControl(''),
      FieldID: new FormControl(''),
      Readonly: new FormControl(''),
      CriteriaCode: new FormControl(''),
      DisplayOnGrid: new FormControl(false),
      DisplayOrder: new FormControl(''),
      DDFieldLFN: new FormControl(''),
      DDFieldIdentifier: new FormControl(''),
      LocationToStore: new FormControl(''),
      isCustomize: new FormControl(false),
      SystemField: new FormControl(false),
      Mandatory: new FormControl(false),
      subTabKey: new FormControl(''),
      PromptAlignment: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      DataEntryPrompt: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)],
      }),
      PromptID: new FormControl('', {
        validators: [
          this.customValidators.noInvalidCacheCharacters(),
          Validators.maxLength(7),
          Validators.minLength(1),
        ],
      }),
      CriteriaInstructions: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)],
      }),
      PromptIsBlank: new FormControl(false),
      contextVisible: new FormControl(false),
      PromptWidth: new FormControl('', {
        validators: [this.customValidators.nonNegativeInteger(), Validators.maxLength(3), Validators.minLength(0)],
      }),
      LayoutRow: new FormControl('', {
        validators: [this.customValidators.positiveNumeric(), Validators.maxLength(3), Validators.minLength(1)],
      }),
      FieldWidth: new FormControl('', {
        validators: [this.customValidators.nonNegativeInteger(), Validators.maxLength(4), Validators.minLength(1)],
      }),
      LayoutColumn: new FormControl('', {
        validators: [this.customValidators.positiveNumeric(), Validators.maxLength(2), Validators.minLength(0)],
      }),
      FieldHeight: new FormControl('', {
        validators: [this.customValidators.nonNegativeInteger(), Validators.maxLength(4), Validators.minLength(0)],
      }),
      LineColor: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      LineWidth: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      LineAlignment: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Font: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      FontStyle: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      FontSize: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      LabelColor: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      NumericValidation: new FormControl({}),
      TextValidation: new FormControl({}),

      PatientExplorerDisplayField: new FormControl(false),
      PatientExplorerColHeader: new FormControl('', {
        validators: [
          this.customValidators.noInvalidCacheCharacters(),
          Validators.maxLength(40),
          Validators.minLength(0),
        ],
      }),
      ProcessFocusLookUpField: new FormControl(false),
      ProcessFocusLkupColHeader: new FormControl('', {
        validators: [
          this.customValidators.noInvalidCacheCharacters(),
          Validators.maxLength(40),
          Validators.minLength(0),
        ],
      }),

      DefaultAreaCode: new FormControl('', {
        validators: [this.customValidators.positiveNumeric(), Validators.maxLength(3), Validators.minLength(0)],
      }),
      SubCriteria: this.addFormArray(rowData, 'SubCriteria'),
      SubCriteriaBeginWith: this.addFormArray(rowData, 'SubCriteriaBeginWith'),
      SubCriteriaEndWith: this.addFormArray(rowData, 'SubCriteriaEndWith'),
      RadioGroups: new FormArray(
        !rowData?.RadioGroups ? [] : rowData?.RadioGroups?.map((subItem) => this.getRadioGroups(subItem))
      ),
      CategoricalSourceField: new FormControl({}, { validators: [this.categoricalSourceFieldRequired()] }),
      CategoricalFields: new FormArray(
        !rowData?.CategoricalFields
          ? []
          : rowData?.CategoricalFields?.map((subItem) => this.getCategoricalGroup(subItem))
      ),
      ComputedFields: new FormArray(
        !rowData?.ComputedFields ? [] : rowData?.ComputedFields?.map((subItem) => this.getComputedGroup(subItem))
      ),
      StartDateField: new FormControl({}),
      EndDateField: new FormControl({}),
      StartTimeField: new FormControl({}),
      EndTimeField: new FormControl({}),
      StartCombinedDateTimeField: new FormControl({}),
      EndCombinedDateTimeField: new FormControl({}),
      StartCombinedFieldID: new FormControl(''),
      EndDateFieldID: new FormControl(''),
      EndTimeFieldID: new FormControl(''),
      StartDateFieldID: new FormControl(''),
      StartTimeFieldID: new FormControl(''),
      DictTermsToUse: new FormControl(null),
      DictionaryNumber: new FormControl(null),
      MidicDictionary: new FormControl('', {
        validators: [this.midicDictionaryRequired(), this.dictionaryRequiredForDictionaryTypes()],
      }),
      HTMLCode: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)],
      }),
      ImageFile: new FormControl('', {
        validators: [
          this.customValidators.noInvalidCacheCharacters(),
          Validators.maxLength(80),
          Validators.minLength(0),
        ],
      }),
      SecureComments: new FormControl(''),
    });
    // FormControl validators run at FormControl construction time, before this FormGroup
    // exists to be their `parent` — so categoricalSourceFieldRequired's first pass always
    // sees `control.parent === null` and reports valid. Re-run it now that parent is wired up.
    fieldFormGroup.get('CategoricalSourceField')?.updateValueAndValidity({ onlySelf: true });
    fieldFormGroup.get('MidicDictionary')?.updateValueAndValidity({ onlySelf: true });
    // Same reasoning as above: `subCriteriaRequired` reads `DictTermsToUse` off the control's parent,
    // which isn't wired up until this group exists.
    fieldFormGroup.get('SubCriteria')?.updateValueAndValidity({ onlySelf: true });
    fieldFormGroup.get('SubCriteriaBeginWith')?.updateValueAndValidity({ onlySelf: true });
    fieldFormGroup.get('SubCriteriaEndWith')?.updateValueAndValidity({ onlySelf: true });
    return fieldFormGroup;
  }

  /** Builds one sub-criteria row for `SubCriteria` / `SubCriteriaBeginWith` / `SubCriteriaEndWith`.
   *
   * The term is read from the control's **own** key. It used to be read from `SubCriteriaBeginWith`
   * unconditionally, so only the Begin-With array ever hydrated: `SubCriteria` and `SubCriteriaEndWith`
   * rows were built with the right row count but a blank `{Name:'',OID:'',Code:''}` term. That silently
   * dropped a Select Single/Multiple field's defined term subset from the live Fields-tab form — which the
   * Rules tab reads as its field domain (`RulesTabService.getSubCriteriaOptions`), leaving a Set Value
   * action with no terms to offer. */
  getSubCriteria(subItem, subCriteria): FormGroup {
    const term = subItem?.[subCriteria] as { Name?: string; OID?: string | number; Code?: string } | undefined;
    const subCriteriaFormGroup = this.nonNullFormBuilder.group({
      [subCriteria]: new FormGroup({
        Name: new FormControl(term?.Name || ''),
        OID: new FormControl(term?.OID || ''),
        Code: new FormControl(term?.Code || ''),
      }),
    });
    return subCriteriaFormGroup;
  }

  /**
   * The Categorical panel's `Field` (its `req_field` label has always said so) — required, but only on a
   * CATEGORICAL row: `populateFieldTable` builds every response type's controls on every row, so an
   * unconditional validator would leave every other field on the definition invalid.
   *
   * Neither stock validator expresses it. `Validators.required` passes because the control holds a
   * `{OID, Name, Code}` term and starts life as `{}`, which is truthy; `dictionaryRequiredValidator`
   * objects only to an explicitly *empty* term (`OID: 0`), never to that initial empty object. So the
   * test is for a term that names something — `Name` as well as `OID`, since a lookup can hand back a
   * code-only term.
   *
   * Active rows only, as in legacy (`Focus/UserFormDefinition.vb` `FormDataSave`: the missing-source check
   * sits inside `If objFocDefn.Criteria(iRow).Active = True`). A deactivated row is hidden from the grid,
   * so failing it would block Save on a row the user cannot see (Bug 1765555).
   */
  private categoricalSourceFieldRequired(): ValidatorFn {
    return (control) => {
      const responseType = control?.parent?.get('ResponseValidation')?.get('Name')?.value;
      if (responseType !== constantSubTabs.categorical || control?.parent?.get('Active')?.disabled || control?.parent?.get('Active')?.value === false) {
        return null;
      }
      const term = control?.value;
      return term?.Name || +term?.OID > 0 ? null : { required: true };
    };
  }

  /**
   * A row's dictionary is required, but — as in legacy — a term counts as populated when it has an `OID`
   * **or** a `Name` (`Focus/UserFormDefinition.vb:7667-7669`). DataVision definitions carry dictionaries
   * numbered above 2500 that aren't in `^MIDIC(0`, so they arrive as `{OID: 0, Name: 'ANTIBIOTICS'}` with
   * the number in `DictionaryNo` (`:7695-7699`). The shared `dictionaryRequiredValidator` rejects any
   * `OID: 0`, which left those definitions invalid on load and blocked Preview (it saves first when the
   * form is invalid) with "One or more problems found" (Bug 1765555 — reintroduced once by a merge that
   * restored the shared validator here; do not swap it back).
   */
  private midicDictionaryRequired(): ValidatorFn {
    return (control) => {
      const term = control?.value;
      return term && +term.OID === 0 && !term.Name ? { required: true } : null;
    };
  }

  /**
   * `MidicDictionary`'s own `midicDictionaryRequired` only objects to an explicitly empty term
   * (`OID: 0`) — it treats the field's initial `''` as valid, so the field was never actually required in
   * practice. For every dictionary-backed type the dictionary drives the field's whole option list, so all
   * three get a real required check, and the `Single/Multi-Select` panel marks the label accordingly.
   *
   * A row only ever reaches the user already satisfying this check: `applyDefaultDictionary` below supplies
   * the default on every path that produces a dictionary-backed row — a response-type change
   * (`FieldsTabV2Component.syncDefaultDictionary`), hydration from a stored definition, and fields copied
   * from another definition — so a definition saved before this check existed with `Dictionary: 'None'` is
   * healed as it loads rather than arriving invalid with no way back. What the check catches is the user
   * clearing the picker themselves, which is the one empty dictionary nothing should silently refill.
   */
  private dictionaryRequiredForDictionaryTypes(): ValidatorFn {
    return (control) => {
      const responseType = control?.parent?.get('ResponseValidation')?.get('Name')?.value;
      if (!DICTIONARY_BACKED_RESPONSE_TYPES.has(responseType)) {
        return null;
      }
      const term = control?.value;
      return term?.Name || +term?.OID > 0 ? null : { required: true };
    };
  }

  /**
   * Give a dictionary-backed row the `FOCUS-SUBCRITERIA` / `All` default when it has no dictionary of its
   * own, and report whether it needed one. A no-op on every other response type, and on a row that already
   * names a dictionary.
   *
   * The "already has one" test matches `dictionaryRequiredForDictionaryTypes` exactly — `Name` counts as
   * well as `OID`, since a lookup can hand back a code-only term — so the two can never disagree and write
   * a default over a dictionary the validator was happy with.
   *
   * `emitEvent: false` is for the hydration callers, which fill a whole definition in and then bring the
   * `FormArray` back in step once.
   */
  public applyDefaultDictionary(row, options: { emitEvent?: boolean } = {}): boolean {
    const dictionary = row?.get('MidicDictionary');
    const responseType = row?.get('ResponseValidation')?.get('Name')?.value;
    if (!dictionary || !DICTIONARY_BACKED_RESPONSE_TYPES.has(responseType)) {
      return false;
    }
    const term = dictionary.value;
    if (term?.Name || +term?.OID > 0) {
      return false;
    }
    dictionary.setValue({ ...DEFAULT_FOCUS_DICTIONARY }, options);
    const termsToUse = row.get('DictTermsToUse');
    // MRS has no Terms picker and never writes `DictTermsToUse` (`FocusDefinition.vb:475-477`), so the
    // stored value is left as it came from Cache.
    if (!termsToUse?.value && this.functionCode !== MidasFunctions.MRS) {
      termsToUse?.setValue('All', options);
    }
    return true;
  }

  /**
   * Store the row's `cm-comment` texts (Prompt / Instructions / HTML) with bare `\n` line breaks.
   *
   * The server hands these back with `\r\n`, but a textarea's `.value` only ever reports `\n` — so a loaded
   * value counted one character per line break more than the user can see: `cm-comment`'s counter read
   * e.g. `32506/32500` and the row's `maxLength(32500)` failed until the first keystroke wrote the
   * CR-free text back. Normalising on hydration makes the row, the counter and the textarea agree from
   * the start, and is the same `\n`-only text an edited field already saves.
   *
   * The server also appends one line terminator to the stored text: a 32500-character prompt saved from
   * here (no trailing break — the textarea caps at 32500) comes back as 32500 + `\r\n` and still loaded at
   * `32501/32500`. Exactly one trailing break is dropped, so a break the user typed at the end survives.
   *
   * `emitEvent: false` is for the hydration callers, as with `applyDefaultDictionary`.
   */
  public normalizeCommentLineEndings(row, options: { emitEvent?: boolean } = {}): void {
    COMMENT_TEXT_FIELDS.forEach((name) => {
      const control = row?.get(name);
      const value = control?.value;
      if (typeof value !== 'string') {
        return;
      }
      const normalized = value.replace(/\r\n?/g, '\n').replace(/\n$/, '');
      if (normalized !== value) {
        control.setValue(normalized, options);
      }
    });
  }

  getCategoricalGroup(subItem): FormGroup {
    const subCategoricalGroups = this.nonNullFormBuilder.group({
      LowValue: new FormControl(subItem?.subCategoricalGroups?.LowValue || '', {
        validators: [Validators.required, this.customValidators?.noInvalidCacheCharacters(), Validators.maxLength(20)],
      }),
      HiValue: new FormControl(subItem?.subCategoricalGroups?.HiValue || '', {
        validators: [this.customValidators?.nonNegativeInteger(), Validators.maxLength(20)],
      }),
      CodedValue: new FormControl(subItem?.subCategoricalGroups?.CodedValue || '', {
        validators: [Validators.required, this.customValidators?.nonNegativeInteger(), Validators.maxLength(20)],
      }),
      DisplayValue: new FormControl(subItem?.subCategoricalGroups?.DisplayValue || '', {
        validators: [this.customValidators?.noInvalidCacheCharacters(), Validators.maxLength(40)],
      }),
      Identifier: new FormControl(subItem?.subCategoricalGroups?.Identifier || ''),
    });
    return subCategoricalGroups;
  }

  /** One `Field | Weight` row for the Computed tab's reference-field table. `ReferenceField` is a
   * plain control (not a `Name`/`OID`/`Code` group) because `cm-dictionary` writes the whole
   * `{OID, Name, Code}` term onto the control it's bound to, the same shape `CategoricalSourceField`
   * uses above. */
  getComputedGroup(subItem): FormGroup {
    const computedGroup = this.nonNullFormBuilder.group({
      ComputedFieldID: new FormControl(subItem?.ComputedFieldID || ''),
      ReferenceField: new FormControl(subItem?.ReferenceField || null),
      Weight: new FormControl(subItem?.Weight || '', {
        validators: [this.customValidators?.nonNegativeInteger(), Validators.maxLength(20)],
      }),
    });
    return computedGroup;
  }

  public setComputedMenuItems() {
    return [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'CloneRow',
      },
      {
        text: 'Delete row',
        icon: 'pi si-trash-2',
        key: 'Delete',
      },
    ];
  }

  public setCategoricalMenuItems(categoricalGridData) {
    return [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'CloneRow',
        // Gated on the row's required fields (Low + Coded); High Value is optional, as in legacy.
        disabled: !(categoricalGridData?.get('LowValue')?.value && categoricalGridData?.get('CodedValue')?.value),
      },
      {
        text: 'Delete row',
        icon: 'pi si-trash-2',
        key: 'Delete',
      },
    ];
  }

  getRadioGroups(subItem): FormGroup {
    const subRadioGroups = this.nonNullFormBuilder.group({
      RadioButtonLabel: new FormControl(subItem?.RadioButtonLabel || '', {
        validators: [Validators.required, this.customValidators?.noInvalidCacheCharacters(), Validators.maxLength(80)],
      }),
      RadioButtonValue: new FormControl(subItem?.RadioButtonValue || '', {
        validators: [Validators.required, this.customValidators?.noInvalidCacheCharacters(), Validators.maxLength(40)],
      }),
      RadioGroupDefault: new FormControl(subItem?.RadioGroupDefault || ''),
      RadioButtonActive: new FormControl(subItem?.RadioButtonActive || ''),
      RadioButtonID: new FormControl(subItem?.RadioButtonID || ''),
      RadioButtonSavedToDD: new FormControl(subItem?.RadioButtonSavedToDD || ''),
    });
    return subRadioGroups;
  }

  addFormGroup(rowData, controlName) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return rowData?.[controlName]?.map((subItem) => this.getSubCriteria(subItem, controlName));
  }
  addFormArray(rowData, controlName) {
    return new FormArray(!rowData?.[controlName] ? [] : this.addFormGroup(rowData, controlName), [
      this.customValidators?.noDuplicateValidator(controlName),
      this.subCriteriaRequired(controlName),
    ]);
  }

  /**
   * `SubCriteria` / `SubCriteriaBeginWith` / `SubCriteriaEndWith` are built on every row
   * (`populateFieldTable` builds every response type's controls on every row), but only
   * `ResponseSelectMultipleComponent`'s Terms picker ever needs one of them filled in — `SubCriteria`
   * when `DictTermsToUse` is `Selected`, `SubCriteriaBeginWith`/`SubCriteriaEndWith` when it's
   * `BeginEnd`. Matches the legacy "Midas" dialog's required-field check for this panel (dictionary
   * lookup must hold at least one value before save). An unfilled row is `{OID: 0, Code: '', Name: ''}`
   * (`getSubCriteria`'s template default), which `multiDictionaryRequiredValidator` already treats as
   * absent, so it's reused here instead of duplicated.
   */
  private subCriteriaRequired(controlName: string): ValidatorFn {
    const termsMode = controlName === 'SubCriteria' ? 'Selected' : 'BeginEnd';
    return (control) => {
      // MRS: legacy only requires the dictionary (`FocusDefinition.vb:2556`); its Subcriteria grid is optional.
      if (this.functionCode === MidasFunctions.MRS || control?.parent?.get('DictTermsToUse')?.value !== termsMode) {
        return null;
      }
      return this.customValidators?.multiDictionaryRequiredValidator(controlName)(control);
    };
  }
  public addFormControl(theForm, controlName: string, value, validators: ValidatorFn[] = []) {
    if (theForm.get(controlName)) {
      theForm.get(controlName)?.setValue(value);
    } else {
      theForm.addControl(controlName, new FormControl(value, validators));
    }
  }
  validateTab(tabSetConfig?, fieldsTab?) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    let isinvalidTab = [];
    //const tabSelected = tabSetConfig?.length > 0 && tabSetConfig?.map((tab) => tab.tabTitle === selectedTab).length > 0;

    tabSetConfig?.filter((rowData) => {
      CustomizationTabs[rowData?.tabTitle]?.filter((tab) => {
        if (fieldsTab?.get(tab)?.status === 'INVALID') {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unsafe-optional-chaining
          isinvalidTab.push(rowData);
          return false;
        } else if (fieldsTab?.get(rowData?.tabTitle)?.status === 'INVALID') {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unsafe-optional-chaining
          isinvalidTab.push(rowData);
          return false;
        }
      });
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-unsafe-return
    return isinvalidTab;
  }
  public isItContainerField(selectedField, memberOfData): boolean {
    let isNoMemberOfAvailable = false;
    isNoMemberOfAvailable =
      memberOfData?.some(
        (data) =>
          data?.get('MemberOf')?.get('Name')?.value !== '' &&
          selectedField?.get('Criteria')?.value !== '' &&
          data?.get('MemberOf')?.get('Name')?.value === selectedField?.get('Criteria')?.value
      ) ?? false;
    return isNoMemberOfAvailable;
  }

  public checkRDEDBFormFields(rowData, isRDE, RDEMandatoryFields): boolean {
    if (RDEMandatoryFields?.Fields && RDEMandatoryFields?.Fields.length > 0) {
      const checkRDEMatch = RDEMandatoryFields?.Fields.filter(
        (item) => item?.LocatationToStore === rowData?.value?.LocationToStore
      );
      return isRDE && checkRDEMatch.length > 0;
    }
  }

  /**
   * Whether the field's container is deactivated.
   *
   * `deactivatedFieldNames` is an optional precomputed set of the deactivated fields' names. Callers
   * that ask this for many rows at once — hydrating a large definition, or re-evaluating every row after
   * an Active toggle — should pass it: without it each call scans the whole `fieldsTab`, so the pass as a
   * whole is quadratic in the number of fields. The answer is identical either way; only the lookup
   * differs. Left optional so existing callers are unaffected.
   */
  public isParentDeactivated(selectedField, fieldsTab, deactivatedFieldNames?: Set<string>): boolean {
    if (deactivatedFieldNames) {
      const parentName = selectedField?.value?.MemberOf?.Name;
      return !!parentName && deactivatedFieldNames.has(parentName);
    }
    let isParentDeactivated: boolean = false;
    fieldsTab?.controls?.forEach((rowData) => {
      if (
        selectedField?.value?.MemberOf?.Name !== '' &&
        rowData?.get('Criteria')?.value === selectedField?.value?.MemberOf?.Name &&
        rowData?.get('Active')?.value === false
      ) {
        isParentDeactivated = true;
        return;
      }
    });
    return isParentDeactivated;
  }
  public isChild(selectedField, fieldsTab): boolean {
    let ischild: boolean = false;
    fieldsTab?.controls?.forEach((rowData) => {
      if (rowData?.get('MemberOf')?.get('Name')?.value === selectedField?.value?.Criteria) {
        ischild = true;
      }
    });
    return ischild;
  }

  /**
   * RDE Fields-tab row kind (Task 11.11, L-F1 to L-F14). `ehSub` is tested first: an Employee Health
   * sub-field's `DDFieldLFN` has three dot-parts (`46.016.2`), and `Number()` of that is `NaN`, which would
   * otherwise read as "not a user field". A row with neither `LocationToStore` nor `DDFieldLFN` is a
   * formatting / container row (GROUP, TAB, LABEL, ...).
   */
  public rdeFieldKind(row, functionCode: string): 'formatting' | 'module' | 'userField' | 'ehSub' {
    const lfn = String(row?.get?.('DDFieldLFN')?.value ?? row?.value?.DDFieldLFN ?? '').trim();
    const location = String(row?.get?.('LocationToStore')?.value ?? row?.value?.LocationToStore ?? '').trim();
    if (!lfn && !location) {
      return 'formatting';
    }
    if (functionCode === MidasFunctions.RDEEHE && lfn.split('.').length > 2) {
      return 'ehSub';
    }
    if (lfn && Number(lfn) > 19000) {
      return 'userField';
    }
    return 'module';
  }

  /**
   * The key an RDE DB field is matched on (L-F14), exactly legacy `RdedDataBaseFieldsLookup.GetKeyToDBCriteria`
   * (`:557-573`): an Employee Health sub-field (3-part LFN) by `LocationToStore`; otherwise `LocationToStore`
   * when set, else a user field's `DDFieldLFN` (> 19000); else no key. Never `Number()`s a 3-part LFN.
   * Accepts a plain criteria object or a row `FormGroup`.
   */
  public rdeDbFieldKey(criteria, functionCode: string): string {
    const read = (name: string): string =>
      String((criteria?.get ? criteria.get(name)?.value : criteria?.[name]) ?? '').trim();
    const location = read('LocationToStore');
    const lfn = read('DDFieldLFN');
    if (functionCode === MidasFunctions.RDEEHE && lfn.split('.').length > 2) {
      return location;
    }
    if (location) {
      return location;
    }
    return lfn && Number(lfn) > 19000 ? lfn : '';
  }

  /** L-F7: an RDE DB row named `Event Date` keeps its name (its type is already locked as a DB row). */
  public eventDateNameLockForRDE(fieldRowData, functionCode: string): boolean {
    return (
      fieldRowData?.get('Criteria')?.value === RDE_EVENT_DATE_FIELD &&
      this.rdeFieldKind(fieldRowData, functionCode) !== 'formatting'
    );
  }

  public fieldFacilityCheckForRDE(fieldRowData) {
    return (
      fieldRowData?.value?.Criteria === FormDefinitionConstants.FACILITY &&
      fieldRowData?.value?.ResponseValidation?.Name === FormDefinitionConstants.DROPDWON &&
      fieldRowData?.get('Mandatory')?.value === true
    );
  }

  public disableTooltip(elementRef) {
    let cm_TooltipElement = elementRef?.querySelector('.p-dropdown-label');
    if (cm_TooltipElement === null) {
      cm_TooltipElement = elementRef?.querySelector('p-cellEditor')
        ? elementRef?.querySelector('p-cellEditor')
        : elementRef?.querySelector('.rt_disabled_type');
    }
    return cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
  }

  public setDefaultMenuItems(
    definitionGridData,
    isInquiryMode: boolean = false,
    isRDE: boolean = false,
    rdeFormMandatoryFields?,
    fieldsTab?,
    isDraft: boolean = true
  ) {
    return [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled:
          !isInquiryMode &&
          this.isDBFields(definitionGridData.get('ResponseValidation')?.get('Name')?.value, isRDE) &&
          definitionGridData.get('ResponseValidation')?.get('Name')?.value &&
          definitionGridData.get('Criteria')?.value &&
          !definitionGridData.get('SystemField')?.value
            ? false
            : true,
      },
      {
        text: 'Customize row',
        icon: 'pi si-edit',
        key: 'Customize',
        disabled:
          isInquiryMode ||
          !definitionGridData.get('ResponseValidation')?.get('Name')?.value ||
          !this.formType ||
          this.checkCustomizeErrors(fieldsTab)
            ? true
            : false,
      },
      {
        text: 'Delete row',
        icon: 'pi si-trash-2',
        key: 'Delete',
        // `checkCustomizeErrors`, the same condition that disables Customize row above: while the open
        // Customizations panel holds errors its row has not been committed, and deleting *another* row
        // renumbers the FormArray underneath it. Errors outside a panel (a blank or duplicate field name)
        // deliberately do not disable this — deleting the row is how the user resolves those.
        disabled:
          isInquiryMode ||
          !isDraft ||
          definitionGridData.get('SystemField')?.value ||
          this.checkCustomizeErrors(fieldsTab) ||
          (isRDE && this.checkRDEDBFormFields(definitionGridData, isRDE, rdeFormMandatoryFields))
            ? true
            : false,
      },
    ];
  }

  public isRDEForm(functionCode: string): boolean {
    let isRDEForm: boolean = false;
    if (
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP
    ) {
      isRDEForm = true;
    } else if (functionCode === MidasFunctions.ESD || functionCode === MidasFunctions.FD) {
      isRDEForm = false;
    }
    return isRDEForm;
  }

  public isUFDForm(functionCode: string): boolean {
    let isUFDForm: boolean = false;
    if (functionCode === MidasFunctions.ESD) {
      isUFDForm = true;
    } else if (
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP ||
      functionCode === MidasFunctions.FD
    ) {
      isUFDForm = false;
    }
    return isUFDForm;
  }

  /**
   *
   * @param responseType - Selected row response type value
   * @param isRDE - Is this RDE form or not - Boolean
   * @returns return false if its a Dtabase field
   */
  public isDBFields(responseType, isRDE) {
    if (isRDE) {
      return RDEResponseTypes?.some((obj) => obj.value === responseType);
    }
    return true;
  }

  /**
   *
   * @param renderer - rendering object
   * @param elementRef - element reference
   * @returns void: it will create dynamic input ellement and render.
   */
  public createInputElement(renderer, elementRef) {
    let inputField;
    //Create a dummy input to focus on(Ipad focus fix)
    inputField = renderer.createElement('input');
    renderer.addClass(inputField, 'hidden-element');
    renderer.appendChild(elementRef.nativeElement, inputField);
    const elementsToFocus = elementRef?.nativeElement?.querySelector('.hidden-element');
    renderer?.selectRootElement(elementsToFocus).focus();
  }

  fieldDisableCheck(fieldData, isInquiryMode, isRDE) {
    return (isInquiryMode ||
      fieldData?.value?.SystemField ||
      (isRDE && this.fieldFacilityCheckForRDE(fieldData))) as boolean;
  }

  isResponseTypeDisabled(fieldData, isInquiryMode, isRDE) {
    let isResponseDisable: boolean = false;
    isResponseDisable =
      this.fieldDisableCheck(fieldData, isInquiryMode, isRDE) ||
      (fieldData?.get('LocationToStore')?.value &&
        !this.formDefinitionService?.checkValidity(
          fieldData?.get('ResponseValidation')?.get('Name')?.value,
          'ExcludeFromActiveResponseType'
        ));

    if (!isResponseDisable && isRDE) {
      const typeName = fieldData?.get('ResponseValidation')?.get('Name')?.value;
      // L-F2: a saved formatting / container row keeps its type.
      const savedFormatting = !!fieldData?.get('Saved')?.value && this.isDBFields(typeName, true);
      // L-F3: a user-field DB row has `DDFieldLFN` but no `LocationToStore`, so the check above misses it.
      const userFieldDbRow = !!fieldData?.get('DDFieldLFN')?.value && !fieldData?.get('LocationToStore')?.value;
      isResponseDisable = savedFormatting || userFieldDbRow;
    }

    return isResponseDisable;
  }

  private checkCustomizeErrors(fieldsTab): boolean {
    let isCustomizeError: boolean = false;
    fieldsTab?.controls.forEach((field) => {
      if (field?.get('isCustomize').value && field?.status === 'INVALID') {
        isCustomizeError = true;
        return isCustomizeError;
      }
    });
    return isCustomizeError;
  }
  public setDropdownList(searchValue, listValue): DictTerm {
    const foundObject: DictTerm = listValue.filter((obj) => obj?.DisplayValue === searchValue);
    return foundObject;
  }

  getCriteriaStatus() {
    return this.CriteriaInvalid;
  }
  customizeFormValidate(definitionGridData) {
    let copiedFormGroup = new FormGroup({});
    copiedFormGroup = this.populateFieldTable(definitionGridData?.value);
    copiedFormGroup.patchValue(definitionGridData.value);
    copiedFormGroup.removeControl('Criteria');

    return copiedFormGroup;
  }
  validateAddrow(checkform, data?: boolean) {
    if (checkform.status === 'INVALID') {
      this.tabvalid.next(true);
    } else if (data && checkform.status === 'VALID') {
      this.tabvalid.next(true);
    } else if (!data && checkform.status === 'VALID') {
      this.tabvalid.next(false);
    }
  }
  /** Server Layout defaults keyed by upper-cased response type (legacy `mhtLayoutDefaults`); `null` until loaded. */
  private layoutDefaults: Record<string, UserFormDefnLayoutDefault> | null = null;
  private layoutDefaultsRequested = false;

  /** Fetch the per-type Layout defaults once (legacy `CreateLayoutDefaultsHashTable`, `UserFormDefinition.vb:12088`). */
  public loadLayoutDefaults(): void {
    if (this.layoutDefaultsRequested) {
      return;
    }
    this.layoutDefaultsRequested = true;
    this.formDefinitionService.getUserFormDefnLayoutDefaults().subscribe({
      next: (response) => {
        const table: Record<string, UserFormDefnLayoutDefault> = {};
        (response?.LayoutDefaults ?? []).forEach((item) => {
          if (item?.FieldTypeName) {
            table[item.FieldTypeName.toUpperCase()] = item;
          }
        });
        this.layoutDefaults = table;
      },
      error: () => (this.layoutDefaultsRequested = false),
    });
  }

  /**
   * The Field Width / Field Height a row of this response type defaults to, as the strings the row controls
   * hold. The server table wins; until it has loaded (or if the call fails) `ResponseTypeLayoutDefaults` is
   * used. Like legacy (`grdFocus_AfterEdit`, `UserFormDefinition.vb:19870-19890`) a size the type doesn't
   * take comes back blank. A type in neither table has no default, and the row's sizes are left alone.
   */
  public layoutDefaultFor(responseType: string): { FieldWidth?: string; FieldHeight?: string } | undefined {
    const type = String(responseType ?? '').toUpperCase();
    const defaults = this.layoutDefaults?.[type] ?? ResponseTypeLayoutDefaults[type];
    if (!defaults) {
      return undefined;
    }
    return {
      // A null GRID width means "sum of the column widths", so it stays blank.
      FieldWidth: LayoutNoFieldWidthTypes.includes(type) ? '' : (defaults.Width ?? ''),
      FieldHeight: LayoutFieldHeightTypes.includes(type) && defaults.Height != null ? String(defaults.Height) : '',
    };
  }

  /**
   * Put the response type's default back into a Field Width / Field Height box the user left blank (legacy
   * `txtFieldWidth_Validated` / `txtFieldHeight_Validated`, `UserFormDefinition.vb:21930-21960`).
   */
  public restoreBlankLayoutSize(row: FormGroup, controlName: 'FieldWidth' | 'FieldHeight'): void {
    const control = row?.get(controlName);
    if (!control || String(control.value ?? '').trim() !== '') {
      return;
    }
    const value = this.layoutDefaultFor(row.getRawValue()?.ResponseValidation?.Name)?.[controlName];
    if (value) {
      control.setValue(value);
      this.validateTabOnChange(row);
    }
  }

  validateTabOnChange(definitionGridData) {
    const checkform = this?.customizeFormValidate(definitionGridData);
    if (checkform.status === 'INVALID') {
      this.tabvalid.next(true);
    } else {
      this.tabvalid.next(false);
    }
  }
  getExplorerLookupPopupWarning(FormData, frmType, tabType) {
    let message: String;
    let count = 0;
    this.explorerLookUpStatus.next(false);
    let chkDisplayLukupfield = [];
    if (frmType === 'Encounter' || frmType === 'Patient') {
      message = warningMessages.PatientExplorerWarningMessage;
    } else if (frmType === 'Organization' || frmType === 'Provider') {
      message = warningMessages.ProviderExplorerWarningMessage;
    } else if (frmType === 'Process') {
      message = warningMessages.ProcessWarningMessage;
    }
    let expFilter;
    let colHeader;
    let filterMessage = {
      Explorer: '<br> These will NOT be saved as display field:',
      Lookup: '<br> These will NOT be saved as display lookup field:',
    };
    if (tabType === 'Explorer') {
      expFilter = 'PatientExplorerDisplayField';
      colHeader = 'PatientExplorerColHeader';
    } else if (tabType === 'Lookup') {
      expFilter = 'ProcessFocusLookUpField';
      colHeader = 'ProcessFocusLkupColHeader';
    }

    FormData?.controls?.forEach((data, index) => {
      if (data.get(expFilter).value === true) {
        count = count + 1;

        if (count === 4) {
          message = message.concat(filterMessage[tabType]);
        }
        message = message.concat('<br>' + data?.get('Criteria').value);

        if (count > 3) {
          chkDisplayLukupfield.push(index);
        }
      }
    });

    if (count > 3) {
      if (count > 4) {
        message = message.replace('field:', 'fields:');
      }
      message = message.concat('<br/>Do you want to continue?');
      const modalOptions = this.formDefinitionService.modalWindowConfig(message, true);
      modalOptions.ignoreBackdropClick = true;
      const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

      let removeData = this.modalService?.onHide?.subscribe(() => {
        if (this?.modalServiceResposeCheck(responseTypeChangeModelRef)) {
          chkDisplayLukupfield?.forEach((data) => {
            FormData?.controls?.at(data)?.get(expFilter)?.setValue(false);
            FormData?.controls?.at(data)?.get(colHeader)?.setValue('');
          });
          this.explorerLookUpStatus.next(true);
        } else {
          this.explorerLookUpStatus.next(false);
        }
        removeData.unsubscribe();
      });
    } else {
      this.explorerLookUpStatus.next(true);
    }
  }

  public checkElaps(formData) {
    const elapsList = ['ELAPSED DAYS', 'ELAPSED TIME', 'ELAPSED COMBINED DAYS/TIME'];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return formData?.some((data) => {
      if (elapsList.includes(data?.ResponseValidation?.Name)) {
        return true;
      } else {
        return false;
      }
    });
  }

  public modalServiceResposeCheck(responseTypeSubscribe) {
    let modalresponse: boolean = false;

    if (responseTypeSubscribe) {
      responseTypeSubscribe?.hide();
      if (responseTypeSubscribe?.content?.value === 'OK') {
        modalresponse = true;
      } else {
        modalresponse = false;
      }
    }

    return modalresponse;
  }

  public setRadiogroupMenuItems(radioGroupTab, isSingleRow: boolean) {
    return [
      {
        // "Duplicate row", not "Copy & paste row": this menu sits inside the Customizations panel of the
        // Fields grid, whose own row menu renames the same `CloneRow` key that way
        // (`fields-tab-v2.component.ts` → `rowMenuItemsFor`). Two menus on screen at once should not give
        // the one action two names. Renamed here rather than at the call site because
        // `setRadiogroupMenuItems` has exactly one caller.
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled:
          radioGroupTab?.get('RadioButtonLabel')?.value && radioGroupTab?.get('RadioButtonValue')?.value ? false : true,
      },
      {
        text: 'Delete row',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled: isSingleRow,
      },
    ];
  }
}
