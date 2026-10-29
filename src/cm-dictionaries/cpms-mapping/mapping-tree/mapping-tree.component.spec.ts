import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CPMSMapperGroup, CPMSMapperGroupStandardTerm } from 'projects/cm-midas-api';
import { CpmsTreeGroupVM, CpmsTreeTermVM } from '../cpms-mapping.model';
import { MappingTreeComponent } from './mapping-tree.component';

describe('MappingTreeComponent', () => {
  let component: MappingTreeComponent;
  let fixture: ComponentFixture<MappingTreeComponent>;

  const buildTerm = (name: string, linkCount = 0): CpmsTreeTermVM => ({
    term: { Term: { Name: name } } as CPMSMapperGroupStandardTerm,
    name,
    linkCount,
  });

  const buildGroup = (index: number, name: string, terms: CpmsTreeTermVM[] = []): CpmsTreeGroupVM => ({
    group: { DictName: name } as CPMSMapperGroup,
    index,
    name,
    mappedCount: terms.filter((t) => t.linkCount > 0).length,
    totalCount: terms.length,
    terms,
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MappingTreeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(MappingTreeComponent);
    component = fixture.componentInstance;
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Verifies the default @Input values before any binding is applied.
    it('should default groups to an empty array', () => {
      expect(component.groups).toEqual([]);
    });

    it('should default expandedKeys to an empty Set', () => {
      expect(component.expandedKeys.size).toBe(0);
    });

    it('should default selectedTerm to null', () => {
      expect(component.selectedTerm).toBeNull();
    });

    it('should default filterText to an empty string', () => {
      expect(component.filterText).toBe('');
    });
  });

  describe('isExpanded', () => {
    // Every if/else-equivalent branch of a Set.has lookup: present vs absent.
    it('should return true when the index is in expandedKeys', () => {
      component.expandedKeys = new Set([2]);
      expect(component.isExpanded(2)).toBeTrue();
    });

    it('should return false when the index is not in expandedKeys', () => {
      component.expandedKeys = new Set([2]);
      expect(component.isExpanded(3)).toBeFalse();
    });
  });

  describe('isTermSelected', () => {
    // Reference-equality check: same object reference vs a different one.
    it('should return true when the term is the same object reference as selectedTerm', () => {
      const term = { Term: { Name: 'A' } } as CPMSMapperGroupStandardTerm;
      component.selectedTerm = term;
      expect(component.isTermSelected(term)).toBeTrue();
    });

    it('should return false when the term is a different object (even with equal content)', () => {
      const term = { Term: { Name: 'A' } } as CPMSMapperGroupStandardTerm;
      component.selectedTerm = { Term: { Name: 'A' } } as CPMSMapperGroupStandardTerm;
      expect(component.isTermSelected(term)).toBeFalse();
    });

    it('should return false when selectedTerm is null', () => {
      const term = { Term: { Name: 'A' } } as CPMSMapperGroupStandardTerm;
      component.selectedTerm = null;
      expect(component.isTermSelected(term)).toBeFalse();
    });
  });

  describe('highlightMatch', () => {
    // No filter text -> name returned unchanged (early-return guard).
    it('should return the name unchanged when filterText is empty', () => {
      component.filterText = '';
      expect(component.highlightMatch('Procedure Codes')).toBe('Procedure Codes');
    });

    // Filter text set but whitespace-only -> trimmed to empty -> same early return.
    it('should return the name unchanged when filterText is whitespace-only', () => {
      component.filterText = '   ';
      expect(component.highlightMatch('Procedure Codes')).toBe('Procedure Codes');
    });

    // No match found for the given filter -> returns the name unchanged (match null branch).
    it('should return the name unchanged when there is no match', () => {
      component.filterText = 'zzz';
      expect(component.highlightMatch('Procedure Codes')).toBe('Procedure Codes');
    });

    // Case-insensitive substring match -> wraps only the matched portion in <mark>.
    it('should wrap the matched substring in a <mark> element (case-insensitive)', () => {
      component.filterText = 'proc';
      expect(component.highlightMatch('Procedure Codes')).toBe(
        '<mark class="search-match">Proc</mark>edure Codes'
      );
    });

    // Match in the middle of the string exercises both the prefix and suffix slices.
    it('should preserve text before and after a mid-string match', () => {
      component.filterText = 'edu';
      expect(component.highlightMatch('Procedure Codes')).toBe(
        'Proc<mark class="search-match">edu</mark>re Codes'
      );
    });

    // A regex special character in the filter must be escaped, not interpreted as regex syntax.
    it('should treat regex special characters in filterText literally', () => {
      component.filterText = '(a)';
      expect(component.highlightMatch('Codes (a) Test')).toBe(
        'Codes <mark class="search-match">(a)</mark> Test'
      );
    });

    // Nullish name coerces to empty string via `name ?? ''`.
    it('should handle a null/undefined name gracefully', () => {
      component.filterText = 'x';
      expect(component.highlightMatch(undefined as unknown as string)).toBe('');
    });
  });

  describe('onExpandClick', () => {
    // Confirms stopPropagation is called (so the row click handler doesn't also fire) and the
    // correct group index is emitted.
    it('should stop propagation and emit the group index via toggleExpand', () => {
      const event = jasmine.createSpyObj('Event', ['stopPropagation']);
      spyOn(component.toggleExpand, 'emit');

      component.onExpandClick(event, 4);

      expect(event.stopPropagation).toHaveBeenCalledTimes(1);
      expect(component.toggleExpand.emit).toHaveBeenCalledWith(4);
    });
  });

  describe('onGroupClick', () => {
    // A group click both toggles its expand state and clears the right pane (groupSelected).
    it('should emit toggleExpand with the group index and emit groupSelected', () => {
      spyOn(component.toggleExpand, 'emit');
      spyOn(component.groupSelected, 'emit');
      const grp = buildGroup(1, 'Group A');

      component.onGroupClick(grp);

      expect(component.toggleExpand.emit).toHaveBeenCalledWith(1);
      expect(component.groupSelected.emit).toHaveBeenCalledTimes(1);
    });
  });

  describe('onTermClick', () => {
    // Emits the live group + term model objects (not the view-model wrapper) for the parent to use.
    it('should emit termSelected with the underlying group and term model objects', () => {
      spyOn(component.termSelected, 'emit');
      const term = buildTerm('Standard Term A');
      const grp = buildGroup(0, 'Group A', [term]);

      component.onTermClick(grp, term);

      expect(component.termSelected.emit).toHaveBeenCalledWith({ group: grp.group, term: term.term });
    });
  });
});
