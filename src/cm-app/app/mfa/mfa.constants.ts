/** How long an MFA verification code stays valid. Change here to update every MFA screen. */
export const MFA_CODE_VALIDITY_MINUTES = 3;

/** Same validity window expressed in seconds (used by the countdown timers). */
export const MFA_CODE_EXPIRY_SECONDS = MFA_CODE_VALIDITY_MINUTES * 60;

/** How many days a device is remembered after "Don't ask for a code again" is ticked. */
export const MFA_REMEMBER_DEVICE_DAYS = 30;
