import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormGroup,
} from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';

import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { IndicatorDetailsModalComponent } from './indicator-details-modal.component';
import { IndicatorDetailsModalTestIds } from './indicator-details-modal.testids';

@Directive({
  selector: 'cm-text',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubTextDirective), multi: true }],
})
class StubTextDirective implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('IndicatorDetailsModalComponent', () => {
  let component: IndicatorDetailsModalComponent;
  let fixture: ComponentFixture<IndicatorDetailsModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const el = (testId: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;

  const setup = (name = 'Falls', readOnly = false, errorFor?: (name: string, label: string) => string): void => {
    fixture = TestBed.createComponent(IndicatorDetailsModalComponent);
    component = fixture.componentInstance;
    component.form = new UntypedFormGroup({
      Name: new FormControl(name),
      Code: new FormControl('IND-001'),
      Title: new FormControl(''),
    });
    component.typeLabel = 'Count';
    component.readOnly = readOnly;
    if (errorFor) {
      component.errorFor = errorFor;
    }
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [IndicatorDetailsModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    })
      .overrideComponent(IndicatorDetailsModalComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, StubTextDirective, SelectFirstInvalidDirective],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();
  });

  it('exposes the test ids', () => {
    setup();
    expect(component.testIds).toEqual(IndicatorDetailsModalTestIds);
  });

  it('shows the indicator type read-only', () => {
    setup();
    expect(component['typeDisplay'].value).toBe('Count');
  });

  it('marks itself saved and closes when the save check passes', () => {
    setup();
    component.save = jasmine.createSpy('save').and.returnValue(of(true));
    el(IndicatorDetailsModalTestIds.save).click();
    expect(component.save).toHaveBeenCalled();
    expect(component.saved).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('stays open and unsaved when the save check fails', () => {
    setup();
    component.save = () => of(false);
    el(IndicatorDetailsModalTestIds.save).click();
    expect(component.saved).toBeFalse();
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('ignores a second save while the first is in flight', () => {
    setup();
    const result = new Subject<boolean>();
    const save = jasmine.createSpy('save').and.returnValue(result);
    component.save = save;
    el(IndicatorDetailsModalTestIds.save).click();
    el(IndicatorDetailsModalTestIds.save).click();
    expect(save).toHaveBeenCalledTimes(1);
    result.next(true);
    expect(component.saved).toBeTrue();
  });

  it('does not save with a blank name', () => {
    setup('   ');
    const save = jasmine.createSpy('save').and.returnValue(of(true));
    component.save = save;
    el(IndicatorDetailsModalTestIds.save).click();
    expect(save).not.toHaveBeenCalled();
    expect(el(IndicatorDetailsModalTestIds.save).getAttribute('disabled')).not.toBeNull();
  });

  it('saves and closes with the default save check', () => {
    setup();
    el(IndicatorDetailsModalTestIds.save).click();
    expect(component.saved).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('does not save while the name is empty (null)', () => {
    setup(null);
    const save = jasmine.createSpy('save').and.returnValue(of(true));
    component.save = save;
    el(IndicatorDetailsModalTestIds.save).click();
    expect(save).not.toHaveBeenCalled();
  });

  it('closes unsaved on Cancel and on the X', () => {
    setup();
    el(IndicatorDetailsModalTestIds.cancel).click();
    el(IndicatorDetailsModalTestIds.close).click();
    expect(modalRef.hide).toHaveBeenCalledTimes(2);
    expect(component.saved).toBeFalse();
  });

  it('runs the name leave-check when the name loses focus', () => {
    setup();
    component.nameBlur = jasmine.createSpy('nameBlur');
    el(IndicatorDetailsModalTestIds.name).dispatchEvent(new Event('onblur'));
    expect(component.nameBlur).toHaveBeenCalled();
  });

  it('has a no-op name leave-check by default', () => {
    setup();
    expect(() => el(IndicatorDetailsModalTestIds.name).dispatchEvent(new Event('onblur'))).not.toThrow();
  });

  it('hides Save in inquiry mode', () => {
    setup('Falls', true);
    expect(el(IndicatorDetailsModalTestIds.save)).toBeNull();
  });

  it('labels the confirm button OK', () => {
    setup();
    expect(el(IndicatorDetailsModalTestIds.save).getAttribute('text')).toBe('OK');
  });

  it('renders the errors the editor reports', () => {
    setup('Falls', false, (name: string) => (name === 'Code' ? 'Code already used' : ''));
    expect(fixture.nativeElement.textContent).toContain('Code already used');
  });

  it('tags each inline error with its field test id', () => {
    setup('Falls', false, (name: string) => (name === 'Title' ? '' : `${name} error`));
    expect(el(IndicatorDetailsModalTestIds.nameError).textContent).toContain('Name error');
    expect(el(IndicatorDetailsModalTestIds.codeError).textContent).toContain('Code error');
    expect(el(IndicatorDetailsModalTestIds.titleError)).toBeNull();
    expect(el(IndicatorDetailsModalTestIds.heading).textContent).toContain('Indicator details');
  });

  describe('invalid fields, as Medical Records shows them', () => {
    const codeError = (name: string): string => (name === 'Code' ? 'Code already used' : '');
    const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));
    const invalidInputIn = (testId: string): HTMLInputElement => {
      const input = document.createElement('input');
      input.className = 'form-icon-field-invalid';
      el(testId).appendChild(input);
      return input;
    };

    it('puts the red invalid class on the errored input only', () => {
      setup('Falls', false, codeError);
      expect((el(IndicatorDetailsModalTestIds.code) as any).cmclass).toBe('form-icon-field-invalid');
      expect((el(IndicatorDetailsModalTestIds.name) as any).cmclass).toBe('form-icon-field');
      expect((el(IndicatorDetailsModalTestIds.title) as any).cmclass).toBe('form-icon-field');
    });

    it('keeps the fields inside a form', () => {
      setup();
      const form = el(IndicatorDetailsModalTestIds.name).closest('form');
      expect(form).not.toBeNull();
      expect(form.contains(el(IndicatorDetailsModalTestIds.title))).toBeTrue();
    });

    it('focuses the first invalid input when it opens with errors', async () => {
      setup('Falls', false, codeError);
      const focus = spyOn(invalidInputIn(IndicatorDetailsModalTestIds.code), 'focus');
      await nextTask();
      expect(focus).toHaveBeenCalled();
    });

    it('focuses the first invalid input after a failed Save', async () => {
      setup();
      await nextTask();
      fixture.detectChanges();
      const focus = spyOn(invalidInputIn(IndicatorDetailsModalTestIds.code), 'focus');
      component.save = () => of(false);

      el(IndicatorDetailsModalTestIds.save).click();
      fixture.detectChanges();
      await nextTask();

      expect(focus).toHaveBeenCalled();
    });
  });
});
