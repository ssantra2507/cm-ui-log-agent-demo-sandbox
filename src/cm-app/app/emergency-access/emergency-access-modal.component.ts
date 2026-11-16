import { HttpErrorResponse } from '@angular/common/http';
import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { Observable, Subscription } from 'rxjs';
import { AccessLogAction } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService, AuthenticationService } from 'src/cm-services/public-api';
import { MenuService } from 'src/cm-services/core/menu.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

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
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ReactiveFormsModule, CmCoreModule],
  providers: [CMValidators],
  templateUrl: './emergency-access-modal.component.html',
  styleUrls: ['./emergency-access-modal.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EmergencyAccessModalComponent implements OnInit, AfterViewInit, OnDestroy {
  /** `initialState`: whether this instance activates or ends Emergency Access. */
  mode: EmergencyAccessModalMode = 'activate';

  /** `initialState`: set by the opener when at least one pill is already open (AB#1778217) — the
   * Activate/End form itself is hidden and a "close your forms first" notice shows instead. */
  blocked = false;

  /** Read by the opener after `onHidden`. */
  saved = false;

  @ViewChild('reasonField', { read: ElementRef }) reasonFieldRef?: ElementRef;

  readonly modalRef = inject(BsModalRef);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly helpService = inject(HelpService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly menuService = inject(MenuService);
  private readonly cmValidators = inject(CMValidators);
  private readonly cdr = inject(ChangeDetectorRef);

  private valueChangesSubscription?: Subscription;
  private nativeInputListener?: () => void;
  private nativeInputDebounceTimer?: ReturnType<typeof setTimeout>;

  readonly form = new FormGroup({
    Reason: new FormControl<string>('', { nonNullable: true, updateOn: 'change' }),
  });

  get isActivate(): boolean {
    return this.mode === 'activate';
  }

  /** Whether the OK button should be disabled (mirrors Change Password's NoCanSave pattern).
   * Checks both emptiness AND form validity (to catch invalid IRIS Cache characters). */
  get isOkDisabled(): boolean {
    if (!this.isActivate) {
      return false;
    }
    const reasonValue = this.form.controls.Reason.value?.trim() ?? '';
    return reasonValue === '' || this.form.controls.Reason.invalid;
  }

  ngOnInit(): void {
    if (this.isActivate) {
      this.form.controls.Reason.setValidators([
        Validators.required,
        this.cmValidators.noInvalidCacheCharacters()
      ]);
      this.form.controls.Reason.updateValueAndValidity();

      // Subscribe to value changes to trigger change detection on every keystroke,
      // since cm-comment might only propagate changes on blur by default.
      this.valueChangesSubscription = this.form.controls.Reason.valueChanges.subscribe(() => {
        this.cdr.markForCheck();
      });
    }
  }

  ngAfterViewInit(): void {
    if (this.isActivate && this.reasonFieldRef) {
      // Get the native textarea element inside the cm-comment component
      const textarea = this.reasonFieldRef.nativeElement.querySelector('textarea');
      if (textarea) {
        // Listen to native 'input' events to trigger immediate validation.
        // Debounced so a long field doesn't re-run the full setValue/validity pass on every keystroke.
        this.nativeInputListener = () => {
          clearTimeout(this.nativeInputDebounceTimer);
          this.nativeInputDebounceTimer = setTimeout(() => {
            const currentValue = textarea.value;
            if (this.form.controls.Reason.value !== currentValue) {
              this.form.controls.Reason.setValue(currentValue);
              this.form.controls.Reason.updateValueAndValidity();
              this.cdr.detectChanges();
            }
          }, 150);
        };
        textarea.addEventListener('input', this.nativeInputListener);
      }
    }
  }

  ngOnDestroy(): void {
    this.valueChangesSubscription?.unsubscribe();
    clearTimeout(this.nativeInputDebounceTimer);

    // Clean up the native event listener
    if (this.nativeInputListener && this.reasonFieldRef) {
      const textarea = this.reasonFieldRef.nativeElement.querySelector('textarea');
      if (textarea) {
        textarea.removeEventListener('input', this.nativeInputListener);
      }
    }
  }

  /** Handles input events from the Reason field to trigger immediate validation and button state updates. */
  onReasonInput(): void {
    // Force validation to run immediately on every keystroke
    this.form.controls.Reason.updateValueAndValidity();
    this.cdr.markForCheck();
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
    this.logEmergencyAccessChange(reason).subscribe((accessLogID) => {
      // System Management pattern: store the AccessLogID on activation so ending can update the same
      // entry's Date/Time Ended field (piece 17 in ^MPLOG), rather than creating a separate exit log.
      if (this.isActivate && accessLogID) {
        sessionStorage.setItem('EmergencyAccessLogID', accessLogID.toString());
      }

      const call = this.isActivate
        ? this.authenticationService.activateEmergencyAccess(reason)
        : this.authenticationService.endEmergencyAccess();

      call.subscribe({
        next: (authResult) => {
          this.authenticationService.applyEmergencyAccessResult(authResult, this.isActivate);

          // Clear the stored AccessLogID after successfully ending EA
          if (!this.isActivate) {
            sessionStorage.removeItem('EmergencyAccessLogID');
          }

          // Refresh menus to reflect new security permissions without full page reload.
          // The new AuthResult.User contains updated AuthFunctions from the re-login with
          // emerAccessActivate=true/false. securityFilterMenus() rebuilds the filtered menu arrays
          // based on those updated functions, then menuUpdated$.next() notifies HeaderComponent to
          // refresh its displayed mega-menus — mirroring legacy's ReInitUser() → UserInitAfterLogin()
          // that rebuilds menus after activation/end, but without closing open pills or losing state.
          this.menuService.securityFilterMenus();
          this.menuService.menuUpdated$.next();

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
   * System Management pattern: on Activate, creates a new entry (`EntryLog = true`, `OID = 0`).
   * On End, updates the existing entry's Date/Time Ended field by passing the stored AccessLogID
   * as `OID` with `EntryLog = false` — IRIS updates piece 17 of the original entry instead of
   * creating a separate exit log (mmAccessLog.MAC line 46: `S MPLOGLfn=obj.OID`).
   */
  private logEmergencyAccessChange(reason: string): Observable<number> {
    const accessLog = GetDefaultAccessLog();
    accessLog.Action = AccessLogAction.Access;
    accessLog.EmerAccessActivateorEnd = this.isActivate;
    accessLog.EmergencyAccessReason = this.isActivate ? reason : '';
    accessLog.EntryLog = this.isActivate;

    // When ending EA, retrieve the stored AccessLogID and pass it as OID so IRIS updates
    // the original entry instead of creating a new exit log (System Management pattern).
    if (!this.isActivate) {
      const storedID = sessionStorage.getItem('EmergencyAccessLogID');
      if (storedID) {
        accessLog.OID = parseInt(storedID, 10);
      }
    }

    return this.accessLogService.addAuditLog(accessLog);
  }
}