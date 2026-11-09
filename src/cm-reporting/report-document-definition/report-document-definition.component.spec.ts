/// <reference types="jasmine" />
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { EventEmitter, NO_ERRORS_SCHEMA, signal, WritableSignal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import * as fileSaver from 'file-saver';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportDocumentRow, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { ReportDocumentDefinitionComponent } from './report-document-definition.component';
import { ReportDocumentListComponent } from './report-document-list/report-document-list.component';
import {
  ImportReportDocumentComponent,
  ImportReportDocumentOutcome,
} from './import-report-document/import-report-document.component';
import {
  DuplicateReportDocumentComponent,
  DuplicateReportDocumentOutcome,
} from './duplicate-report-document/duplicate-report-document.component';
import { PasswordEntryModalComponent } from '../document-definition-editor/components/password-entry-modal/password-entry-modal.component';

describe('ReportDocumentDefinitionComponent', () => {
  let component: ReportDocumentDefinitionComponent;
  let fixture: ComponentFixture<ReportDocumentDefinitionComponent>;
  /* eslint-disable @typescript-eslint/no-explicit-any */
  let mockOpenitemsService: any;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockReportingService: jasmine.SpyObj<ReportingService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockMenuService: jasmine.SpyObj<MenuService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;

  const rows = [
    { oid: 1, name: 'Zebra report', reportType: 'ReporTrack Report' as const, tracer: '', lastModified: '' },
    { oid: 2, name: 'Alpha document', reportType: 'ReporTrack Document' as const, tracer: '', lastModified: '' },
    { oid: 3, name: 'Beta report', reportType: 'ReporTrack Report' as const, tracer: '', lastModified: '' },
  ];

  beforeEach(async () => {
    mockOpenitemsService = {
      pillCloseEvent: new Subject<any>(),
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{ Name: 'Home', Route: '/home' }]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      selectItem: jasmine.createSpy('selectItem'),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      markTraversal: jasmine.createSpy('markTraversal'),
      accessArray: [],
    };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'isReportDocumentListStale',
      'clearReportDocumentListStale',
      'loadReportDocumentListProgressive',
      'primeReportDocumentLookups',
      'reportDocumentHasAssociatedView',
      'deleteReportDocument',
      'exportReportDocument',
      'getDocumentDefinition',
      'getDocumentBody',
      'openEncryptedDocumentBody',
    ]);
    (mockReportingService as unknown as { reportDocumentListDirty: WritableSignal<boolean> }).reportDocumentListDirty = signal(false);
    // The complete (non-partial) emission — the default for every test that is not about the
    // progressive load itself. See the 'progressive load' describe for the two-emission case.
    mockReportingService.loadReportDocumentListProgressive.and.returnValue(of({ rows, partial: false }));
    mockReportingService.reportDocumentHasAssociatedView.and.returnValue(of(false));
    mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: true, Message: '' }));
    // AB#1794499 default: a plain, unprotected, unencrypted document — the common case, so every existing
    // Duplicate/Delete test on a document row still proceeds straight through with no password prompt.
    // See the dedicated 'protected/encrypted document guard' describe for the gated cases.
    mockReportingService.getDocumentDefinition.and.returnValue(
      of({ Document: { Report: { Name: 'Alpha document', IsProtected: false, ReportStyle: 2 } }, ConcurrencyToken: '' })
    );
    mockReportingService.getDocumentBody.and.returnValue(of({ Exists: true, DocxBase64: 'QUJD', IsEncrypted: false }));
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
    ]);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockMenuService = jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(123));

    await TestBed.configureTestingModule({
      imports: [ReportDocumentDefinitionComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: Router, useValue: mockRouter },
        { provide: HelpService, useValue: mockHelpService },
        { provide: ReportingService, useValue: mockReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: MenuService, useValue: mockMenuService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { FunctionCode: 'RPTRK' } } } },
        // `OpenComponent` takes BsModalService as a constructor parameter, but unlike 17.1's host this
        // component does NOT import CmCoreModule (whose `ModalModule.forRoot()` supplies the real service),
        // so nothing provides it and the real one resolves to NG0200. Stubbed — the delete confirm dialog
        // uses it directly now, so tests drive it via `mockModalService.show`.
        { provide: BsModalService, useValue: mockModalService },
      ],
    })
      .overrideComponent(ReportDocumentDefinitionComponent, {
        // The grid child's constructor effect echoes its (possibly not-yet-bound) initialPage back through
        // viewStateChanged on first render, which would clobber a restored listPage — stripped so this spec
        // only ever sees the host's own signals.
        remove: { imports: [ReportDocumentListComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ReportDocumentDefinitionComponent);
    component = fixture.componentInstance;
    (component as any).sessionStorage = {
      setItem: () => {},
      removeItem: () => {},
      getItemAsValue: () => null,
      getItemAsString: () => null,
    };
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('function code', () => {
    it('should default to RPTRK when the route carries no FunctionCode', () => {
      (component as any).route.snapshot.params.FunctionCode = undefined;
      fixture.detectChanges();
      expect(component.functionCode()).toBe('RPTRK');
    });
  });

  // CF-030 — BOTH clears, not one. A System-level screen has no patient and no non-patient context, and a
  // stale value in either leaves the next patient-scoped screen showing the wrong header.
  describe('CF-030 patient context', () => {
    it('should clear BOTH patient and non-patient context on init', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(mockPatientService.clearNonPatient).toHaveBeenCalled();
    });
  });

  // CF-005 — the footer only EMITS pill-close; nothing happens unless this component subscribes.
  describe('CF-005 pill close', () => {
    it('should tear down the pill and navigate away when its own pill emits close', () => {
      fixture.detectChanges();
      mockOpenitemsService.pillCloseEvent.next({ id: component.footerItemIndex });
      expect(mockOpenitemsService.removeItem).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should ignore a close event for a DIFFERENT pill', () => {
      fixture.detectChanges();
      mockRouter.navigate.calls.reset();
      mockOpenitemsService.pillCloseEvent.next({ id: component.footerItemIndex + 99 });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('pill restore', () => {
    it('should restore search, filter, and list view state from a found pill', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(5);
      (component as any).sessionStorage.getItemAsValue = () => ({
        searchTerm: 'restored',
        typeFilter: 'DOCUMENT',
        pageNumber: 4,
        sortField: 'reportType',
        sortOrder: -1,
      });

      fixture.detectChanges();

      expect(component.searchTerm()).toBe('restored');
      expect(component.typeFilter()).toBe('DOCUMENT');
      expect(component.restoredPage()).toBe(4);
      expect(component.restoredSortField()).toBe('reportType');
      expect(component.restoredSortOrder()).toBe(-1);
    });

    /** A found pill with nothing stored yet (its first open) must not crash and must keep the defaults. */
    it('should leave the defaults alone when a found pill has no stored data', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(5);
      (component as any).sessionStorage.getItemAsValue = () => null;

      fixture.detectChanges();

      expect(component.searchTerm()).toBe('');
      // Lands on REPORT, not ALL — the Report lookup alone is enough to paint the landing (SUP).
      expect(component.typeFilter()).toBe('REPORT');
      expect(component.restoredPage()).toBe(1);
    });
  });

  describe('load states (D-17)', () => {
    it('should route the list through loadReportDocumentListProgressive, which primes before either lookup', () => {
      fixture.detectChanges();
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalledTimes(1);
      expect(component.rows().length).toBe(3);
      expect(component.loadFailed()).toBeFalse();
      expect(component.loading()).toBeFalse();
    });

    it('should surface a failed prime as load-FAILED with no rows, never as an empty list', () => {
      mockReportingService.loadReportDocumentListProgressive.and.returnValue(throwError(() => new Error('401')));
      fixture.detectChanges();
      expect(component.loadFailed()).toBeTrue();
      expect(component.rows().length).toBe(0);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should report a successful empty read as NOT failed', () => {
      mockReportingService.loadReportDocumentListProgressive.and.returnValue(of({ rows: [], partial: false }));
      fixture.detectChanges();
      expect(component.loadFailed()).toBeFalse();
      expect(component.rows().length).toBe(0);
      // A genuinely empty read must read as "No results found.", not as still-loading.
      expect(component.listLoading()).toBeFalse();
    });

    /** A nullish (not just empty-array) response must not leave `rows()` as anything but an array. */
    it('should fall back to an empty array on a nullish successful response', () => {
      mockReportingService.loadReportDocumentListProgressive.and.returnValue(of(null as any));
      fixture.detectChanges();
      expect(component.loadFailed()).toBeFalse();
      expect(component.rows()).toEqual([]);
      // Nothing to wait for either — a nullish emission must not strand the grid on "Loading…".
      expect(component.listLoading()).toBeFalse();
    });

    /**
     * Pill re-entry with cached rows and nothing flagged dirty must not refetch — refetching on every pill
     * switch regardless of whether anything changed defeats the point of caching `rows` at all.
     */
    it('does not refetch on pill re-entry when rows are cached and nothing was flagged dirty', () => {
      fixture.detectChanges(); // Initial load: 3 rows, call #1.
      expect(component.rows().length).toBe(3);
      mockReportingService.loadReportDocumentListProgressive.calls.reset();

      component.ngOnInit(); // Simulated pill re-entry — rows() is already populated.

      expect(mockReportingService.loadReportDocumentListProgressive).not.toHaveBeenCalled();
      expect(component.rows().length).toBe(3);
    });

    /**
     * An editor pill flagging `reportDocumentListDirty` (after a save/rename/delete) must force a refetch on
     * the next re-entry, and consume the flag so it doesn't force another refetch on the entry after that.
     */
    it('force-refetches on pill re-entry when reportDocumentListDirty is set, then clears it', () => {
      fixture.detectChanges(); // Initial load: 3 rows, call #1.
      mockReportingService.loadReportDocumentListProgressive.calls.reset();
      mockReportingService.reportDocumentListDirty.set(true);

      component.ngOnInit();

      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalledTimes(1);
      expect(mockReportingService.reportDocumentListDirty()).toBeFalse();

      mockReportingService.loadReportDocumentListProgressive.calls.reset();
      component.ngOnInit(); // Flag was consumed — a further re-entry must not refetch again.
      expect(mockReportingService.loadReportDocumentListProgressive).not.toHaveBeenCalled();
    });
  });

  /**
   * The Report rows are painted on the FIRST emission, before the Document lookup has even been issued
   * (`loadReportDocumentListProgressive`), so there is a window in which `rows()` is deliberately
   * incomplete. Everything that treats "rows are in" as "the refresh is finished" has to wait for
   * completion instead — these are the three ways that went wrong.
   */
  describe('progressive load (SUP: perceived load time)', () => {
    let stream: Subject<any>;
    /** The first emission: the two REPORT rows of the `rows` fixture, no documents yet. */
    const partialChunk = { rows: [rows[0], rows[2]], partial: true };
    const completeChunk = { rows, partial: false };

    beforeEach(() => {
      stream = new Subject<any>();
      mockReportingService.loadReportDocumentListProgressive.and.returnValue(stream);
      fixture.detectChanges();
    });

    it('should paint the Report rows on the first emission, without waiting for the Documents', () => {
      stream.next(partialChunk);
      expect(component.rows()).toEqual(partialChunk.rows);
      expect(component.loading()).toBeFalse();
      expect(component.listLoading()).toBeFalse();
      expect(component.filteredRows().length).toBe(2);
    });

    /** D-17 again — a chip with nothing to show YET must not claim "No results found." */
    it('should still read as loading for a chip whose rows have not arrived yet', () => {
      stream.next(partialChunk);
      component.onFilterChange('DOCUMENT');
      expect(component.filteredRows().length).toBe(0);
      expect(component.listLoading()).toBeTrue();

      stream.next(completeChunk);

      expect(component.filteredRows().length).toBe(1);
      expect(component.listLoading()).toBeFalse();
    });

    /**
     * A re-open restores `cachedRows` and then SKIPS the fetch, so caching the Report-only set would
     * strand the pill with every document permanently missing.
     */
    it('should never cache the partial set as if it were the whole list', () => {
      stream.next(partialChunk);
      expect((component as any).getDataToStore().cachedRows).toBeUndefined();

      stream.next(completeChunk);

      expect((component as any).getDataToStore().cachedRows).toEqual(rows);
    });

    it('should honour the editor-write flag only once the full union has landed', () => {
      stream.next(partialChunk);
      expect(mockReportingService.clearReportDocumentListStale).not.toHaveBeenCalled();

      stream.next(completeChunk);

      expect(mockReportingService.clearReportDocumentListStale).toHaveBeenCalledTimes(1);
    });

    /** Or the failure copy would sit behind "Loading…" for good. */
    it('should stop reading as loading when the load fails', () => {
      stream.error(new Error('401'));
      expect(component.loadFailed()).toBeTrue();
      expect(component.listLoading()).toBeFalse();
    });

    /**
     * `takeUntilDestroyed` completes the stream when the component goes away, so anything keyed off
     * `complete` would run on a CANCELLED load and bank the Report-only set as the whole list. Navigating
     * away mid-load must leave no trace: no late write, and no "list is fresh" claim.
     */
    it('should not bank the partial set when the pill is torn down mid-load', fakeAsync(() => {
      const setItem = jasmine.createSpy('setItem');
      (component as any).sessionStorage.setItem = setItem;
      stream.next(partialChunk); // Report rows in; Documents still in flight.

      fixture.destroy();
      const callsAtTeardown = setItem.calls.count();
      tick(0);

      expect(setItem.calls.count()).toBe(callsAtTeardown);
      expect(mockReportingService.clearReportDocumentListStale).not.toHaveBeenCalled();
    }));
  });

  describe('the single filter predicate', () => {
    beforeEach(() => fixture.detectChanges());

    it('should keep the result count and the grid row set in agreement', fakeAsync(() => {
      expect(component.resultCount()).toBe(component.filteredRows().length);
      component.onSearchChange('report');
      tick(200); // `onSearchChange` debounces the term the filter reads — see report-document-definition.component.ts.
      expect(component.resultCount()).toBe(component.filteredRows().length);
      expect(component.filteredRows().length).toBe(2);
    }));

    it('should filter by name only, not by type text', fakeAsync(() => {
      // The landing now defaults to the REPORT chip — switch to ALL so this test proves name-only
      // matching across every type, not just the default chip's own narrowing.
      component.onFilterChange('ALL');
      component.onSearchChange('document');
      tick(200);
      // Matches the NAME "Alpha document" only — not the two rows whose TYPE contains "Document".
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Alpha document']);
    }));

    it('should filter on the REPORT chip', () => {
      component.onFilterChange('REPORT');
      expect(component.filteredRows().every((r) => r.reportType === 'ReporTrack Report')).toBeTrue();
      expect(component.filteredRows().length).toBe(2);
    });

    it('should filter on the DOCUMENT chip', () => {
      component.onFilterChange('DOCUMENT');
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Alpha document']);
    });

    it('should combine the search term and the chip', fakeAsync(() => {
      component.onFilterChange('REPORT');
      component.onSearchChange('beta');
      tick(200);
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Beta report']);
      expect(component.resultCountLabel()).toBe('1 result');
    }));

    it('should clear the term on the search box clear event', () => {
      // ALL, not the landing's default REPORT chip — this test is about the search term, not the chip.
      component.onFilterChange('ALL');
      component.onSearchChange('beta');
      component.onSearchCleared();
      expect(component.searchTerm()).toBe('');
      expect(component.filteredRows().length).toBe(3);
    });

    it('should read the term from a CustomEvent.detail', () => {
      component.onSearchChange(new CustomEvent('symplvalue', { detail: 'zebra' }));
      expect(component.searchTerm()).toBe('zebra');
    });

    it('should read the term from a native input event target', () => {
      const input = document.createElement('input');
      input.value = 'alpha';
      component.onSearchChange({ target: input } as unknown as Event);
      expect(component.searchTerm()).toBe('alpha');
    });

    /** None of the three shapes (string / CustomEvent.detail / Event.target) — falls through to ''. */
    it('should fall through to an empty term for an event matching none of the known shapes', () => {
      component.onSearchChange('zebra');
      component.onSearchChange({} as unknown as Event);
      expect(component.searchTerm()).toBe('');
    });

    it('should report a plural result count', () => {
      // ALL, not the landing's default REPORT chip — this counts the whole fetched set.
      component.onFilterChange('ALL');
      expect(component.resultCountLabel()).toBe('3 results');
    });

    it('should persist state on Enter (search already applies live)', () => {
      component.onSearch();
      expect(component.searchTerm()).toBe('');
    });
  });

  // Every affordance resolves the TARGET's code, never RPTRK (CF-026), and absence HIDES it.
  describe('CF-026 per-code affordance gating', () => {
    it('should hide every gated affordance when no code is held', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();
      expect(component.canOpenFileStructureExplorer()).toBeFalse();
      expect(component.canOpenDefinition()).toBeFalse();
      expect(component.canDuplicate()).toBeFalse();
      expect(component.canExport()).toBeFalse();
      expect(component.canDelete()).toBeFalse();
      expect(component.canImport()).toBeFalse();
    });

    it('should resolve each affordance against the code that governs it, never RPD', () => {
      fixture.detectChanges();
      const codes = mockAuthService.hasFunctionOrWorklistFunctionSecurity.calls
        .allArgs()
        .map((args) => args[0]);
      expect(codes).not.toContain('RPD');
      expect(codes).toEqual(['FSE', 'RPTRK', 'RTKI', 'RTKE', 'RTKD', 'SQLVM']);
    });

    it('should show Open/Duplicate for a holder of RPTRK alone, and nothing else', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => code === 'RPTRK');
      fixture.detectChanges();
      expect(component.canOpenDefinition()).toBeTrue();
      expect(component.canDuplicate()).toBeTrue();
      expect(component.canDelete()).toBeFalse();
      expect(component.canImport()).toBeFalse();
    });

    it('should not show Open/Duplicate to a holder of RPD alone', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => code === 'RPD');
      fixture.detectChanges();
      expect(component.canOpenDefinition()).toBeFalse();
      expect(component.canDuplicate()).toBeFalse();
    });
  });

  describe('cross-connections (CF-026)', () => {
    beforeEach(() => fixture.detectChanges());

    it('should traverse to File Structure Explorer with the TARGET code FSE', () => {
      component.openFileStructureExplorer();
      expect(mockOpenitemsService.markTraversal).toHaveBeenCalled();
      expect(mockMenuService.openDefaultRouteFunction).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: 'FSE', ClickAction: 'openDefaultRouteFunction' })
      );
    });

    /**
     * Opening a row once traversed to `RPD` (User Report Definition) — a different legacy screen, so the
     * selection was silently discarded. A Report row now opens the Report Definition editor, a sub-page of this
     * same `RPTRK` function, with the report in the route and this landing marked as the traversal source.
     */
    it('should open a Report row in the Report Definition editor, never in User Report Definition', () => {
      component.onRowAction({ action: 'open', row: rows[0] });
      expect(mockMenuService.openDefaultRouteFunction).not.toHaveBeenCalled();
      expect(mockOpenitemsService.markTraversal).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        `/reporting/report-definition-editor/RPTRK/${encodeURIComponent(rows[0].name)}`,
      ]);
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should open a Document row in the Document Definition editor (17.18)', () => {
      component.onRowAction({ action: 'open', row: rows[1] });
      expect(mockMenuService.openDefaultRouteFunction).not.toHaveBeenCalled();
      expect(mockOpenitemsService.markTraversal).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith([
        `/reporting/document-definition-editor/RPTRK/${encodeURIComponent(rows[1].name)}`,
      ]);
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });
  });

  describe('create menu targets', () => {
    beforeEach(() => fixture.detectChanges());

    it('should open a blank Report Definition editor for Create → Report definition', () => {
      component.onCreateOptionSelected(new CustomEvent('selected', { detail: 'report' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/reporting/report-definition-editor/RPTRK']);
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should open a blank Document Definition editor for Create → Document definition', () => {
      component.onCreateOptionSelected(new CustomEvent('selected', { detail: 'document' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/reporting/document-definition-editor/RPTRK']);
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });
  });

  describe('import', () => {
    let imported: EventEmitter<ImportReportDocumentOutcome>;

    beforeEach(() => {
      imported = new EventEmitter<ImportReportDocumentOutcome>();
      mockModalService.show.and.returnValue({ content: { imported } } as any);
      fixture.detectChanges();
      mockReportingService.loadReportDocumentListProgressive.calls.reset();
      mockToastService.genericToast.calls.reset();
    });

    it('should open the import dialog instead of toasting a stub', () => {
      component.onImport();

      expect(mockModalService.show).toHaveBeenCalledWith(
        ImportReportDocumentComponent,
        jasmine.objectContaining({ class: 'import-report-document-dialog' })
      );
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    /** CF-008 — the dialog emits only on a real import, so the refresh happens only then. */
    it('should not refresh or toast while the dialog is still open', () => {
      component.onImport();

      expect(mockReportingService.loadReportDocumentListProgressive).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should toast success and refresh the list on a clean import', () => {
      component.onImport();

      imported.emit({ importedAs: 'Imported report', isDocument: false, unresolvedElements: [], message: '' });

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Imported report has been imported.',
        jasmine.any(String),
        'success'
      );
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalled();
    });

    /** A partial import is still stored — the unresolved elements are reported and the list still refreshes. */
    it('should warn with the unresolved elements and still refresh', () => {
      component.onImport();

      imported.emit({
        importedAs: 'Imported report',
        isDocument: false,
        unresolvedElements: ['Field A', 'Field B'],
        message: 'This report has unresolved elements.',
      });

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'This report has unresolved elements.',
        'Field A, Field B',
        'warning'
      );
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalled();
    });

    /** `take(1)` — a second emission must not queue a second refresh. */
    it('should react to the first emission only', () => {
      component.onImport();

      imported.emit({ importedAs: 'One', isDocument: false, unresolvedElements: [], message: '' });
      imported.emit({ importedAs: 'Two', isDocument: false, unresolvedElements: [], message: '' });

      expect(mockToastService.genericToast).toHaveBeenCalledTimes(1);
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalledTimes(1);
    });

    /** Every other import spec uses `isDocument: false` — the 'Document' half of the entity ternary needs its own case. */
    it('should word the unresolved-elements warning for a Document import', () => {
      component.onImport();

      imported.emit({
        importedAs: 'Imported doc',
        isDocument: true,
        unresolvedElements: ['Field A'],
        message: '',
      });

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Document imported with unresolved elements.',
        'Field A',
        'warning'
      );
    });

    /** `content?.imported` — a modal ref with no content must not throw. */
    it('should not throw when the modal ref has no content', () => {
      mockModalService.show.and.returnValue({ content: undefined } as any);
      expect(() => component.onImport()).not.toThrow();
    });
  });

  describe('duplicate', () => {
    let duplicated: EventEmitter<DuplicateReportDocumentOutcome>;

    beforeEach(() => {
      duplicated = new EventEmitter<DuplicateReportDocumentOutcome>();
      mockModalService.show.and.returnValue({ content: { duplicated } } as any);
      fixture.detectChanges();
      mockReportingService.loadReportDocumentListProgressive.calls.reset();
      mockToastService.genericToast.calls.reset();
    });

    it('should open the duplicate dialog seeded with the clicked row', () => {
      component.onRowAction({ action: 'duplicate', row: rows[0] });

      expect(mockModalService.show).toHaveBeenCalledWith(
        DuplicateReportDocumentComponent,
        jasmine.objectContaining({
          class: 'duplicate-report-document-dialog',
          initialState: { source: rows[0] },
        })
      );
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    /** CF-008 — nothing refreshes or toasts while the dialog is open. */
    it('should not refresh or toast before the dialog emits', () => {
      component.onRowAction({ action: 'duplicate', row: rows[0] });

      expect(mockReportingService.loadReportDocumentListProgressive).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should toast success and refresh the list on a clean duplicate', () => {
      component.onRowAction({ action: 'duplicate', row: rows[0] });

      duplicated.emit({
        duplicatedAs: 'ZEBRA_REPORT_COPY',
        sourceName: 'Zebra report',
        isDocument: false,
        unresolvedElements: [],
        message: '',
      });

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Zebra report has been duplicated as ZEBRA_REPORT_COPY.',
        jasmine.any(String),
        'success'
      );
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalled();
    });

    it('should warn with the unresolved elements and still refresh', fakeAsync(() => {
      component.onRowAction({ action: 'duplicate', row: rows[1] });
      tick(); // AB#1794499: a document row's Duplicate now awaits the protected/encrypted status check first.

      duplicated.emit({
        duplicatedAs: 'ALPHA_DOCUMENT_COPY',
        sourceName: 'Alpha document',
        isDocument: true,
        unresolvedElements: ['Field A', 'Field B'],
        message: '',
      });

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Document duplicated with unresolved elements.',
        'Field A, Field B',
        'warning'
      );
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalled();
    }));

    /** `take(1)` — a second emission must not queue a second refresh. */
    it('should react to the first emission only', () => {
      component.onRowAction({ action: 'duplicate', row: rows[0] });

      const outcome: DuplicateReportDocumentOutcome = {
        duplicatedAs: 'ONE',
        sourceName: 'Zebra report',
        isDocument: false,
        unresolvedElements: [],
        message: '',
      };
      duplicated.emit(outcome);
      duplicated.emit({ ...outcome, duplicatedAs: 'TWO' });

      expect(mockToastService.genericToast).toHaveBeenCalledTimes(1);
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalledTimes(1);
    });

    it('should not throw when the modal ref has no content', () => {
      mockModalService.show.and.returnValue({ content: undefined } as any);
      expect(() => component.onRowAction({ action: 'duplicate', row: rows[0] })).not.toThrow();
    });
  });

  describe('export', () => {
    let saveAsSpy: jasmine.Spy;

    beforeEach(() => {
      saveAsSpy = spyOn(fileSaver, 'saveAs');
      fixture.detectChanges();
    });

    it('should decode the base64 stream and save it as <name>.xml', () => {
      mockReportingService.exportReportDocument.and.returnValue(of({ Name: 'Zebra report', FileStream: btoa('hello') }));

      component.onRowAction({ action: 'export', row: rows[0] });

      expect(mockReportingService.exportReportDocument).toHaveBeenCalledWith(rows[0]);
      expect(saveAsSpy).toHaveBeenCalledWith(jasmine.any(Blob), 'Zebra report.xml');
    });

    /** `item?.FileStream` — a nullish item itself (not just a nullish stream) must not throw. */
    it('should toast and not save when the server returns no item at all', () => {
      mockReportingService.exportReportDocument.and.returnValue(of(null as any));

      component.onRowAction({ action: 'export', row: rows[0] });

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to export Zebra report',
        'The server returned no file content.'
      );
    });

    it('should toast and not save when the server returns no content', () => {
      mockReportingService.exportReportDocument.and.returnValue(of({ Name: 'Zebra report', FileStream: '' }));

      component.onRowAction({ action: 'export', row: rows[0] });

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to export Zebra report',
        'The server returned no file content.'
      );
    });

    it('should toast when the export request fails', () => {
      mockReportingService.exportReportDocument.and.returnValue(throwError(() => new Error('500')));

      component.onRowAction({ action: 'export', row: rows[0] });

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to export Zebra report', 'Please try again.');
    });

    it('should toast and not save when the stream is not valid base64', () => {
      mockReportingService.exportReportDocument.and.returnValue(of({ Name: 'Zebra report', FileStream: '!!!not base64!!!' }));

      component.onRowAction({ action: 'export', row: rows[0] });

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    /** A confirm ref whose `onHidden` resolves to `value` — mirrors the export/delete confirm dialog contract. */
    const modalRefWith = (value: string | undefined) => {
      const hidden = new Subject<unknown>();
      mockModalService.show.and.returnValue({ content: value === undefined ? {} : { value }, onHidden: hidden } as any);
      return hidden;
    };

    beforeEach(() => fixture.detectChanges());

    it('should check for an associated view before showing any confirm', () => {
      mockReportingService.reportDocumentHasAssociatedView.and.returnValue(of(false));
      modalRefWith(undefined);

      component.onRowAction({ action: 'delete', row: rows[0] });

      expect(mockReportingService.reportDocumentHasAssociatedView).toHaveBeenCalledWith(rows[0]);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should show the NO-VIEW confirm message when there is no associated view', () => {
      mockReportingService.reportDocumentHasAssociatedView.and.returnValue(of(false));
      modalRefWith(undefined);

      component.onRowAction({ action: 'delete', row: rows[0] });

      const options = mockModalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).not.toContain('There is a view associated');
    });

    it('should show the VIEW confirm message when an associated view exists', () => {
      mockReportingService.reportDocumentHasAssociatedView.and.returnValue(of(true));
      modalRefWith(undefined);

      component.onRowAction({ action: 'delete', row: rows[0] });

      const options = mockModalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toContain('There is a view associated');
    });

    /** Every other delete spec uses a Report row — the 'document' half of the entity-label ternary needs its own row. */
    it('should word the confirm message for a Document row', fakeAsync(() => {
      mockReportingService.reportDocumentHasAssociatedView.and.returnValue(of(false));
      modalRefWith(undefined);

      component.onRowAction({ action: 'delete', row: rows[1] });
      tick(); // AB#1794499: a document row's Delete now awaits the protected/encrypted status check first.

      const options = mockModalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toContain('this document');
      expect(options.initialState.message).not.toContain('this report');
    }));

    it('should fall back to the NO-VIEW message when the associated-view check itself fails', () => {
      mockReportingService.reportDocumentHasAssociatedView.and.returnValue(throwError(() => new Error('500')));
      modalRefWith(undefined);

      component.onRowAction({ action: 'delete', row: rows[0] });

      const options = mockModalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).not.toContain('There is a view associated');
    });

    it('should do nothing when the confirm is dismissed rather than answered Yes', () => {
      const hidden = modalRefWith(undefined);

      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);

      expect(mockReportingService.deleteReportDocument).not.toHaveBeenCalled();
    });

    it('should delete and reload the list on Yes', () => {
      const hidden = modalRefWith('Yes');
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: true, Message: '' }));
      mockReportingService.loadReportDocumentListProgressive.calls.reset();

      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);

      expect(mockReportingService.deleteReportDocument).toHaveBeenCalledWith(rows[0]);
      expect(mockToastService.genericToast).toHaveBeenCalledWith(`${rows[0].name} has been deleted.`, '', 'success');
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalledTimes(1);
    });

    it('should use the server-provided message on a successful delete when one is given', () => {
      const hidden = modalRefWith('Yes');
      mockReportingService.deleteReportDocument.and.returnValue(
        of({ Deleted: true, Message: 'Zebra report has been deleted.  The associated view was NOT deleted.' })
      );

      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Zebra report has been deleted.  The associated view was NOT deleted.',
        '',
        'success'
      );
    });

    it('should toast an error and NOT reload when the delete result is Deleted:false', () => {
      const hidden = modalRefWith('Yes');
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: false, Message: '' }));
      mockReportingService.loadReportDocumentListProgressive.calls.reset();

      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(`${rows[0].name} has NOT been deleted.`);
      expect(mockReportingService.loadReportDocumentListProgressive).not.toHaveBeenCalled();
    });

    it('should use the server-provided message on a failed delete when one is given', () => {
      const hidden = modalRefWith('Yes');
      mockReportingService.deleteReportDocument.and.returnValue(
        of({ Deleted: false, Message: 'Zebra report has NOT been deleted.  The associated view has been deleted.' })
      );

      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Zebra report has NOT been deleted.  The associated view has been deleted.'
      );
    });

    it('should toast an error when the delete request itself fails', () => {
      const hidden = modalRefWith('Yes');
      mockReportingService.deleteReportDocument.and.returnValue(throwError(() => new Error('500')));

      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(`${rows[0].name} has NOT been deleted.`);
    });
  });

  /**
   * AB#1794499 — Duplicate and Delete must ask for a document's password before running if it is protected
   * or encrypted, instead of silently proceeding.
   */
  describe('protected/encrypted document guard (AB#1794499)', () => {
    const protectedDoc: ReportDocumentRow = {
      oid: 9,
      name: 'Secret Document',
      reportType: 'ReporTrack Document' as const,
      tracer: '',
      lastModified: '',
    };

    const defined = (overrides: Partial<ReporTrackReport> = {}) =>
      of({
        Document: { Report: { Name: protectedDoc.name, IsProtected: false, ReportStyle: 2, ...overrides } },
        ConcurrencyToken: '',
      } as never);

    /**
     * The password modal's own mock ref. `close` fires `hidden` itself (as the real `bsModalRef.hide()`
     * eventually does), so a test only needs to assert `close`/`showError` were called the right way — it
     * never has to fake a SECOND `modalService.show()` for a retry, because there never is one: one
     * instance stays open across every attempt (`verifyBeforeClose`).
     */
    const passwordRef = () => {
      const entered = new EventEmitter<string>();
      const hidden = new Subject<unknown>();
      const close = jasmine.createSpy('close').and.callFake(() => hidden.next(null));
      const showError = jasmine.createSpy('showError');
      return { entered, hidden, close, showError, ref: { content: { entered, close, showError }, onHidden: hidden } as any };
    };

    beforeEach(() => fixture.detectChanges());

    it('prompts before the duplicate dialog for a protected document, then proceeds on the correct password', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined({ IsProtected: true, ProtectPassword: 'sekrit' }));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      expect(mockModalService.show).toHaveBeenCalledWith(
        PasswordEntryModalComponent,
        jasmine.objectContaining({ initialState: jasmine.objectContaining({ title: 'Password', verifyBeforeClose: true }) })
      );
      // The duplicate dialog must not have opened yet — only the password prompt has.
      expect(mockModalService.show).toHaveBeenCalledTimes(1);

      mockModalService.show.and.returnValue({ content: {} } as any);
      password.entered.emit('sekrit');
      tick();

      expect(password.close).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledWith(DuplicateReportDocumentComponent, jasmine.any(Object));
    }));

    /**
     * SUP follow-up: a wrong password must show the error INLINE in the same open dialog, not close it and
     * reopen a fresh one just to display the same message — asserted here as "no second `show()` call".
     */
    it('shows the error inline in the same dialog on a wrong password, then accepts a later correct one', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined({ IsProtected: true, ProtectPassword: 'sekrit' }));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      password.entered.emit('wrong');
      tick();

      expect(password.showError).toHaveBeenCalledWith('Password is not correct.');
      expect(password.close).not.toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);

      mockModalService.show.and.returnValue({ content: {} } as any);
      password.entered.emit('sekrit');
      tick();

      expect(password.close).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledWith(DuplicateReportDocumentComponent, jasmine.any(Object));
    }));

    it('aborts the action when the password prompt is cancelled', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined({ IsProtected: true, ProtectPassword: 'sekrit' }));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'delete', row: protectedDoc });
      tick();
      // No password entered before onHidden — a cancel/close.
      password.hidden.next(null);
      tick();

      expect(mockModalService.show).toHaveBeenCalledTimes(1);
      expect(mockReportingService.reportDocumentHasAssociatedView).not.toHaveBeenCalled();
    }));

    it('prompts with the encryption wording for an encrypted document and verifies against the server', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined());
      mockReportingService.getDocumentBody.and.returnValue(of({ Exists: true, DocxBase64: '', IsEncrypted: true }));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      expect(mockModalService.show).toHaveBeenCalledWith(
        PasswordEntryModalComponent,
        jasmine.objectContaining({
          initialState: jasmine.objectContaining({ prompt: jasmine.stringContaining('password-encrypted'), verifyBeforeClose: true }),
        })
      );

      mockReportingService.openEncryptedDocumentBody.and.returnValue(
        of({ Exists: true, DocxBase64: 'QUJD', IsEncrypted: false })
      );
      mockModalService.show.and.returnValue({ content: {} } as any);
      password.entered.emit('correct');
      tick();

      expect(mockReportingService.openEncryptedDocumentBody).toHaveBeenCalledWith(protectedDoc.name, 2, 'correct');
      expect(password.close).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledWith(DuplicateReportDocumentComponent, jasmine.any(Object));
    }));

    it('shows the error inline when the server rejects the encryption password, without closing the dialog', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined());
      mockReportingService.getDocumentBody.and.returnValue(of({ Exists: true, DocxBase64: '', IsEncrypted: true }));
      mockReportingService.openEncryptedDocumentBody.and.returnValue(of({ Exists: true, DocxBase64: '', IsEncrypted: true }));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      password.entered.emit('wrong');
      tick();

      expect(password.showError).toHaveBeenCalledWith('Password is not correct.');
      expect(password.close).not.toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalledTimes(1);
    }));

    /** A network failure WHILE verifying is not "wrong password" — it gets its own wording and stays open to retry. */
    it('shows the unable-to-verify wording, not wrong-password, when the encryption check itself fails', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined());
      mockReportingService.getDocumentBody.and.returnValue(of({ Exists: true, DocxBase64: '', IsEncrypted: true }));
      mockReportingService.openEncryptedDocumentBody.and.returnValue(throwError(() => new Error('500')));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      password.entered.emit('whatever');
      tick();

      expect(password.showError).toHaveBeenCalledWith('Unable to verify the password. Please try again.');
      expect(password.close).not.toHaveBeenCalled();
    }));

    it('never prompts for a plain document — neither protected nor encrypted', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined());
      mockReportingService.getDocumentBody.and.returnValue(of({ Exists: true, DocxBase64: 'QUJD', IsEncrypted: false }));
      mockModalService.show.and.returnValue({ content: {} } as any);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      expect(mockModalService.show).toHaveBeenCalledWith(DuplicateReportDocumentComponent, jasmine.any(Object));
      expect(mockModalService.show).not.toHaveBeenCalledWith(PasswordEntryModalComponent, jasmine.any(Object));
    }));

    /** FAILS CLOSED: an error checking status must not silently let the action through. */
    it('blocks the action and toasts an error when the protection/encryption status cannot be read', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(throwError(() => new Error('500')));

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        `Unable to verify whether ${protectedDoc.name} is protected or encrypted. Please try again.`
      );
      expect(mockModalService.show).not.toHaveBeenCalled();
    }));

    /** Still fails closed when only the (unrelated) encryption check errors and protection is unknown either way. */
    it('blocks the action when the document is not protected but its encryption status cannot be read', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined({ IsProtected: false }));
      mockReportingService.getDocumentBody.and.returnValue(throwError(() => new Error('500')));

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        `Unable to verify whether ${protectedDoc.name} is encrypted. Please try again.`
      );
      expect(mockModalService.show).not.toHaveBeenCalled();
    }));

    /** A KNOWN-protected document still gets its password prompt even when the (separate) encryption read fails. */
    it('still prompts for the known protection password when only the encryption check errors', fakeAsync(() => {
      mockReportingService.getDocumentDefinition.and.returnValue(defined({ IsProtected: true, ProtectPassword: 'sekrit' }));
      mockReportingService.getDocumentBody.and.returnValue(throwError(() => new Error('500')));
      const password = passwordRef();
      mockModalService.show.and.returnValue(password.ref);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();

      expect(mockModalService.show).toHaveBeenCalledWith(PasswordEntryModalComponent, jasmine.any(Object));
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    }));

    /** Re-entrancy: a rapid second click on the SAME row while the first check is still in flight must be ignored. */
    it('ignores a second click on the same row while its status check is still in flight', fakeAsync(() => {
      const pending = new Subject<unknown>();
      mockReportingService.getDocumentDefinition.and.returnValue(pending as never);

      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      component.onRowAction({ action: 'duplicate', row: protectedDoc });

      expect(mockReportingService.getDocumentDefinition).toHaveBeenCalledTimes(1);

      pending.next({ Document: { Report: { Name: protectedDoc.name, IsProtected: false, ReportStyle: 2 } }, ConcurrencyToken: '' });
      pending.complete();
      tick();

      // The guard is released once the first check settles — a later click works again.
      mockModalService.show.and.returnValue({ content: {} } as any);
      component.onRowAction({ action: 'duplicate', row: protectedDoc });
      tick();
      expect(mockReportingService.getDocumentDefinition).toHaveBeenCalledTimes(2);
    }));
  });

  // AB#1770391 — Import / Duplicate / Delete each post an Access/Audit log entry+exit pair under RPTRK.
  describe('access log (AB#1770391)', () => {
    const postedLogs = () => mockAccessLogService.addAuditLog.calls.allArgs().map((args) => args[0]);

    const confirmDelete = () => {
      const hidden = new Subject<unknown>();
      mockModalService.show.and.returnValue({ content: { value: 'Yes' }, onHidden: hidden } as any);
      component.onRowAction({ action: 'delete', row: rows[0] });
      hidden.next(null);
    };

    beforeEach(() => fixture.detectChanges());

    it('should log a Create entry and its exit when an import succeeds', () => {
      const imported = new EventEmitter<ImportReportDocumentOutcome>();
      mockModalService.show.and.returnValue({ content: { imported } } as any);
      component.onImport();

      imported.emit({ importedAs: 'Imported report', isDocument: false, unresolvedElements: [], message: '' });

      const [entry, exit] = postedLogs();
      expect(postedLogs().length).toBe(2);
      expect(entry).toEqual(
        jasmine.objectContaining({
          Action: 'Create',
          FunctionCode: 'RPTRK',
          ReportName: 'Imported report',
          EntryLog: true,
          DataSaved: false,
          OID: 0,
          PatientOID: 0,
          EncounterOID: 0,
        })
      );
      expect(exit).toEqual(
        jasmine.objectContaining({ Action: 'Create', ReportName: 'Imported report', EntryLog: false, DataSaved: true, OID: 123 })
      );
      expect(exit.DataDeletedUsingFunction).toBeFalse();
    });

    it('should still log a partial import, since the definition is stored', () => {
      const imported = new EventEmitter<ImportReportDocumentOutcome>();
      mockModalService.show.and.returnValue({ content: { imported } } as any);
      component.onImport();

      imported.emit({ importedAs: 'Partial report', isDocument: false, unresolvedElements: ['Field A'], message: '' });

      expect(postedLogs()[0]).toEqual(jasmine.objectContaining({ Action: 'Create', ReportName: 'Partial report' }));
    });

    it('should log a Create under the new name when a duplicate succeeds', () => {
      const duplicated = new EventEmitter<DuplicateReportDocumentOutcome>();
      mockModalService.show.and.returnValue({ content: { duplicated } } as any);
      component.onRowAction({ action: 'duplicate', row: rows[0] });

      duplicated.emit({
        duplicatedAs: 'Copy of Zebra report',
        sourceName: 'Zebra report',
        isDocument: false,
        unresolvedElements: [],
        message: '',
      });

      expect(postedLogs().length).toBe(2);
      expect(postedLogs()[0]).toEqual(
        jasmine.objectContaining({ Action: 'Create', ReportName: 'Copy of Zebra report', EntryLog: true })
      );
    });

    it('should log a Delete entry and an exit flagged DataDeletedUsingFunction when a delete succeeds', () => {
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: true, Message: '' }));

      confirmDelete();

      const [entry, exit] = postedLogs();
      expect(entry).toEqual(
        jasmine.objectContaining({ Action: 'Delete', FunctionCode: 'RPTRK', ReportName: rows[0].name, EntryLog: true })
      );
      expect(entry.DataDeletedUsingFunction).toBeFalse();
      expect(exit).toEqual(
        jasmine.objectContaining({ Action: 'Delete', EntryLog: false, DataSaved: true, OID: 123, DataDeletedUsingFunction: true })
      );
    });

    it('should not log when the server reports Deleted:false', () => {
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: false, Message: '' }));

      confirmDelete();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log when the delete request fails', () => {
      mockReportingService.deleteReportDocument.and.returnValue(throwError(() => new Error('500')));

      confirmDelete();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not post an exit log when the entry log returns no id', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(0));
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: true, Message: '' }));

      confirmDelete();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
    });

    it('should swallow audit-log failures without breaking the delete flow', () => {
      spyOn(console, 'error');
      mockAccessLogService.addAuditLog.and.returnValue(throwError(() => new Error('audit down')));
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: true, Message: '' }));
      mockReportingService.loadReportDocumentListProgressive.calls.reset();

      confirmDelete();

      expect(console.error).toHaveBeenCalledWith('Error adding audit log', jasmine.any(Error));
      expect(mockReportingService.loadReportDocumentListProgressive).toHaveBeenCalledTimes(1);
    });

    it('should report a failed exit log without retrying', () => {
      spyOn(console, 'error');
      mockAccessLogService.addAuditLog.and.returnValues(of(123), throwError(() => new Error('exit down')));
      mockReportingService.deleteReportDocument.and.returnValue(of({ Deleted: true, Message: '' }));

      confirmDelete();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      expect(console.error).toHaveBeenCalledWith('Error adding audit log', jasmine.any(Error));
    });
  });

  describe('Create menu', () => {
    beforeEach(() => fixture.detectChanges());

    it('should offer exactly the two definition types the list unions', () => {
      expect(component.createMenuItems.map((item) => item.key)).toEqual(['report', 'document']);
      expect(component.createMenuItems.map((item) => item.text)).toEqual([
        'Report definition',
        'Document definition',
      ]);
    });

    /**
     * `sympl-tiered-menu` has no `[visible]`/`[target]` inputs — `onCreateMenuToggle` calls `toggle(target)`
     * imperatively on the `#createMenu` element ref, so the ref is stubbed here the same way a real Alloy
     * custom element would expose the method.
     */
    function stubCreateMenuRef(): jasmine.Spy {
      const toggleSpy = jasmine.createSpy('toggle');
      (component as unknown as { createMenuRef: () => { nativeElement: { toggle: jasmine.Spy } } }).createMenuRef =
        () => ({ nativeElement: { toggle: toggleSpy } });
      return toggleSpy;
    }

    it('should call toggle() on the tiered-menu element, anchored to the button that was clicked', () => {
      const toggleSpy = stubCreateMenuRef();
      const button = document.createElement('button');

      component.onCreateMenuToggle({ currentTarget: button } as unknown as Event);

      expect(toggleSpy).toHaveBeenCalledWith(button);
    });

    it('should track open state from menuOpen/menuClose', () => {
      component.onCreateMenuOpened();
      expect(component.createMenuVisible()).toBeTrue();

      component.onCreateMenuClosed();
      expect(component.createMenuVisible()).toBeFalse();
    });

    it('should close itself when an option is chosen', () => {
      component.onCreateMenuOpened();
      component.onCreateOptionSelected(new CustomEvent('selected', { detail: 'document' }));
      expect(component.createMenuVisible()).toBeFalse();
    });
  });

  describe('pill state', () => {
    beforeEach(() => fixture.detectChanges());

    it('should store the whole restorable view state', () => {
      component.onSearchChange('beta');
      component.onFilterChange('REPORT');
      component.onListViewStateChanged({ pageNumber: 3, sortField: 'reportType', sortOrder: -1 });
      expect((component as any).getDataToStore()).toEqual({
        searchTerm: 'beta',
        typeFilter: 'REPORT',
        pageNumber: 3,
        sortField: 'reportType',
        sortOrder: -1,
        // The fetched rows ride along so a pill re-open restores the list without a round-trip.
        cachedRows: rows,
      });
    });

    it('should take no record lock — FeatureLevel.System has no record OID', () => {
      expect((component as any).dataLockId).toBeNull();
    });
  });

  describe('help', () => {
    it('should load this screen own help document', () => {
      fixture.detectChanges();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('ReporTrack_RPTRK');
    });
  });
});
