import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Group-level cross-field validators for tab 1 (Security Definition), reproducing legacy
 * `SecurityDefn.vb AllControlsValidated()` (:380-437).
 *
 * Group-level rather than control-level because each rule reads two controls
 * (`common-validator-pattern.md`), but each is keyed so it can be surfaced against the one field
 * legacy focuses — V1 → Minimum number of characters, V2′ → Days until password expires,
 * V4 → Number of password attempts, V5 → Number of passwords in history.
 *
 * **Each error key carries its own message as the error *value*** — `{ minMaxChars: '<text>' }` — not
 * as a shared `message` sibling key. Angular merges every group validator's result into one `errors`
 * object, so a sibling `message` key would be overwritten when two rules fail at once and both fields
 * would then display the same wrong sentence. `Utilities.validationError()` has no `message` handling
 * of its own and does not know these keys, so the component's own `errorText()` /
 * `groupErrorText()` helpers resolve the text; that keeps the verbatim legacy wording in one place
 * and out of the shared utility.
 *
 * Control-level `required` deliberately carries no message either: `Utilities.hasError`
 * short-circuits to `true` as soon as a control has more than one error key, so a message-bearing
 * `required` would leak errors before the user ever pressed Save. The verbatim mandatory sentence is
 * resolved in `errorText()` too.
 *
 * Two rules legacy has that are **deliberately not implemented**: V3 (the outright refusal to save
 * `0` in *Days until password expires*) is dropped per divergence D-24 — `0` is a valid sentinel in
 * the target and the field carries hint text explaining both sentinels — and the shipped manual's
 * three stricter rules (min strictly `<` max, can-change strictly `<` expires, history must be
 * positive) are not implemented either, because legacy allows equality in the first two and V2′'s own
 * verbatim message says *"equal to or greater than"*.
 */

/** Control names on tab 1's form group. Exported so component, validators and tests agree on one set. */
export const SECURITY_DEFINITION_CONTROLS = {
  minNumberChars: 'MinNumberChars',
  maxNumberChars: 'MaxNumberChars',
  daysUntilPasswordCanChange: 'DaysUntilPasswordCanChange',
  daysUntilPasswordExpires: 'DaysUntilPasswordExpires',
  numberPasswordsInHistory: 'NumberPasswordsInHistory',
  numberGraceLogins: 'NumberGraceLogins',
  numberPasswordAttempts: 'NumberPasswordAttempts',
  requireComplexPasswords: 'RequireComplexPasswords',
  displayDateLastSuccessfulLogin: 'DisplayDateLastSuccessfulLogin',
} as const;

/** Group-error keys, each mapped to the control legacy focuses when the rule fails. */
export const SECURITY_DEFINITION_GROUP_ERRORS = {
  /** V1 — legacy focuses `txtMinChar`. */
  minMaxChars: SECURITY_DEFINITION_CONTROLS.minNumberChars,
  /** V2′ — legacy focuses `txtDaysUntilExpire`. */
  daysUntilExpires: SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires,
  /** V4 — legacy focuses `txtPasswordAttempts`. */
  passwordAttemptsRange: SECURITY_DEFINITION_CONTROLS.numberPasswordAttempts,
  /** V5 — legacy focuses `txtPasswordHistory`. */
  passwordHistoryRange: SECURITY_DEFINITION_CONTROLS.numberPasswordsInHistory,
} as const;

/**
 * Reads a control as a number without letting `0` or `'0'` collapse into "no value". `0` and `-1` are
 * both meaningful sentinels on this form, so a falsy check anywhere in this path would be a defect.
 * Returns `null` only for genuinely absent values (`null`, `undefined`, `''`) or non-numeric text —
 * the latter is already reported by the control's own integer validator, and a cross-field rule must
 * not pile a second, misleading message on top of it.
 */
const toNumber = (control: AbstractControl | null): number | null => {
  const raw = control?.value;
  if (raw === null || raw === undefined || `${raw}`.trim() === '') {
    return null;
  }
  const value = Number(`${raw}`.trim());
  return Number.isInteger(value) ? value : null;
};

/**
 * **V1** — legacy `:388-393`. Guarded on *Minimum* > 0 exactly as legacy is (`If Val(txtMinChar.Text)
 * > 0`), so a minimum of `0` is never compared against the maximum.
 */
export const minMaxCharsValidator = (): ValidatorFn => {
  return (group: AbstractControl): ValidationErrors | null => {
    const min = toNumber(group.get(SECURITY_DEFINITION_CONTROLS.minNumberChars));
    const max = toNumber(group.get(SECURITY_DEFINITION_CONTROLS.maxNumberChars));

    if (min === null || max === null || min <= 0) {
      return null;
    }

    return min <= max
      ? null
      : {
          minMaxChars: 'Minimum number of characters must be between 0 and the Maximum number of characters.',
        };
  };
};

/**
 * **V2′** — legacy `:404-418`, minus the zero refusal (D-24).
 *
 * `-1` (never expires) and `0` (all stored passwords expire at end of day) are both exempt sentinels.
 * Any other value must be non-negative **and** at least *Days until password can change* — "equal to
 * or greater than", per legacy's own message text.
 */
export const daysUntilExpiresValidator = (): ValidatorFn => {
  return (group: AbstractControl): ValidationErrors | null => {
    const expires = toNumber(group.get(SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires));
    const canChange = toNumber(group.get(SECURITY_DEFINITION_CONTROLS.daysUntilPasswordCanChange));

    // Both sentinels are always acceptable, regardless of the can-change value.
    if (expires === null || expires === -1 || expires === 0) {
      return null;
    }

    if (expires > 0 && (canChange === null || expires >= canChange)) {
      return null;
    }

    return {
      daysUntilExpires:
        'Days until password expires must be set to -1 if you don\'t want the password to expire, ' +
        'or else to a number equal to or greater than the days until a password can change.',
    };
  };
};

/**
 * **V4** — legacy `:420-425`. Range only; the message names the *legacy* field label
 * ("Number of Password Attempts") because the text is carried over verbatim even though the target
 * relabels the field to *Number of login failures allowed* (divergence D-23).
 */
export const passwordAttemptsRangeValidator = (): ValidatorFn => {
  return (group: AbstractControl): ValidationErrors | null => {
    const attempts = toNumber(group.get(SECURITY_DEFINITION_CONTROLS.numberPasswordAttempts));

    if (attempts === null || (attempts >= 0 && attempts <= 99)) {
      return null;
    }

    return {
      passwordAttemptsRange: 'Number of Password Attempts must be between 0 and 99.',
    };
  };
};

/** **V5** — legacy `:427-432`. */
export const passwordHistoryRangeValidator = (): ValidatorFn => {
  return (group: AbstractControl): ValidationErrors | null => {
    const history = toNumber(group.get(SECURITY_DEFINITION_CONTROLS.numberPasswordsInHistory));

    if (history === null || (history >= 0 && history <= 25)) {
      return null;
    }

    return {
      passwordHistoryRange: 'Maximum number of passwords in history must be between 0 and 25.',
    };
  };
};

/** All four group rules, in the order legacy evaluates them. */
export const securityDefinitionGroupValidators = (): ValidatorFn[] => [
  minMaxCharsValidator(),
  daysUntilExpiresValidator(),
  passwordAttemptsRangeValidator(),
  passwordHistoryRangeValidator(),
];
