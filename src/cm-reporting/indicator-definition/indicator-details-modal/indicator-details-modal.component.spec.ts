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

  it('shows the indicator type read-only', () => {
    setup();
    expect(component['typeDisplay'].value).toBe('Count');
  });

  it('marks itself saved and closes when the save check passes', () => {
    setup();
    component.save = jasmine.createSpy('save').and.returnValue(of(true));
    el('indicator-details-save').click();
    expect(component.save).toHaveBeenCalled();
    expect(component.saved).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('stays open and unsaved when the save check fails', () => {
    setup();
    component.save = () => of(false);
    el('indicator-details-save').click();
    expect(component.saved).toBeFalse();
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('ignores a second save while the first is in flight', () => {
    setup();
    const result = new Subject<boolean>();
    const save = jasmine.createSpy('save').and.returnValue(result);
    component.save = save;
    el('indicator-details-save').click();
    el('indicator-details-save').click();
    expect(save).toHaveBeenCalledTimes(1);
    result.next(true);
    expect(component.saved).toBeTrue();
  });

  it('does not save with a blank name', () => {
    setup('   ');
    const save = jasmine.createSpy('save').and.returnValue(of(true));
    component.save = save;
    el('indicator-details-save').click();
    expect(save).not.toHaveBeenCalled();
    expect(el('indicator-details-save').getAttribute('disabled')).not.toBeNull();
  });

  it('closes unsaved on Cancel and on the X', () => {
    setup();
    el('indicator-details-cancel').click();
    el('indicator-details-close').click();
    expect(modalRef.hide).toHaveBeenCalledTimes(2);
    expect(component.saved).toBeFalse();
  });

  it('hides Save in inquiry mode', () => {
    setup('Falls', true);
    expect(el('indicator-details-save')).toBeNull();
  });

  it('labels the confirm button OK', () => {
    setup();
    expect(el('indicator-details-save').getAttribute('text')).toBe('OK');
  });

  it('renders the errors the editor reports', () => {
    setup('Falls', false, (name: string) => (name === 'Code' ? 'Code already used' : ''));
    expect(fixture.nativeElement.textContent).toContain('Code already used');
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
      expect((el('indicator-details-code') as any).cmclass).toBe('form-icon-field-invalid');
      expect((el('indicator-details-name') as any).cmclass).toBe('form-icon-field');
      expect((el('indicator-details-title') as any).cmclass).toBe('form-icon-field');
    });

    it('keeps the fields inside a form', () => {
      setup();
      const form = el('indicator-details-name').closest('form');
      expect(form).not.toBeNull();
      expect(form.contains(el('indicator-details-title'))).toBeTrue();
    });

    it('focuses the first invalid input when it opens with errors', async () => {
      setup('Falls', false, codeError);
      const focus = spyOn(invalidInputIn('indicator-details-code'), 'focus');
      await nextTask();
      expect(focus).toHaveBeenCalled();
    });

    it('focuses the first invalid input after a failed Save', async () => {
      setup();
      await nextTask();
      fixture.detectChanges();
      const focus = spyOn(invalidInputIn('indicator-details-code'), 'focus');
      component.save = () => of(false);

      el('indicator-details-save').click();
      fixture.detectChanges();
      await nextTask();

      expect(focus).toHaveBeenCalled();
    });
  });
});
