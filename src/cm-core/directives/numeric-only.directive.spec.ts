import { Component, DebugElement, ChangeDetectionStrategy } from '@angular/core';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NumericOnlyDirective } from './numeric-only.directive';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '<input appNumericOnly>',
})
class TestHostComponent {}

describe('NumericOnlyDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let inputEl: DebugElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TestHostComponent, NumericOnlyDirective],
    });
    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    inputEl = fixture.debugElement.query(By.directive(NumericOnlyDirective));
  });

  it('should create the directive', () => {
    const directive = inputEl.injector.get(NumericOnlyDirective);
    expect(directive).toBeTruthy();
  });

  describe('onInputChange (input event)', () => {
    it('should strip non-numeric characters from value', () => {
      const input: HTMLInputElement = inputEl.nativeElement;
      input.value = 'abc123def';
      inputEl.triggerEventHandler('input', {});
      expect(input.value).toBe('123');
    });

    it('should truncate to 3 digits max', () => {
      const input: HTMLInputElement = inputEl.nativeElement;
      input.value = '12345';
      inputEl.triggerEventHandler('input', {});
      expect(input.value).toBe('123');
    });

    it('should allow empty string', () => {
      const input: HTMLInputElement = inputEl.nativeElement;
      input.value = '';
      inputEl.triggerEventHandler('input', {});
      expect(input.value).toBe('');
    });

    it('should handle all non-numeric input', () => {
      const input: HTMLInputElement = inputEl.nativeElement;
      input.value = 'abcdef';
      inputEl.triggerEventHandler('input', {});
      expect(input.value).toBe('');
    });
  });

  describe('onKeyDown (keydown event)', () => {
    function createKeyEvent(keyCode: number, value: string): KeyboardEvent {
      const event = new KeyboardEvent('keydown', { cancelable: true });
      Object.defineProperty(event, 'keyCode', { value: keyCode });
      Object.defineProperty(event, 'target', {
        value: { value } as HTMLInputElement,
      });
      return event;
    }

    it('should allow left arrow key (37)', () => {
      const event = createKeyEvent(37, '12');
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow right arrow key (39)', () => {
      const event = createKeyEvent(39, '12');
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow numeric keys (48-57) when length < 3', () => {
      const event = createKeyEvent(50, '12'); // key '2'
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow numpad keys (96-105) when length < 3', () => {
      const event = createKeyEvent(100, '1'); // numpad 4
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow backspace (8)', () => {
      const event = createKeyEvent(8, '123');
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow delete (46)', () => {
      const event = createKeyEvent(46, '123');
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should prevent numeric key when value already has 3 characters', () => {
      const event = createKeyEvent(52, '123'); // key '4'
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should allow backspace when value has 3 characters', () => {
      const event = createKeyEvent(8, '123');
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow delete when value has 3 characters', () => {
      const event = createKeyEvent(46, '123');
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should prevent non-numeric, non-control keys', () => {
      const event = createKeyEvent(65, '12'); // key 'a'
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should allow digit when value is "0"', () => {
      const event = createKeyEvent(49, '0'); // key '1'
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow "0" when value is "0" (returns early)', () => {
      const event = createKeyEvent(48, '0'); // key '0'
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should prevent numpad key when value is already at max length', () => {
      const event = createKeyEvent(97, '999'); // numpad 1
      spyOn(event, 'preventDefault');
      inputEl.triggerEventHandler('keydown', event);
      expect(event.preventDefault).toHaveBeenCalled();
    });
  });
});
