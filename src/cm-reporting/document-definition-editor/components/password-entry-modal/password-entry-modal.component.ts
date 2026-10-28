import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { merge } from 'rxjs';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { PasswordEntryModalTestIds } from './password-entry-modal.testids';

/** Password Entry — legacy `GlobalUtilities.PassWordInput(…, "Password Entry")` (`MWord.vb:2372-2392`, `ReporTrack.vb:7435-7457`). */
@Component({
  selector: 'cm-app-dde-password-entry-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './password-entry-modal.component.html',
  styleUrl: './password-entry-modal.component.scss',
})
export class PasswordEntryModalComponent implements OnDestroy {
  readonly testIds = PasswordEntryModalTestIds;

  // ---- initialState
  title = 'Password Entry';
  prompt = '';
  errorText = '';
  /** Setting a new password (Encrypt): asks it twice and blocks OK until both match. */
  confirm = false;

  readonly entered = new EventEmitter<string>();

  readonly password = new FormControl<string>('', { nonNullable: true, validators: [Validators.required] });
  readonly confirmPassword = new FormControl<string>('', { nonNullable: true });
  readonly submitted = signal(false);
  readonly showRequired = computed(() => this.submitted() && this.blank());
  readonly showMismatch = computed(() => this.submitted() && !this.blank() && this.mismatch());
  private readonly blank = signal(true);
  private readonly mismatch = signal(false);

  constructor(public bsModalRef: BsModalRef) {
    this.password.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.blank.set(!value));
    merge(this.password.valueChanges, this.confirmPassword.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.mismatch.set(this.password.value !== this.confirmPassword.value));
  }

  ngOnDestroy(): void {
    this.entered.complete();
  }

  /** The prompt split on line breaks (legacy `vbCrLf`). */
  promptLines(): string[] {
    return (this.prompt ?? '').split(/\r?\n/);
  }

  ok(): void {
    this.submitted.set(true);
    if (!this.password.value || (this.confirm && this.password.value !== this.confirmPassword.value)) {
      return;
    }
    this.entered.emit(this.password.value);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
