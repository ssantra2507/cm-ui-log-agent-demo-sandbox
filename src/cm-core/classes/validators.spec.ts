import { CMValidators } from './validators';
import { UntypedFormControl, UntypedFormBuilder } from '@angular/forms';

describe('Validators', () => {
  it('should create an instance', () => {
    expect(new CMValidators()).toBeTruthy();
  });

  it('should return null (no validation error) when control is undefined', () => {
    // Arrange
    const cmv = new CMValidators();
    const fb = new UntypedFormBuilder();
    const testForm = fb.group({
      focusDate: new UntypedFormControl(),
    });
    testForm.get('focusDate').setValidators(cmv.dateSyntaxValidator());

    // Act
    const validCheck = testForm.get('focusDate').valid;
    const errorCheck = testForm.get('focusDate').errors;
    // Assert
    expect(errorCheck).toBeFalsy();
    expect(validCheck).toEqual(true);
  });

  describe(`description`, () => {
    it(`should validate SSN`, () => {
      // Arrange
      const cmv = new CMValidators();
      const fb = new UntypedFormBuilder();
      const testForm = fb.group({
        sSN: new UntypedFormControl(),
      });
      testForm.get('sSN').setValidators(cmv.ssnValidator());

      // Act
      const validCheck = testForm.get('sSN').valid;
      const errorCheck = testForm.get('sSN').errors;

      // Assert
      expect(errorCheck).toBeFalsy();
      expect(validCheck).toEqual(true);
    });

    it(`should validate SSN abc`, () => {
      // Arrange
      const cmv = new CMValidators();
      const fb = new UntypedFormBuilder();
      const testForm = fb.group({
        sSN: new UntypedFormControl(),
      });
      testForm.get('sSN').setValidators(cmv.ssnValidator());

      // Act
      testForm.get('sSN').setValue('abc');
      const validCheck = testForm.get('sSN').valid;
      const errorCheck = testForm.get('sSN').errors;

      // Assert
      expect(errorCheck).toBeTruthy();
      expect(validCheck).toEqual(false);
    });

    it(`should validate SSN 123456789`, () => {
      // Arrange
      const cmv = new CMValidators();
      const fb = new UntypedFormBuilder();
      const testForm = fb.group({
        sSN: new UntypedFormControl(),
      });
      testForm.get('sSN').setValidators(cmv.ssnValidator());

      // Act
      testForm.get('sSN').setValue('123456789');
      const validCheck = testForm.get('sSN').valid;
      const errorCheck = testForm.get('sSN').errors;

      // Assert
      expect(errorCheck).toBeFalsy();
      expect(validCheck).toEqual(true);
    });

    it(`should validate SSN 123-45-6789`, () => {
      // Arrange
      const cmv = new CMValidators();
      const fb = new UntypedFormBuilder();
      const testForm = fb.group({
        sSN: new UntypedFormControl(),
      });
      testForm.get('sSN').setValidators(cmv.ssnValidator());

      // Act
      testForm.get('sSN').setValue('123-45-6789');
      const validCheck = testForm.get('sSN').valid;
      const errorCheck = testForm.get('sSN').errors;

      // Assert
      expect(errorCheck).toBeFalsy();
      expect(validCheck).toEqual(true);
    });

    it(`should validate SSN 123 45 6789`, () => {
      // Arrange
      const cmv = new CMValidators();
      const fb = new UntypedFormBuilder();
      const testForm = fb.group({
        sSN: new UntypedFormControl(),
      });
      testForm.get('sSN').setValidators(cmv.ssnValidator());

      // Act
      testForm.get('sSN').setValue('123 45 6789');
      const validCheck = testForm.get('sSN').valid;
      const errorCheck = testForm.get('sSN').errors;

      // Assert
      expect(errorCheck).toBeFalsy();
      expect(validCheck).toEqual(true);
    });
  });
});
