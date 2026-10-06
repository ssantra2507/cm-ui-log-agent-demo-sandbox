import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MergeFieldHit } from '../../services/rich-edit-bridge';
import { PromptUsageDialogTestIds } from './prompt-usage-dialog.testids';

/** U-9 / X-33 — a prompt still placed in the body cannot be removed; new wording (spec §14 Q-17). */
@Component({
  selector: 'cm-app-dde-prompt-usage-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './prompt-usage-dialog.component.html',
  styleUrl: './prompt-usage-dialog.component.scss',
})
export class PromptUsageDialogComponent implements OnDestroy {
  readonly testIds = PromptUsageDialogTestIds;

  // ---- initialState
  promptLabel = '';
  hits: MergeFieldHit[] = [];

  readonly goTo = new EventEmitter<MergeFieldHit>();

  constructor(public bsModalRef: BsModalRef) {}

  ngOnDestroy(): void {
    this.goTo.complete();
  }

  onGoTo(hit: MergeFieldHit): void {
    this.goTo.emit(hit);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
