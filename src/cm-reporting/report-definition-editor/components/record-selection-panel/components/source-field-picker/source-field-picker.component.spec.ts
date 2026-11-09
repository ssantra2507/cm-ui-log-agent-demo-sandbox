import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { fieldKey } from '../../../../services/field-tree';
import { FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { SourceFieldPickerComponent } from './source-field-picker.component';

describe('SourceFieldPickerComponent (criterion-modal field chooser)', () => {
  let fixture: ComponentFixture<SourceFieldPickerComponent>;
  let component: SourceFieldPickerComponent;

  const lastName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name' };
  const firstName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'FirstName', DisplayName: 'First Name' };
  const provider = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'PCP', DisplayName: 'PCP', ForeignKeyTo: 'CSQL.Providers' };
  const trees: ReporTrackDataSource[] = [
    { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient', FilemanFileNumber: 70, Fields: [lastName, firstName, provider] },
    { SQLSchema: 'CSQL_X', SQLTableName: 'Sub', DisplayName: 'Orphan sub-file', FilemanFileNumber: 12.5 },
  ];

  const create = (list = trees): SourceFieldPickerComponent => {
    fixture.componentRef.setInput('trees', list);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SourceFieldPickerComponent] }).compileComponents();
    fixture = TestBed.createComponent(SourceFieldPickerComponent);
    component = create();
  });

  it('lists only whole-number files at the root', () => {
    expect(component.roots().map((r) => r.DisplayName)).toEqual(['Patient']);
  });

  it('opens every root and selects the first one by default', () => {
    expect(component.isOpen(trees[0])).toBeTrue();
    expect(component.isCurrent(trees[0])).toBeTrue();
  });

  it('lists the current source\'s fields, filtered by the search term', () => {
    expect(component.fields().length).toBe(3);
    component.onSearch(new CustomEvent('x', { detail: 'last' }));
    expect(component.fields().map((f) => f.DisplayName)).toEqual(['Last Name']);
    component.onSearchCleared();
    expect(component.fields().length).toBe(3);
  });

  it('selectSource switches the current row and clears the search term', () => {
    component.onSearch(new CustomEvent('x', { detail: 'x' }));
    component.selectSource(trees[1], [trees[1]], 0);
    expect(component.isCurrent(trees[1])).toBeTrue();
    expect(component.term()).toBe('');
  });

  it('toggleSource opens/closes a non-root source', () => {
    const child = { SQLSchema: 'CSQL_Patient', SQLTableName: 'Visits', DisplayName: 'Visits', FilemanFileNumber: 70.01 };
    expect(component.isOpen(child)).toBeFalse();
    component.toggleSource(child, true);
    expect(component.isOpen(child)).toBeTrue();
    component.toggleSource(child, false);
    expect(component.isOpen(child)).toBeFalse();
  });

  it('hasChildSources reflects ChildDataSources', () => {
    expect(component.hasChildSources(trees[0])).toBeFalse();
    expect(component.hasChildSources({ ...trees[0], ChildDataSources: [trees[1]] })).toBeTrue();
  });

  it('traversable delegates to isTraversable', () => {
    expect(component.traversable(provider)).toBeTrue();
    expect(component.traversable(lastName)).toBeFalse();
  });

  it('key / sourceKey build the stable identity strings', () => {
    expect(component.key(lastName)).toBe(fieldKey(lastName));
    expect(component.sourceKey(trees[0])).toBe('ds:CSQL.Patient');
  });

  it('onFieldClicked emits a picked selection rooted at the current source', () => {
    const picks: FieldTreeSelection[] = [];
    component.picked.subscribe((p) => picks.push(p));
    component.onFieldClicked(lastName);
    expect(picks).toEqual([{ source: trees[0], sourcePath: [trees[0]], field: lastName }]);
  });

  it('onFieldClicked is a no-op when no source is current', () => {
    const fresh = TestBed.createComponent(SourceFieldPickerComponent);
    fresh.componentRef.setInput('trees', []);
    fresh.detectChanges();
    const picks: FieldTreeSelection[] = [];
    fresh.componentInstance.picked.subscribe((p) => picks.push(p));
    fresh.componentInstance.onFieldClicked(lastName);
    expect(picks.length).toBe(0);
  });

  describe('branch coverage (missing values)', () => {
    const fresh = (list: ReporTrackDataSource[] | null): SourceFieldPickerComponent => {
      const f = TestBed.createComponent(SourceFieldPickerComponent);
      f.componentRef.setInput('trees', list);
      f.detectChanges();
      return f.componentInstance;
    };

    it('treats a missing tree list as no roots and selects nothing', () => {
      const picker = fresh(null);
      expect(picker.roots()).toEqual([]);
      expect(picker.current()).toBeNull();
      expect(picker.fields()).toEqual([]);
    });

    it('lists no fields for a source without a field list', () => {
      const picker = fresh([{ SQLSchema: 'CSQL', SQLTableName: 'Empty', DisplayName: 'Empty', FilemanFileNumber: 5 }]);
      expect(picker.fields()).toEqual([]);
      expect(picker.hasChildSources(picker.roots()[0])).toBeFalse();
    });

    it('a search never matches a field without a display name', () => {
      const picker = fresh([
        { SQLSchema: 'CSQL', SQLTableName: 'T', DisplayName: 'T', FilemanFileNumber: 5, Fields: [{ SQLField: 'X' }, lastName] },
      ]);
      picker.onSearch(new CustomEvent('x', { detail: 'last' }));
      expect(picker.fields()).toEqual([lastName]);
    });

    it('onSearch reads the input element when the event has no string detail', () => {
      component.onSearch({ detail: 5, target: { value: 'first' } } as unknown as Event);
      expect(component.term()).toBe('first');
      component.onSearch({ target: null } as unknown as Event);
      expect(component.term()).toBe('');
    });

    it('keeps the current source when the trees are re-set', () => {
      component.selectSource(trees[0], [trees[0]], 0);
      fixture.componentRef.setInput('trees', [...trees]);
      fixture.detectChanges();
      expect(component.isCurrent(trees[0])).toBeTrue();
    });
  });
});
