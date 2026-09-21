import { Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

/** Max length of the InterQual Comments field, per the QM store definition. The only user-editable
 * InterQual field, so the only one that needs a validator.
 */
export const INTERQUAL_COMMENTS_MAX_LENGTH = 245;

/** The legacy secure-comment field id for the InterQual Comments field on the provider-attribution
 * row. The id is a lookup key into the server's secure-comment dictionary (`MIDIC(2077)`), and the
 * established form is the OWNING ServerClasses class name uppercased, then `.FIELD` - with a child
 * collection qualified by its parent, e.g. `HCMCONCURRENTREVIEW_CONCURRENTREVIEWS.REVIEWERCOMMENTS`
 * and `RISKMANAGEMENT_REFERRALS.COMMENTS`. The owning class here is
 * `ServerClasses.QualityManagement_Event_Physician`, so a bare `PHYSICIANS.` prefix would not match.
 *
 * NOTE: this is a brand new secured field - the backend must register this exact string in the
 * secure-comment dictionary, or `getSecureComment` returns "not secured" and the field silently
 * ships unsecured.
 */
export const INTERQUAL_COMMENTS_SECURE_FIELD = 'QUALITYMANAGEMENT_EVENT_PHYSICIAN.INTERQUALCOMMENTS';

/** interQualFormControls returns the six InterQual controls that belong on every
 * `Events[].Physicians[]` form group. Every place that builds one of those groups must spread this
 * in, otherwise the value never reaches `buildQMData()`'s whole-form spread and the review is
 * silently dropped on save.
 *
 * Five of the six are written only by CERMe (through the SaveInterQualQMReview round trip) and are
 * read-only to the user, so they carry no validators and mirror their sibling DictTerm controls by
 * initialising to `''` rather than an empty DictTerm - `clearEmptyEvents()` and `isEmpty()` both
 * rely on that sibling convention.
 * @param customValidators the host component's CMValidators instance
 */
export const interQualFormControls = (customValidators: CMValidators): Record<string, unknown[]> => ({
  InterQualReviewID: [''],
  InterQualCriteriaSubset: [''],
  InterQualCriteriaStatus: [''],
  InterQualComments: [
    '',
    [Validators.maxLength(INTERQUAL_COMMENTS_MAX_LENGTH), customValidators.noInvalidCacheCharacters()],
  ],
  InterQualReviewResults: [''],
  InterQualReviewStatus: [''],
});
