import { UntypedFormArray, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { RestrictionsGridComponent } from './restrictions-grid.component';

/** Builds a row shaped like `IndicatorProfileEditorComponent.buildRestrictionRow`'s output. */
const buildRow = (opts: { invalid?: boolean } = {}): UntypedFormGroup =>
  new UntypedFormGroup({
    // Validators.required only rejects null/undefined/empty-string, not a non-empty {OID: 0, ...} object — a
    // genuinely-invalid row needs a null value.
    IndicatorRestrictions: new UntypedFormControl(opts.invalid ? null : { OID: 0, Name: '', Code: '' }, [
      Validators.required,
    ]),
  });

describe('RestrictionsGridComponent', () => {
  let component: RestrictionsGridComponent;

  // No injected services on this component — a plain instance is enough to exercise its logic.
  beforeEach(() => {
    component = new RestrictionsGridComponent();
  });

  describe('initial state', () => {
    it('should default isInquiry to false', () => {
      expect(component.isInquiry).toBeFalse();
    });
  });

  describe('asGroup', () => {
    it('should return the same control it was given', () => {
      const row = buildRow();
      expect(component['asGroup'](row)).toBe(row);
    });
  });

  // The browse field's own text (prototype's "Browse to select…" field) — comma-joined restriction names.
  describe('summaryText', () => {
    it('should return an empty string when there are no rows', () => {
      component.rows = new UntypedFormArray([]);
      expect(component['summaryText']()).toBe('');
    });

    it('should return a single row\'s Name with no comma', () => {
      component.rows = new UntypedFormArray([
        new UntypedFormGroup({ IndicatorRestrictions: new UntypedFormControl({ OID: 1, Name: 'Risk Management' }) }),
      ]);
      expect(component['summaryText']()).toBe('Risk Management');
    });

    it('should comma-join multiple rows\' Names in row order', () => {
      component.rows = new UntypedFormArray([
        new UntypedFormGroup({ IndicatorRestrictions: new UntypedFormControl({ OID: 1, Name: 'Risk Management' }) }),
        new UntypedFormGroup({ IndicatorRestrictions: new UntypedFormControl({ OID: 2, Name: 'Encounter' }) }),
      ]);
      expect(component['summaryText']()).toBe('Risk Management, Encounter');
    });

    it('should filter out a row with a blank/missing Name', () => {
      component.rows = new UntypedFormArray([
        new UntypedFormGroup({ IndicatorRestrictions: new UntypedFormControl({ OID: 1, Name: 'Risk Management' }) }),
        new UntypedFormGroup({ IndicatorRestrictions: new UntypedFormControl({ OID: 0, Name: '' }) }),
      ]);
      expect(component['summaryText']()).toBe('Risk Management');
    });
  });

  describe('duplicateMessage', () => {
    // The array-level duplicates validator (noDuplicateTerms) has not fired.
    it('should return an empty string when rows has no duplicates error', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      expect(component['duplicateMessage']()).toBe('');
    });

    // The array-level duplicates validator has fired (D-29: multi-row, so duplicates ARE possible).
    it('should return the duplicate-message text when rows has a duplicates error', () => {
      component.rows = new UntypedFormArray([buildRow(), buildRow()], () => ({ duplicates: true }));
      expect(component['duplicateMessage']()).toContain('one of each value');
    });
  });

  describe('onAdd (CF-021 Add containment)', () => {
    // Inquiry mode refuses Add outright.
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([]);
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).not.toHaveBeenCalled();
    });

    // A row-level invalid control blocks Add and revalidates (touches) that row.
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
      component.rows = new UntypedFormArray([buildRow()], () => ({ duplicates: true }));
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).not.toHaveBeenCalled();
    });

    // Every row valid and the array itself valid — Add proceeds.
    it('should emit addRow when every row and the array are valid', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      spyOn(component.addRow, 'emit');
      component['onAdd']();
      expect(component.addRow.emit).toHaveBeenCalled();
    });
  });

  describe('onRemove', () => {
    // Inquiry mode refuses the removal.
    it('should not emit removeRow when isInquiry is true', () => {
      component.isInquiry = true;
      spyOn(component.removeRow, 'emit');
      component['onRemove'](0);
      expect(component.removeRow.emit).not.toHaveBeenCalled();
    });

    // Not inquiry — emits removeRow with the given index.
    it('should emit removeRow with the given index', () => {
      spyOn(component.removeRow, 'emit');
      component['onRemove'](2);
      expect(component.removeRow.emit).toHaveBeenCalledWith(2);
    });
  });
});
