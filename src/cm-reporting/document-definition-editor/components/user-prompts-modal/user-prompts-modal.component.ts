import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  ElementRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { compactPrompts, DocumentPrompt, promptMergeName } from '../../services/document-items';
import { UserPromptsModalTestIds } from './user-prompts-modal.testids';

/** Legacy `txtPrompt1..4.MaxLength = 80` (`UserPrompts.designer.vb:95`, `:121`, `:147`, `:173`). */
export const PROMPT_MAX_LENGTH = 80;

/** What Save hands back: the compacted prompts, every merge field the host must rename in the body, and
 *  every merge field the host must delete outright (a prompt cleared here that was still placed in the
 *  body — legacy's `DeletePrompt`, `ReporTrack.vb:6562-6598`, deletes the Word field directly rather than
 *  refusing the save). */
export interface UserPromptsSaved {
  prompts: DocumentPrompt[];
  renames: { oldName: string; newName: string }[];
  removedMergeNames: string[];
}

/** User prompts — legacy `Reporting/UserPrompts.vb` define mode ("User Prompts", Prompt 1-4, `ReporTrack.vb:6660-6760`). */
@Component({
  selector: 'cm-app-dde-user-prompts-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators],
  templateUrl: './user-prompts-modal.component.html',
  styleUrl: './user-prompts-modal.component.scss',
})
export class UserPromptsModalComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private cv = inject(CMValidators);

  readonly testIds = UserPromptsModalTestIds;
  readonly maxLength = PROMPT_MAX_LENGTH;
  readonly slots = [1, 2, 3, 4];

  // ---- initialState
  prompts: DocumentPrompt[] = [];
  readOnly = false;

  readonly saved = new EventEmitter<UserPromptsSaved>();

  readonly texts = signal<string[]>(['', '', '', '']);
  private initialTexts: string[] = ['', '', '', ''];

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const texts = ['', '', '', ''];
    (this.prompts ?? []).forEach((p) => {
      if (p.promptNumber >= 1 && p.promptNumber <= 4) {
        // Clamped on load too: a prompt saved before this cap existed must not come back untouched over the limit.
        texts[p.promptNumber - 1] = (p.text ?? '').slice(0, PROMPT_MAX_LENGTH);
      }
    });
    this.texts.set(texts);
    this.initialTexts = [...texts];
  }

  ngOnDestroy(): void {
    this.saved.complete();
  }

  /** `cm-text`'s `(changed)` emits the raw string value (its `maxlength` input is a real DOM `maxlength`
   *  attribute, so typing past it is already blocked); this still clamps defensively. */
  onText(index: number, value: string): void {
    const clamped = String(value ?? '').slice(0, PROMPT_MAX_LENGTH);
    this.texts.update((list) => list.map((t, i) => (i === index ? clamped : t)));
  }

  /** `^ ~ \` are invalid in Cache (`CMValidators.noInvalidCacheCharacters`), same as every other
   *  cache-bound text field in the app (`common-validator-pattern.md` §0 — codebase standard). */
  fieldError(index: number): string {
    return this.invalidCharsMessage(this.texts()[index] ?? '') ?? '';
  }

  private invalidCharsMessage(text: string): string | null {
    const result = this.cv.noInvalidCacheCharacters()({ value: text } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : null;
  }

  /**
   * Save — legacy order: none entered (`UserPrompts.vb:133-137`), then compaction (`:139-160`). A prompt
   * cleared here that is still placed in the body is NOT refused: legacy's `DeletePrompt`
   * (`ReporTrack.vb:6562-6598`) deletes that Word field outright, so the host does the same — this just
   * reports which merge names it needs to delete.
   */
  save(): void {
    if (this.readOnly) {
      return;
    }
    // Clamped again here, not just in onText/ngOnInit, as the final guard before anything leaves this dialog.
    const texts = this.texts().map((t) => (t ?? '').trim().slice(0, PROMPT_MAX_LENGTH));
    const invalidIndex = texts.findIndex((t) => this.invalidCharsMessage(t));
    if (invalidIndex >= 0) {
      const message = this.invalidCharsMessage(texts[invalidIndex]);
      this.showMessage(`Prompt ${invalidIndex + 1}: ${message}. Remove the invalid characters and try again.`, () =>
        this.focusPrompt(invalidIndex + 1)
      );
      return;
    }
    if (texts.every((t) => !t)) {
      this.showMessage('At least one prompt must be defined.', () => this.focusPrompt(1));
      return;
    }
    const removedMergeNames = (this.prompts ?? [])
      .filter((p) => !texts[p.promptNumber - 1])
      .map((p) => promptMergeName(p));
    const compacted = compactPrompts(texts);
    this.saved.emit({ prompts: compacted, renames: this.renamesFor(texts, compacted), removedMergeNames });
    this.bsModalRef.hide();
  }

  /** Old prompt n survives as the k-th non-blank slot → new number k; a changed merge name is a rename (`ReporTrack.vb:6609-6656`). */
  private renamesFor(texts: string[], compacted: DocumentPrompt[]): { oldName: string; newName: string }[] {
    const renames: { oldName: string; newName: string }[] = [];
    const survivingSlots = texts.map((t, i) => (t ? i + 1 : 0)).filter((n) => n > 0);
    (this.prompts ?? []).forEach((old) => {
      const position = survivingSlots.indexOf(old.promptNumber);
      if (position < 0) {
        return;
      }
      const next = compacted[position];
      const oldName = promptMergeName(old);
      const newName = promptMergeName(next);
      if (next && oldName !== newName) {
        renames.push({ oldName, newName });
      }
    });
    return renames;
  }

  close(): void {
    if (this.readOnly || !this.isDirty()) {
      this.bsModalRef.hide();
      return;
    }
    this.confirmDiscard();
  }

  private isDirty(): boolean {
    return this.texts().some((t, i) => (t ?? '') !== (this.initialTexts[i] ?? ''));
  }

  private confirmDiscard(): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message: 'You have unsaved changes. Do you wish to discard them?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (ref?.content?.value === 'Yes') {
        this.bsModalRef.hide();
      }
    });
  }

  private focusPrompt(promptNumber: number): void {
    const field = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${this.testIds.prompt}-${promptNumber}"]`
    );
    field?.focus();
  }

  private showMessage(message: string, onClose?: () => void): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => onClose?.());
  }
}
