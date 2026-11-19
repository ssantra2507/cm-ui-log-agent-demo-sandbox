/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UserReportDefnRow } from 'src/cm-services/reporting/reporting.service';
import { DefinitionListComponent, DefinitionListViewState } from './definition-list.component';

describe('DefinitionListComponent', () => {
  let component: DefinitionListComponent;
  let fixture: ComponentFixture<DefinitionListComponent>;

  const row = (oid: number, name: string, code = '', reportType = 'Crystal'): UserReportDefnRow =>
    ({ oid, name, code, reportType }) as UserReportDefnRow;

  /** 25 rows: A01..A25, so paging (page size 10) has three pages. */
  const manyRows = (): UserReportDefnRow[] =>
    Array.from({ length: 25 }, (_, i) => row(i + 1, `A${String(i + 1).padStart(2, '0')}`, `C${i + 1}`));

  const setRows = (rows: UserReportDefnRow[]) => {
    fixture.componentRef.setInput('rows', rows);
    fixture.detectChanges();
  };

  const names = () => component.pagedRows().map((r) => r.name);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DefinitionListComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DefinitionListComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should default to page 1, an empty term and a fixed page size of 10', () => {
    fixture.detectChanges();
    expect(component.currentPage()).toBe(1);
    expect(component.searchTerm()).toBe('');
    expect(component.pageSize()).toBe(10);
  });

  describe('projection', () => {
    it('should project the first page and report the filtered total', () => {
      setRows(manyRows());

      expect(component.filteredRows().length).toBe(25);
      expect(component.totalCount()).toBe(25);
      expect(component.pagedRows().length).toBe(10);
      expect(names()[0]).toBe('A01');
      expect(component.pageCount()).toBe(3);
    });

    it('should re-project on every new rows() the host supplies', () => {
      setRows(manyRows());
      setRows([row(1, 'Only')]);

      expect(component.totalCount()).toBe(1);
      expect(names()).toEqual(['Only']);
    });

    it('should tolerate a null rows input', () => {
      fixture.componentRef.setInput('rows', null);
      fixture.detectChanges();

      expect(component.totalCount()).toBe(0);
      expect(component.pageCount()).toBe(0);
    });
  });

  describe('restore seeding', () => {
    it('should honour the restored term and page on the FIRST projection', () => {
      fixture.componentRef.setInput('initialSearchTerm', 'a');
      fixture.componentRef.setInput('initialPage', 3);
      setRows(manyRows());

      expect(component.searchTerm()).toBe('a');
      expect(component.totalCount()).toBe(25);
      expect(component.currentPage()).toBe(3);
      expect(names()).toEqual(['A21', 'A22', 'A23', 'A24', 'A25']);
    });

    it('should seed once only, so a later rows() does not undo the user’s own search', () => {
      fixture.componentRef.setInput('initialSearchTerm', 'a1');
      setRows(manyRows());

      component.onSearchChange('a2');
      setRows(manyRows());

      expect(component.searchTerm()).toBe('a2');
    });

    it('should fall back to page 1 for a zero initialPage', () => {
      fixture.componentRef.setInput('initialPage', 0);
      setRows(manyRows());

      expect(component.currentPage()).toBe(1);
    });

    it('should honour the restored sort column and direction on the FIRST projection', () => {
      fixture.componentRef.setInput('initialSortField', 'name');
      fixture.componentRef.setInput('initialSortOrder', -1);
      setRows(manyRows());

      expect(component.sortField).toBe('name');
      expect(component.sortOrder).toBe(-1);
      expect(names()[0]).toBe('A25');
    });

    it('should default to unsorted ascending when no sort is restored', () => {
      setRows([row(1, 'Beta'), row(2, 'alpha')]);

      expect(component.sortField).toBe('');
      expect(component.sortOrder).toBe(1);
      expect(names()).toEqual(['Beta', 'alpha']);
    });

    it('should fall back to ascending for a zero initialSortOrder', () => {
      fixture.componentRef.setInput('initialSortField', 'name');
      fixture.componentRef.setInput('initialSortOrder', 0);
      setRows([row(1, 'Beta'), row(2, 'alpha')]);

      expect(component.sortOrder).toBe(1);
      expect(names()).toEqual(['alpha', 'Beta']);
    });

    it('should seed sort once only, so a later rows() does not undo the user’s own sort', () => {
      fixture.componentRef.setInput('initialSortField', 'name');
      setRows(manyRows());

      component.onHeaderClick('code');
      setRows(manyRows());

      expect(component.sortField).toBe('code');
    });

    it('should keep the restored page while rows are still loading, then apply it once they arrive', () => {
      fixture.componentRef.setInput('initialPage', 3);
      setRows([]); // host has not finished loadDefinitions yet

      expect(component.currentPage()).toBe(3);

      setRows(manyRows());

      expect(component.currentPage()).toBe(3);
      expect(names()).toEqual(['A21', 'A22', 'A23', 'A24', 'A25']);
    });

    it('should not publish page 1 over the restored page while rows are still loading', () => {
      const states: DefinitionListViewState[] = [];
      component.viewStateChanged.subscribe((s) => states.push(s));
      fixture.componentRef.setInput('initialPage', 3);
      setRows([]);

      expect(states.length).toBeGreaterThan(0);
      expect(states.every((s) => s.pageNumber === 3)).toBeTrue();
    });

    it('should still clamp a restored page past the end once rows arrive', () => {
      fixture.componentRef.setInput('initialPage', 9);
      setRows([]);
      setRows(manyRows());

      expect(component.currentPage()).toBe(3);
    });
  });

  describe('search', () => {
    beforeEach(() => setRows([row(1, 'Alpha', 'AA', 'Crystal'), row(2, 'beta', 'BB', 'ReporTrack Group')]));

    it('should match the name case-insensitively and trimmed', () => {
      component.onSearchChange('  BET  ');

      expect(names()).toEqual(['beta']);
    });

    it('should be name-only — never Code or Report Type (3.2c)', () => {
      component.onSearchChange('AA');
      expect(component.totalCount()).toBe(0);

      component.onSearchChange('ReporTrack');
      expect(component.totalCount()).toBe(0);
    });

    it('should read a CustomEvent detail', () => {
      component.onSearchChange(new CustomEvent('symplvalue', { detail: 'alpha' }));

      expect(component.searchTerm()).toBe('alpha');
      expect(names()).toEqual(['Alpha']);
    });

    it('should read a native input event target', () => {
      const input = document.createElement('input');
      input.value = 'beta';

      component.onSearchChange({ target: input } as unknown as Event);

      expect(component.searchTerm()).toBe('beta');
      expect(names()).toEqual(['beta']);
    });

    it('should treat an event with neither detail nor target as a clear', () => {
      component.onSearchChange('alpha');
      component.onSearchChange({} as Event);

      expect(component.searchTerm()).toBe('');
      expect(component.totalCount()).toBe(2);
    });

    it('should reset to page 1 on a new filter', () => {
      setRows(manyRows());
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } as any }));
      expect(component.currentPage()).toBe(3);

      component.onSearchChange('a2');

      expect(component.currentPage()).toBe(1);
    });

    it('should restore the full set when the box is cleared', () => {
      component.onSearchChange('alpha');
      expect(component.totalCount()).toBe(1);

      component.onSearchCleared();

      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
      expect(component.totalCount()).toBe(2);
    });
  });

  describe('paging', () => {
    beforeEach(() => setRows(manyRows()));

    it('should slice the requested page', () => {
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } as any }));

      expect(component.currentPage()).toBe(3);
      expect(names()).toEqual(['A21', 'A22', 'A23', 'A24', 'A25']);
    });

    it('should clamp a page left past the end of a narrower result set', () => {
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } as any }));

      component.searchTerm.set('a2');
      setRows(manyRows()); // host re-supplies; project() re-clamps

      // A20..A25 = 6 matches, one page.
      expect(component.currentPage()).toBe(1);
      expect(component.pagedRows().length).toBe(6);
    });

    it('should hold page 1 when a filter empties the set', () => {
      component.onSearchChange('zzz');

      expect(component.currentPage()).toBe(1);
      expect(component.pagedRows()).toEqual([]);
      expect(component.pageCount()).toBe(0);
    });
  });

  describe('sorting', () => {
    beforeEach(() => setRows([row(1, 'Beta', 'B'), row(2, 'alpha', 'A'), row(3, 'Gamma', 'C')]));

    it('should sort ascending on the first click of a column', () => {
      component.onHeaderClick('name');

      expect(component.sortField).toBe('name');
      expect(component.sortOrder).toBe(1);
      expect(names()).toEqual(['alpha', 'Beta', 'Gamma']);
    });

    it('should toggle to descending on a second click of the same column', () => {
      component.onHeaderClick('name');
      component.onHeaderClick('name');

      expect(component.sortOrder).toBe(-1);
      expect(names()).toEqual(['Gamma', 'Beta', 'alpha']);
    });

    it('should reset to ascending for a different column', () => {
      component.onHeaderClick('name');
      component.onHeaderClick('name');

      component.onHeaderClick('code');

      expect(component.sortField).toBe('code');
      expect(component.sortOrder).toBe(1);
      expect(component.pagedRows().map((r) => r.code)).toEqual(['A', 'B', 'C']);
    });

    it('should leave equal values in their existing order', () => {
      setRows([row(1, 'Same', 'X'), row(2, 'Same', 'Y')]);

      component.onHeaderClick('name');

      expect(component.pagedRows().map((r) => r.code)).toEqual(['X', 'Y']);
    });

    it('should treat a missing value as an empty string', () => {
      setRows([row(1, 'Beta'), { oid: 2 } as UserReportDefnRow]);

      component.onHeaderClick('name');

      expect(component.pagedRows()[0].oid).toBe(2);
    });

    it('should reset to page 1 and survive a re-supply', () => {
      setRows(manyRows());
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } as any }));

      component.onHeaderClick('name');
      expect(component.currentPage()).toBe(1);

      component.onHeaderClick('name'); // descending
      setRows(manyRows());

      expect(names()[0]).toBe('A25');
    });
  });

  describe('view state', () => {
    it('should publish the term and page for pill restore', () => {
      const states: DefinitionListViewState[] = [];
      component.viewStateChanged.subscribe((s) => states.push(s));
      setRows(manyRows());

      component.onSearchChange('a1');
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } as any }));

      expect(states.pop()).toEqual({ searchTerm: 'a1', pageNumber: 2, sortField: '', sortOrder: 1 });
    });

    it('should publish the sort column and direction for pill restore', () => {
      const states: DefinitionListViewState[] = [];
      component.viewStateChanged.subscribe((s) => states.push(s));
      setRows(manyRows());

      component.onHeaderClick('name');
      component.onHeaderClick('name'); // descending
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } as any }));

      expect(states.pop()).toEqual({ searchTerm: '', pageNumber: 2, sortField: 'name', sortOrder: -1 });
    });
  });

  describe('row actions', () => {
    beforeEach(() => setRows([row(7, 'Alpha')]));

    it('should emit the clicked row', () => {
      const clicked: UserReportDefnRow[] = [];
      component.rowSelected.subscribe((r) => clicked.push(r));

      component.onRowClick(component.pagedRows()[0]);

      expect(clicked.map((r) => r.oid)).toEqual([7]);
    });

    it('should emit newDefinition', () => {
      let asked = false;
      component.newDefinition.subscribe(() => (asked = true));

      component.onNew();

      expect(asked).toBeTrue();
    });

    it('should request a delete only for the delete key (D-6)', () => {
      const asked: UserReportDefnRow[] = [];
      component.deleteRequested.subscribe((r) => asked.push(r));
      const target = component.pagedRows()[0];

      component.onRowMenu({ detail: 'something-else' }, target);
      expect(asked.length).toBe(0);

      component.onRowMenu({ detail: 'delete' }, target);
      expect(asked.map((r) => r.oid)).toEqual([7]);
    });

    it('should offer Delete as its only row-menu item', () => {
      expect(component.rowMenuItems()).toEqual([{ text: 'Delete', icon: 'si-trash', key: 'delete' }]);
    });
  });

  describe('emptyMessage (D-17)', () => {
    it('should distinguish a failed fetch from an empty result', () => {
      fixture.detectChanges();
      expect(component.emptyMessage()).toBe('No user report definitions found.');

      fixture.componentRef.setInput('loadFailed', true);
      fixture.detectChanges();

      expect(component.emptyMessage()).toBe('Unable to load user report definitions.');
    });
  });

  describe('row-menu portal', () => {
    let host: HTMLElement;
    let menu: HTMLElement;

    /** The `sympl-quick-menu` > `sympl-contextual-menu` pair the real template renders per row. */
    const buildMenu = () => {
      const h = document.createElement('sympl-quick-menu');
      const m = document.createElement('sympl-contextual-menu');
      h.appendChild(m);
      document.body.appendChild(h);
      return { h, m };
    };

    beforeEach(() => {
      fixture.detectChanges();
      const built = buildMenu();
      host = built.h;
      menu = built.m;
    });

    afterEach(() => host.remove());

    it('should move the open menu to document.body and set the hint on the menu itself', () => {
      component.portalMenu({ target: menu } as unknown as Event);

      expect(menu.parentElement).toBe(document.body);
      expect((menu as unknown as { directionalHint: string }).directionalHint).toBe('bottom-end');
    });

    it('should return a previously portalled menu before taking over a new one', () => {
      const second = buildMenu();
      component.portalMenu({ target: menu } as unknown as Event);

      component.portalMenu({ target: second.m } as unknown as Event);

      expect(menu.parentElement).toBe(host);
      expect(second.m.parentElement).toBe(document.body);

      component.unportalMenu({ target: second.m } as unknown as Event);
      second.h.remove();
    });

    it('should ignore an open event with no menu to move', () => {
      const bare = document.createElement('div');
      document.body.appendChild(bare);

      component.portalMenu({ target: bare } as unknown as Event);

      expect(menu.parentElement).toBe(host);
      bare.remove();
    });

    it('should put the menu back on close, using the recorded host when closest() fails', () => {
      component.portalMenu({ target: menu } as unknown as Event);
      // On document.body the menu is no longer a descendant of its quick-menu, so closest() is null.
      component.unportalMenu({ target: menu } as unknown as Event);

      expect(menu.parentElement).toBe(host);
    });

    it('should be a no-op when nothing is portalled', () => {
      expect(() => component.unportalMenu({ target: menu } as unknown as Event)).not.toThrow();
      expect(menu.parentElement).toBe(host);
    });

    it('should return a still-open menu on destroy', () => {
      component.portalMenu({ target: menu } as unknown as Event);

      fixture.destroy();

      expect(menu.parentElement).toBe(host);
    });
  });

  describe('columns', () => {
    it('should declare Name, Code and Report Type', () => {
      expect(component.columns().map((c) => c.field)).toEqual(['name', 'code', 'reportType']);
    });
  });
});
