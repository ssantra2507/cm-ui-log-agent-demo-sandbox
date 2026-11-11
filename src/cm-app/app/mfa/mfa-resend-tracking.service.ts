import { Injectable, signal, computed } from '@angular/core';

/** Tracks resend-code attempts across all MFA dialogs for the current sign-in session.
 * Shared as a root singleton so the count is cumulative regardless of which dialog is open.
 * Call reset() when the sign-in flow ends (success, cancel, or delivery-method change). */
@Injectable({ providedIn: 'root' })
export class MfaResendTrackingService {
  static readonly MAX_RESEND_ATTEMPTS = 5;

  private readonly _resendCount = signal(0);

  readonly resendCount = this._resendCount.asReadonly();
  readonly canResend = computed(
    () => this._resendCount() < MfaResendTrackingService.MAX_RESEND_ATTEMPTS
  );

  increment(): void {
    this._resendCount.update(n => n + 1);
  }

  reset(): void {
    this._resendCount.set(0);
  }
}
