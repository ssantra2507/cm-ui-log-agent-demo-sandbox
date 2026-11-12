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
import { By } from '@angular/platform-browser';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ConfidentialityStatement } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';

import {
  CONFIDENTIALITY_STATEMENT_CONTROL,
  CONFIDENTIALITY_STATEMENT_MAXLENGTH,
  ConfidentialityStatementComponent,
} from './confidentiality-statement.component';
import { ConfidentialityStatementTestIds } from './confidentiality-statement.testids';

/**
 * Stand-in for the shared `cm-comment`.
 *
 * The real control pulls in a dozen services (dictionary, rules, auth, spell-check, sidebar …) and a
 * template of its own; instantiating it here would test `CmCoreModule`'s wiring, not this tab.
 * `NO_ERRORS_SCHEMA` is not an option either — `formControlName` still binds on an unknown element and
 * then fails for want of a value accessor — so the stub implements `ControlValueAccessor` and declares
 * exactly the inputs the template passes, which is also what lets each pass-through be asserted.
 */
@Component({
  selector: 'cm-comment',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubCommentComponent), multi: true }],
})
class StubCommentComponent implements ControlValueAccessor {
  @Input() showCounter: boolean;
  @Input() maxCharacters: number;
  @Input() placeHolder: string;
  @Input() commentRows: number;
  @Input() secure: boolean;
  @Input() override: boolean;
  @Input() viewonly: boolean;
  @Input() inquire: boolean;
  @Input() id: string;
  @Input() commentsCSS: string;

  value: string;

  writeValue(value: string): void {
    this.value = value;
  }

  registerOnChange(): void {}

  registerOnTouched(): void {}
}

/** Alloy's `sympl-message-bar` stays an unknown element under CUSTOM_ELEMENTS_SCHEMA, as the tab declares it. */
type MessageBarElement = HTMLElement & { message?: string };

/**
 * Tests for tab 3 — Confidentiality Statement Definition.
 *
 * The group is built here with the *same* two validators the parent applies
 * (`buildConfidentialityStatementGroup`) rather than with a bare control: this tab renders no error
 * text of its own, so what it does owe the parent is that `isInvalid` agrees with those validators on
 * the control this tab is bound to — that is what the parent's invalid-tab marking and
 * `processInvalidSave` walk. A control without the validators would make those assertions vacuous.
 */
describe('ConfidentialityStatementComponent', () => {
  let component: ConfidentialityStatementComponent;
  let fixture: ComponentFixture<ConfidentialityStatementComponent>;
  let theForm: UntypedFormGroup;

  /** Mirrors the parent's group so the tab under test sees the real validator pair. */
  const buildGroup = (): UntypedFormGroup =>
    new UntypedFormBuilder().group({
      [CONFIDENTIALITY_STATEMENT_CONTROL]: [
        '',
        [Validators.maxLength(CONFIDENTIALITY_STATEMENT_MAXLENGTH), new CMValidators().noInvalidCacheCharacters()],
      ],
    });

  /** The statement control, for tests that drive it directly. */
  const statementControl = () => theForm.get(CONFIDENTIALITY_STATEMENT_CONTROL);

  /** The stubbed `cm-comment` instance, after a `detectChanges`. */
  const commentStub = (): StubCommentComponent =>
    fixture.debugElement.query(By.directive(StubCommentComponent)).componentInstance as StubCommentComponent;

  const queryByTestId = (testId: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ConfidentialityStatementComponent],
      providers: [{ provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show']) }],
    });

    // Swap CmCoreModule / AlloyFormsModule for the stub above; `sympl-message-bar` stays an unknown
    // element resolved by CUSTOM_ELEMENTS_SCHEMA, exactly as the component itself declares it.
    TestBed.overrideComponent(ConfidentialityStatementComponent, {
      set: {
        imports: [CommonModule, ReactiveFormsModule, StubCommentComponent],
        schemas: [CUSTOM_ELEMENTS_SCHEMA],
      },
    });

    fixture = TestBed.createComponent(ConfidentialityStatementComponent);
    component = fixture.componentInstance;

    theForm = buildGroup();
    component.theForm = theForm;
    component.isInquiry = false;
    component.submittedInvalid = false;
  });

  describe('initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // The parent builds the group with this same exported constant; a drift between the two would
    // leave the tab bound to a control that does not exist.
    it('should bind to the exported control name', () => {
      expect(component.controlName).toBe(CONFIDENTIALITY_STATEMENT_CONTROL);
      expect(CONFIDENTIALITY_STATEMENT_CONTROL).toBe('ConfidentialityStatement');
    });

    // 500 is legacy's `MaxLength` on `wpConfidentStatement`; the parent enforces it with a validator
    // and reads the ceiling from here, so the two cannot drift.
    it('should expose legacy 500-character ceiling as the maxlength', () => {
      expect(component.maxlength).toBe(CONFIDENTIALITY_STATEMENT_MAXLENGTH);
      expect(CONFIDENTIALITY_STATEMENT_MAXLENGTH).toBe(500);
    });

    it('should expose the tab test ids for the form, statement and read-only bar', () => {
      expect(component.testIds).toBe(ConfidentialityStatementTestIds);
      expect(component.testIds.form).toBe('confidentiality-statement-form');
      expect(component.testIds.statement).toBe('confidentiality-statement-text');
      expect(component.testIds.readOnlyBar).toBe('confidentiality-statement-read-only-bar');
    });

    // All three default to the non-blocking value so the tab renders normally when the parent has not
    // resolved a lock or the ESCM permission yet — a default of `true` on `secureComments` would hide
    // the statement from every user during that window.
    it('should default the lock and secure-comment inputs to their non-blocking values', () => {
      expect(component.lockMessage).toBe('');
      expect(component.secureComments).toBeFalse();
      expect(component.secureOverride).toBeFalse();
    });
  });

  describe('statement getter', () => {
    it('should return the statement control from the parent group', () => {
      expect(component.statement).toBe(statementControl());
    });

    it('should reflect the current control value', () => {
      statementControl().setValue('Do not disclose.');

      expect(component.statement.value).toBe('Do not disclose.');
    });

    // The non-null assertion in the getter is a template-typing convenience, not a guarantee: if the
    // parent ever renders the tab before building the group, the getter has to hand back the raw null
    // rather than throw.
    it('should return null when the group has no statement control', () => {
      component.theForm = new UntypedFormGroup({});

      expect(component.statement).toBeNull();
    });
  });

  describe('validator parity with the parent group', () => {
    // The statement is NOT mandatory in Default mode (legacy rbDefaultFacility_Click:396), so an empty
    // value stays valid even after a save attempt — a `required` error here would be a regression.
    it('should treat an empty statement as valid even after a submit attempt', () => {
      component.submittedInvalid = true;

      expect(statementControl().valid).toBeTrue();
      expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeFalse();
    });

    it('should treat an ordinary statement as valid', () => {
      statementControl().setValue('This document is confidential.');

      expect(statementControl().valid).toBeTrue();
      expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeFalse();
    });

    // `noInvalidCacheCharacters()` is legacy-verified: `WordProcessTextBoxNew.Validating:884-897` runs
    // the identical `^ \ ~` check over this very field. These are Cache delimiters, so letting one
    // through would be silent corruption rather than a rejected save.
    ['^', '~', '\\'].forEach((char) => {
      it(`should reject "${char}" as an invalid Cache character`, () => {
        statementControl().setValue(`Confidential ${char} do not disclose`);

        expect(statementControl().hasError('invalidCacheCharacters')).toBeTrue();
        expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeTrue();
      });
    });

    // The textarea's own `maxlength` refuses the 501st keystroke, but text arriving from the server can
    // still overflow; the validator is the net for that, and `isInvalid` is how the parent finds it.
    it('should reject a statement of 501 characters', () => {
      statementControl().setValue('a'.repeat(CONFIDENTIALITY_STATEMENT_MAXLENGTH + 1));

      expect(statementControl().hasError('maxlength')).toBeTrue();
      expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeTrue();
    });

    // Boundary on the allowed side: exactly 500 is legal, so the cap must be inclusive.
    it('should allow exactly 500 characters', () => {
      statementControl().setValue('a'.repeat(CONFIDENTIALITY_STATEMENT_MAXLENGTH));

      expect(statementControl().valid).toBeTrue();
      expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeFalse();
    });

    it('should raise both errors when the statement is too long and contains an invalid character', () => {
      statementControl().setValue('^'.repeat(CONFIDENTIALITY_STATEMENT_MAXLENGTH + 1));

      expect(Object.keys(statementControl().errors).length).toBe(2);
      expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeTrue();
    });

    // `isInvalid` reaching its false branch through a missing control rather than a valid one: no
    // group means no error, and no thrown error either.
    it('should report no error when the group has no statement control', () => {
      component.theForm = new UntypedFormGroup({});

      expect(component.isInvalid(CONFIDENTIALITY_STATEMENT_CONTROL)).toBeFalse();
    });
  });

  describe('inherited tab plumbing', () => {
    it('should accept the model the parent flattens onto the tab', () => {
      const model = {
        Facilities: [{ ConfidentialityStatement: 'Do not disclose.', Facility: { Name: 'SERVER' } }],
        LockID: 12,
      } as unknown as ConfidentialityStatement;

      component.theModel = model;

      expect(component.theModel.Facilities[0].Facility.Name).toBe('SERVER');
    });

    // The base class walks `dictMultrComponents` / `multitextComponents` on view init; this tab renders
    // neither and injects no UIControlComponentService, so the hook has to be a no-op rather than throw.
    it('should survive the base view-init hook with no dictionary or multitext children', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
      expect(() => fixture.destroy()).not.toThrow();
    });
  });

  describe('template', () => {
    it('should render the form and the statement control', () => {
      fixture.detectChanges();

      expect(queryByTestId(component.testIds.form)).toBeTruthy();
      expect(queryByTestId(component.testIds.statement)).toBeTruthy();
    });

    it('should label the statement and point the label at the bound control', () => {
      fixture.detectChanges();

      const label = (fixture.nativeElement as HTMLElement).querySelector('label');
      expect(label.textContent.trim()).toBe('Confidentiality Statement');
      expect(label.getAttribute('for')).toBe(CONFIDENTIALITY_STATEMENT_CONTROL);
    });

    // Not mandatory in Default mode, so the label must carry no required marker.
    it('should not mark the statement as required', () => {
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelector('.required')).toBeNull();
      expect(host.querySelector('label').textContent).not.toContain('*');
    });

    it('should wire the statement control to the comment field through the form group', () => {
      statementControl().setValue('Do not disclose.');
      fixture.detectChanges();

      expect(commentStub().value).toBe('Do not disclose.');
    });

    // The character counter is what states the limit now that the static "Maximum 500 characters."
    // hint is gone, so it has to be on; the placeholder carries the call to action.
    it('should turn the counter on and render the prompting placeholder', () => {
      fixture.detectChanges();

      expect(commentStub().showCounter).toBeTrue();
      expect(commentStub().placeHolder).toBe('Enter your confidentiality statement...');
      expect((fixture.nativeElement as HTMLElement).querySelector('.field-hint')).toBeNull();
    });

    // Without this binding the counter reads `x/32500` — cm-comment's default storage ceiling — and the
    // 500 the record actually caps at is then stated nowhere in the UI, which is the whole reason the
    // static hint could be dropped. It also gives the textarea its `maxlength`, so it is what refuses
    // the 501st keystroke.
    it('should narrow the comment control ceiling to the 500 characters the record stores', () => {
      fixture.detectChanges();

      expect(commentStub().maxCharacters).toBe(CONFIDENTIALITY_STATEMENT_MAXLENGTH);
      expect(commentStub().maxCharacters).toBe(500);
    });

    it('should give the statement an eight-row box and the text-break style', () => {
      fixture.detectChanges();

      expect(commentStub().commentRows).toBe(8);
      expect(commentStub().commentsCSS).toBe('text-break');
      expect(commentStub().id).toBe('confidentialityStatement');
    });

    it('should explain where the statement is used', () => {
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).textContent).toContain(
        'This statement will be displayed on all printed documents and reports throughout the system.'
      );
    });

    // Default mode is an implementation constant, not a UI toggle (D-9): legacy's Default / Individual
    // Facility radio pair and its Facilities grid must not be rendered at all, not even disabled.
    it('should render no mode radios and no facilities grid', () => {
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelectorAll('input[type="radio"]').length).toBe(0);
      expect(host.querySelector('table')).toBeNull();
    });

    // Both bindings are required on every `cm-comment`: `[secure]` alone hides the text from the users
    // who are entitled to read it, and `[override]` alone leaves a secured field readable by users who
    // are not. Asserting them together is the only way that pairing stays enforced.
    it('should pass both the secure flag and the override flag down to the comment control', () => {
      component.secureComments = true;
      component.secureOverride = true;
      fixture.detectChanges();

      expect(commentStub().secure).toBeTrue();
      expect(commentStub().override).toBeTrue();
    });

    it('should pass the unsecured defaults down when the parent has resolved neither flag', () => {
      fixture.detectChanges();

      expect(commentStub().secure).toBeFalse();
      expect(commentStub().override).toBeFalse();
    });

    // Inquiry mode has to reach the control on both inputs — `viewonly` renders it read-only and
    // `inquire` suppresses its editing affordances.
    it('should put the comment control in view-only and inquire mode when the tab is inquiry', () => {
      component.isInquiry = true;
      fixture.detectChanges();

      expect(commentStub().viewonly).toBeTrue();
      expect(commentStub().inquire).toBeTrue();
    });

    it('should leave the comment control editable when the tab is not inquiry', () => {
      fixture.detectChanges();

      expect(commentStub().viewonly).toBeFalse();
      expect(commentStub().inquire).toBeFalse();
    });

    it('should hide the read-only bar when there is no lock message', () => {
      fixture.detectChanges();

      expect(queryByTestId(component.testIds.readOnlyBar)).toBeNull();
    });

    it('should show the read-only bar carrying the lock message for this tab only', () => {
      component.lockMessage = 'Record in use by SMITH.';
      fixture.detectChanges();

      // `message` is a property binding on the Alloy web component, not an attribute, so it is read
      // off the element rather than via getAttribute (which stays null under CUSTOM_ELEMENTS_SCHEMA).
      const bar = queryByTestId(component.testIds.readOnlyBar) as MessageBarElement;
      expect(bar).toBeTruthy();
      expect(bar.message).toBe('Record in use by SMITH.');
    });

    it('should drop the read-only bar again once the lock clears', () => {
      component.lockMessage = 'Record in use by SMITH.';
      fixture.detectChanges();
      expect(queryByTestId(component.testIds.readOnlyBar)).toBeTruthy();

      component.lockMessage = '';
      // `lockMessage` is a plain field, so writing it after the first pass leaves the view clean and
      // Angular's targeted change detection would skip re-rendering it (then trip NG0100 on the
      // verification pass). The parent sets it through an input binding, which marks the view itself.
      fixture.changeDetectorRef.markForCheck();
      fixture.detectChanges();

      expect(queryByTestId(component.testIds.readOnlyBar)).toBeNull();
    });

    // The tab surfaces no inline error text of its own — the character and length errors are reported
    // by the parent's save flow — so nothing must appear when a validator fires.
    it('should render no inline error text when a validator fires', () => {
      statementControl().setValue('^');
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).querySelector('.text-invalid')).toBeNull();
    });
  });
});
