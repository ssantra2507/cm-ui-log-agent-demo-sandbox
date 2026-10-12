import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentPrompt } from '../../services/document-items';
import { PromptsInsertPanelComponent } from './prompts-insert-panel.component';
import { PromptsInsertPanelTestIds as T } from './prompts-insert-panel.testids';

describe('PromptsInsertPanelComponent', () => {
  let fixture: ComponentFixture<PromptsInsertPanelComponent>;
  let component: PromptsInsertPanelComponent;

  const prompts: DocumentPrompt[] = [
    { promptNumber: 1, text: 'Facility' },
    { promptNumber: 3, text: 'Unit' },
  ];

  const q = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const setInput = (name: string, value: unknown): void => {
    fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PromptsInsertPanelComponent] }).compileComponents();
    fixture = TestBed.createComponent(PromptsInsertPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('empty state', () => {
    it('shows the empty message when there are no prompts', () => {
      expect(q(T.empty)?.textContent).toContain('No prompts defined yet.');
      expect(q(`${T.row}-0`)).toBeNull();
    });

    it('shows the empty message for a null prompts value', () => {
      setInput('prompts', null);
      expect(q(T.empty)).not.toBeNull();
    });
  });

  describe('with prompts', () => {
    beforeEach(() => setInput('prompts', prompts));

    it('renders a row per prompt with number and text', () => {
      expect(q(T.empty)).toBeNull();
      expect(q(`${T.row}-0`)?.textContent).toContain('Prompt 1');
      expect(q(`${T.row}-0`)?.textContent).toContain('Facility');
      expect(q(`${T.row}-1`)?.textContent).toContain('Prompt 3');
      expect(q(`${T.row}-2`)).toBeNull();
    });

    it('labels each Add button with its prompt number', () => {
      expect(q(`${T.add}-1`)?.getAttribute('aria-label')).toBe('Insert prompt 3');
    });

    it('emits insert with the clicked prompt', () => {
      const spy = jasmine.createSpy('insert');
      component.insert.subscribe(spy);
      q(`${T.add}-1`)?.click();
      expect(spy).toHaveBeenCalledOnceWith(prompts[1]);
    });
  });

  describe('edit toolbar', () => {
    it('shows Edit prompts and emits edit when editable', () => {
      const spy = jasmine.createSpy('edit');
      component.edit.subscribe(spy);
      q(T.edit)?.click();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('read-only', () => {
    it('hides Edit prompts and the Add buttons but keeps the rows', () => {
      setInput('prompts', prompts);
      setInput('readOnly', true);
      expect(q(T.edit)).toBeNull();
      expect(q(`${T.add}-0`)).toBeNull();
      expect(q(`${T.row}-0`)).not.toBeNull();
    });
  });

  describe('close', () => {
    it('emits closed from the header icon', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);
      q(T.close)?.click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('emits closed from the footer button', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);
      q(T.footerClose)?.click();
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});
