import { Component, CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';

@Component({
  selector: 'cm-confirm-reset-modal',
  templateUrl: './confirm-reset-modal.component.html',
  styleUrls: ['./confirm-reset-modal.component.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, AlloyFormsModule],
})
export class ConfirmResetModalComponent {
  /** Number of selected roles — set via modal initialState */
  selectedCount = 0;

  /** Set to true when user confirms, false when cancelled */
  confirmed = false;

  constructor(public modalRef: BsModalRef) {}

  get roleText(): string {
    return this.selectedCount === 1
      ? `${this.selectedCount} selected role`
      : `${this.selectedCount} selected roles`;
  }

  confirm(): void {
    this.confirmed = true;
    this.modalRef.hide();
  }

  cancel(): void {
    this.confirmed = false;
    this.modalRef.hide();
  }
}
