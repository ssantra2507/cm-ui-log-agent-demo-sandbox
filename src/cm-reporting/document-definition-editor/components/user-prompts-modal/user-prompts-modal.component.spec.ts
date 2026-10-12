import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { DocumentPrompt, promptMergeName } from '../../services/document-items';
import { MergeFieldHit } from '../../services/rich-edit-bridge';
import { PromptUsageDialogComponent } from '../prompt-usage-dialog/prompt-usage-dialog.component';
import { PROMPT_MAX_LENGTH, UserPromptsModalComponent, UserPromptsSaved } from './user-prompts-modal.component';
import { UserPromptsModalTestIds } from './user-prompts-modal.testids';

describe('UserPromptsModalComponent (legacy Reporting/UserPrompts.vb)', () => {
  let fixture: ComponentFixture<UserPromptsModalComponent>;
  let component: UserPromptsModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let messageHidden: Subject<void>;
  let goToSubject: Subject<MergeFieldHit>;

  const hit: MergeFieldHit = { subDocument: 'Main', count: 1, excerpt: 'x', index: 0 };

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
    goToSubject = new Subject<MergeFieldHit>();
    modalService.show.and.callFake(((type: unknown) =>
      type === PromptUsageDialogComponent ? { content: { goTo: goToSubject } } : { content: {}, onHidden: messageHidden }) as never);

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
    it('starts with four empty slots and no error', () => {
      expect(component.slots).toEqual([1, 2, 3, 4]);
      expect(component.texts()).toEqual(['', '', '', '']);
      expect(component.checking()).toBeFalse();
      expect(component.errorMessage()).toBe('');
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

    it('clears a previous error message', () => {
      component.errorMessage.set('boom');
      component.onText(0, detail('a'));
      expect(component.errorMessage()).toBe('');
    });
  });

  describe('save', () => {
    it('is a no-op when read-only', async () => {
      const comp = create({ readOnly: true });
      type(comp, ['A']);
      const spy = jasmine.createSpy('saved');
      comp.saved.subscribe(spy);
      await comp.save();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('is a no-op while a usage check is running', async () => {
      type(component, ['A']);
      component.checking.set(true);
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      await component.save();
      expect(spy).not.toHaveBeenCalled();
    });

    it('warns when no prompt is entered and focuses Prompt 1 after the message closes', async () => {
      type(component, ['  ', '', '', '']);
      const field = byId(`${UserPromptsModalTestIds.prompt}-1`) as HTMLElement;
      const focusSpy = spyOn(field, 'focus');
      await component.save();
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      expect(messageArgs().message).toBe('At least one prompt must be defined.');
      expect(modalRef.hide).not.toHaveBeenCalled();
      messageHidden.next();
      expect(focusSpy).toHaveBeenCalled();
    });

    it('emits compacted prompts and hides when nothing was cleared', async () => {
      const saved: UserPromptsSaved[] = [];
      component.saved.subscribe((s) => saved.push(s));
      type(component, ['  First ', '', 'Third', '']);
      await component.save();
      expect(saved[0].prompts).toEqual([
        { promptNumber: 1, text: 'First' },
        { promptNumber: 2, text: 'Third' },
      ]);
      expect(saved[0].renames).toEqual([]);
      expect(modalRef.hide).toHaveBeenCalled();
      expect(component.checking()).toBeFalse();
    });

    it('does not check usage for slots that are still filled', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.resolveTo([]);
      const comp = create({ prompts: [{ promptNumber: 1, text: 'A' }], findUsage });
      await comp.save();
      expect(findUsage).not.toHaveBeenCalled();
    });

    it('checks usage of each cleared prompt in ascending order and saves when unused', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.resolveTo([]);
      const comp = create({
        prompts: [
          { promptNumber: 3, text: 'C' },
          { promptNumber: 1, text: 'A' },
          { promptNumber: 2, text: 'B' },
        ],
        findUsage,
      });
      type(comp, ['A', '', '', '']);
      await comp.save();
      expect(findUsage.calls.allArgs()).toEqual([[2], [3]]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('a cleared prompt still used in the body opens the usage dialog and blocks the save', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.resolveTo([hit]);
      const comp = create({ prompts: [{ promptNumber: 2, text: 'B' }], findUsage });
      type(comp, ['A', '', '', '']);
      const spy = jasmine.createSpy('saved');
      comp.saved.subscribe(spy);
      await comp.save();
      expect(modalService.show.calls.mostRecent().args[0]).toBe(PromptUsageDialogComponent);
      const state = (modalService.show.calls.mostRecent().args[1] as { initialState: { promptLabel: string; hits: MergeFieldHit[] } })
        .initialState;
      expect(state.promptLabel).toBe('Prompt 2');
      expect(state.hits).toEqual([hit]);
      expect(spy).not.toHaveBeenCalled();
      expect(comp.checking()).toBeFalse();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('stops at the first prompt that is still in use', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.resolveTo([hit]);
      const comp = create({
        prompts: [
          { promptNumber: 1, text: 'A' },
          { promptNumber: 2, text: 'B' },
        ],
        findUsage,
      });
      type(comp, ['', '', 'C', '']);
      await comp.save();
      expect(findUsage).toHaveBeenCalledTimes(1);
      expect(findUsage).toHaveBeenCalledWith(1);
    });

    it('treats a null usage result as unused', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.resolveTo(null);
      const comp = create({ prompts: [{ promptNumber: 2, text: 'B' }], findUsage });
      type(comp, ['A', '', '', '']);
      await comp.save();
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('Go to from the usage dialog calls goTo and hides this modal', async () => {
      const goTo = jasmine.createSpy('goTo');
      const findUsage = jasmine.createSpy('findUsage').and.resolveTo([hit]);
      const comp = create({ prompts: [{ promptNumber: 2, text: 'B' }], findUsage, goTo });
      type(comp, ['A', '', '', '']);
      await comp.save();
      goToSubject.next(hit);
      expect(goTo).toHaveBeenCalledOnceWith(hit);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('a failing usage check shows the error message and does not save', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.rejectWith(new Error('network down'));
      const comp = create({ prompts: [{ promptNumber: 2, text: 'B' }], findUsage });
      type(comp, ['A', '', '', '']);
      const spy = jasmine.createSpy('saved');
      comp.saved.subscribe(spy);
      await comp.save();
      expect(comp.errorMessage()).toBe('network down');
      expect(comp.checking()).toBeFalse();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('a failure without a message falls back to the generic text', async () => {
      const findUsage = jasmine.createSpy('findUsage').and.rejectWith(undefined);
      const comp = create({ prompts: [{ promptNumber: 2, text: 'B' }], findUsage });
      type(comp, ['A', '', '', '']);
      await comp.save();
      expect(comp.errorMessage()).toBe('Unable to check where the prompts are used.');
    });
  });

  describe('renames on save', () => {
    const run = async (prompts: DocumentPrompt[], texts: string[]): Promise<UserPromptsSaved> => {
      const comp = create({ prompts, findUsage: () => Promise.resolve([]) });
      type(comp, texts);
      let result!: UserPromptsSaved;
      comp.saved.subscribe((s) => (result = s));
      await comp.save();
      return result;
    };

    it('renumbers a surviving prompt that moves up when an earlier slot is cleared', async () => {
      const result = await run(
        [
          { promptNumber: 1, text: 'A' },
          { promptNumber: 2, text: 'B' },
        ],
        ['', 'B', '', '']
      );
      expect(result.renames).toEqual([
        { oldName: promptMergeName({ promptNumber: 2, text: 'B' }), newName: promptMergeName({ promptNumber: 1, text: 'B' }) },
      ]);
    });

    it('renames when the text of a kept slot changes', async () => {
      const result = await run([{ promptNumber: 1, text: 'Old' }], ['New', '', '', '']);
      expect(result.renames).toEqual([
        { oldName: promptMergeName({ promptNumber: 1, text: 'Old' }), newName: promptMergeName({ promptNumber: 1, text: 'New' }) },
      ]);
    });

    it('emits no rename for unchanged prompts', async () => {
      const result = await run([{ promptNumber: 1, text: 'Same' }], ['Same', '', '', '']);
      expect(result.renames).toEqual([]);
    });

    it('emits no rename for cleared prompts', async () => {
      const result = await run(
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

    it('shows the error message when set', () => {
      expect(byId(UserPromptsModalTestIds.error)).toBeNull();
      component.errorMessage.set('bad');
      fixture.detectChanges();
      expect(byId(UserPromptsModalTestIds.error)?.textContent).toContain('bad');
    });

    it('disables Save while checking', () => {
      component.checking.set(true);
      fixture.detectChanges();
      expect(byId(UserPromptsModalTestIds.save)?.hasAttribute('disabled')).toBeTrue();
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
