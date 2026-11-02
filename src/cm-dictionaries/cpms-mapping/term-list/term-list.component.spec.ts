import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DictTerm } from 'projects/cm-midas-api';
import { TermListComponent } from './term-list.component';

describe('TermListComponent', () => {
  let component: TermListComponent;
  let fixture: ComponentFixture<TermListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TermListComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TermListComponent);
    component = fixture.componentInstance;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default terms to an empty array', () => {
      expect(component.terms).toEqual([]);
    });

    it('should default linkedOIDs to an empty Set', () => {
      expect(component.linkedOIDs.size).toBe(0);
    });

    it('should default isInquiry to false', () => {
      expect(component.isInquiry).toBeFalse();
    });
  });

  describe('sortedTerms', () => {
    // Linked rows sort before unlinked rows; unlinked rows keep their original dictionary order.
    it('should place linked rows before unlinked rows, preserving relative order within each group', () => {
      const rowA = { OID: 1, Name: 'A' } as DictTerm;
      const rowB = { OID: 2, Name: 'B' } as DictTerm;
      const rowC = { OID: 3, Name: 'C' } as DictTerm;
      component.terms = [rowA, rowB, rowC];
      component.linkedOIDs = new Set([2]);

      expect(component.sortedTerms).toEqual([rowB, rowA, rowC]);
    });

    // No linked rows at all -> order is unchanged.
    it('should preserve original order when no rows are linked', () => {
      const rowA = { OID: 1, Name: 'A' } as DictTerm;
      const rowB = { OID: 2, Name: 'B' } as DictTerm;
      component.terms = [rowA, rowB];
      component.linkedOIDs = new Set<number>();

      expect(component.sortedTerms).toEqual([rowA, rowB]);
    });

    // Must not mutate the original terms array (spreads into a new array before sorting).
    it('should not mutate the original terms array', () => {
      const rowA = { OID: 1, Name: 'A' } as DictTerm;
      const rowB = { OID: 2, Name: 'B' } as DictTerm;
      component.terms = [rowA, rowB];
      component.linkedOIDs = new Set([2]);

      component.sortedTerms;

      expect(component.terms).toEqual([rowA, rowB]);
    });
  });

  describe('isLinked', () => {
    // Numeric-vs-string OID coercion: linkedOIDs stores Numbers, DictTerm.OID may come in as a string.
    it('should return true when the row OID (as a string) matches a linkedOIDs entry', () => {
      component.linkedOIDs = new Set([5]);
      const row = { OID: '5' } as unknown as DictTerm;

      expect(component.isLinked(row)).toBeTrue();
    });

    it('should return true when the row OID (as a number) matches a linkedOIDs entry', () => {
      component.linkedOIDs = new Set([5]);
      const row = { OID: 5 } as DictTerm;

      expect(component.isLinked(row)).toBeTrue();
    });

    it('should return false when the row OID is not in linkedOIDs', () => {
      component.linkedOIDs = new Set([5]);
      const row = { OID: 9 } as DictTerm;

      expect(component.isLinked(row)).toBeFalse();
    });
  });

  describe('displayName', () => {
    // CF-028: a composed "Code Description {Synonym}" name displays as just the synonym.
    it('should strip a composed name down to its bracketed synonym', () => {
      const row = { Name: 'PROC01 Some Procedure {Synonym Name}' } as DictTerm;
      expect(component.displayName(row)).toBe('Synonym Name');
    });

    // No brackets present -> the name is returned unchanged (match null branch).
    it('should return the name unchanged when there is no bracketed synonym', () => {
      const row = { Name: 'Plain Name' } as DictTerm;
      expect(component.displayName(row)).toBe('Plain Name');
    });

    // Nullish name coerces to empty string via `row?.Name ?? ''`.
    it('should return an empty string when Name is missing', () => {
      const row = {} as DictTerm;
      expect(component.displayName(row)).toBe('');
    });

    // Nullish row itself is guarded by the optional-chain on row?.Name.
    it('should return an empty string when row is null', () => {
      expect(component.displayName(null as unknown as DictTerm)).toBe('');
    });
  });

  describe('onRowClick', () => {
    // Inquiry mode gate: a row click in inquiry mode must not emit (CF-014, third mechanism).
    it('should not emit rowToggled when isInquiry is true', () => {
      spyOn(component.rowToggled, 'emit');
      component.isInquiry = true;
      const row = { OID: 1 } as DictTerm;

      component.onRowClick(row);

      expect(component.rowToggled.emit).not.toHaveBeenCalled();
    });

    it('should emit rowToggled with the row when isInquiry is false', () => {
      spyOn(component.rowToggled, 'emit');
      component.isInquiry = false;
      const row = { OID: 1 } as DictTerm;

      component.onRowClick(row);

      expect(component.rowToggled.emit).toHaveBeenCalledWith(row);
    });
  });

  describe('onToggleClick', () => {
    // Must always stop propagation, regardless of inquiry mode, so onRowClick never double-fires.
    it('should stop propagation and not emit when isInquiry is true', () => {
      const event = jasmine.createSpyObj('MouseEvent', ['stopPropagation']);
      spyOn(component.rowToggled, 'emit');
      component.isInquiry = true;
      const row = { OID: 1 } as DictTerm;

      component.onToggleClick(event, row);

      expect(event.stopPropagation).toHaveBeenCalledTimes(1);
      expect(component.rowToggled.emit).not.toHaveBeenCalled();
    });

    it('should stop propagation and emit rowToggled with the row when isInquiry is false', () => {
      const event = jasmine.createSpyObj('MouseEvent', ['stopPropagation']);
      spyOn(component.rowToggled, 'emit');
      component.isInquiry = false;
      const row = { OID: 1 } as DictTerm;

      component.onToggleClick(event, row);

      expect(event.stopPropagation).toHaveBeenCalledTimes(1);
      expect(component.rowToggled.emit).toHaveBeenCalledWith(row);
    });
  });
});
