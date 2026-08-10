import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FseStructureTableComponent } from './fse-structure-table.component';
import { FileStructureRowVm } from 'src/cm-model/file-structure-explorer';

describe('FseStructureTableComponent', () => {
  let component: FseStructureTableComponent;
  let fixture: ComponentFixture<FseStructureTableComponent>;

  const makeRow = (overrides: Partial<FileStructureRowVm> = {}): FileStructureRowVm => ({
    FieldKind: 'class',
    ForeignKeyTarget: undefined,
    HasIndentMarker: false,
    IndentLevel: 0,
    IsClass: false,
    IsPointer: false,
    Path: '/0',
    PointerTooltip: undefined,
    ReporTrackObjectName: 'Name',
    SqlObjectName: 'CSQL.Name',
    ...overrides,
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FseStructureTableComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FseStructureTableComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // Verifies the component starts with no rows and nothing collapsed before any @Input is set.
    it('should default to an empty row list and no collapsed paths', () => {
      expect(component.rows).toEqual([]);
      expect(component.isCollapsed(makeRow())).toBeFalse();
    });

    // Verifies the static indent-step constant legacy's six-`&#160;`-per-level emission is pinned to.
    it('should expose the legacy indent step (24px) as a static constant', () => {
      expect(FseStructureTableComponent.IndentStepPx).toBe(24);
      expect(component.indentStepPx).toBe(24);
    });
  });

  describe('rows @Input (setter/getter)', () => {
    // Verifies the rows setter stores the value and the getter reads it back.
    it('should store and return the rows passed in', () => {
      const rows = [makeRow({ Path: '/0' }), makeRow({ Path: '/1' })];
      component.rows = rows;
      expect(component.rows).toEqual(rows);
    });

    // Verifies a null/undefined rows input falls back to an empty array rather than throwing.
    it('should fall back to an empty array when rows is null', () => {
      component.rows = null as unknown as FileStructureRowVm[];
      expect(component.rows).toEqual([]);
    });

    // Verifies a fresh rows assignment resets any previously collapsed state — a new listing starts
    // fully expanded (design intent: every chevron renders the same orientation on load).
    it('should clear collapsed state whenever rows is reassigned', () => {
      const classRow = makeRow({ IsClass: true, Path: '/0' });
      component.rows = [classRow];
      component.toggleClass(classRow);
      expect(component.isCollapsed(classRow)).toBeTrue();

      component.rows = [classRow];
      expect(component.isCollapsed(classRow)).toBeFalse();
    });
  });

  describe('collapsed @Input (setter)', () => {
    // Verifies restoring a persisted collapsed-path list (D-12 surviving a navigate-away) marks
    // those paths collapsed.
    it('should mark the given paths collapsed', () => {
      component.collapsed = ['/0', '/0/1'];
      expect(component.isCollapsed(makeRow({ Path: '/0' }))).toBeTrue();
      expect(component.isCollapsed(makeRow({ Path: '/0/1' }))).toBeTrue();
      expect(component.isCollapsed(makeRow({ Path: '/2' }))).toBeFalse();
    });

    // Verifies a null/undefined collapsed input results in nothing collapsed rather than throwing.
    it('should treat a null collapsed input as an empty set', () => {
      component.collapsed = null as unknown as string[];
      expect(component.isCollapsed(makeRow({ Path: '/0' }))).toBeFalse();
    });
  });

  describe('isCollapsed()', () => {
    // Verifies a path present in the collapsed set reports collapsed.
    it('should return true for a path in the collapsed set', () => {
      component.collapsed = ['/0'];
      expect(component.isCollapsed(makeRow({ Path: '/0' }))).toBeTrue();
    });

    // Verifies a path absent from the collapsed set reports not collapsed.
    it('should return false for a path not in the collapsed set', () => {
      component.collapsed = ['/0'];
      expect(component.isCollapsed(makeRow({ Path: '/1' }))).toBeFalse();
    });
  });

  describe('indentPx()', () => {
    // Verifies a plain row's left offset is simply level * 24px.
    it('should compute indent as level * 24px for a row with no indent marker', () => {
      expect(component.indentPx(makeRow({ IndentLevel: 2, HasIndentMarker: false }))).toBe(48);
    });

    // Verifies legacy's `^I ` marker shortens the last indent step by half a step, making room for
    // the literal "I" glyph so the row's text stays aligned with its siblings.
    it('should shorten the last indent step by half when HasIndentMarker is true', () => {
      expect(component.indentPx(makeRow({ IndentLevel: 2, HasIndentMarker: true }))).toBe(36);
    });

    // Verifies the shortened offset never goes negative for a marker row at the root level.
    it('should clamp the marker offset at zero for level 0', () => {
      expect(component.indentPx(makeRow({ IndentLevel: 0, HasIndentMarker: true }))).toBe(0);
    });

    // Boundary: level 0 with no marker is exactly 0px.
    it('should return 0 for level 0 with no indent marker', () => {
      expect(component.indentPx(makeRow({ IndentLevel: 0, HasIndentMarker: false }))).toBe(0);
    });
  });

  describe('isHidden()', () => {
    // Verifies a row is not hidden when nothing is collapsed.
    it('should return false when no ancestor path is collapsed', () => {
      component.collapsed = [];
      expect(component.isHidden(makeRow({ Path: '/0/1' }))).toBeFalse();
    });

    // Verifies a descendant of a collapsed class (matched via the '/'-separated ancestry prefix) is
    // hidden.
    it('should return true for a descendant of a collapsed path', () => {
      const parent = makeRow({ IsClass: true, Path: '/0' });
      component.rows = [parent];
      component.toggleClass(parent);
      expect(component.isHidden(makeRow({ Path: '/0/1' }))).toBeTrue();
    });

    // Verifies a row that merely shares a string prefix (not a genuine '/'-delimited ancestor) is
    // NOT hidden — the prefix test appends '/' before comparing.
    it('should not treat a same-prefix sibling as a descendant', () => {
      const parent = makeRow({ IsClass: true, Path: '/0' });
      component.rows = [parent];
      component.toggleClass(parent);
      // '/00' shares the literal characters '/0' but is not a child of '/0'.
      expect(component.isHidden(makeRow({ Path: '/00' }))).toBeFalse();
    });

    // Verifies the row that IS the collapsed class itself stays visible — only its descendants hide.
    it('should not hide the collapsed row itself', () => {
      const parent = makeRow({ IsClass: true, Path: '/0' });
      component.rows = [parent];
      component.toggleClass(parent);
      expect(component.isHidden(parent)).toBeFalse();
    });

    it('should hide a deeply nested descendant', () => {
      component.collapsed = ['/0'];
      expect(
        component.isHidden(
          makeRow({ Path: '/0/1/2/3' })
        )
      ).toBeTrue();
    });

    it('should return false for an unrelated path when another path is collapsed', () => {
      component.collapsed = ['/0'];
      expect(
        component.isHidden(
          makeRow({ Path: '/1/2' })
        )
      ).toBeFalse();
    });
  
  });

  describe('toggleClass()', () => {
    // Verifies toggling a class row adds its path to the collapsed set and emits the updated list.
    it('should collapse a class row and emit the new collapsed set', () => {
      const row = makeRow({ IsClass: true, Path: '/0' });
      component.rows = [row];
      const emitted: string[][] = [];
      component.collapsedChanged.subscribe((paths) => emitted.push(paths));

      component.toggleClass(row);

      expect(component.isCollapsed(row)).toBeTrue();
      expect(emitted).toEqual([['/0']]);
    });

    // Verifies toggling an already-collapsed class row expands it again and emits the empty set.
    it('should expand an already-collapsed class row on a second toggle', () => {
      const row = makeRow({ IsClass: true, Path: '/0' });
      component.rows = [row];
      component.toggleClass(row);

      const emitted: string[][] = [];
      component.collapsedChanged.subscribe((paths) => emitted.push(paths));
      component.toggleClass(row);

      expect(component.isCollapsed(row)).toBeFalse();
      expect(emitted).toEqual([[]]);
    });

    // Verifies a non-class row is a no-op — nothing is collapsed and nothing is emitted, since only
    // class rows carry the collapse chevron.
    it('should do nothing for a non-class row', () => {
      const row = makeRow({ IsClass: false, Path: '/0' });
      component.rows = [row];
      let emitCount = 0;
      component.collapsedChanged.subscribe(() => emitCount++);

      component.toggleClass(row);

      expect(component.isCollapsed(row)).toBeFalse();
      expect(emitCount).toBe(0);
    });

    it('should support collapsing multiple class rows independently', () => {
      const row1 = makeRow({
        IsClass: true,
        Path: '/0'
      });
      const row2 = makeRow({
        IsClass: true,
        Path: '/1'
      });

      component.toggleClass(row1);
      component.toggleClass(row2);

      expect(component.isCollapsed(row1)).toBeTrue();
      expect(component.isCollapsed(row2)).toBeTrue();
    });
  });

  describe('hasChildren()', () => {
    // Verifies a non-class row always returns false, regardless of what follows.
    it('should return false for a non-class row', () => {
      const row = makeRow({ IsClass: false, IndentLevel: 0 });
      component.rows = [row];
      expect(component.hasChildren(row, 0)).toBeFalse();
    });

    // Verifies a class row returns true when the next row has a higher indent level (is a child).
    it('should return true when the next row has a higher indent level', () => {
      const parent = makeRow({ IsClass: true, IndentLevel: 0, Path: '/0' });
      const child = makeRow({ IsClass: false, IndentLevel: 1, Path: '/0/1' });
      component.rows = [parent, child];
      expect(component.hasChildren(parent, 0)).toBeTrue();
    });

    // Verifies a class row returns false when the next row has the same indent level (is a sibling).
    it('should return false when the next row has the same indent level', () => {
      const row1 = makeRow({ IsClass: true, IndentLevel: 0, Path: '/0' });
      const row2 = makeRow({ IsClass: true, IndentLevel: 0, Path: '/1' });
      component.rows = [row1, row2];
      expect(component.hasChildren(row1, 0)).toBeFalse();
    });

    // Verifies a class row returns false when the next row has a lower indent level (is a parent-level sibling).
    it('should return false when the next row has a lower indent level', () => {
      const parent = makeRow({ IsClass: true, IndentLevel: 1, Path: '/0/1' });
      const uncle = makeRow({ IsClass: true, IndentLevel: 0, Path: '/2' });
      component.rows = [parent, uncle];
      expect(component.hasChildren(parent, 0)).toBeFalse();
    });

    // Verifies the last row in the list returns false (no next row to check).
    it('should return false when the row is the last in the list', () => {
      const row = makeRow({ IsClass: true, IndentLevel: 0, Path: '/0' });
      component.rows = [row];
      expect(component.hasChildren(row, 0)).toBeFalse();
    });

    // Verifies a class row with multiple children at the same level is detected correctly.
    it('should return true when the class has multiple children', () => {
      const parent = makeRow({ IsClass: true, IndentLevel: 0, Path: '/0' });
      const child1 = makeRow({ IsClass: false, IndentLevel: 1, Path: '/0/1' });
      const child2 = makeRow({ IsClass: false, IndentLevel: 1, Path: '/0/2' });
      component.rows = [parent, child1, child2];
      expect(component.hasChildren(parent, 0)).toBeTrue();
    });

    // Verifies that even a class row without IsClass=true but with proper indent returns correctly.
    it('should return false for a child-less class at the end of its section', () => {
      const grandparent = makeRow({ IsClass: true, IndentLevel: 0, Path: '/0' });
      const parent = makeRow({ IsClass: true, IndentLevel: 1, Path: '/0/1' });
      const child = makeRow({ IsClass: true, IndentLevel: 2, Path: '/0/1/2' });
      const uncle = makeRow({ IsClass: true, IndentLevel: 1, Path: '/0/3' });
      component.rows = [grandparent, parent, child, uncle];
      expect(component.hasChildren(child, 2)).toBeFalse();
    });

    // Verifies an out-of-bounds index is handled safely.
    it('should return false when index is beyond the array bounds', () => {
      const row = makeRow({ IsClass: true, IndentLevel: 0, Path: '/0' });
      component.rows = [row];
      expect(component.hasChildren(row, 10)).toBeFalse();
    });
  });

  describe('onPointerClick()', () => {
    // Verifies a pointer row with a foreign-key target emits that target class name.
    it('should emit the foreign-key target for a pointer row', () => {
      const row = makeRow({ IsPointer: true, ForeignKeyTarget: 'CSQL.Target' });
      let emitted: string | undefined;
      component.pointerSelected.subscribe((target) => (emitted = target));

      component.onPointerClick(row);

      expect(emitted).toBe('CSQL.Target');
    });

    // Verifies a non-pointer row never emits, even if it happens to carry a ForeignKeyTarget value.
    it('should not emit for a non-pointer row', () => {
      const row = makeRow({ IsPointer: false, ForeignKeyTarget: 'CSQL.Target' });
      let emitCount = 0;
      component.pointerSelected.subscribe(() => emitCount++);

      component.onPointerClick(row);

      expect(emitCount).toBe(0);
    });

    // Verifies a pointer row with no ForeignKeyTarget does not emit (guards the `&&` short-circuit's
    // other side).
    it('should not emit for a pointer row with no foreign-key target', () => {
      const row = makeRow({ IsPointer: true, ForeignKeyTarget: undefined });
      let emitCount = 0;
      component.pointerSelected.subscribe(() => emitCount++);

      component.onPointerClick(row);

      expect(emitCount).toBe(0);
    });

    it('should not emit when ForeignKeyTarget is empty string', () => {
      const row = makeRow({
        IsPointer: true,
        ForeignKeyTarget: ''
      });

      let emitted = false;

      component.pointerSelected.subscribe(() => {
        emitted = true;
      });
      component.onPointerClick(row);
      expect(emitted).toBeFalse();
    });
  });
});
