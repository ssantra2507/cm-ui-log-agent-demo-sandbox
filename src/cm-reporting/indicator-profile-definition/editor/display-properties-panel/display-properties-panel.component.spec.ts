import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA, SimpleChanges } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormControl,
  UntypedFormGroup,
} from '@angular/forms';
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
  describe('following grid edits of the open row', () => {
    it('should update the label text and preview when the grid label field changes', () => {
      const row = buildRow({ isLabel: true, labelText: 'Old' });
      component.row = row;
      triggerRowChange(component);
      row.get('LabelText')?.setValue('New heading');
      expect(component['form'].get('LabelText')?.value).toBe('New heading');
      expect(component['previewText']()).toBe('New heading');
    });

    it('should update the preview when the grid indicator lookup picks a different indicator', () => {
      const row = buildRow({ indicatorName: 'Falls' });
      component.row = row;
      triggerRowChange(component);
      row.get('Indicator')?.setValue({ OID: 9, Name: 'Pressure injury', Code: 'PI' });
      expect(component['previewText']()).toBe('Pressure injury');
    });

    it('should load the newly selected row and stop following the previous one', () => {
      const first = buildRow({ isLabel: true, labelText: 'First' });
      const second = buildRow({ isLabel: true, labelText: 'Second' });
      component.row = first;
      triggerRowChange(component);
      component.row = second;
      triggerRowChange(component);
      expect(component['previewText']()).toBe('Second');
      first.get('LabelText')?.setValue('Changed first');
      expect(component['previewText']()).toBe('Second');
    });

    it('should stop following the row once destroyed', () => {
      const row = buildRow({ isLabel: true, labelText: 'Kept' });
      component.row = row;
      triggerRowChange(component);
      component.ngOnDestroy();
      row.get('LabelText')?.setValue('Ignored');
      expect(component['previewText']()).toBe('Kept');
    });
  });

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
  // Live preview handlers — there is no Apply button; each one both updates the preview AND, when its field
  // (and every other gating field) is currently valid, calls emitChange() to write straight onto the row.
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

    // A picked colour is always a valid hex, so it emits immediately — no Apply click needed.
    it('should emit apply with the new lowercase colour', () => {
      component.row = buildRow({ color: '&h000000' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['onColorPicked']('#AABBCC');
      expect(component.apply.emit).toHaveBeenCalledWith(
        jasmine.objectContaining({ color: '#aabbcc', colorChanged: true })
      );
    });

    it('should not emit while isInquiry is true', () => {
      component.row = buildRow();
      component.isInquiry = true;
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['onColorPicked']('#AABBCC');
      expect(component.apply.emit).not.toHaveBeenCalled();
    });
  });

  describe('onColorTyped', () => {
    // A valid typed hex updates the preview and emits.
    it('should update the preview and emit when the typed Color is valid', () => {
      component.row = buildRow({ color: '&h000000' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('Color')?.setValue('#112233');
      component['onColorTyped']();
      expect(component['previewColor']()).toBe('#112233');
      expect(component.apply.emit).toHaveBeenCalledWith(jasmine.objectContaining({ color: '#112233' }));
    });

    // An invalid typed value (fails hexCode()) must not update the preview or emit.
    it('should leave the preview unchanged and not emit when the typed Color is invalid', () => {
      component.row = buildRow({ color: '&h000000' }); // decodes to #000000 as the initial preview
      triggerRowChange(component);
      const before = component['previewColor']();
      spyOn(component.apply, 'emit');
      component['form'].get('Color')?.setValue('not-a-colour');
      component['onColorTyped']();
      expect(component['previewColor']()).toBe(before);
      expect(component.apply.emit).not.toHaveBeenCalled();
    });
  });

  describe('font size entry', () => {
    // Typing "10" after the default "8.25" in a 5-char box produced "8.251", which used to save as-is.
    it('should reject a size appended onto the existing value (8.251) and not emit it', () => {
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('FontSize')?.setValue('8.251');
      component['onSizeTyped']();
      expect(component['form'].get('FontSize')?.hasError('pattern')).toBeTrue();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    it('should accept and emit a typed 10, and the row should reload as 10', () => {
      const row = buildRow({ fontSize: '8.25' });
      component.row = row;
      triggerRowChange(component);
      let emitted: number | undefined;
      component.apply.subscribe((change) => (emitted = change.size));
      component['form'].get('FontSize')?.setValue('10');
      component['onSizeTyped']();
      expect(emitted).toBe(10);

      row.get('FontSize')?.setValue('10');
      triggerRowChange(component);
      expect(component['form'].get('FontSize')?.value).toBe('10');
    });

    for (const ok of ['8.25', '9.75', '12', '25']) {
      it(`should accept ${ok}`, () => {
        component['form'].get('FontSize')?.setValue(ok);
        expect(component['form'].get('FontSize')?.valid).toBeTrue();
      });
    }

    it('should select the whole value on focus so typing replaces it', () => {
      const input = document.createElement('input');
      input.value = '8.25';
      const select = spyOn(input, 'select');
      component['selectAllOnFocus']({ target: input } as unknown as FocusEvent);
      expect(select).toHaveBeenCalled();
    });

    it('should not select a read-only input on focus', () => {
      const input = document.createElement('input');
      input.readOnly = true;
      const select = spyOn(input, 'select');
      component['selectAllOnFocus']({ target: input } as unknown as FocusEvent);
      expect(select).not.toHaveBeenCalled();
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

    it('should emit apply when the typed FontSize is valid', () => {
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('FontSize')?.setValue('14');
      component['onSizeTyped']();
      expect(component.apply.emit).toHaveBeenCalledWith(jasmine.objectContaining({ size: 14, fontChanged: true }));
    });

    it('should not emit when the typed FontSize is out of range', () => {
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('FontSize')?.setValue('999');
      component['onSizeTyped']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    // Any currently-invalid gating field (Color here) blocks emission even from a handler whose OWN field
    // just became valid — emitChange re-validates every gating field together, not just the one that changed.
    it('should block emission while Color is currently invalid, even though FontSize itself is valid', () => {
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      component['form'].get('Color')?.setValue('not-a-colour');
      spyOn(component.apply, 'emit');
      component['form'].get('FontSize')?.setValue('14');
      component['onSizeTyped']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });
  });

  describe('LabelText max length', () => {
    it('should accept 60 characters and reject 61', () => {
      const control = component['form'].get('LabelText');
      control?.setValue('a'.repeat(60));
      expect(control?.hasError('maxlength')).toBeFalse();
      control?.setValue('a'.repeat(61));
      expect(control?.hasError('maxlength')).toBeTrue();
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

    it('should emit apply with the new label text for a label row', () => {
      component.row = buildRow({ isLabel: true, labelText: 'Old heading' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('LabelText')?.setValue('New heading');
      component['onLabelTyped']();
      expect(component.apply.emit).toHaveBeenCalledWith(jasmine.objectContaining({ labelText: 'New heading' }));
    });

    it('should not emit when the label row’s text is blank', () => {
      component.row = buildRow({ isLabel: true, labelText: 'Old heading' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('LabelText')?.setValue('   ');
      component['onLabelTyped']();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });
  });

  describe('labelTextChange (mirrors label text to the grid)', () => {
    it('should emit a cleared (blank) label so the grid row clears too', () => {
      component.row = buildRow({ isLabel: true, labelText: 'erereerer' });
      triggerRowChange(component);
      const sent: string[] = [];
      component.labelTextChange.subscribe((t) => sent.push(t));
      spyOn(component.apply, 'emit');

      component['form'].get('LabelText')?.setValue('');
      component['onLabelTyped']();

      expect(sent).toEqual(['']);
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    it('should emit typed label text', () => {
      component.row = buildRow({ isLabel: true, labelText: 'A' });
      triggerRowChange(component);
      const emit = spyOn(component.labelTextChange, 'emit');
      component['form'].get('LabelText')?.setValue('Section B');
      component['onLabelTyped']();
      expect(emit).toHaveBeenCalledWith('Section B');
    });

    it('should not emit for an indicator row, in inquiry mode, or while a row loads', () => {
      const emit = spyOn(component.labelTextChange, 'emit');
      const form = component['form'];
      const reset = form.reset.bind(form);
      spyOn(form, 'reset').and.callFake((value?: unknown, options?: unknown) => {
        reset(value as never, options as never);
        component['onLabelTyped']();
      });
      component.row = buildRow({ isLabel: true, labelText: 'Loading' });
      triggerRowChange(component);

      component.row = buildRow({ indicatorName: 'Falls' });
      triggerRowChange(component);
      component['onLabelTyped']();

      component.isInquiry = true;
      component.row = buildRow({ isLabel: true, labelText: 'X' });
      triggerRowChange(component);
      component['onLabelTyped']();

      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe('labelMissing (Required on a cleared label)', () => {
    it('should show Required once the label text is cleared', () => {
      component.row = buildRow({ isLabel: true, labelText: 'ioio' });
      triggerRowChange(component);
      expect(component['labelMissing']()).toBeFalse();
      const control = component['form'].get('LabelText');
      control?.setValue('');
      control?.markAsDirty();
      expect(component['labelMissing']()).toBeTrue();
    });

    it('should treat whitespace-only text as missing', () => {
      component.row = buildRow({ isLabel: true, labelText: 'A' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.setValue('   ');
      component['form'].get('LabelText')?.markAsDirty();
      expect(component['labelMissing']()).toBeTrue();
    });

    it('should not show Required on a blank label that was not edited yet', () => {
      component.row = buildRow({ isLabel: true, labelText: '' });
      triggerRowChange(component);
      expect(component['labelMissing']()).toBeFalse();
    });

    it('should never show Required for an indicator row or in inquiry mode', () => {
      component.row = buildRow({ indicatorName: 'Falls' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.markAsDirty();
      expect(component['labelMissing']()).toBeFalse();

      component.isInquiry = true;
      component.row = buildRow({ isLabel: true, labelText: '' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.markAsDirty();
      expect(component['labelMissing']()).toBeFalse();
    });

    it('should show Required again when a blank-label draft is restored', () => {
      component.row = buildRow({ isLabel: true, labelText: 'Saved' });
      component.draft = { labelText: '', color: '#000000', fontSize: '8.25', bold: false };
      component.ngOnChanges({ row: {}, draft: {} } as unknown as SimpleChanges);
      expect(component['labelMissing']()).toBeTrue();
    });
  });

  describe('invalid entry draft (pill restore)', () => {
    it('should report the invalid entry as a draft, and null once it is valid again', () => {
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      const drafts: unknown[] = [];
      component.draftChange.subscribe((d) => drafts.push(d));

      component['form'].get('FontSize')?.setValue('99');
      expect(drafts.pop()).toEqual(jasmine.objectContaining({ fontSize: '99' }));

      component['form'].get('FontSize')?.setValue('10');
      expect(drafts.pop()).toBeNull();
    });

    it('should report a blank label as a draft', () => {
      component.row = buildRow({ isLabel: true, labelText: 'A' });
      triggerRowChange(component);
      let draft: unknown;
      component.draftChange.subscribe((d) => (draft = d));
      component['form'].get('LabelText')?.setValue('');
      expect(draft).toEqual(jasmine.objectContaining({ labelText: '' }));
    });

    it('should not report a draft while a row is loading', () => {
      const emit = spyOn(component.draftChange, 'emit');
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      expect(emit).not.toHaveBeenCalled();
    });

    it('should put a restored draft back on screen with its errors, without applying it', () => {
      spyOn(component.apply, 'emit');
      component.row = buildRow({ isLabel: true, labelText: 'Saved', fontSize: '8.25' });
      component.draft = { labelText: 'Typed', color: '#zz', fontSize: '99', bold: true };
      component.ngOnChanges({ row: {}, draft: {} } as unknown as SimpleChanges);

      expect(component['form'].get('LabelText')?.value).toBe('Typed');
      expect(component['form'].get('Color')?.value).toBe('#zz');
      expect(component['form'].get('FontSize')?.value).toBe('99');
      expect(component['weight']()).toBe('bold');
      expect(component['showError']('Color')).toBeTrue();
      expect(component['showError']('FontSize')).toBeTrue();
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    it('should not apply a draft in inquiry mode', () => {
      component.isInquiry = true;
      component.row = buildRow({ fontSize: '8.25' });
      component.draft = { labelText: '', color: '#000000', fontSize: '99', bold: false };
      component.ngOnChanges({ row: {}, draft: {} } as unknown as SimpleChanges);
      expect(component['form'].get('FontSize')?.value).toBe('8.25');
    });
  });

  describe('switching between rows', () => {
    // cm-text fires (changed) synchronously when the form writes a value into it — mimic that during reset.
    const fireCmTextChangesDuringReset = (): void => {
      const form = component['form'];
      const reset = form.reset.bind(form);
      spyOn(form, 'reset').and.callFake((value?: unknown, options?: unknown) => {
        reset(value as never, options as never);
        component['onLabelTyped']();
        component['onColorTyped']();
        component['onSizeTyped']();
      });
    };

    it('should not apply anything to a row just because it was loaded', () => {
      fireCmTextChangesDuringReset();
      spyOn(component.apply, 'emit');
      component.row = buildRow({ isLabel: true, labelText: 'A', color: '&hff0000', fontSize: '12', fontStyle: 'Bold' });
      triggerRowChange(component);
      component.row = buildRow({ isLabel: true, labelText: 'B', fontSize: '9.75' });
      triggerRowChange(component);
      expect(component.apply.emit).not.toHaveBeenCalled();
    });

    it("should show each row's own values when switching back and forth", () => {
      const a = buildRow({ isLabel: true, labelText: 'A', color: '&hff0000', fontSize: '12', fontStyle: 'Bold' });
      const b = buildRow({ isLabel: true, labelText: 'B', fontSize: '9.75' });
      for (const [row, text, size, weight] of [
        [a, 'A', '12', 'bold'],
        [b, 'B', '9.75', 'normal'],
        [a, 'A', '12', 'bold'],
      ] as const) {
        component.row = row;
        triggerRowChange(component);
        expect(component['form'].get('LabelText')?.value).toBe(text);
        expect(component['form'].get('FontSize')?.value).toBe(size);
        expect(component['weight']()).toBe(weight);
      }
    });

    it('should still apply a real edit made after the row has loaded', () => {
      fireCmTextChangesDuringReset();
      component.row = buildRow({ fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('FontSize')?.setValue('14');
      component['onSizeTyped']();
      expect(component.apply.emit).toHaveBeenCalledWith(jasmine.objectContaining({ size: 14, fontChanged: true }));
    });

    it('should ignore a radio-group event that repeats the current weight (fired on row switch)', () => {
      component.row = buildRow({ fontStyle: 'Bold' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['onWeight']({ detail: 'bold' } as CustomEvent<string>);
      expect(component.apply.emit).not.toHaveBeenCalled();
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

    it('should emit apply with the new bold flag', () => {
      component.row = buildRow({ fontStyle: 'Regular' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['onWeight']({ detail: 'bold' } as CustomEvent<string>);
      expect(component.apply.emit).toHaveBeenCalledWith(jasmine.objectContaining({ bold: true, fontChanged: true }));
    });

    // A label row with blank text blocks emission from onWeight too — the label check in emitChange applies
    // to every handler, not just onLabelTyped.
    it('should not emit when a label row’s text is currently blank', () => {
      component.row = buildRow({ isLabel: true, labelText: '' });
      triggerRowChange(component);
      component['form'].get('LabelText')?.setValue('');
      spyOn(component.apply, 'emit');
      component['onWeight']({ detail: 'bold' } as CustomEvent<string>);
      expect(component.apply.emit).not.toHaveBeenCalled();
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
  // onClose — the header X must not close over an unresolved inline error (AB#1783045).
  // ---------------------------------------------------------------------------
  describe('onClose', () => {
    it('should emit closePanel when the form is valid', () => {
      component.row = buildRow({ color: '&h000000', fontStyle: 'Regular', fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.closePanel, 'emit');
      component['onClose']();
      expect(component.closePanel.emit).toHaveBeenCalled();
    });

    it('should not emit closePanel and should mark every field touched when the form is invalid', () => {
      component.row = buildRow({ color: '&h000000', fontStyle: 'Regular', fontSize: '8.25' });
      triggerRowChange(component);
      component['form'].get('Color')?.setValue('not-a-colour');
      spyOn(component.closePanel, 'emit');
      component['onClose']();
      expect(component.closePanel.emit).not.toHaveBeenCalled();
      expect(component['form'].get('Color')?.touched).toBeTrue();
      expect(component['form'].get('FontSize')?.touched).toBeTrue();
    });

    it('should not emit closePanel when a required field (FontSize) is blank', () => {
      component.row = buildRow({ color: '&h000000', fontStyle: 'Regular', fontSize: '8.25' });
      triggerRowChange(component);
      component['form'].get('FontSize')?.setValue('');
      spyOn(component.closePanel, 'emit');
      component['onClose']();
      expect(component.closePanel.emit).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // emitChange — no-change / changed payload shape (exercised through the handlers, there is no Apply button)
  // ---------------------------------------------------------------------------
  describe('emitChange payload', () => {
    // No change from the loaded row — colorChanged and fontChanged are both false.
    it('should report colorChanged/fontChanged as false when a field is re-set to its loaded value', () => {
      component.row = buildRow({ color: '&h000000', fontStyle: 'Regular', fontSize: '8.25' });
      triggerRowChange(component);
      spyOn(component.apply, 'emit');
      component['form'].get('Color')?.setValue('#000000');
      component['onColorTyped']();
      const payload = (component.apply.emit as jasmine.Spy).calls.mostRecent().args[0] as {
        colorChanged: boolean;
        fontChanged: boolean;
      };
      expect(payload.colorChanged).toBeFalse();
      expect(payload.fontChanged).toBeFalse();
    });
  });
});

/** Stands in for cm-* form controls so the real template renders without CmCoreModule's service chain. */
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

describe('DisplayPropertiesPanelComponent template', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DisplayPropertiesPanelComponent] })
      .overrideComponent(DisplayPropertiesPanelComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule, StubValueAccessor], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();
  });

  it('should render the header close as the shared si-x sympl-icon and call onClose on click', () => {
    const fixture = TestBed.createComponent(DisplayPropertiesPanelComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('row', buildRow({ indicatorName: 'Falls' }));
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
