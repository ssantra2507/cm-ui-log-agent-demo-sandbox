import { UntypedFormBuilder } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  BloodBankComponents,
  BloodBankComponentsReactions,
  BloodBankComponentsReviews,
  BloodBankComponentsTests,
} from 'projects/cm-midas-api';

import {
  buildComponentRow,
  buildReactionRow,
  buildReviewRow,
  buildTestRow,
  normalizeJustified,
} from './blood-bank-row-builders';

describe('blood-bank-row-builders', () => {
  let fb: UntypedFormBuilder;
  let cv: CMValidators;

  beforeEach(() => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
  });

  const emptyDict = { OID: 0, Code: '', Name: '' };

  // === buildComponentRow ===
  describe('buildComponentRow', () => {
    it('should build an empty new row with isNew true and every child array present', () => {
      const row = buildComponentRow(fb, cv);
      expect(row.get('isNew').value).toBeTrue();
      expect(row.get('FieldID').value).toBe(0);
      expect(row.get('Component').value).toEqual(emptyDict);
      expect(row.get('Justified').value).toBe('');
      expect(row.get('Autologous').value).toBeFalse();
      expect(row.get('Reactions')).toBeTruthy();
      expect(row.get('Reviews')).toBeTruthy();
      expect(row.get('Tests')).toBeTruthy();
    });

    it('should be invalid when the mandatory Component is the empty-dictionary sentinel', () => {
      const row = buildComponentRow(fb, cv);
      expect(row.get('Component').valid).toBeFalse();
    });

    it('should become valid once a real Component is selected', () => {
      const row = buildComponentRow(fb, cv);
      row.get('Component').setValue({ OID: 32, Code: 'RBC', Name: 'Red Blood Cells' });
      expect(row.get('Component').valid).toBeTrue();
    });

    it('should hydrate from an existing row with isNew false', () => {
      const existing = {
        Component: { OID: 32, Code: 'RBC', Name: 'Red Blood Cells' },
        UnitsTransfused: '2',
        Justified: 'Y',
        Autologous: true,
        ComponentComments: 'note',
      } as BloodBankComponents;
      const row = buildComponentRow(fb, cv, existing, 5);
      expect(row.get('isNew').value).toBeFalse();
      expect(row.get('FieldID').value).toBe(5);
      expect(row.get('UnitsTransfused').value).toBe('2');
      expect(row.get('Justified').value).toBe('Y');
      expect(row.get('Autologous').value).toBeTrue();
      expect(row.get('ComponentComments').value).toBe('note');
    });

    // CF-025 — BloodGet returns Justified as display text; the dropdown is keyed "Y"/"N".
    it('should normalize a raw "Yes"/"No" Justified from the server to the dropdown key', () => {
      const yes = buildComponentRow(fb, cv, { Justified: 'Yes' } as BloodBankComponents, 0);
      const no = buildComponentRow(fb, cv, { Justified: 'No' } as BloodBankComponents, 1);
      expect(yes.get('Justified').value).toBe('Y');
      expect(no.get('Justified').value).toBe('N');
    });

    it('should flag UnitsTransfused over the 6-char max length', () => {
      const row = buildComponentRow(fb, cv);
      row.get('UnitsTransfused').setValue('1234567');
      expect(row.get('UnitsTransfused').valid).toBeFalse();
    });

    // D-11: nonNegativeInteger(0, 999999) on UnitsTransfused / UnitsOrdered / UnitsWasted restricts
    // these unit-count fields to whole numbers, matching Certification/Obstetrics/Neonatal patterns.
    ['UnitsTransfused', 'UnitsOrdered', 'UnitsWasted'].forEach((field) => {
      describe(`${field} numeric validation`, () => {
        it(`should accept an empty ${field} (nonNegativeInteger skips blank values)`, () => {
          const row = buildComponentRow(fb, cv);
          row.get(field).setValue('');
          expect(row.get(field).hasError('invalidNonNegativeInteger')).toBeFalse();
        });

        it(`should accept 0 and positive integers in ${field}`, () => {
          const row = buildComponentRow(fb, cv);
          row.get(field).setValue('0');
          expect(row.get(field).hasError('invalidNonNegativeInteger')).toBeFalse();
          row.get(field).setValue('123');
          expect(row.get(field).hasError('invalidNonNegativeInteger')).toBeFalse();
        });

        it(`should flag ${field} containing non-numeric text`, () => {
          const row = buildComponentRow(fb, cv);
          row.get(field).setValue('abc');
          expect(row.get(field).hasError('invalidNonNegativeInteger')).toBeTrue();
        });

        it(`should flag ${field} containing a decimal value`, () => {
          const row = buildComponentRow(fb, cv);
          row.get(field).setValue('12.5');
          expect(row.get(field).hasError('invalidNonNegativeInteger')).toBeTrue();
        });

        it(`should flag ${field} containing a negative value`, () => {
          const row = buildComponentRow(fb, cv);
          row.get(field).setValue('-5');
          expect(row.get(field).hasError('invalidNonNegativeInteger')).toBeTrue();
        });
      });
    });

    it('should reject DateOfTransfusion if it is in the future', () => {
      const row = buildComponentRow(fb, cv);
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);
      const futureDateStr = (futureDate.getMonth() + 1).toString().padStart(2, '0') + '/' +
                            futureDate.getDate().toString().padStart(2, '0') + '/' +
                            futureDate.getFullYear();
      row.get('DateOfTransfusion').setValue(futureDateStr);
      expect(row.get('DateOfTransfusion').hasError('futureDate')).toBeTrue();
    });

    it('should accept DateOfTransfusion if it is today or in the past', () => {
      const row = buildComponentRow(fb, cv);
      const today = new Date();
      const todayStr = (today.getMonth() + 1).toString().padStart(2, '0') + '/' +
                       today.getDate().toString().padStart(2, '0') + '/' +
                       today.getFullYear();
      row.get('DateOfTransfusion').setValue(todayStr);
      expect(row.get('DateOfTransfusion').hasError('futureDate')).toBeFalsy();
    });
  });

  // === buildReactionRow ===
  describe('buildReactionRow', () => {
    it('should build an empty new row with a mandatory Reaction', () => {
      const row = buildReactionRow(fb, cv);
      expect(row.get('isNew').value).toBeTrue();
      expect(row.get('Reaction').valid).toBeFalse();
      expect(row.get('Confirmed').value).toBeFalse();
    });

    it('should hydrate from an existing reaction with isNew false', () => {
      const existing = {
        Reaction: { OID: 3, Code: 'F', Name: 'Fever' },
        Confirmed: true,
        IDNumber: 'U1',
      } as BloodBankComponentsReactions;
      const row = buildReactionRow(fb, cv, existing, 2);
      expect(row.get('isNew').value).toBeFalse();
      expect(row.get('FieldID').value).toBe(2);
      expect(row.get('Confirmed').value).toBeTrue();
      expect(row.get('IDNumber').value).toBe('U1');
    });

    it('should flag IDNumber over the 34-char max length', () => {
      const row = buildReactionRow(fb, cv);
      row.get('IDNumber').setValue('x'.repeat(35));
      expect(row.get('IDNumber').valid).toBeFalse();
    });

    // D-11: noInvalidCacheCharacters on IDNumber blocks the Cache reserved chars.
    it('should flag IDNumber containing invalid Cache characters', () => {
      const row = buildReactionRow(fb, cv);
      row.get('IDNumber').setValue('unit^42');
      expect(row.get('IDNumber').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should flag IDNumber containing a backtick', () => {
      const row = buildReactionRow(fb, cv);
      row.get('IDNumber').setValue('unit`42');
      expect(row.get('IDNumber').hasError('customPattern')).toBeTrue();
      expect(row.get('IDNumber').errors.customPattern).toBe('Cannot contain `');
    });
  });

  // === buildReviewRow ===
  describe('buildReviewRow', () => {
    it('should require the Review Date on a new row', () => {
      const row = buildReviewRow(fb, cv);
      expect(row.get('isNew').value).toBeTrue();
      expect(row.get('DateOfReview').hasError('required')).toBeTrue();
    });

    it('should NOT make ReviewComments mandatory (BloodMore.vb:697)', () => {
      const row = buildReviewRow(fb, cv);
      expect(row.get('ReviewComments').valid).toBeTrue();
    });

    it('should hydrate from an existing review with isNew false', () => {
      const existing = {
        DateOfReview: '01/03/2026',
        ReviewComments: 'review comment',
      } as BloodBankComponentsReviews;
      const row = buildReviewRow(fb, cv, existing, 4);
      expect(row.get('isNew').value).toBeFalse();
      expect(row.get('FieldID').value).toBe(4);
      expect(row.get('DateOfReview').value).toBe('01/03/2026');
      expect(row.get('DateOfReview').valid).toBeTrue();
    });

    // dateSyntaxValidator('Review Date') rejects gibberish even after the required check passes.
    it('should flag DateOfReview with invalid date syntax', () => {
      const row = buildReviewRow(fb, cv);
      row.get('DateOfReview').setValue('not-a-date');
      expect(row.get('DateOfReview').hasError('dateSyntax')).toBeTrue();
    });

    // ReviewComments carries noInvalidCacheCharacters even though it is not mandatory.
    it('should flag ReviewComments containing invalid Cache characters', () => {
      const row = buildReviewRow(fb, cv);
      row.get('ReviewComments').setValue('bad ~ char');
      expect(row.get('ReviewComments').hasError('invalidCacheCharacters')).toBeTrue();
    });
  });

  // === buildTestRow ===
  describe('buildTestRow', () => {
    it('should build an empty new row with a mandatory Test', () => {
      const row = buildTestRow(fb, cv);
      expect(row.get('isNew').value).toBeTrue();
      expect(row.get('Test').valid).toBeFalse();
    });

    it('should hydrate from an existing test with isNew false', () => {
      const existing = {
        DateOfTest: '01/04/2026',
        Test: { OID: 7, Code: 'CBC', Name: 'CBC' },
        Result: 'Normal',
      } as BloodBankComponentsTests;
      const row = buildTestRow(fb, cv, existing, 1);
      expect(row.get('isNew').value).toBeFalse();
      expect(row.get('FieldID').value).toBe(1);
      expect(row.get('Result').value).toBe('Normal');
      expect(row.get('Test').valid).toBeTrue();
    });

    it('should flag Result over the 30-char max length', () => {
      const row = buildTestRow(fb, cv);
      row.get('Result').setValue('x'.repeat(31));
      expect(row.get('Result').valid).toBeFalse();
    });

    // dateSyntaxValidator('Date') protects DateOfTest against gibberish.
    it('should flag DateOfTest with invalid date syntax', () => {
      const row = buildTestRow(fb, cv);
      row.get('DateOfTest').setValue('not-a-date');
      expect(row.get('DateOfTest').hasError('dateSyntax')).toBeTrue();
    });

    // D-11: noInvalidCacheCharacters on Result blocks the Cache reserved chars.
    it('should flag Result containing invalid Cache characters', () => {
      const row = buildTestRow(fb, cv);
      row.get('Result').setValue('normal ~ish');
      expect(row.get('Result').hasError('invalidCacheCharacters')).toBeTrue();
    });
  });

  // === normalizeJustified (CF-025) ===
  describe('normalizeJustified', () => {
    it('should map the server\'s display text to the dropdown key', () => {
      expect(normalizeJustified('Yes')).toBe('Y');
      expect(normalizeJustified('No')).toBe('N');
    });

    it('should pass an already-normalized key through unchanged', () => {
      expect(normalizeJustified('Y')).toBe('Y');
      expect(normalizeJustified('N')).toBe('N');
    });

    it('should default undefined to an empty string', () => {
      expect(normalizeJustified(undefined)).toBe('');
    });

    it('should pass through any other unmapped value as-is', () => {
      expect(normalizeJustified('')).toBe('');
    });
  });
});
