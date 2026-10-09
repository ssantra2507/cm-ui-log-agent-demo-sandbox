import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { INSTRUCTIONS_MAX_LENGTH } from '../models/worklist-rule-definition.constants';

/**
 * **Rule Definition Instructions** (legacy `SmarTrackWorklists/SmarTrackInstructions.vb`, opened by
 * `Worklist Instruction`, WorklistRuleDefn.vb L2789-2808): one rich-text `Instructions:` box, 32 500
 * characters, OK / Close. Stored in `SmarTrackRules.Instructions`.
 *
 * Secure comments (CF-006, T15e): the field id `SMARTRACKRULES.INSTRUCTIONS` is resolved by the editor and
 * passed in as `secure` / `override`, so a field configured secure in Comments Security Maintenance renders
 * append-only with the key icon and the timestamp header. Read-only (lock contention) passes `readOnly`, which
 * drives `[viewonly]` / `[inquire]` (CF-014) — `viewonly` also forces `override` off inside `cm-comment`.
 *
 * Opened through `BsModalService` with `initialState`; on OK `saved` is true and `value` holds the text.
 */
@Component({
  selector: 'cm-wrd-instructions-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  templateUrl: './instructions-modal.component.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class InstructionsModalComponent implements OnInit {
  /** `initialState`: the current instructions (`mInstructions`). */
  instructions = '';
  /** `initialState`: legacy caption suffix (" - Worklist"). */
  captionSuffix = ' - Worklist';
  /** `initialState`: lock contention → read-only. */
  readOnly = false;
  /** `initialState`: `SMARTRACKRULES.INSTRUCTIONS` is configured secure. */
  secure = false;
  /** `initialState`: the user holds ESCM. */
  override = false;

  /** Read by the opener after `onHidden`. */
  saved = false;
  value = '';

  readonly maxLength = INSTRUCTIONS_MAX_LENGTH;
  readonly modalRef = inject(BsModalRef);
  readonly form = new FormGroup({
    Instructions: new FormControl<string>('', { nonNullable: true }),
  });

  /** Legacy caption: `" Rule Definition Instructions " & " - Worklist"`. */
  caption = 'Rule Definition Instructions';

  ngOnInit(): void {
    this.caption = `Rule Definition Instructions${this.captionSuffix ?? ''}`;
    this.form.controls.Instructions.setValue(this.instructions ?? '', { emitEvent: false });
    if (this.readOnly) {
      this.form.disable({ emitEvent: false });
    }
  }

  onOk(): void {
    if (this.readOnly) {
      this.onClose();
      return;
    }
    this.saved = true;
    this.value = this.form.controls.Instructions.value ?? '';
    this.modalRef.hide();
  }

  onClose(): void {
    this.saved = false;
    this.modalRef.hide();
  }
}
