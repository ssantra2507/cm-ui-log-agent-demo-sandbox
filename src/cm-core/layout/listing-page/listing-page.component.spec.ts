import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ListingPageComponent } from './listing-page.component';
import { ListingAction, ListingColumn, ListingRowMenuItem } from './listing-page.types';

interface TestRow {
  OID: number;
  Name: string;
  Count: number;
  When: string;
  Status: string;
  Locked?: boolean;
}

describe('ListingPageComponent', () => {
  let component: ListingPageComponent;
  let fixture: ComponentFixture<ListingPageComponent>;

  const rows: TestRow[] = [
    { OID: 2, Name: 'Beta', Count: 2, When: '2026-02-01', Status: 'Draft' },
    { OID: 1, Name: 'Alpha', Count: 10, When: '2026-01-01', Status: 'Active' },
    { OID: 3, Name: 'Gamma', Count: 1, When: '2026-03-01', Status: 'Deactivated', Locked: true },
  ];

  const columns: ListingColumn[] = [
    { field: 'Name', header: 'Name', type: 'link', width: '52%', dataType: 'string' },
    { field: 'Count', header: 'Count', type: 'text', width: '14.5%', dataType: 'number', sortable: false },
    { field: 'When', header: 'When', type: 'date', width: '14.5%', dataType: 'date' },
    {
      field: 'Status',
      header: 'Status',
      type: 'status-tag',
      width: '14.5%',
      tagSeverity: (value: unknown) => (value === 'Active' ? 'success' : value === 'Draft' ? 'draft' : 'primary'),
    },
  ];

  const setBaseInputs = (): void => {
    fixture.componentRef.setInput('title', 'Focus Study Definition');
    fixture.componentRef.setInput('columns', columns);
    fixture.componentRef.setInput('rows', rows);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListingPageComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ListingPageComponent);
    component = fixture.componentInstance;
  });

  // ---- INITIAL STATE / HEADER (cases 1, 1a) ----

  describe('header', () => {
    it('renders the title and omits the subtitle when it is not supplied', () => {
      setBaseInputs();
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      expect(host.querySelector('h1.page-title')?.textContent?.trim()).toBe('Focus Study Definition');
      expect(host.querySelector('.subtitle')).toBeNull();
    });

    it('renders the subtitle when supplied', () => {
      setBaseInputs();
      fixture.componentRef.setInput('subtitle', 'All definitions');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.subtitle')?.textContent?.trim()).toBe('All definitions');
    });

    it('renders no breadcrumb — the h1 is the first element in the header (spec-01 decision 5)', () => {
      setBaseInputs();
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      expect(host.querySelector('sympl-breadcrumb')).toBeNull();
      expect(host.querySelector('.listing-header')?.querySelector('h1.page-title')).toBeTruthy();
      // and there is no such input to bind
      expect((component as unknown as Record<string, unknown>)['breadcrumb']).toBeUndefined();
    });
  });

  // ---- COLUMNS / SORTING (cases 2, 3, 4, 5, 6) ----

  describe('columns and sorting', () => {
    it('renders one th per column with header text and width, plus the actions column', () => {
      setBaseInputs();
      fixture.detectChanges();
      const headers: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('th'));
      expect(headers.length).toBe(columns.length + 1);
      expect(headers[0].textContent?.trim()).toContain('Name');
      expect(headers[0].style.width).toBe('52%');
      expect(headers[2].textContent?.trim()).toContain('When');
    });

    it('treats a sortable: false column as not sortable and never emits sortChange for it', () => {
      setBaseInputs();
      fixture.detectChanges();
      const emitted: unknown[] = [];
      component.sortChange.subscribe((value) => emitted.push(value));

      expect(component.isSortable(columns[1])).toBe(false);
      component.onSortClick(columns[1]);

      expect(emitted.length).toBe(0);
      expect(component.activeSort()).toBeNull();
    });

    it('toggles asc then desc, and a third click does not clear the sort', () => {
      setBaseInputs();
      const emitted: { field: string; order: number }[] = [];
      component.sortChange.subscribe((value) => emitted.push(value as { field: string; order: number }));

      expect(component.sortIcon(columns[0])).toBe('si-arrow-up-down');

      component.onSortClick(columns[0]);
      expect(component.activeSort()).toEqual({ field: 'Name', order: 1 });
      expect(component.sortIcon(columns[0])).toBe('si-arrow-up');

      component.onSortClick(columns[0]);
      expect(component.activeSort()).toEqual({ field: 'Name', order: -1 });
      expect(component.sortIcon(columns[0])).toBe('si-arrow-down');

      component.onSortClick(columns[0]);
      expect(component.activeSort()).toEqual({ field: 'Name', order: 1 });
      expect(emitted.length).toBe(3);
    });

    it('sorts client-side when no sort input is bound', () => {
      setBaseInputs();
      expect((component.displayRows() as TestRow[]).map((r) => r.Name)).toEqual(['Beta', 'Alpha', 'Gamma']);

      component.onSortClick(columns[0]);
      expect((component.displayRows() as TestRow[]).map((r) => r.Name)).toEqual(['Alpha', 'Beta', 'Gamma']);

      component.onSortClick(columns[0]);
      expect((component.displayRows() as TestRow[]).map((r) => r.Name)).toEqual(['Gamma', 'Beta', 'Alpha']);
    });

    it('seeds its sort from a host-supplied sort input', () => {
      setBaseInputs();
      fixture.componentRef.setInput('sort', { field: 'Count', order: 1 });
      fixture.detectChanges();
      expect(component.activeSort()).toEqual({ field: 'Count', order: 1 });
      // sorted numerically, not lexically — 1 < 2 < 10
      expect((component.displayRows() as TestRow[]).map((r) => r.Count)).toEqual([1, 2, 10]);
    });

    it('sorts dates as dates', () => {
      setBaseInputs();
      component.onSortClick(columns[2]);
      expect((component.displayRows() as TestRow[]).map((r) => r.When)).toEqual([
        '2026-01-01',
        '2026-02-01',
        '2026-03-01',
      ]);
    });
  });

  // ---- CELL RENDERING (cases 7, 7a, 8) ----

  describe('cell rendering', () => {
    it('renders a sympl-tag with the resolver severity and the text unchanged in casing', () => {
      setBaseInputs();
      fixture.detectChanges();
      const tags: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('sympl-tag'));
      expect(tags.length).toBe(rows.length);
      expect(component.tagSeverity(rows[1], columns[3])).toBe('success');
      expect(component.tagSeverity(rows[0], columns[3])).toBe('draft');
      expect(component.tagSeverity(rows[2], columns[3])).toBe('primary');
      expect(component.cellValue(rows[1], columns[3])).toBe('Active');
      expect(component.cellValue(rows[1], columns[3])).not.toBe('ACTIVE');
    });

    it('applies no text-transform and no colour override to a status tag', () => {
      setBaseInputs();
      fixture.detectChanges();
      const tag: HTMLElement = fixture.nativeElement.querySelector('sympl-tag');
      expect(tag.getAttribute('class')).toBeNull();
      expect(tag.style.textTransform).toBe('');
      expect(tag.style.color).toBe('');
      expect(tag.style.backgroundColor).toBe('');
      expect(tag.getAttribute('icon')).toBeNull();
    });

    it('emits rowActivate with the row and marks it selected when the link cell is clicked', () => {
      setBaseInputs();
      fixture.detectChanges();
      let activated: unknown = null;
      component.rowActivate.subscribe((row) => (activated = row));

      const link: HTMLElement = fixture.nativeElement.querySelector('button.listing-link');
      link.click();

      expect(activated).toBe(rows[0]);
      expect(component.selected).toBe(rows[0]);
    });

    it('resolves the primary field from the first link column', () => {
      setBaseInputs();
      expect(component.primaryField()).toBe('Name');
    });
  });

  // ---- ACTIONS (case 9) ----

  describe('toolbar and title actions', () => {
    const actions: ListingAction[] = [
      { id: 'import', text: 'Import', variant: 'link' },
      { id: 'create', text: 'Create', icon: 'si-plus' },
      { id: 'disabledOne', text: 'Nope', disabled: true },
      { id: 'titled', text: 'Beside the h1', slot: 'title' },
    ];

    it('splits actions between the title and toolbar slots', () => {
      setBaseInputs();
      fixture.componentRef.setInput('actions', actions);
      fixture.detectChanges();
      expect(component.titleActions().map((a) => a.id)).toEqual(['titled']);
      expect(component.toolbarActions().map((a) => a.id)).toEqual(['import', 'create', 'disabledOne']);
    });

    it('emits actionInvoke with the id, and never for a disabled action', () => {
      setBaseInputs();
      fixture.componentRef.setInput('actions', actions);
      fixture.detectChanges();
      const emitted: string[] = [];
      component.actionInvoke.subscribe((id) => emitted.push(id));

      component.onAction(actions[0]);
      component.onAction(actions[2]);

      expect(emitted).toEqual(['import']);
    });

    it('renders a link-variant action as a .sympl-link button, not a sympl-link element', () => {
      setBaseInputs();
      fixture.componentRef.setInput('actions', [actions[0]]);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('button.sympl-link')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('sympl-link')).toBeNull();
    });
  });

  // ---- ROW MENU (cases 10, 11, 12, 17) ----

  describe('row menu', () => {
    const rowMenu: ListingRowMenuItem[] = [
      { id: 'duplicate', text: 'Duplicate', icon: 'si-copy' },
      { id: 'toggle', text: (row: unknown) => ((row as TestRow).Status === 'Deactivated' ? 'Activate' : 'Deactivate') },
      { id: 'export', text: 'Export', hidden: (row: unknown) => (row as TestRow).OID === 1 },
      { id: 'locked', text: 'Locked', disabled: (row: unknown) => !!(row as TestRow).Locked },
    ];

    it('resolves a function label per row', () => {
      setBaseInputs();
      fixture.componentRef.setInput('rowMenu', rowMenu);
      expect(component.menuItems(rows[0]).find((i) => i.key === 'toggle')?.text).toBe('Deactivate');
      expect(component.menuItems(rows[2]).find((i) => i.key === 'toggle')?.text).toBe('Activate');
    });

    it('suppresses hidden items and disables disabled ones, per row', () => {
      setBaseInputs();
      fixture.componentRef.setInput('rowMenu', rowMenu);
      expect(component.menuItems(rows[1]).map((i) => i.key)).toEqual(['duplicate', 'toggle', 'locked']);
      expect(component.menuItems(rows[0]).map((i) => i.key)).toEqual(['duplicate', 'toggle', 'export', 'locked']);
      expect(component.menuItems(rows[2]).find((i) => i.key === 'locked')?.disabled).toBe(true);
      expect(component.menuItems(rows[0]).find((i) => i.key === 'locked')?.disabled).toBe(false);
    });

    it('emits rowMenuInvoke with the id and row, and ignores an empty key', () => {
      setBaseInputs();
      fixture.componentRef.setInput('rowMenu', rowMenu);
      const emitted: { id: string; row: unknown }[] = [];
      component.rowMenuInvoke.subscribe((event) => emitted.push(event));

      component.onRowMenuSelect('export', rows[0]);
      component.onRowMenuSelect('', rows[0]);
      component.onRowMenuSelect(null as unknown as string, rows[0]);

      expect(emitted).toEqual([{ id: 'export', row: rows[0] }]);
    });

    it('renders a quick menu, buttons, or nothing, per rowActionMode', () => {
      setBaseInputs();
      fixture.componentRef.setInput('rowMenu', rowMenu);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('sympl-quick-menu').length).toBe(rows.length);

      fixture.componentRef.setInput('rowActionMode', 'button');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('sympl-quick-menu')).toBeNull();
      expect(fixture.nativeElement.querySelectorAll('sympl-tertiary-button').length).toBeGreaterThan(0);

      fixture.componentRef.setInput('rowActionMode', 'none');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.actions-column')).toBeNull();
    });

    it('gives the actions header an accessible name that is visually hidden', () => {
      setBaseInputs();
      fixture.detectChanges();
      const actionsHeader: HTMLElement = fixture.nativeElement.querySelector('th.actions-column');
      const label: HTMLElement = actionsHeader.querySelector('.visually-hidden');
      expect(label).toBeTruthy();
      expect(label.textContent?.trim()).toBe('Actions');
    });
  });

  // ---- EMPTY / LOADING (cases 13, 14) ----

  describe('empty and loading states', () => {
    it('renders the empty message when there are no rows', () => {
      fixture.componentRef.setInput('title', 'Listing');
      fixture.componentRef.setInput('columns', columns);
      fixture.componentRef.setInput('rows', []);
      fixture.componentRef.setInput('emptyMessage', 'No focus study definitions found.');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('[data-testid="listing-empty"]')?.textContent?.trim()).toBe(
        'No focus study definitions found.'
      );
    });

    it('shows the spinner while loading and keeps the grid header visible', () => {
      setBaseInputs();
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();
      const spinner: HTMLElement = fixture.nativeElement.querySelector('ngx-spinner');
      expect(spinner).toBeTruthy();
      expect(component.loading()).toBe(true);
      expect(fixture.nativeElement.querySelectorAll('th').length).toBe(columns.length + 1);
    });

    it('names its spinner per instance so two listings can coexist', () => {
      const second = TestBed.createComponent(ListingPageComponent);
      expect(component.spinnerName).not.toBe(second.componentInstance.spinnerName);
    });
  });

  // ---- PAGING / SEARCH (cases 15, 16) ----

  describe('paging', () => {
    beforeEach(() => {
      setBaseInputs();
      fixture.componentRef.setInput('paging', { currentPage: 2, pageSize: 10, total: 42 });
      fixture.detectChanges();
    });

    it('emits pageChange with the requested page', () => {
      let event: { page: number; pageSize: number } = null;
      component.pageChange.subscribe((value) => (event = value));
      component.onPaginate({ detail: { current: 3, pageSize: 10 } });
      expect(event).toEqual({ page: 3, pageSize: 10 });
    });

    it('resets to page 1 when the page size changes', () => {
      let event: { page: number; pageSize: number } = null;
      component.pageChange.subscribe((value) => (event = value));
      component.onPaginate({ detail: { current: 3, pageSize: 25 } });
      expect(event).toEqual({ page: 1, pageSize: 25 });
    });

    it('falls back to the bound page size and page 1 when the event carries no detail', () => {
      let event: { page: number; pageSize: number } = null;
      component.pageChange.subscribe((value) => (event = value));
      component.onPaginate({});
      expect(event).toEqual({ page: 1, pageSize: 10 });
    });

    it('offers the Alloy-fixed page sizes by default', () => {
      expect(component.pageSizeOptions()).toEqual([10, 25, 50, 100]);
    });
  });

  describe('search', () => {
    it('debounces and emits the trimmed term', fakeAsync(() => {
      setBaseInputs();
      fixture.componentRef.setInput('search', { label: 'Search by name', debounceMs: 300 });
      fixture.detectChanges();

      const emitted: string[] = [];
      component.searchChange.subscribe((term) => emitted.push(term));

      component.onSearch('  al');
      component.onSearch('  alp  ');
      tick(100);
      expect(emitted).toEqual([]);

      tick(300);
      expect(emitted).toEqual(['alp']);

      component.onSearch('alp');
      tick(400);
      expect(emitted).toEqual(['alp']); // distinctUntilChanged

      component.onSearch(null);
      tick(400);
      expect(emitted).toEqual(['alp', '']);
    }));
  });

  // ---- ERROR HANDLING ----

  describe('null and missing data', () => {
    it('renders an empty cell rather than throwing for a missing field', () => {
      setBaseInputs();
      expect(component.cellValue(null, columns[0])).toBe('');
      expect(component.cellValue({}, columns[0])).toBe('');
      expect(component.rawValue(null, 'Name')).toBeUndefined();
    });

    it('defaults the tag severity to info when a column has no resolver', () => {
      setBaseInputs();
      expect(component.tagSeverity(rows[0], { field: 'Status', header: 'Status', type: 'status-tag' })).toBe('info');
    });

    it('reads the row id from the configured rowKey', () => {
      setBaseInputs();
      expect(component.rowId(rows[0])).toBe(2);
      fixture.componentRef.setInput('rowKey', 'Name');
      fixture.detectChanges();
      expect(component.rowId(rows[0])).toBe('Beta');
    });
  });
});
