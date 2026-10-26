import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule, UntypedFormGroup } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';

import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';
import { WorklistRuleDetailsModalComponent } from './worklist-rule-details-modal.component';
import { WorklistRuleDetailsModalTestIds } from './worklist-rule-details-modal.testids';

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

describe('WorklistRuleDetailsModalComponent', () => {
  let component: WorklistRuleDetailsModalComponent;
  let fixture: ComponentFixture<WorklistRuleDetailsModalComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const el = (testId: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`) as HTMLElement;

  const setup = (
    options: { name?: string | null; showTitle?: boolean; readOnly?: boolean; errorFor?: (name: string, label: string) => string } = {}
  ): void => {
    fixture = TestBed.createComponent(WorklistRuleDetailsModalComponent);
    component = fixture.componentInstance;
    component.form = new UntypedFormGroup({
      Name: new FormControl(options.name === undefined ? 'Falls' : options.name),
      Code: new FormControl('WL-001'),
      Title: new FormControl('Falls worklist'),
    });
    component.typeLabel = 'Worklist';
    component.showTitle = options.showTitle ?? true;
    component.readOnly = options.readOnly ?? false;
    if (options.errorFor) {
      component.errorFor = options.errorFor;
    }
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [WorklistRuleDetailsModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }],
    })
      .overrideComponent(WorklistRuleDetailsModalComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, StubTextDirective, SelectFirstInvalidDirective],
          schemas: [NO_ERRORS_SCHEMA],
        },
      })
      .compileComponents();
  });

  it('exposes the test ids', () => {
    setup();
    expect(component.testIds).toEqual(WorklistRuleDetailsModalTestIds);
  });

  it('shows the rule type read-only under the Rule details heading', () => {
    setup();
    expect(component['typeDisplay'].value).toBe('Worklist');
    expect(el(WorklistRuleDetailsModalTestIds.heading).textContent).toContain('Rule details');
  });

  it('shows Worklist title for Worklist rules only', () => {
    setup();
    expect(el(WorklistRuleDetailsModalTestIds.title)).not.toBeNull();
    setup({ showTitle: false });
    expect(el(WorklistRuleDetailsModalTestIds.title)).toBeNull();
  });

  it('marks itself saved and closes when the header checks pass', () => {
    setup();
    component.save = jasmine.createSpy('save').and.returnValue(of(true));
    el(WorklistRuleDetailsModalTestIds.save).click();
    expect(component.save).toHaveBeenCalled();
    expect(component.saved).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('stays open and unsaved when the header checks fail', () => {
    setup();
    component.save = () => of(false);
    el(WorklistRuleDetailsModalTestIds.save).click();
    expect(component.saved).toBeFalse();
    expect(modalRef.hide).not.toHaveBeenCalled();
  });

  it('ignores a second OK while the first is in flight', () => {
    setup();
    const result = new Subject<boolean>();
    const save = jasmine.createSpy('save').and.returnValue(result);
    component.save = save;
    el(WorklistRuleDetailsModalTestIds.save).click();
    el(WorklistRuleDetailsModalTestIds.save).click();
    expect(save).toHaveBeenCalledTimes(1);
    result.next(true);
    expect(component.saved).toBeTrue();
  });

  it('does not save with a blank or empty name', () => {
    setup({ name: '   ' });
    const save = jasmine.createSpy('save').and.returnValue(of(true));
    component.save = save;
    el(WorklistRuleDetailsModalTestIds.save).click();
    expect(el(WorklistRuleDetailsModalTestIds.save).getAttribute('disabled')).not.toBeNull();
    setup({ name: null });
    component.save = save;
    el(WorklistRuleDetailsModalTestIds.save).click();
    expect(save).not.toHaveBeenCalled();
  });

  it('saves and closes with the default save check', () => {
    setup();
    el(WorklistRuleDetailsModalTestIds.save).click();
    expect(component.saved).toBeTrue();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('closes unsaved on Cancel and on the X', () => {
    setup();
    el(WorklistRuleDetailsModalTestIds.cancel).click();
    el(WorklistRuleDetailsModalTestIds.close).click();
    expect(modalRef.hide).toHaveBeenCalledTimes(2);
    expect(component.saved).toBeFalse();
  });

  it('runs the name leave-check when the name loses focus', () => {
    setup();
    component.nameBlur = jasmine.createSpy('nameBlur');
    el(WorklistRuleDetailsModalTestIds.name).dispatchEvent(new Event('onblur'));
    expect(component.nameBlur).toHaveBeenCalled();
  });

  it('has a no-op name leave-check by default', () => {
    setup();
    expect(() => el(WorklistRuleDetailsModalTestIds.name).dispatchEvent(new Event('onblur'))).not.toThrow();
  });

  it('hides OK when read-only', () => {
    setup({ readOnly: true });
    expect(el(WorklistRuleDetailsModalTestIds.save)).toBeNull();
  });

  it('labels the confirm button OK', () => {
    setup();
    expect(el(WorklistRuleDetailsModalTestIds.save).getAttribute('text')).toBe('OK');
  });

  it('renders the errors the editor reports, on the errored field only', () => {
    setup({ errorFor: (name: string) => (name === 'Title' ? '' : `${name} error`) });
    expect(el(WorklistRuleDetailsModalTestIds.nameError).textContent).toContain('Name error');
    expect(el(WorklistRuleDetailsModalTestIds.codeError).textContent).toContain('Code error');
    expect(el(WorklistRuleDetailsModalTestIds.titleError)).toBeNull();
    expect((el(WorklistRuleDetailsModalTestIds.code) as any).cmclass).toBe('form-icon-field-invalid');
    expect((el(WorklistRuleDetailsModalTestIds.title) as any).cmclass).toBe('form-icon-field');
  });
});
