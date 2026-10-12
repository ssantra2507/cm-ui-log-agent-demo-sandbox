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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { compactPrompts, DocumentPrompt, promptMergeName } from '../../services/document-items';
import { MergeFieldHit } from '../../services/rich-edit-bridge';
import { PromptUsageDialogComponent } from '../prompt-usage-dialog/prompt-usage-dialog.component';
import { UserPromptsModalTestIds } from './user-prompts-modal.testids';

/** Legacy `txtPrompt1..4.MaxLength = 80` (`UserPrompts.designer.vb:95`, `:121`, `:147`, `:173`). */
export const PROMPT_MAX_LENGTH = 80;

/** What Save hands back: the compacted prompts and every merge field the host must rename in the body. */
export interface UserPromptsSaved {
  prompts: DocumentPrompt[];
  renames: { oldName: string; newName: string }[];
}

/** User prompts — legacy `Reporting/UserPrompts.vb` define mode ("User Prompts", Prompt 1-4, `ReporTrack.vb:6660-6760`). */
@Component({
  selector: 'cm-app-dde-user-prompts-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-prompts-modal.component.html',
  styleUrl: './user-prompts-modal.component.scss',
})
export class UserPromptsModalComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly testIds = UserPromptsModalTestIds;
  readonly maxLength = PROMPT_MAX_LENGTH;
  readonly slots = [1, 2, 3, 4];

  // ---- initialState
  prompts: DocumentPrompt[] = [];
  readOnly = false;
  findUsage: (promptNumber: number) => Promise<MergeFieldHit[]> = () => Promise.resolve<MergeFieldHit[]>([]);
  goTo: (hit: MergeFieldHit) => void = () => undefined;

  readonly saved = new EventEmitter<UserPromptsSaved>();

  readonly texts = signal<string[]>(['', '', '', '']);
  readonly checking = signal(false);
  readonly errorMessage = signal('');

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const texts = ['', '', '', ''];
    (this.prompts ?? []).forEach((p) => {
      if (p.promptNumber >= 1 && p.promptNumber <= 4) {
        texts[p.promptNumber - 1] = p.text ?? '';
      }
    });
    this.texts.set(texts);
  }

  ngOnDestroy(): void {
    this.saved.complete();
  }

  onText(index: number, event: Event): void {
    const value = String((event as CustomEvent<string>).detail ?? '').slice(0, PROMPT_MAX_LENGTH);
    this.texts.update((list) => list.map((t, i) => (i === index ? value : t)));
    this.errorMessage.set('');
  }

  /** Save — legacy order: none entered (`UserPrompts.vb:133-137`), U-9 usage guard, then compaction (`:139-160`). */
  async save(): Promise<void> {
    if (this.readOnly || this.checking()) {
      return;
    }
    const texts = this.texts().map((t) => (t ?? '').trim());
    if (texts.every((t) => !t)) {
      this.showMessage('At least one prompt must be defined.', () => this.focusPrompt(1));
      return;
    }
    const cleared = (this.prompts ?? []).filter((p) => !texts[p.promptNumber - 1]).sort((a, b) => a.promptNumber - b.promptNumber);
    this.checking.set(true);
    try {
      for (const prompt of cleared) {
        const hits = await this.findUsage(prompt.promptNumber);
        if (hits?.length) {
          this.checking.set(false);
          this.showUsage(`Prompt ${prompt.promptNumber}`, hits);
          return;
        }
      }
    } catch (error: unknown) {
      this.checking.set(false);
      this.errorMessage.set((error as Error)?.message || 'Unable to check where the prompts are used.');
      return;
    }
    this.checking.set(false);
    const compacted = compactPrompts(texts);
    this.saved.emit({ prompts: compacted, renames: this.renamesFor(texts, compacted) });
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
    this.bsModalRef.hide();
  }

  private focusPrompt(promptNumber: number): void {
    const field = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${this.testIds.prompt}-${promptNumber}"]`
    );
    field?.focus();
  }

  private showUsage(promptLabel: string, hits: MergeFieldHit[]): void {
    const ref = this.modalService.show(
      PromptUsageDialogComponent,
      Utilities.getModalOptions<PromptUsageDialogComponent>({ promptLabel, hits }, 'modal-md modal-dialog-centered dde-prompt-usage-dialog')
    );
    ref.content?.goTo?.pipe(take(1), takeUntilDestroyed(this.destroyRef))?.subscribe((hit: MergeFieldHit) => {
      this.goTo(hit);
      this.bsModalRef.hide();
    });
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
