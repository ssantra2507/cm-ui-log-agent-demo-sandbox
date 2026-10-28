import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DocumentPrompt, promptMergeName } from '../../services/document-items';
import { PROMPT_MAX_LENGTH, UserPromptsModalComponent, UserPromptsSaved } from './user-prompts-modal.component';
import { UserPromptsModalTestIds } from './user-prompts-modal.testids';

describe('UserPromptsModalComponent (legacy Reporting/UserPrompts.vb)', () => {
  let fixture: ComponentFixture<UserPromptsModalComponent>;
  let component: UserPromptsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let messageHidden: Subject<void>;

  const detail = <T>(value: T): Event => new CustomEvent('symplvalue', { detail: value });

  const create = (overrides: Partial<UserPromptsModalComponent> = {}): UserPromptsModalComponent => {
    fixture = TestBed.createComponent(UserPromptsModalComponent);
    const comp = fixture.componentInstance;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  const type = (comp: UserPromptsModalComponent, texts: string[]): void => texts.forEach((t, i) => comp.onText(i, detail(t)));

  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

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
    }).compileComponents();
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
  });

  describe('onText', () => {
    it('updates only the indexed slot', () => {
      component.onText(1, detail('Name'));
      expect(component.texts()).toEqual(['', 'Name', '', '']);
    });

    it('truncates to the 80-char max', () => {
      component.onText(0, detail('x'.repeat(100)));
      expect(component.texts()[0].length).toBe(PROMPT_MAX_LENGTH);
    });

    it('treats a null detail as empty', () => {
      component.onText(0, detail(null));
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
      expect(el.querySelectorAll('sympl-text-field').length).toBe(4);
      expect(byId(UserPromptsModalTestIds.save)).not.toBeNull();
      expect(textProp(UserPromptsModalTestIds.cancel)).toBe('Cancel');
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

    it('a symplvalue event on a field updates that slot', () => {
      byId(`${UserPromptsModalTestIds.prompt}-3`)?.dispatchEvent(new CustomEvent('symplvalue', { detail: 'Third' }));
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
