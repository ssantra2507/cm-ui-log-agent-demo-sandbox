import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import {
  ConditionLogicalOperator,
  SmarTrackRulesQualifyingConditions,
  SmarTrackVariableType,
} from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { emptyValueEntry, StValueMode } from '../condition-adapter';
import { StConditionMessages } from '../smartrack-condition-builder.messages';
import { StConditionBlockTestIds } from '../smartrack-condition-builder.testids';
import { SMARTRACK_CONDITION_SOURCE } from '../smartrack-condition-source';
import { SmartrackLogicTreeHost } from '../smartrack-logic-tree-host';
import { StConditionBlockComponent } from './st-condition-block.component';

@Directive({
  selector: 'cm-text[formControlName], cm-dictionary[formControlName], cm-date[formControl]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubAccessorDirective), multi: true }],
})
class StubAccessorDirective implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

const AND = ConditionLogicalOperator.And;

const freeTextRow = (): SmarTrackRulesQualifyingConditions => ({
  Variable: { OID: 3, Name: 'Notes' },
  ConditionType: SmarTrackVariableType.FreeText,
  LogicalOperator: AND,
});

const dateRow = (): SmarTrackRulesQualifyingConditions => ({
  Variable: { OID: 5, Name: 'Admit date' },
  ConditionType: SmarTrackVariableType.Date,
  LogicalOperator: AND,
});

const elapsedRow = (): SmarTrackRulesQualifyingConditions => ({
  Variable: { OID: 9, Name: 'Elapsed' },
  ConditionType: SmarTrackVariableType.FreeText,
  ElapsedCombo: true,
  LogicalOperator: AND,
});

const checkboxRow = (): SmarTrackRulesQualifyingConditions => ({
  Variable: { OID: 4, Name: 'Flag' },
  ConditionType: SmarTrackVariableType.SetOfCodes,
  LogicalOperator: AND,
  SetItems: [
    { InternalValue: 'Y', ExternalValue: 'Yes' },
    { InternalValue: 'N', ExternalValue: 'No' },
  ],
});

describe('StConditionBlockComponent', () => {
  let fixture: ComponentFixture<StConditionBlockComponent>;
  let component: StConditionBlockComponent;
  let host: SmartrackLogicTreeHost;
  let required: boolean;

  const create = (
    row: SmarTrackRulesQualifyingConditions | null,
    opts: { submittedInvalid?: boolean; mode?: StValueMode } = {}
  ): void => {
    fixture = TestBed.createComponent(StConditionBlockComponent);
    component = fixture.componentInstance;
    component.node = row
      ? host.newCondition({ kind: 'condition', row, not: false, mode: opts.mode ?? 'has', values: [] })
      : host.newCondition();
    component.path = '-0';
    component.submittedInvalid = !!opts.submittedInvalid;
    fixture.detectChanges();
  };

  const valueLabels = (): HTMLLabelElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>).filter(
      (l) => l.textContent.trim() === 'Value'
    );
  const leafErrorText = (): string =>
    (fixture.nativeElement.querySelector(`[data-testid="${StConditionBlockTestIds.error}-0"]`)?.textContent ?? '').trim();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StConditionBlockComponent],
      providers: [
        SmartrackLogicTreeHost,
        { provide: BsModalService, useValue: { show: () => ({ onHidden: new Subject<void>(), content: {} }) } },
        { provide: DictionaryService, useValue: { getFilemanDictionaryEnum: () => of(null) } },
        {
          provide: SMARTRACK_CONDITION_SOURCE,
          useValue: { conditionNew: () => of({}), validateValue: () => of({ ValidResult: true }) },
        },
      ],
    })
      .overrideComponent(StConditionBlockComponent, {
        set: { imports: [CommonModule, ReactiveFormsModule, StubAccessorDirective], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();
    host = TestBed.inject(SmartrackLogicTreeHost);
    required = true;
    host.valueRequired = () => required;
  });

  describe('valueRequired', () => {
    it('mirrors the host flag', () => {
      create(freeTextRow());
      expect(component.valueRequired).toBeTrue();
      required = false;
      expect(component.valueRequired).toBeFalse();
    });
  });

  describe('Value label asterisk', () => {
    it('marks a typed value as required by default', () => {
      create(freeTextRow());
      expect(valueLabels().length).toBe(1);
      expect(valueLabels()[0].classList).toContain('req_field');
    });

    it('marks a picked value as required by default', () => {
      create(checkboxRow());
      expect(valueLabels()[0].classList).toContain('req_field');
    });

    it('marks a date value as required by default', () => {
      create(dateRow());
      expect(valueLabels()[0].classList).toContain('req_field');
    });

    it('drops the asterisk while valueRequired is off', () => {
      required = false;
      [freeTextRow(), checkboxRow(), dateRow()].forEach((row) => {
        create(row);
        expect(valueLabels()[0].classList).not.toContain('req_field');
      });
    });

    it('never marks the placeholder shown before a field is picked', () => {
      create(null);
      expect(valueLabels()[0].classList).not.toContain('req_field');
    });

    it('never marks the disabled placeholder shown for Is Not Entered', () => {
      create(freeTextRow(), { mode: 'missing' });
      expect(valueLabels().length).toBe(1);
      expect(valueLabels()[0].classList).not.toContain('req_field');
    });
  });

  describe('leafError (D-21)', () => {
    it('shows the checkbox message after a blocked save', () => {
      create(checkboxRow(), { submittedInvalid: true });
      expect(component.leafError).toBe(StConditionMessages.checkboxValueRequired);
      expect(leafErrorText()).toBe(StConditionMessages.checkboxValueRequired);
    });

    it('holds the message back until a save is blocked', () => {
      create(checkboxRow());
      expect(component.node.errors).toEqual({ checkboxValueRequired: StConditionMessages.checkboxValueRequired });
      expect(component.leafError).toBe('');
      expect(leafErrorText()).toBe('');
    });

    it('clears once Yes or No is picked', () => {
      create(checkboxRow(), { submittedInvalid: true });
      component.onSetValue(0, new CustomEvent('change', { detail: { key: 'Yes' } }));
      fixture.detectChanges();
      expect(component.leafError).toBe('');
      expect(leafErrorText()).toBe('');
    });

    it('never shows while valueRequired is off', () => {
      required = false;
      create(checkboxRow(), { submittedInvalid: true });
      expect(component.node.valid).toBeTrue();
      expect(component.leafError).toBe('');
      expect(leafErrorText()).toBe('');
    });

    it('comes back when the condition switches from Is Not Entered to Has Value', () => {
      create(checkboxRow(), { submittedInvalid: true, mode: 'missing' });
      expect(component.leafError).toBe('');
      component.onModeChange(new CustomEvent<string>('change', { detail: 'has' }));
      fixture.detectChanges();
      expect(component.leafError).toBe(StConditionMessages.checkboxValueRequired);
    });

    it('is empty for a condition with no field', () => {
      create(null, { submittedInvalid: true });
      expect(component.leafError).toBe('');
    });

    it('is empty for a checkbox that already has a value', () => {
      fixture = TestBed.createComponent(StConditionBlockComponent);
      component = fixture.componentInstance;
      component.node = host.newCondition({
        kind: 'condition',
        row: checkboxRow(),
        not: false,
        mode: 'has',
        values: [{ ...emptyValueEntry(), text: 'No' }],
      });
      component.submittedInvalid = true;
      fixture.detectChanges();
      expect(component.leafError).toBe('');
    });
  });

  describe('elapsed values', () => {
    const createElapsed = (values: Array<{ attr?: string; days?: string; hours?: string }> = []): void => {
      fixture = TestBed.createComponent(StConditionBlockComponent);
      component = fixture.componentInstance;
      component.node = host.newCondition({
        kind: 'condition',
        row: elapsedRow(),
        not: false,
        mode: 'has',
        values: values.map((v) => ({ ...emptyValueEntry(), ...v })),
      });
      component.path = '-0';
      fixture.detectChanges();
    };
    const draft = () => component.values.controls.find((c) => component.isDraftEntry(c));
    const type = (days: string, hours = '', attr = '='): void => {
      draft().patchValue({ attr, days, hours });
      // The view only refreshes when marked, as the cm-text input events mark it in the browser
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    };
    const addButton = (): HTMLElement =>
      fixture.nativeElement.querySelector(`[data-testid="${StConditionBlockTestIds.addValueBtn}-0"]`);

    it('starts with one blank draft row, Add value disabled and no table', () => {
      createElapsed();
      expect(component.values.length).toBe(1);
      expect(draft()).toBeTruthy();
      expect(component.canAddElapsed).toBeFalse();
      expect(addButton().getAttribute('disabled')).not.toBeNull();
      expect(component.selectedValues.length).toBe(0);
    });

    it('does not add a typed value to the table until Add value is used', () => {
      createElapsed();
      type('4');
      expect(component.values.length).toBe(1);
      expect(component.selectedValues.length).toBe(0);
      expect(component.canAddElapsed).toBeTrue();
    });

    it('moves the draft into the table on Add value and starts a fresh draft', () => {
      createElapsed();
      type('4', '2', '<');
      component.addElapsed();
      fixture.detectChanges();
      expect(component.values.length).toBe(2);
      expect(component.selectedValues.map((v) => v.text)).toEqual(['< 4 Days 2 Hours']);
      expect(component.canAddElapsed).toBeFalse();
      expect(draft().getRawValue().days).toBe('');
    });

    it('does not add an invalid draft', () => {
      createElapsed();
      type('abc');
      expect(component.canAddElapsed).toBeFalse();
      component.addElapsed();
      expect(component.values.length).toBe(1);
      type('4', '', 'x');
      expect(component.canAddElapsed).toBeFalse();
    });

    it('shows loaded values in the table with a draft row after them', () => {
      createElapsed([
        { attr: '=', days: '3', hours: '2' },
        { attr: '>', days: '1' },
      ]);
      expect(component.selectedValues.map((v) => v.text)).toEqual(['= 3 Days 2 Hours', '> 1 Days']);
      expect(component.values.length).toBe(3);
      expect(component.isDraftEntry(component.values.at(2))).toBeTrue();
    });

    it('restores a pending half-typed draft into the draft row', () => {
      fixture = TestBed.createComponent(StConditionBlockComponent);
      component = fixture.componentInstance;
      component.node = host.newCondition({
        kind: 'condition',
        row: elapsedRow(),
        not: false,
        mode: 'has',
        values: [{ ...emptyValueEntry(), days: '3' }],
      });
      host.setPendingDraft(component.node, { ...emptyValueEntry(), days: '8', hours: '1' });
      component.path = '-0';
      fixture.detectChanges();
      expect(component.selectedValues.map((v) => v.text)).toEqual(['= 3 Days']);
      expect(draft().getRawValue().days).toBe('8');
      expect(draft().getRawValue().hours).toBe('1');
    });

    it('removes a table row without touching the draft', () => {
      createElapsed([{ days: '3' }, { days: '5' }]);
      type('7');
      component.removeSelected(0);
      expect(component.selectedValues.map((v) => v.text)).toEqual(['= 5 Days']);
      expect(draft().getRawValue().days).toBe('7');
    });

    it('creates a draft again when Has value follows Is not entered', () => {
      createElapsed([{ days: '3' }]);
      component.onModeChange(new CustomEvent<string>('change', { detail: 'missing' }));
      expect(component.values.length).toBe(0);
      component.onModeChange(new CustomEvent<string>('change', { detail: 'has' }));
      expect(component.values.length).toBe(1);
      expect(draft()).toBeTruthy();
    });
  });

  describe('date values', () => {
    const dates = (): string[] => component.selectedValues.map((v) => v.text);
    const type = (value: string): void => {
      component.dateDraft.setValue(value);
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    };
    const dateErrorText = (): string =>
      (fixture.nativeElement.querySelector(`[data-testid="${StConditionBlockTestIds.error}-0-date"]`)?.textContent ?? '').trim();

    beforeEach(() => create(dateRow()));

    it('adds a complete valid date to the table and clears the box', () => {
      type('05/12/2024');
      expect(dates()).toEqual(['05/12/2024']);
      expect(component.dateDraft.value).toBe('');
      expect(component.dateDraftError).toBe('');
      expect(dateErrorText()).toBe('');
    });

    it('accepts 01/01/1800, the legacy minimum', () => {
      type('01/01/1800');
      expect(dates()).toEqual(['01/01/1800']);
      expect(component.dateDraftError).toBe('');
    });

    it('does not act on a date that is still being typed', () => {
      type('05/12/20');
      expect(dates()).toEqual([]);
      expect(component.dateDraftError).toBe('');
    });

    it('checks and keeps only the date part of a value with a time after it', () => {
      type('05/12/2024 10:30');
      expect(dates()).toEqual(['05/12/2024']);
      expect(component.dateDraftError).toBe('');
    });

    // AB#1804925: a pre-1800 year used to get the legacy-specific "Date cannot be before 1/1/1800."
    // message from Utilities.validationError; that key was removed, so it now falls through to the
    // same generic "Invalid date" as any other malformed date.
    it('rejects a pre-1800 date even with a time after it', () => {
      type('01/01/1700 10:30');
      expect(dates()).toEqual([]);
      expect(component.dateDraftError).toBe('Invalid date');
    });

    ['12/31/1799', '01/01/1700'].forEach((value) => {
      it(`rejects ${value}: kept in the box with the generic "Invalid date" message, not added`, () => {
        type(value);
        expect(dates()).toEqual([]);
        expect(component.dateDraft.value).toBe(value);
        expect(component.dateDraftError).toBe('Invalid date');
        expect(dateErrorText()).toBe('Invalid date');
      });
    });

    // 0018 / 0050 would pass dateSyntaxValidator alone, which reads a year under 100 as 20xx
    ['01/01/0018', '01/01/0050', '01/01/0005', '13/01/2020', '02/30/2021', '00/10/2020'].forEach((value) => {
      it(`rejects ${value}: kept in the box with "Invalid date", not added`, () => {
        type(value);
        expect(dates()).toEqual([]);
        expect(component.dateDraft.value).toBe(value);
        expect(component.dateDraftError).toBe('Invalid date');
        expect(dateErrorText()).toBe('Invalid date');
      });
    });

    // AB#1804925: a year >= 2700 used to get its own "Must be before 2700" message; that key was
    // removed, so it now falls through to the same generic "Invalid date".
    it('rejects a year after 2699 with the generic Invalid date message', () => {
      type('01/01/2700');
      expect(dates()).toEqual([]);
      expect(component.dateDraftError).toBe('Invalid date');
      expect(dateErrorText()).toBe('Invalid date');
    });

    it('clears the error once the date is corrected', () => {
      type('02/30/2021');
      expect(component.dateDraftError).toBe('Invalid date');
      type('02/28/2021');
      expect(component.dateDraftError).toBe('');
      expect(dateErrorText()).toBe('');
      expect(dates()).toEqual(['02/28/2021']);
    });

    it('accepts 02/29 only in a leap year', () => {
      type('02/29/2023');
      expect(dates()).toEqual([]);
      expect(component.dateDraftError).toBe('Invalid date');
      type('02/29/2024');
      expect(dates()).toEqual(['02/29/2024']);
    });

    it('adds nothing while read-only', () => {
      component.readOnly = true;
      type('01/01/1700');
      expect(dates()).toEqual([]);
      expect(component.dateDraftError).toBe('');
    });
  });
});
