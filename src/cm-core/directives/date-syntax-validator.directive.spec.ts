import { DateSyntaxValidatorDirective } from './date-syntax-validator.directive';
import { CMValidators } from '../classes/validators';

describe('DateSyntaxValidatorDirective', () => {
  let directive: DateSyntaxValidatorDirective;

  beforeEach(() => {
    directive = new DateSyntaxValidatorDirective();
  });

  it('should create the directive', () => {
    expect(directive).toBeTruthy();
  });

  it('should have a customValidators instance of CMValidators', () => {
    expect(directive.customValidators).toBeInstanceOf(CMValidators);
  });

  it('should have a validate function assigned from dateSyntaxValidator', () => {
    expect(directive.validate).toBeDefined();
    expect(typeof directive.validate).toBe('function');
  });

  it('validate should return null for a valid date', () => {
    const control = { value: '01/01/2020' } as any;
    const result = directive.validate(control);
    expect(result).toBeNull();
  });

  it('validate should return error for an invalid date string', () => {
    const control = { value: 'not-a-date' } as any;
    const result = directive.validate(control);
    expect(result).toBeTruthy();
  });

  it('validate should return null for empty value', () => {
    const control = { value: '' } as any;
    const result = directive.validate(control);
    expect(result).toBeNull();
  });

  it('validate should return null for null value', () => {
    const control = { value: null } as any;
    const result = directive.validate(control);
    expect(result).toBeNull();
  });
});
