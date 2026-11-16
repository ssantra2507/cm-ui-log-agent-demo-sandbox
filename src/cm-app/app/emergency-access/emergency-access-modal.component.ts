import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Observable, tap } from 'rxjs';
import { AccessLogAction } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** AB#1778958: session-storage key of the Emergency Access activation row's ^MPLOG id (closed by End). */
const EMERGENCY_ACCESS_LOG_ID_KEY = 'EmergencyAccessLogID';

export type EmergencyAccessModalMode = 'activate' | 'end';

/**
 * Legacy `Tools` > "Activate Emergency Access" / "End Emergency Access" (`MainMDIForm`), relocated to the
 * Angular Account settings modal since there is no global Tools menu equivalent (AB#1778217). Activate shows
 * legacy's WARNING banner and a mandatory free-text Reason; End is a plain confirm, matching the two legacy
 * dialogs exactly. Opened through `BsModalService` with `initialState`; on OK, `saved` is true and the opener
 * (`SettingsComponent`) flips its own tertiary-button label.
 */
@Component({
  selector: 'cm-emergency-access-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, CmCoreModule],
  templateUrl: './emergency-access-modal.component.html',
  styleUrls: ['./emergency-access-modal.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EmergencyAccessModalComponent implements OnInit {
  /** `initialState`: whether this instance activates or ends Emergency Access. */
  mode: EmergencyAccessModalMode = 'activate';

  /** `initialState`: set by the opener when at least one pill is already open (AB#1778217) — the
   * Activate/End form itself is hidden and a "close your forms first" notice shows instead. */
  blocked = false;

  /** Read by the opener after `onHidden`. */
  saved = false;

  readonly modalRef = inject(BsModalRef);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly helpService = inject(HelpService);
  private readonly toastService = inject(ToastNotificationService);

  readonly form = new FormGroup({
    Reason: new FormControl<string>('', { nonNullable: true }),
  });

  get isActivate(): boolean {
    return this.mode === 'activate';
  }

  ngOnInit(): void {
    if (this.isActivate) {
      this.form.controls.Reason.setValidators(Validators.required);
      this.form.controls.Reason.updateValueAndValidity();
    }
  }

  onOk(): void {
    if (this.isActivate && this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const reason = this.form.controls.Reason.value ?? '';

    // Legacy's trace orders this as AccessLog -> EmergencyAccessActivate/End -> UserLogin (re-login,
    // mints a new SessionID) — reproduced here in the same order, rather than firing the audit log after
    // the activation call, so a failed/aborted activation never logs an activation that didn't happen.
    this.logEmergencyAccessChange(reason).subscribe(() => {
      const call = this.isActivate
        ? this.authenticationService.activateEmergencyAccess(reason)
        : this.authenticationService.endEmergencyAccess();

      call.subscribe({
        next: (authResult) => {
          this.authenticationService.applyEmergencyAccessResult(authResult, this.isActivate);
          this.toastService.genericToast(
            this.isActivate ? 'Emergency Access activated' : 'Emergency Access ended',
            '',
            'success'
          );
          this.saved = true;
          this.modalRef.hide();
        },
        // Legacy's `ireturn = 0` branch (`EmergencyAccess.vb:257-260`/`287-291`) shows the failure and keeps
        // the form open rather than closing it — reproduced here by not hiding the modal on error.
        error: (err: HttpErrorResponse) => {
          this.toastService.genericToast(
            err.error?.Error ?? `Problem ${this.isActivate ? 'activating' : 'ending'} Emergency Access.  Please try again.`,
            '',
            'error'
          );
        },
      });
    });
  }

  onClose(): void {
    this.saved = false;
    this.modalRef.hide();
  }

  onHelp(): void {
    this.helpService?.loadHelpDocument('');
  }

  /** Audit the activation/end — legacy's "Activation will be logged" warning text (AB#1778217).
   * `EntryLog` matches legacy's trace exactly: `true` on Activate (a new access-log entry), `false` on End
   * (closing it out) — the same convention `AccessLogService`'s own `getAddAccessLog`/`getCloseAccessLog`
   * helpers use elsewhere in this codebase.
   */
  private logEmergencyAccessChange(reason: string): Observable<number> {
    const accessLog = GetDefaultAccessLog();
    accessLog.Action = AccessLogAction.Access;
    accessLog.EmerAccessActivateorEnd = this.isActivate;
    accessLog.EmergencyAccessReason = this.isActivate ? reason : '';
    accessLog.EntryLog = this.isActivate;
    // AB#1778958: End closes the Activate row - its ^MPLOG id, kept from the Activate post (legacy keeps it the same
    // way, EmergencyAccess.vb). With OID 0 the End closed nothing and the activation row kept a blank Time Out.
    if (!this.isActivate) {
      accessLog.OID = Number(sessionStorage.getItem(EMERGENCY_ACCESS_LOG_ID_KEY)) || 0;
    }
    return this.accessLogService.addAuditLog(accessLog).pipe(
      tap((logID: number) => {
        if (this.isActivate && logID > 0) {
          sessionStorage.setItem(EMERGENCY_ACCESS_LOG_ID_KEY, String(logID));
        } else if (!this.isActivate) {
          sessionStorage.removeItem(EMERGENCY_ACCESS_LOG_ID_KEY);
        }
      })
    );
  }
}
