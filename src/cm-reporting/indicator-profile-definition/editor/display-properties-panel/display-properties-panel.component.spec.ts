import { SimpleChanges } from '@angular/core';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { DEFAULT_TEXT_COLOR } from '../indicator-profile-format';
import { DisplayPropertiesPanelComponent } from './display-properties-panel.component';

/** Builds a row shaped like `IndicatorProfileEditorComponent.buildIndicatorRow`'s output. */
const buildRow = (
  opts: {
    isLabel?: boolean;
    color?: string;
    fontStyle?: string;
    fontSize?: string;
    labelText?: string;
    indicatorName?: string;
  } = {}
): UntypedFormGroup =>
  new UntypedFormGroup({
    Indicator: new UntypedFormControl(
      opts.indicatorName ? { OID: 1, Name: opts.indicatorName, Code: '' } : { OID: 0, Name: '', Code: '' }
    ),
    LabelText: new UntypedFormControl(opts.labelText ?? ''),
    FontName: new UntypedFormControl(''),
    FontStyle: new UntypedFormControl(opts.fontStyle ?? ''),
    FontSize: new UntypedFormControl(opts.fontSize ?? ''),
    Color: new UntypedFormControl(opts.color ?? ''),
    FontScript: new UntypedFormControl(''),
    SubHeading: new UntypedFormControl(''),
    __isLabel: new UntypedFormControl(opts.isLabel ?? false),
    __prevOID: new UntypedFormControl(0),
  });

/** Triggers ngOnChanges the way Angular would when `row` or `isInquiry` changes. */
const triggerRowChange = (component: DisplayPropertiesPanelComponent): void => {
  component.ngOnChanges({ row: {} } as unknown as SimpleChanges);
};

describe('DisplayPropertiesPanelComponent', () => {
  let component: DisplayPropertiesPanelComponent;

  // No injected services — a plain instance is enough; the component builds its own form/validators internally.
  beforeEach(() => {
    component = new DisplayPropertiesPanelComponent();
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------
  describe('initial state', () => {
    it('should default isInquiry to false and expose the Normal/Bold weight options', () => {
      expect(component.isInquiry).toBeFalse();
      expect(component.weightOptions.map((o) => o.key)).toEqual(['normal', 'bold']);
    });

    it('should expose the min/max font size constants', () => {
      expect(component.minSize).toBe(5);
      expect(component.maxSize).toBe(25);
    });
  });

  // ---------------------------------------------------------------------------
  // ngOnChanges / loadFromRow
  // ---------------------------------------------------------------------------
  describe('ngOnChanges / loadFromRow', () => {
    // A label row: LabelText stays enabled (it IS the display text, legacy makes it editable).
    it('should load a label row and keep LabelText enabled', () => {
      component.row = buildRow({ isLabel: true, labelText: 'Section A' });
      triggerRowChange(component);
      expect(component['isLabel']()).toBeTrue();
      expect(component['previewText']()).toBe('Section A');
      expect(component['form'].get('LabelText')?.disabled).toBeFalse();
    });

    // A real indicator row: LabelText is read-only (its text is the dictionary term, not user-typed).
    it('should load an indicator row, preview its dictionary name, and disable LabelText', () => {
      component.row = buildRow({ indicatorName: 'Falls with Injury' });
      triggerRowChange(component);
      expect(component['isLabel']()).toBeFalse();
      expect(component['previewText']()).toBe('Falls with Injury');
      expect(component['form'].get('LabelText')?.disabled).toBeTrue();
    });

    // Bold flag on the row seeds the weight signal and preview.
    it('should seed the weight signal from a Bold FontStyle', () => {
      component.row = buildRow({ fontStyle: 'Bold' });
      triggerRowChange(component);
      expect(component['weight']()).toBe('bold');
    });

    // No Bold flag — weight defaults to normal.
    it('should default the weight signal to normal when FontStyle has no Bold flag', () => {
      component.row = buildRow({ fontStyle: 'Italic' });
      triggerRowChange(component);
      expect(component['weight']()).toBe('normal');
    });

    // Inquiry mode disables the whole form.
    it('should disable the whole form when isInquiry is true', () => {
      component.row = buildRow();
      component.isInquiry = true;
      triggerRowChange(component);
      expect(component['form'].disabled).toBeTrue();
    });

    // Not inquiry — the form is enabled (though LabelText may still be disabled per the label/indicator rule).
    it('should enable the form when isInquiry is false', () => {
      component.row = buildRow({ isLabel: true });
      component.isInquiry = false;
      triggerRowChange(component);
      expect(component['form'].get('Color')?.disabled).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // Live preview handlers
  // ---------------------------------------------------------------------------
  describe('onColorPicked', () => {
    // Sets the form value lowercased and touched; the preview reflects the raw picked value.
    it('should lowercase the form value, mark it touched, and update the preview', () => {
      component.row = buildRow();
      triggerRowChange(component);
      component['onColorPicked']('#FF8800');
      expect(component['form'].get('Color')?.value).toBe('#ff8800');
      expect(component['form'].get('Color')?.touched).toBeTrue();
      expect(component['previewColor']()).toBe('#FF8800');
    });
  });

  describe('onColorTyped', () => {
    // A valid typed hex updates the preview.
    it('should update the preview when the typed Color is valid', () => {
      component.row = buildRow();
      triggerRowChange(component);
      component['form'].get('Color')?.setValue('#112233');
      component['onColorTyped']();
      expect(component['previewColor']()).toBe('#112233');
    });

    // An invalid typed value (fails hexCode()) must not update the preview.
    it('should leave the preview unchanged when the typed Color is invalid', () => {
      component.row = buildRow({ color: '&h000000' }); // decodes to #000000 as the initial preview
      triggerRowChange(component);
      const before = component['previewColor']();
      component['form'].get('Color')?.setValue('not-a-colour');
      component['onColorTyped']();
      expect(component['previewColor']()).toBe(before);
    });
  });

  describe('onSizeTyped', () => {
    // Mirrors the raw FontSize control value into the preview, valid or not (the preview computed() clamps it).
    it('should mirror the FontSize control value into the preview', () => {
      component.row = buildRow();
      triggerRowChange(component);
      component['form'].get('FontSize')?.setValue('14');
      component['onSizeTyped']();
      expect(component['previewSize']()).toBe('14');
    });
  });

  describe('onLabelTyped', () => {
    it('should mirror the LabelText control value into the preview', () => {
      component.row = buildRow({ isLabel: true });
      triggerRowChange(component);
      component['form'].get('LabelText')?.setValue('New heading');
      component['onLabelTyped']();
      expect(component['previewText']()).toBe('New heading');
    });
  });

  describe('onWeight', () => {
    // "bold" detail sets the weight signal to bold.
    it('should set weight to bold when the event detail is "bold"', () => {
      component['onWeight']({ detail: 'bold' } as CustomEvent<string>);
      expect(component['weight']()).toBe('bold');
    });

    // Any other detail (including "normal") sets weight to normal.
    it('should set weight to normal for any other event detail', () => {
      component['weight'].set('bold');
      component['onWeight']({ detail: 'normal' } as CustomEvent<string>);
      expect(component['weight']()).toBe('normal');
    });
  });

  // ---------------------------------------------------------------------------
  // showError / errorText
  // ---------------------------------------------------------------------------
  describe('showError / errorText', () => {
    // A valid control shows no error.
    it('should not show an error for a valid control', () => {
      component.row = buildRow();
      triggerRowChange(component);
      expect(component['showError']('Color')).toBeFalsy();
    });

    // An invalid control (fails hexCode()) always shows — this panel calls Utilities.hasError with submittedInvalid=true.
    it('should show an error for an invalid control', () => {
      component.row = buildRow();
      triggerRowChange(component);
      component['form'].get('Color')?.setValue('not-a-colour');
      component['form'].get('Color')?.markAsTouched();
      // `Utilities.validationError` has no mapped message for `hexcode` specifically, so errorText legitimately
      // returns '' here — that's a real, pre-existing gap in the shared helper, not this component's bug.
      // showError (which only checks error *presence*, not message text) is still true either way.
      expect(component['showError']('Color')).toBeTruthy();
      expect(component['errorText']('Color', 'Text Color')).toBe('');
    });

    // A required-type error (e.g. an empty Label text) DOES have a mapped message in Utilities.validationError.
    it('should show a mapped error message for a required-type error', () => {
      component.row = buildRow({ isLabel: true, labelText: '' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.setErrors({ required: true });
      component['form'].get('LabelText')?.markAsTouched();
      expect(component['showError']('LabelText')).toBeTruthy();
      expect(component['errorText']('LabelText', 'Label text')).not.toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // onApply
  // ---------------------------------------------------------------------------
  describe('onApply', () => {
    // Inquiry mode refuses Apply outright, before even touching the form.
    it('should do nothing when isInquiry is true', () => {
      component.row = buildRow();
      component.isInquiry = true;
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['onApply']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    // A label row with an empty (or whitespace-only) Label text is force-invalidated and blocks Apply.
    it('should block Apply when a label row has an empty Label text', () => {
      component.row = buildRow({ isLabel: true, labelText: '' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.setValue('   ');
      spyOn(component.apply, 'emit');
      component['onApply']();
      expect(component.apply.emit).not.toHaveBeenCalled();
      expect(component['form'].get('LabelText')?.hasError('required')).toBeTrue();
    });

    // An otherwise-invalid form (e.g. bad Color) blocks Apply.
    it('should block Apply when the form is invalid', () => {
      component.row = buildRow();
      triggerRowChange(component);
      component['form'].get('Color')?.setValue('not-a-colour');
      spyOn(component.apply, 'emit');
      component['onApply']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    // No change from the loaded row — colorChanged and fontChanged are both false.
    it('should emit colorChanged/fontChanged as false when nothing changed from the loaded row', () => {
      component.row = buildRow({ color: '&h000000', fontStyle: 'Regular', fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['onApply']();
      const payload = (component.apply.emit as jasmine.Spy).calls.mostRecent().args[0] as {
        colorChanged: boolean;
        fontChanged: boolean;
      };
      expect(payload.colorChanged).toBeFalse();
      expect(payload.fontChanged).toBeFalse();
    });

    // Changing the colour sets colorChanged true and reports the new lowercase hex.
    it('should emit colorChanged true and the new colour when Color changed', () => {
      component.row = buildRow({ color: '&h000000' });
      triggerRowChange(component);
      component['form'].get('Color')?.setValue('#AABBCC');
      spyOn(component.apply, 'emit');
      component['onApply']();
      const payload = (component.apply.emit as jasmine.Spy).calls.mostRecent().args[0] as {
        color: string;
        colorChanged: boolean;
      };
      expect(payload.color).toBe('#aabbcc');
      expect(payload.colorChanged).toBeTrue();
    });

    // Changing the weight (bold) sets fontChanged true.
    it('should emit fontChanged true when the weight changed', () => {
      component.row = buildRow({ fontStyle: 'Regular' });
      triggerRowChange(component);
      component['onWeight']({ detail: 'bold' } as CustomEvent<string>);
      spyOn(component.apply, 'emit');
      component['onApply']();
      const payload = (component.apply.emit as jasmine.Spy).calls.mostRecent().args[0] as {
        bold: boolean;
        fontChanged: boolean;
      };
      expect(payload.bold).toBeTrue();
      expect(payload.fontChanged).toBeTrue();
    });

    // Changing the size sets fontChanged true.
    it('should emit fontChanged true when the size changed', () => {
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      component['form'].get('FontSize')?.setValue('14');
      spyOn(component.apply, 'emit');
      component['onApply']();
      const payload = (component.apply.emit as jasmine.Spy).calls.mostRecent().args[0] as {
        size: number;
        fontChanged: boolean;
      };
      expect(payload.size).toBe(14);
      expect(payload.fontChanged).toBeTrue();
    });

    // The emitted labelText always reflects the current (possibly disabled, via getRawValue-equivalent) control value.
    it('should emit the current LabelText for a label row', () => {
      component.row = buildRow({ isLabel: true, labelText: 'Old heading' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.setValue('New heading');
      spyOn(component.apply, 'emit');
      component['onApply']();
      const payload = (component.apply.emit as jasmine.Spy).calls.mostRecent().args[0] as { labelText: string };
      expect(payload.labelText).toBe('New heading');
    });
  });
});
