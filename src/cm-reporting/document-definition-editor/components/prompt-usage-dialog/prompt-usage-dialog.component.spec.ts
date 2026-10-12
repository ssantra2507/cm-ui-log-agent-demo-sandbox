import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MergeFieldHit } from '../../services/rich-edit-bridge';
import { PromptUsageDialogComponent } from './prompt-usage-dialog.component';
import { PromptUsageDialogTestIds } from './prompt-usage-dialog.testids';

describe('PromptUsageDialogComponent', () => {
  let fixture: ComponentFixture<PromptUsageDialogComponent>;
  let component: PromptUsageDialogComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const hits: MergeFieldHit[] = [
    { subDocument: 'Main', count: 2, excerpt: 'Dear {Prompt_1}', index: 0 },
    { subDocument: 'Header', count: 1, excerpt: 'Re: {Prompt_1}', index: 3 },
  ];

  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [PromptUsageDialogComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    fixture = TestBed.createComponent(PromptUsageDialogComponent);
    component = fixture.componentInstance;
    component.promptLabel = 'Prompt 1';
    component.hits = hits;
    fixture.detectChanges();
  });

  it('has empty defaults before initialState is applied', () => {
    const fresh = TestBed.createComponent(PromptUsageDialogComponent).componentInstance;
    expect(fresh.promptLabel).toBe('');
    expect(fresh.hits).toEqual([]);
  });

  it('renders the message with the prompt label and one row per hit', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.usage-message')?.textContent).toContain('Prompt 1 is used in the document and cannot be removed:');
    expect(el.querySelectorAll('.usage-row').length).toBe(2);
    expect(byId(`${PromptUsageDialogTestIds.row}-0`)?.textContent).toContain('Main');
    expect(byId(`${PromptUsageDialogTestIds.row}-1`)?.textContent).toContain('Re: {Prompt_1}');
  });

  it('renders no rows when there are no hits', () => {
    const empty = TestBed.createComponent(PromptUsageDialogComponent);
    empty.componentInstance.promptLabel = 'Prompt 1';
    empty.componentInstance.hits = [];
    empty.detectChanges();
    expect((empty.nativeElement as HTMLElement).querySelectorAll('.usage-row').length).toBe(0);
  });

  describe('onGoTo', () => {
    it('emits the hit and hides the modal', () => {
      const spy = jasmine.createSpy('goTo');
      component.goTo.subscribe(spy);
      component.onGoTo(hits[1]);
      expect(spy).toHaveBeenCalledOnceWith(hits[1]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('is triggered by the matching Go to button', () => {
      const spy = jasmine.createSpy('goTo');
      component.goTo.subscribe(spy);
      byId(`${PromptUsageDialogTestIds.goTo}-1`)?.click();
      expect(spy).toHaveBeenCalledOnceWith(hits[1]);
    });
  });

  describe('close', () => {
    it('hides without emitting goTo', () => {
      const spy = jasmine.createSpy('goTo');
      component.goTo.subscribe(spy);
      component.close();
      expect(modalRef.hide).toHaveBeenCalled();
      expect(spy).not.toHaveBeenCalled();
    });

    it('OK and the close icon hide the modal', () => {
      byId(PromptUsageDialogTestIds.ok)?.click();
      byId(PromptUsageDialogTestIds.close)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
    });
  });

  it('completes goTo on destroy', () => {
    const done = jasmine.createSpy('complete');
    component.goTo.subscribe({ complete: done });
    fixture.destroy();
    expect(done).toHaveBeenCalled();
  });
});
