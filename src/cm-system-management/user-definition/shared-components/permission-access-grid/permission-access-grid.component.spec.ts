import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  PermissionAccessGridComponent,
  PermissionAccessColumn,
  readCheckedDetail,
  readScalarDetail,
} from './permission-access-grid.component';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';

const makeItem = (OID: number, Name: string, Code = ''): UserDefinitionLookupItem =>
  ({ OID, Name, Code } as UserDefinitionLookupItem);

const ENTRY: PermissionAccessColumn = { key: 'entry', label: 'Entry' };
const INQUIRY: PermissionAccessColumn = { key: 'inquiry', label: 'Inquiry' };

describe('readScalarDetail', () => {
  // detail is a plain string
  it('should return the detail when it is a string', () => {
    expect(readScalarDetail({ detail: 'abc' } as unknown as CustomEvent)).toBe('abc');
  });

  // detail is an object with a .value member
  it('should return detail.value when detail is an object carrying one', () => {
    expect(readScalarDetail({ detail: { value: 'xyz' } } as unknown as CustomEvent)).toBe('xyz');
  });

  // detail.value is nullish -> falls back to empty string
  it('should fall back to an empty string when detail.value is nullish', () => {
    expect(readScalarDetail({ detail: { value: null } } as unknown as CustomEvent)).toBe('');
  });

  // no usable detail -> falls back to event.target.value
  it('should fall back to event.target.value when there is no usable detail', () => {
    const event = { detail: undefined, target: { value: 'from-target' } } as unknown as CustomEvent;
    expect(readScalarDetail(event)).toBe('from-target');
  });

  // no detail and no target value -> empty string
  it('should return an empty string when neither detail nor target.value exist', () => {
    const event = { detail: undefined, target: {} } as unknown as CustomEvent;
    expect(readScalarDetail(event)).toBe('');
  });
});

describe('readCheckedDetail', () => {
  // detail is a plain boolean
  it('should return the detail when it is a boolean', () => {
    expect(readCheckedDetail({ detail: true } as unknown as CustomEvent)).toBeTrue();
  });

  // detail is an object whose .value is strictly true
  it('should return true when detail.value is strictly true', () => {
    expect(readCheckedDetail({ detail: { value: true } } as unknown as CustomEvent)).toBeTrue();
  });

  // detail is an object whose .value is not strictly true
  it('should return false when detail.value is not strictly true', () => {
    expect(readCheckedDetail({ detail: { value: 'true' } } as unknown as CustomEvent)).toBeFalse();
  });

  // no usable detail -> falls back to event.target.checked
  it('should fall back to event.target.checked when there is no usable detail', () => {
    const event = { detail: undefined, target: { checked: true } } as unknown as CustomEvent;
    expect(readCheckedDetail(event)).toBeTrue();
  });

  // no detail and target.checked is not true -> false
  it('should return false when neither detail nor target.checked is true', () => {
    const event = { detail: undefined, target: {} } as unknown as CustomEvent;
    expect(readCheckedDetail(event)).toBeFalse();
  });
});

describe('PermissionAccessGridComponent', () => {
  let component: PermissionAccessGridComponent;
  let fixture: ComponentFixture<PermissionAccessGridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PermissionAccessGridComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PermissionAccessGridComponent);
    component = fixture.componentInstance;
    component.columns = [ENTRY, INQUIRY];
    component.items = [makeItem(1, 'Facility A'), makeItem(2, 'Facility B')];
  });

  describe('INITIAL STATE', () => {
    // defaults before any input assignment
    it('should default disabled to false and useVirtualScroll to true', () => {
      expect(component.disabled).toBeFalse();
      expect(component.useVirtualScroll).toBeTrue();
    });
  });

  describe('INPUT SETTERS', () => {
    // items setter with null defaults to empty array
    it('should default items to an empty array when given null', () => {
      component.items = null as unknown as UserDefinitionLookupItem[];
      expect((component as any).rows()).toEqual([]);
    });

    // selection setter builds a Set per column key
    it('should build a selection Set per column from the selection setter', () => {
      component.selection = { entry: [1], inquiry: [] };
      expect((component as any).isChecked('entry', 1)).toBeTrue();
      expect((component as any).isChecked('inquiry', 1)).toBeFalse();
    });

    // selection setter with null defaults to an empty map
    it('should default selection to an empty map when given null', () => {
      component.selection = null as unknown as Record<string, number[]>;
      expect((component as any).isChecked('entry', 1)).toBeFalse();
    });

    // allFlags setter stores a copy of the flag map
    it('should store the allFlags map from the allFlags setter', () => {
      component.allFlags = { entry: true };
      expect((component as any).isAllChecked('entry')).toBeTrue();
      expect((component as any).isAllChecked('inquiry')).toBeFalse();
    });

    // allFlags setter with null defaults to an empty map
    it('should default allFlags to an empty map when given null', () => {
      component.allFlags = null as unknown as Record<string, boolean>;
      expect((component as any).isAllChecked('entry')).toBeFalse();
    });
  });

  describe('rows (search filter)', () => {
    // no search term returns everything
    it('should return every item when there is no search term', () => {
      expect((component as any).rows()).toHaveSize(2);
    });

    // filter by Name
    it('should filter rows by Name', () => {
      (component as any).search.set('facility a');
      expect((component as any).rows()).toEqual([makeItem(1, 'Facility A')]);
    });

    // filter by Code
    it('should filter rows by Code', () => {
      component.items = [makeItem(1, 'Facility A', 'FA'), makeItem(2, 'Facility B', 'FB')];
      (component as any).search.set('fb');
      expect((component as any).rows()).toEqual([makeItem(2, 'Facility B', 'FB')]);
    });

    // items missing Name/Code are tolerated
    it('should tolerate items missing Name and Code', () => {
      component.items = [{ OID: 9 } as UserDefinitionLookupItem];
      (component as any).search.set('x');
      expect((component as any).rows()).toEqual([]);
    });
  });

  describe('isChecked / isAllChecked', () => {
    // flag covers the column regardless of the selection set
    it('should be checked for every row when the column flag is set', () => {
      component.allFlags = { entry: true };
      expect((component as any).isChecked('entry', 999)).toBeTrue();
    });

    // flag not set -> falls back to the selection set
    it('should consult the selection set when the flag is not set', () => {
      component.selection = { entry: [1] };
      expect((component as any).isChecked('entry', 1)).toBeTrue();
      expect((component as any).isChecked('entry', 2)).toBeFalse();
    });
  });

  describe('onSearch', () => {
    // sets the search signal from the event detail
    it('should set the search signal from the event detail', () => {
      (component as any).onSearch({ detail: 'term' } as unknown as CustomEvent);
      expect((component as any).search()).toBe('term');
    });
  });

  describe('toggleRow', () => {
    // disabled guard returns early
    it('should do nothing when disabled', () => {
      component.disabled = true;
      spyOn(component.accessChange, 'emit');
      (component as any).toggleRow('entry', 1, { detail: true } as unknown as CustomEvent);
      expect(component.accessChange.emit).not.toHaveBeenCalled();
    });

    // checking a row adds the oid to that column's set and emits
    it('should add the oid to the column set and emit when checked', () => {
      spyOn(component.accessChange, 'emit');
      (component as any).toggleRow('entry', 1, { detail: true } as unknown as CustomEvent);
      expect((component as any).isChecked('entry', 1)).toBeTrue();
      expect(component.accessChange.emit).toHaveBeenCalledWith({
        selection: { entry: [1] },
        allFlags: {},
      });
    });

    // unchecking a row removes the oid and drops that column's flag
    it('should remove the oid and drop the column flag when unchecked', () => {
      component.selection = { entry: [1, 2] };
      (component as any).toggleRow('entry', 1, { detail: false } as unknown as CustomEvent);
      expect((component as any).isChecked('entry', 1)).toBeFalse();
      expect((component as any).isChecked('entry', 2)).toBeTrue();
      expect((component as any).isAllChecked('entry')).toBeFalse();
    });

    // when the flag was covering the column, unchecking one row materializes the rest as checked
    it('should materialize the remaining rows as checked when unchecking under an active flag', () => {
      component.allFlags = { entry: true };
      (component as any).toggleRow('entry', 1, { detail: false } as unknown as CustomEvent);
      expect((component as any).isChecked('entry', 1)).toBeFalse();
      expect((component as any).isChecked('entry', 2)).toBeTrue();
      expect((component as any).isAllChecked('entry')).toBeFalse();
    });
  });

  describe('toggleAll', () => {
    // disabled guard returns early
    it('should do nothing when disabled', () => {
      component.disabled = true;
      spyOn(component.accessChange, 'emit');
      (component as any).toggleAll('entry', { detail: true } as unknown as CustomEvent);
      expect(component.accessChange.emit).not.toHaveBeenCalled();
    });

    // checking the header selects every item for that column and sets the flag
    it('should select every item for the column and set the flag when checked', () => {
      spyOn(component.accessChange, 'emit');
      (component as any).toggleAll('entry', { detail: true } as unknown as CustomEvent);
      expect((component as any).isAllChecked('entry')).toBeTrue();
      expect(component.accessChange.emit).toHaveBeenCalledWith({
        selection: { entry: [1, 2] },
        allFlags: { entry: true },
      });
    });

    // unchecking the header clears the column's selection and flag
    it('should clear the column selection and flag when unchecked', () => {
      component.allFlags = { entry: true };
      (component as any).toggleAll('entry', { detail: false } as unknown as CustomEvent);
      expect((component as any).isAllChecked('entry')).toBeFalse();
      expect((component as any).isChecked('entry', 1)).toBeFalse();
    });
  });
});
