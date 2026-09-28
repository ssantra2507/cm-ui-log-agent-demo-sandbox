import { FormBuilder, UntypedFormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { withRowId } from 'src/cm-core/classes/expandable-row';

/** Empty Dictionary Entry used by every dictionary-backed row control. */
const emptyDictEntry = { OID: 0, Code: '', Name: '' };

/** Off-Work Days grid row (Treatment tab, `cm-eh-expandable-grid`). Computed Days is disabled
 *  (derived from Start/End). `_rowId`-stamped so the shared grid's dataKey="_rowId" can key each
 *  row independently (single-row expand). */
export const buildOffWorkRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup =>
  withRowId(
    fb.group(
      {
        DateFrom: ['', cv.dateSyntaxValidator()],
        DateTo: ['', cv.dateSyntaxValidator()],
        ComputedDays: [{ value: '', disabled: true }],
        Duration: ['', cv.noInvalidCacheCharacters()],
      },
      { validators: cv.startNotAfterEndValidator('DateFrom', 'DateTo', 'End Date cannot be before Start Date.') }
    )
  );

/** Restricted Days grid row (Treatment tab, `cm-eh-expandable-grid`). Computed Days is disabled
 *  (derived from Start/End). `_rowId`-stamped — see `buildOffWorkRow`. */
export const buildRestrictionRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup =>
  withRowId(
    fb.group(
      {
        RestrictionFromDate: ['', cv.dateSyntaxValidator()],
        RestrictionToDate: ['', cv.dateSyntaxValidator()],
        RestrictionComputedDays: [{ value: '', disabled: true }],
        RestrictionDuration: ['', cv.noInvalidCacheCharacters()],
      },
      {
        validators: cv.startNotAfterEndValidator(
          'RestrictionFromDate',
          'RestrictionToDate',
          'End Date cannot be before Start Date.'
        ),
      }
    )
  );

/** Parent Expenses grid row (Expenses tab). Total is disabled (Σ child Amounts). Stamped with `_rowId`
 *  so `cm-eh-expandable-grid`'s `dataKey="_rowId"` keys each row independently. */
export const buildExpenseRow = (fb: FormBuilder): UntypedFormGroup =>
  withRowId(
    fb.group({
      Item: emptyDictEntry,
      Source: emptyDictEntry,
      Total: [{ value: '', disabled: true }],
      Amount: fb.array([]),
    })
  );

/** Child expense-detail (Amount) row (Expenses master-detail). Stamped with `_rowId`, same as
 *  `buildExpenseRow`. */
export const buildExpenseAmountRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup =>
  withRowId(
    fb.group({
      DateOfExpenditure: ['', cv.dateSyntaxValidator()],
      Amount: ['', cv.currency(15)],
      Files: fb.array([]),
    })
  );

  export const buildDocumentListRow = (fb: FormBuilder, cv: CMValidators): UntypedFormGroup =>
  fb.group({
    FieldID: [''],
    DocumentName: [''],
    SentDate: [''],
    SentBy: [''],
    DocumentComment: ['', [cv.noInvalidCacheCharacters()]],
    DocumentOID: [0],
    Files: fb.array([]),
    Document: [''],
    DisplayFields: [''],
    Function: [''],
    Patient: [''],
    Encounter: [''],
    IsInquiryOnly: [false],
  });
