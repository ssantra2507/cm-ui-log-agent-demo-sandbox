import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, signal } from '@angular/core';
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
export class PasswordEntryModalComponent implements OnInit, OnDestroy {
  readonly testIds = PasswordEntryModalTestIds;

  // ---- initialState
  title = 'Password Entry';
  prompt = '';
  errorText = '';
  /** Setting a new password (Encrypt): asks it twice and blocks OK until both match. */
  confirm = false;
  /**
   * Opts OUT of this component's own close-on-OK: `entered` still fires on every submit, but the modal stays
   * open until the caller explicitly calls `close()` (success) or `showError()` (another attempt) —
   * for a caller whose check is itself async (a server round trip, say) and so cannot answer before `ok()`
   * returns. Without this, verifying wrong closed the whole dialog and reopened a fresh one just to show
   * the same error, a visible close/reopen flicker for what the user experiences as one continuous attempt.
   * Defaults to false so every existing caller (which already expects an immediate close per `ok()`) is
   * unaffected.
   */
  verifyBeforeClose = false;

  readonly entered = new EventEmitter<string>();

  readonly password = new FormControl<string>('', { nonNullable: true, validators: [Validators.required] });
  readonly confirmPassword = new FormControl<string>('', { nonNullable: true });
  readonly submitted = signal(false);
  readonly showRequired = computed(() => this.submitted() && this.blank());
  readonly showMismatch = computed(() => this.submitted() && !this.blank() && this.mismatch());
  /**
   * What the template actually renders for `errorText`. Kept as its own signal, seeded from `errorText` in
   * `ngOnInit`, so a `verifyBeforeClose` caller can update it post-construction (`showError`) and have the
   * `OnPush` template react — mutating the plain `errorText` initialState property again later would not.
   */
  readonly displayError = signal('');
  private readonly blank = signal(true);
  private readonly mismatch = signal(false);

  constructor(public bsModalRef: BsModalRef) {
    this.password.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.blank.set(!value));
    merge(this.password.valueChanges, this.confirmPassword.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.mismatch.set(this.password.value !== this.confirmPassword.value));
  }

  ngOnInit(): void {
    this.displayError.set(this.errorText);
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
    if (this.verifyBeforeClose) {
      this.displayError.set('');
      this.entered.emit(this.password.value);
      return;
    }
    this.entered.emit(this.password.value);
    this.bsModalRef.hide();
  }

  /**
   * For a `verifyBeforeClose` caller only, after its check comes back negative: shows the error INLINE,
   * still in the same open dialog, and clears the field for the next attempt — no close, no new instance.
   */
  showError(text: string): void {
    this.displayError.set(text);
    this.submitted.set(false);
    this.password.setValue('');
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
