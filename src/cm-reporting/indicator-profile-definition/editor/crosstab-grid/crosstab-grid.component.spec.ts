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
  // isDictionaryFor — the DICT/FTX discriminator read off the row's own DictionaryNumber
  // ---------------------------------------------------------------------------
  describe('isDictionaryFor', () => {
    it('should be true for a row with a non-zero DictionaryNumber', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137 })]);
      expect(component['isDictionaryFor'](term(1))).toBeTrue();
    });

    it('should be false for a row with DictionaryNumber 0 (free text)', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
      expect(component['isDictionaryFor'](term(1))).toBeFalse();
    });

    it('should be false for a term with no row at all (and no known type)', () => {
      component.rows = new UntypedFormArray([]);
      expect(component['isDictionaryFor'](term(1))).toBeFalse();
    });

    // The button must read the same before and after checking: an unchecked dictionary variable says
    // "Select values" too, from its known type.
    it('should be true for an unchecked variable whose known type is a dictionary', () => {
      component.rows = new UntypedFormArray([]);
      component.variableTypes = new Map([[1, 137]]);
      expect(component['isDictionaryFor'](term(1))).toBeTrue();
    });

    it('should stay false for an unchecked free-text variable', () => {
      component.rows = new UntypedFormArray([]);
      component.variableTypes = new Map([[1, 0]]);
      expect(component['isDictionaryFor'](term(1))).toBeFalse();
    });

    it("should use the known type while a just-checked row's DictionaryNumber is still loading (0)", () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
      component.variableTypes = new Map([[1, 137]]);
      expect(component['isDictionaryFor'](term(1))).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // summaryFor — the three states, ported verbatim from CrosstabSidebarComponent's own wording
  // ---------------------------------------------------------------------------
  describe('summaryFor', () => {
    it('should return "Not included in the report" when the term has no row', () => {
      component.rows = new UntypedFormArray([]);
      expect(component['summaryFor'](term(1))).toBe('Not included in the report');
    });

    it('should return "No Crosstab variable selected" for an included dictionary variable with zero values', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [] })]);
      expect(component['summaryFor'](term(1))).toBe('No Crosstab variable selected');
    });

    it('should return "No Crosstab variable selected" for an included free-text variable with zero values', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      expect(component['summaryFor'](term(1))).toBe('No Crosstab variable selected');
    });

    it('should use singular wording for exactly one selected dictionary value', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10, 'Step-Down')] })]);
      expect(component['summaryFor'](term(1))).toBe('1 Crosstab variable selected');
    });

    it('should use plural wording for more than one selected dictionary value', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10, 'A'), term(11, 'B'), term(12, 'C')] }),
      ]);
      expect(component['summaryFor'](term(1))).toBe('3 Crosstab variables selected');
    });

    it('should count TextValues (plural) for a free-text variable', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X', 'Y'] })]);
      expect(component['summaryFor'](term(1))).toBe('2 Crosstab variables selected');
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

    it('should do nothing when the term has no selected values and is not already expanded', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [] })]);
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should do nothing when the term is not included at all', () => {
      component.rows = new UntypedFormArray([]);
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should still collapse an already-expanded FTX row with no values yet (opened via onSelectValues)', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      component['onSelectValues'](term(1));
      expect(component['isExpanded'](term(1))).toBeTrue();
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should report not expanded for a term with no row, even if its OID lingers in internal expanded state', () => {
      // Simulates a stale OID left over from before the row was removed (e.g. a race between uncheck and
      // cleanup) — expanded must never read true for a term that isn't included, since the FTX "Free text"
      // block would otherwise render for it (isDictionaryFor defaults to false when there's no row).
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X'] })]);
      component['onSelectValues'](term(1));
      expect(component['isExpanded'](term(1))).toBeTrue();
      component.rows = new UntypedFormArray([]);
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
  // initialExpandedOIDs / expandedOIDsChange — AB# Crosstab panel reopened via pill restore: the panel is torn
  // down and recreated, so without seeding from the parent's persisted state the chevrons re-collapse even
  // though the underlying selected values are still there.
  // ---------------------------------------------------------------------------
  describe('initialExpandedOIDs / expandedOIDsChange', () => {
    it('should seed expanded state from initialExpandedOIDs on the first ngOnChanges', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] })]);
      component.initialExpandedOIDs = [1];
      component.ngOnChanges({ initialExpandedOIDs: {} as never });
      expect(component['isExpanded'](term(1))).toBeTrue();
    });

    it('should seed from multiple OIDs independently', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] }),
        buildRow({ oid: 2, dictionaryNumber: 137, dictionaryValues: [term(11)] }),
      ]);
      component.initialExpandedOIDs = [2];
      component.ngOnChanges({ initialExpandedOIDs: {} as never });
      expect(component['isExpanded'](term(1))).toBeFalse();
      expect(component['isExpanded'](term(2))).toBeTrue();
    });

    it('should only seed once — a later ngOnChanges does not re-seed over user toggles', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] })]);
      component.initialExpandedOIDs = [1];
      component.ngOnChanges({ initialExpandedOIDs: {} as never });
      component['toggleExpand'](term(1));
      expect(component['isExpanded'](term(1))).toBeFalse();
      component.ngOnChanges({ initialExpandedOIDs: {} as never });
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should emit the current expanded OIDs when toggleExpand changes state', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10)] })]);
      spyOn(component.expandedOIDsChange, 'emit');
      component['toggleExpand'](term(1));
      expect(component.expandedOIDsChange.emit).toHaveBeenCalledWith([1]);
      component['toggleExpand'](term(1));
      expect(component.expandedOIDsChange.emit).toHaveBeenCalledWith([]);
    });

    it('should emit when onSelectValues expands an FTX row', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
      spyOn(component.expandedOIDsChange, 'emit');
      component['onSelectValues'](term(1));
      expect(component.expandedOIDsChange.emit).toHaveBeenCalledWith([1]);
    });

    it('should emit when addFreeTextValue expands the row', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      spyOn(component.expandedOIDsChange, 'emit');
      component['getFreeTextControl'](term(1)).setValue('New Value');
      component['addFreeTextValue'](term(1));
      expect(component.expandedOIDsChange.emit).toHaveBeenCalledWith([1]);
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

    // Unchecking must clear any expanded/free-text state so a stale OID can't leak the "Free text" block into
    // view for a no-longer-included variable, and a later re-check starts clean.
    describe('uncheck cleanup', () => {
      it('should clear expanded state and emit when unchecking an expanded FTX variable', () => {
        component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X'] })]);
        component['onSelectValues'](term(1));
        expect(component['isExpanded'](term(1))).toBeTrue();

        spyOn(component.expandedOIDsChange, 'emit');
        component['onToggle'](term(1), new CustomEvent('symplvalue', { detail: false }));
        expect(component.expandedOIDsChange.emit).toHaveBeenCalledWith([]);

        // Simulate the parent removing the row in response to variableToggled.
        component.rows = new UntypedFormArray([]);
        expect(component['isExpanded'](term(1))).toBeFalse();
      });

      it('should not emit expandedOIDsChange when unchecking a term that was never expanded', () => {
        component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
        spyOn(component.expandedOIDsChange, 'emit');
        component['onToggle'](term(1), new CustomEvent('symplvalue', { detail: false }));
        expect(component.expandedOIDsChange.emit).not.toHaveBeenCalled();
      });

      it('should discard the stale free-text control/error so a later re-check starts clean', () => {
        component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
        component['getFreeTextControl'](term(1)).setValue('existing');
        component['addFreeTextValue'](term(1));
        expect(component['freeTextError'](term(1))).toBe('Duplicate entries found');

        component['onToggle'](term(1), new CustomEvent('symplvalue', { detail: false }));

        expect(component['freeTextError'](term(1))).toBe('');
        expect(component['getFreeTextControl'](term(1)).value).toBe('');
      });

      it('should not touch expanded/free-text state when checking a variable on', () => {
        component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X'] })]);
        component['onSelectValues'](term(1));
        spyOn(component.expandedOIDsChange, 'emit');
        component['onToggle'](term(1), new CustomEvent('symplvalue', { detail: true }));
        expect(component.expandedOIDsChange.emit).not.toHaveBeenCalled();
        expect(component['isExpanded'](term(1))).toBeTrue();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // onSelectValues — DICT opens the picker modal (parent's job, via `selectValues`); FTX just expands this
  // row's own inline "Free text" entry, with no modal and no emit.
  // ---------------------------------------------------------------------------
  describe('onSelectValues', () => {
    it('should emit selectValues for an included DICT-type variable', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137 })]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).toHaveBeenCalledWith(term(1));
    });

    it('should expand the row inline, without emitting, for an included FTX-type variable', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).not.toHaveBeenCalled();
      expect(component['isExpanded'](term(1))).toBeTrue();
    });

    it('should not emit or expand when the term is not included', () => {
      component.rows = new UntypedFormArray([]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).not.toHaveBeenCalled();
      expect(component['isExpanded'](term(1))).toBeFalse();
    });

    it('should not emit or expand when isInquiry is true, even if included', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 137 })]);
      spyOn(component.selectValues, 'emit');
      component['onSelectValues'](term(1));
      expect(component.selectValues.emit).not.toHaveBeenCalled();
      expect(component['isExpanded'](term(1))).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // onRemoveValue — the X icon on each row of the expanded selected-values list, DICT and FTX alike
  // ---------------------------------------------------------------------------
  describe('onRemoveValue', () => {
    it('should remove a dictionary value at the given index and mark the array dirty', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValues: [term(10, 'A'), term(11, 'B')] }),
      ]);
      component['onRemoveValue'](term(1), 0);
      expect(component['selectedValuesFor'](term(1))).toEqual(['B']);
      expect((component.rows.at(0) as UntypedFormGroup).get('DictionaryValues')?.dirty).toBeTrue();
    });

    it('should remove a free-text value at the given index', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X', 'Y', 'Z'] })]);
      component['onRemoveValue'](term(1), 1);
      expect(component['selectedValuesFor'](term(1))).toEqual(['X', 'Z']);
    });

    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['X'] })]);
      component['onRemoveValue'](term(1), 0);
      expect(component['selectedValuesFor'](term(1))).toEqual(['X']);
    });

    it('should do nothing when the term has no row', () => {
      component.rows = new UntypedFormArray([]);
      expect(() => component['onRemoveValue'](term(1), 0)).not.toThrow();
    });
  });

  // ---------------------------------------------------------------------------
  // getFreeTextControl / freeTextError / addFreeTextValue — the inline "Free text" entry block
  // ---------------------------------------------------------------------------
  describe('free-text entry', () => {
    it('should return the same control instance for the same term across calls', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
      const first = component['getFreeTextControl'](term(1));
      const second = component['getFreeTextControl'](term(1));
      expect(first).toBe(second);
    });

    it('should return independent controls for different terms', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 }), buildRow({ oid: 2, dictionaryNumber: 0 })]);
      const a = component['getFreeTextControl'](term(1));
      const b = component['getFreeTextControl'](term(2));
      expect(a).not.toBe(b);
    });

    it('should add a trimmed value, clear the input, and expand the row', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      component['getFreeTextControl'](term(1)).setValue('  New Value  ');
      component['addFreeTextValue'](term(1));
      expect(component['selectedValuesFor'](term(1))).toEqual(['New Value']);
      expect(component['getFreeTextControl'](term(1)).value).toBe('');
      expect(component['isExpanded'](term(1))).toBeTrue();
    });

    it('should do nothing for a blank/whitespace-only value', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      component['getFreeTextControl'](term(1)).setValue('   ');
      component['addFreeTextValue'](term(1));
      expect(component['selectedValuesFor'](term(1))).toEqual([]);
    });

    it('should reject a value over 40 characters with an error, without adding it', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      component['getFreeTextControl'](term(1)).setValue('x'.repeat(41));
      component['addFreeTextValue'](term(1));
      expect(component['selectedValuesFor'](term(1))).toEqual([]);
      expect(component['freeTextError'](term(1))).toContain('40 characters');
    });

    it('should reject a case-insensitive duplicate with an error, without adding it', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
      component['getFreeTextControl'](term(1)).setValue('existing');
      component['addFreeTextValue'](term(1));
      expect(component['selectedValuesFor'](term(1))).toEqual(['Existing']);
      expect(component['freeTextError'](term(1))).toBe('Duplicate entries found');
    });

    it('should clear duplicate error when input value changes to a non-duplicate value', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
      const control = component['getFreeTextControl'](term(1));
      control.setValue('existing');
      component['addFreeTextValue'](term(1));
      expect(component['freeTextError'](term(1))).toBe('Duplicate entries found');
      // Change to a different non-duplicate value
      control.setValue('Different Value');
      expect(component['freeTextError'](term(1))).toBe('');
    });

    it('should clear duplicate error when input is cleared', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
      const control = component['getFreeTextControl'](term(1));
      control.setValue('existing');
      component['addFreeTextValue'](term(1));
      expect(component['freeTextError'](term(1))).toBe('Duplicate entries found');
      // Clear the input
      control.setValue('');
      expect(component['freeTextError'](term(1))).toBe('');
    });

    it('should clear a prior error once a valid value is added', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
      component['getFreeTextControl'](term(1)).setValue('existing');
      component['addFreeTextValue'](term(1));
      expect(component['freeTextError'](term(1))).not.toBe('');
      component['getFreeTextControl'](term(1)).setValue('New One');
      component['addFreeTextValue'](term(1));
      expect(component['freeTextError'](term(1))).toBe('');
      expect(component['selectedValuesFor'](term(1))).toEqual(['Existing', 'New One']);
    });

    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] })]);
      component['getFreeTextControl'](term(1)).setValue('Blocked');
      component['addFreeTextValue'](term(1));
      expect(component['selectedValuesFor'](term(1))).toEqual([]);
    });

    it('should return an empty error string when none has been set for the term', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0 })]);
      expect(component['freeTextError'](term(1))).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // hasPendingErrors — mirrors crosstab-sidebar.component.ts's hasValidationErrors(); lets the editor's close
  // gate (AB#1783045) see this grid's own local free-text error state.
  // ---------------------------------------------------------------------------
  describe('hasPendingErrors', () => {
    it('should return false on a fresh grid with no free-text errors recorded', () => {
      expect(component.hasPendingErrors()).toBeFalse();
    });

    it('should return true once a free-text duplicate error is set', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
      component['getFreeTextControl'](term(1)).setValue('existing');
      component['addFreeTextValue'](term(1));
      expect(component.hasPendingErrors()).toBeTrue();
    });

    it('should return false again once the error-producing entry is cleared by a valid add', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1, dictionaryNumber: 0, textValues: ['Existing'] })]);
      component['getFreeTextControl'](term(1)).setValue('existing');
      component['addFreeTextValue'](term(1));
      expect(component.hasPendingErrors()).toBeTrue();
      component['getFreeTextControl'](term(1)).setValue('New One');
      component['addFreeTextValue'](term(1));
      expect(component.hasPendingErrors()).toBeFalse();
    });

    it('should return true when any one of several terms has a pending error', () => {
      component.rows = new UntypedFormArray([
        buildRow({ oid: 1, dictionaryNumber: 0, textValues: [] }),
        buildRow({ oid: 2, dictionaryNumber: 0, textValues: ['Existing'] }),
      ]);
      component['getFreeTextControl'](term(2)).setValue('existing');
      component['addFreeTextValue'](term(2));
      expect(component.hasPendingErrors()).toBeTrue();
    });
  });
});
