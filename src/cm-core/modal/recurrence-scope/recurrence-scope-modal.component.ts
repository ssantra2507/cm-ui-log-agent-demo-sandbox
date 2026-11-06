import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';

export type RecurrenceScopeMode = 'this-occurrence' | 'all-future';

export interface RecurrenceScopeModalData {
  itemName: string;
  titleLabel: string;
  thisOccurrenceLabel?: string;
  thisOccurrenceDescription?: string;
  allFutureLabel?: string;
  allFutureDescription?: string;
}

@Component({
  selector: 'cm-recurrence-scope-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './recurrence-scope-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './recurrence-scope-modal.component.scss',
})
export class RecurrenceScopeModalComponent {
  modalData!: RecurrenceScopeModalData;
  selectedMode: RecurrenceScopeMode = 'this-occurrence';
  continueClicked: EventEmitter<RecurrenceScopeMode> = new EventEmitter<RecurrenceScopeMode>();

  constructor(public bsModalRef: BsModalRef) {}

  onContinue(): void {
    this.continueClicked.emit(this.selectedMode);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
