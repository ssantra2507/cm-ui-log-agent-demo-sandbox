import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { FormArray, FormGroup } from '@angular/forms';
import { of, throwError } from 'rxjs';
import {
  ConditionLogicalOperator,
  SmarTrackRulesQualifyingConditions,
  SmarTrackVariableType,
} from 'projects/cm-midas-api';
import { emptyValueEntry, StLeafData, StValueEntry, StValueMode } from './condition-adapter';
import { StConditionMessages } from './smartrack-condition-builder.messages';
import { SMARTRACK_CONDITION_SOURCE } from './smartrack-condition-source';
import { SmartrackLogicTreeHost } from './smartrack-logic-tree-host';

const AND = ConditionLogicalOperator.And;

const dictRow = (): SmarTrackRulesQualifyingConditions => ({
  Variable: { OID: 1, Name: 'Unit' },
  ConditionType: SmarTrackVariableType.Dictionary,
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

const leaf = (
  row: SmarTrackRulesQualifyingConditions,
  mode: StValueMode = 'has',
  values: Partial<StValueEntry>[] = []
): StLeafData => ({
  kind: 'condition',
  row,
  not: false,
  mode,
  values: values.map((v) => ({ ...emptyValueEntry(), ...v })),
});

describe('SmartrackLogicTreeHost', () => {
  let host: SmartrackLogicTreeHost;
  let required: boolean;

  const condition = (seed: StLeafData): FormGroup => host.newCondition(seed);
  const valueAt = (node: FormGroup, index = 0): FormGroup => (node.get('Values') as FormArray).at(index) as FormGroup;
  const rootWith = (...leaves: FormGroup[]): FormGroup => {
    const root = host.buildRoot({ mode: 'And', operator: AND, items: [] });
    leaves.forEach((l) => (root.get('Conditions') as FormArray).push(l));
    return root;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        SmartrackLogicTreeHost,
        {
          provide: SMARTRACK_CONDITION_SOURCE,
          useValue: { conditionNew: () => of({}), validateValue: () => of({ ValidResult: true }) },
        },
      ],
    });
    host = TestBed.inject(SmartrackLogicTreeHost);
    required = true;
    host.valueRequired = () => required;
  });

  it('requires a value unless told otherwise', () => {
    expect(TestBed.inject(SmartrackLogicTreeHost).valueRequired()).toBeTrue();
  });

  describe('leafComplete', () => {
    it('is false without a field whatever valueRequired says', () => {
      const node = host.newCondition();
      expect(host.leafComplete(node)).toBeFalse();
      required = false;
      host.invalidateCompleteness();
      expect(host.leafComplete(node)).toBeFalse();
    });

    it('needs a value while valueRequired is on', () => {
      expect(host.leafComplete(condition(leaf(dictRow())))).toBeFalse();
    });

    it('is complete once a value is entered', () => {
      expect(host.leafComplete(condition(leaf(dictRow(), 'has', [{ term: { OID: 9, Name: 'ICU' } }])))).toBeTrue();
    });

    it('does not need a value for Is Not Entered', () => {
      expect(host.leafComplete(condition(leaf(dictRow(), 'missing')))).toBeTrue();
    });

    it('needs a value for Does Not Have Value', () => {
      expect(host.leafComplete(condition(leaf(dictRow(), 'not')))).toBeFalse();
    });

    it('does not need a value while valueRequired is off', () => {
      required = false;
      expect(host.leafComplete(condition(leaf(dictRow())))).toBeTrue();
      expect(host.leafComplete(condition(leaf(dictRow(), 'not')))).toBeTrue();
    });

    it('is still false for an invalid condition while valueRequired is off', () => {
      required = false;
      const node = condition(leaf({ ...dictRow(), ConditionType: SmarTrackVariableType.FreeText }));
      valueAt(node).get('text').setValue('~');
      expect(host.leafComplete(node)).toBeFalse();
    });

    it('keeps the memoised answer until invalidateCompleteness', () => {
      const node = condition(leaf(dictRow()));
      expect(host.leafComplete(node)).toBeFalse();
      required = false;
      expect(host.leafComplete(node)).toBeFalse();
      host.invalidateCompleteness();
      expect(host.leafComplete(node)).toBeTrue();
    });
  });

  describe('canAddCondition', () => {
    it('is blocked by a condition with no value while valueRequired is on', () => {
      rootWith(condition(leaf(dictRow())));
      expect(host.canAddCondition()).toBeFalse();
    });

    it('is allowed with a condition with no value while valueRequired is off', () => {
      required = false;
      rootWith(condition(leaf(dictRow())));
      expect(host.canAddCondition()).toBeTrue();
    });

    it('follows a valueRequired change after invalidateCompleteness', () => {
      rootWith(condition(leaf(dictRow())));
      expect(host.canAddCondition()).toBeFalse();
      required = false;
      host.invalidateCompleteness();
      expect(host.canAddCondition()).toBeTrue();
    });
  });

  describe('D-21 checkbox value', () => {
    it('asks for Yes or No on Has Value with nothing picked', () => {
      const node = condition(leaf(checkboxRow()));
      expect(node.errors).toEqual({ checkboxValueRequired: StConditionMessages.checkboxValueRequired });
      expect(host.leafComplete(node)).toBeFalse();
    });

    it('is satisfied once Yes or No is picked', () => {
      const node = condition(leaf(checkboxRow()));
      valueAt(node).get('text').setValue('Yes');
      expect(node.errors).toBeNull();
      expect(host.leafComplete(node)).toBeTrue();
    });

    it('ignores Does Not Have Value and Is Not Entered', () => {
      expect(condition(leaf(checkboxRow(), 'not')).errors).toBeNull();
      expect(condition(leaf(checkboxRow(), 'missing')).errors).toBeNull();
    });

    it('ignores a set of codes that is not a Y/N checkbox', () => {
      const row = { ...checkboxRow(), SetItems: [{ InternalValue: 'A' }, { InternalValue: 'B' }] };
      expect(condition(leaf(row)).errors).toBeNull();
    });

    it('is off while valueRequired is off', () => {
      required = false;
      const node = condition(leaf(checkboxRow()));
      expect(node.errors).toBeNull();
      expect(host.leafComplete(node)).toBeTrue();
    });

    it('re-runs on revalidation when valueRequired changes', () => {
      required = false;
      const node = condition(leaf(checkboxRow()));
      expect(node.valid).toBeTrue();
      required = true;
      node.updateValueAndValidity();
      expect(node.errors).toEqual({ checkboxValueRequired: StConditionMessages.checkboxValueRequired });
    });
  });

  describe('elapsed draft rows', () => {
    const draftOf = (node: FormGroup, days: string, hours = ''): FormGroup => {
      const entry = host.newValueEntry(elapsedRow(), { ...emptyValueEntry(), days, hours });
      host.markDraft(entry);
      (node.get('Values') as FormArray).push(entry);
      return entry;
    };

    it('leaves the draft row out of the rows read back', () => {
      const node = condition(leaf(elapsedRow(), 'has', [{ days: '3', hours: '2' }]));
      draftOf(node, '5');
      const read = host.readTree(rootWith(node), 'And').items[0] as StLeafData;
      expect(read.values.length).toBe(1);
      expect(read.values[0].days).toBe('3');
    });

    it('reads a half-typed draft per condition, with the field it belongs to', () => {
      const node = condition(leaf(elapsedRow()));
      draftOf(node, '5', '1.5');
      const drafts = host.readDrafts(rootWith(node));
      expect(drafts.length).toBe(1);
      expect(drafts[0].oid).toBe(9);
      expect(drafts[0].entry.days).toBe('5');
      expect(drafts[0].entry.hours).toBe('1.5');
    });

    it('reads null for an untouched draft and for a condition without one', () => {
      const withBlank = condition(leaf(elapsedRow()));
      draftOf(withBlank, '');
      const without = condition(leaf(checkboxRow()));
      expect(host.readDrafts(rootWith(withBlank, without))).toEqual([null, null]);
    });

    it('stops treating an entry as a draft once it is unmarked', () => {
      const node = condition(leaf(elapsedRow()));
      const entry = draftOf(node, '5');
      host.unmarkDraft(entry);
      expect(host.isDraft(entry)).toBeFalse();
      expect((host.readTree(rootWith(node), 'And').items[0] as StLeafData).values.length).toBe(2);
    });

    it('hands a pending draft over once', () => {
      const node = condition(leaf(elapsedRow()));
      host.setPendingDraft(node, { ...emptyValueEntry(), days: '7' }, ['days']);
      const pending = host.takePendingDraft(node);
      expect(pending?.entry.days).toBe('7');
      expect(pending?.touched).toEqual(['days']);
      expect(host.takePendingDraft(node)).toBeUndefined();
    });

    it("reads a draft's touched fields so they can be re-marked on restore", () => {
      const node = condition(leaf(elapsedRow()));
      const entry = draftOf(node, '5');
      entry.get('days').markAsTouched();
      expect(host.readDrafts(rootWith(node))[0]?.touched).toEqual(['days']);
    });
  });

  describe('server value check', () => {
    const freeTextRow = (): SmarTrackRulesQualifyingConditions => ({
      ...dictRow(),
      ConditionType: SmarTrackVariableType.FreeText,
    });
    let checked: number;

    beforeEach(() => {
      checked = 0;
      host.valueChecked.subscribe(() => checked++);
    });

    it('signals valueChecked once per completed check, not for one cancelled by a new keystroke', fakeAsync(() => {
      const text = valueAt(condition(leaf(freeTextRow()))).get('text');
      text.setValue('a');
      tick(100);
      text.setValue('ab');
      tick(300);
      flushMicrotasks();
      expect(checked).toBe(1);
      expect(text.errors).toBeNull();
    }));

    it('signals valueChecked when the check fails', fakeAsync(() => {
      spyOn(TestBed.inject(SMARTRACK_CONDITION_SOURCE), 'validateValue').and.returnValue(throwError(() => new Error()));
      const text = valueAt(condition(leaf(freeTextRow()))).get('text');
      text.setValue('a');
      tick(300);
      flushMicrotasks();
      expect(checked).toBe(1);
      expect(text.errors).toEqual({ customPattern: StConditionMessages.valueCheckFailed });
    }));
  });
});
