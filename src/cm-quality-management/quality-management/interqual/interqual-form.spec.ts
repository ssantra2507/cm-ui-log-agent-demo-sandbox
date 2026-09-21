import { UntypedFormBuilder } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  interQualFormControls,
  INTERQUAL_COMMENTS_MAX_LENGTH,
  INTERQUAL_COMMENTS_SECURE_FIELD,
} from './interqual-form';

describe('interqual-form', () => {
  let fb: UntypedFormBuilder;
  let customValidators: CMValidators;

  beforeEach(() => {
    fb = new UntypedFormBuilder();
    customValidators = new CMValidators();
  });

  describe('INTERQUAL_COMMENTS_MAX_LENGTH', () => {
    it('should be 245', () => {
      expect(INTERQUAL_COMMENTS_MAX_LENGTH).toBe(245);
    });
  });

  describe('INTERQUAL_COMMENTS_SECURE_FIELD', () => {
    it('should be the expected legacy field id', () => {
      expect(INTERQUAL_COMMENTS_SECURE_FIELD).toBe('QUALITYMANAGEMENT_EVENT_PHYSICIAN.INTERQUALCOMMENTS');
    });
  });

  describe('interQualFormControls', () => {
    it('should return an object with six keys', () => {
      const controls = interQualFormControls(customValidators);
      const keys = Object.keys(controls);
      expect(keys.length).toBe(6);
      expect(keys).toEqual([
        'InterQualReviewID',
        'InterQualCriteriaSubset',
        'InterQualCriteriaStatus',
        'InterQualComments',
        'InterQualReviewResults',
        'InterQualReviewStatus',
      ]);
    });

    it('should initialize all controls with empty string default', () => {
      const controls = interQualFormControls(customValidators);
      for (const key of Object.keys(controls)) {
        expect(controls[key][0]).toBe('');
      }
    });

    it('should add validators only on InterQualComments', () => {
      const controls = interQualFormControls(customValidators);
      // InterQualComments has a validators array at index 1
      expect(controls['InterQualComments'].length).toBe(2);
      expect(Array.isArray(controls['InterQualComments'][1])).toBeTrue();
      // Other controls have no validators (array length 1)
      expect(controls['InterQualReviewID'].length).toBe(1);
      expect(controls['InterQualCriteriaSubset'].length).toBe(1);
      expect(controls['InterQualCriteriaStatus'].length).toBe(1);
      expect(controls['InterQualReviewResults'].length).toBe(1);
      expect(controls['InterQualReviewStatus'].length).toBe(1);
    });

    it('should create a valid form group when spread into fb.group', () => {
      const controls = interQualFormControls(customValidators);
      const group = fb.group(controls);
      expect(group.get('InterQualReviewID')).toBeTruthy();
      expect(group.get('InterQualComments')).toBeTruthy();
      expect(group.valid).toBeTrue();
    });

    it('should invalidate InterQualComments when exceeding max length', () => {
      const controls = interQualFormControls(customValidators);
      const group = fb.group(controls);
      group.get('InterQualComments').setValue('x'.repeat(INTERQUAL_COMMENTS_MAX_LENGTH + 1));
      group.get('InterQualComments').updateValueAndValidity();
      expect(group.get('InterQualComments').hasError('maxlength')).toBeTrue();
    });

    it('should accept InterQualComments at exactly max length', () => {
      const controls = interQualFormControls(customValidators);
      const group = fb.group(controls);
      group.get('InterQualComments').setValue('x'.repeat(INTERQUAL_COMMENTS_MAX_LENGTH));
      group.get('InterQualComments').updateValueAndValidity();
      expect(group.get('InterQualComments').hasError('maxlength')).toBeFalse();
    });
  });
});
