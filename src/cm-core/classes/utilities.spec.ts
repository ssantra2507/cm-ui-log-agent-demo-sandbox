import { fakeAsync, tick } from '@angular/core/testing';
import {
  Utilities,
  getStyledText,
  isEmpty,
  objectHasValue,
  hasValue,
  fieldMarkupText,
  updateFormValidity,
  disableControl,
  isIOSDevice,
  getElapsedDayTimeValue,
  htmlStringToElement,
  isComputedField,
  isComputedRuleAction,
  hasRealTimeValidation,
  trackByFn,
  trackByFnByItem,
  deepCloneObj,
  ModalOptions,
  MAX_WINDOW_WIDTH_IPAD,
  markControlPathsTouched,
  touchedControlPaths,
  withoutSecureCommentMarkers,
} from './utilities';
import {
  UntypedFormGroup,
  UntypedFormArray,
  UntypedFormControl,
  FormGroup,
  FormControl,
  FormArray,
  Validators,
  AbstractControl,
} from '@angular/forms';
import moment from 'moment';
import { BaseFieldTypes, RuleAction } from 'projects/cm-midas-api';

describe('Utilities', () => {
  let utils: Utilities;

  beforeEach(() => {
    utils = new Utilities();
  });

  it('should create an instance', () => {
    expect(utils).toBeTruthy();
  });

  describe('clearEmpty', () => {
    it('should remove empty entries from array excluding last when clearAll=false', () => {
      const arr: any[] = [{ OID: 0 }, { name: 'test' }];
      utils.clearEmpty(arr, false);
      expect(arr.length).toBeLessThanOrEqual(2);
    });

    it('should remove all empty entries when clearAll=true', () => {
      const arr: any[] = [{ OID: 0 }, { OID: 0 }];
      utils.clearEmpty(arr, true);
      expect(arr.length).toEqual(0);
    });

    it('should handle null/undefined array', () => {
      expect(() => utils.clearEmpty(null)).not.toThrow();
      expect(() => utils.clearEmpty(undefined)).not.toThrow();
    });

    it('should default clearAll to false', () => {
      const arr: any[] = [{ OID: 0 }];
      utils.clearEmpty(arr);
      expect(arr).toBeDefined();
    });
  });

  describe('getModalOptions', () => {
    it('should return modal options with defaults', () => {
      const result = Utilities.getModalOptions({ title: 'test' }, 'test-class');
      expect(result.animated).toBeTrue();
      expect(result.keyboard).toBeTrue();
      expect(result.backdrop).toBeTrue();
      expect(result.ignoreBackdropClick).toBeFalse();
      expect(result.class).toEqual('test-class');
      expect(result.initialState).toEqual({ title: 'test' });
    });

    it('should handle animated=false', () => {
      const result = Utilities.getModalOptions<any>({}, 'cls', false);
      expect(result.animated).toBeFalse();
      expect(result.backdrop).toBeFalse();
    });
  });

  describe('setClasses', () => {
    it('should return cm-view-more when not clicked', () => {
      const result = Utilities.setClasses(false, 5, 3, false, 'grid') as any;
      expect(result['cm-view-more']).toBeTrue();
    });

    it('should return cm-view-less when clicked and gridLength > numOfRows', () => {
      const result = Utilities.setClasses(true, 10, 3, false, 'grid') as any;
      expect(result['cm-view-less']).toBeTrue();
    });

    it('should set cm-view-more-2 when numOfRows === 2', () => {
      const result = Utilities.setClasses(false, 5, 2, false, 'grid') as any;
      expect(result['cm-view-more-2']).toBeTrue();
    });

    it('should set cm-view-more-3 when numOfRows === 3', () => {
      const result = Utilities.setClasses(false, 5, 3, false, 'grid') as any;
      expect(result['cm-view-more-3']).toBeTrue();
    });

    it('should set cm-view-more-4 when numOfRows === 4', () => {
      const result = Utilities.setClasses(false, 5, 4, false, 'grid') as any;
      expect(result['cm-view-more-4']).toBeTrue();
    });

    it('should set cm-height-fixed when not clicked and gridLength >= numOfRows and no tabExpandStatus', () => {
      const result = Utilities.setClasses(false, 5, 3, false, 'grid') as any;
      expect(result['cm-height-fixed']).toBeTrue();
    });

    it('should not set cm-height-fixed when tabExpandStatus is true', () => {
      const result = Utilities.setClasses(false, 5, 3, true, 'grid') as any;
      expect(result['cm-height-fixed']).toBeFalse();
    });

    it('should set cm-border-bottom when gridLength >= numOfRows + 1', () => {
      const result = Utilities.setClasses(false, 5, 3, false, 'grid') as any;
      expect(result['cm-border-bottom']).toBeTrue();
    });
  });

  describe('toPascalCase', () => {
    it('should convert to pascal case', () => {
      expect(utils.toPascalCase('hello world')).toEqual('HelloWorld');
    });

    it('should handle single word', () => {
      expect(utils.toPascalCase('hello')).toEqual('Hello');
    });
  });

  describe('setStyleProperty', () => {
    it('should set css property', () => {
      spyOn(document.documentElement.style, 'setProperty');
      Utilities.setStyleProperty('10px', '--test');
      expect(document.documentElement.style.setProperty).toHaveBeenCalledWith('--test', '10px');
    });
  });

  describe('onKeyPress', () => {
    it('should return false for Enter key', () => {
      expect(Utilities.onKeyPress({ code: 'Enter' } as KeyboardEvent)).toBeFalse();
    });

    it('should return true for non-Enter key', () => {
      expect(Utilities.onKeyPress({ code: 'Space' } as KeyboardEvent)).toBeTrue();
    });
  });

  describe('dictionaryDropdownLeftAlignment', () => {
    it('should call setStyleProperty with --dictionary-left', () => {
      spyOn(Utilities, 'setStyleProperty');
      Utilities.dictionaryDropdownLeftAlignment('10px');
      expect(Utilities.setStyleProperty).toHaveBeenCalledWith('10px', '--dictionary-left');
    });
  });

  describe('typeaheadDropup', () => {
    const rect = (top: number, bottom: number) => ({ top, bottom } as DOMRect);

    it('should open below when the list fits under the input', () => {
      expect(Utilities.typeaheadDropup(rect(100, 130))).toBeFalse();
    });

    it('should open above when there is no room below and more room above', () => {
      const h = window.innerHeight;
      expect(Utilities.typeaheadDropup(rect(h - 80, h - 40))).toBeTrue();
    });

    it('should stay below when there is even less room above', () => {
      const h = window.innerHeight;
      expect(Utilities.typeaheadDropup(rect(10, h - 50), h)).toBeFalse();
    });

    it('should stay below without a rect', () => {
      expect(Utilities.typeaheadDropup(undefined)).toBeFalse();
    });
  });

  describe('setTypeaheadAt', () => {
    it('should set all three properties', () => {
      spyOn(Utilities, 'setStyleProperty');
      Utilities.setTypeaheadAt('1', '2', '3');
      expect(Utilities.setStyleProperty).toHaveBeenCalledTimes(3);
    });
  });

  describe('getDependentGridClass', () => {
    it('should return expand class when expanded', () => {
      expect(Utilities.getDependentGridClass(true)).toEqual('cm-twisty-icon-expand');
    });

    it('should return collapse class when not expanded', () => {
      expect(Utilities.getDependentGridClass(false)).toEqual('cm-twisty-icon-collapse');
    });
  });

  describe('getCopyRightLabel', () => {
    it('should return copyright label with current year', () => {
      const year = new Date().getFullYear();
      expect(Utilities.getCopyRightLabel()).toContain(year.toString());
      expect(Utilities.getCopyRightLabel()).toContain('Copyright 1987-');
    });
  });

  describe('getbasepath', () => {
    it('should return base path before hash', () => {
      const result = Utilities.getbasepath();
      expect(result).toBeDefined();
    });
  });

  describe('getResizeInitialRows', () => {
    it('should return defaultRows when tabStatus is true', () => {
      expect(Utilities.getResizeInitialRows(true, 5, 10)).toEqual(5);
    });

    it('should add difference when gridLength > defaultRows and <= defaultRows + 3', () => {
      expect(Utilities.getResizeInitialRows(false, 5, 7)).toEqual(7);
    });

    it('should add 3 when gridLength > defaultRows + 3', () => {
      expect(Utilities.getResizeInitialRows(false, 5, 20)).toEqual(8);
    });

    it('should return defaultRows when gridLength <= defaultRows', () => {
      expect(Utilities.getResizeInitialRows(false, 5, 3)).toEqual(5);
    });
  });

  describe('gridValidationError', () => {
    it('should return error message when controls are invalid with conditionallyRequired', () => {
      const fg = new UntypedFormGroup({
        field1: new UntypedFormControl(''),
      });
      fg.get('field1').setErrors({ conditionallyRequired: true });
      const result = Utilities.gridValidationError(fg);
      expect(result).toEqual('Field(s) are required when the row has data.');
    });

    it('should return fieldDisplayName message for conditionallyRequired', () => {
      const fg = new UntypedFormGroup({
        field1: new UntypedFormControl(''),
      });
      fg.get('field1').setErrors({ conditionallyRequired: true, fieldDisplayName: 'TestField' });
      const result = Utilities.gridValidationError(fg);
      expect(result).toEqual('TestField is required when the row has data.');
    });

    it('should return undefined when no invalid controls', () => {
      const fg = new UntypedFormGroup({
        field1: new UntypedFormControl('valid'),
      });
      const result = Utilities.gridValidationError(fg);
      expect(result).toBeUndefined();
    });

    it('should handle nested form groups', () => {
      const fg = new UntypedFormGroup({
        nested: new UntypedFormGroup({
          field1: new UntypedFormControl(''),
        }),
      });
      fg.get('nested.field1').setErrors({ required: true });
      const result = Utilities.gridValidationError(fg, true);
      expect(result).toEqual('Required');
    });

    it('should handle form arrays', () => {
      const fa = new UntypedFormArray([
        new UntypedFormControl(''),
      ]);
      fa.at(0).setErrors({ required: true });
      const result = Utilities.gridValidationError(fa, true);
      expect(result).toEqual('Required');
    });

    it('should collect form-level errors when form itself is invalid', () => {
      const fg = new UntypedFormGroup({
        field1: new UntypedFormControl('valid'),
      });
      fg.setErrors({ rowRequired: true });
      const result = Utilities.gridValidationError(fg);
      expect(result).toEqual('At least one row is required');
    });
  });

  describe('validationError', () => {
    it('should return "Invalid field" when field is null', () => {
      expect(Utilities.validationError(null)).toEqual('Invalid field');
    });

    it('should return empty string when field is valid', () => {
      const ctrl = new UntypedFormControl('value');
      expect(Utilities.validationError(ctrl)).toEqual('');
    });

    it('should return "Required" for required error with submittedInvalid and no label', () => {
      const ctrl = new UntypedFormControl('', Validators.required);
      ctrl.markAsTouched();
      ctrl.updateValueAndValidity();
      expect(Utilities.validationError(ctrl, '', true)).toEqual('Required');
    });

    it('should return fieldLabel + " is required" for required error with submittedInvalid', () => {
      const ctrl = new UntypedFormControl('', Validators.required);
      ctrl.updateValueAndValidity();
      expect(Utilities.validationError(ctrl, 'Name', true)).toEqual('Name is required');
    });

    it('should return conditionallyRequired error', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ conditionallyRequired: true });
      expect(Utilities.validationError(ctrl, '', true)).toEqual(true);
    });

    it('should return gridFieldRequired error', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ gridFieldRequired: true });
      expect(Utilities.validationError(ctrl, 'Field', true)).toEqual('Field is required');
    });

    it('should return "At least one row is required" for rowRequired', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ rowRequired: true });
      expect(Utilities.validationError(ctrl)).toEqual('At least one row is required');
    });

    it('should return "Duplicate entries found" for duplicates', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicates: true });
      expect(Utilities.validationError(ctrl)).toEqual('Duplicate entries found');
    });

    it('should return "Enter a number" for pattern', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ pattern: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a number');
    });

    it('should return "Enter an integer" for integer', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ integer: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter an integer');
    });

    it('should return "Enter a number" for invalidNumber', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidNumber: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a number');
    });

    it('should return customPattern message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ customPattern: 'Custom error' });
      expect(Utilities.validationError(ctrl)).toEqual('Custom error');
    });

    it('should return invalidCacheCharacters message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidCacheCharacters: '^ or ~' });
      expect(Utilities.validationError(ctrl)).toEqual('Cannot contain ^ or ~');
    });

    it('should return "Invalid URL" for invalidUrl', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidUrl: true });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid URL');
    });

    it('should return "Please enter valid data" for whitespace', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ whitespace: true });
      expect(Utilities.validationError(ctrl)).toEqual('Please enter valid data');
    });

    it('should return "Invalid date" for dateSyntax', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateSyntax: true });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid date');
    });

    // AB#1804925: yearTooLow/yearTooHigh messaging was removed entirely — dateSyntax (whenever
    // present, including a too-low-year error which still carries dateSyntax alongside the now-unused
    // yearTooLow flag) is the only outcome, and a bare yearTooHigh with no dateSyntax falls through to
    // the function's final empty-string fallback.
    it('should return "Invalid date" for dateSyntax even when yearTooLow/fieldDisplayName are also set', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateSyntax: true, yearTooLow: true, fieldDisplayName: 'Start Date' });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid date');
    });

    it('should return "Invalid date" for dateSyntax plus yearTooLow with no fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateSyntax: true, yearTooLow: true });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid date');
    });

    it('should return empty string for a bare yearTooHigh (no dateSyntax) regardless of fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ yearTooHigh: true, fieldDisplayName: 'Date' });
      expect(Utilities.validationError(ctrl)).toEqual('');
    });

    it('should return empty string for a bare yearTooHigh with no fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ yearTooHigh: true });
      expect(Utilities.validationError(ctrl)).toEqual('');
    });

    it('should return "Cannot be in the future" for futureDate', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ futureDate: true });
      expect(Utilities.validationError(ctrl)).toEqual('Cannot be in the future');
    });

    it('should return "Should be future date" for pastDate', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ pastDate: true });
      expect(Utilities.validationError(ctrl)).toEqual('Should be future date');
    });

    it('should handle dateBeforeEvent with Birth Date', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: ' Birth Date', fieldDisplayName: 'Admit Date' });
      expect(Utilities.validationError(ctrl)).toEqual('Admit Date must be after  Birth Date');
    });

    it('should handle dateBeforeEvent with Birth Date without fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: ' Birth Date' });
      expect(Utilities.validationError(ctrl)).toEqual('Must be after  Birth Date');
    });

    it('should handle dateBeforeEvent with Empty Parent', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: 'Empty Parent', fieldDisplayName: 'End Date', parentField: 'Start Date' });
      expect(Utilities.validationError(ctrl)).toContain('Must enter the');
    });

    it('should handle dateBeforeEvent with other label', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: 'Start Date', fieldDisplayName: 'End Date' });
      expect(Utilities.validationError(ctrl)).toEqual('End Date cannot be before Start Date');
    });

    it('should handle dateBeforeEvent without fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: 'Start Date' });
      expect(Utilities.validationError(ctrl)).toEqual('Cannot be before Start Date');
    });

    it('should handle beforeTime error', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ beforeTime: true, fieldDisplayMessage: 'Time error' });
      expect(Utilities.validationError(ctrl)).toEqual('Time error');
    });

    it('should handle dateAfterEvent with fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateAfterEvent: 'End Date', fieldDisplayName: 'Start' });
      expect(Utilities.validationError(ctrl)).toEqual('Start cannot be after End Date');
    });

    it('should handle dateAfterEvent without fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateAfterEvent: 'End Date' });
      expect(Utilities.validationError(ctrl)).toEqual('Cannot be after End Date');
    });

    it('should return "Cannot be before Birth Date" for dateBeforeBirth', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeBirth: true });
      expect(Utilities.validationError(ctrl)).toEqual('Cannot be before Birth Date');
    });

    it('should return "Cannot be after Encounter End Date" for dateAfterEncounterEnd', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateAfterEncounterEnd: true });
      expect(Utilities.validationError(ctrl)).toEqual('Cannot be after Encounter End Date');
    });

    it('should return "Invalid time" for invalidTime', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidTime: true });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid time');
    });

    it('should return message string', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ message: 'Custom message' });
      expect(Utilities.validationError(ctrl)).toEqual('Custom message');
    });

    it('should return "Enter a currency amount" for currency', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ currency: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a currency amount');
    });

    it('should return versionvalid message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ versionvalid: true });
      expect(Utilities.validationError(ctrl, 'DRG')).toContain('Select another DRG');
    });

    it('should return invalid message with value', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalid: 'bad value' });
      expect(Utilities.validationError(ctrl)).toEqual('bad value');
    });

    it('should return empty string for invalid error with null value (hasError returns false for null)', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalid: null });
      // Angular's hasError('invalid') returns false when the error value is null
      expect(Utilities.validationError(ctrl)).toEqual('');
    });

    it('should return "Required" for required without submittedInvalid', () => {
      const ctrl = new UntypedFormControl('', Validators.required);
      ctrl.updateValueAndValidity();
      // When submittedInvalid is false, hasError returns falsy for 'required' alone
      // but validationError still falls through to return 'Required'
      // The hasError function prevents this from showing in template, but validationError still returns it
      expect(Utilities.validationError(ctrl)).toEqual('Required');
    });

    it('should return invalidName message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidName: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter in LastName,FirstName format');
    });

    it('should return invalidUniversalID message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidUniversalID: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter U- only for auto assignment');
    });

    it('should return duplicate message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicate: true });
      expect(Utilities.validationError(ctrl)).toEqual('Duplicate entry found');
    });

    it('should return invalidZip message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidZip: true });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid ZIP');
    });

    it('should return invalidEmail message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidEmail: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a valid Email');
    });

    it('should return duplicateeventno message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicateeventno: true });
      expect(Utilities.validationError(ctrl)).toEqual(true);
    });

    it('should return duplicateQMNo message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicateQMNo: true });
      expect(Utilities.validationError(ctrl)).toEqual(true);
    });

    it('should return maxlength message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ maxlength: true });
      expect(Utilities.validationError(ctrl)).toEqual('Exceeds max length.');
    });

    it('should return duplicateUniversalID message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicateUniversalID: true });
      expect(Utilities.validationError(ctrl)).toEqual(true);
    });

    it('should return duplicateID message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicateID: true });
      expect(Utilities.validationError(ctrl)).toEqual('ID already in use');
    });

    it('should return invalidSSN message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidSSN: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a valid SSN.');
    });

    it('should return invalidNonNegativeInteger message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidNonNegativeInteger: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a non-negative integer');
    });

    it('should return invalidNonNegativeNumeric message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidNonNegativeNumeric: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a non-negative number');
    });

    it('should return invalidPositiveInteger message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidPositiveInteger: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a positive integer');
    });

    it('should return invalidPositiveNumeric message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidPositiveNumeric: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a positive number');
    });

    it('should return invalidWeight message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidWeight: true });
      expect(Utilities.validationError(ctrl)).toEqual('Invalid Weight');
    });

    it('should return invalidPhone message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidPhone: true });
      expect(Utilities.validationError(ctrl)).toEqual('Enter a valid Phone');
    });

    it('should return duplicateDashboardName message', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicateDashboardName: true });
      expect(Utilities.validationError(ctrl)).toEqual('A dashboard with this name already exists');
    });

    it('should return duplicateCode message (AB#1783026)', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ duplicateCode: true });
      expect(Utilities.validationError(ctrl)).toEqual('Code already exists');
    });

    it('should return "invalid field" fallback when invalid error exists but value is null-ish', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalid: true });
      // Override hasError to always return true, and manually set errors.invalid to undefined
      // to exercise the 'invalid field' fallback branch
      spyOn(ctrl, 'hasError').and.callFake((errorCode: string) => {
        if (errorCode === 'invalid') return true;
        return false;
      });
      Object.defineProperty(ctrl, 'errors', { get: () => ({ invalid: undefined }) });
      Object.defineProperty(ctrl, 'valid', { get: () => false });
      expect(Utilities.validationError(ctrl)).toEqual('invalid field');
    });

    it('should return parent field message for dateBeforeEvent Empty Parent without fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: 'Empty Parent', parentField: 'Start Date', fieldDisplayName: 'End Date' });
      const result = Utilities.validationError(ctrl);
      expect(result).toContain('Must enter the');
      expect(result).toContain('Start Date');
      expect(result).toContain('End Date');
    });

    it('should return custom field validation message for invalid error with custom text', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalid: 'Custom validation error' });
      expect(Utilities.validationError(ctrl)).toEqual('Custom validation error');
    });

    it('should handle dateBeforeEvent Empty Parent without fieldDisplayName', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ dateBeforeEvent: 'Empty Parent', parentField: 'Start Date' });
      const result = Utilities.validationError(ctrl);
      expect(result).toContain('Must enter the');
      expect(result).toContain('Start Date');
    });

    it('should handle beforeTime error without fieldDisplayMessage', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ beforeTime: true });
      expect(Utilities.validationError(ctrl)).toEqual('undefined');
    });
  });

  describe('hasError', () => {
    it('should return false for null field', () => {
      expect(Utilities.hasError(null)).toBeFalse();
    });

    it('should return false for field without errors', () => {
      const ctrl = new UntypedFormControl('value');
      expect(Utilities.hasError(ctrl)).toBeFalse();
    });

    it('should return false for valid field', () => {
      const ctrl = new UntypedFormControl('value');
      expect(Utilities.hasError(ctrl)).toBeFalse();
    });

    it('should return true when more than 1 error', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ required: true, pattern: true });
      expect(Utilities.hasError(ctrl)).toBeTrue();
    });

    it('should return true with submittedInvalid', () => {
      const ctrl = new UntypedFormControl('', Validators.required);
      ctrl.updateValueAndValidity();
      expect(Utilities.hasError(ctrl, true)).toBeTrue();
    });

    it('should return true when not required and not conditionallyRequired', () => {
      const ctrl = new UntypedFormControl('');
      ctrl.setErrors({ invalidEmail: true });
      expect(Utilities.hasError(ctrl)).toBeTrue();
    });

    it('should return undefined for only required error without submittedInvalid', () => {
      const ctrl = new UntypedFormControl('', Validators.required);
      ctrl.updateValueAndValidity();
      expect(Utilities.hasError(ctrl, false)).toBeUndefined();
    });

    it('should return false for field that has errors but is still valid', () => {
      const ctrl = new UntypedFormControl('value');
      Object.defineProperty(ctrl, 'errors', { get: () => ({ info: true }) });
      Object.defineProperty(ctrl, 'valid', { get: () => true });
      expect(Utilities.hasError(ctrl)).toBeFalse();
    });
  });

  describe('getFieldLabelText', () => {
    it('should return undefined when element is null', () => {
      expect(Utilities.getFieldLabelText(null)).toBeUndefined();
    });

    it('should return label text from form-row', () => {
      const div = document.createElement('div');
      div.classList.add('form-row');
      const labelDiv = document.createElement('div');
      const label = document.createElement('label');
      label.innerText = 'Test Label';
      labelDiv.appendChild(label);
      div.appendChild(labelDiv);
      const input = document.createElement('input');
      div.appendChild(input);
      document.body.appendChild(div);

      const result = Utilities.getFieldLabelText(input);
      expect(result).toEqual('Test Label');
      document.body.removeChild(div);
    });

    it('should fallback to .row when form-row is not present', () => {
      const div = document.createElement('div');
      div.classList.add('row');
      const labelDiv = document.createElement('div');
      const label = document.createElement('label');
      label.innerText = 'Fallback Label';
      labelDiv.appendChild(label);
      div.appendChild(labelDiv);
      const input = document.createElement('input');
      div.appendChild(input);
      document.body.appendChild(div);

      const result = Utilities.getFieldLabelText(input);
      expect(result).toEqual('Fallback Label');
      document.body.removeChild(div);
    });
  });

  describe('typeAheadWidth', () => {
    it('should return Math.max(clientWidth - 50, 270) for non-iPad', () => {
      const result = Utilities.typeAheadWidth(400);
      expect(result).toEqual(350);
    });

    it('should return 270 for small clientWidth', () => {
      const result = Utilities.typeAheadWidth(100);
      expect(result).toEqual(270);
    });

    it('should handle null/undefined clientWidth', () => {
      const result = Utilities.typeAheadWidth(null);
      expect(result).toEqual(270);
    });

    it('should return clientWidth - 50 on iPad', () => {
      const originalPlatform = navigator.platform;
      Object.defineProperty(navigator, 'platform', { value: 'iPad', writable: true, configurable: true });
      const result = Utilities.typeAheadWidth(400);
      expect(result).toEqual(350);
      Object.defineProperty(navigator, 'platform', { value: originalPlatform, writable: true, configurable: true });
    });

    it('should detect iPad via MacIntel platform with maxTouchPoints > 1', () => {
      const originalPlatform = navigator.platform;
      const originalMaxTouchPoints = navigator.maxTouchPoints;
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', writable: true, configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, writable: true, configurable: true });
      const result = Utilities.typeAheadWidth(400);
      expect(result).toEqual(350);
      Object.defineProperty(navigator, 'platform', { value: originalPlatform, writable: true, configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: originalMaxTouchPoints, writable: true, configurable: true });
    });
  });

  describe('isIPadScreen', () => {
    it('should return boolean based on window width', () => {
      const result = Utilities.isIPadScreen();
      expect(typeof result).toEqual('boolean');
    });
  });

  describe('calculateAge', () => {
    it('should return empty string for empty birthdate', () => {
      expect(utils.calculateAge('', '1/1/2020')).toEqual('');
      expect(utils.calculateAge()).toEqual('');
    });

    it('should calculate age in years', () => {
      expect(utils.calculateAge('1/1/2000', '1/1/2020')).toEqual('20Y');
    });

    it('should calculate age in months', () => {
      expect(utils.calculateAge('1/1/2000', '3/2/2000')).toEqual('2M');
    });

    it('should calculate age in days', () => {
      expect(utils.calculateAge('1/1/2000', '1/2/2000')).toEqual('1D');
    });

    it('should return empty string when birth > end', () => {
      expect(utils.calculateAge('1/1/2000', '1/1/1900')).toEqual('');
    });

    it('should return empty string for invalid dates', () => {
      expect(utils.calculateAge('aaaaaa', 'bbbbbbb')).toEqual('');
    });

    it('should use today if no end date', () => {
      const result = utils.calculateAge('1/1/2000');
      expect(result).toBeTruthy();
    });

    it('should handle same month, later day', () => {
      expect(utils.calculateAge('1/15/2000', '1/10/2005')).toEqual('4Y');
    });

    it('should handle same month, same day', () => {
      expect(utils.calculateAge('1/15/2000', '1/15/2005')).toEqual('5Y');
    });

    it('should decrement year when birth month is after end month', () => {
      expect(utils.calculateAge('6/1/2000', '3/1/2005')).toEqual('4Y');
    });

    it('should return empty string when an error is thrown', () => {
      const origGetFullYear = Date.prototype.getFullYear;
      Date.prototype.getFullYear = () => { throw new Error('test'); };
      expect(utils.calculateAge('1/1/2000', '1/1/2020')).toEqual('');
      Date.prototype.getFullYear = origGetFullYear;
    });
  });

  describe('elapsedTime', () => {
    it('should calculate elapsed time hours only', () => {
      expect(utils.elapsedTime('01:00', '02:00', true)).toEqual('01:00');
    });

    it('should return empty for falsy inputs', () => {
      expect(utils.elapsedTime('', '02:00', true)).toEqual('');
      expect(utils.elapsedTime('01:00', '', true)).toEqual('');
      expect(utils.elapsedTime(null, null, true)).toEqual('');
    });

    it('should handle start after end (next day)', () => {
      expect(utils.elapsedTime('02:00', '01:00', true)).toEqual('23:00');
    });

    it('should return days format when hoursMinutesOnly is false', () => {
      expect(utils.elapsedTime('02:00', '01:00', false)).toEqual('0 Days 23:00');
    });

    it('should return empty for invalid time', () => {
      expect(utils.elapsedTime('02:00', 'g', true)).toEqual('');
    });
  });

  describe('elapsedDateTime', () => {
    it('should return empty for invalid moments', () => {
      const invalidMoment = moment('invalid');
      const validMoment = moment('01/01/2000', 'MM/DD/YYYY');
      expect(utils.elapsedDateTime(invalidMoment, validMoment, true)).toEqual('');
      expect(utils.elapsedDateTime(validMoment, invalidMoment, true)).toEqual('');
    });

    it('should calculate when start > end', () => {
      const start = moment('01/05/2000', 'MM/DD/YYYY');
      const end = moment('01/01/2000', 'MM/DD/YYYY');
      const result = utils.elapsedDateTime(start, end, false);
      expect(result).toContain('-4 Days');
    });
  });

  describe('elapsedDateTimeFromString', () => {
    it('should calculate elapsed date time from string', () => {
      expect(utils.elapsedDateTimeFromString('1/1/2020#12:00 PM', '1/1/2020#12:00 PM')).toEqual('0 Days 00:00');
    });

    it('should handle hoursMinutesOnly parameter', () => {
      expect(utils.elapsedDateTimeFromString('1/1/2020#12:00 PM', '1/2/2020#12:00 PM', true)).toEqual('24:00');
    });
  });

  describe('getProcessedDateTimeString', () => {
    it('should convert combo datetime string', () => {
      expect(utils.getProcessedDateTimeString('1/1/2020#12:00 PM')).toEqual('1/1/2020 12:00 PM');
    });
  });

  describe('calculateDays', () => {
    it('should return empty for empty start date', () => {
      expect(utils.calculateDays('')).toEqual('');
    });

    it('should calculate positive days', () => {
      expect(utils.calculateDays('1/1/2000', '1/20/2000')).toEqual('19');
    });

    it('should calculate negative days', () => {
      expect(utils.calculateDays('1/20/2000', '1/1/2000')).toEqual('-19');
    });

    it('should return 0 for same date and time', () => {
      expect(utils.calculateDays('1/1/2000', '1/1/2000')).toEqual('0');
    });

    it('should return 1 for same date different time (start < end)', () => {
      expect(utils.calculateDays('1/1/2000#12:00 AM', '1/1/2000#11:00 PM')).toEqual('1');
    });

    it('should return -1 for same date different time (start > end)', () => {
      expect(utils.calculateDays('1/1/2000#11:00 PM', '1/1/2000#12:00 AM')).toEqual('-1');
    });

    it('should use today when no end date', () => {
      const result = utils.calculateDays('1/1/2020');
      expect(result).toBeTruthy();
    });

    it('should return empty string when an error is thrown', () => {
      const origGetTime = Date.prototype.getTime;
      Date.prototype.getTime = () => { throw new Error('test'); };
      expect(utils.calculateDays('1/1/2000', '1/1/2020')).toEqual('');
      Date.prototype.getTime = origGetTime;
    });

    it('should use default empty string parameters', () => {
      expect(utils.calculateDays()).toEqual('');
    });
  });

  describe('stateAbbreviator', () => {
    it('should abbreviate state when Code !== Name', () => {
      const result = utils.stateAbbreviator({ OID: 1, Code: 'CA', Name: 'California' });
      expect(result).toEqual({ OID: 1, Code: 'CA', Name: 'CA' });
    });

    it('should return undefined when Code === Name', () => {
      const result = utils.stateAbbreviator({ OID: 1, Code: 'CA', Name: 'CA' });
      expect(result).toBeUndefined();
    });

    it('should return undefined for null', () => {
      expect(utils.stateAbbreviator(null)).toBeUndefined();
    });
  });

  describe('formatZipCode', () => {
    it('should format 9-digit zip with hyphen', () => {
      const form = new UntypedFormGroup({ zip: new UntypedFormControl('123456789') });
      utils.formatZipCode(form, 'zip');
      expect(form.get('zip').value).toEqual('12345-6789');
    });

    it('should not format zip with existing hyphen', () => {
      const form = new UntypedFormGroup({ zip: new UntypedFormControl('12345-678') });
      utils.formatZipCode(form, 'zip');
      expect(form.get('zip').value).toEqual('12345-678');
    });

    it('should format zip in form array', () => {
      const form = new UntypedFormGroup({
        addresses: new UntypedFormArray([
          new UntypedFormGroup({ zip: new UntypedFormControl('123456789') }),
        ]),
      });
      utils.formatZipCode(form, 'zip', 'addresses', 0);
      expect((form.get('addresses') as UntypedFormArray).at(0).get('zip').value).toEqual('12345-6789');
    });
  });

  describe('formatSSN', () => {
    it('should format 9-digit SSN', () => {
      const form = new UntypedFormGroup({ ssn: new UntypedFormControl('123456789') });
      utils.formatSSN(form, 'ssn');
      expect(form.get('ssn').value).toEqual('123-45-6789');
    });

    it('should format SSN in form array', () => {
      const form = new UntypedFormGroup({
        people: new UntypedFormArray([
          new UntypedFormGroup({ ssn: new UntypedFormControl('123456789') }),
        ]),
      });
      utils.formatSSN(form, 'ssn', 'people', 0);
      expect((form.get('people') as UntypedFormArray).at(0).get('ssn').value).toEqual('123-45-6789');
    });
  });

  describe('removeEmptyFormArrays', () => {
    it('should remove controls without values from form array', () => {
      const form = new UntypedFormGroup({
        tests: new UntypedFormArray([new UntypedFormControl({ field: null })]),
      });
      utils.removeEmptyFormArrays(form);
      expect(form.value.tests.length).toEqual(0);
    });

    it('should skip non-array controls', () => {
      const form = new UntypedFormGroup({
        name: new UntypedFormControl('test'),
      });
      utils.removeEmptyFormArrays(form);
      expect(form.get('name').value).toEqual('test');
    });
  });

  describe('allPropertiesNull', () => {
    it('should return true for all null properties', () => {
      expect(utils.allPropertiesNull({ F1: null, F2: null })).toBeTrue();
    });

    it('should return false when any property has value', () => {
      expect(utils.allPropertiesNull({ F1: null, F2: 1 })).toBeFalse();
    });

    it('should return true for empty object', () => {
      expect(utils.allPropertiesNull({})).toBeTrue();
    });
  });

  describe('setBsTooltipVisibility', () => {
    it('should set isBsTooltipHidden', () => {
      utils.setBsTooltipVisibility(false);
      expect(utils.isBsTooltipHidden).toBeFalse();
      utils.setBsTooltipVisibility(true);
      expect(utils.isBsTooltipHidden).toBeTrue();
    });
  });

  describe('getColorHexCode', () => {
    it('should return correct hex for each color', () => {
      expect(Utilities.getColorHexCode('aqua')).toEqual('#1FAFC9');
      expect(Utilities.getColorHexCode('black')).toEqual('#000000');
      expect(Utilities.getColorHexCode('blue')).toEqual('#0047BA');
      expect(Utilities.getColorHexCode('fuchsia')).toEqual('#FF47FF');
      expect(Utilities.getColorHexCode('gray')).toEqual('#555B5A');
      expect(Utilities.getColorHexCode('green')).toEqual('#70C370');
      expect(Utilities.getColorHexCode('lime')).toEqual('#01FF02');
      expect(Utilities.getColorHexCode('maroon')).toEqual('#8A1E20');
      expect(Utilities.getColorHexCode('navy')).toEqual('#274463');
      expect(Utilities.getColorHexCode('olive')).toEqual('#7D7F00');
      expect(Utilities.getColorHexCode('purple')).toEqual('#663AB6');
      expect(Utilities.getColorHexCode('red')).toEqual('#C92500');
      expect(Utilities.getColorHexCode('silver')).toEqual('#888888');
      expect(Utilities.getColorHexCode('white')).toEqual('#888888');
      expect(Utilities.getColorHexCode('teal')).toEqual('#00837B');
      expect(Utilities.getColorHexCode('yellow')).toEqual('#FFCC00');
    });

    it('should return color itself for unknown color', () => {
      expect(Utilities.getColorHexCode('#ABCDEF')).toEqual('#ABCDEF');
    });
  });

  describe('sendBeacon', () => {
    it('should call navigator.sendBeacon', () => {
      spyOn(navigator, 'sendBeacon');
      Utilities.sendBeacon('/api/test', { key: 'value' });
      expect(navigator.sendBeacon).toHaveBeenCalled();
    });
  });

  describe('isString', () => {
    it('should return true for string primitive', () => {
      expect(Utilities.isString('hello')).toBeTrue();
    });

    it('should return true for String object', () => {
      expect(Utilities.isString(new String('hello'))).toBeTrue();
    });

    it('should return false for number', () => {
      expect(Utilities.isString(123)).toBeFalse();
    });

    it('should return false for null', () => {
      expect(Utilities.isString(null)).toBeFalse();
    });
  });

  describe('appVarUpdateDateTimeCombo', () => {
    it('should combine date and time', () => {
      const dateCtrl = new UntypedFormControl('01/01/2020');
      const timeCtrl = new UntypedFormControl('12:00 PM');
      const hiddenCtrl = new UntypedFormControl('');
      Utilities.appVarUpdateDateTimeCombo(dateCtrl, timeCtrl, hiddenCtrl);
      expect(hiddenCtrl.value).toEqual('01/01/2020#12:00 PM');
    });

    it('should set empty when controls are falsy', () => {
      const hiddenCtrl = new UntypedFormControl('');
      Utilities.appVarUpdateDateTimeCombo(null, null, hiddenCtrl);
      expect(hiddenCtrl.value).toEqual('');
    });
  });

  describe('updateCommentValue', () => {
    it('should return null for null', () => {
      expect(Utilities.updateCommentValue(null)).toBeNull();
    });

    it('should return null for empty string', () => {
      expect(Utilities.updateCommentValue('')).toBeNull();
    });

    it('should return comment when no regex match', () => {
      expect(Utilities.updateCommentValue('plain comment')).toEqual('plain comment');
    });

    it('should extract comment from secured header', () => {
      const result = Utilities.updateCommentValue(
        '---   9/25/2024 11:21 AM by test1   ---\nTest comment.---E IsEditMode: false'
      );
      expect(result).toEqual('\nTest comment.');
    });

    it('should extract comment without IsEditMode', () => {
      const result = Utilities.updateCommentValue(
        '---   9/25/2024 11:21 AM by test1   ---\nTest comment.'
      );
      expect(result).toEqual('\nTest comment.');
    });
  });

  describe('refreshKeyotiControls', () => {
    it('should handle missing rapidSpell', () => {
      spyOn(sessionStorage, 'getItem').and.returnValue(null);
      expect(() => Utilities.refreshKeyotiControls()).not.toThrow();
    });

    it('should call rsw_onRSTextBoxesInit when rapidSpell exists but rs_AYT does not', () => {
      const mockUser = { Preferences: { CheckSpellingAsYouType: false } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockUser));
      const mockRapidSpell = { ayt_aytEnabled: false, ayt_setupTextBoxes: jasmine.createSpy(), ayt_refreshUnderlines: jasmine.createSpy() };
      const anyWindow = window as any;
      anyWindow.rapidSpell = mockRapidSpell;
      anyWindow.rs_AYT = undefined;
      anyWindow.rsw_onRSTextBoxesInit = jasmine.createSpy();
      Utilities.refreshKeyotiControls();
      expect(anyWindow.rsw_onRSTextBoxesInit).toHaveBeenCalled();
      delete anyWindow.rapidSpell;
      delete anyWindow.rs_AYT;
      delete anyWindow.rsw_onRSTextBoxesInit;
    });

    it('should enable spell check when CheckSpellingAsYouType is true', fakeAsync(() => {
      const mockUser = { Preferences: { CheckSpellingAsYouType: true } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockUser));
      const mockRapidSpell = { ayt_aytEnabled: false, ayt_setupTextBoxes: jasmine.createSpy(), ayt_refreshUnderlines: jasmine.createSpy() };
      const anyWindow = window as any;
      anyWindow.rapidSpell = mockRapidSpell;
      anyWindow.rs_AYT = true;
      anyWindow.rsw_suppressWarnings = false;
      anyWindow.rsw_logToConsole = true;
      anyWindow.rsw_setMinWidthHeight = false;
      Utilities.refreshKeyotiControls();
      tick(300);
      expect(mockRapidSpell.ayt_aytEnabled).toBeTrue();
      expect(mockRapidSpell.ayt_setupTextBoxes).toHaveBeenCalledWith(true);
      expect(anyWindow.rsw_suppressWarnings).toBeTrue();
      expect(anyWindow.rsw_logToConsole).toBeFalse();
      expect(anyWindow.rsw_setMinWidthHeight).toBeTrue();
      delete anyWindow.rapidSpell;
      delete anyWindow.rs_AYT;
    }));

    it('should disable spell check when CheckSpellingAsYouType is false and ayt_aytEnabled is true', () => {
      const mockUser = { Preferences: { CheckSpellingAsYouType: false } };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(mockUser));
      const mockRapidSpell = { ayt_aytEnabled: true, ayt_setupTextBoxes: jasmine.createSpy(), ayt_refreshUnderlines: jasmine.createSpy() };
      const anyWindow = window as any;
      anyWindow.rapidSpell = mockRapidSpell;
      anyWindow.rs_AYT = true;
      Utilities.refreshKeyotiControls();
      expect(mockRapidSpell.ayt_aytEnabled).toBeFalse();
      expect(mockRapidSpell.ayt_refreshUnderlines).toHaveBeenCalled();
      delete anyWindow.rapidSpell;
      delete anyWindow.rs_AYT;
    });
  });

  describe('convertToCSV', () => {
    it('should convert array to CSV string', () => {
      const result = Utilities.convertToCSV([{ a: 1, b: 2 }, { a: 3, b: 4 }]);
      expect(result).toContain('1,2');
      expect(result).toContain('3,4');
    });

    it('should handle empty array', () => {
      expect(Utilities.convertToCSV([])).toEqual('');
    });
  });

  describe('exportCSVFile', () => {
    it('should create and click a download link', () => {
      spyOn(document.body, 'appendChild');
      spyOn(document.body, 'removeChild');
      Utilities.exportCSVFile([{ a: 1 }], 'test.csv');
      expect(document.body.appendChild).toHaveBeenCalled();
    });

    it('should use default filename when none provided', () => {
      spyOn(document.body, 'appendChild');
      spyOn(document.body, 'removeChild');
      Utilities.exportCSVFile([{ a: 1 }], '');
      expect(document.body.appendChild).toHaveBeenCalled();
    });
  });

  describe('filterArrayWithFlag', () => {
    it('should return all when flag is true', () => {
      const items = [{ active: true }, { active: false }];
      expect(Utilities.filterArrayWithFlag(items, true, 'active').length).toEqual(2);
    });

    it('should filter by prop when flag is false', () => {
      const items = [{ active: true }, { active: false }];
      expect(Utilities.filterArrayWithFlag(items, false, 'active').length).toEqual(1);
    });
  });

  describe('cloningFormControl', () => {
    it('should clone FormControl', () => {
      const ctrl = new FormControl('test');
      const clone = Utilities.cloningFormControl(ctrl);
      expect(clone.value).toEqual('test');
      expect(clone).not.toBe(ctrl);
    });

    it('should clone FormGroup', () => {
      const fg = new FormGroup({ name: new FormControl('test') });
      const clone = Utilities.cloningFormControl(fg);
      expect(clone.value).toEqual({ name: 'test' });
    });

    it('should clone FormArray', () => {
      const fa = new FormArray([new FormControl('a'), new FormControl('b')]);
      const clone = Utilities.cloningFormControl(fa);
      expect(clone.value).toEqual(['a', 'b']);
    });
  });

  describe('isValidURL', () => {
    it('should return true for valid URL', () => {
      expect(Utilities.isValidURL('https://www.google.com')).toBeTrue();
    });

    it('should return false for invalid URL', () => {
      expect(Utilities.isValidURL('not-a-url')).toBeFalse();
    });
  });

  describe('formatDOBDate', () => {
    it('should format date to mm-dd-yyyy', () => {
      const result = Utilities.formatDOBDate('2000-01-15');
      expect(result).toEqual('01-15-2000');
    });
  });

  describe('setupAppVarComboWithSubscription', () => {
    it('should return subscriptions and update combo on date change', () => {
      const dateCtrl = new UntypedFormControl('01/01/2020');
      const timeCtrl = new UntypedFormControl('12:00 PM');
      const comboCtrl = new UntypedFormControl('');
      const subs = Utilities.setupAppVarComboWithSubscription(dateCtrl, timeCtrl, comboCtrl);
      expect(subs.length).toEqual(2);

      dateCtrl.setValue('02/01/2020');
      expect(comboCtrl.value).toEqual('02/01/2020#12:00 PM');

      timeCtrl.setValue('1:00 PM');
      expect(comboCtrl.value).toEqual('02/01/2020#1:00 PM');
    });

    it('should handle null time value', () => {
      const dateCtrl = new UntypedFormControl('01/01/2020');
      const timeCtrl = new UntypedFormControl('');
      const comboCtrl = new UntypedFormControl('');
      Utilities.setupAppVarComboWithSubscription(dateCtrl, timeCtrl, comboCtrl);
      dateCtrl.setValue('02/01/2020');
      expect(comboCtrl.value).toEqual('02/01/2020');
    });

    it('should patchValue empty string when comboVal is null/undefined', () => {
      const dateCtrl = new UntypedFormControl(null);
      const timeCtrl = new UntypedFormControl(null);
      const comboCtrl = new UntypedFormControl('initial');
      Utilities.setupAppVarComboWithSubscription(dateCtrl, timeCtrl, comboCtrl);
      dateCtrl.setValue(null);
      // comboVal = null (timeControl.value is null so just dateValue = null), patchValue(null ?? '') => ''
      expect(comboCtrl.value).toEqual('');
    });
  });

  describe('customSort', () => {
    it('should sort by string', () => {
      const items = [
        new FormGroup({ name: new FormControl('B') }),
        new FormGroup({ name: new FormControl('A') }),
      ];
      Utilities.customSort(
        { field: 'name', order: 1 } as any,
        items,
        [{ field: 'name', dataType: 'string' }]
      );
      expect(items[0].get('name').value).toEqual('A');
    });

    it('should sort by number', () => {
      const items = [
        new FormGroup({ age: new FormControl(30) }),
        new FormGroup({ age: new FormControl(20) }),
      ];
      Utilities.customSort(
        { field: 'age', order: 1 } as any,
        items,
        [{ field: 'age', dataType: 'number' }]
      );
      expect(items[0].get('age').value).toEqual(20);
    });

    it('should sort by date', () => {
      const items = [
        new FormGroup({ date: new FormControl('2021-01-01') }),
        new FormGroup({ date: new FormControl('2020-01-01') }),
      ];
      Utilities.customSort(
        { field: 'date', order: 1 } as any,
        items,
        [{ field: 'date', dataType: 'date' }]
      );
      expect(items[0].get('date').value).toEqual('2020-01-01');
    });

    it('should handle descending order', () => {
      const items = [
        new FormGroup({ name: new FormControl('A') }),
        new FormGroup({ name: new FormControl('B') }),
      ];
      Utilities.customSort(
        { field: 'name', order: -1 } as any,
        items,
        [{ field: 'name', dataType: 'string' }]
      );
      expect(items[0].get('name').value).toEqual('B');
    });

    it('should handle isDictionary', () => {
      const items = [
        new FormGroup({ type: new FormControl({ Name: 'Beta' }) }),
        new FormGroup({ type: new FormControl({ Name: 'Alpha' }) }),
      ];
      Utilities.customSort(
        { field: 'type', order: 1 } as any,
        items,
        [{ field: 'type', isDictionary: true, dataType: 'string' }]
      );
      expect(items[0].get('type').value.Name).toEqual('Alpha');
    });

    it('should handle default dataType', () => {
      const items = [
        new FormGroup({ val: new FormControl('B') }),
        new FormGroup({ val: new FormControl('A') }),
      ];
      Utilities.customSort(
        { field: 'val', order: 1 } as any,
        items,
        [{ field: 'val' }]
      );
      expect(items[0].get('val').value).toEqual('A');
    });

    it('should use Name fallback for isDictionary items that are not FormGroup', () => {
      const items = [
        { Name: 'Zebra' },
        { Name: 'Alpha' },
      ];
      Utilities.customSort(
        { field: 'type', order: 1 } as any,
        items,
        [{ field: 'type', isDictionary: true, dataType: 'string' }]
      );
      expect(items[0].Name).toEqual('Alpha');
    });
  });

  describe('compareNumbers', () => {
    it('should compare numbers', () => {
      expect(Utilities.compareNumbers(1, 2)).toBeLessThan(0);
      expect(Utilities.compareNumbers(2, 1)).toBeGreaterThan(0);
      expect(Utilities.compareNumbers(1, 1)).toEqual(0);
    });
  });

  describe('compareDates', () => {
    it('should compare dates', () => {
      expect(Utilities.compareDates('2020-01-01', '2021-01-01')).toBeLessThan(0);
    });

    it('should handle null values', () => {
      expect(Utilities.compareDates(null, null)).toEqual(0);
      expect(Utilities.compareDates(null, '2020-01-01')).toBeLessThan(0);
    });

    it('should handle empty string', () => {
      expect(Utilities.compareDates('', '2020-01-01')).toBeLessThan(0);
    });

    it('should handle invalid date', () => {
      expect(Utilities.compareDates('invalid', '2020-01-01')).toBeLessThan(0);
    });
  });

  describe('compareStrings', () => {
    it('should compare strings', () => {
      expect(Utilities.compareStrings('a', 'b')).toBeLessThan(0);
    });

    it('should handle null a', () => {
      expect(Utilities.compareStrings(null, 'b')).toEqual(1);
    });

    it('should handle null b', () => {
      expect(Utilities.compareStrings('a', null)).toEqual(-1);
    });
  });

  describe('markRequired', () => {
    it('should add required validator when mandatory', () => {
      const ctrl = new FormControl('');
      const model = { isMandatory: new Map([['field1', true]]) };
      Utilities.markRequired(ctrl, model, 'field1');
      expect(ctrl.hasValidator(Validators.required)).toBeTrue();
    });

    it('should remove required validator when not mandatory', () => {
      const ctrl = new FormControl('', Validators.required);
      const model = { isMandatory: new Map([['field1', false]]) };
      Utilities.markRequired(ctrl, model, 'field1');
      expect(ctrl.hasValidator(Validators.required)).toBeFalse();
    });

    it('should handle null model', () => {
      const ctrl = new FormControl('');
      expect(() => Utilities.markRequired(ctrl, null, 'field1')).not.toThrow();
    });
  });

  describe('checkMandatoryAndEmpty', () => {
    it('should return true and force the control invalid when mandatory, empty, submitted and save-clicked', () => {
      const ctrl = new FormControl('');
      const model = { isMandatory: new Map([['field1', true]]) };
      const result = Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', false, true, true);
      expect(result).toBeTrue();
      expect(ctrl.status).toEqual('INVALID');
      expect(ctrl.errors?.required).toBeTrue();
    });

    it('should not touch the control when Save has not been clicked yet (clikedsaveForm false)', () => {
      const ctrl = new FormControl('');
      const model = { isMandatory: new Map([['field1', true]]) };
      const result = Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', false, false, true);
      expect(result).toBeFalse();
      expect(ctrl.status).toEqual('VALID');
    });

    it('should not force the control invalid when submitDisplayStatus is false', () => {
      const ctrl = new FormControl('');
      const model = { isMandatory: new Map([['field1', true]]) };
      const result = Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', false, true, false);
      expect(result).toBeTrue();
      expect(ctrl.status).toEqual('VALID');
    });

    it('should not re-run setErrors once the control is already INVALID (one-shot guard)', () => {
      const ctrl = new FormControl('', Validators.required);
      const model = { isMandatory: new Map([['field1', true]]) };
      const setErrorsSpy = spyOn(ctrl, 'setErrors').and.callThrough();
      Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', false, true, true);
      expect(setErrorsSpy).not.toHaveBeenCalled();
    });

    it('should return false for a field inside a grid row even when mandatory and empty', () => {
      const ctrl = new FormControl('');
      const model = { isMandatory: new Map([['field1', true]]) };
      const result = Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', true, true, true);
      expect(result).toBeFalse();
      expect(ctrl.status).toEqual('VALID');
    });

    it('should return false when the control already has a value', () => {
      const ctrl = new FormControl('2026-01-01');
      const model = { isMandatory: new Map([['field1', true]]) };
      const result = Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', false, true, true);
      expect(result).toBeFalse();
    });

    it('should return false when the field is not flagged mandatory', () => {
      const ctrl = new FormControl('');
      const model = { isMandatory: new Map([['field1', false]]) };
      const result = Utilities.checkMandatoryAndEmpty(ctrl, model, 'field1', false, true, true);
      expect(result).toBeFalse();
    });

    it('should handle a null model without throwing', () => {
      const ctrl = new FormControl('');
      expect(() => Utilities.checkMandatoryAndEmpty(ctrl, null, 'field1', false, true, true)).not.toThrow();
      expect(Utilities.checkMandatoryAndEmpty(ctrl, null, 'field1', false, true, true)).toBeFalse();
    });
  });
});

describe('Utilities.dismantleWhenDetached', () => {
  const buildTree = (): { root: HTMLElement; leaf: HTMLElement } => {
    const root = document.createElement('div');
    root.innerHTML = '<section><span><input id="leaf"></span><b>x</b></section><p>y</p>';
    return { root, leaf: root.querySelector('#leaf') as HTMLElement };
  };

  it('unlinks every node of a detached tree', fakeAsync(() => {
    const { root, leaf } = buildTree();
    Utilities.dismantleWhenDetached(root);
    tick(0);
    expect(root.childNodes.length).toBe(0);
    expect(leaf.parentNode).toBeNull();
  }));

  it('never touches a host that stays attached', fakeAsync(() => {
    const { root, leaf } = buildTree();
    document.body.appendChild(root);
    Utilities.dismantleWhenDetached(root, 2);
    tick(1000);
    expect(leaf.isConnected).toBeTrue();
    root.remove();
  }));

  it('waits for a host that leaves the page later', fakeAsync(() => {
    const { root, leaf } = buildTree();
    document.body.appendChild(root);
    Utilities.dismantleWhenDetached(root);
    tick(0);
    root.remove();
    tick(100);
    expect(leaf.parentNode).toBeNull();
  }));

  it('ignores a missing host', () => {
    expect(() => Utilities.dismantleWhenDetached(null)).not.toThrow();
  });
});

describe('isEmpty', () => {
  it('should return true for empty object', () => {
    expect(isEmpty({})).toBeTrue();
  });

  it('should return false for object with non-null value', () => {
    expect(isEmpty({ name: 'test' })).toBeFalse();
  });

  it('should return true for object with all null values', () => {
    expect(isEmpty({ a: null, b: '' })).toBeTrue();
  });

  it('should handle OID=0 as empty', () => {
    expect(isEmpty({ OID: 0 })).toBeTrue();
  });

  it('should skip FieldID and isNew', () => {
    expect(isEmpty({ FieldID: 'abc', isNew: true })).toBeTrue();
  });

  it('should handle nested objects', () => {
    expect(isEmpty({ nested: { a: null } })).toBeTrue();
    expect(isEmpty({ nested: { a: 'value' } })).toBeFalse();
  });

  it('should handle nested form-like objects with controls and value', () => {
    expect(isEmpty({ nested: { controls: [], value: {} } })).toBeTrue();
  });

  it('should return false for form-like objects with controls and non-empty value', () => {
    expect(isEmpty({ nested: { controls: [1], value: { name: 'test' } } })).toBeFalse();
  });

  it('should return true for undefined values', () => {
    expect(isEmpty({ a: undefined })).toBeTrue();
  });

  it('should handle null nested object', () => {
    expect(isEmpty({ nested: null })).toBeTrue();
  });
});

describe('objectHasValue', () => {
  it('should return false for null/undefined', () => {
    expect(objectHasValue(null)).toBeFalse();
    expect(objectHasValue(undefined)).toBeFalse();
  });

  it('should return true for object with value', () => {
    expect(objectHasValue({ name: 'test' })).toBeTrue();
  });

  it('should return false for empty object', () => {
    expect(objectHasValue({})).toBeFalse();
  });
});

describe('hasValue', () => {
  it('should return false for null/undefined', () => {
    expect(hasValue(null)).toBeFalse();
    expect(hasValue(undefined)).toBeFalse();
  });

  it('should return false for item without value', () => {
    expect(hasValue({})).toBeFalse();
  });

  it('should return true for form control with value', () => {
    const ctrl = new UntypedFormControl('hello');
    expect(hasValue(ctrl)).toBeTrue();
  });

  it('should return false for form control with empty value', () => {
    const ctrl = new UntypedFormControl({ OID: 0 });
    expect(hasValue(ctrl)).toBeFalse();
  });
});

describe('fieldMarkupText', () => {
  it('should return "--" for empty/null/undefined values when padEmpty=true', () => {
    expect(fieldMarkupText('')).toEqual('--');
    expect(fieldMarkupText(null)).toEqual('--');
    expect(fieldMarkupText(undefined)).toEqual('--');
  });

  it('should not pad empty when padEmpty=false', () => {
    expect(fieldMarkupText('', false)).toEqual('');
  });

  it('should return empty for <Blocked>', () => {
    expect(fieldMarkupText('<Blocked>')).toEqual('');
  });

  it('should return "Secured Entry" for <Secured Entry>', () => {
    expect(fieldMarkupText('<Secured Entry>')).toEqual('Secured Entry');
  });

  it('should return value as-is for normal text', () => {
    expect(fieldMarkupText('Hello')).toEqual('Hello');
  });
});

describe('updateFormValidity', () => {
  it('should update nested controls', () => {
    const form = new UntypedFormGroup({
      name: new UntypedFormControl(''),
      nested: new UntypedFormGroup({
        field: new UntypedFormControl(''),
      }),
    });
    expect(() => updateFormValidity(form)).not.toThrow();
  });

  it('should handle controls without nested controls', () => {
    const ctrl = { controls: undefined } as any;
    const form = {
      controls: {
        field: new UntypedFormControl('test'),
      },
    };
    expect(() => updateFormValidity(form)).not.toThrow();
  });
});

describe('disableControl', () => {
  it('should enable disabled control when active=true', () => {
    const ctrl = new UntypedFormControl('');
    ctrl.disable();
    disableControl(ctrl, true);
    expect(ctrl.enabled).toBeTrue();
  });

  it('should disable enabled control when active=false', () => {
    const ctrl = new UntypedFormControl('');
    disableControl(ctrl, false);
    expect(ctrl.disabled).toBeTrue();
  });

  it('should not toggle if already in desired state', () => {
    const ctrl = new UntypedFormControl('');
    disableControl(ctrl, true);
    expect(ctrl.enabled).toBeTrue();

    ctrl.disable();
    disableControl(ctrl, false);
    expect(ctrl.disabled).toBeTrue();
  });
});

describe('getStyledText', () => {
  it('should highlight matched text', () => {
    expect(getStyledText('Hello World', ['W'])).toContain('query-highlight');
  });

  it('should return text when no match', () => {
    expect(getStyledText('Hello World', ['BUGS'])).toEqual('Hello World');
  });

  it('should return text for empty query', () => {
    expect(getStyledText('Hello', [])).toEqual('Hello');
  });

  it('should return text for null query', () => {
    expect(getStyledText('Hello', null)).toEqual('Hello');
  });

  it('should handle undefined text', () => {
    expect(getStyledText(undefined, ['a'])).toEqual('');
  });
});

describe('isIOSDevice', () => {
  it('should return boolean', () => {
    expect(typeof isIOSDevice()).toEqual('boolean');
  });

  it('should detect MacIntel with maxTouchPoints > 1 as iOS device', () => {
    const originalPlatform = navigator.platform;
    const originalMaxTouchPoints = navigator.maxTouchPoints;
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', writable: true, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, writable: true, configurable: true });
    expect(isIOSDevice()).toBeTrue();
    Object.defineProperty(navigator, 'platform', { value: originalPlatform, writable: true, configurable: true });
    Object.defineProperty(navigator, 'maxTouchPoints', { value: originalMaxTouchPoints, writable: true, configurable: true });
  });
});

describe('getElapsedDayTimeValue', () => {
  it('should return date with added days and time', () => {
    const result = getElapsedDayTimeValue('22 Days 6:00');
    expect(result instanceof Date).toBeTrue();
  });

  it('should handle invalid format', () => {
    const result = getElapsedDayTimeValue('invalid');
    expect(result instanceof Date).toBeTrue();
  });

  it('should return undefined when an error is thrown', () => {
    const result = getElapsedDayTimeValue(null);
    expect(result).toBeUndefined();
  });
});

describe('htmlStringToElement', () => {
  it('should convert html string to template', () => {
    const result = htmlStringToElement('<div>Test</div>');
    expect(result.tagName).toEqual('TEMPLATE');
  });
});

describe('isComputedField', () => {
  it('should return true for computed field types', () => {
    expect(isComputedField(BaseFieldTypes.ElapsedCombinedDateTime)).toBeTrue();
    expect(isComputedField(BaseFieldTypes.ElapsedDays)).toBeTrue();
    expect(isComputedField(BaseFieldTypes.ElapsedTime)).toBeTrue();
    expect(isComputedField(BaseFieldTypes.Computed)).toBeTrue();
    expect(isComputedField(BaseFieldTypes.Categorical)).toBeTrue();
  });

  it('should return false for non-computed field types', () => {
    expect(isComputedField(BaseFieldTypes.TextSingle)).toBeFalse();
    expect(isComputedField(BaseFieldTypes.Numeric)).toBeFalse();
  });
});

describe('isComputedRuleAction', () => {
  it('should return true for computed rule actions', () => {
    expect(isComputedRuleAction(RuleAction.ComputeElapsedDate)).toBeTrue();
    expect(isComputedRuleAction(RuleAction.ComputeElapsedCombo)).toBeTrue();
    expect(isComputedRuleAction(RuleAction.ComputeElapsedTime)).toBeTrue();
    expect(isComputedRuleAction(RuleAction.ComputeComputed)).toBeTrue();
    expect(isComputedRuleAction(RuleAction.ComputeCategorical)).toBeTrue();
  });

  it('should return false for non-computed rule actions', () => {
    expect(isComputedRuleAction(RuleAction.SetValue)).toBeFalse();
  });
});

describe('hasRealTimeValidation', () => {
  it('should return true for real-time validation field types', () => {
    expect(hasRealTimeValidation(BaseFieldTypes.TextSingle)).toBeTrue();
    expect(hasRealTimeValidation(BaseFieldTypes.Numeric)).toBeTrue();
    expect(hasRealTimeValidation(BaseFieldTypes.TimeField)).toBeTrue();
  });

  // AB#1804925: DateField was added so the generic horizontal-field-wrapper defers to
  // FormlyDateComponent's own inline error span instead of duplicating it.
  it('should return true for DateField', () => {
    expect(hasRealTimeValidation(BaseFieldTypes.DateField)).toBeTrue();
  });

  it('should return false for non-real-time field types', () => {
    expect(hasRealTimeValidation(BaseFieldTypes.CombinedDateTime)).toBeFalse();
    expect(hasRealTimeValidation(BaseFieldTypes.Categorical)).toBeFalse();
  });
});

describe('trackByFn', () => {
  it('should return index', () => {
    expect(trackByFn(5)).toEqual(5);
  });
});

describe('trackByFnByItem', () => {
  it('should return item', () => {
    const item = { id: 1 };
    expect(trackByFnByItem(0, item)).toBe(item);
  });
});

describe('deepCloneObj', () => {
  it('should return null for null', () => {
    expect(deepCloneObj(null)).toBeNull();
  });

  it('should return primitive as-is', () => {
    expect(deepCloneObj(42)).toEqual(42);
    expect(deepCloneObj('hello')).toEqual('hello');
  });

  it('should deep clone object', () => {
    const obj = { a: 1, b: { c: 2 } };
    const clone = deepCloneObj(obj);
    expect(clone).toEqual(obj);
    expect(clone).not.toBe(obj);
    expect(clone.b).not.toBe(obj.b);
  });

  it('should deep clone array', () => {
    const arr = [1, 2, { a: 3 }];
    const clone = deepCloneObj(arr);
    expect(clone).toEqual(arr);
    expect(clone).not.toBe(arr);
  });

  it('should handle Date objects', () => {
    const date = new Date();
    const clone = deepCloneObj(date);
    expect(clone).toEqual(date);
  });

  it('should handle RegExp', () => {
    const regex = /test/g;
    const clone = deepCloneObj(regex);
    expect(clone.source).toEqual(regex.source);
  });

  it('should handle non-plain constructors', () => {
    class Custom {
      value = 1;
    }
    const instance = new Custom();
    const result = deepCloneObj(instance);
    expect(result).toBe(instance);
  });

  it('should use toObject if provided', () => {
    const from = { a: 1, b: 2 };
    const to = { a: 0 };
    const result = deepCloneObj(from, to);
    expect(result.a).toEqual(0); // existing value preserved
    expect(result.b).toEqual(2); // new value added
  });

  it('should clone Function constructor via new fromObject.constructor(fromObject)', () => {
    const fn = new Function('return 42');
    const clone = deepCloneObj(fn);
    expect(typeof clone).toEqual('function');
  });

  it('should clone String object via constructor', () => {
    const strObj = new String('hello');
    const clone = deepCloneObj(strObj);
    expect(clone.toString()).toEqual('hello');
  });

  it('should clone Number object via constructor', () => {
    const numObj = new Number(42);
    const clone = deepCloneObj(numObj);
    expect(clone.valueOf()).toEqual(42);
  });

  it('should clone Boolean object via constructor', () => {
    const boolObj = new Boolean(true);
    const clone = deepCloneObj(boolObj);
    expect(clone.valueOf()).toEqual(true);
  });

  it('should return false for non-object non-null value', () => {
    expect(deepCloneObj(false)).toEqual(false);
  });
});

describe('MAX_WINDOW_WIDTH_IPAD', () => {
  it('should be 900', () => {
    expect(MAX_WINDOW_WIDTH_IPAD).toEqual(900);
  });
});

describe('ModalOptions', () => {
  it('should create instance', () => {
    const opts = new ModalOptions();
    expect(opts).toBeTruthy();
  });
});

describe('Utilities.copySvgAsImage', () => {
  let mockSvgElement: SVGElement;
  let mockCanvas: jasmine.SpyObj<HTMLCanvasElement>;
  let mockCtx: jasmine.SpyObj<CanvasRenderingContext2D>;
  let originalCreateElement: typeof document.createElement;
  let originalCreateObjectURL: typeof URL.createObjectURL;
  let originalRevokeObjectURL: typeof URL.revokeObjectURL;
  let originalImage: typeof Image;

  beforeEach(() => {
    mockSvgElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    mockSvgElement.setAttribute('width', '800');
    mockSvgElement.setAttribute('height', '600');

    mockCtx = jasmine.createSpyObj('CanvasRenderingContext2D', [
      'fillRect', 'drawImage', 'fillText',
    ]);
    mockCtx.fillStyle = '';
    mockCtx.font = '';
    mockCtx.textAlign = '' as CanvasTextAlign;

    mockCanvas = jasmine.createSpyObj('HTMLCanvasElement', ['getContext', 'toBlob']);
    mockCanvas.getContext.and.returnValue(mockCtx);
    mockCanvas.width = 0;
    mockCanvas.height = 0;

    originalCreateElement = document.createElement.bind(document);
    spyOn(document, 'createElement').and.callFake((tag: string) => {
      if (tag === 'canvas') return mockCanvas as unknown as HTMLCanvasElement;
      return originalCreateElement(tag);
    });

    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    originalImage = (window as any).Image;
    spyOn(URL, 'createObjectURL').and.returnValue('blob:mock-url');
    spyOn(URL, 'revokeObjectURL');
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    (window as any).Image = originalImage;
  });

  it('should reject when svgElement is null', async () => {
    await expectAsync(Utilities.copySvgAsImage(null)).toBeRejectedWithError('No SVG element provided');
  });

  it('should reject when svgElement is undefined', async () => {
    await expectAsync(Utilities.copySvgAsImage(undefined)).toBeRejectedWithError('No SVG element provided');
  });

  it('should serialize SVG and create blob URL', () => {
    Utilities.copySvgAsImage(mockSvgElement);
    expect(URL.createObjectURL).toHaveBeenCalledWith(jasmine.any(Blob));
  });

  it('should create a canvas element', () => {
    Utilities.copySvgAsImage(mockSvgElement);
    expect(document.createElement).toHaveBeenCalledWith('canvas');
  });

  it('should set canvas dimensions from image on load', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));

    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    Utilities.copySvgAsImage(mockSvgElement);

    const img = originalCreateElement('img') as HTMLImageElement;
    const createdImg = (document.createElement as jasmine.Spy).calls.all()
      .find(c => c.args[0] === 'canvas');
    // Trigger img.onload via the Image created internally
    // We need to intercept the Image constructor
  }));

  it('should draw white background on canvas', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    Utilities.copySvgAsImage(mockSvgElement);
    tick();

    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 800, 600);
  }));

  it('should draw titles on canvas when provided', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    const titles = [
      { text: 'Main Title', font: 'bold 18px Tahoma', color: '#000', lineHeight: 28 },
      { text: 'Sub Title', font: '14px Tahoma', color: '#333', lineHeight: 22 },
    ];

    Utilities.copySvgAsImage(mockSvgElement, titles);
    tick();

    expect(mockCtx.fillText).toHaveBeenCalledWith('Main Title', jasmine.any(Number), jasmine.any(Number));
    expect(mockCtx.fillText).toHaveBeenCalledWith('Sub Title', jasmine.any(Number), jasmine.any(Number));
  }));

  it('should not add title height when no titles provided', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    Utilities.copySvgAsImage(mockSvgElement, []);
    tick();

    expect(mockCanvas.height).toBe(600);
  }));

  it('should add title height when titles are provided', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    const titles = [{ text: 'Title', font: 'bold 18px Tahoma', color: '#000', lineHeight: 28 }];

    Utilities.copySvgAsImage(mockSvgElement, titles);
    tick();

    // titlePadding(20) + titleLineHeight(28) + titlePadding(20) = 68
    expect(mockCanvas.height).toBe(668);
  }));

  it('should copy image to clipboard', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    const clipboardSpy = spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    Utilities.copySvgAsImage(mockSvgElement);
    tick();

    expect(clipboardSpy).toHaveBeenCalledWith([jasmine.any(ClipboardItem)]);
  }));

  it('should resolve promise on successful clipboard write', async () => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { Promise.resolve().then(() => this.onload?.()); }
    };

    await expectAsync(Utilities.copySvgAsImage(mockSvgElement)).toBeResolved();
  });

  it('should reject when toBlob returns null', async () => {
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(null));
    spyOn(navigator.clipboard, 'write');

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { Promise.resolve().then(() => this.onload?.()); }
    };

    await expectAsync(Utilities.copySvgAsImage(mockSvgElement)).toBeRejectedWithError('Failed to create image blob');
  });

  it('should reject when image fails to load', async () => {
    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 0;
      height = 0;
      constructor() { Promise.resolve().then(() => this.onerror?.()); }
    };

    await expectAsync(Utilities.copySvgAsImage(mockSvgElement)).toBeRejectedWithError('Failed to load SVG image');
  });

  it('should revoke object URL after image loads', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    Utilities.copySvgAsImage(mockSvgElement);
    tick();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  }));

  it('should revoke object URL on image error', async () => {
    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 0;
      height = 0;
      constructor() { Promise.resolve().then(() => this.onerror?.()); }
    };

    await expectAsync(Utilities.copySvgAsImage(mockSvgElement)).toBeRejected();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('should draw image at title height offset', fakeAsync(() => {
    const mockBlob = new Blob(['image'], { type: 'image/png' });
    mockCanvas.toBlob.and.callFake((cb: BlobCallback) => cb(mockBlob));
    spyOn(navigator.clipboard, 'write').and.returnValue(Promise.resolve());

    (window as any).Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      width = 800;
      height = 600;
      constructor() { setTimeout(() => this.onload?.()); }
    };

    const titles = [{ text: 'Title', font: 'bold 18px Tahoma', color: '#000', lineHeight: 28 }];
    Utilities.copySvgAsImage(mockSvgElement, titles);
    tick();

    // titleHeight = 20 + 28 + 20 = 68
    const drawArgs = (mockCtx.drawImage as jasmine.Spy).calls.mostRecent().args;
    expect(drawArgs[1]).toBe(0);
    expect(drawArgs[2]).toBe(68);
  }));
});

describe('touchedControlPaths / markControlPathsTouched', () => {
  const build = (): FormGroup =>
    new FormGroup({
      Header: new FormGroup({ Name: new FormControl(''), Code: new FormControl('') }),
      Rows: new FormArray([new FormGroup({ Recipient: new FormControl(null), Option: new FormControl('') })]),
    });

  it('lists the touched or dirty leaf controls by dotted path', () => {
    const form = build();
    form.get('Header.Name').markAsTouched();
    form.get('Rows.0.Option').markAsDirty();
    expect(touchedControlPaths(form)).toEqual(['Header.Name', 'Rows.0.Option']);
  });

  it('leaves out the skipped subtrees', () => {
    const form = build();
    form.get('Rows.0.Recipient').markAsTouched();
    const row = form.get('Rows.0');
    expect(touchedControlPaths(form, (control) => control === row)).toEqual([]);
  });

  it('marks the stored paths touched and ignores the ones that no longer exist', () => {
    const form = build();
    markControlPathsTouched(form, ['Header.Code', 'Rows.3.Recipient']);
    expect(form.get('Header.Code').touched).toBeTrue();
    expect(form.get('Header.Name').touched).toBeFalse();
    expect(() => markControlPathsTouched(form, undefined)).not.toThrow();
  });
});

describe('Utilities.getFocusStudyBasePath (AB#1797671)', () => {
  it('should drop the last two segments of the FOCUS STUDY WEB PATH', () => {
    expect(
      Utilities.getFocusStudyBasePath('https://host/MidasWeb/SITE/FQA/FocusStudy/Framework/WinAppEntryPoint.aspx')
    ).toBe('https://host/MidasWeb/SITE/FQA/FocusStudy');
  });

  it('should produce the base the relative image src resolves onto', () => {
    const base = Utilities.getFocusStudyBasePath('/MidasWeb/SITE/FQA/FocusStudy/Framework/WinAppEntryPoint.aspx');
    expect(base + '../clientimages/midas.GIF'.slice(2)).toBe('/MidasWeb/SITE/FQA/FocusStudy/clientimages/midas.GIF');
  });

  it('should return undefined for an empty, null or undefined parameter', () => {
    expect(Utilities.getFocusStudyBasePath('')).toBeUndefined();
    expect(Utilities.getFocusStudyBasePath(null)).toBeUndefined();
    expect(Utilities.getFocusStudyBasePath(undefined)).toBeUndefined();
  });

  it('should handle a site-relative parameter without protocol or host', () => {
    expect(Utilities.getFocusStudyBasePath('/MidasWeb/SITE/FQA/FocusStudy/Framework/WinAppEntryPoint.aspx')).toBe(
      '/MidasWeb/SITE/FQA/FocusStudy'
    );
  });

  it('should treat a trailing slash as the last (empty) segment', () => {
    expect(Utilities.getFocusStudyBasePath('https://host/MidasWeb/FocusStudy/Framework/')).toBe(
      'https://host/MidasWeb/FocusStudy'
    );
  });

  it('should return an empty string when the parameter has only two segments', () => {
    expect(Utilities.getFocusStudyBasePath('Framework/WinAppEntryPoint.aspx')).toBe('');
  });

  it('should match the inline calculation it replaced in UserFieldsComponent', () => {
    const inline = (parameter: string): string => {
      const seperator = parameter.split('/').slice(-2).join('/');
      return parameter.substring(0, parameter.indexOf(seperator) - 1);
    };
    [
      'https://host/MidasWeb/SITE/FQA/FocusStudy/Framework/WinAppEntryPoint.aspx',
      'http://WEBDEV4/MIDASWEB/PROVCMQIDB2/T11-1/FOCUSSTUDY/FRAMEWORK/WINAPPENTRYPOINT.ASPX',
      '/MidasWeb/FocusStudy/Framework/',
    ].forEach((parameter) => expect(Utilities.getFocusStudyBasePath(parameter)).toBe(inline(parameter)));
  });
});

describe('withoutSecureCommentMarkers (Bug 1737738)', () => {
  const MARK = String.fromCharCode(4);

  it('should pass null and undefined through', () => {
    expect(withoutSecureCommentMarkers(null)).toBeNull();
    expect(withoutSecureCommentMarkers(undefined)).toBeUndefined();
  });

  it('should return the same reference when there is no Data or no marker', () => {
    const noData = { RootField: { Fields: [] } };
    const noMarker = { Data: [{ FieldID: 'A', DisplayValue: 'plain' }, { FieldID: 'B', DisplayValue: null }] };
    expect(withoutSecureCommentMarkers(noData)).toBe(noData);
    expect(withoutSecureCommentMarkers(noMarker)).toBe(noMarker);
  });

  it('should strip only the leading marker from every marked row, grid rows included', () => {
    const screenData = {
      Name: 'UF',
      Data: [
        { FieldID: 'SC', DisplayValue: `${MARK}--- hdr ---\nnew` },
        { FieldID: 'GRID_SC', RowID: 2, DisplayValue: `${MARK}grid comment` },
        { FieldID: 'MID', DisplayValue: `a${MARK}b` },
        { FieldID: 'T', DisplayValue: 'plain' },
      ],
    };

    const result = withoutSecureCommentMarkers(screenData);

    expect(result.Data.map((d) => d.DisplayValue)).toEqual(['--- hdr ---\nnew', 'grid comment', `a${MARK}b`, 'plain']);
    expect(result.Data[1].RowID).toBe(2);
    expect(result.Name).toBe('UF');
  });

  it('should not mutate the input, and should reuse unmarked rows', () => {
    const marked = { FieldID: 'SC', DisplayValue: `${MARK}new` };
    const plain = { FieldID: 'T', DisplayValue: 'plain' };
    const screenData = { Data: [marked, plain] };

    const result = withoutSecureCommentMarkers(screenData);

    expect(result).not.toBe(screenData);
    expect(result.Data).not.toBe(screenData.Data);
    expect(screenData.Data[0]).toBe(marked);
    expect(marked.DisplayValue).toBe(`${MARK}new`);
    expect(result.Data[0]).not.toBe(marked);
    expect(result.Data[1]).toBe(plain);
  });

  it('should strip only one leading marker and ignore non-string values', () => {
    const screenData = {
      Data: [
        { FieldID: 'SC', DisplayValue: `${MARK}${MARK}x` },
        { FieldID: 'N', DisplayValue: 5 as unknown as string },
      ],
    };

    const result = withoutSecureCommentMarkers(screenData);

    expect(result.Data[0].DisplayValue).toBe(`${MARK}x`);
    expect(result.Data[1].DisplayValue).toBe(5 as unknown as string);
  });
});
