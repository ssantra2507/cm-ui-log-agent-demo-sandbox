import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { SqlccCollSummary } from 'src/cm-services/reporting/reporting.service';
import { FormulaLibraryPanelComponent } from './formula-library-panel.component';

describe('FormulaLibraryPanelComponent (§6 Phase 10, legacy FormulaLibrary.vb)', () => {
  let fixture: ComponentFixture<FormulaLibraryPanelComponent>;
  let component: FormulaLibraryPanelComponent;

  const formula = (oid: number, overrides: Partial<ReporTrackFormula> = {}): ReporTrackFormula => ({
    OID: oid,
    DisplayName: `Formula ${oid}`,
    ResultDataType: 'Numeric',
    ...overrides,
  });

  const collection = (oid: number, overrides: Partial<SqlccCollSummary> = {}): SqlccCollSummary => ({
    CollectionOID: oid,
    CollectionName: `Collection ${oid}`,
    ...overrides,
  });

  const create = (
    formulas: ReporTrackFormula[] = [],
    collections: SqlccCollSummary[] = [],
    usedOids: ReadonlySet<number> = new Set(),
    usedCollectionNames: ReadonlySet<string> = new Set()
  ): FormulaLibraryPanelComponent => {
    fixture.componentRef.setInput('formulas', formulas);
    fixture.componentRef.setInput('collections', collections);
    fixture.componentRef.setInput('usedOids', usedOids);
    fixture.componentRef.setInput('usedCollectionNames', usedCollectionNames);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FormulaLibraryPanelComponent] }).compileComponents();
    fixture = TestBed.createComponent(FormulaLibraryPanelComponent);
  });

  it('renders the row delete as si-trash-2 at sm in the default tint, not critical red', () => {
    component = create([formula(1)], [collection(2)]);
    const icons: Element[] = Array.from(
      fixture.nativeElement.querySelectorAll(`[data-testid^="${component.testIds.remove}-"] sympl-icon`)
    );
    expect(icons.length).toBe(2);
    icons.forEach((icon) => {
      expect(icon.getAttribute('name')).toBe('si-trash-2');
      expect(icon.getAttribute('size')).toBe('sm');
      expect(icon.hasAttribute('color')).toBeFalse();
    });
  });

  it('sorts formulas by display name, A→Z by default', () => {
    component = create([formula(2, { DisplayName: 'Bravo' }), formula(1, { DisplayName: 'Alpha' })]);
    expect(component.sorted().map((f) => f.DisplayName)).toEqual(['Alpha', 'Bravo']);
  });

  it('toggleSort flips direction and the label/tooltip/aria text with it', () => {
    component = create([formula(1, { DisplayName: 'Alpha' }), formula(2, { DisplayName: 'Bravo' })]);
    expect(component.sortLabel()).toBe('A→Z');
    component.toggleSort();
    expect(component.sortLabel()).toBe('Z→A');
    expect(component.sorted().map((f) => f.DisplayName)).toEqual(['Bravo', 'Alpha']);
    expect(component.sortTooltip()).toContain('Sorted Z→A');
    expect(component.sortAriaLabel()).toContain('Sorted Z to A');
  });

  it('merges formulas and collections into one alphabetically interleaved list', () => {
    component = create([formula(1, { DisplayName: 'Bravo' })], [collection(1, { CollectionName: 'Alpha_COL' })]);
    const items = component.items();
    expect(items.map((i) => i.name)).toEqual(['Alpha_COL', 'Bravo']);
    expect(items[0].kind).toBe('collection');
    expect(items[1].kind).toBe('formula');
  });

  it('item keys stay distinct between a formula and a collection sharing an OID', () => {
    component = create([formula(1)], [collection(1)]);
    const keys = component.items().map((i) => i.key);
    expect(new Set(keys).size).toBe(2);
  });

  it('toggleRow is an accordion: opening one row closes the previous, re-clicking closes it', () => {
    component = create([formula(1), formula(2)]);
    const items = component.items();
    component.toggleRow(items[0]);
    expect(component.isExpanded(items[0])).toBeTrue();
    component.toggleRow(items[1]);
    expect(component.isExpanded(items[0])).toBeFalse();
    expect(component.isExpanded(items[1])).toBeTrue();
    component.toggleRow(items[1]);
    expect(component.isExpanded(items[1])).toBeFalse();
  });

  it('parentTable / childTable prefer the display name and fall back to the raw table', () => {
    component = create();
    expect(component.parentTable(collection(1, { ParentSourceData: 'CSQL_RiskManagement^Risk Management' }))).toBe('Risk Management');
    expect(component.childTable(collection(1, { ChildSourceData: '' }))).toBe('—');
  });

  it('collectionFields splits on ~ and whitespace, trims, and falls back to —', () => {
    component = create();
    expect(component.collectionFields(collection(1, { ColumnsAndFields: 'Foo... ~ Bar' }))).toBe('Foo..., Bar');
    expect(component.collectionFields(collection(1, { ColumnsAndFields: '' }))).toBe('—');
  });

  it('collectionUsedBy / usedBy split a comma list and drop blanks', () => {
    component = create([formula(1, { FormulaUsedBy: 'Report A, Report B' })], [collection(1, { CollectionUsedBy: 'Report C,,Report D' })]);
    expect(component.usedBy(formula(1, { FormulaUsedBy: 'Report A, Report B' }))).toEqual(['Report A', 'Report B']);
    expect(component.collectionUsedBy(collection(1, { CollectionUsedBy: 'Report C,,Report D' }))).toEqual(['Report C', 'Report D']);
  });

  it('typeLabel delegates to resultTypeLabel', () => {
    component = create();
    expect(component.typeLabel(formula(1, { ResultDataType: 'CombinedField' }))).toBe('Combined Field');
  });

  it('isCollection recognises the _COL suffix case-insensitively', () => {
    component = create();
    expect(component.isCollection(formula(1, { DisplayName: 'Foo_col' }))).toBeTrue();
    expect(component.isCollection(formula(1, { DisplayName: 'Foo' }))).toBeFalse();
  });

  it('deletable is false when the formula is used by the current report or by any saved report', () => {
    component = create([formula(1)], [], new Set([1]));
    expect(component.deletable(formula(1))).toBeFalse();
    expect(component.deletable(formula(2, { FormulaUsedBy: 'Report A' }))).toBeFalse();
    expect(component.deletable(formula(3))).toBeTrue();
  });

  /** Same gate, now on a collection row — matched by name (upper-cased), not an OID, since a placed
   *  collection item carries no numeric id of the collection's own. */
  it('deletableCollection is false when the collection is used by the current report or by any saved report', () => {
    component = create([], [collection(1, { CollectionName: 'FOO_COL' })], new Set(), new Set(['FOO_COL']));
    expect(component.deletableCollection(collection(1, { CollectionName: 'FOO_COL' }))).toBeFalse();
    expect(component.deletableCollection(collection(2, { CollectionName: 'BAR_COL', CollectionUsedBy: 'Report A' }))).toBeFalse();
    expect(component.deletableCollection(collection(3, { CollectionName: 'BAZ_COL' }))).toBeTrue();
  });

  describe('branch coverage (missing values)', () => {
    it('treats missing formula and collection lists as empty', () => {
      component = create(null, null);
      expect(component.items()).toEqual([]);
      expect(component.sorted()).toEqual([]);
    });

    it('builds keys and names for rows with no OID or name', () => {
      component = create([{} as ReporTrackFormula], [{} as SqlccCollSummary]);
      const items = component.items();
      expect(items.map((i) => i.key).sort()).toEqual(['c-0', 'f-0']);
      expect(items.every((i) => i.name === '')).toBeTrue();
    });

    it('sorts the merged list Z→A after a toggle', () => {
      component = create([formula(1, { DisplayName: 'Alpha' })], [collection(1, { CollectionName: 'Bravo_COL' })]);
      component.toggleSort();
      expect(component.items().map((i) => i.name)).toEqual(['Bravo_COL', 'Alpha']);
      expect(component.sortTooltip()).toBe('Sorted Z→A (click for A→Z)');
      component.toggleSort();
      expect(component.sortTooltip()).toBe('Sorted A→Z (click for Z→A)');
      expect(component.sortAriaLabel()).toBe('Sorted A to Z, click to sort Z to A');
    });

    it('collection read-outs fall back to — or empty for a missing collection or missing data', () => {
      component = create();
      expect(component.parentTable(null)).toBe('—');
      expect(component.childTable(collection(1))).toBe('—');
      expect(component.collectionFields(collection(1))).toBe('—');
      expect(component.collectionFields(null)).toBe('—');
      expect(component.collectionUsedBy(collection(1))).toEqual([]);
      expect(component.collectionUsedBy(null)).toEqual([]);
    });

    it('formula read-outs handle a missing type, name or used-by list', () => {
      component = create();
      expect(component.typeLabel({} as ReporTrackFormula)).toBe('Numeric');
      expect(component.isCollection({} as ReporTrackFormula)).toBeFalse();
      expect(component.isCollection(null)).toBeFalse();
      expect(component.usedBy({} as ReporTrackFormula)).toEqual([]);
      expect(component.usedBy(null)).toEqual([]);
    });

    it('deletable checks a formula without an OID against OID 0', () => {
      component = create([], [], new Set([0]));
      expect(component.deletable({} as ReporTrackFormula)).toBeFalse();
      component = create([], [], new Set());
      expect(component.deletable({} as ReporTrackFormula)).toBeTrue();
    });
  });
});
