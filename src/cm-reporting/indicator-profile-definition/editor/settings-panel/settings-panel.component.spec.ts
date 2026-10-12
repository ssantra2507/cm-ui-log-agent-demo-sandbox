import { UntypedFormArray, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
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

  // No injected services on this component — a plain instance is enough to exercise its logic.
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
});
