import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';

/** Initial state handed in through `ModalOptions.initialState`. */
export interface RenameFileModalData {
  /** The file's current name — what the dialog opens seeded with. */
  currentName: string;
}

/**
 * Rename File dialog for the File Manager drawer (D-11, 3.12).
 *
 * A dedicated component rather than `MessageComponent`: that one renders a message plus response buttons
 * and has **no text input**, so it cannot host the New File Name field the design calls for. Modelled on
 * `recipient-selection-modal` — `modalData` in via `initialState`, the confirmed value out through an
 * `EventEmitter`, `bsModalRef.hide()` on every exit path.
 */
@Component({
  selector: 'cm-rename-file-modal',
  imports: [CommonModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './rename-file-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './rename-file-modal.component.scss',
})
export class RenameFileModalComponent implements OnInit, OnDestroy {
  modalData!: RenameFileModalData;

  /** Emits the trimmed new name. Nothing is emitted when the dialog is cancelled or closed. */
  readonly confirmed = new EventEmitter<string>();

  newName = '';

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.newName = this.modalData?.currentName ?? '';
  }

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  get canConfirm(): boolean {
    return this.newName.trim().length > 0;
  }

  confirm(): void {
    if (!this.canConfirm) {
      return;
    }
    this.confirmed.emit(this.newName.trim());
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
