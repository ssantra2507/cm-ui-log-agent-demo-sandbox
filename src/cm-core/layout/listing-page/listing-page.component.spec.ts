import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NgxSpinnerService } from 'ngx-spinner';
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
  let showSpy: jasmine.Spy;
  let hideSpy: jasmine.Spy;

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
    fixture.componentRef.setInput('pageTitle', 'Focus Definition');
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

    // The *real* service, spied on its two methods — the component drives the spinner through it
    // rather than through `[showSpinner]` (AB#1767910). Spying rather than stubbing keeps the real
    // `<ngx-spinner>` element working: it subscribes to `getSpinner()` in its own `ngOnInit`, which
    // a bare `createSpyObj` would return `undefined` for. Installed before the first
    // `detectChanges()` so the effect's very first run is observable.
    const spinnerService = TestBed.inject(NgxSpinnerService);
    showSpy = spyOn(spinnerService, 'show').and.resolveTo(true);
    hideSpy = spyOn(spinnerService, 'hide').and.resolveTo(true);
  });

  // ---- INITIAL STATE / HEADER (cases 1, 1a) ----

  describe('header', () => {
    it('renders the title and omits the subtitle when it is not supplied', () => {
      setBaseInputs();
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      expect(host.querySelector('h1.page-title')?.textContent?.trim()).toBe('Focus Definition');
      expect(host.querySelector('.subtitle')).toBeNull();
    });

    it('renders the subtitle when supplied', () => {
      setBaseInputs();
      fixture.componentRef.setInput('subtitle', 'All definitions');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.subtitle')?.textContent?.trim()).toBe('All definitions');
    });

    it('names the input pageTitle, and leaves no native title attribute on the host (AB#1760328)', () => {
      setBaseInputs();
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      // A `title` input would also land on `<cm-listing-page>` as the global HTML attribute, and be
      // inherited as a tooltip by every descendant without one of its own.
      expect(host.getAttribute('title')).toBeNull();
      expect(host.querySelector('[title]')).toBeNull();
      expect(component.pageTitle()).toBe('Focus Definition');
      expect((component as unknown as Record<string, unknown>)['title']).toBeUndefined();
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
    it('resolves the tag severity and unchanged-casing text for a status column', () => {
      setBaseInputs();
      expect(component.tagSeverity(rows[1], columns[3])).toBe('success');
      expect(component.tagSeverity(rows[0], columns[3])).toBe('draft');
      expect(component.tagSeverity(rows[2], columns[3])).toBe('primary');
      expect(component.cellValue(rows[1], columns[3])).toBe('Active');
      expect(component.cellValue(rows[1], columns[3])).not.toBe('ACTIVE');
    });

    it('emits rowActivate with the row and marks it selected via onRowActivate', () => {
      setBaseInputs();
      let activated: unknown = null;
      component.rowActivate.subscribe((row) => (activated = row));

      component.onRowActivate(rows[0]);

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

    it('returns the same items array for an unchanged row, and a fresh one once the row changes', () => {
      setBaseInputs();
      fixture.componentRef.setInput('rowMenu', rowMenu);
      const row: TestRow = { ...rows[0] };
      const first = component.menuItems(row);
      expect(component.menuItems(row)).toBe(first);
      row.Status = 'Deactivated';
      const changed = component.menuItems(row);
      expect(changed).not.toBe(first);
      expect(changed.find((i) => i.key === 'toggle')?.text).toBe('Activate');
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

    it('defaults rowActionMode to menu', () => {
      setBaseInputs();
      expect(component.rowActionMode()).toBe('menu');
    });
  });

  // ---- EMPTY / LOADING (cases 13, 14) ----

  describe('empty and loading states', () => {
    const gridNoDataText = (): string =>
      (fixture.debugElement.query(By.css('dx-data-grid')).componentInstance as { noDataText: string }).noDataText;

    it('flags empty and shows the dx no-data message when there are no rows', () => {
      fixture.componentRef.setInput('pageTitle', 'Listing');
      fixture.componentRef.setInput('columns', columns);
      fixture.componentRef.setInput('rows', []);
      fixture.detectChanges();
      expect(component.isEmpty()).toBe(true);
      expect(fixture.nativeElement.querySelector('.listing-table-wrapper--empty')).toBeTruthy();
      expect(gridNoDataText()).toBe('No records to display');
    });

    it('blanks the no-data message while loading, so it cannot appear under the spinner', () => {
      fixture.componentRef.setInput('pageTitle', 'Listing');
      fixture.componentRef.setInput('columns', columns);
      fixture.componentRef.setInput('rows', []);
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();
      expect(gridNoDataText()).toBe('');

      fixture.componentRef.setInput('loading', false);
      fixture.detectChanges();
      expect(gridNoDataText()).toBe('No records to display');
    });

    it('keeps the no-data message out of the way once rows arrive', () => {
      setBaseInputs();
      fixture.detectChanges();
      expect(component.isEmpty()).toBe(false);
      expect(fixture.nativeElement.querySelector('.listing-table-wrapper--empty')).toBeNull();
    });

    it('shows the spinner while loading', () => {
      setBaseInputs();
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();
      const spinner: HTMLElement = fixture.nativeElement.querySelector('ngx-spinner');
      expect(spinner).toBeTruthy();
      expect(component.loading()).toBe(true);
    });

    it('names its spinner per instance so two listings can coexist', () => {
      const second = TestBed.createComponent(ListingPageComponent);
      expect(component.spinnerName).not.toBe(second.componentInstance.spinnerName);
    });

    // ---- spinner wiring (AB#1767910) ----

    it('shows the spinner on the FIRST render when loading is already true (AB#1767910)', () => {
      // The regression. `[showSpinner]` could not do this: `NgxSpinnerComponent.ngOnChanges` opens
      // with `if (changedProp.isFirstChange()) { return; }`, so an initial `true` was dropped and
      // only a later `false → true` transition ever reached `show()`. Hosts set `loading` in their
      // own `ngOnInit` — before this child exists — so first load showed no spinner at all while a
      // search keystroke (a real transition) worked.
      setBaseInputs();
      fixture.componentRef.setInput('loading', true);

      // First change detection *ever* for this fixture.
      fixture.detectChanges();

      expect(showSpy).toHaveBeenCalledWith(component.spinnerName);
      expect(hideSpy).not.toHaveBeenCalled();
    });

    it('hides the spinner when loading goes false', () => {
      setBaseInputs();
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();
      hideSpy.calls.reset();

      fixture.componentRef.setInput('loading', false);
      fixture.detectChanges();

      expect(hideSpy).toHaveBeenCalledWith(component.spinnerName);
    });

    it('still shows the spinner on a later false → true transition', () => {
      setBaseInputs();
      fixture.detectChanges();
      expect(showSpy).not.toHaveBeenCalled();

      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();

      expect(showSpy).toHaveBeenCalledWith(component.spinnerName);
    });

    it('addresses only its own spinner, never the global primary one', () => {
      setBaseInputs();
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('loading', false);
      fixture.detectChanges();

      // A bare `show()`/`hide()` defaults to ngx-spinner's `'primary'` name and would drive every
      // other spinner mounted in the app.
      for (const call of [...showSpy.calls.all(), ...hideSpy.calls.all()]) {
        expect(call.args[0]).toBe(component.spinnerName);
      }
    });

    it('leaves the backdrop colour to ngx-spinner so it matches the rest of the app (AB#1767910)', () => {
      setBaseInputs();
      fixture.detectChanges();
      const spinner: HTMLElement = fixture.nativeElement.querySelector('ngx-spinner');

      // A local `bdColor` override is what made this loader a near-white wash instead of the
      // standard grey; every other `<ngx-spinner>` in the app omits it and inherits
      // `DEFAULTS.BD_COLOR` (`rgba(51,51,51,0.8)`).
      expect(spinner.getAttribute('bdColor')).toBeNull();
      expect(spinner.getAttribute('bdcolor')).toBeNull();

      // …and the overlay is full-screen, as in `form-definition.component.html` /
      // `fields-tab.component.html`.
      const instance = fixture.debugElement.query(By.css('ngx-spinner')).componentInstance as {
        fullScreen: boolean;
      };
      expect(instance.fullScreen).toBe(true);
    });

    it('does not bind showSpinner, because the service is the source of truth', () => {
      setBaseInputs();
      fixture.componentRef.setInput('loading', true);
      fixture.detectChanges();

      // Guards the fix against being "simplified" back to the input binding: if someone re-adds
      // `[showSpinner]="loading()"`, this reads `true` and the first-load bug is back.
      const instance = fixture.debugElement.query(By.css('ngx-spinner')).componentInstance as {
        showSpinner: boolean;
      };
      expect(instance.showSpinner).toBe(false);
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
      component.onPaginate({ detail: { page: 3, pageSize: 10 } });
      expect(event).toEqual({ page: 3, pageSize: 10 });
    });

    it('resets to page 1 when the page size changes', () => {
      let event: { page: number; pageSize: number } = null;
      component.pageChange.subscribe((value) => (event = value));
      // The real sympl-paginator resets currentPage to 1 itself on a pageSizeChange and emits that —
      // this event shape is what it actually sends, not a page the host is expected to clamp.
      component.onPaginate({ detail: { page: 1, pageSize: 25 } });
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

    // Third rung of the `??` chain: no detail.pageSize AND no bound paging, so the size can only come
    // from the first Alloy page-size option. A host that renders the grid before its paging state
    // arrives takes exactly this path.
    it('falls back to the first page-size option when neither the event nor the paging input carries a size', () => {
      fixture.componentRef.setInput('paging', null);
      fixture.detectChanges();
      let event: { page: number; pageSize: number } = null;
      component.pageChange.subscribe((value) => (event = value));
      component.onPaginate({ detail: { page: 4 } });
      expect(event).toEqual({ page: 4, pageSize: component.pageSizeOptions()[0] });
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

    it('returns null when columnFor cannot find a matching column', () => {
      setBaseInputs();
      expect(component.columnFor('NonExistentField')).toBeNull();
      expect(component.columnFor(undefined)).toBeNull();
    });

    it('handles null/undefined rows input gracefully', () => {
      fixture.componentRef.setInput('pageTitle', 'Test');
      fixture.componentRef.setInput('columns', columns);
      fixture.componentRef.setInput('rows', null);
      fixture.detectChanges();
      expect(component.displayRows()).toEqual([]);
      expect(component.isEmpty()).toBe(true);
    });

    it('handles null search input and falls back to default debounce', () => {
      setBaseInputs();
      fixture.componentRef.setInput('search', null);
      fixture.detectChanges();
      // debounceMs computed should return 300 when search() is null
      expect((component as any).debounceMs()).toBe(300);
    });

    it('returns null for primaryField when no column has type link', () => {
      const nonLinkColumns: ListingColumn[] = [
        { field: 'Name', header: 'Name', type: 'text', dataType: 'string' },
        { field: 'Count', header: 'Count', type: 'text', dataType: 'number' },
      ];
      fixture.componentRef.setInput('pageTitle', 'Test');
      fixture.componentRef.setInput('columns', nonLinkColumns);
      fixture.componentRef.setInput('rows', rows);
      fixture.detectChanges();
      expect(component.primaryField()).toBeNull();
    });

    it('handles onSelectionChanged with null or missing event data', () => {
      setBaseInputs();
      component.selected = rows[0];

      component.onSelectionChanged(null as any);
      expect(component.selected).toBeNull();

      component.selected = rows[0];
      component.onSelectionChanged({} as any);
      expect(component.selected).toBeNull();

      component.selected = rows[0];
      component.onSelectionChanged({ selectedRowsData: [] } as any);
      expect(component.selected).toBeNull();
    });
  });

  // ---- COMPUTED VALUE FUNCTIONS & CUSTOM SORTING ----

  describe('column value functions and custom sorting', () => {
    it('uses a column value function when present and handles null returns', () => {
      const customColumn: ListingColumn = {
        field: 'Computed',
        header: 'Computed',
        type: 'text',
        value: (row: unknown) => null,
      };
      setBaseInputs();
      expect(component.cellValue(rows[0], customColumn)).toBe('');

      const anotherColumn: ListingColumn = {
        field: 'Computed',
        header: 'Computed',
        type: 'text',
        value: (row: unknown) => (row as TestRow).Name.toUpperCase(),
      };
      expect(component.cellValue(rows[0], anotherColumn)).toBe('BETA');
    });

    it('sorts using column value function when present', () => {
      const valueColumn: ListingColumn = {
        field: 'StatusPriority',
        header: 'Status',
        type: 'text',
        dataType: 'string',
        value: (row: unknown) => {
          const status = (row as TestRow).Status;
          return status === 'Active' ? 'A' : status === 'Draft' ? 'B' : 'C';
        },
      };
      const columnsWithValue = [...columns, valueColumn];
      fixture.componentRef.setInput('pageTitle', 'Test');
      fixture.componentRef.setInput('columns', columnsWithValue);
      fixture.componentRef.setInput('rows', rows);
      fixture.detectChanges();

      component.onSortClick(valueColumn);
      const sorted = component.displayRows() as TestRow[];
      expect(sorted[0].Status).toBe('Active');
      expect(sorted[1].Status).toBe('Draft');
      expect(sorted[2].Status).toBe('Deactivated');
    });

    it('handles null values in string comparison during sort', () => {
      const nullableRows: TestRow[] = [
        { OID: 1, Name: 'Alpha', Count: 1, When: '2026-01-01', Status: 'Active' },
        { OID: 2, Name: null as any, Count: 2, When: '2026-02-01', Status: 'Draft' },
        { OID: 3, Name: 'Gamma', Count: 3, When: '2026-03-01', Status: 'Active' },
      ];
      fixture.componentRef.setInput('pageTitle', 'Test');
      fixture.componentRef.setInput('columns', columns);
      fixture.componentRef.setInput('rows', nullableRows);
      fixture.detectChanges();

      component.onSortClick(columns[0]);
      const sorted = component.displayRows() as TestRow[];
      // The comparator coerces a null to '' for ordering only — it never rewrites the row, so the
      // null survives into displayRows and simply sorts first.
      expect(sorted[0].Name).toBeNull();
      expect(sorted[1].Name).toBe('Alpha');
      expect(sorted[2].Name).toBe('Gamma');
    });

    // `compare` coerces BOTH operands, and a single null only ever lands on one side of the pairs the
    // sort happens to generate. Two nulls guarantee the second operand's fallback is taken too.
    it('coerces both operands when two rows carry a null value', () => {
      const nullableRows: TestRow[] = [
        { OID: 1, Name: null as any, Count: 1, When: '2026-01-01', Status: 'Active' },
        { OID: 2, Name: 'Beta', Count: 2, When: '2026-02-01', Status: 'Draft' },
        { OID: 3, Name: null as any, Count: 3, When: '2026-03-01', Status: 'Active' },
      ];
      fixture.componentRef.setInput('pageTitle', 'Test');
      fixture.componentRef.setInput('columns', columns);
      fixture.componentRef.setInput('rows', nullableRows);
      fixture.detectChanges();

      component.onSortClick(columns[0]);
      const sorted = component.displayRows() as TestRow[];
      expect(sorted.map((row) => row.Name)).toEqual([null, null, 'Beta']);
    });
  });

  // ---- PAGINATION SORT RESET ----

  describe('pagination sort reset behavior', () => {
    it('resets sort direction to ascending when paginating from desc', () => {
      setBaseInputs();
      fixture.componentRef.setInput('paging', { currentPage: 1, pageSize: 10, total: 42 });
      fixture.detectChanges();

      const emitted: { field: string; order: number }[] = [];
      component.sortChange.subscribe((sort) => emitted.push(sort as { field: string; order: number }));

      // Sort desc
      component.onSortClick(columns[0]);
      component.onSortClick(columns[0]);
      expect(component.activeSort()).toEqual({ field: 'Name', order: -1 });

      // Now paginate
      component.onPaginate({ detail: { page: 2, pageSize: 10 } });

      expect(component.activeSort()).toEqual({ field: 'Name', order: 1 });
      expect(component.selected).toBeNull();
      expect(emitted[emitted.length - 1]).toEqual({ field: 'Name', order: 1 });
    });

    it('does not emit sortChange when paginating with no active sort', () => {
      setBaseInputs();
      fixture.componentRef.setInput('paging', { currentPage: 1, pageSize: 10, total: 42 });
      fixture.detectChanges();

      const emitted: unknown[] = [];
      component.sortChange.subscribe((sort) => emitted.push(sort));

      component.onPaginate({ detail: { page: 2, pageSize: 10 } });

      expect(emitted.length).toBe(0);
    });

    it('does not emit sortChange when paginating and sort is already ascending', () => {
      setBaseInputs();
      fixture.componentRef.setInput('paging', { currentPage: 1, pageSize: 10, total: 42 });
      fixture.detectChanges();

      const emitted: unknown[] = [];
      component.sortChange.subscribe((sort) => emitted.push(sort));

      component.onSortClick(columns[0]);
      emitted.length = 0;

      component.onPaginate({ detail: { page: 2, pageSize: 10 } });

      expect(emitted.length).toBe(0);
    });
  });

  // ---- ROW MENU FUNCTION ICON ----

  describe('row menu with function icon', () => {
    it('resolves a function icon per row', () => {
      const menuWithFunctionIcon: ListingRowMenuItem[] = [
        {
          id: 'toggle',
          text: 'Toggle',
          icon: (row: unknown) => ((row as TestRow).Locked ? 'si-lock' : 'si-unlock'),
        },
      ];
      setBaseInputs();
      fixture.componentRef.setInput('rowMenu', menuWithFunctionIcon);

      expect(component.menuItems(rows[2]).find((i) => i.key === 'toggle')?.icon).toBe('si-lock');
      expect(component.menuItems(rows[0]).find((i) => i.key === 'toggle')?.icon).toBe('si-unlock');
    });
  });

  // ---- DEBOUNCE DURATION SELECTOR ----

  describe('debounce duration selector reactivity', () => {
    it('re-reads debounceMs signal on each emission', fakeAsync(() => {
      setBaseInputs();
      fixture.componentRef.setInput('search', { label: 'Search', debounceMs: 100 });
      fixture.detectChanges();

      const emitted: string[] = [];
      component.searchChange.subscribe((term) => emitted.push(term));

      component.onSearch('first');
      tick(100);
      expect(emitted).toEqual(['first']);

      // Change debounceMs mid-flight
      fixture.componentRef.setInput('search', { label: 'Search', debounceMs: 500 });
      fixture.detectChanges();

      component.onSearch('second');
      tick(100);
      expect(emitted).toEqual(['first']);

      tick(400);
      expect(emitted).toEqual(['first', 'second']);
    }));
  });
});
