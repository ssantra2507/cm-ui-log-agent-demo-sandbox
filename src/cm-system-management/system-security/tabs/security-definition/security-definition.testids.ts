/**
 * Test ids for the Security Definition tab. Colocated typed constants per
 * `engg-test-ids/angular-test-ids-index.md`: the component and any page object import the same
 * object, so a rename breaks the TypeScript build in both places instead of drifting silently.
 */
export const SecurityDefinitionTestIds = {
  form: 'security-definition-form',
  minNumberChars: 'security-definition-min-number-chars',
  maxNumberChars: 'security-definition-max-number-chars',
  daysUntilPasswordCanChange: 'security-definition-days-until-password-can-change',
  daysUntilPasswordExpires: 'security-definition-days-until-password-expires',
  daysUntilPasswordExpiresHint: 'security-definition-days-until-password-expires-hint',
  numberPasswordsInHistory: 'security-definition-number-passwords-in-history',
  numberGraceLogins: 'security-definition-number-grace-logins',
  numberPasswordAttempts: 'security-definition-number-password-attempts',
  requireComplexPasswords: 'security-definition-require-complex-passwords',
  displayDateLastSuccessfulLogin: 'security-definition-display-date-last-successful-login',
} as const;
