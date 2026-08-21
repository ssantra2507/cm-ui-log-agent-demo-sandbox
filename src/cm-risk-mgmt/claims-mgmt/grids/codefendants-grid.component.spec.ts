import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { ClaimsCoDefendantsGridComponent } from './codefendants-grid.component';

describe('ClaimsCoDefendantsGridComponent', () => {
  let component: ClaimsCoDefendantsGridComponent;
  let fixture: ComponentFixture<ClaimsCoDefendantsGridComponent>;
  let fb: UntypedFormBuilder;

  function buildRow(defendant: unknown = { OID: 0, Code: '', Name: '' }): UntypedFormGroup {
    return fb.group({
      ProviderDefendant: [defendant],
      ProvDefInsurer: [{ OID: 0, Code: '', Name: '' }],
      ProvDefAttorney: [{ OID: 0, Code: '', Name: '' }],
      ProvDefLawFirm: [{ OID: 0, Code: '', Name: '' }],
      ProvDefClientRelationship: [{ OID: 0, Code: '', Name: '' }],
      Notes: [''],
    });
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ClaimsCoDefendantsGridComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsCoDefendantsGridComponent);
    component = fixture.componentInstance;
    component.columns = [
      { prop: 'ProviderDefendant', name: 'Provider Defendant', type: 'dictionary', dictionary: 'Physicians' },
      { prop: 'ProvDefInsurer', name: 'Insurer', type: 'dictionary', dictionary: 'ClaimsInsCompanies' },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default selectedIndex to -1 (no row selected)', () => {
      expect(component.selectedIndex).toBe(-1);
    });

    it('should default notesProp to "Notes"', () => {
      expect(component.notesProp).toBe('Notes');
    });

    it('should default columns to an empty array when not provided', () => {
      const fresh = TestBed.createComponent(ClaimsCoDefendantsGridComponent).componentInstance;
      expect(fresh.columns).toEqual([]);
    });
  });

  describe('asGroup', () => {
    it('should cast the given control to an UntypedFormGroup (identity passthrough)', () => {
      const row = buildRow();
      expect(component.asGroup(row)).toBe(row);
    });
  });

  describe('selectRow', () => {
    // clicking an unselected row selects it (drives the "Details for [defendant]" panel visibility)
    it('should select the row when a different index is clicked', () => {
      component.selectedIndex = -1;
      component.selectRow(2);
      expect(component.selectedIndex).toBe(2);
    });

    // clicking the same row toggles it back to -1 (collapses the details panel) — also proves index 0 is handled, not treated as falsy
    it('should deselect the row when the currently-selected index (including 0) is clicked again', () => {
      component.selectedIndex = 0;
      component.selectRow(0);
      expect(component.selectedIndex).toBe(-1);
    });

    it('should select row 0 when nothing was previously selected', () => {
      component.selectedIndex = -1;
      component.selectRow(0);
      expect(component.selectedIndex).toBe(0);
    });
  });

  describe('selectedDefendantName getter', () => {
    // no row selected -> empty string, never throws
    it('should return an empty string when no row is selected', () => {
      component.selectedIndex = -1;
      expect(component.selectedDefendantName).toBe('');
    });

    it('should return an empty string when there are no columns configured', () => {
      component.columns = [];
      component.rows = fb.array([buildRow({ Name: 'Dr. Smith' })]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedDefendantName).toBe('');
    });

    it('should return the dictionary entry Name when the first column value is an object', () => {
      component.rows = fb.array([buildRow({ Name: 'Dr. Smith' })]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedDefendantName).toBe('Dr. Smith');
    });

    it('should return the raw string when the first column value is a plain string (Other Defendant text field)', () => {
      component.rows = fb.array([buildRow('Jane Roe')]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedDefendantName).toBe('Jane Roe');
    });

    it('should return an empty string when the dictionary object has no Name', () => {
      component.rows = fb.array([buildRow({ OID: 0, Code: '', Name: '' })]) as UntypedFormArray;
      component.selectedIndex = 0;
      expect(component.selectedDefendantName).toBe('');
    });
  });

  describe('onRemoveRow', () => {
    beforeEach(() => {
      component.rows = fb.array([buildRow(), buildRow(), buildRow()]) as UntypedFormArray;
    });

    it('should always emit the removed index via removeRow', () => {
      spyOn(component.removeRow, 'emit');
      component.selectedIndex = -1;
      component.onRemoveRow(1);
      expect(component.removeRow.emit).toHaveBeenCalledWith(1);
    });

    // removing the currently-selected row clears the selection (closes the details panel)
    it('should clear the selection when the removed row was selected', () => {
      component.selectedIndex = 1;
      component.onRemoveRow(1);
      expect(component.selectedIndex).toBe(-1);
    });

    // removing a row above the selection shifts the selection index down by one to track the same row
    it('should decrement the selection when a row above the selected one is removed', () => {
      component.selectedIndex = 2;
      component.onRemoveRow(0);
      expect(component.selectedIndex).toBe(1);
    });

    // removing a row below the selection must NOT change the selection index
    it('should leave the selection unchanged when a row below the selected one is removed', () => {
      component.selectedIndex = 0;
      component.onRemoveRow(1);
      expect(component.selectedIndex).toBe(0);
    });
  });
});
