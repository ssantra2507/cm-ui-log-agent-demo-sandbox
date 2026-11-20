/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import * as fileSaver from 'file-saver';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CrystalReportFileService } from 'src/cm-services/reporting/crystal-report-file.service';
import { CrystalFileMaintenanceComponent } from './crystal-file-maintenance.component';

/**
 * 17.1 — the Crystal File Maintenance drawer (D-11, 3.12).
 *
 * The behaviours worth protecting here are the destructive ones: the referenced-by-a-definition guard
 * runs BEFORE both rename and delete (legacy `FileManager.vb`:1470, :1773), the CF-008 sentinel rule
 * means only the affirmative modal value acts, and import is the two-phase `FileManagerReplace` protocol.
 */
describe('CrystalFileMaintenanceComponent (17.1 Crystal File Maintenance drawer)', () => {
  let component: CrystalFileMaintenanceComponent;
  let fixture: ComponentFixture<CrystalFileMaintenanceComponent>;
  let fileService: jasmine.SpyObj<CrystalReportFileService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  /**
   * Spied on the component's OWN injected instance rather than provided: the component resolves the real
   * `BsModalService` through `CmCoreModule`'s `ModalModule.forRoot()`, which wins over a TestBed provider.
   */
  let modalService: { show: jasmine.Spy };

  /** Drives the CF-008 sentinel: whatever value the modal's content reports on hide. */
  const showModalReturning = (value: string | undefined) => {
    const onHidden = new Subject<unknown>();
    // `confirmed` rides along so this default also satisfies the Rename File dialog's contract: the
    // rename path subscribes to `content.confirmed`, and a ref without it throws before the assertion.
    modalService.show.and.returnValue({
      onHidden,
      content: { value, confirmed: new Subject<string>() },
    } as never);
    return onHidden;
  };

  const folder = (rows: Array<{ oid: number; name: string }>, maxReached = false) => ({
    rows: rows.map((r) => ({
      ...r,
      dateModifiedDisplay: '01/02/2026',
      fileSizeDisplay: '1 KB',
    })),
    maxReached,
  });

  /** Loads two rows through `ngOnInit` so tests start from a populated, deselected list. */
  const initWithTwoRows = () => {
    fileService.folderGet.and.returnValue(
      of(folder([
        { oid: 1, name: 'a.rpt' },
        { oid: 2, name: 'b.rpt' },
      ])) as never
    );
    fixture.detectChanges();
  };

  beforeEach(async () => {
    fileService = jasmine.createSpyObj('CrystalReportFileService', [
      'folderGet',
      'fileGet',
      'fileImport',
      'fileRename',
      'fileDelete',
      'isReferenced',
    ]);
    toastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);

    fileService.folderGet.and.returnValue(of(folder([])) as never);
    fileService.isReferenced.and.returnValue(of(false) as never);

    await TestBed.configureTestingModule({
      imports: [CrystalFileMaintenanceComponent],
      providers: [
        { provide: CrystalReportFileService, useValue: fileService },
        { provide: ToastNotificationService, useValue: toastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CrystalFileMaintenanceComponent);
    component = fixture.componentInstance;
    modalService = {
      show: spyOn((component as unknown as { modalService: BsModalService }).modalService, 'show'),
    };
    // A ref with a null sentinel is the safe default: `onHidden?.pipe(...)` must never see `undefined`,
    // and no test should overwrite a file or delete a row unless it opts in via `showModalReturning`.
    showModalReturning(undefined);
  });

  // ---------------------------------------------------------------- INITIAL STATE
  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    /** Verifies the signal defaults before any load has run. */
    it('should default to no rows, an empty search term and no failure', () => {
      expect(component.rows()).toEqual([]);
      expect(component.searchTerm()).toBe('');
      expect(component.isBusy()).toBeFalse();
      expect(component.loadFailed()).toBeFalse();
      expect(component.maxReached()).toBeFalse();
    });

    /** Verifies the kebab offers exactly legacy's three row actions, in order. */
    it('should expose Open, Rename and Delete as the row menu items', () => {
      expect(component.rowMenuItems().map((i) => i.key)).toEqual(['open', 'rename', 'delete']);
    });

    /** Verifies ngOnInit loads the folder listing. */
    it('should load the folder listing on init', () => {
      fixture.detectChanges();
      expect(fileService.folderGet).toHaveBeenCalledWith('');
    });
  });

  // ---------------------------------------------------------------- LISTING
  describe('load', () => {
    /** Verifies a successful load seeds each row deselected. */
    it('should map rows with selected=false', () => {
      initWithTwoRows();

      expect(component.rows().length).toBe(2);
      expect(component.rows()[0].selected).toBeFalse();
      expect(component.rows()[1].selected).toBeFalse();
      expect(component.isBusy()).toBeFalse();
      expect(component.loadFailed()).toBeFalse();
    });

    /** Verifies the server truncation flag reaches the drawer so it can say the list was capped. */
    it('should carry the server maxReached flag onto the drawer', () => {
      fileService.folderGet.and.returnValue(of(folder([{ oid: 1, name: 'a.rpt' }], true)) as never);
      fixture.detectChanges();

      expect(component.maxReached()).toBeTrue();
    });

    /** Verifies the error arm clears the list, flags the failure and toasts. */
    it('should clear rows, flag the failure and toast when the listing fails', () => {
      fileService.folderGet.and.returnValue(throwError(() => new Error('500')) as never);
      fixture.detectChanges();

      expect(component.rows()).toEqual([]);
      expect(component.loadFailed()).toBeTrue();
      expect(component.isBusy()).toBeFalse();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to load the report file list');
    });

    /** Verifies the listing is always fetched unfiltered — the term is applied client-side. */
    it('should fetch unfiltered even when a term is set', () => {
      fixture.detectChanges();
      component.searchTerm.set('855');
      component.load();

      expect(fileService.folderGet).toHaveBeenCalledWith('');
      expect(fileService.folderGet).not.toHaveBeenCalledWith('855');
    });
  });

  // ---------------------------------------------------------------- RESTORED SELECTION (AB#1807561 follow-up)
  describe('restoredSelection', () => {
    /** Verifies a matching filename comes back pre-ticked on the very first load. */
    it('should pre-select rows whose name is in restoredSelection on the first load', () => {
      fixture.componentRef.setInput('restoredSelection', ['b.rpt']);
      initWithTwoRows();

      expect(component.rows()[0].selected).toBeFalse();
      expect(component.rows()[1].selected).toBeTrue();
      expect(component.selectedRows().length).toBe(1);
    });

    /** Verifies a restored name with no matching row is simply never selected — no crash, no leftover. */
    it('should ignore a restored filename that no longer exists', () => {
      fixture.componentRef.setInput('restoredSelection', ['deleted.rpt']);
      initWithTwoRows();

      expect(component.selectedRows().length).toBe(0);
    });

    /** Verifies the default (no restore requested) behaves exactly as before — nothing pre-selected. */
    it('should select nothing when restoredSelection is left at its default', () => {
      initWithTwoRows();

      expect(component.rows()[0].selected).toBeFalse();
      expect(component.rows()[1].selected).toBeFalse();
    });

    /** Verifies restoration is a one-shot: a later reload (e.g. after a rename) must not re-apply it. */
    it('should NOT re-apply restoredSelection on a second load', () => {
      fixture.componentRef.setInput('restoredSelection', ['a.rpt']);
      initWithTwoRows();
      expect(component.rows()[0].selected).toBeTrue();

      // A second load (as `load()` runs after rename/delete/import) always resets to nothing selected,
      // even though the input is still carrying the original restore value.
      component.load();

      expect(component.rows()[0].selected).toBeFalse();
      expect(component.selectedRows().length).toBe(0);
    });

    /** Verifies the host's cache is kept in sync with what the first load actually applied. */
    it('should emit the restored selection once the first load resolves', () => {
      fixture.componentRef.setInput('restoredSelection', ['b.rpt']);
      const emitted: string[][] = [];
      component.selectionChanged.subscribe((names) => emitted.push(names));
      initWithTwoRows();

      expect(emitted).toEqual([['b.rpt']]);
    });

    /** Verifies a reload that wipes selection also tells the host, so its cache doesn't go stale. */
    it('should emit an empty selection when a reload resets it', () => {
      fixture.componentRef.setInput('restoredSelection', ['a.rpt']);
      initWithTwoRows();
      const emitted: string[][] = [];
      component.selectionChanged.subscribe((names) => emitted.push(names));

      component.load();

      expect(emitted).toEqual([[]]);
    });
  });

  // ---------------------------------------------------------------- restoredSearchTerm (AB#1807561 reopen)
  describe('restoredSearchTerm', () => {
    /** Verifies the search term is seeded from the input on the very first load. */
    it('should seed the search term from restoredSearchTerm on the first load', () => {
      fixture.componentRef.setInput('restoredSearchTerm', 'alpha');
      initWithTwoRows();

      expect(component.searchTerm()).toBe('alpha');
    });

    /** Verifies the default (no restore requested) behaves exactly as before — term stays empty. */
    it('should leave the search term empty when restoredSearchTerm is left at its default', () => {
      initWithTwoRows();

      expect(component.searchTerm()).toBe('');
    });

    /**
     * Verifies restoration is a one-shot seed, but — UNLIKE restoredSelection — a later reload (e.g. after a
     * rename) must NOT reset a term the user has since typed: the filter has nothing to do with the files a
     * rename/delete/import just changed, so it should still apply to whatever is left (AB#1807561 reopen).
     */
    it('should NOT reset a user-typed search term on a second load', () => {
      fixture.componentRef.setInput('restoredSearchTerm', 'alpha');
      initWithTwoRows();
      component.onSearchChange('beta');

      component.load();

      expect(component.searchTerm()).toBe('beta');
    });

    /** Verifies a second load also leaves an unedited, restored term alone — restoration isn't undone either. */
    it('should leave a restored-but-unedited search term alone on a second load', () => {
      fixture.componentRef.setInput('restoredSearchTerm', 'alpha');
      initWithTwoRows();

      component.load();

      expect(component.searchTerm()).toBe('alpha');
    });
  });

  // ---------------------------------------------------------------- CLIENT-SIDE SEARCH
  describe('search (client-side)', () => {
    const initWithNamedRows = () => {
      fileService.folderGet.and.returnValue(
        of(folder([
          { oid: 1, name: '855.rpt' },
          { oid: 2, name: '855a.rpt' },
          { oid: 3, name: 'census.rpt' },
        ])) as never
      );
      fixture.detectChanges();
    };

    /** Verifies typing narrows the grid in memory, with no second request. */
    it('should filter the rows in memory without re-fetching', () => {
      initWithNamedRows();
      fileService.folderGet.calls.reset();

      component.onSearchChange('855');

      expect(component.filteredRows().map((r) => r.name)).toEqual(['855.rpt', '855a.rpt']);
      expect(component.pagedRows().length).toBe(2);
      expect(component.totalCount()).toBe(2);
      expect(component.rows().length).toBe(3);
      expect(fileService.folderGet).not.toHaveBeenCalled();
    });

    /** Verifies the match is case-insensitive and trimmed, as a name filter is expected to be. */
    it('should match case-insensitively and ignore surrounding whitespace', () => {
      initWithNamedRows();
      component.onSearchChange('  CENSUS  ');

      expect(component.filteredRows().map((r) => r.name)).toEqual(['census.rpt']);
    });

    /** Verifies clearing restores the full list locally, again with no request. */
    it('should restore every row on clear without re-fetching', () => {
      initWithNamedRows();
      component.onSearchChange('855');
      fileService.folderGet.calls.reset();

      component.onSearchCleared();

      expect(component.searchTerm()).toBe('');
      expect(component.filteredRows().length).toBe(3);
      expect(fileService.folderGet).not.toHaveBeenCalled();
    });

    /** Verifies `search` (Enter / magnifier) is not a re-fetch. */
    it('should not re-fetch on search submit', () => {
      initWithNamedRows();
      component.onSearchChange('855');
      fileService.folderGet.calls.reset();

      component.onSearch();

      expect(fileService.folderGet).not.toHaveBeenCalled();
      expect(component.filteredRows().length).toBe(2);
    });

    /** Verifies a no-match filter is reported as such, not as an empty folder. */
    it('should distinguish "no match" from "no files"', () => {
      initWithNamedRows();
      component.onSearchChange('zzz');

      expect(component.pagedRows()).toEqual([]);
      expect(component.emptyMessage()).toBe('No files match your search.');
    });

    /** Verifies a live filter re-homes the page window — page 3 of the old set means nothing. */
    it('should reset to page 1 when the term changes', () => {
      initWithNamedRows();
      component.currentPage.set(3);

      component.onSearchChange('855');

      expect(component.currentPage()).toBe(1);
    });
  });

  // ---------------------------------------------------------------- onSearchChange (3 event shapes)
  describe('onSearchChange', () => {
    /** Verifies the plain-string arm. */
    it('should accept a plain string', () => {
      component.onSearchChange('abc');
      expect(component.searchTerm()).toBe('abc');
    });

    /** Verifies the CustomEvent.detail arm, which is what sympl-search-box actually emits. */
    it('should accept a CustomEvent and read its detail', () => {
      component.onSearchChange(new CustomEvent('search', { detail: 'from-detail' }));
      expect(component.searchTerm()).toBe('from-detail');
    });

    /** Verifies the native-input arm, read off event.target.value. */
    it('should accept a native input event and read target.value', () => {
      const input = document.createElement('input');
      input.value = 'typed';
      component.onSearchChange({ target: input } as unknown as Event);

      expect(component.searchTerm()).toBe('typed');
    });

    /** Verifies the `?? ''` guard — a detail of null must not put null into the term. */
    it('should coerce a null detail to an empty string', () => {
      component.onSearchChange(new CustomEvent('search', { detail: null }));
      expect(component.searchTerm()).toBe('');
    });

    /** Verifies the final fall-through: neither detail nor target leaves the term empty. */
    it('should leave the term empty when the event carries neither detail nor target', () => {
      component.searchTerm.set('stale');
      component.onSearchChange({} as Event);

      expect(component.searchTerm()).toBe('');
    });

    /** Verifies the host is told about every typed change, so it can persist it (AB#1807561 reopen). */
    it('should emit searchTermChanged with the new term', () => {
      const emitted: string[] = [];
      component.searchTermChanged.subscribe((term) => emitted.push(term));

      component.onSearchChange('abc');

      expect(emitted).toEqual(['abc']);
    });

    /** Verifies clearing the search box also tells the host, so a stale term isn't persisted after clear. */
    it('should emit an empty searchTermChanged on clear', () => {
      component.onSearchChange('abc');
      const emitted: string[] = [];
      component.searchTermChanged.subscribe((term) => emitted.push(term));

      component.onSearchCleared();

      expect(emitted).toEqual(['']);
    });
  });

  // ---------------------------------------------------------------- emptyMessage
  describe('emptyMessage', () => {
    /** Verifies the not-found wording on a successful but empty fetch. */
    it('should report no files found after a successful empty fetch', () => {
      expect(component.emptyMessage()).toBe('No report files found.');
    });

    /** Verifies the failure wording — a blank table with no message is not acceptable. */
    it('should report the load failure when the fetch failed', () => {
      component.loadFailed.set(true);
      expect(component.emptyMessage()).toBe('Unable to load the report file list.');
    });
  });

  // ---------------------------------------------------------------- SELECTION
  describe('selection', () => {
    /** Verifies a single row toggles on, and only that row. */
    it('should select just the toggled row', () => {
      initWithTwoRows();
      component.toggleRow(component.rows()[0]);

      expect(component.rows()[0].selected).toBeTrue();
      expect(component.rows()[1].selected).toBeFalse();
      expect(component.selectedRows().length).toBe(1);
      expect(component.hasSelection()).toBeTrue();
    });

    /** Verifies the toggle is a real toggle, not a set. */
    it('should deselect a row that was already selected', () => {
      initWithTwoRows();
      component.toggleRow(component.rows()[0]);
      component.toggleRow(component.rows()[0]);

      expect(component.rows()[0].selected).toBeFalse();
      expect(component.hasSelection()).toBeFalse();
    });

    /** Verifies allSelected only reports true when every row is ticked. */
    it('should report allSelected only once every row is ticked', () => {
      initWithTwoRows();
      component.toggleRow(component.rows()[0]);
      expect(component.allSelected()).toBeFalse();

      component.toggleRow(component.rows()[1]);
      expect(component.allSelected()).toBeTrue();
    });

    /** Verifies the empty-list guard — an empty drawer must not claim everything is selected. */
    it('should not report allSelected on an empty list', () => {
      fixture.detectChanges();
      expect(component.allSelected()).toBeFalse();
    });

    /** Verifies select-all. */
    it('should select every row when none are selected', () => {
      initWithTwoRows();
      component.toggleAll();

      expect(component.selectedRows().length).toBe(2);
    });

    /** Verifies select-all inverts to clear-all once everything is ticked. */
    it('should clear every row when all are already selected', () => {
      initWithTwoRows();
      component.toggleAll();
      component.toggleAll();

      expect(component.selectedRows().length).toBe(0);
    });

    /** Verifies toggleRow pushes the current selection, by filename, up to the host (AB#1807561 follow-up). */
    it('should emit the selected filenames on toggleRow', () => {
      initWithTwoRows();
      const emitted: string[][] = [];
      component.selectionChanged.subscribe((names) => emitted.push(names));

      component.toggleRow(component.rows()[0]);

      expect(emitted).toEqual([['a.rpt']]);
    });

    /** Verifies toggleAll pushes the full selected-filename list up to the host. */
    it('should emit every selected filename on toggleAll', () => {
      initWithTwoRows();
      const emitted: string[][] = [];
      component.selectionChanged.subscribe((names) => emitted.push(names));

      component.toggleAll();

      expect(emitted).toEqual([['a.rpt', 'b.rpt']]);
    });

    /** Verifies toggleAll's clear-all pass emits an empty selection. */
    it('should emit an empty selection when toggleAll clears everything', () => {
      initWithTwoRows();
      component.toggleAll();
      const emitted: string[][] = [];
      component.selectionChanged.subscribe((names) => emitted.push(names));

      component.toggleAll();

      expect(emitted).toEqual([[]]);
    });
  });

  // ---------------------------------------------------------------- PAGINATION (client-side, 10/page)
  describe('pagination', () => {
    /** Loads `count` rows so the slice window can be exercised past one page. */
    const initWithRows = (count: number) => {
      fileService.folderGet.and.returnValue(
        of(folder(Array.from({ length: count }, (_, i) => ({ oid: i + 1, name: `f${i + 1}.rpt` })))) as never
      );
      fixture.detectChanges();
    };

    const pageEvent = (page: number) =>
      new CustomEvent('paginate', { detail: { page, pageSize: 10 } }) as never;

    /** Verifies the page size is the required 10 and the first page is the default. */
    it('should page 10 rows at a time starting on page 1', () => {
      initWithRows(25);

      expect(component.pageSize()).toBe(10);
      expect(component.currentPage()).toBe(1);
      expect(component.pagedRows().length).toBe(10);
      expect(component.pagedRows()[0].name).toBe('f1.rpt');
      expect(component.totalCount()).toBe(25);
      expect(component.pageCount()).toBe(3);
    });

    /** Verifies paging is a slice over the already-fetched rows, not a re-fetch. */
    it('should move the slice window without calling the service again', () => {
      initWithRows(25);
      fileService.folderGet.calls.reset();

      component.onPageChange(pageEvent(2));

      expect(component.pagedRows()[0].name).toBe('f11.rpt');
      expect(component.pagedRows().length).toBe(10);
      expect(fileService.folderGet).not.toHaveBeenCalled();
    });

    /** Verifies the short last page renders only its remaining rows. */
    it('should render only the remaining rows on the last page', () => {
      initWithRows(25);
      component.onPageChange(pageEvent(3));

      expect(component.pagedRows().length).toBe(5);
      expect(component.pagedRows()[4].name).toBe('f25.rpt');
    });

    /** Verifies a new search restarts at page 1 — page 3 of the old result set means nothing. */
    it('should reset to page 1 on search and on search clear', () => {
      initWithRows(25);
      component.onPageChange(pageEvent(3));

      component.onSearch();
      expect(component.currentPage()).toBe(1);

      component.onPageChange(pageEvent(3));
      component.onSearchCleared();
      expect(component.currentPage()).toBe(1);
    });

    /**
     * Verifies the clamp: a delete that shortens the list must not leave the drawer sitting on a page
     * past the end, which would render an empty grid at a valid-looking page number.
     */
    it('should clamp the page when a reload returns fewer pages', () => {
      initWithRows(25);
      component.onPageChange(pageEvent(3));

      initWithRows(10);
      component.load();

      expect(component.currentPage()).toBe(1);
      expect(component.pagedRows().length).toBe(10);
    });

    /** Verifies a failed reload puts the drawer back on page 1 rather than an orphaned page. */
    it('should return to page 1 when the reload fails', () => {
      initWithRows(25);
      component.onPageChange(pageEvent(3));

      fileService.folderGet.and.returnValue(throwError(() => new Error('boom')) as never);
      component.load();

      expect(component.currentPage()).toBe(1);
      expect(component.pagedRows()).toEqual([]);
    });

    /** Verifies select-all is scoped to the visible page, so Export never picks up unseen rows. */
    it('should select only the visible page on select-all', () => {
      initWithRows(25);
      component.toggleAll();

      expect(component.selectedRows().length).toBe(10);
      expect(component.allSelected()).toBeTrue();
    });

    /** Verifies a selection survives paging — Export acts on every checked file, across pages. */
    it('should keep selections made on a previous page', () => {
      initWithRows(25);
      component.toggleAll();
      component.onPageChange(pageEvent(2));

      // Nothing on page 2 is ticked, but page 1's ten rows are still selected.
      expect(component.allSelected()).toBeFalse();
      expect(component.selectedRows().length).toBe(10);

      component.toggleAll();
      expect(component.selectedRows().length).toBe(20);
    });
  });

  // ---------------------------------------------------------------- IMPORT
  describe('import', () => {
    const chooseFile = (name = 'new.rpt') => {
      const input = document.createElement('input');
      const file = new File(['x'], name);
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      component.onFileChosen({ target: input } as unknown as Event);
      return input;
    };

    /** Verifies the first call of the two-phase protocol goes out with replace=false. */
    it('should import with replace=false on the first attempt', () => {
      fileService.fileImport.and.returnValue(of({ OID: 7 }) as never);
      fixture.detectChanges();
      chooseFile();

      expect(fileService.fileImport).toHaveBeenCalledWith(jasmine.any(File), 'new.rpt', false);
    });

    /** Verifies the native input is reset so re-picking the same file fires `change` again. */
    it('should clear the file input after a pick', () => {
      fileService.fileImport.and.returnValue(of({ OID: 7 }) as never);
      fixture.detectChanges();
      const input = chooseFile();

      expect(input.value).toBe('');
    });

    /** Verifies the no-file guard returns early. */
    it('should do nothing when no file was chosen', () => {
      const input = document.createElement('input');
      Object.defineProperty(input, 'files', { value: [], configurable: true });
      component.onFileChosen({ target: input } as unknown as Event);

      expect(fileService.fileImport).not.toHaveBeenCalled();
    });

    /** Verifies a successful import toasts and refreshes the listing. */
    it('should toast success and reload after an import that returns an OID', () => {
      fileService.fileImport.and.returnValue(of({ OID: 7 }) as never);
      fixture.detectChanges();
      fileService.folderGet.calls.reset();
      chooseFile();

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Imported successfully',
        'new.rpt imported.',
        'success'
      );
      expect(fileService.folderGet).toHaveBeenCalled();
    });

    /**
     * Verifies the OID-is-the-success-signal contract: `CrystalReportFileImportResult` carries no
     * `Succeeded` flag, so a missing OID is a refusal and the server's own wording is surfaced.
     */
    it('should treat a missing OID as a refusal and surface the server message', () => {
      fileService.fileImport.and.returnValue(of({ Message: 'File exceeds 25 MB.' }) as never);
      fixture.detectChanges();
      chooseFile();

      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to import the file',
        'File exceeds 25 MB.'
      );
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    /** Verifies the `?? 'Please try again.'` fallback when the refusal carries no message. */
    it('should fall back to a generic message when the refusal carries none', () => {
      fileService.fileImport.and.returnValue(of({}) as never);
      fixture.detectChanges();
      chooseFile();

      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to import the file',
        'Please try again.'
      );
    });

    /** Verifies the transport-error arm. */
    it('should toast and clear busy when the import request fails', () => {
      fileService.fileImport.and.returnValue(throwError(() => new Error('500')) as never);
      fixture.detectChanges();
      chooseFile();

      expect(component.isBusy()).toBeFalse();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to import the file',
        'Please try again.'
      );
    });

    /**
     * Verifies phase two of the `FileManagerReplace` protocol: an AlreadyExists result opens the
     * confirm, and answering Replace re-imports with replace=true.
     */
    it('should confirm and re-import with replace=true when the file already exists', () => {
      fileService.fileImport.and.returnValue(
        of({ AlreadyExists: true, ExistingFile: { Name: 'NEW.RPT' } }) as never
      );
      const onHidden = showModalReturning('Replace');
      fixture.detectChanges();
      chooseFile();

      expect(modalService.show).toHaveBeenCalled();
      // The confirm names the file the SERVER found, which can differ in case from the pick.
      const opts = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(opts.initialState.message).toContain('NEW.RPT');

      fileService.fileImport.calls.reset();
      fileService.fileImport.and.returnValue(of({ OID: 9 }) as never);
      onHidden.next(null);

      expect(fileService.fileImport).toHaveBeenCalledWith(jasmine.any(File), 'new.rpt', true);
    });

    /** Verifies the CF-008 sentinel rule: any non-affirmative value must not overwrite the file. */
    it('should NOT re-import when the replace confirm is cancelled', () => {
      fileService.fileImport.and.returnValue(
        of({ AlreadyExists: true, ExistingFile: { Name: 'new.rpt' } }) as never
      );
      const onHidden = showModalReturning('Cancel');
      fixture.detectChanges();
      chooseFile();

      fileService.fileImport.calls.reset();
      onHidden.next(null);

      expect(fileService.fileImport).not.toHaveBeenCalled();
    });

    /** Verifies the `ExistingFile?.Name ?? originalFileName` fallback. */
    it('should fall back to the picked name when the server names no existing file', () => {
      fileService.fileImport.and.returnValue(of({ AlreadyExists: true }) as never);
      showModalReturning('Cancel');
      fixture.detectChanges();
      chooseFile();

      const opts = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(opts.initialState.message).toContain('new.rpt');
    });

    /**
     * Verifies the `!replace` half of the AlreadyExists guard: on the second (replace=true) pass an
     * AlreadyExists result must NOT re-open the confirm, or the drawer would loop.
     */
    it('should not re-confirm when AlreadyExists comes back on the replace pass', () => {
      fileService.fileImport.and.returnValue(
        of({ AlreadyExists: true, ExistingFile: { Name: 'new.rpt' } }) as never
      );
      const onHidden = showModalReturning('Replace');
      fixture.detectChanges();
      chooseFile();

      modalService.show.calls.reset();
      onHidden.next(null);

      expect(modalService.show).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------- EXPORT
  describe('export', () => {
    let saveAsSpy: jasmine.Spy;

    beforeEach(() => {
      saveAsSpy = spyOn(fileSaver, 'saveAs');
    });

    /** Verifies the blob is passed straight to saveAs under the row name (no base64 decode step). */
    it('should pass the blob directly to saveAs under the row name', () => {
      const blob = new Blob(['hello'], { type: 'application/octet-stream' });
      fileService.fileGet.and.returnValue(of(blob) as never);
      initWithTwoRows();

      component.exportOne(component.rows()[0]);

      expect(fileService.fileGet).toHaveBeenCalledWith('a.rpt');
      expect(saveAsSpy).toHaveBeenCalledWith(blob, 'a.rpt');
    });

    /** Verifies the empty-blob path toasts instead of saving a zero-byte file. */
    it('should toast and not save when the server returns an empty blob', () => {
      fileService.fileGet.and.returnValue(of(new Blob([])) as never);
      initWithTwoRows();

      component.exportOne(component.rows()[0]);

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to export a.rpt',
        'The server returned no file content.'
      );
    });

    /** Verifies the transport-error arm. */
    it('should toast when the download request fails', () => {
      fileService.fileGet.and.returnValue(throwError(() => new Error('500')) as never);
      initWithTwoRows();

      component.exportOne(component.rows()[0]);

      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to export a.rpt',
        'Please try again.'
      );
    });

    /** Verifies the multi-select export legacy allows — one fetch per ticked row. */
    it('should export every selected row', () => {
      fileService.fileGet.and.returnValue(of(new Blob(['h'])) as never);
      initWithTwoRows();
      component.toggleAll();

      component.onExport();

      expect(fileService.fileGet).toHaveBeenCalledTimes(2);
    });

    /** Verifies the no-selection guard returns early — Export is disabled until >=1 file is ticked. */
    it('should do nothing when nothing is selected', () => {
      initWithTwoRows();
      component.onExport();

      expect(fileService.fileGet).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------- ROW MENU DISPATCH
  describe('onRowMenu', () => {
    /** Verifies `Open` shares the export path — a browser cannot launch a desktop Crystal install. */
    it('should route open to the export path', () => {
      fileService.fileGet.and.returnValue(of(new Blob(['h'])) as never);
      initWithTwoRows();

      component.onRowMenu({ detail: 'open' }, component.rows()[0]);

      expect(fileService.fileGet).toHaveBeenCalledWith('a.rpt');
    });

    /** Verifies rename runs the referenced guard first. */
    it('should route rename through the referenced-file guard', () => {
      initWithTwoRows();
      component.onRowMenu({ detail: 'rename' }, component.rows()[0]);

      expect(fileService.isReferenced).toHaveBeenCalledWith('a.rpt');
      expect(modalService.show).toHaveBeenCalled();
    });

    /** Verifies delete runs the referenced guard first. */
    it('should route delete through the referenced-file guard', () => {
      showModalReturning('No');
      initWithTwoRows();
      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      expect(fileService.isReferenced).toHaveBeenCalledWith('a.rpt');
    });

    /** Verifies an unrecognised menu key does nothing at all. */
    it('should ignore an unknown menu key', () => {
      initWithTwoRows();
      component.onRowMenu({ detail: 'something-else' }, component.rows()[0]);

      expect(fileService.isReferenced).not.toHaveBeenCalled();
      expect(fileService.fileGet).not.toHaveBeenCalled();
    });

    /** Verifies the `?.detail` guard on a menu event with no detail. */
    it('should ignore an event with no detail', () => {
      initWithTwoRows();
      component.onRowMenu({} as CustomEvent<string>, component.rows()[0]);

      expect(fileService.isReferenced).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------- RENAME (modal)
  describe('rename', () => {
    /** Stands in for the Rename File dialog: the test emits what the user would Confirm. */
    const showRenameModal = () => {
      const confirmed = new Subject<string>();
      modalService.show.and.returnValue({ content: { confirmed }, onHidden: new Subject() } as never);
      return confirmed;
    };

    /** Verifies the guard refuses a referenced file and never opens the dialog. */
    it('should refuse to rename a file a definition references', () => {
      fileService.isReferenced.and.returnValue(of(true) as never);
      initWithTwoRows();

      component.onRowMenu({ detail: 'rename' }, component.rows()[0]);

      expect(modalService.show).not.toHaveBeenCalled();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to rename a.rpt',
        'This file is referenced by a User Report Definition.'
      );
    });

    /** Verifies the dialog opens seeded with the row's current name. */
    it('should open the Rename File dialog seeded with the current name', () => {
      showRenameModal();
      initWithTwoRows();

      component.onRowMenu({ detail: 'rename' }, component.rows()[0]);

      expect(modalService.show).toHaveBeenCalled();
      const options = modalService.show.calls.mostRecent().args[1] as {
        initialState: { modalData: { currentName: string } };
        class: string;
      };
      expect(options.initialState.modalData.currentName).toBe('a.rpt');
      // AB#1807573 — centred, and the class `modal.scss` right-sizes the dialog by.
      expect(options.class).toBe('modal-dialog-centered rename-file-dialog');
    });

    /** Verifies dismissing the dialog (Cancel / X) never reaches the server. */
    it('should not rename when the dialog is dismissed without confirming', () => {
      const confirmed = showRenameModal();
      initWithTwoRows();

      component.onRowMenu({ detail: 'rename' }, component.rows()[0]);
      confirmed.complete();

      expect(fileService.fileRename).not.toHaveBeenCalled();
    });

    /**
     * Verifies the confirmed value sends OID, the CURRENT name and the new name — the current name is what
     * the server's referenced guard tests, so it cannot be dropped.
     */
    it('should commit with the oid, the current name and the trimmed new name', () => {
      fileService.fileRename.and.returnValue(of({ Succeeded: true }) as never);
      const confirmed = showRenameModal();
      initWithTwoRows();

      component.onRowMenu({ detail: 'rename' }, component.rows()[0]);
      confirmed.next('  renamed.rpt  ');

      expect(fileService.fileRename).toHaveBeenCalledWith(1, 'a.rpt', 'renamed.rpt');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Renamed successfully',
        'a.rpt renamed to renamed.rpt.',
        'success'
      );
    });

    /** Verifies a successful rename refreshes the listing. */
    it('should reload the listing after a successful rename', () => {
      fileService.fileRename.and.returnValue(of({ Succeeded: true }) as never);
      initWithTwoRows();
      fileService.folderGet.calls.reset();

      component.commitRename(component.rows()[0], 'renamed.rpt');

      expect(fileService.folderGet).toHaveBeenCalled();
    });

    /** Verifies an empty new name is treated as a cancel, not as a rename to "". */
    it('should treat an empty new name as a cancel', () => {
      initWithTwoRows();

      component.commitRename(component.rows()[0], '   ');

      expect(fileService.fileRename).not.toHaveBeenCalled();
    });

    /** Verifies the `?? ''` guard when the confirmed value is missing entirely. */
    it('should treat a null new name as a cancel', () => {
      initWithTwoRows();

      component.commitRename(component.rows()[0], null as unknown as string);

      expect(fileService.fileRename).not.toHaveBeenCalled();
    });

    /** Verifies an unchanged name is a cancel — no pointless server round trip. */
    it('should treat an unchanged name as a cancel', () => {
      initWithTwoRows();

      component.commitRename(component.rows()[0], 'a.rpt');

      expect(fileService.fileRename).not.toHaveBeenCalled();
    });

    /** Verifies Succeeded:false is a normal outcome surfaced with the server's reason. */
    it('should surface the server reason when the rename is refused', () => {
      fileService.fileRename.and.returnValue(
        of({ Succeeded: false, Message: 'That name is already taken.' }) as never
      );
      initWithTwoRows();

      component.commitRename(component.rows()[0], 'taken.rpt');

      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to rename a.rpt',
        'That name is already taken.'
      );
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    /** Verifies the `?? 'Please try again.'` fallback on a refusal with no message. */
    it('should fall back to a generic message when the refusal carries none', () => {
      fileService.fileRename.and.returnValue(of({ Succeeded: false }) as never);
      initWithTwoRows();

      component.commitRename(component.rows()[0], 'x.rpt');

      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to rename a.rpt',
        'Please try again.'
      );
    });

    /** Verifies the transport-error arm clears busy. */
    it('should toast and clear busy when the rename request fails', () => {
      fileService.fileRename.and.returnValue(throwError(() => new Error('500')) as never);
      initWithTwoRows();

      component.commitRename(component.rows()[0], 'x.rpt');

      expect(component.isBusy()).toBeFalse();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to rename a.rpt',
        'Please try again.'
      );
    });
  });

  // ---------------------------------------------------------------- DELETE
  describe('delete', () => {
    /** Verifies the guard refuses a referenced file and never opens the confirm. */
    it('should refuse to delete a file a definition references', () => {
      fileService.isReferenced.and.returnValue(of(true) as never);
      initWithTwoRows();

      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      expect(modalService.show).not.toHaveBeenCalled();
      expect(fileService.fileDelete).not.toHaveBeenCalled();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to delete a.rpt',
        'This file is referenced by a User Report Definition.'
      );
    });

    /** Verifies the confirm uses legacy's own wording and offers No before Delete. */
    it('should confirm with the legacy wording and No as the first button', () => {
      showModalReturning('No');
      initWithTwoRows();

      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      const opts = modalService.show.calls.mostRecent().args[1] as {
        initialState: { message: string; responseButtons: Array<{ value: string }> };
      };
      expect(opts.initialState.message).toBe('a.rpt will be deleted.');
      expect(opts.initialState.responseButtons.map((b) => b.value)).toEqual(['No', 'Delete']);
    });

    /** Verifies the affirmative path deletes, toasts and reloads. */
    it('should delete, toast and reload when the confirm is accepted', () => {
      fileService.fileDelete.and.returnValue(of(true) as never);
      const onHidden = showModalReturning('Delete');
      initWithTwoRows();
      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);
      fileService.folderGet.calls.reset();

      onHidden.next(null);

      expect(fileService.fileDelete).toHaveBeenCalledWith(1, 'a.rpt');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Deleted successfully',
        'a.rpt deleted.',
        'success'
      );
      expect(fileService.folderGet).toHaveBeenCalled();
    });

    /** Verifies CF-008: `No` is the default and must not delete. */
    it('should NOT delete when the confirm is declined', () => {
      const onHidden = showModalReturning('No');
      initWithTwoRows();
      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      onHidden.next(null);

      expect(fileService.fileDelete).not.toHaveBeenCalled();
    });

    /** Verifies CF-008's other half: an empty sentinel value must not be read as consent. */
    it('should NOT delete when the modal reports no value', () => {
      const onHidden = showModalReturning(undefined);
      initWithTwoRows();
      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      onHidden.next(null);

      expect(fileService.fileDelete).not.toHaveBeenCalled();
    });

    /** Verifies a server refusal (deleted=false) is surfaced rather than reported as success. */
    it('should toast when the server refuses the delete', () => {
      fileService.fileDelete.and.returnValue(of(false) as never);
      const onHidden = showModalReturning('Delete');
      initWithTwoRows();
      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      onHidden.next(null);

      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to delete a.rpt',
        'The server refused the delete.'
      );
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    /** Verifies the transport-error arm clears busy. */
    it('should toast and clear busy when the delete request fails', () => {
      fileService.fileDelete.and.returnValue(throwError(() => new Error('500')) as never);
      const onHidden = showModalReturning('Delete');
      initWithTwoRows();
      component.onRowMenu({ detail: 'delete' }, component.rows()[0]);

      onHidden.next(null);

      expect(component.isBusy()).toBeFalse();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to delete a.rpt',
        'Please try again.'
      );
    });
  });

  // ---------------------------------------------------------------- CLOSE
  describe('onClose', () => {
    /** Verifies the close output fires — the host re-primes the Crystal lookup set on it (3.12). */
    it('should emit closed so the host can re-prime the Crystal lookup', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);

      component.onClose();

      expect(spy).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------- KEBAB PORTAL
  describe('kebab portal', () => {
    /** Builds the sympl-quick-menu > sympl-contextual-menu shape the portal helpers walk. */
    const buildMenu = () => {
      const host = document.createElement('sympl-quick-menu');
      const menu = document.createElement('sympl-contextual-menu');
      const trigger = document.createElement('button');
      host.appendChild(menu);
      host.appendChild(trigger);
      document.body.appendChild(host);
      return { host, menu, trigger };
    };

    /**
     * Verifies the menu is re-parented to body and `directionalHint` is set as a PROPERTY — Stencil
     * reflects the attribute only at load, and sympl-quick-menu does not forward it.
     */
    it('should move the menu to body and set directionalHint as a property', () => {
      const { host, menu, trigger } = buildMenu();

      component.portalMenu({ target: trigger } as unknown as Event);

      expect(menu.parentElement).toBe(document.body);
      expect((menu as unknown as { directionalHint: string }).directionalHint).toBe('bottom-end');

      component.unportalMenu({ target: trigger } as unknown as Event);
      host.remove();
    });

    /** Verifies opening a second kebab returns the first menu rather than leaking it on body. */
    it('should return the previously portalled menu before portalling another', () => {
      const first = buildMenu();
      const second = buildMenu();

      component.portalMenu({ target: first.trigger } as unknown as Event);
      component.portalMenu({ target: second.trigger } as unknown as Event);

      expect(first.menu.parentElement).toBe(first.host);
      expect(second.menu.parentElement).toBe(document.body);

      component.unportalMenu({ target: second.trigger } as unknown as Event);
      first.host.remove();
      second.host.remove();
    });

    /** Verifies unportal puts the menu back inside its host. */
    it('should return the menu to its host on unportal', () => {
      const { host, menu, trigger } = buildMenu();
      component.portalMenu({ target: trigger } as unknown as Event);

      component.unportalMenu({ target: trigger } as unknown as Event);

      expect(menu.parentElement).toBe(host);
      host.remove();
    });

    /**
     * Verifies the recorded-host fallback. Once on body the menu is no longer a descendant of its host,
     * so `closest(...)` returns null and the recorded host is the only way back.
     */
    it('should fall back to the recorded host when closest finds nothing', () => {
      const { host, menu, trigger } = buildMenu();
      component.portalMenu({ target: trigger } as unknown as Event);

      component.unportalMenu({ target: document.createElement('div') } as unknown as Event);

      expect(menu.parentElement).toBe(host);
      host.remove();
    });

    /** Verifies unportal is a no-op when nothing was portalled. */
    it('should do nothing on unportal when no menu is portalled', () => {
      expect(() => component.unportalMenu({ target: null } as unknown as Event)).not.toThrow();
    });

    /** Verifies a trigger outside a quick-menu portals nothing. */
    it('should portal nothing when the event target is not inside a quick menu', () => {
      const loose = document.createElement('button');
      document.body.appendChild(loose);

      expect(() => component.portalMenu({ target: loose } as unknown as Event)).not.toThrow();
      loose.remove();
    });

    /** Verifies teardown returns a still-portalled menu, so destroying the drawer leaves nothing on body. */
    it('should return a portalled menu to its host on destroy', () => {
      const { host, menu, trigger } = buildMenu();
      component.portalMenu({ target: trigger } as unknown as Event);

      fixture.destroy();

      expect(menu.parentElement).toBe(host);
      host.remove();
    });
  });
});
