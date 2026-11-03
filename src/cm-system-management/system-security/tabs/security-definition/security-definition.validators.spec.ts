import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';

import {
  SECURITY_DEFINITION_CONTROLS,
  SECURITY_DEFINITION_GROUP_ERRORS,
  securityDefinitionGroupValidators,
} from './security-definition.validators';

/**
 * Tab 1's four cross-field rules, against legacy `SecurityDefn.vb AllControlsValidated()` (:380-437).
 *
 * The messages are asserted **verbatim**, not by error key alone: the whole point of carrying them over
 * is that the user reads the same sentence the desktop client showed, and a paraphrase would pass a
 * key-only assertion.
 */
describe('securityDefinitionGroupValidators', () => {
  const c = SECURITY_DEFINITION_CONTROLS;
  let fb: UntypedFormBuilder;

  /** A group with every numeric at a value that violates nothing, then overridden per test. */
  const groupWith = (overrides: Record<string, string>): UntypedFormGroup =>
    fb.group(
      {
        [c.minNumberChars]: ['0'],
        [c.maxNumberChars]: ['10'],
        [c.daysUntilPasswordCanChange]: ['0'],
        [c.daysUntilPasswordExpires]: ['-1'],
        [c.numberPasswordsInHistory]: ['0'],
        [c.numberGraceLogins]: ['0'],
        [c.numberPasswordAttempts]: ['0'],
        ...Object.fromEntries(Object.entries(overrides).map(([key, value]) => [key, [value]])),
      },
      { validators: securityDefinitionGroupValidators() }
    );

  beforeEach(() => {
    fb = new UntypedFormBuilder();
  });

  it('passes with a legal set of values', () => {
    expect(groupWith({}).errors).toBeNull();
  });

  describe('V1 — minimum vs maximum characters', () => {
    it('fails with the legacy message when minimum exceeds maximum', () => {
      const errors = groupWith({ [c.minNumberChars]: '9', [c.maxNumberChars]: '8' }).errors;

      expect(errors?.minMaxChars).toBe(
        'Minimum number of characters must be between 0 and the Maximum number of characters.'
      );
    });

    it('allows minimum equal to maximum — legacy compares with >, not >=', () => {
      expect(groupWith({ [c.minNumberChars]: '8', [c.maxNumberChars]: '8' }).errors).toBeNull();
    });

    it('never compares when minimum is 0, matching legacy\'s "If Val(txtMinChar.Text) > 0" guard', () => {
      expect(groupWith({ [c.minNumberChars]: '0', [c.maxNumberChars]: '0' }).errors).toBeNull();
    });

    it('focuses the minimum-characters field', () => {
      expect(SECURITY_DEFINITION_GROUP_ERRORS.minMaxChars).toBe(c.minNumberChars);
    });
  });

  describe("V2' — days until password expires", () => {
    const message =
      'Days until password expires must be set to -1 if you don\'t want the password to expire, ' +
      'or else to a number equal to or greater than the days until a password can change.';

    it('accepts the -1 sentinel regardless of days-until-can-change', () => {
      expect(groupWith({ [c.daysUntilPasswordExpires]: '-1', [c.daysUntilPasswordCanChange]: '30' }).errors).toBeNull();
    });

    it('rejects 0 when can-change is positive — legacy V2 cross-field message fires first', () => {
      expect(groupWith({ [c.daysUntilPasswordExpires]: '0', [c.daysUntilPasswordCanChange]: '30' }).errors?.daysUntilExpires).toBe(message);
    });

    it('rejects 0 when can-change is also 0 — zero-specific message', () => {
      const zeroMessage =
        "Zero is not a valid value for 'Days until password expires'. " +
        'Choose a positive number of days (or -1 if you want all passwords to NEVER expire.)';
      expect(groupWith({ [c.daysUntilPasswordExpires]: '0', [c.daysUntilPasswordCanChange]: '0' }).errors?.daysUntilExpires).toBe(zeroMessage);
    });

    it('fails with the legacy message when expires is below can-change', () => {
      const errors = groupWith({ [c.daysUntilPasswordExpires]: '10', [c.daysUntilPasswordCanChange]: '30' }).errors;

      expect(errors?.daysUntilExpires).toBe(message);
    });

    it('allows expires equal to can-change — the message itself says "equal to or greater than"', () => {
      expect(groupWith({ [c.daysUntilPasswordExpires]: '30', [c.daysUntilPasswordCanChange]: '30' }).errors).toBeNull();
    });

    it('fails for any negative value other than the -1 sentinel', () => {
      expect(groupWith({ [c.daysUntilPasswordExpires]: '-2' }).errors?.daysUntilExpires).toBe(message);
    });
  });

  describe('V4 — number of password attempts', () => {
    it('fails above 99 with the legacy message and its legacy field name', () => {
      expect(groupWith({ [c.numberPasswordAttempts]: '100' }).errors?.passwordAttemptsRange).toBe(
        'Number of Password Attempts must be between 0 and 99.'
      );
    });

    it('accepts both ends of the range', () => {
      expect(groupWith({ [c.numberPasswordAttempts]: '0' }).errors).toBeNull();
      expect(groupWith({ [c.numberPasswordAttempts]: '99' }).errors).toBeNull();
    });
  });

  describe('V5 — passwords in history', () => {
    it('fails above 25 with the legacy message', () => {
      expect(groupWith({ [c.numberPasswordsInHistory]: '26' }).errors?.passwordHistoryRange).toBe(
        'Maximum number of passwords in history must be between 0 and 25.'
      );
    });

    it('accepts both ends of the range', () => {
      expect(groupWith({ [c.numberPasswordsInHistory]: '0' }).errors).toBeNull();
      expect(groupWith({ [c.numberPasswordsInHistory]: '25' }).errors).toBeNull();
    });
  });

  describe('non-numeric and empty values', () => {
    it('stays silent on empty values so `required` is the only message shown', () => {
      expect(groupWith({ [c.minNumberChars]: '', [c.maxNumberChars]: '' }).errors).toBeNull();
    });

    it('stays silent on non-numeric text so the integer validator is the only message shown', () => {
      expect(groupWith({ [c.numberPasswordAttempts]: 'abc' }).errors).toBeNull();
    });
  });

  it('reports two rules at once without either message overwriting the other', () => {
    const errors = groupWith({
      [c.minNumberChars]: '9',
      [c.maxNumberChars]: '8',
      [c.numberPasswordsInHistory]: '26',
    }).errors;

    expect(errors?.minMaxChars).toContain('Minimum number of characters');
    expect(errors?.passwordHistoryRange).toContain('passwords in history');
  });
});
