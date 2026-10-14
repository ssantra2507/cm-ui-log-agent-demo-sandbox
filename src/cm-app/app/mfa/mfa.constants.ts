/** How long an MFA verification code stays valid. Change here to update every MFA screen. */
export const MFA_CODE_VALIDITY_MINUTES = 3;

/** Same validity window expressed in seconds (used by the countdown timers). */
export const MFA_CODE_EXPIRY_SECONDS = MFA_CODE_VALIDITY_MINUTES * 60;
