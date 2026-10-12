import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { PasswordEntryModalComponent } from './password-entry-modal.component';
import { PasswordEntryModalTestIds } from './password-entry-modal.testids';

describe('PasswordEntryModalComponent (legacy GlobalUtilities.PassWordInput)', () => {
  let fixture: ComponentFixture<PasswordEntryModalComponent>;
  let component: PasswordEntryModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const byId = (id: string): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  const create = (overrides: Partial<PasswordEntryModalComponent> = {}): PasswordEntryModalComponent => {
    fixture = TestBed.createComponent(PasswordEntryModalComponent);
    const comp = fixture.componentInstance;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [PasswordEntryModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    }).compileComponents();
    component = create();
  });

  describe('initial state', () => {
    it('defaults the title and starts with an empty, unsubmitted password', () => {
      expect(component.title).toBe('Password Entry');
      expect(component.password.value).toBe('');
      expect(component.submitted()).toBeFalse();
      expect(component.showRequired()).toBeFalse();
    });
  });

  describe('promptLines', () => {
    it('splits the prompt on CRLF and LF', () => {
      expect(create({ prompt: 'a\r\nb\nc' }).promptLines()).toEqual(['a', 'b', 'c']);
    });

    it('returns one empty line for an empty prompt', () => {
      expect(component.promptLines()).toEqual(['']);
    });

    it('treats a null prompt as empty', () => {
      component.prompt = null as unknown as string;
      expect(component.promptLines()).toEqual(['']);
    });
  });

  describe('ok', () => {
    it('with a blank password marks submitted, shows Required and neither emits nor hides', () => {
      const spy = jasmine.createSpy('entered');
      component.entered.subscribe(spy);
      component.ok();
      fixture.detectChanges();
      expect(component.submitted()).toBeTrue();
      expect(component.showRequired()).toBeTrue();
      expect(spy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(byId(PasswordEntryModalTestIds.error)?.textContent).toContain('Required');
    });

    it('with a password emits it and hides', () => {
      const spy = jasmine.createSpy('entered');
      component.entered.subscribe(spy);
      component.password.setValue('secret');
      component.ok();
      expect(spy).toHaveBeenCalledOnceWith('secret');
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  describe('required message', () => {
    it('is not shown before submit even when blank', () => {
      expect(byId(PasswordEntryModalTestIds.error)).toBeNull();
    });

    it('clears once a value is typed after a failed submit', () => {
      component.ok();
      component.password.setValue('x');
      fixture.detectChanges();
      expect(component.showRequired()).toBeFalse();
      expect(byId(PasswordEntryModalTestIds.error)).toBeNull();
    });

    it('shows errorText when not in the required state', () => {
      const comp = create({ errorText: 'Incorrect password' });
      expect(byId(PasswordEntryModalTestIds.error)?.textContent).toContain('Incorrect password');
      expect(comp.showRequired()).toBeFalse();
    });

    it('prefers Required over errorText after a blank submit', () => {
      const comp = create({ errorText: 'Incorrect password' });
      comp.ok();
      fixture.detectChanges();
      expect(byId(PasswordEntryModalTestIds.error)?.textContent).toContain('Required');
    });
  });

  describe('close', () => {
    it('hides without emitting', () => {
      const spy = jasmine.createSpy('entered');
      component.entered.subscribe(spy);
      component.close();
      expect(modalRef.hide).toHaveBeenCalled();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('template', () => {
    it('renders title and one line per prompt line', () => {
      const comp = create({ title: 'Enter Password', prompt: 'line1\nline2' });
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.mainTitle')?.textContent).toContain('Enter Password');
      expect(el.querySelectorAll('.prompt-line').length).toBe(2);
      expect(comp.promptLines().length).toBe(2);
    });

    it('Cancel and the close icon hide the modal', () => {
      byId(PasswordEntryModalTestIds.cancel)?.click();
      byId(PasswordEntryModalTestIds.close)?.click();
      expect(modalRef.hide).toHaveBeenCalledTimes(2);
    });

    it('OK button runs ok()', () => {
      const okSpy = spyOn(component, 'ok');
      byId(PasswordEntryModalTestIds.ok)?.click();
      expect(okSpy).toHaveBeenCalled();
    });
  });

  describe('destroy', () => {
    it('completes the entered emitter', () => {
      const done = jasmine.createSpy('complete');
      component.entered.subscribe({ complete: done });
      fixture.destroy();
      expect(done).toHaveBeenCalled();
    });
  });
});
