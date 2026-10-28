import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, EventEmitter, Input, OnInit, Output, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ELAService } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CancelSignInConfirmComponent } from 'src/cm-app/app/mfa/cancel-sign-in-confirm/cancel-sign-in-confirm.component';
import { isValidEmail } from 'src/cm-services/core/email-validation';

const emailWithTld: ValidatorFn = (ctrl) => (isValidEmail(ctrl.value) ? null : { email: true });

@Component({
  selector: 'cm-mfa-registration',
  standalone: true,
  imports: [CommonModule, CmCoreModule, CancelSignInConfirmComponent],
  templateUrl: './mfa-registration.component.html',
  styleUrl: './mfa-registration.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MfaRegistrationComponent implements OnInit {
  @Input() email = '';
  @Input() userID = '';
  /** true when the email on file was already valid at login — shown read-only */
  @Input() emailLocked = false;
  @Output() saved = new EventEmitter<string>();
  @Output() cancelRequested = new EventEmitter<void>();

  isSaving = signal(false);
  @ViewChild('cancelDialog') cancelDialog: CancelSignInConfirmComponent;

  private elaService = inject(ELAService);
  private destroyRef = inject(DestroyRef);

  constructor(public modalRef: BsModalRef) {}

  emailForm = new FormGroup({
    email: new FormControl('', [Validators.required, emailWithTld]),
  });

  ngOnInit(): void {
    if (this.email) {
      this.emailForm.patchValue({ email: this.email });
      if (this.emailLocked) {
        this.emailForm.get('email')?.disable();
      }
    }
  }

  get emailError(): string {

    const ctrl = this.emailForm.get('email');
    if (ctrl?.invalid) {
      if (ctrl.hasError('required')) return 'Email is required.';
      if (ctrl.hasError('email')) return 'Please enter a valid email address.';
    }
    return '';
  }

  onSave(): void {
    this.emailForm.markAllAsTouched();
    if (this.emailForm.invalid || this.isSaving()) return;
    const email = this.emailForm.getRawValue().email;
    this.isSaving.set(true);
    this.elaService
      .setMFARegistrationStatus({ UserID: this.userID, Email: email })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.saved.emit(email);
        },
        error: () => {
          this.isSaving.set(false);
          this.saved.emit(email);
        },
      });
  }

  onCancel(): void {
    this.cancelDialog.open();
  }

  onCancelConfirmed(): void {
    this.cancelRequested.emit();
  }

  onEmailBlur(): void {
    this.emailForm.get('email')?.markAsTouched();
  }
}
