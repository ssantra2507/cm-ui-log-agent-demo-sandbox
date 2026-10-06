import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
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

  readonly entered = new EventEmitter<string>();

  readonly password = new FormControl<string>('', { nonNullable: true, validators: [Validators.required] });
  readonly submitted = signal(false);
  readonly showRequired = computed(() => this.submitted() && this.blank());
  private readonly blank = signal(true);

  constructor(public bsModalRef: BsModalRef) {
    this.password.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.blank.set(!value));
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
    if (!this.password.value) {
      return;
    }
    this.entered.emit(this.password.value);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
