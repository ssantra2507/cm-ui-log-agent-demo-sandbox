import { AbstractControl, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import {
  BloodBankComponents,
  BloodBankComponentsReactions,
  BloodBankComponentsReviews,
  BloodBankComponentsTests,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

/** Empty dictionary sentinel — legacy's "no selection" is OID 0, which is why the mandatory
 * dictionary columns use dictionaryRequiredValidator() rather than Validators.required. */
const emptyDictTerm = () => ({ OID: 0, Code: '', Name: '' });

/** noBacktickValidator — blocks backtick, the one Cache-invalid character noInvalidCacheCharacters() doesn't
 * check (D-11 follow-up, scoped to IDNumber only — see noInvalidCacheCharacters() comment in validators.ts). */
const noBacktickValidator = (control: AbstractControl): { customPattern: string } | null =>
  typeof control.value === 'string' && control.value.includes('`') ? { customPattern: 'Cannot contain `' } : null;

/**
 * BloodGet round-trips Justified as the display text ("Yes"/"No") instead of the dropdown's
 * key ("Y"/"N") that BloodSet accepts — confirmed via Network tab: POST body carries "Y", the
 * following GET response carries "Yes". cm-staticdropdown's optionList is keyed by "Y"/"N", so
 * an unmapped "Yes" matches no option and renders blank, even though the data itself is present.
 *
 * Exported so the caller can normalize `theData.Components[].Justified` itself (see
 * blood-bank.component.ts loadTheData) — the base class's onAssignedField() unconditionally
 * re-patches every control from the raw theData after this builder runs, so if theData still
 * carries "Yes"/"No" that patch overwrites the "Y"/"N" this builder sets, right back to a value
 * no dropdown option matches (CF-025).
 */
export const normalizeJustified = (value?: string): string => {
  const map: Record<string, string> = { Yes: 'Y', No: 'N' };
  return map[value] ?? value ?? '';
};

/**
 * Row builders for the four Blood Bank form arrays (CF-019 — every parent-row key field present).
 *
 * `isNew` is REQUIRED on every row of every grid and is NOT a model field. cm-app-grid reads it
 * UNGUARDED (`grid/grid.component.ts` does `formGroup.get('isNew').value !== true`), so a row
 * missing the control throws. It is set true on add/duplicate, cleared to false by
 * updateFormIsNewStatus() on the plain-Save path, and stripped before the POST
 * (clearEmptyArrays(..., ['isNew','FieldID'])).
 */

/** buildComponentRow — a row of the Components grid (BloodBank_Components). */
export const buildComponentRow = (
  fb: UntypedFormBuilder,
  cv: CMValidators,
  row?: BloodBankComponents,
  fieldId: number = 0
): UntypedFormGroup => {
  return fb.group({
    // Row identity for cm-app-grid (dataKey value.FieldID, expand/collapse tracking). Stripped before POST.
    FieldID: [fieldId],
    // Mandatory: Blood.resx col 0 mandatory=True + the whole-grid save gate in Blood.vb FormDataSave.
    Component: [row?.Component ?? emptyDictTerm(), [cv.dictionaryRequiredValidator()]],
    OrderType: [row?.OrderType ?? emptyDictTerm()],
    UnitsTransfused: [row?.UnitsTransfused ?? '', [Validators.maxLength(6), cv.noInvalidCacheCharacters(), cv.nonNegativeInteger(0, 999999)]], // D-11
    DateOfTransfusion: [row?.DateOfTransfusion ?? '', [cv.dateSyntaxValidator('Date'), cv.noFutureDateValidator()]], // D-12
    // validateTime() is required by every Time control (validators.ts:854) — without it the field
    // silently accepted characters and saved them.
    TimeOfTransfusion: [row?.TimeOfTransfusion ?? '', [cv.validateTime()]],
    // Interface field: no control on either legacy form (BloodMore.vb:1012) — round-trip untouched.
    ComponentID: [row?.ComponentID ?? ''],
    // Justified is a 1-char key string ("Y"/"N"), NOT a boolean (cboJustified MaxLength = 1).
    // normalizeJustified() covers BloodGet's "Yes"/"No" text round-trip (see comment above).
    Justified: [normalizeJustified(row?.Justified)],
    UnitsOrdered: [row?.UnitsOrdered ?? '', [Validators.maxLength(6), cv.noInvalidCacheCharacters(), cv.nonNegativeInteger(0, 999999)]],
    UnitsWasted: [row?.UnitsWasted ?? '', [Validators.maxLength(6), cv.noInvalidCacheCharacters(), cv.nonNegativeInteger(0, 999999)]],
    Autologous: [row?.Autologous ?? false],
    CellSaver: [row?.CellSaver ?? false],
    StatOrder: [row?.StatOrder ?? false],
    Physician: [row?.Physician ?? emptyDictTerm()],
    TransfusionCriteria1: [row?.TransfusionCriteria1 ?? emptyDictTerm()],
    TransfusionCriteria2: [row?.TransfusionCriteria2 ?? emptyDictTerm()],
    ComponentComments: [row?.ComponentComments ?? '', [cv.noInvalidCacheCharacters()]],
    Reactions: fb.array([]), // grown before patchValue — CF-016
    Reviews: fb.array([]),
    Tests: fb.array([]),
    isNew: [row ? false : true],
  });
};

/** buildReactionRow — a row of a component's Reactions grid (BloodBank_Components_Reactions). */
export const buildReactionRow = (
  fb: UntypedFormBuilder,
  cv: CMValidators,
  row?: BloodBankComponentsReactions,
  fieldId: number = 0
): UntypedFormGroup => {
  return fb.group({
    FieldID: [fieldId],
    // Mandatory: BloodMore.resx grdReactions col Reaction (legacy-verified).
    Reaction: [row?.Reaction ?? emptyDictTerm(), [cv.dictionaryRequiredValidator()]],
    // Legacy tri-state CheckBox collapses to a boolean here (D-8 presentation; field set unchanged).
    Confirmed: [row?.Confirmed ?? false],
    IDNumber: [row?.IDNumber ?? '', [Validators.maxLength(34), cv.noInvalidCacheCharacters(), noBacktickValidator]], // D-11
    isNew: [row ? false : true],
  });
};

/** buildReviewRow — a row of a component's Reviews grid (BloodBank_Components_Reviews). */
export const buildReviewRow = (
  fb: UntypedFormBuilder,
  cv: CMValidators,
  row?: BloodBankComponentsReviews,
  fieldId: number = 0
): UntypedFormGroup => {
  return fb.group({
    FieldID: [fieldId],
    // Mandatory: BloodMore.resx grdReviews col Review Date (legacy-verified).
    DateOfReview: [row?.DateOfReview ?? '', [Validators.required, cv.dateSyntaxValidator('Review Date')]], // D-12
    Reviewer: [row?.Reviewer ?? emptyDictTerm()],
    Committee: [row?.Committee ?? emptyDictTerm()],
    ProviderReview: [row?.ProviderReview ?? emptyDictTerm()],
    ReviewDisposition: [row?.ReviewDisposition ?? emptyDictTerm()],
    // NOT mandatory — BloodMore.vb:697 explicitly does SetMandatory(wpReviewComments, False).
    ReviewComments: [row?.ReviewComments ?? '', [cv.noInvalidCacheCharacters()]],
    isNew: [row ? false : true],
  });
};

/** buildTestRow — a row of a component's Tests grid (BloodBank_Components_Tests). */
export const buildTestRow = (
  fb: UntypedFormBuilder,
  cv: CMValidators,
  row?: BloodBankComponentsTests,
  fieldId: number = 0
): UntypedFormGroup => {
  return fb.group({
    FieldID: [fieldId],
    DateOfTest: [row?.DateOfTest ?? '', [cv.dateSyntaxValidator('Date')]], // D-12
    // Mandatory: BloodMore.resx grdTests col Test (legacy-verified).
    Test: [row?.Test ?? emptyDictTerm(), [cv.dictionaryRequiredValidator()]],
    Result: [row?.Result ?? '', [Validators.maxLength(30), cv.noInvalidCacheCharacters()]], // D-11
    isNew: [row ? false : true],
  });
};
