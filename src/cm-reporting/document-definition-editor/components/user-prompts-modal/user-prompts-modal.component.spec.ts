import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DocumentPrompt, promptMergeName } from '../../services/document-items';
import { PROMPT_MAX_LENGTH, UserPromptsModalComponent, UserPromptsSaved } from './user-prompts-modal.component';
import { UserPromptsModalTestIds } from './user-prompts-modal.testids';

/**
 * Stand-in for `cm-text`. The real component (via `CmCoreModule`) pulls in `ModalModule.forRoot()`, which
 * would shadow this suite's `BsModalService` spy — the same workaround as
 * `more-report-data-modal.component.spec.ts`. This suite only needs to verify the wiring
 * ([value]/[maxlength]/[disabled] in, (changed) out); `cm-text`'s own `maxlength` DOM enforcement is
 * covered by `text.component.spec.ts`.
 */
@Component({
  selector: 'cm-text',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class StubTextComponent {
  @Input() value: string;
  @Input() maxlength: number;
  @Input() disabled: boolean;
  @Output() changed = new EventEmitter<string>();
}

describe('UserPromptsModalComponent (legacy Reporting/UserPrompts.vb)', () => {
  let fixture: ComponentFixture<UserPromptsModalComponent>;
  let component: UserPromptsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let messageHidden: Subject<void>;

  const create = (overrides: Partial<UserPromptsModalComponent> = {}): UserPromptsModalComponent => {
    fixture = TestBed.createComponent(UserPromptsModalComponent);
    const comp = fixture.componentInstance;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const type = (comp: UserPromptsModalComponent, texts: string[]): void => texts.forEach((t, i) => comp.onText(i, t));

  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  const stubAt = (slot: number): StubTextComponent =>
    fixture.debugElement.query(By.css(`[data-testid="${UserPromptsModalTestIds.prompt}-${slot}"]`)).componentInstance;

  const textProp = (id: string): string => (byId(id) as unknown as { text: string }).text;

  const messageArgs = (): { message: string } =>
    (modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } }).initialState;

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    messageHidden = new Subject<void>();
    modalService.show.and.returnValue({ content: {}, onHidden: messageHidden } as never);

    await TestBed.configureTestingModule({
      imports: [UserPromptsModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
      ],
    })
      .overrideComponent(UserPromptsModalComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [StubTextComponent] },
      })
      .compileComponents();
    component = create();
  });

  describe('initial state', () => {
    it('starts with four empty slots', () => {
      expect(component.slots).toEqual([1, 2, 3, 4]);
      expect(component.texts()).toEqual(['', '', '', '']);
      expect(component.maxLength).toBe(PROMPT_MAX_LENGTH);
    });
  });

  describe('ngOnInit', () => {
    it('seeds each slot from the prompt number', () => {
      const comp = create({
        prompts: [
          { promptNumber: 1, text: 'One' },
          { promptNumber: 3, text: 'Three' },
        ],
      });
      expect(comp.texts()).toEqual(['One', '', 'Three', '']);
    });

    it('ignores out-of-range prompt numbers and tolerates null text', () => {
      const comp = create({
        prompts: [
          { promptNumber: 0, text: 'zero' },
          { promptNumber: 5, text: 'five' },
          { promptNumber: 2, text: null as unknown as string },
        ],
      });
      expect(comp.texts()).toEqual(['', '', '', '']);
    });

    it('tolerates null prompts', () => {
      const comp = create({ prompts: null as unknown as DocumentPrompt[] });
      expect(comp.texts()).toEqual(['', '', '', '']);
    });

    // A prompt saved before this cap existed must not load untouched over the limit.
    it('clamps a prompt that is already over the 80-char max', () => {
      const comp = create({ prompts: [{ promptNumber: 1, text: 'x'.repeat(100) }] });
      expect(comp.texts()[0].length).toBe(PROMPT_MAX_LENGTH);
    });
  });

  describe('onText', () => {
    it('updates only the indexed slot', () => {
      component.onText(1, 'Name');
      expect(component.texts()).toEqual(['', 'Name', '', '']);
    });

    it('truncates to the 80-char max', () => {
      component.onText(0, 'x'.repeat(100));
      expect(component.texts()[0].length).toBe(PROMPT_MAX_LENGTH);
    });

    it('treats a null value as empty', () => {
      component.onText(0, null as unknown as string);
      expect(component.texts()[0]).toBe('');
    });
  });

  describe('save', () => {
    it('is a no-op when read-only', () => {
      const comp = create({ readOnly: true });
      type(comp, ['A']);
      const spy = jasmine.createSpy('saved');
      comp.saved.subscribe(spy);
      comp.save();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('warns when no prompt is entered and focuses Prompt 1 after the message closes', () => {
      type(component, ['  ', '', '', '']);
      const field = byId(`${UserPromptsModalTestIds.prompt}-1`) as HTMLElement;
      const focusSpy = spyOn(field, 'focus');
      component.save();
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      expect(messageArgs().message).toBe('At least one prompt must be defined.');
      expect(modalRef.hide).not.toHaveBeenCalled();
      messageHidden.next();
      expect(focusSpy).toHaveBeenCalled();
    });

    // `^ ~ \` are invalid in Cache — same `CMValidators.noInvalidCacheCharacters` every other cache-bound
    // text field in the app rejects (common-validator-pattern.md §0, codebase standard).
    it('warns and does not save when a prompt contains an invalid cache character', () => {
      type(component, ['~^\\', '', '', '']);
      const field = byId(`${UserPromptsModalTestIds.prompt}-1`) as HTMLElement;
      const focusSpy = spyOn(field, 'focus');
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      component.save();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      expect(String(messageArgs().message)).toContain('Cannot contain ^, ~, or \\');
      messageHidden.next();
      expect(focusSpy).toHaveBeenCalled();
    });

    it('fieldError reports the invalid-character message for the live field', () => {
      component.onText(0, 'a~b');
      expect(component.fieldError(0)).toBe('Cannot contain ~');
      expect(component.fieldError(1)).toBe('');
    });

    it('emits compacted prompts, no renames and no removals when nothing was cleared', () => {
      const saved: UserPromptsSaved[] = [];
      component.saved.subscribe((s) => saved.push(s));
      type(component, ['  First ', '', 'Third', '']);
      component.save();
      expect(saved[0].prompts).toEqual([
        { promptNumber: 1, text: 'First' },
        { promptNumber: 2, text: 'Third' },
      ]);
      expect(saved[0].renames).toEqual([]);
      expect(saved[0].removedMergeNames).toEqual([]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    // Without this, a prompt still placed in the document body refused the save instead of matching
    // legacy's `DeletePrompt` (`ReporTrack.vb:6562-6598`), which deletes the Word field directly.
    it('reports the merge name of a cleared prompt so the host can delete it from the body', () => {
      const saved: UserPromptsSaved[] = [];
      const comp = create({ prompts: [{ promptNumber: 2, text: 'B' }] });
      comp.saved.subscribe((s) => saved.push(s));
      type(comp, ['A', '', '', '']);
      comp.save();
      expect(saved[0].removedMergeNames).toEqual([promptMergeName({ promptNumber: 2, text: 'B' })]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    // Guards save() itself, not just onText/ngOnInit, as the final backstop before anything leaves this dialog.
    it('clamps a text that is over the 80-char max at save time', () => {
      const saved: UserPromptsSaved[] = [];
      component.saved.subscribe((s) => saved.push(s));
      component.texts.set(['x'.repeat(100), '', '', '']);
      component.save();
      expect(saved[0].prompts).toEqual([{ promptNumber: 1, text: 'x'.repeat(PROMPT_MAX_LENGTH) }]);
    });

    it('reports every cleared prompt, not just the first', () => {
      const saved: UserPromptsSaved[] = [];
      const comp = create({
        prompts: [
          { promptNumber: 1, text: 'A' },
          { promptNumber: 2, text: 'B' },
          { promptNumber: 3, text: 'C' },
        ],
      });
      comp.saved.subscribe((s) => saved.push(s));
      type(comp, ['A', '', '', '']);
      comp.save();
      expect(saved[0].removedMergeNames).toEqual([
        promptMergeName({ promptNumber: 2, text: 'B' }),
        promptMergeName({ promptNumber: 3, text: 'C' }),
      ]);
    });
  });

  describe('renames on save', () => {
    const run = (prompts: DocumentPrompt[], texts: string[]): UserPromptsSaved => {
      const comp = create({ prompts });
      type(comp, texts);
      let result!: UserPromptsSaved;
      comp.saved.subscribe((s) => (result = s));
      comp.save();
      return result;
    };

    it('renumbers a surviving prompt that moves up when an earlier slot is cleared', () => {
      const result = run(
        [
          { promptNumber: 1, text: 'A' },
          { promptNumber: 2, text: 'B' },
        ],
        ['', 'B', '', '']
      );
      expect(result.renames).toEqual([
        { oldName: promptMergeName({ promptNumber: 2, text: 'B' }), newName: promptMergeName({ promptNumber: 1, text: 'B' }) },
      ]);
      expect(result.removedMergeNames).toEqual([promptMergeName({ promptNumber: 1, text: 'A' })]);
    });

    it('renames when the text of a kept slot changes', () => {
      const result = run([{ promptNumber: 1, text: 'Old' }], ['New', '', '', '']);
      expect(result.renames).toEqual([
        { oldName: promptMergeName({ promptNumber: 1, text: 'Old' }), newName: promptMergeName({ promptNumber: 1, text: 'New' }) },
      ]);
    });

    it('emits no rename for unchanged prompts', () => {
      const result = run([{ promptNumber: 1, text: 'Same' }], ['Same', '', '', '']);
      expect(result.renames).toEqual([]);
    });

    it('emits no rename for cleared prompts', () => {
      const result = run(
        [
          { promptNumber: 1, text: 'A' },
          { promptNumber: 2, text: 'B' },
        ],
        ['A', '', '', '']
      );
      expect(result.renames).toEqual([]);
    });
  });

  describe('close', () => {
    it('hides without emitting saved', () => {
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      component.close();
      expect(modalRef.hide).toHaveBeenCalled();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('template', () => {
    it('renders four prompt fields with Cancel and Save when editable', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelectorAll('cm-text').length).toBe(4);
      expect(byId(UserPromptsModalTestIds.save)).not.toBeNull();
      expect(textProp(UserPromptsModalTestIds.cancel)).toBe('Cancel');
    });

    it('passes the 80-char max into every prompt field', () => {
      for (let i = 1; i <= 4; i++) {
        expect(stubAt(i).maxlength).toBe(PROMPT_MAX_LENGTH);
      }
    });

    it('read-only hides Save and relabels Cancel as Close', () => {
      create({ readOnly: true });
      expect(byId(UserPromptsModalTestIds.save)).toBeNull();
      expect(textProp(UserPromptsModalTestIds.cancel)).toBe('Close');
    });

    it('Save button runs save() and Cancel/close icon hide', () => {
      const saveSpy = spyOn(component, 'save');
      byId(UserPromptsModalTestIds.save)?.click();
      byId(UserPromptsModalTestIds.cancel)?.click();
      byId(UserPromptsModalTestIds.close)?.click();
      expect(saveSpy).toHaveBeenCalled();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
    });

    it('a changed event on a field updates that slot', () => {
      stubAt(3).changed.emit('Third');
      expect(component.texts()[2]).toBe('Third');
    });
  });

  it('completes saved on destroy', () => {
    const done = jasmine.createSpy('complete');
    component.saved.subscribe({ complete: done });
    fixture.destroy();
    expect(done).toHaveBeenCalled();
  });
});
