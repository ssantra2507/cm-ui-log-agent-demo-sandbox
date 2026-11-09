import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';

/** `data-testid` constants. */
export const FieldOptionPromptModalTestIds = {
  dialog: 'rde-field-option-prompt',
  close: 'rde-field-option-prompt-close',
  value: 'rde-field-option-prompt-value',
  cancel: 'rde-field-option-prompt-cancel',
  ok: 'rde-field-option-prompt-ok',
} as const;

/**
 * The number prompt of a field option — legacy `FieldSelectionDialog` with `ChooseN` (`FieldPicker.GetN`,
 * `FieldPicker.vb:1012-1029`): "Select Field" / "Choose the order number:" for an Nth option, "Trim By" /
 * "Characters To Trim" for Trim (`FieldSelectionDialog.vb:405-408`). Digits only (`txtChooseN_KeyPress`), mandatory.
 * Emits the digits on OK; Cancel emits nothing.
 */
@Component({
  selector: 'cm-app-rde-field-option-prompt-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './field-option-prompt-modal.component.html',
  styleUrl: './field-option-prompt-modal.component.scss',
})
export class FieldOptionPromptModalComponent implements OnDestroy {
  readonly testIds = FieldOptionPromptModalTestIds;

  // ---- initialState
  title = 'Select Field';
  label = 'Choose the order number:';
  fieldName = '';

  readonly confirmed = new EventEmitter<string>();

  readonly value = signal('');
  readonly valid = computed(() => /^\d+$/.test(this.value()) && Number(this.value()) > 0);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  /** Digits only, as legacy's key filter. */
  onValue(event: Event): void {
    const detail = (event as CustomEvent<string | number>).detail;
    this.value.set(String(detail ?? '').replace(/\D/g, ''));
  }

  ok(): void {
    if (!this.valid()) {
      return;
    }
    this.confirmed.emit(String(Number(this.value())));
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
