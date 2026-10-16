import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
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
});
