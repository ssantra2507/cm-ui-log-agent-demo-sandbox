/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReportDocumentRow } from 'src/cm-services/reporting/reporting.service';
import { ReportDocumentListComponent } from './report-document-list.component';
import { ReportDocumentListTestIds } from './report-document-list.testids';

describe('ReportDocumentListComponent', () => {
  let component: ReportDocumentListComponent;
  let fixture: ComponentFixture<ReportDocumentListComponent>;

  const makeRows = (count: number): ReportDocumentRow[] =>
    Array.from({ length: count }, (_, i) => ({
      oid: i + 1,
      // Zero-padded so a lexicographic sort and a numeric one agree — the assertions are then about the
      // ORDER the component produced, not about string-vs-number collation.
      name: `Row ${String(count - i).padStart(3, '0')}`,
      reportType: i % 2 === 0 ? ('ReporTrack Report' as const) : ('ReporTrack Document' as const),
      tracer: '',
      lastModified: '',
    }));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportDocumentListComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportDocumentListComponent);
    component = fixture.componentInstance;
  });

  function bind(rows: ReportDocumentRow[], extra: Record<string, unknown> = {}): void {
    fixture.componentRef.setInput('rows', rows);
    Object.entries(extra).forEach(([key, value]) => fixture.componentRef.setInput(key, value));
    fixture.detectChanges();
  }

  it('should create', () => {
    bind(makeRows(3));
    expect(component).toBeTruthy();
  });

  describe('sorting', () => {
    it('should land on Name ASCENDING, matching the React reference', () => {
      bind(makeRows(3));
      expect(component.sortField).toBe('name');
      expect(component.sortOrder).toBe(1);
      expect(component.sortedRows().map((r) => r.name)).toEqual(['Row 001', 'Row 002', 'Row 003']);
    });

    it('should toggle to descending on a second click of the same column', () => {
      bind(makeRows(3));
      component.onHeaderClick('name');
      expect(component.sortOrder).toBe(-1);
      expect(component.sortedRows().map((r) => r.name)).toEqual(['Row 003', 'Row 002', 'Row 001']);
    });

    it('should reset to ascending when a DIFFERENT column is clicked', () => {
      bind(makeRows(3));
      component.onHeaderClick('name'); // now descending on name
      component.onHeaderClick('reportType');
      expect(component.sortField).toBe('reportType');
      expect(component.sortOrder).toBe(1);
    });

    it('should toggle back to ascending on a THIRD click of the same column', () => {
      bind(makeRows(3));
      component.onHeaderClick('name'); // -> descending
      component.onHeaderClick('name'); // -> ascending again
      expect(component.sortOrder).toBe(1);
      expect(component.sortedRows().map((r) => r.name)).toEqual(['Row 001', 'Row 002', 'Row 003']);
    });

    it('should leave the row order alone when the sort field is empty', () => {
      bind(makeRows(3));
      component.onHeaderClick('' as never);
      // Unsorted means the ORIGINAL bind order survives, not name-ascending.
      expect(component.sortedRows().map((r) => r.name)).toEqual(['Row 003', 'Row 002', 'Row 001']);
    });

    it('should treat equal values as a tie (comparator returns 0)', () => {
      bind([
        { oid: 1, name: 'Same', reportType: 'ReporTrack Report', tracer: '', lastModified: '' },
        { oid: 2, name: 'Same', reportType: 'ReporTrack Document', tracer: '', lastModified: '' },
      ]);
      expect(component.sortedRows().map((r) => r.oid)).toEqual([1, 2]);
    });

    it('should return to page 1 when the sort changes', () => {
      bind(makeRows(25));
      component.onPageChange(new CustomEvent('symplpagination', { detail: { page: 3 } }) as never);
      expect(component.currentPage()).toBe(3);
      component.onHeaderClick('name');
      expect(component.currentPage()).toBe(1);
    });
  });

  describe('paging', () => {
    it('should page at 10 rows', () => {
      bind(makeRows(25));
      expect(component.totalCount()).toBe(25);
      expect(component.pagedRows().length).toBe(10);
      expect(component.pageCount()).toBe(3);
    });

    it('should show the remainder on the last page', () => {
      bind(makeRows(25));
      component.onPageChange(new CustomEvent('symplpagination', { detail: { page: 3 } }) as never);
      expect(component.pagedRows().length).toBe(5);
    });

    it('should clamp the page when the HOST filter shrinks the row set beneath it', () => {
      bind(makeRows(25));
      component.onPageChange(new CustomEvent('symplpagination', { detail: { page: 3 } }) as never);
      bind(makeRows(4));
      expect(component.currentPage()).toBe(1);
      expect(component.pagedRows().length).toBe(4);
    });

    it('should seed from the restore inputs on the FIRST projection', () => {
      fixture.componentRef.setInput('initialPage', 2);
      fixture.componentRef.setInput('initialSortField', 'name');
      fixture.componentRef.setInput('initialSortOrder', -1);
      bind(makeRows(25));
      expect(component.currentPage()).toBe(2);
      expect(component.sortOrder).toBe(-1);
      expect(component.pagedRows()[0].name).toBe('Row 015');
    });

    it('should push the view state up for pill restore', () => {
      const emitted: { pageNumber: number; sortField: string; sortOrder: number }[] = [];
      component.viewStateChanged.subscribe((e) => emitted.push(e));
      bind(makeRows(25));
      component.onPageChange(new CustomEvent('symplpagination', { detail: { page: 2 } }) as never);
      expect(emitted[emitted.length - 1]).toEqual({ pageNumber: 2, sortField: 'name', sortOrder: 1 });
    });
  });

  // D-17 — three states, three messages. A 401 must never read as "No results found."
  describe('the three empty-state messages', () => {
    it('should say LOADING while the read is in flight', () => {
      bind([], { loading: true });
      expect(component.emptyMessage()).toContain('Loading');
    });

    it('should say UNABLE TO LOAD after a failure, not "No results found."', () => {
      bind([], { loading: false, loadFailed: true });
      expect(component.emptyMessage()).toContain('Unable to load');
      expect(component.emptyMessage()).not.toContain('No results found');
    });

    it('should say NO RESULTS only for a successful empty read', () => {
      bind([], { loading: false, loadFailed: false });
      expect(component.emptyMessage()).toBe('No results found.');
    });
  });

  describe('CF-026 per-action gating', () => {
    it('should drop the Actions column entirely when no action is permitted', () => {
      bind(makeRows(3));
      expect(component.showActionsColumn()).toBeFalse();
      expect(component.columnCount()).toBe(4);
    });

    it('should add the Actions column and widen the empty-row colspan when one action is permitted', () => {
      bind(makeRows(3), { canDelete: true });
      expect(component.showActionsColumn()).toBeTrue();
      expect(component.columnCount()).toBe(5);
    });

    it('should show the Actions column for canOpen alone', () => {
      bind(makeRows(3), { canOpen: true });
      expect(component.showActionsColumn()).toBeTrue();
    });

    it('should show the Actions column for canDuplicate alone', () => {
      bind(makeRows(3), { canDuplicate: true });
      expect(component.showActionsColumn()).toBeTrue();
    });

    it('should show the Actions column for canExport alone', () => {
      bind(makeRows(3), { canExport: true });
      expect(component.showActionsColumn()).toBeTrue();
    });

    /**
     * The Name cell used to be a hyperlink to Open. It is now plain text — Open is offered once, by the
     * Actions column button — so no anchor may render in that cell for any permission combination.
     */
    it('should render the Name as plain text, never as a link', () => {
      bind(makeRows(3), { canOpen: true });
      fixture.detectChanges();
      const nameCells = fixture.nativeElement.querySelectorAll(
        `[data-testid="${ReportDocumentListTestIds.rowName}"]`
      );
      expect(nameCells.length).toBeGreaterThan(0);
      nameCells.forEach((cell: HTMLElement) => {
        expect(cell.querySelector('a')).toBeNull();
        expect(cell.textContent?.trim().length).toBeGreaterThan(0);
      });
    });
  });

  describe('row actions', () => {
    it('should emit each of the four actions with its own row', () => {
      const emitted: { action: string; row: ReportDocumentRow }[] = [];
      component.rowAction.subscribe((e) => emitted.push(e));
      bind(makeRows(3));
      const row = component.rows()[1];
      (['open', 'duplicate', 'export', 'delete'] as const).forEach((a) => component.onAction(a, row));
      expect(emitted.map((e) => e.action)).toEqual(['open', 'duplicate', 'export', 'delete']);
      expect(emitted.every((e) => e.row === row)).toBeTrue();
    });
  });

  describe('columns', () => {
    it('should declare Name, Tracer, Type and Last Modified — legacy lookup order (AB#1779232)', () => {
      expect(component.columns().map((c) => c.field)).toEqual(['name', 'tracer', 'reportType', 'lastModified']);
    });
  });

  describe('the type column', () => {
    it('should render the stamped reportType verbatim — no inference from the name', () => {
      bind([
        { oid: 1, name: 'Looks like a document', reportType: 'ReporTrack Report', tracer: '', lastModified: '' },
        { oid: 2, name: 'Looks like a report', reportType: 'ReporTrack Document', tracer: '', lastModified: '' },
      ]);
      // Sorted by NAME ascending, so "Looks like a document" comes first — and it keeps the
      // 'ReporTrack Report' type it was stamped with by the dictionary set it came back on. The names are
      // deliberately misleading: nothing in this component may infer the type from the text.
      expect(component.sortedRows().map((r) => [r.name, r.reportType])).toEqual([
        ['Looks like a document', 'ReporTrack Report'],
        ['Looks like a report', 'ReporTrack Document'],
      ]);
    });
  });
});
