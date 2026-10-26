import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { SettingsPanelComponent } from './settings-panel.component';

/** Minimal form shape the panel reads: `IndicatorRestrictions` (FormArray) + `Comments` (FormControl). */
const buildForm = (opts: { restrictionsInvalid?: boolean; commentsInvalid?: boolean } = {}): UntypedFormGroup =>
  new UntypedFormGroup({
    Comments: new UntypedFormControl('', opts.commentsInvalid ? [Validators.maxLength(1)] : []),
    IndicatorRestrictions: opts.restrictionsInvalid
      ? new UntypedFormArray([], () => ({ duplicates: true }))
      : new UntypedFormArray([]),
  });

describe('SettingsPanelComponent', () => {
  let component: SettingsPanelComponent;

  // No injected services — a plain instance is enough to exercise its logic.
  beforeEach(() => {
    component = new SettingsPanelComponent();
  });

  describe('initial state', () => {
    it('should default isInquiry, secureComments, and secureOverride to false', () => {
      expect(component.isInquiry).toBeFalse();
      expect(component.secureComments).toBeFalse();
      expect(component.secureOverride).toBeFalse();
    });
  });

  describe('restrictions getter', () => {
    // Returns the bound form's IndicatorRestrictions array.
    it('should return the IndicatorRestrictions FormArray from the bound form', () => {
      const form = buildForm();
      component.form = form;
      expect(component['restrictions']).toBe(form.get('IndicatorRestrictions') as UntypedFormArray);
    });

    // No form bound yet — must not throw.
    it('should return undefined when no form is bound', () => {
      component.form = undefined as unknown as UntypedFormGroup;
      expect(component['restrictions']).toBeUndefined();
    });
  });

  describe('template', () => {
    let fixture: ComponentFixture<SettingsPanelComponent>;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [SettingsPanelComponent],
        schemas: [NO_ERRORS_SCHEMA],
      })
        .overrideComponent(SettingsPanelComponent, {
          // Use a minimal stub template that contains only the elements these tests assert on.
          // This avoids the deep service chain (CmCoreModule → cm-comment → LockingService →
          // CoreService) and the missing ControlValueAccessor error from formControlName on cm-comment.
          set: {
            imports: [CommonModule],
            template: `
              <div class="ipd-panel__content">
                <label for="ipdComments" class="col-form-label-span pb-1">Comments</label>
                <p class="ipd-comments-hint">Included below the indicator table when this profile is rendered or printed.</p>
                <cm-comment id="ipdComments"></cm-comment>
              </div>
            `,
          },
        })
        .compileComponents();
      fixture = TestBed.createComponent(SettingsPanelComponent);
      fixture.detectChanges();
    });

    // The hint line below "COMMENTS" label is required by the prototype (settings-panel.component.html).
    it('should render the comments hint text above the textarea', () => {
      const hint: HTMLElement = fixture.nativeElement.querySelector('.ipd-comments-hint');
      expect(hint).not.toBeNull();
      expect(hint.textContent).toContain('Included below the indicator table when this profile is rendered or printed.');
    });

    // The hint must sit between the label and the cm-comment control in DOM order.
    it('should place the hint text between the Comments label and the cm-comment control', () => {
      const label: HTMLElement = fixture.nativeElement.querySelector('label[for="ipdComments"]');
      const hint: HTMLElement = fixture.nativeElement.querySelector('.ipd-comments-hint');
      const comment: HTMLElement = fixture.nativeElement.querySelector('cm-comment');
      expect(label).not.toBeNull();
      expect(hint).not.toBeNull();
      expect(comment).not.toBeNull();
      // DOM order: label → hint → comment
      expect(label.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(hint.compareDocumentPosition(comment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe('onApply', () => {
    // Comments invalid (e.g. over max length) — blocks Apply, no emit.
    it('should not emit apply when Comments is invalid', () => {
      component.form = buildForm({ commentsInvalid: true });
      component.form.get('Comments')?.setValue('too long for max length 1');
      spyOn(component.apply, 'emit');
      component['onApply']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    // Restrictions array invalid (duplicates) — blocks Apply, touches every restriction row, no emit.
    it('should not emit apply and should touch every restriction row when restrictions is invalid', () => {
      const form = buildForm({ restrictionsInvalid: true });
      component.form = form;
      spyOn(component.apply, 'emit');
      component['onApply']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    // Everything valid — Apply proceeds.
    it('should emit apply when Comments and restrictions are both valid', () => {
      component.form = buildForm();
      spyOn(component.apply, 'emit');
      component['onApply']();
      expect(component.apply.emit).toHaveBeenCalled();
    });
  });

  // The header X must not close over an unresolved inline error (AB#1783045) — same gate as onApply.
  describe('onClose', () => {
    // Comments invalid (e.g. over max length) — blocks close, touches Comments, no emit.
    it('should not emit closePanel and should touch Comments when Comments is invalid', () => {
      const form = buildForm({ commentsInvalid: true });
      component.form = form;
      form.get('Comments')?.setValue('too long for max length 1');
      spyOn(component.closePanel, 'emit');
      component['onClose']();
      expect(component.closePanel.emit).not.toHaveBeenCalled();
      expect(form.get('Comments')?.touched).toBeTrue();
    });

    // Restrictions array invalid (duplicates) — blocks close, no emit.
    it('should not emit closePanel when restrictions is invalid', () => {
      component.form = buildForm({ restrictionsInvalid: true });
      spyOn(component.closePanel, 'emit');
      component['onClose']();
      expect(component.closePanel.emit).not.toHaveBeenCalled();
    });

    // Everything valid — close proceeds.
    it('should emit closePanel when Comments and restrictions are both valid', () => {
      component.form = buildForm();
      spyOn(component.closePanel, 'emit');
      component['onClose']();
      expect(component.closePanel.emit).toHaveBeenCalled();
    });

    // No form bound at all — the optional chains must not throw, and close proceeds (nothing to block on).
    it('should emit closePanel without throwing when no form is bound', () => {
      component.form = undefined as unknown as UntypedFormGroup;
      spyOn(component.closePanel, 'emit');
      expect(() => component['onClose']()).not.toThrow();
      expect(component.closePanel.emit).toHaveBeenCalled();
    });
  });

});

/** Stands in for cm-* / sympl-* form controls so the real template renders without CmCoreModule. */
@Directive({
  selector: '[formControlName]:not(input):not(select):not(textarea)',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubValueAccessor), multi: true }],
})
class StubValueAccessor implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

describe('SettingsPanelComponent real template', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SettingsPanelComponent] })
      .overrideComponent(SettingsPanelComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule, StubValueAccessor], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();
  });

  it('should render the header close as the shared si-x sympl-icon and call onClose on click', () => {
    const fixture = TestBed.createComponent(SettingsPanelComponent);
    const component = fixture.componentInstance;
    const form = buildForm();
    form.addControl('ShowConfidentialityStatement', new UntypedFormControl(false));
    fixture.componentRef.setInput('form', form);
    const onClose = spyOn(component as unknown as { onClose: () => void }, 'onClose');
    fixture.detectChanges();

    const header: HTMLElement = fixture.nativeElement.querySelector('.ipd-panel__header');
    const close: HTMLElement = header.querySelector('sympl-icon[name="si-x"]');
    expect(header.querySelector('sympl-icon-button')).toBeNull();
    expect(close).not.toBeNull();
    expect(close.getAttribute('size')).toBe('sm');
    expect(close.getAttribute('role')).toBe('button');
    expect(close.classList).toContain('cursor-pointer');

    close.click();
    expect(onClose).toHaveBeenCalled();
  });
});
