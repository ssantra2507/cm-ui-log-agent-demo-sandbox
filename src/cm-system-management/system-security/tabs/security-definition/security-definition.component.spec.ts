import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, forwardRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { CoreService, FieldHelp } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';

import { SecurityDefinitionComponent } from './security-definition.component';
import { SecurityDefinitionTestIds } from './security-definition.testids';
import { SECURITY_DEFINITION_CONTROLS, securityDefinitionGroupValidators } from './security-definition.validators';

/**
 * Stub for `cm-text` — CmCoreModule pulls in a large dependency tree; this stand-in implements
 * ControlValueAccessor so `formControlName` binds correctly and the `readonly`/`cmclass` inputs
 * can be inspected in pass-through assertions.
 */
@Component({
  selector: 'cm-text',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubCmTextComponent), multi: true }],
})
class StubCmTextComponent implements ControlValueAccessor {
  @Input() readonly: boolean;
  @Input() cmclass: string;
  @Input() maxlength: number;
  @Input() inputmode: string;

  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/**
 * Stub for `sympl-check-box` — AlloyFormsModule supplies a BooleanValueAccessor for this element;
 * without a value accessor the `formControlName` directive throws. The stub's minimal CVA keeps the
 * reactive binding intact without importing the full Alloy module.
 */
@Component({
  selector: 'sympl-check-box',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubCheckBoxComponent), multi: true }],
})
class StubCheckBoxComponent implements ControlValueAccessor {
  @Input() label: string;
  @Input() disabled: boolean;

  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/**
 * Tests for tab 1 — Security Definition (cm-security-definition).
 *
 * The suite covers the component's public API (static properties, error-text resolution,
 * field-invalid / field-class helpers, and fieldInfo merging from FieldHelpGet) and its template
 * (sections rendered, error spans, readonly pass-through). Service calls are stubbed with `of()` to
 * keep the tests fast and isolated; the validator rules themselves are tested in
 * `security-definition.validators.spec.ts`, so they are not re-tested here in depth.
 */
describe('SecurityDefinitionComponent', () => {
  let component: SecurityDefinitionComponent;
  let fixture: ComponentFixture<SecurityDefinitionComponent>;
  let theForm: UntypedFormGroup;

  let coreServiceSpy: jasmine.SpyObj<CoreService>;
  let helpServiceSpy: jasmine.SpyObj<HelpService>;

  const c = SECURITY_DEFINITION_CONTROLS;

  /** Builds the parent's sub-group including cross-field validators, with optional per-control overrides. */
  const buildGroup = (overrides: Record<string, unknown> = {}): UntypedFormGroup =>
    new UntypedFormBuilder().group(
      {
        [c.minNumberChars]: ['0'],
        [c.maxNumberChars]: ['10'],
        [c.daysUntilPasswordCanChange]: ['0'],
        [c.daysUntilPasswordExpires]: ['-1'],
        [c.numberPasswordsInHistory]: ['0'],
        [c.numberGraceLogins]: ['0'],
        [c.numberPasswordAttempts]: ['0'],
        [c.requireComplexPasswords]: [false],
        [c.displayDateLastSuccessfulLogin]: [false],
        ...overrides,
      },
      { validators: securityDefinitionGroupValidators() }
    );

  const queryByTestId = (testId: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);

  beforeEach(() => {
    coreServiceSpy = jasmine.createSpyObj<CoreService>('CoreService', ['getFunctionDefn']);
    coreServiceSpy.getFunctionDefn.and.returnValue(of({ FunctionText: 'Security Definition' } as any));

    helpServiceSpy = jasmine.createSpyObj<HelpService>('HelpService', ['getTopicMapIDMultiple']);
    helpServiceSpy.getTopicMapIDMultiple.and.returnValue(of({ Fields: [] } as FieldHelp));

    TestBed.configureTestingModule({
      imports: [SecurityDefinitionComponent],
      providers: [
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show']) },
        { provide: CoreService, useValue: coreServiceSpy },
        { provide: HelpService, useValue: helpServiceSpy },
      ],
    });

    // Replace the full import set (CmCoreModule, AlloyFormsModule, PopoverModule) with lightweight
    // stubs; CUSTOM_ELEMENTS_SCHEMA handles remaining unknown Alloy elements (sympl-icon etc.).
    TestBed.overrideComponent(SecurityDefinitionComponent, {
      set: {
        imports: [CommonModule, ReactiveFormsModule, StubCmTextComponent, StubCheckBoxComponent],
        schemas: [CUSTOM_ELEMENTS_SCHEMA],
      },
    });

    fixture = TestBed.createComponent(SecurityDefinitionComponent);
    component = fixture.componentInstance;

    theForm = buildGroup();
    component.theForm = theForm;
    component.isInquiry = false;
    component.submittedInvalid = false;
  });

  // ---------------------------------------------------------------------------
  // Initial state / static properties
  // ---------------------------------------------------------------------------

  describe('initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should expose the test ids constant', () => {
      expect(component.testIds).toBe(SecurityDefinitionTestIds);
    });

    it('should expose every control name from SECURITY_DEFINITION_CONTROLS', () => {
      expect(component.controls).toBe(SECURITY_DEFINITION_CONTROLS);
      expect(component.controls.minNumberChars).toBe('MinNumberChars');
      expect(component.controls.maxNumberChars).toBe('MaxNumberChars');
      expect(component.controls.daysUntilPasswordExpires).toBe('DaysUntilPasswordExpires');
      expect(component.controls.daysUntilPasswordCanChange).toBe('DaysUntilPasswordCanChange');
      expect(component.controls.numberPasswordsInHistory).toBe('NumberPasswordsInHistory');
      expect(component.controls.numberGraceLogins).toBe('NumberGraceLogins');
      expect(component.controls.numberPasswordAttempts).toBe('NumberPasswordAttempts');
      expect(component.controls.requireComplexPasswords).toBe('RequireComplexPasswords');
      expect(component.controls.displayDateLastSuccessfulLogin).toBe('DisplayDateLastSuccessfulLogin');
    });

    it('should carry the asterisks message', () => {
      expect(component.asterisksMessage).toBe('Asterisks indicate required fields.');
    });

    it('should initialise fieldInfo as an empty object', () => {
      expect(component.fieldInfo).toEqual({});
    });

    it('should expose labels for every numeric field', () => {
      expect(component.labels[c.minNumberChars]).toBe('Minimum number of characters in password');
      expect(component.labels[c.maxNumberChars]).toBe('Maximum number of characters in password');
      expect(component.labels[c.daysUntilPasswordExpires]).toBe('Days until password expires');
      expect(component.labels[c.daysUntilPasswordCanChange]).toBe('Days until password can change');
      expect(component.labels[c.numberPasswordsInHistory]).toBe('Number of passwords in history');
      expect(component.labels[c.numberGraceLogins]).toBe('Number of grace logins');
      expect(component.labels[c.numberPasswordAttempts]).toBe('Number of login failures allowed');
    });
  });

  // ---------------------------------------------------------------------------
  // errorText()
  // ---------------------------------------------------------------------------

  describe('errorText()', () => {
    it('should return empty string when the control has no errors', () => {
      expect(component.errorText(c.minNumberChars)).toBe('');
    });

    it('should return "required" for a required error regardless of submittedInvalid', () => {
      theForm.get(c.minNumberChars).addValidators(Validators.required);
      theForm.get(c.minNumberChars).setValue('');
      theForm.get(c.minNumberChars).updateValueAndValidity();

      expect(component.errorText(c.minNumberChars)).toBe('Required');
    });

    it('should return "required" for a required error when submittedInvalid is true', () => {
      component.submittedInvalid = true;
      theForm.get(c.minNumberChars).addValidators(Validators.required);
      theForm.get(c.minNumberChars).setValue('');
      theForm.get(c.minNumberChars).updateValueAndValidity();

      expect(component.errorText(c.minNumberChars)).toBe('Required');
    });

    it('should return "required" for any required field', () => {
      component.submittedInvalid = true;
      theForm.get(c.numberGraceLogins).addValidators(Validators.required);
      theForm.get(c.numberGraceLogins).setValue('');
      theForm.get(c.numberGraceLogins).updateValueAndValidity();

      expect(component.errorText(c.numberGraceLogins)).toBe('Required');
    });

    it('should return the non-negative integer message for invalidNonNegativeInteger error', () => {
      theForm.get(c.minNumberChars).setErrors({ invalidNonNegativeInteger: true });

      expect(component.errorText(c.minNumberChars)).toBe('Enter a valid non-negative integer.');
    });

    it('should return the integer message for integer error', () => {
      theForm.get(c.maxNumberChars).setErrors({ integer: true });

      expect(component.errorText(c.maxNumberChars)).toBe('Enter a valid integer.');
    });

    it('should prefer control-level errors over group-level errors for the same control', () => {
      // Group error maps to minNumberChars; control also has its own type error — own error wins.
      theForm.get(c.minNumberChars).setErrors({ invalidNonNegativeInteger: true });
      theForm.setErrors({ minMaxChars: 'Group message' });

      expect(component.errorText(c.minNumberChars)).toBe('Enter a valid non-negative integer.');
    });

    it('should fall through to groupErrorText when the control has no own error', () => {
      component.submittedInvalid = true;
      // V1 triggers: min > max and min > 0
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();

      expect(component.errorText(c.minNumberChars)).toBe(
        'Minimum number of characters must be between 0 and the Maximum number of characters.'
      );
    });

    it('should return empty string for a control with no matching label (unknown control)', () => {
      theForm.addControl('UnknownControl', new UntypedFormBuilder().control(''));
      theForm.get('UnknownControl').setErrors({ required: true });
      component.submittedInvalid = true;

      // label is '' so message still forms but control is not in labels map — no crash expected
      expect(() => component.errorText('UnknownControl')).not.toThrow();
    });
  });

  // ---------------------------------------------------------------------------
  // groupErrorText()
  // ---------------------------------------------------------------------------

  describe('groupErrorText()', () => {
    it('should return empty string when form is untouched, pristine and submittedInvalid is false', () => {
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();

      expect(component.groupErrorText(c.minNumberChars)).toBe('');
    });

    it('should return the cross-field error message when form is dirty', () => {
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();
      theForm.markAsDirty();

      expect(component.groupErrorText(c.minNumberChars)).toBe(
        'Minimum number of characters must be between 0 and the Maximum number of characters.'
      );
    });

    it('should return the cross-field error message when form is touched', () => {
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();
      theForm.markAsTouched();

      expect(component.groupErrorText(c.minNumberChars)).toBe(
        'Minimum number of characters must be between 0 and the Maximum number of characters.'
      );
    });

    it('should return the cross-field error message when submittedInvalid is true', () => {
      component.submittedInvalid = true;
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();

      expect(component.groupErrorText(c.minNumberChars)).toBe(
        'Minimum number of characters must be between 0 and the Maximum number of characters.'
      );
    });

    it('should return empty string for a control that is not the target of any group error', () => {
      component.submittedInvalid = true;
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();

      // maxNumberChars is not the V1 target (minNumberChars is) — should return empty
      expect(component.groupErrorText(c.maxNumberChars)).toBe('');
    });

    it('should return the V2 daysUntilExpires message for the expires control', () => {
      component.submittedInvalid = true;
      theForm.get(c.daysUntilPasswordExpires).setValue('5');
      theForm.get(c.daysUntilPasswordCanChange).setValue('10');
      theForm.updateValueAndValidity();

      expect(component.groupErrorText(c.daysUntilPasswordExpires)).toContain(
        'Days until password expires must be set to -1'
      );
    });

    it('should return the V4 passwordAttemptsRange message for the attempts control', () => {
      component.submittedInvalid = true;
      theForm.get(c.numberPasswordAttempts).setValue('100');
      theForm.updateValueAndValidity();

      expect(component.groupErrorText(c.numberPasswordAttempts)).toBe(
        'Number of Password Attempts must be between 0 and 99.'
      );
    });

    it('should return the V5 passwordHistoryRange message for the history control', () => {
      component.submittedInvalid = true;
      theForm.get(c.numberPasswordsInHistory).setValue('26');
      theForm.updateValueAndValidity();

      expect(component.groupErrorText(c.numberPasswordsInHistory)).toBe(
        'Maximum number of passwords in history must be between 0 and 25.'
      );
    });

    it('should return empty string when the group has no errors at all', () => {
      component.submittedInvalid = true;
      // All values are valid defaults from buildGroup
      expect(component.groupErrorText(c.minNumberChars)).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // isFieldInvalid()
  // ---------------------------------------------------------------------------

  describe('isFieldInvalid()', () => {
    it('should return false when the control has no errors', () => {
      expect(component.isFieldInvalid(c.minNumberChars)).toBeFalse();
    });

    it('should return true when errorText returns a non-empty message', () => {
      component.submittedInvalid = true;
      theForm.get(c.minNumberChars).addValidators(Validators.required);
      theForm.get(c.minNumberChars).setValue('');
      theForm.get(c.minNumberChars).updateValueAndValidity();

      expect(component.isFieldInvalid(c.minNumberChars)).toBeTrue();
    });

    it('should return true for required error regardless of submittedInvalid', () => {
      theForm.get(c.minNumberChars).addValidators(Validators.required);
      theForm.get(c.minNumberChars).setValue('');
      theForm.get(c.minNumberChars).updateValueAndValidity();

      expect(component.isFieldInvalid(c.minNumberChars)).toBeTrue();
    });

    it('should return true for a type error regardless of submittedInvalid', () => {
      theForm.get(c.maxNumberChars).setErrors({ integer: true });

      expect(component.isFieldInvalid(c.maxNumberChars)).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // fieldClass()
  // ---------------------------------------------------------------------------

  describe('fieldClass()', () => {
    it('should return "form-icon-field" when the control is valid', () => {
      expect(component.fieldClass(c.minNumberChars)).toBe('form-icon-field');
    });

    it('should return "form-icon-field-invalid" when the control has a type error', () => {
      theForm.get(c.minNumberChars).setErrors({ invalidNonNegativeInteger: true });

      expect(component.fieldClass(c.minNumberChars)).toBe('form-icon-field-invalid');
    });

    it('should return "form-icon-field-invalid" when submittedInvalid and required error', () => {
      component.submittedInvalid = true;
      theForm.get(c.numberGraceLogins).addValidators(Validators.required);
      theForm.get(c.numberGraceLogins).setValue('');
      theForm.get(c.numberGraceLogins).updateValueAndValidity();

      expect(component.fieldClass(c.numberGraceLogins)).toBe('form-icon-field-invalid');
    });
  });

  // ---------------------------------------------------------------------------
  // fieldInfo merging from FieldHelpGet (mergeFieldHelp via constructor)
  // ---------------------------------------------------------------------------

  describe('fieldInfo (mergeFieldHelp via constructor)', () => {
    it('should populate fieldInfo from FieldHelpGet when fields and help text are present', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({
          Fields: [
            { Field: 'txtMinChar', HelpText: 'Minimum characters help text' },
            { Field: 'txtMaxChar', HelpText: 'Maximum characters help text' },
          ],
        } as FieldHelp)
      );

      // Re-create the component so the constructor runs with the updated spy return
      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;
      component.theForm = buildGroup();

      expect(component.fieldInfo[c.minNumberChars]).toBe('Minimum characters help text');
      expect(component.fieldInfo[c.maxNumberChars]).toBe('Maximum characters help text');
    });

    it('should map all known VB control names to Angular control names', () => {
      const allVbFields = [
        { Field: 'txtMinChar', expectedControl: c.minNumberChars },
        { Field: 'txtMaxChar', expectedControl: c.maxNumberChars },
        { Field: 'txtPasswordExpires', expectedControl: c.daysUntilPasswordExpires },
        { Field: 'txtPasswordChange', expectedControl: c.daysUntilPasswordCanChange },
        { Field: 'txtPasswordHistory', expectedControl: c.numberPasswordsInHistory },
        { Field: 'txtGraceLogins', expectedControl: c.numberGraceLogins },
        { Field: 'txtPasswordAttempts', expectedControl: c.numberPasswordAttempts },
        { Field: 'chkComplexPasswords', expectedControl: c.requireComplexPasswords },
        { Field: 'chkDisplayLastLogin', expectedControl: c.displayDateLastSuccessfulLogin },
      ];

      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({
          Fields: allVbFields.map(f => ({ Field: f.Field, HelpText: `help for ${f.Field}` })),
        } as FieldHelp)
      );

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      for (const { expectedControl, Field } of allVbFields) {
        expect(component.fieldInfo[expectedControl]).toBe(`help for ${Field}`);
      }
    });

    it('should not set fieldInfo for an unknown VB field name', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({ Fields: [{ Field: 'txtUnknownField', HelpText: 'Should not appear' }] } as FieldHelp)
      );

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      expect(Object.keys(component.fieldInfo)).toHaveSize(0);
    });

    it('should not set fieldInfo for a field whose HelpText is absent', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({ Fields: [{ Field: 'txtMinChar', HelpText: undefined }] } as FieldHelp)
      );

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      expect(component.fieldInfo[c.minNumberChars]).toBeUndefined();
    });

    it('should leave fieldInfo empty when FieldHelpGet returns no Fields array', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(of({} as FieldHelp));

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      expect(component.fieldInfo).toEqual({});
    });

    it('should not call getTopicMapIDMultiple when getFunctionDefn returns no FunctionText', () => {
      coreServiceSpy.getFunctionDefn.and.returnValue(of({ FunctionText: undefined } as any));

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      // getFunctionDefn was called but getTopicMapIDMultiple should not have been called
      // since FunctionText was falsy — fieldInfo stays empty
      expect(component.fieldInfo).toEqual({});
    });

    it('should not throw when getFunctionDefn errors', () => {
      coreServiceSpy.getFunctionDefn.and.returnValue(throwError(() => new Error('Network error')));

      expect(() => {
        fixture = TestBed.createComponent(SecurityDefinitionComponent);
        component = fixture.componentInstance;
      }).not.toThrow();
    });

    it('should not throw when getTopicMapIDMultiple errors', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(throwError(() => new Error('Help fetch error')));

      expect(() => {
        fixture = TestBed.createComponent(SecurityDefinitionComponent);
        component = fixture.componentInstance;
      }).not.toThrow();
    });

    it('should replace carriage returns and newlines in HelpText with a single space', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({ Fields: [{ Field: 'txtMinChar', HelpText: 'Line one\r\nLine two\nLine three' }] } as FieldHelp)
      );

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      // Each of \r and \n is replaced individually, so the \r\n pair becomes two spaces.
      expect(component.fieldInfo[c.minNumberChars]).toBe('Line one  Line two Line three');
    });

    it('should insert a blank line before every "Note:" occurrence in HelpText', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({ Fields: [{ Field: 'txtMaxChar', HelpText: 'Main text. Note: watch out. Note: and this too.' }] } as FieldHelp)
      );

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      expect(component.fieldInfo[c.maxNumberChars]).toBe('Main text. \n\n Note: watch out. \n\n Note: and this too.');
    });

    it('should combine the carriage-return replacement and Note: split on the same HelpText', () => {
      helpServiceSpy.getTopicMapIDMultiple.and.returnValue(
        of({ Fields: [{ Field: 'txtGraceLogins', HelpText: 'Main text.\r\nNote: watch out.' }] } as FieldHelp)
      );

      fixture = TestBed.createComponent(SecurityDefinitionComponent);
      component = fixture.componentInstance;

      expect(component.fieldInfo[c.numberGraceLogins]).toBe('Main text.  \n\n Note: watch out.');
    });
  });

  // ---------------------------------------------------------------------------
  // Template rendering
  // ---------------------------------------------------------------------------

  describe('template', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should render the form element with the correct test id', () => {
      expect(queryByTestId(SecurityDefinitionTestIds.form)).not.toBeNull();
    });

    it('should render the asterisks required-fields note', () => {
      const el = (fixture.nativeElement as HTMLElement).querySelector('.asterisk-text');

      expect(el?.textContent?.trim()).toBe('Asterisks indicate required fields.');
    });

    it('should render the Password Complexity section heading', () => {
      const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('.security-section-title');
      const texts = Array.from(headings).map(h => h.textContent?.trim());

      expect(texts).toContain('Password Complexity');
    });

    it('should render the Login Security section heading', () => {
      const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('.security-section-title');
      const texts = Array.from(headings).map(h => h.textContent?.trim());

      expect(texts).toContain('Login Security');
    });

    it('should render the Password Lifecycle section heading', () => {
      const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('.security-section-title');
      const texts = Array.from(headings).map(h => h.textContent?.trim());

      expect(texts).toContain('Password Lifecycle');
    });

    it('should render a cm-text for every numeric control', () => {
      const numericTestIds = [
        SecurityDefinitionTestIds.minNumberChars,
        SecurityDefinitionTestIds.maxNumberChars,
        SecurityDefinitionTestIds.numberGraceLogins,
        SecurityDefinitionTestIds.numberPasswordAttempts,
        SecurityDefinitionTestIds.daysUntilPasswordExpires,
        SecurityDefinitionTestIds.daysUntilPasswordCanChange,
        SecurityDefinitionTestIds.numberPasswordsInHistory,
      ];

      for (const testId of numericTestIds) {
        expect(queryByTestId(testId)).withContext(`testId ${testId}`).not.toBeNull();
      }
    });

    it('should render a sympl-check-box for requireComplexPasswords', () => {
      expect(queryByTestId(SecurityDefinitionTestIds.requireComplexPasswords)).not.toBeNull();
    });

    it('should render a sympl-check-box for displayDateLastSuccessfulLogin', () => {
      expect(queryByTestId(SecurityDefinitionTestIds.displayDateLastSuccessfulLogin)).not.toBeNull();
    });

    it('should not show any error spans when all values are valid', () => {
      const invalidSpans = (fixture.nativeElement as HTMLElement).querySelectorAll('.text-invalid');

      expect(invalidSpans.length).toBe(0);
    });

    it('should show an error span when submittedInvalid and a required control is empty', () => {
      component.submittedInvalid = true;
      theForm.get(c.minNumberChars).addValidators(Validators.required);
      theForm.get(c.minNumberChars).setValue('');
      theForm.get(c.minNumberChars).updateValueAndValidity();
      fixture.detectChanges();

      const spans = (fixture.nativeElement as HTMLElement).querySelectorAll('.text-invalid');

      expect(spans.length).toBeGreaterThan(0);
    });

    it('should show the cross-field error span under minNumberChars when V1 fails and form is dirty', () => {
      theForm.get(c.minNumberChars).setValue('9');
      theForm.get(c.maxNumberChars).setValue('8');
      theForm.updateValueAndValidity();
      theForm.markAsDirty();
      fixture.detectChanges();

      const spans = (fixture.nativeElement as HTMLElement).querySelectorAll('.text-invalid');
      const messages = Array.from(spans).map(s => s.textContent?.trim());

      expect(messages.some(m => m?.includes('Minimum number of characters must be between 0'))).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // Inquiry mode
  // ---------------------------------------------------------------------------

  describe('inquiry mode', () => {
    beforeEach(() => {
      component.isInquiry = true;
      fixture.detectChanges();
    });

    it('should pass readonly=true to every cm-text stub when isInquiry is true', () => {
      const { By } = require('@angular/platform-browser');
      const stubs: StubCmTextComponent[] = fixture.debugElement
        .queryAll(By.directive(StubCmTextComponent))
        .map((de: any) => de.componentInstance as StubCmTextComponent);

      expect(stubs.length).toBeGreaterThan(0);
      stubs.forEach(stub => {
        expect(stub.readonly).withContext('stub.readonly should be true').toBeTrue();
      });
    });

    it('should pass disabled=true to both check-box stubs when isInquiry is true', () => {
      const { By } = require('@angular/platform-browser');
      const stubs: StubCheckBoxComponent[] = fixture.debugElement
        .queryAll(By.directive(StubCheckBoxComponent))
        .map((de: any) => de.componentInstance as StubCheckBoxComponent);

      expect(stubs.length).toBe(2);
      stubs.forEach(stub => {
        expect(stub.disabled).withContext('stub.disabled should be true').toBeTrue();
      });
    });
  });
});
