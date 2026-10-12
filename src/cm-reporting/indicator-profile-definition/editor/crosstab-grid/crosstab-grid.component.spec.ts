import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { DictTerm } from 'projects/cm-midas-api';
import { CrosstabGridComponent } from './crosstab-grid.component';

const term = (oid: number, name = 'Location'): DictTerm => ({ OID: oid, Name: name, Code: '' });

/** Builds a row shaped like `IndicatorProfileEditorComponent.buildCrosstabRow`'s output. */
const buildRow = (
  opts: {
    oid?: number;
    dictionaryNumber?: number;
    dictionaryValues?: DictTerm[];
    textValues?: string[];
  } = {}
): UntypedFormGroup =>
  new UntypedFormGroup({
    CrosstabVariable: new UntypedFormControl(opts.oid ? term(opts.oid) : { OID: 0, Name: '', Code: '' }),
    DictionaryNumber: new UntypedFormControl(opts.dictionaryNumber ?? 0),
    DictionaryValues: new UntypedFormArray(
      (opts.dictionaryValues ?? []).map((value) => new UntypedFormGroup({ DictionaryValue: new UntypedFormControl(value) }))
    ),
    TextValues: new UntypedFormArray(
      (opts.textValues ?? []).map((value) => new UntypedFormGroup({ TextValue: new UntypedFormControl(value) }))
    ),
  });

describe('CrosstabGridComponent', () => {
  let component: CrosstabGridComponent;

  // No injected services on this component — a plain instance is enough to exercise its logic.
  beforeEach(() => {
    component = new CrosstabGridComponent();
    component.rows = new UntypedFormArray([]);
    component.availableVariables = [];
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------
  describe('initial state', () => {
    it('should default isInquiry and submittedInvalid', () => {
      expect(component.isInquiry).toBeFalse();
      expect(component.submittedInvalid).toBeFalse();
    });

    it('should default availableVariables to an empty array', () => {
      const fresh = new CrosstabGridComponent();
      expect(fresh.availableVariables).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------
  // rowIndexFor / isIncluded — the checklist's checked state is derived from `rows`, not a flag
  // ---------------------------------------------------------------------------
  describe('rowIndexFor / isIncluded', () => {
    it('should report -1 / not included when no row matches the term OID', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 5 })]);
      expect(component['rowIndexFor'](term(99))).toBe(-1);
      expect(component['isIncluded'](term(99))).toBeFalse();
    });

    it('should report the row index / included when a row matches the term OID', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 5 }), buildRow({ oid: 7 })]);
      expect(component['rowIndexFor'](term(7))).toBe(1);
      expect(component['isIncluded'](term(7))).toBeTrue();
    });

    // The checklist always lists every available variable, whether or not it has a row — availableVariables is
    // the full set, rows is only the included subset.
    it('should treat availableVariables as the full set independent of which rows exist', () => {
      component.availableVariables = [term(1, 'A'), term(2, 'B'), term(3, 'C')];
      component.rows = new UntypedFormArray([buildRow({ oid: 2 })]);
      expect(component.availableVariables.length).toBe(3);
      expect(component['isIncluded'](term(1))).toBeFalse();
      expect(component['isIncluded'](term(2))).toBeTrue();
      expect(component['isIncluded'](term(3))).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // summaryFor — the three states
  // ---------------------------------------------------------------------------
  describe('summaryFor', () => {
    it('should return "Not included in the report" when the term has no row', () => {
      component.rows = new UntypedFormArray([]);
      expect(component['summaryFor'](term(1))).toBe('Not included in the report');
    });

    it('should return "Summary of all the data" for an included dictionary variable with zero values', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [] })]);
      expect(component['summaryFor'](term(1))).toBe('Summary of all the data');
    });

    it('should return "Summary of all the data" for an included free-text variable with zero values', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      expect(component['summaryFor'](term(1))).toBe('Summary of all the data');
    });

    it('should use singular wording for exactly one selected dictionary value', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10, 'Step-Down')] })]);
      expect(component['summaryFor'](term(1))).toBe('Summary and 1 selected value');
    });

    it('should use plural wording for more than one selected dictionary value', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10, 'A'), term(11, 'B'), term(12, 'C')] }),
      ]);
      expect(component['summaryFor'](term(1))).toBe('Summary and 3 selected values');
    });

    it('should count TextValues (plural) for a free-text variable', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X', 'Y'] })]);
      expect(component['summaryFor'](term(1))).toBe('Summary and 2 selected values');
    });
  });

  // ---------------------------------------------------------------------------
  // selectedValuesFor / hasSelectedValues
  // ---------------------------------------------------------------------------
  describe('selectedValuesFor / hasSelectedValues', () => {
    it('should return an empty array and false when the term has no row', () => {
      component.rows = new UntypedFormArray([]);
      expect(component['selectedValuesFor'](term(1))).toEqual([]);
      expect(component['hasSelectedValues'](term(1))).toBeFalse();
    });

    it('should return the dictionary values’ names for a dictionary variable', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10, 'Step-Down'), term(11, 'ICU')] }),
      ]);
      expect(component['selectedValuesFor'](term(1))).toEqual(['Step-Down', 'ICU']);
      expect(component['hasSelectedValues'](term(1))).toBeTrue();
    });

    it('should return the free-text values for a free-text variable', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Alpha', 'Beta'] })]);
      expect(component['selectedValuesFor'](term(1))).toEqual(['Alpha', 'Beta']);
      expect(component['hasSelectedValues'](term(1))).toBeTrue();
    });

    it('should return false/empty for an included variable with zero values', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [] })]);
      expect(component['selectedValuesFor'](term(1))).toEqual([]);
      expect(component['hasSelectedValues'](term(1))).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // isExpanded / toggleExpand — only meaningful when there are selected values
  // ---------------------------------------------------------------------------
  describe('isExpanded / toggleExpand', () => {
    it('should start collapsed', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] })]);
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should expand then collapse on repeated toggles when the term has selected values', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] })]);
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeTrue();
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should do nothing when the term has no selected values ("Summary of all the data")', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [] })]);
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should do nothing when the term is not included at all', () => {
      component.rows = new UntypedFormArray([]);
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should track expansion per variable OID independently', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] }),
        buildRow({ oid: 2, dictionaryNumber: 137, dictionaryValues: [term(11)] }),
      ]);
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeTrue();
      expect(component['isExpanded'](term(2))).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // duplicateMessage
  // ---------------------------------------------------------------------------
  describe('duplicateMessage', () => {
    it('should return an empty string when rows has no duplicates error', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1 })]);
      expect(component['duplicateMessage']()).toBe('');
    });

    it('should return the duplicate-message text when rows has a duplicates error', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1 }), buildRow({ oid: 1 })], () => ({ duplicates: true }));
      expect(component['duplicateMessage']()).toContain('one of each value');
    });
  });

  // ---------------------------------------------------------------------------
  // onToggle — the checkbox event, gated by isInquiry
  // ---------------------------------------------------------------------------
  describe('onToggle', () => {
    it('should emit toggle with the term and the checked state from a CustomEvent', () => {
      spyOn(component.variableToggled, 'emit');
      const event = new CustomEvent('symplvalue', { detail: true });
      component['onToggle'](term(1), event);
      expect(component.variableToggled.emit).toHaveBeenCalledWith({ term: term(1), checked: true });
    });

    it('should emit checked: false when the CustomEvent detail is false', () => {
      spyOn(component.variableToggled, 'emit');
      const event = new CustomEvent('symplvalue', { detail: false });
      component['onToggle'](term(1), event);
      expect(component.variableToggled.emit).toHaveBeenCalledWith({ term: term(1), checked: false });
    });

    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      spyOn(component.variableToggled, 'emit');
      const event = new CustomEvent('symplvalue', { detail: true });
      component['onToggle'](term(1), event);
      expect(component.variableToggled.emit).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // onSelectValues — only fires for an already-included, non-inquiry variable
  // ---------------------------------------------------------------------------
  describe('onSelectValues', () => {
    it('should emit selectValues when the term is included and not inquiry', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1 })]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).toHaveBeenCalledWith(term(1));
    });

    it('should not emit when the term is not included', () => {
      component.rows = new UntypedFormArray([]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).not.toHaveBeenCalled();
    });

    it('should not emit when isInquiry is true, even if included', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([buildRow({ oid: 1 })]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).not.toHaveBeenCalled();
    });
  });
});
