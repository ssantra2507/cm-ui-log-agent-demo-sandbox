import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictRef } from '../../models/rule-indicator-processing-tab';
import { TermGridSpec } from '../../models/rule-indicator-processing.constants';
import { RipTermGridComponent } from './term-grid.component';
import { buildTermArray, buildTermRow, TermRowArray } from './term-row-form';

describe('RipTermGridComponent', () => {
  let fixture: ComponentFixture<RipTermGridComponent>;
  let component: RipTermGridComponent;
  let cv: CMValidators;

  const term = (OID: number, Name = `T${OID}`): DictRef => ({ OID, Code: `C${OID}`, Name });

  const spec = (kind: TermGridSpec['kind'] = 'date', details: TermGridSpec['details'] = null): TermGridSpec => ({
    caption: '',
    termLabel: 'Worklist Rules',
    kind,
    startLabel: 'Start Date',
    endLabel: 'End Date',
    details,
    hints: [],
    lookupTitle: 'Worklist Rules',
  });

  const setUp = (gridSpec: TermGridSpec, rows: TermRowArray, readOnly = false): void => {
    fixture.componentRef.setInput('spec', gridSpec);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('readOnly', readOnly);
    // Flushes the constructor's toObservable(rows) effect, so it actually subscribes to THIS array's
    // valueChanges/statusChanges before a test pushes/edits a row.
    fixture.detectChanges();
  };

  beforeEach(() => {
    cv = new CMValidators();
    TestBed.configureTestingModule({ imports: [RipTermGridComponent] });
    fixture = TestBed.createComponent(RipTermGridComponent);
    component = fixture.componentInstance;
  });

  // ─── controls / addLabel / dpConfig / hasDateColumns / columnCount ────────

  describe('computed signals', () => {
    it('addLabel prefixes the term label', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      expect(component.addLabel()).toBe('Add Worklist Rules');
    });

    it('hasDateColumns is true for "date" and "month", false otherwise', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      expect(component.hasDateColumns()).toBeTrue();
      setUp(spec('month'), buildTermArray(cv, 'month', []));
      expect(component.hasDateColumns()).toBeTrue();
      setUp(spec('monthsBack'), buildTermArray(cv, 'monthsBack', []));
      expect(component.hasDateColumns()).toBeFalse();
      setUp(spec('none'), buildTermArray(cv, 'none', []));
      expect(component.hasDateColumns()).toBeFalse();
    });

    it('dpConfig switches to month-year config only for kind "month"', () => {
      setUp(spec('month'), buildTermArray(cv, 'month', []));
      expect(component.dpConfig().minMode).toBe('month');
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      expect(component.dpConfig().minMode).toBeUndefined();
    });

    it('columnCount accounts for kind and read-only (no action column)', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []), false);
      expect(component.columnCount()).toBe(4); // term + start + end + action
      setUp(spec('date'), buildTermArray(cv, 'date', []), true);
      expect(component.columnCount()).toBe(3); // no action column
      setUp(spec('monthsBack'), buildTermArray(cv, 'monthsBack', []), false);
      expect(component.columnCount()).toBe(3); // term + monthsBack + action
      setUp(spec('none'), buildTermArray(cv, 'none', []), false);
      expect(component.columnCount()).toBe(2); // term + action
    });

    it('controls() reflects the current rows and bumps on a push', () => {
      // Starts empty: a non-empty rows() input would render a real cm-dictionary per row on the
      // setUp() detectChanges() below, which this spec does not provide the deep DI for
      // (DictionaryService/AuthenticationService/etc.) — rows pushed afterwards are read only through
      // the signal, never re-rendered (OnPush, no further detectChanges() call), so they stay safe to push.
      const rows = buildTermArray(cv, 'none', []);
      setUp(spec('none'), rows);
      expect(component.controls().length).toBe(0);
      rows.push(buildTermRow(cv, 'none', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.controls().length).toBe(1);
      rows.push(buildTermRow(cv, 'none', { term: term(2), start: '', end: '', monthsBack: '' }));
      expect(component.controls().length).toBe(2);
    });
  });

  // ─── refresh ────────────────────────────────────────────────────────────

  describe('refresh', () => {
    it('re-reads the rows after a silent (emitEvent: false) mutation', () => {
      const rows = buildTermArray(cv, 'none', []);
      setUp(spec('none'), rows);
      expect(component.controls().length).toBe(0); // warms the computed at the pre-mutation state
      rows.push(buildTermRow(cv, 'none', { term: term(1), start: '', end: '', monthsBack: '' }), { emitEvent: false });
      expect(component.controls().length).toBe(0); // the silent push never bumped revision
      component.refresh();
      expect(component.controls().length).toBe(1);
    });
  });

  // ─── onAdd / onRemove / onDetails ───────────────────────────────────────

  describe('onAdd', () => {
    it('emits when not read-only', () => {
      setUp(spec('none'), buildTermArray(cv, 'none', []), false);
      spyOn(component.add, 'emit');
      component.onAdd();
      expect(component.add.emit).toHaveBeenCalled();
    });

    it('does not emit when read-only', () => {
      setUp(spec('none'), buildTermArray(cv, 'none', []), true);
      spyOn(component.add, 'emit');
      component.onAdd();
      expect(component.add.emit).not.toHaveBeenCalled();
    });
  });

  describe('onRemove', () => {
    it('emits the row index when not read-only', () => {
      setUp(spec('none'), buildTermArray(cv, 'none', []), false);
      spyOn(component.remove, 'emit');
      component.onRemove(2);
      expect(component.remove.emit).toHaveBeenCalledWith(2);
    });

    it('does not emit when read-only', () => {
      setUp(spec('none'), buildTermArray(cv, 'none', []), true);
      spyOn(component.remove, 'emit');
      component.onRemove(0);
      expect(component.remove.emit).not.toHaveBeenCalled();
    });
  });

  describe('onDetails', () => {
    it('emits the row’s term value', () => {
      setUp(spec('none', 'rule'), buildTermArray(cv, 'none', []));
      const row = buildTermRow(cv, 'none', { term: term(1, 'Rule One'), start: '', end: '', monthsBack: '' });
      spyOn(component.details, 'emit');
      component.onDetails(row);
      expect(component.details.emit).toHaveBeenCalledWith(term(1, 'Rule One'));
    });

    // AB (user feedback): clearing the dictionary lookup used to leave "View details" clickable, opening
    // the modal with no OID instead of just staying disabled.
    it('does not emit when the term has been cleared back to blank', () => {
      setUp(spec('none', 'rule'), buildTermArray(cv, 'none', []));
      const row = buildTermRow(cv, 'none', { term: term(0, ''), start: '', end: '', monthsBack: '' });
      spyOn(component.details, 'emit');
      component.onDetails(row);
      expect(component.details.emit).not.toHaveBeenCalled();
    });
  });

  describe('hasTerm', () => {
    it('is true once a term with a real OID is picked', () => {
      setUp(spec('none', 'rule'), buildTermArray(cv, 'none', []));
      const row = buildTermRow(cv, 'none', { term: term(1, 'Rule One'), start: '', end: '', monthsBack: '' });
      expect(component.hasTerm(row)).toBeTrue();
    });

    it('is false for a blank/zero-OID term, including null', () => {
      setUp(spec('none', 'rule'), buildTermArray(cv, 'none', []));
      const zeroOidRow = buildTermRow(cv, 'none', { term: term(0, ''), start: '', end: '', monthsBack: '' });
      expect(component.hasTerm(zeroOidRow)).toBeFalse();
      const nullTermRow = buildTermRow(cv, 'none', { term: null as never, start: '', end: '', monthsBack: '' });
      expect(component.hasTerm(nullTermRow)).toBeFalse();
    });
  });

  describe('otherTerms', () => {
    it('returns every other row’s current term, excluding this row and empty terms', () => {
      const rows = buildTermArray(cv, 'none', []);
      setUp(spec('none'), rows);
      rows.push(buildTermRow(cv, 'none', { term: term(1), start: '', end: '', monthsBack: '' }));
      rows.push(buildTermRow(cv, 'none', { term: { OID: 0, Code: '', Name: '' }, start: '', end: '', monthsBack: '' }));
      rows.push(buildTermRow(cv, 'none', { term: term(3), start: '', end: '', monthsBack: '' }));
      expect(component.otherTerms(0)).toEqual([term(3)]);
      expect(component.otherTerms(1)).toEqual([term(1), term(3)]);
      expect(component.otherTerms(2)).toEqual([term(1)]);
    });

    it('returns [] when there are no other rows', () => {
      const rows = buildTermArray(cv, 'none', []);
      setUp(spec('none'), rows);
      rows.push(buildTermRow(cv, 'none', { term: term(1), start: '', end: '', monthsBack: '' }));
      expect(component.otherTerms(0)).toEqual([]);
    });
  });

  // ─── markEdited / orderError ────────────────────────────────────────────

  describe('markEdited / orderError', () => {
    it('returns "" when the row has no dateOrder error', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '' });
      expect(component.orderError(row, 'start')).toBe('');
      expect(component.orderError(row, 'end')).toBe('');
    });

    it('shows the order message on the last-edited cell (default "end")', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '03/01/2026', end: '01/01/2026', monthsBack: '' });
      row.updateValueAndValidity();
      expect(component.orderError(row, 'end')).not.toBe('');
      expect(component.orderError(row, 'start')).toBe('');
    });

    it('moves the shown message to whichever cell was edited last', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '03/01/2026', end: '01/01/2026', monthsBack: '' });
      row.updateValueAndValidity();
      component.markEdited(row, 'start');
      expect(component.orderError(row, 'start')).not.toBe('');
      expect(component.orderError(row, 'end')).toBe('');
    });
  });

  // ─── cellError / cellClass ──────────────────────────────────────────────

  describe('cellError', () => {
    it('hides a required error until the cell is touched and dirty', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '', end: '01/01/2026', monthsBack: '' });
      expect(component.cellError(row, 'start')).toBe('');
      row.controls.start.markAsTouched();
      row.controls.start.markAsDirty();
      expect(component.cellError(row, 'start')).toBe(component.requiredMessage);
    });

    // AB#1804925: the kind-based wording split ("Enter a month as MM/YYYY." for month vs. "Invalid
    // date" for date) was removed — both kinds now show the same flat "Invalid date" message.
    it('shows the flat "Invalid date" format error immediately regardless of touched/dirty, for both kinds', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const dateRow = buildTermRow(cv, 'date', { term: term(1), start: 'not-a-date', end: '01/01/2026', monthsBack: '' });
      expect(component.cellError(dateRow, 'start')).toBe('Invalid date');

      setUp(spec('month'), buildTermArray(cv, 'month', []));
      const monthRow = buildTermRow(cv, 'month', { term: term(1), start: 'not-a-date', end: '01/2026', monthsBack: '' });
      expect(component.cellError(monthRow, 'start')).toBe('Invalid date');
    });

    it('returns the monthsBack-specific invalid message', () => {
      setUp(spec('monthsBack'), buildTermArray(cv, 'monthsBack', []));
      const row = buildTermRow(cv, 'monthsBack', { term: term(1), start: '', end: '', monthsBack: '-5' });
      expect(component.cellError(row, 'monthsBack')).toBe(component.monthsBackInvalid);
    });

    it('returns "" when the control has no errors', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '' });
      expect(component.cellError(row, 'start')).toBe('');
    });

    // AB#1804925: reverted — the legacy year-range messages (yearTooHigh/yearTooLow) were removed
    // from both `CMValidators` and `cellError()`'s own priority checks. A year outside the legacy
    // range (too high or too low) now falls through to the same flat "Invalid date" as any other
    // format failure, on both grid kinds.
    it('shows the flat "Invalid date" message (not "Must be before 2700") for a year too high, on both kinds', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const dateRow = buildTermRow(cv, 'date', { term: term(1), start: '01/01/2700', end: '01/01/2701', monthsBack: '' });
      expect(component.cellError(dateRow, 'start')).toBe('Invalid date');

      setUp(spec('month'), buildTermArray(cv, 'month', []));
      const monthRow = buildTermRow(cv, 'month', { term: term(1), start: '04/3345', end: '05/2026', monthsBack: '' });
      expect(component.cellError(monthRow, 'start')).toBe('Invalid date');
    });

    it('shows the flat "Invalid date" message (not "Date cannot be before 1/1/1800.") for a year too low, on both kinds', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const dateRow = buildTermRow(cv, 'date', { term: term(1), start: '01/01/1799', end: '02/01/1800', monthsBack: '' });
      expect(component.cellError(dateRow, 'start')).toBe('Invalid date');

      setUp(spec('month'), buildTermArray(cv, 'month', []));
      const monthRow = buildTermRow(cv, 'month', { term: term(1), start: '01/1123', end: '02/2026', monthsBack: '' });
      expect(component.cellError(monthRow, 'start')).toBe('Invalid date');
    });
  });

  describe('cellClass', () => {
    it('is the invalid class when cellError is set', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: 'not-a-date', end: '01/01/2026', monthsBack: '' });
      expect(component.cellClass(row, 'start')).toBe('form-icon-field-invalid');
    });

    it('is the invalid class when only the order error is set', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '03/01/2026', end: '01/01/2026', monthsBack: '' });
      row.updateValueAndValidity();
      expect(component.cellClass(row, 'end')).toBe('form-icon-field-invalid');
    });

    it('is the valid class when there is no error at all', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '' });
      expect(component.cellClass(row, 'start')).toBe('form-icon-field');
    });

    it('never consults orderError for the monthsBack cell', () => {
      setUp(spec('monthsBack'), buildTermArray(cv, 'monthsBack', []));
      const row = buildTermRow(cv, 'monthsBack', { term: term(1), start: '', end: '', monthsBack: '3' });
      expect(component.cellClass(row, 'monthsBack')).toBe('form-icon-field');
    });
  });

  // ─── termError / termClass ──────────────────────────────────────────────

  describe('termError / termClass', () => {
    it('hides the required message until touched and dirty', () => {
      setUp(spec('none'), buildTermArray(cv, 'none', []));
      const row = buildTermRow(cv, 'none', { term: { OID: 0, Code: '', Name: '' }, start: '', end: '', monthsBack: '' });
      expect(component.termError(row)).toBe('');
      expect(component.termClass(row)).toBe('form-icon-field');
      row.controls.term.markAsTouched();
      row.controls.term.markAsDirty();
      expect(component.termError(row)).toBe(component.requiredMessage);
      expect(component.termClass(row)).toBe('form-icon-field-invalid');
    });

    it('is "" for a populated term', () => {
      setUp(spec('none'), buildTermArray(cv, 'none', []));
      const row = buildTermRow(cv, 'none', { term: term(1), start: '', end: '', monthsBack: '' });
      row.controls.term.markAllAsTouched();
      row.controls.term.markAsDirty();
      expect(component.termError(row)).toBe('');
      expect(component.termClass(row)).toBe('form-icon-field');
    });
  });

  // ─── rowInvalid / trackRow ──────────────────────────────────────────────

  describe('rowInvalid', () => {
    it('is false for an untouched invalid row and true once touched', () => {
      setUp(spec('date'), buildTermArray(cv, 'date', []));
      const row = buildTermRow(cv, 'date', { term: term(1), start: '', end: '', monthsBack: '' });
      expect(component.rowInvalid(row)).toBeFalse();
      row.markAsTouched();
      expect(component.rowInvalid(row)).toBeTrue();
    });
  });

  describe('trackRow', () => {
    it('tracks by index', () => {
      expect(component.trackRow(3)).toBe(3);
    });
  });
});
