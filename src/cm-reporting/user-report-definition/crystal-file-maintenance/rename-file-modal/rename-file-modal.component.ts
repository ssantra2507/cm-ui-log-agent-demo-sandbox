import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/**
 * AB#1809493 — the IRIS file store keeps only the first 256 characters of a name: a 259-character rename is
 * sent in full, reported as succeeded, and comes back from the folder reload 3 characters short. AB#1807573
 * used legacy's 259 ListView label-edit cap; this cap stops the user typing characters that are never saved.
 */
const RENAME_FILE_NAME_MAX_LENGTH = 256;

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
 *
 * AB#1807573 — follows the sibling name modals (`duplicate-focus-study-modal`, `save-as-modal`): `cm-text`
 * (value tooltip, clear x, hard `maxlength`), Confirm always clickable with `Required` shown on demand, and
 * the file-name character rule shown live.
 */
@Component({
  selector: 'cm-rename-file-modal',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './rename-file-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './rename-file-modal.component.scss',
})
export class RenameFileModalComponent implements OnInit, OnDestroy {
  modalData!: RenameFileModalData;

  /** Emits the trimmed new name. Nothing is emitted when the dialog is cancelled or closed. */
  readonly confirmed = new EventEmitter<string>();

  /** Cache storage limit (256, AB#1809493) — `cm-text` hard-stops input at it. */
  readonly maxLength = RENAME_FILE_NAME_MAX_LENGTH;

  /** The file-name character rule (`^ ~ \` plus the Windows-reserved set), as the sibling name modals use. */
  readonly nameControl = new FormControl<string>('', {
    nonNullable: true,
    validators: [new CMValidators().noInvalidFormNameCharacters()],
  });

  /** Set by the first Confirm click, so `Required` appears on demand rather than on open. */
  confirmAttempted = false;

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.nameControl.setValue(this.modalData?.currentName ?? '');
  }

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  /** The trimmed name — what is validated and emitted. */
  get name(): string {
    return (this.nameControl.value ?? '').trim();
  }

  /**
   * The single message under the field, and the only commit gate. Over-length is reachable only through a
   * seeded name already past the limit (`maxlength` stops typing/paste); `cm-text`'s own copy of that message
   * is switched off in the template (`showMaxLengthError`), as `duplicate-focus-study-modal` does.
   */
  get validationMessage(): string {
    if (!this.name) {
      return this.confirmAttempted ? constantRDE.required : '';
    }
    if (this.name.length > this.maxLength) {
      return `Cannot exceed ${this.maxLength} characters.`;
    }
    const invalid = this.nameControl.errors?.invalidCacheCharacters as string | undefined;
    return invalid ? CMValidators.noInvalidCacheCharactersErrMsg(invalid) : '';
  }

  confirm(): void {
    this.confirmAttempted = true;
    if (this.validationMessage) {
      return;
    }
    this.confirmed.emit(this.name);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
