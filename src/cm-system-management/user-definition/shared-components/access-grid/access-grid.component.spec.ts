import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccessGridComponent } from './access-grid.component';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';

const makeItem = (OID: number, Name: string, Code = ''): UserDefinitionLookupItem =>
  ({ OID, Name, Code } as UserDefinitionLookupItem);

describe('AccessGridComponent', () => {
  let component: AccessGridComponent;
  let fixture: ComponentFixture<AccessGridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccessGridComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AccessGridComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // default inputs before anything is set
    it('should default allLabel to "All"', () => {
      expect(component.allLabel).toBe('All');
    });

    // default searchPlaceholder
    it('should default searchPlaceholder to "Search"', () => {
      expect(component.searchPlaceholder).toBe('Search');
    });

    // showAllToggle / disabled / allSelected default false
    it('should default showAllToggle, allSelected and disabled to false', () => {
      expect(component.showAllToggle).toBeFalse();
      expect(component.allSelected).toBeFalse();
      expect(component.disabled).toBeFalse();
    });
  });

  describe('INPUT SETTERS', () => {
    // items setter populates allItems signal
    it('should populate allItems from the items setter', () => {
      const items = [makeItem(1, 'Alpha')];
      component.items = items;
      expect((component as any).rows()).toEqual(items);
    });

    // items setter with null/undefined defaults to empty array
    it('should default items to an empty array when given null', () => {
      component.items = null as unknown as UserDefinitionLookupItem[];
      expect((component as any).rows()).toEqual([]);
    });

    // selectedOIDs setter populates selection signal
    it('should populate selection from the selectedOIDs setter', () => {
      component.selectedOIDs = [1, 2];
      expect((component as any).isChecked(1)).toBeTrue();
      expect((component as any).isChecked(2)).toBeTrue();
      expect((component as any).isChecked(3)).toBeFalse();
    });

    // selectedOIDs setter with null defaults to empty set
    it('should default selectedOIDs to an empty set when given null', () => {
      component.selectedOIDs = null as unknown as number[];
      expect((component as any).isChecked(1)).toBeFalse();
    });

    // disabledOIDs setter populates lockedOIDs signal
    it('should populate lockedOIDs from the disabledOIDs setter', () => {
      component.disabledOIDs = [1, 2];
      expect((component as any).isRowDisabled(1)).toBeTrue();
      expect((component as any).isRowDisabled(2)).toBeTrue();
      expect((component as any).isRowDisabled(3)).toBeFalse();
    });

    // disabledOIDs setter with null defaults to empty set
    it('should default disabledOIDs to an empty set when given null', () => {
      component.disabledOIDs = null as unknown as number[];
      expect((component as any).isRowDisabled(1)).toBeFalse();
    });
  });

  describe('COMPUTED SIGNALS', () => {
    beforeEach(() => {
      component.items = [makeItem(1, 'Blood Bank', 'BB'), makeItem(2, 'Critical Care', 'CC')];
    });

    // rows() with no search term returns every item
    it('should return every item when there is no search term', () => {
      expect((component as any).rows()).toHaveSize(2);
    });

    // rows() filters by Name
    it('should filter rows by Name (case-insensitive)', () => {
      (component as any).search.set('blood');
      expect((component as any).rows()).toEqual([makeItem(1, 'Blood Bank', 'BB')]);
    });

    // rows() filters by Code
    it('should filter rows by Code (case-insensitive)', () => {
      (component as any).search.set('cc');
      expect((component as any).rows()).toEqual([makeItem(2, 'Critical Care', 'CC')]);
    });

    // rows() tolerates items with missing Name/Code
    it('should tolerate items with undefined Name and Code while filtering', () => {
      component.items = [{ OID: 9 } as UserDefinitionLookupItem];
      (component as any).search.set('anything');
      expect((component as any).rows()).toEqual([]);
    });

    // hasItems() true/false branches
    it('should report hasItems true when the dictionary has entries', () => {
      expect((component as any).hasItems()).toBeTrue();
    });

    it('should report hasItems false when the dictionary is empty', () => {
      component.items = [];
      expect((component as any).hasItems()).toBeFalse();
    });
  });

  describe('headerChecked', () => {
    beforeEach(() => {
      component.items = [makeItem(1, 'Blood Bank'), makeItem(2, 'Critical Care')];
    });

    // allSelected flag short-circuits to true
    it('should return true when allSelected flag is set, regardless of row state', () => {
      component.allSelected = true;
      expect((component as any).headerChecked()).toBeTrue();
    });

    // empty visible set -> false
    it('should return false when there are no visible rows', () => {
      component.items = [];
      expect((component as any).headerChecked()).toBeFalse();
    });

    // every visible row selected -> true
    it('should return true when every visible row is selected', () => {
      component.selectedOIDs = [1, 2];
      expect((component as any).headerChecked()).toBeTrue();
    });

    // some but not all visible rows selected -> false
    it('should return false when not every visible row is selected', () => {
      component.selectedOIDs = [1];
      expect((component as any).headerChecked()).toBeFalse();
    });
  });

  describe('onSearch', () => {
    // string detail payload
    it('should set the search signal from a string event detail', () => {
      (component as any).onSearch({ detail: 'abc' } as unknown as CustomEvent);
      expect((component as any).search()).toBe('abc');
    });

    // missing detail falls back to empty string
    it('should default to an empty string when the event has no usable detail', () => {
      (component as any).onSearch({ detail: undefined, target: {} } as unknown as CustomEvent);
      expect((component as any).search()).toBe('');
    });
  });

  describe('toggleRow', () => {
    beforeEach(() => {
      component.items = [makeItem(1, 'Blood Bank'), makeItem(2, 'Critical Care')];
    });

    // disabled guard returns early, no emit
    it('should do nothing when disabled', () => {
      component.disabled = true;
      spyOn(component.selectedOIDsChange, 'emit');
      (component as any).toggleRow(1, { detail: true } as unknown as CustomEvent);
      expect(component.selectedOIDsChange.emit).not.toHaveBeenCalled();
    });

    // checked true adds the oid and emits
    it('should add the oid and emit when checked', () => {
      spyOn(component.selectedOIDsChange, 'emit');
      (component as any).toggleRow(1, { detail: true } as unknown as CustomEvent);
      expect((component as any).isChecked(1)).toBeTrue();
      expect(component.selectedOIDsChange.emit).toHaveBeenCalledWith([1]);
    });

    // checked false removes the oid
    it('should remove the oid when unchecked', () => {
      component.selectedOIDs = [1];
      (component as any).toggleRow(1, { detail: false } as unknown as CustomEvent);
      expect((component as any).isChecked(1)).toBeFalse();
    });

    // locked row guard returns early, no emit, even though disabled is false
    it('should do nothing when the oid is in disabledOIDs', () => {
      component.disabledOIDs = [1];
      spyOn(component.selectedOIDsChange, 'emit');
      (component as any).toggleRow(1, { detail: true } as unknown as CustomEvent);
      expect(component.selectedOIDsChange.emit).not.toHaveBeenCalled();
    });

    // a locked row does not block toggling other rows
    it('should still toggle other rows when only one oid is locked', () => {
      component.disabledOIDs = [1];
      spyOn(component.selectedOIDsChange, 'emit');
      (component as any).toggleRow(2, { detail: true } as unknown as CustomEvent);
      expect(component.selectedOIDsChange.emit).toHaveBeenCalledWith([2]);
    });

    // unchecking a row while allSelected is true drops the flag and emits allSelectedChange(false)
    it('should drop the allSelected flag and emit false when unchecking a row while all-selected', () => {
      component.selectedOIDs = [1, 2];
      component.allSelected = true;
      spyOn(component.allSelectedChange, 'emit');
      (component as any).toggleRow(1, { detail: false } as unknown as CustomEvent);
      expect(component.allSelected).toBeFalse();
      expect(component.allSelectedChange.emit).toHaveBeenCalledWith(false);
    });

    // unchecking while allSelected is already false does not emit allSelectedChange
    it('should not emit allSelectedChange when unchecking while allSelected is already false', () => {
      component.selectedOIDs = [1];
      spyOn(component.allSelectedChange, 'emit');
      (component as any).toggleRow(1, { detail: false } as unknown as CustomEvent);
      expect(component.allSelectedChange.emit).not.toHaveBeenCalled();
    });
  });

  describe('toggleAll', () => {
    beforeEach(() => {
      component.items = [makeItem(1, 'Blood Bank'), makeItem(2, 'Critical Care')];
    });

    // disabled guard returns early, no emit
    it('should do nothing when disabled', () => {
      component.disabled = true;
      spyOn(component.allSelectedChange, 'emit');
      (component as any).toggleAll({ detail: true } as unknown as CustomEvent);
      expect(component.allSelectedChange.emit).not.toHaveBeenCalled();
    });

    // checked true selects every visible row and sets the flag
    it('should select every visible row and set the flag when checked', () => {
      spyOn(component.selectedOIDsChange, 'emit');
      spyOn(component.allSelectedChange, 'emit');
      (component as any).toggleAll({ detail: true } as unknown as CustomEvent);
      expect(component.allSelected).toBeTrue();
      expect(component.allSelectedChange.emit).toHaveBeenCalledWith(true);
      expect(component.selectedOIDsChange.emit).toHaveBeenCalledWith([1, 2]);
    });

    // checked false clears only the visible (filtered) rows
    it('should clear only the currently visible rows when unchecked under a search filter', () => {
      component.selectedOIDs = [1, 2];
      (component as any).search.set('blood');
      (component as any).toggleAll({ detail: false } as unknown as CustomEvent);
      expect((component as any).isChecked(1)).toBeFalse();
      expect((component as any).isChecked(2)).toBeTrue();
      expect(component.allSelected).toBeFalse();
    });
  });
});
