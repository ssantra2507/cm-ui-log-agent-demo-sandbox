import { UntypedFormArray, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { CrosstabGridComponent } from './crosstab-grid.component';

/** Builds a row shaped like `IndicatorProfileEditorComponent.buildCrosstabRow`'s output. */
const buildRow = (
  opts: {
    oid?: number;
    dictionaryNumber?: number;
    dictionaryValueCount?: number;
    textValueCount?: number;
    invalid?: boolean;
  } = {}
): UntypedFormGroup =>
  new UntypedFormGroup({
    // Validators.required only rejects null/undefined/empty-string, not a non-empty {OID: 0, ...} object — a
    // genuinely-invalid row needs a null value, not just an unpicked (OID 0) one.
    CrosstabVariable: new UntypedFormControl(
      opts.invalid ? null : opts.oid ? { OID: opts.oid, Name: 'Location', Code: '' } : { OID: 0, Name: '', Code: '' },
      [Validators.required]
    ),
    DictionaryNumber: new UntypedFormControl(opts.dictionaryNumber ?? 0),
    DictionaryValues: new UntypedFormArray(
      Array.from({ length: opts.dictionaryValueCount ?? 0 }, () => new UntypedFormControl({}))
    ),
    TextValues: new UntypedFormArray(Array.from({ length: opts.textValueCount ?? 0 }, () => new UntypedFormControl(''))),
  });

describe('CrosstabGridComponent', () => {
  let component: CrosstabGridComponent;

  // No injected services on this component — a plain instance is enough to exercise its logic.
  beforeEach(() => {
    component = new CrosstabGridComponent();
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------
  describe('initial state', () => {
    it('should default isInquiry, submittedInvalid, and selectedIndex', () => {
      expect(component.isInquiry).toBeFalse();
      expect(component.submittedInvalid).toBeFalse();
      expect(component.selectedIndex).toBe(-1);
    });
  });

  describe('asGroup', () => {
    it('should return the same control it was given', () => {
      const row = buildRow();
      expect(component['asGroup'](row)).toBe(row);
    });
  });

  // ---------------------------------------------------------------------------
  // valuesSummary
  // ---------------------------------------------------------------------------
  describe('valuesSummary', () => {
    // No variable picked yet — nothing to summarise.
    it('should return an empty string when no crosstab variable is picked', () => {
      expect(component['valuesSummary'](buildRow())).toBe('');
    });

    // A dictionary-backed variable (DictionaryNumber != 0) with no values picked.
    it('should return "No values selected" for a dictionary variable with zero values', () => {
      const row = buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValueCount: 0 });
      expect(component['valuesSummary'](row)).toBe('No values selected');
    });

    // Singular wording for exactly one value.
    it('should use singular wording for exactly one dictionary value', () => {
      const row = buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValueCount: 1 });
      expect(component['valuesSummary'](row)).toBe('1 value');
    });

    // Plural wording for more than one value.
    it('should use plural wording for more than one dictionary value', () => {
      const row = buildRow({ oid: 1, dictionaryNumber: 137, dictionaryValueCount: 3 });
      expect(component['valuesSummary'](row)).toBe('3 values');
    });

    // A free-text variable (DictionaryNumber === 0) reads from TextValues instead.
    it('should count TextValues for a free-text variable', () => {
      const row = buildRow({ oid: 1, dictionaryNumber: 0, textValueCount: 2 });
      expect(component['valuesSummary'](row)).toBe('2 values');
    });

    // A free-text variable with no values picked.
    it('should return "No values selected" for a free-text variable with zero values', () => {
      const row = buildRow({ oid: 1, dictionaryNumber: 0, textValueCount: 0 });
      expect(component['valuesSummary'](row)).toBe('No values selected');
    });
  });

  // ---------------------------------------------------------------------------
  // duplicateMessage
  // ---------------------------------------------------------------------------
  describe('duplicateMessage', () => {
    // The array-level duplicates validator (noDuplicateTerms) has not fired.
    it('should return an empty string when rows has no duplicates error', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      expect(component['duplicateMessage']()).toBe('');
    });

    // The array-level duplicates validator has fired.
    it('should return the duplicate-message text when rows has a duplicates error', () => {
      component.rows = new UntypedFormArray([buildRow(), buildRow()], () => ({ duplicates: true }));
      expect(component['duplicateMessage']()).toContain('one of each value');
    });
  });

  // ---------------------------------------------------------------------------
  // onAdd (CF-021 Add containment)
  // ---------------------------------------------------------------------------
  describe('onAdd', () => {
    // Inquiry mode refuses Add outright.
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([]);
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).not.toHaveBeenCalled();
    });

    // A row-level invalid control (e.g. CrosstabVariable required but empty) blocks Add and revalidates that row.
    it('should block Add and revalidate the invalid row when one exists', () => {
      const invalidRow = buildRow({ invalid: true });
      component.rows = new UntypedFormArray([invalidRow]);
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).not.toHaveBeenCalled();
      expect(invalidRow.touched).toBeTrue();
    });

    // The array-level duplicates error also blocks Add, even with no individually-invalid row.
    it('should block Add when the array itself is invalid (duplicates) with no invalid row', () => {
      const validRow = buildRow({ oid: 1 });
      component.rows = new UntypedFormArray([validRow], () => ({ duplicates: true }));
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).not.toHaveBeenCalled();
    });

    // Every row valid and the array itself valid — Add proceeds.
    it('should emit addRow when every row and the array are valid', () => {
      component.rows = new UntypedFormArray([buildRow({ oid: 1 })]);
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).toHaveBeenCalled();
    });
  });

  describe('onRemove', () => {
    // The row-level click must never bubble into the row-select handler.
    it('should stop event propagation', () => {
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      component['onRemove'](0, event);
      expect(event.stopPropagation).toHaveBeenCalled();
    });

    // Inquiry mode refuses the removal.
    it('should not emit removeRow when isInquiry is true', () => {
      component.isInquiry = true;
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      spyOn(component.removeRow, 'emit');
      component['onRemove'](0, event);
      expect(component.removeRow.emit).not.toHaveBeenCalled();
    });

    // Not inquiry — emits removeRow with the given index.
    it('should emit removeRow with the given index', () => {
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      spyOn(component.removeRow, 'emit');
      component['onRemove'](1, event);
      expect(component.removeRow.emit).toHaveBeenCalledWith(1);
    });
  });

  describe('onRowClick', () => {
    it('should emit rowSelected with the clicked index', () => {
      spyOn(component.rowSelected, 'emit');
      component['onRowClick'](3);
      expect(component.rowSelected.emit).toHaveBeenCalledWith(3);
    });
  });

  describe('stop', () => {
    it('should stop event propagation', () => {
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      component['stop'](event);
      expect(event.stopPropagation).toHaveBeenCalled();
    });
  });
});
