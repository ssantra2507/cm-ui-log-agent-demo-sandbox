import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router } from '@angular/router';
import * as fileSaver from 'file-saver';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import {
  AccessLog,
  AccessLogAction,
  AccessLogApplication,
  FocusCriteriaDefn,
  FocusDefnCriteriaOrigin,
  FocusDefnType,
  FocusImportDiscrepancy,
  FocusImportStatus,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { Observable, Subject, of, throwError } from 'rxjs';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLogService,
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  EXPORT_BLOCKED_NAME_CHARACTERS,
  FOCUS_IMPORT_CODE,
  FocusStudyDefinitionListComponent,
  FocusStudyDefnListEntity,
} from './focus-study-definition-list.component';
import { DEFINITION_NO_ACCESS_MESSAGE, DefinitionListConfig, FD_LIST_CONFIG } from './definition-list-config';
import { DuplicateFocusStudyModalComponent } from './duplicate-focus-study-modal/duplicate-focus-study-modal.component';
import { QualifyingCreteriaModalComponent } from '../form-definition/qualifying-creteria-modal/qualifying-creteria-modal.component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { allocateNewDefinitionSlot } from './new-definition-slot';
import { ListingPageComponent } from 'src/cm-core/layout/listing-page/listing-page.component';
import { quickMenu } from 'src/cm-core/classes/constant';

describe('FocusStudyDefinitionListComponent', () => {
  let component: FocusStudyDefinitionListComponent;
  let fixture: ComponentFixture<FocusStudyDefinitionListComponent>;

  let focusService: jasmine.SpyObj<FocusService>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let accesslogService: jasmine.SpyObj<AccessLogService>;
  let modalService: jasmine.SpyObj<BsModalService> & { onHidden: EventEmitter<string> };
  let openItemsService: {
    getItemList: jasmine.Spy;
    getItemIndexByProp: jasmine.Spy;
    registerItem: jasmine.Spy;
    selectItem: jasmine.Spy;
    setItemRoute: jasmine.Spy;
    removeItem: jasmine.Spy;
    getTraversalIndex: jasmine.Spy;
    getItemProp: jasmine.Spy;
    getPreviousAvailablePill: jasmine.Spy;
    markTraversal: jasmine.Spy;
    accessArray: number[];
    newPageStatus: boolean;
    pillCloseEvent: Subject<{ id: number }>;
  };
  let staleOIDs: Set<number>;
  let formDefinitionService: Pick<
    FormDefinitionService,
    'markDefinitionStale' | 'isDefinitionStale' | 'hasStaleDefinitions' | 'clearStaleDefinitions'
  >;
  let sessionStore: Map<string, unknown>;
  let router: jasmine.SpyObj<Router>;
  let grantedCodes: string[];
  let shownModals: { component: unknown; options: unknown }[];
  let lastModalRef: { content: Record<string, unknown>; hide: jasmine.Spy };

  const activeRow = (over: Partial<FocusCriteriaDefn> = {}): FocusCriteriaDefn =>
    ({
      OID: 11,
      Name: 'ALPHA STUDY',
      Type: FocusDefnType.Process,
      Draft: false,
      LastUpdate: '2026-01-02',
      SystemFocus: false,
      ...over,
    }) as FocusCriteriaDefn;

  /**
   * A single-page response. The real API always populates `TotalCount` / `PageCount`, so the
   * helper does too — `total` and the pager read those, never the array length.
   */
  const listOf = (...rows: FocusCriteriaDefn[]): Observable<unknown> =>
    of({
      FocusCriteriaDefnList: rows,
      TotalCount: rows.length,
      PageCount: rows.length > 0 ? 1 : 0,
    } as unknown);

  /** A response that reports more rows than it carries — i.e. one page out of several. */
  const pageOf = (
    rows: FocusCriteriaDefn[],
    counts: { total: number; pageCount: number }
  ): Observable<unknown> =>
    of({
      FocusCriteriaDefnList: rows,
      TotalCount: counts.total,
      PageCount: counts.pageCount,
    } as unknown);

  beforeEach(async () => {
    grantedCodes = [MidasFunctions.FD, MidasFunctions.FDE];
    shownModals = [];
    sessionStore = new Map<string, unknown>();

    focusService = jasmine.createSpyObj<FocusService>('FocusService', [
      'getFocusCriteriaDefnList',
      'getUserFormDefinition',
      'setUserFormDefinition',
      'userFormDefnCopy',
      'focusExport',
      'focusImportFileUpload',
      'focusImport',
    ]);
    focusService.getFocusCriteriaDefnList.and.returnValue(listOf(activeRow()) as never);
    focusService.getUserFormDefinition.and.returnValue(of(activeRow({ LockID: 77 }) as never) as never);
    focusService.setUserFormDefinition.and.returnValue(of(11) as never);
    focusService.userFormDefnCopy.and.returnValue(of(activeRow({ OID: 0, LockID: 88 }) as never) as never);
    focusService.focusExport.and.returnValue(of(new Blob(['<xml/>'])) as never);
    focusService.focusImportFileUpload.and.returnValue(of(501) as never);
    focusService.focusImport.and.returnValue(of({ Success: true, Message: 'ok' }) as never);

    authService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'isUserLoggedIn',
    ]);
    authService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => grantedCodes.includes(code));
    // Logged in by default, so a plain destroy is an ordinary navigation (AB#1780054).
    authService.isUserLoggedIn.and.returnValue(true);

    // `removeLock` returns void and subscribes internally (`locking.service.ts:30-34`).
    lockingService = jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);
    helpService = jasmine.createSpyObj<HelpService>('HelpService', ['loadHelpDocument']);

    accesslogService = jasmine.createSpyObj<AccessLogService>('AccessLogService', ['addAuditLog']);
    accesslogService.addAuditLog.and.returnValue(of(1) as never);

    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', [
      'show',
      'hide',
      'getModalsCount',
    ]) as jasmine.SpyObj<BsModalService> & { onHidden: EventEmitter<string> };
    modalService.onHidden = new EventEmitter<string>();
    modalService.show.and.callFake((componentType: unknown, options: unknown) => {
      shownModals.push({ component: componentType, options });
      const initial = (options as { initialState?: Record<string, unknown> })?.initialState ?? {};
      lastModalRef = {
        content: {
          ...initial,
          confirmed: new Subject<unknown>(),
          formsaved: false,
          value: '',
        },
        hide: jasmine.createSpy('hide'),
      };
      return lastModalRef as never;
    });

    openItemsService = {
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{ componentKey: 'Home' }]),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(3),
      selectItem: jasmine.createSpy('selectItem'),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
      markTraversal: jasmine.createSpy('markTraversal'),
      accessArray: [],
      newPageStatus: false,
      pillCloseEvent: new Subject<{ id: number }>(),
    };

    router = jasmine.createSpyObj<Router>('Router', ['navigate'], { url: '/focus-study-definition' });

    const sessionStorage = {
      getItemAsValue: (key: string) => sessionStore.get(key) ?? null,
      getItemAsString: () => null as string,
      setItem: (key: string, value: unknown) => sessionStore.set(key, value),
      removeItem: (key: string) => sessionStore.delete(key),
    };

    // Faked rather than injected for real: the real `FormDefinitionService` pulls in `RDEService` and
    // `CoreService`, which are plain `@Injectable()` (no `providedIn`) and would need HTTP wiring this
    // spec has no use for. Only the staleness half of its surface is exercised here, and it is backed
    // by a real Set so the semantics match the service (`form-definition.service.spec.ts` covers it).
    staleOIDs = new Set<number>();
    formDefinitionService = {
      markDefinitionStale: (oid: number) => {
        if (oid > 0) {
          staleOIDs.add(oid);
        }
      },
      isDefinitionStale: (oid: number) => staleOIDs.has(oid),
      hasStaleDefinitions: () => staleOIDs.size > 0,
      clearStaleDefinitions: () => staleOIDs.clear(),
    };

    await TestBed.configureTestingModule({
      imports: [FocusStudyDefinitionListComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: FocusService, useValue: focusService },
        { provide: AuthenticationService, useValue: authService },
        { provide: LockingService, useValue: lockingService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: helpService },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: SessionStorageService, useValue: sessionStorage },
        { provide: Router, useValue: router },
        { provide: ToastrService, useValue: jasmine.createSpyObj<ToastrService>('ToastrService', ['error']) },
        { provide: EncounterService, useValue: {} },
        { provide: FormDefinitionService, useValue: formDefinitionService },
        { provide: AccessLogService, useValue: accesslogService },
      ],
    })
      // The shared listing child has its own spec; dropping it from `imports` leaves
      // `cm-listing-page` an unknown element (tolerated by the component's own
      // CUSTOM_ELEMENTS_SCHEMA) so a host test never fails on the child's rendering. The template
      // itself is kept — the hidden `#importFile` input is part of it.
      .overrideComponent(FocusStudyDefinitionListComponent, { remove: { imports: [ListingPageComponent] } })
      .compileComponents();

    fixture = TestBed.createComponent(FocusStudyDefinitionListComponent);
    component = fixture.componentInstance;
  });

  const init = (): void => {
    component.ngOnInit();
  };

  // ── 1. load ────────────────────────────────────────────────────────────────────────────────

  describe('loading the list (cases 1, 1a, 1b)', () => {
    it('fetches the Focus origin with page 1, the page size and an empty search, and takes no lock', () => {
      init();
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(FocusDefnCriteriaOrigin.Focus, 1, 10, '');
      expect(focusService.getUserFormDefinition).not.toHaveBeenCalled();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(component.pageRows().length).toBe(1);
      expect(component.loading()).toBe(false);
    });

    it('takes total and page count from the response, not from the returned array', () => {
      focusService.getFocusCriteriaDefnList.and.returnValue(
        pageOf([activeRow()], { total: 37, pageCount: 4 }) as never
      );
      init();
      expect(component.pageRows().length).toBe(1);
      expect(component.total()).toBe(37);
      expect(component.pageCount()).toBe(4);
    });

    it('leaves an empty grid, an error bar and a toast when the fetch fails', () => {
      focusService.getFocusCriteriaDefnList.and.returnValue(throwError(() => new Error('boom')) as never);
      init();
      expect(component.pageRows()).toEqual([]);
      expect(component.total()).toBe(0);
      expect(component.loadError()).toBe('Focus definitions could not be loaded.');
      expect(component.loading()).toBe(false);
      expect(toastService.genericToast).toHaveBeenCalledWith('Unable to load focus definitions', '', 'warning');
    });

    it('tolerates a response with no list property', () => {
      focusService.getFocusCriteriaDefnList.and.returnValue(of({} as never) as never);
      init();
      expect(component.pageRows()).toEqual([]);
      expect(component.total()).toBe(0);
      expect(component.loadError()).toBe('');
    });

    /**
     * The stale markers are the listing's only way of knowing an editor pill changed a row while this
     * component was destroyed, so they must survive anything short of fresh rows actually arriving.
     * Clearing them on *dispatch* would re-enable the snapshot for data nobody refetched.
     */
    describe('stale markers are dropped by the response, not by the request', () => {
      it('clears the markers once fresh rows land', () => {
        formDefinitionService.markDefinitionStale(11);
        init();
        expect(component.pageRows().length).toBe(1);
        expect(formDefinitionService.isDefinitionStale(11)).toBeFalse();
      });

      it('keeps the markers when the fetch fails — nothing was refreshed', () => {
        formDefinitionService.markDefinitionStale(11);
        focusService.getFocusCriteriaDefnList.and.returnValue(throwError(() => new Error('boom')) as never);
        init();
        expect(component.loadError()).toBe('Focus definitions could not be loaded.');
        expect(formDefinitionService.isDefinitionStale(11)).toBeTrue();
      });
    });
  });

  // ── 2. status column ───────────────────────────────────────────────────────────────────────

  describe('status (cases 2, 2a, 2b)', () => {
    it('ignores the server-supplied Status field, deriving purely from Draft and the trailing @', () => {
      // FocusCriteriaDefn.Status is server-derived and does not honour "Draft wins" — reading it can
      // misclassify a row (OID 578 comes back Draft: true with Status: 'Deactivated' — see
      // statusText's own doc comment), so it is deliberately never consulted here.
      expect(component.statusText(activeRow({ Status: 'Deactivated' }))).toBe('Active');
      expect(component.statusText(activeRow({ Status: 'Active', Draft: true }))).toBe('Draft');
      expect(component.statusSeverity(activeRow({ Status: 'Draft' }))).toBe('success');
      expect(component.statusSeverity(activeRow({ Status: 'Deactivated' }))).toBe('success');
    });

    it('falls back to the AC truth table when Status is absent — Draft wins over Active/Deactivated', () => {
      expect(component.statusText(activeRow())).toBe('Active');
      expect(component.statusText(activeRow({ Name: 'ALPHA@' }))).toBe('Deactivated');
      expect(component.statusText(activeRow({ Draft: true }))).toBe('Draft');
      expect(component.statusText(activeRow({ Draft: true, Name: 'ALPHA@' }))).toBe('Draft');
      // An empty string is not a status — `UserFormDefnGet` returns the DTO without it.
      expect(component.statusText(activeRow({ Status: '  ', Draft: true }))).toBe('Draft');
    });

    it('maps status to the three permitted severities, in Alloy casing', () => {
      expect(component.statusSeverity(activeRow())).toBe('success');
      expect(component.statusSeverity(activeRow({ Name: 'ALPHA@' }))).toBe('primary');
      expect(component.statusSeverity(activeRow({ Draft: true }))).toBe('draft');
      expect(component.statusText(activeRow())).not.toBe('ACTIVE');
    });

    it('declares exactly four columns and no In Use / count column', () => {
      expect(component.columns.map((c) => c.field)).toEqual(['Name', 'Type', 'LastUpdate', 'Status']);
      expect(component.columns.map((c) => c.header)).toEqual(['Name', 'Type', 'Last Modified', 'Status']);
      expect(component.columns.find((c) => /in ?use/i.test(c.header))).toBeUndefined();
      expect((focusService as unknown as Record<string, unknown>)['getUserFormDefinitionNumberOfEntries']).toBeUndefined();
    });

    it('sizes Name at 48.5% so the actions column keeps ~8% for the meatball menu', () => {
      expect(component.columns.map((c) => c.width)).toEqual(['48.5%', '14.5%', '14.5%', '14.5%']);
    });

    it('renders the Status column as a sympl-tag driven only by severity', () => {
      const status = component.columns[3];
      expect(status.type).toBe('status-tag');
      expect(status.tagSeverity(null, activeRow({ Draft: true }))).toBe('draft');
      expect(status.value(activeRow({ Draft: true }))).toBe('Draft');
    });
  });

  // ── 3. name handling ───────────────────────────────────────────────────────────────────────

  describe('name handling (cases 3, 4)', () => {
    it('strips the trailing @ for display, and detects it as the deactivated flag', () => {
      expect(component.displayName(activeRow({ Name: 'ALPHA@' }))).toBe('ALPHA');
      expect(component.displayName(activeRow({ Name: 'ALPHA@@' }))).toBe('ALPHA');
      expect(component.displayName(null)).toBe('');
      expect(component.isDeactivated(activeRow({ Name: 'ALPHA@' }))).toBe(true);
      expect(component.isDeactivated(activeRow())).toBe(false);
    });

    it('treats a row with no Name as not deactivated', () => {
      expect(component.isDeactivated(activeRow({ Name: undefined }))).toBe(false);
    });

    it('binds the Name column to the stored name verbatim, @ included', () => {
      // The grid shows the real stored name; only the Status column states deactivation in words —
      // see the Name column's own `value` doc comment.
      expect(component.columns[0].value(activeRow({ Name: 'ALPHA@' }))).toBe('ALPHA@');
    });

    it('falls back to empty string when the row has no Name', () => {
      expect(component.columns[0].value(activeRow({ Name: undefined }))).toBe('');
      expect(component.columns[0].value(null)).toBe('');
    });
  });

  // ── 4. row activation / create ─────────────────────────────────────────────────────────────

  describe('opening a definition (cases 5, 6, 6a)', () => {
    beforeEach(() => init());

    it('navigates through Navigation — never router.navigate — passing the OID in the formOID slot', () => {
      const navigate = spyOn(component['nv'], 'navigate');
      component.onRowActivate(activeRow({ OID: 42 }));
      expect(navigate).toHaveBeenCalled();
      const args = navigate.calls.mostRecent().args;
      expect(args[0]).toBe(MidasFunctions.FD);
      expect(args[8]).toBe(42);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('persists the view state before leaving so a switch-back restores it', () => {
      const save = spyOn(component, 'saveDataToSessionStorage');
      spyOn(component['nv'], 'navigate');
      component.onRowActivate(activeRow({ OID: 42 }));
      expect(save).toHaveBeenCalled();
    });

    it('refuses to navigate a non-positive OID — CF-024 uses <= 0, not === 0', () => {
      const navigate = spyOn(component['nv'], 'navigate');
      component.onRowActivate(activeRow({ OID: 0 }));
      component.onRowActivate(activeRow({ OID: -1 }));
      component.onRowActivate(null);
      component.onRowActivate({} as FocusCriteriaDefn);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('opens every Create in a new pill by allocating a fresh negative slot', () => {
      const navigate = spyOn(component['nv'], 'navigate');
      openItemsService.getItemList.and.returnValue([{ componentKey: 'FD|0|0|-1|0' }]);
      component.onAction('create');
      expect(openItemsService.newPageStatus).toBe(true);
      expect(navigate.calls.mostRecent().args[8]).toBe(-2);
    });

    it('allocates -1 first, then the next unused slot', () => {
      expect(allocateNewDefinitionSlot([], 'FD')).toBe(-1);
      expect(allocateNewDefinitionSlot([{ componentKey: 'FD|0|0|-1|0' }] as never, 'FD')).toBe(-2);
      // another function code's pills do not consume FD slots
      expect(allocateNewDefinitionSlot([{ componentKey: 'ESD|0|0|-1|0' }] as never, 'FD')).toBe(-1);
    });
  });

  // ── 5. search / paging / sort ──────────────────────────────────────────────────────────────

  describe('search, paging and sort (cases 7, 8, 9, 10)', () => {
    beforeEach(() => {
      focusService.getFocusCriteriaDefnList.and.returnValue(
        pageOf([activeRow({ OID: 1, Name: 'ALPHA' }), activeRow({ OID: 2, Name: 'BETA@' })], {
          total: 6,
          pageCount: 3,
        }) as never
      );
      init();
      focusService.getFocusCriteriaDefnList.calls.reset();
    });

    it('sends the search term to the server and restarts at page 1', () => {
      component.onSearch('bet');
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(
        FocusDefnCriteriaOrigin.Focus,
        1,
        10,
        'bet'
      );
      expect(component.currentPage()).toBe(1);
    });

    it('trims the term and does not re-request an unchanged one', () => {
      component.onSearch('  bet  ');
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(
        FocusDefnCriteriaOrigin.Focus,
        1,
        10,
        'bet'
      );
      focusService.getFocusCriteriaDefnList.calls.reset();
      component.onSearch('  bet  ');
      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
    });

    it('tolerates a null search term and treats it as clearing the term', () => {
      // `(term ?? '').trim()` makes null equivalent to '', so from the initial empty state it is an
      // unchanged term and spends no request; from a set term it clears back to the unfiltered list.
      component.onSearch(null);
      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();

      component.onSearch('bet');
      focusService.getFocusCriteriaDefnList.calls.reset();
      component.onSearch(null);
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(
        FocusDefnCriteriaOrigin.Focus,
        1,
        10,
        ''
      );
    });

    it('requests the chosen page and keeps the search term with it', () => {
      component.onSearch('a');
      focusService.getFocusCriteriaDefnList.calls.reset();
      component.onPage({ page: 3, pageSize: 10 });
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(
        FocusDefnCriteriaOrigin.Focus,
        3,
        10,
        'a'
      );
      expect(component.currentPage()).toBe(3);
    });

    it('does not spend a request re-fetching the page already shown', () => {
      component.onPage({ page: 1, pageSize: 10 });
      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
    });

    it('defaults to page 1 when the event has no page field', () => {
      component.onPage({ pageSize: 10 } as never);
      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
    });

    it('restarts at page 1 with the new size when the page size changes', () => {
      component.onPage({ page: 3, pageSize: 25 });
      expect(component.pageSize()).toBe(25);
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(
        FocusDefnCriteriaOrigin.Focus,
        1,
        25,
        ''
      );
      expect(component.currentPage()).toBe(1);
    });

    it('persists sort state for the pill without re-sorting itself', () => {
      component.onSort({ field: 'Name', order: -1 });
      expect(component.sort()).toEqual({ field: 'Name', order: -1 });
      // The host never reorders the rows and never refetches — sorting belongs to the child.
      expect(component.pageRows().map((r) => r.OID)).toEqual([1, 2]);
      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
    });

    it('re-requests the last real page when the current one no longer exists', () => {
      component.onPage({ page: 3, pageSize: 10 });
      focusService.getFocusCriteriaDefnList.calls.reset();
      // The list shrank to one page while we were on page 3.
      focusService.getFocusCriteriaDefnList.and.returnValue(listOf(activeRow({ OID: 1 })) as never);
      component.loadList();
      expect(focusService.getFocusCriteriaDefnList.calls.allArgs()).toEqual([
        [FocusDefnCriteriaOrigin.Focus, 3, 10, ''],
        [FocusDefnCriteriaOrigin.Focus, 1, 10, ''],
      ]);
      expect(component.currentPage()).toBe(1);
      expect(component.pageRows().length).toBe(1);
    });

    it('does not loop when the server reports no pages at all', () => {
      focusService.getFocusCriteriaDefnList.and.returnValue(
        pageOf([], { total: 0, pageCount: 0 }) as never
      );
      component.loadList(4);
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledTimes(1);
      expect(component.pageRows()).toEqual([]);
      expect(component.currentPage()).toBe(4);
    });
  });

  // ── 6. pill lifecycle ──────────────────────────────────────────────────────────────────────

  describe('pill lifecycle (cases 11, 12, 14)', () => {
    it('registers the pill under the FD| key', () => {
      init();
      expect(openItemsService.registerItem).toHaveBeenCalledWith(
        'Focus Definition',
        '',
        '/focus-study-definition',
        'FD|'
      );
    });

    it('restores the rows and the view state on a pill switch-back WITHOUT calling the API', () => {
      openItemsService.getItemIndexByProp.and.returnValue(3);
      sessionStore.set('OpenItems|3', {
        pageRows: [activeRow({ OID: 999, Name: 'RESTORED' })],
        total: 41,
        pageCount: 5,
        searchTerm: 'alp',
        currentPage: 2,
        pageSize: 25,
        sort: { field: 'Name', order: -1 },
      });

      init();

      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
      expect(component.pageRows().map((r) => r.Name)).toEqual(['RESTORED']);
      expect(component.total()).toBe(41);
      expect(component.pageCount()).toBe(5);
      expect(component.searchTerm()).toBe('alp');
      expect(component.currentPage()).toBe(2);
      expect(component.pageSize()).toBe(25);
      expect(component.sort()).toEqual({ field: 'Name', order: -1 });
      expect(openItemsService.setItemRoute).toHaveBeenCalledWith(3, '/focus-study-definition');
    });

    it('still fetches when the snapshot carries view state but no rows', () => {
      openItemsService.getItemIndexByProp.and.returnValue(3);
      sessionStore.set('OpenItems|3', { pageRows: [], searchTerm: 'alp', currentPage: 2, pageSize: 25 });

      init();

      // A snapshot written before the first response landed must not leave an empty grid behind.
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledWith(
        FocusDefnCriteriaOrigin.Focus,
        2,
        25,
        'alp'
      );
    });

    it('defaults missing fields to sensible values on restore', () => {
      openItemsService.getItemIndexByProp.and.returnValue(3);
      // Snapshot missing searchTerm, currentPage, pageSize, sort, pageCount, and pageRows is undefined
      sessionStore.set('OpenItems|3', { total: 5 });

      init();

      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
      expect(component.pageSize()).toBe(10);
      expect(component.sort()).toBeNull();
      // restored stays false because pageRows is falsy
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalled();
    });

    it('handles a snapshot with pageRows but missing pageCount', () => {
      openItemsService.getItemIndexByProp.and.returnValue(3);
      sessionStore.set('OpenItems|3', {
        pageRows: [activeRow({ OID: 999 })],
        total: 10,
        // pageCount missing
      });

      init();

      expect(component.pageCount()).toBe(0);
      expect(component.pageRows().length).toBe(1);
    });

    it('stores exactly the view state it can restore', () => {
      init();
      const stored = component['getDataToStore']();
      expect(Object.keys(stored).sort()).toEqual(
        ['currentPage', 'pageCount', 'pageRows', 'pageSize', 'searchTerm', 'sort', 'total'].sort()
      );
    });

    it('purges itself and returns to the previous route when its own pill is closed', () => {
      init();
      openItemsService.pillCloseEvent.next({ id: component.footerItemIndex });
      expect(openItemsService.removeItem).toHaveBeenCalledWith(component.footerItemIndex);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('ignores a close event for another pill', () => {
      init();
      openItemsService.pillCloseEvent.next({ id: component.footerItemIndex + 5 });
      expect(router.navigate).not.toHaveBeenCalled();
    });

    // A pill switch destroys this component (shouldReuseRoute is false), so ngOnDestroy is the only
    // hook that still holds the rows — without it there is nothing for the restore path to read.
    it('snapshots the page on destroy, so a pill switch has something to restore', () => {
      openItemsService.getItemIndexByProp.and.returnValue(3);
      init();

      component.ngOnDestroy();

      const saved = sessionStore.get('OpenItems|3') as FocusStudyDefnListEntity;
      expect(saved.pageRows).toEqual([activeRow()]);
      expect(saved.currentPage).toBe(1);
      expect(saved.pageSize).toBe(10);
    });

    it('does NOT snapshot on destroy after its own pill was closed', () => {
      openItemsService.getItemIndexByProp.and.returnValue(3);
      init();

      openItemsService.pillCloseEvent.next({ id: component.footerItemIndex });
      component.ngOnDestroy();

      // `closeForm` purged the key; re-saving would resurrect a closed pill's data.
      expect(sessionStore.has('OpenItems|3')).toBe(false);
    });

    // AB#1780054 — this lazy module's modals are not reached by AuthenticationService.logout().
    it('closes its open modals on destroy once the user has been logged out', () => {
      init();
      authService.isUserLoggedIn.and.returnValue(false);
      modalService.getModalsCount.and.returnValue(1);

      component.ngOnDestroy();

      expect(modalService.hide).toHaveBeenCalledOnceWith();
    });

    it('leaves modals open on an ordinary destroy (pill switch / Create) while logged in', () => {
      init();
      modalService.getModalsCount.and.returnValue(1);

      component.ngOnDestroy();

      expect(modalService.hide).not.toHaveBeenCalled();
    });
  });

  // ── 7. permissions ─────────────────────────────────────────────────────────────────────────

  describe('permissions (cases 24, 24h)', () => {
    it('gates Export on FDE, never on FD or FDI', () => {
      init();
      const exportItem = component.rowMenu().find((i) => i.id === 'export');
      expect(exportItem).toBeTruthy();
      // canExport is a computed signal — reading `hidden` alone does not evaluate it, calling it does.
      exportItem.hidden(activeRow());
      // Last arg is moduleFunction=false — FDE is a button-level capability and is deliberately not in
      // functionList, so passing true would AND in isFunctionSupported() and hide Export for everyone.
      expect(authService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        MidasFunctions.FDE,
        true,
        false,
        false,
        false
      );
      const codesAsked = authService.hasFunctionOrWorklistFunctionSecurity.calls
        .allArgs()
        .map((args) => args[0] as string);
      expect(codesAsked).not.toContain(MidasFunctions.FDI);
    });

    it('hides Export rather than disabling it for permission when FDE is absent', () => {
      grantedCodes = [MidasFunctions.FD];
      init();
      const exportItem = component.rowMenu().find((i) => i.id === 'export');
      expect(exportItem.hidden(activeRow())).toBe(true);
      // `disabled` still exists — it now also gates on status (Active-only, see isExportable) — but
      // that is a data rule, not this permission, so it must not additionally disable for FDE.
      expect(exportItem.disabled?.(activeRow())).toBeFalsy();
    });

    it('hides Duplicate and Deactivate/Activate without FD, and never disables them for permission', () => {
      grantedCodes = [];
      init();
      expect(component.rowMenu().find((i) => i.id === 'duplicate').hidden(activeRow())).toBe(true);
      expect(component.rowMenu().find((i) => i.id === 'toggle-active').hidden(activeRow())).toBe(true);
      // View qualifying criteria is not permission-gated
      expect(component.rowMenu().find((i) => i.id === 'view-criteria').hidden).toBeUndefined();
    });

    it('hides Create Focus Study without FD but always shows Help', () => {
      grantedCodes = [];
      init();
      expect(component.toolbarActions().map((a) => a.id)).toEqual(['help']);
    });

    // Import has its own node — FDI (see FOCUS_IMPORT_CODE) — rather than riding on FDE. FD stays
    // forbidden: FD is every definition writer, and granting Import to all of them would be too broad.
    it('gates Import on FDI, not on FD', () => {
      expect(FOCUS_IMPORT_CODE).toBe(MidasFunctions.FDI);
      expect(FOCUS_IMPORT_CODE).not.toBe(MidasFunctions.FD);
    });

    it('hides Import for a user who has FD but not FDI', () => {
      grantedCodes = [MidasFunctions.FD];
      init();
      expect(component.toolbarActions().map((a) => a.id)).toEqual(['create', 'help']);
    });

    it('shows Import once FDI is granted, and asks for it as a button-level code', () => {
      grantedCodes = [MidasFunctions.FD, FOCUS_IMPORT_CODE];
      init();
      expect(component.toolbarActions().map((a) => a.id)).toEqual(['import', 'create', 'help']);
      // moduleFunction=false: Import is a capability check, so isFunctionSupported would otherwise
      // veto it for everyone if ANDed in.
      expect(authService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        FOCUS_IMPORT_CODE,
        true,
        false,
        false,
        false
      );
    });

    it('disables Deactivate for a system focus, which is a data rule not a permission', () => {
      init();
      const toggle = component.rowMenu().find((i) => i.id === 'toggle-active');
      expect(toggle.disabled(activeRow({ SystemFocus: true }))).toBe(true);
      expect(toggle.disabled(activeRow())).toBe(false);
    });

    // AB#1793203: Duplicate carries the same `SystemFocus` data rule as Deactivate.
    it('disables Duplicate for a system focus, which is a data rule not a permission', () => {
      init();
      const duplicate = component.rowMenu().find((i) => i.id === 'duplicate');
      expect(duplicate.disabled(activeRow({ SystemFocus: true }))).toBe(true);
      expect(duplicate.disabled(activeRow())).toBe(false);
    });

    it('still shows Duplicate on a system focus row for a user with FD (disabled, not hidden)', () => {
      init();
      const duplicate = component.rowMenu().find((i) => i.id === 'duplicate');
      expect(duplicate.hidden(activeRow({ SystemFocus: true }))).toBe(false);
    });

    it('treats a row with no SystemFocus flag as duplicable', () => {
      init();
      const duplicate = component.rowMenu().find((i) => i.id === 'duplicate');
      expect(duplicate.disabled(activeRow({ SystemFocus: undefined }))).toBe(false);
      expect(duplicate.disabled(undefined)).toBe(false);
    });

    it('labels the toggle from the active flag, not from the displayed status', () => {
      init();
      const toggle = component.rowMenu().find((i) => i.id === 'toggle-active');
      const label = toggle.text as (row: unknown) => string;
      expect(label(activeRow())).toBe('Deactivate');
      expect(label(activeRow({ Name: 'ALPHA@' }))).toBe('Activate');
      // a Draft row still shows the underlying verb
      expect(label(activeRow({ Draft: true, Name: 'ALPHA@' }))).toBe('Activate');
    });

    it('switches the icon between si-power (Activate) and si-power-off (Deactivate)', () => {
      init();
      const toggle = component.rowMenu().find((i) => i.id === 'toggle-active');
      const iconFn = toggle.icon as (row: unknown) => string;
      expect(iconFn(activeRow())).toBe('si-power-off');
      expect(iconFn(activeRow({ Name: 'ALPHA@' }))).toBe('si-power');
    });
  });

  // ── 8. deactivate / activate + the lock contract ───────────────────────────────────────────

  describe('deactivate / activate and the unlock contract (cases 16, 17, 21, 22, 23)', () => {
    beforeEach(() => init());

    it('appends exactly one @ on deactivate and saves with saveOnly 0', () => {
      // deactivate() mutates the freshly re-fetched server DTO (getUserFormDefinition), not the row
      // handed to onRowMenu — the row is only a key. The default mock above (`init()`'s beforeEach)
      // returns activeRow({ LockID: 77 }), i.e. Name 'ALPHA STUDY', regardless of the row passed here.
      component.onRowMenu({ id: 'toggle-active', row: activeRow({ Name: 'ALPHA' }) });
      const [payload, saveOnly] = focusService.setUserFormDefinition.calls.mostRecent().args;
      expect((payload as FocusCriteriaDefn).Name).toBe('ALPHA STUDY@');
      expect(saveOnly).toBe(0);
      expect(toastService.genericToast).toHaveBeenCalledWith('Focus study deactivated', '', 'success');
    });

    it('does not double-append the @ if the server copy already carries one', () => {
      focusService.getUserFormDefinition.and.returnValue(of(activeRow({ Name: 'ALPHA@', LockID: 77 }) as never) as never);
      component['deactivate'](activeRow({ OID: 11, Name: 'ALPHA' }));
      expect((focusService.setUserFormDefinition.calls.mostRecent().args[0] as FocusCriteriaDefn).Name).toBe('ALPHA@');
    });

    it('strips every trailing @ on activate', () => {
      focusService.getUserFormDefinition.and.returnValue(of(activeRow({ Name: 'ALPHA@@', LockID: 77 }) as never) as never);
      component.onRowMenu({ id: 'toggle-active', row: activeRow({ Name: 'ALPHA@' }) });
      expect((focusService.setUserFormDefinition.calls.mostRecent().args[0] as FocusCriteriaDefn).Name).toBe('ALPHA');
      expect(toastService.genericToast).toHaveBeenCalledWith('Focus study activated', '', 'success');
    });

    it('reloads the list after a mutation rather than patching the row', () => {
      focusService.getFocusCriteriaDefnList.calls.reset();
      component.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledTimes(1);
    });

    it('releases the lock with the GET\'s LockID on success (case 21)', () => {
      component.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(lockingService.removeLock).toHaveBeenCalledWith(77);
      expect(component.loading()).toBe(false);
    });

    it('releases the lock when the save fails (case 22)', () => {
      focusService.setUserFormDefinition.and.returnValue(throwError(() => new Error('nope')) as never);
      component.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(lockingService.removeLock).toHaveBeenCalledWith(77);
      expect(toastService.genericToast).toHaveBeenCalledWith('Action failed', '', 'warning');
      expect(component.loading()).toBe(false);
    });

    it('aborts on LockMessage, still unlocks, and never saves (case 23)', () => {
      focusService.getUserFormDefinition.and.returnValue(
        of(activeRow({ LockID: 77, LockMessage: 'Locked by SMITH' }) as never) as never
      );
      component.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(focusService.setUserFormDefinition).not.toHaveBeenCalled();
      expect(lockingService.removeLock).toHaveBeenCalledWith(77);
      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot complete action', 'Locked by SMITH', 'warning');
      expect(component.loading()).toBe(false);
    });

    it('does not attempt an unlock when the GET returned no LockID', () => {
      focusService.getUserFormDefinition.and.returnValue(of(activeRow({ LockID: 0 }) as never) as never);
      component.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    // `LockID: 0` above is a *present* zero, so it takes the left side of `dto?.LockID ?? 0`. A DTO
    // that omits the field entirely is the only thing that exercises the fallback — and it must reach
    // the same "nothing to release" outcome rather than calling removeLock(undefined).
    it('does not attempt an unlock when the GET omits LockID entirely', () => {
      const dto = activeRow() as unknown as Record<string, unknown>;
      delete dto['LockID'];
      focusService.getUserFormDefinition.and.returnValue(of(dto as never) as never);
      component.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(focusService.setUserFormDefinition).toHaveBeenCalled();
    });

    it('refuses to mutate a non-positive OID', () => {
      component.onRowMenu({ id: 'toggle-active', row: activeRow({ OID: 0 }) });
      expect(focusService.getUserFormDefinition).not.toHaveBeenCalled();
    });

    it('handles a DTO with no Name on deactivate', () => {
      focusService.getUserFormDefinition.and.returnValue(of({ OID: 11, LockID: 77 } as never) as never);
      component['deactivate'](activeRow({ OID: 11 }));
      const payload = focusService.setUserFormDefinition.calls.mostRecent().args[0] as FocusCriteriaDefn;
      expect(payload.Name).toBe('@');
    });

    it('handles a DTO with no Name on activate', () => {
      focusService.getUserFormDefinition.and.returnValue(of({ OID: 11, LockID: 77 } as never) as never);
      component['activate'](activeRow({ OID: 11, Name: 'ALPHA@' }));
      const payload = focusService.setUserFormDefinition.calls.mostRecent().args[0] as FocusCriteriaDefn;
      expect(payload.Name).toBe('');
    });

    // ── the toggle's audit row ──────────────────────────────────────────────────────────────────
    //
    // Activate/Deactivate is the same write a save inside the editor performs, so it posts the same
    // `Modify` row. Legacy has no headless toggle — `btnAddActDeact_Click` only flips the `@` and
    // marks the form dirty — so legacy's row is the editor's ordinary save row, and moving the
    // toggle to the listing dropped it.

    describe('audit row', () => {
      const postedLog = (): AccessLog => accesslogService.addAuditLog.calls.mostRecent().args[0] as AccessLog;

      it('posts exactly one Modify entry row on deactivate', () => {
        component.onRowMenu({ id: 'toggle-active', row: activeRow() });
        expect(accesslogService.addAuditLog).toHaveBeenCalledTimes(1);
        const log = postedLog();
        expect(log.Action).toBe(AccessLogAction.Modify);
        expect(log.DataSaved).toBe(true);
        // Never `false`: Cache reads OID on an exit row as a raw ^MPLOG subscript and rewrites that
        // row instead of appending, which is what made repeat saves invisible in the audit report.
        expect(log.EntryLog).toBe(true);
        expect(log.OID).toBe(11);
        expect(log.FunctionCode).toBe(MidasFunctions.FD);
        expect(log.Application).toBe(AccessLogApplication.Web);
      });

      it('posts exactly one Modify entry row on activate too', () => {
        focusService.getUserFormDefinition.and.returnValue(of(activeRow({ Name: 'ALPHA@', LockID: 77 }) as never) as never);
        component.onRowMenu({ id: 'toggle-active', row: activeRow({ Name: 'ALPHA@' }) });
        expect(accesslogService.addAuditLog).toHaveBeenCalledTimes(1);
        expect(postedLog().Action).toBe(AccessLogAction.Modify);
      });

      // The name as *saved*, not as listed — the row has to show the `@` state the action produced.
      it('logs the post-mutation name, with the @ appended, on deactivate', () => {
        component.onRowMenu({ id: 'toggle-active', row: activeRow({ Name: 'ALPHA STUDY' }) });
        expect(postedLog().FocusName).toBe('ALPHA STUDY@');
      });

      it('logs the post-mutation name, with the @ stripped, on activate', () => {
        focusService.getUserFormDefinition.and.returnValue(of(activeRow({ Name: 'ALPHA@@', LockID: 77 }) as never) as never);
        component.onRowMenu({ id: 'toggle-active', row: activeRow({ Name: 'ALPHA@' }) });
        expect(postedLog().FocusName).toBe('ALPHA');
      });

      it('logs an empty name rather than undefined when the saved payload has none', () => {
        focusService.getUserFormDefinition.and.returnValue(of({ OID: 11, LockID: 77 } as never) as never);
        component['activate'](activeRow({ OID: 11, Name: 'ALPHA@' }));
        expect(postedLog().FocusName).toBe('');
      });

      // activate/deactivate always yield a string Name, so the `payload?.Name ?? ''` fallback is only
      // reachable through mutateDefinition itself with a mutator that drops Name.
      it('logs an empty name when the mutator returns a payload without Name', () => {
        component['mutateDefinition'](11, () => ({ OID: 11 }) as never, 'done');
        expect(postedLog().FocusName).toBe('');
      });

      it('defaults a missing OID and name to 0 and empty in the Modify row', () => {
        component['logMutateAccess'](null as never, null as never, MidasFunctions.FD);
        expect(postedLog().OID).toBe(0);
        expect(postedLog().FocusName).toBe('');
      });

      it('posts before the toast and the refetch', () => {
        focusService.getFocusCriteriaDefnList.calls.reset();
        toastService.genericToast.calls.reset();
        const order: string[] = [];
        accesslogService.addAuditLog.and.callFake(() => {
          order.push('audit');
          return of(1) as never;
        });
        toastService.genericToast.and.callFake(() => order.push('toast'));
        focusService.getFocusCriteriaDefnList.and.callFake(() => {
          order.push('reload');
          return listOf(activeRow()) as never;
        });
        component.onRowMenu({ id: 'toggle-active', row: activeRow() });
        expect(order).toEqual(['audit', 'toast', 'reload']);
      });

      // Posted from the save's `next`, not before it: a toggle the lock rejected made no change and
      // must not be audited as one.
      it('posts no row when the toggle aborts on LockMessage', () => {
        focusService.getUserFormDefinition.and.returnValue(
          of(activeRow({ LockID: 77, LockMessage: 'Locked by SMITH' }) as never) as never
        );
        component.onRowMenu({ id: 'toggle-active', row: activeRow() });
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('posts no row when the save fails', () => {
        focusService.setUserFormDefinition.and.returnValue(throwError(() => new Error('nope')) as never);
        component.onRowMenu({ id: 'toggle-active', row: activeRow() });
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('posts no row when the OID is non-positive and nothing is fetched', () => {
        component.onRowMenu({ id: 'toggle-active', row: activeRow({ OID: 0 }) });
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('survives an audit POST failure — the toggle still completes', () => {
        accesslogService.addAuditLog.and.returnValue(throwError(() => new Error('audit down')) as never);
        const consoleError = spyOn(console, 'error');
        expect(() => component.onRowMenu({ id: 'toggle-active', row: activeRow() })).not.toThrow();
        expect(consoleError).toHaveBeenCalled();
        expect(toastService.genericToast).toHaveBeenCalledWith('Focus study deactivated', '', 'success');
      });
    });
  });

  // ── 9. duplicate ───────────────────────────────────────────────────────────────────────────

  describe('duplicate (cases 24a–24g, 23a)', () => {
    beforeEach(() => init());

    const openDuplicate = (row = activeRow({ Name: 'ALPHA STUDY@' })): void => {
      component.onRowMenu({ id: 'duplicate', row });
    };

    it('opens the modal and requests nothing until the user confirms', () => {
      openDuplicate();
      expect(shownModals[0].component).toBe(DuplicateFocusStudyModalComponent);
      expect(focusService.userFormDefnCopy).not.toHaveBeenCalled();
      expect(focusService.setUserFormDefinition).not.toHaveBeenCalled();
    });

    it('prefills the full, un-clipped, uppercased "COPY OF <name>" and never truncates it', () => {
      const longName = 'A'.repeat(40);
      openDuplicate(activeRow({ Name: longName }));
      const initial = (shownModals[0].options as { initialState: Record<string, unknown> }).initialState;
      expect(initial['proposedName']).toBe(`COPY OF ${longName}`);
      expect((initial['proposedName'] as string).length).toBeGreaterThan(35);
      expect(initial['sourceName']).toBe(longName);
    });

    it('passes the source flags and the source type through to the modal', () => {
      openDuplicate(activeRow({ AuthenticationRequired: true, DisplayDeactivatedItems: true, Preview: false }));
      const initial = (shownModals[0].options as { initialState: Record<string, unknown> }).initialState;
      expect(initial['sourceType']).toBe(FocusDefnType.Process);
      expect(initial['authentication']).toBe(true);
      expect(initial['displayDeactivatedItems']).toBe(true);
      expect(initial['preview']).toBe(false);
      // the computed/elapsed-fields flag is deliberately read nowhere
      expect(Object.keys(initial)).not.toContain('hasComputedOrElapsedFields');
    });

    // AB#1793203: `onRowMenuSelect` does not re-check `disabled`, so `duplicate()` guards on its own.
    it('opens no modal and requests nothing for a system focus', () => {
      openDuplicate(activeRow({ SystemFocus: true }));
      expect(shownModals.length).toBe(0);
      expect(focusService.userFormDefnCopy).not.toHaveBeenCalled();
      expect(focusService.setUserFormDefinition).not.toHaveBeenCalled();
    });

    it('still opens the modal for a non-system focus', () => {
      openDuplicate(activeRow({ SystemFocus: false }));
      expect(shownModals.length).toBe(1);
      expect(shownModals[0].component).toBe(DuplicateFocusStudyModalComponent);
    });

    it('is in Focus mode for the FD listing', () => {
      openDuplicate();
      const initial = (shownModals[0].options as { initialState: Record<string, unknown> }).initialState;
      expect(initial['isRDE']).toBe(false);
    });

    it('opens in RDE mode with the RDE type label on the RDE listing', () => {
      fixture.componentRef.setInput('config', {
        ...FD_LIST_CONFIG,
        origin: FocusDefnCriteriaOrigin.RemoteDataEntry,
        typeLabel: () => 'Risk',
      });
      openDuplicate();
      const initial = (shownModals[0].options as { initialState: Record<string, unknown> }).initialState;
      expect(initial['isRDE']).toBe(true);
      expect(initial['sourceType']).toBe('Risk');
    });

    it('copies server-side via UserFormDefnCopy with the source type, then saves the new name', () => {
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({
        name: 'COPY OF ALPHA STUDY',
        authentication: true,
        displayDeactivatedItems: false,
        preview: true,
      });

      expect(focusService.userFormDefnCopy).toHaveBeenCalledWith(11, FocusDefnType.Process);
      const payload = focusService.setUserFormDefinition.calls.mostRecent().args[0] as FocusCriteriaDefn;
      expect(payload.Name).toBe('COPY OF ALPHA STUDY');
      expect(payload.Draft).toBe(true);
      expect(payload.AuthenticationRequired).toBe(true);
      expect(payload.DisplayDeactivatedItems).toBe(false);
      expect(payload.Preview).toBe(true);
    });

    it('lists the copy instead of opening it, and reloads', () => {
      const navigate = spyOn(component['nv'], 'navigate');
      focusService.getFocusCriteriaDefnList.calls.reset();
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({
        name: 'COPY',
        authentication: false,
        displayDeactivatedItems: false,
        preview: false,
      });
      expect(navigate).not.toHaveBeenCalled();
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledTimes(1);
      expect(toastService.genericToast).toHaveBeenCalledWith('Focus study duplicated', '', 'success');
    });

    it('releases the copy call\'s own lock, on success and on failure', () => {
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY' });
      expect(lockingService.removeLock).toHaveBeenCalledWith(88);

      lockingService.removeLock.calls.reset();
      focusService.setUserFormDefinition.and.returnValue(throwError(() => new Error('x')) as never);
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY' });
      expect(lockingService.removeLock).toHaveBeenCalledWith(88);
      expect(toastService.genericToast).toHaveBeenCalledWith('Duplicate failed', '', 'warning');
    });

    it('handles a copy DTO with no LockID', () => {
      focusService.userFormDefnCopy.and.returnValue(of({ OID: 0 } as never) as never);
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY' });
      // lockId defaults to 0, so removeLock is not called
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });

    it('handles a null copy payload gracefully', () => {
      focusService.userFormDefnCopy.and.returnValue(of(null as never) as never);
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY' });
      // buildDuplicateSavePayload spreads `copy ?? {}`, so it survives
      expect(focusService.setUserFormDefinition).toHaveBeenCalled();
    });

    it('does not consult LockMessage — Duplicate is not gated on the source lock (case 23a)', () => {
      focusService.userFormDefnCopy.and.returnValue(
        of(activeRow({ OID: 0, LockID: 88, LockMessage: 'Locked by SMITH' }) as never) as never
      );
      openDuplicate();
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY' });
      expect(focusService.setUserFormDefinition).toHaveBeenCalled();
      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Cannot complete action',
        'Locked by SMITH',
        'warning'
      );
    });

    it('refuses to duplicate a non-positive OID', () => {
      openDuplicate(activeRow({ OID: 0 }));
      expect(modalService.show).not.toHaveBeenCalled();
    });

    // ── the duplicate's audit row ───────────────────────────────────────────────────────────
    //
    // A duplicate is audited exactly as creating a new focus study: ONE `Create` entry row naming
    // the COPY, posted from the listing itself because the copy is never opened as a pill.

    describe('audit row', () => {
      const confirmDuplicate = (name = 'COPY OF ALPHA STUDY'): void => {
        openDuplicate();
        (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name });
      };

      const postedLog = (): AccessLog => accesslogService.addAuditLog.calls.mostRecent().args[0] as AccessLog;

      it('posts exactly one Create entry row for the copy', () => {
        confirmDuplicate();
        expect(accesslogService.addAuditLog).toHaveBeenCalledTimes(1);
        const log = postedLog();
        expect(log.Action).toBe(AccessLogAction.Create);
        expect(log.DataSaved).toBe(true);
        // Never `false`: Cache takes OID on an exit row as a raw ^MPLOG subscript and rewrites THAT
        // row rather than appending, which is what made repeat saves invisible in the audit report.
        expect(log.EntryLog).toBe(true);
      });

      it('names the copy, not the source, and files it under FD', () => {
        confirmDuplicate('COPY OF ALPHA STUDY');
        const log = postedLog();
        expect(log.FocusName).toBe('COPY OF ALPHA STUDY');
        // `FD` — the function a new definition is opened under. Not FDE/FDI, which gate
        // Export/Import only.
        expect(log.FunctionCode).toBe(MidasFunctions.FD);
        expect(log.Application).toBe(AccessLogApplication.Web);
      });

      it('defaults a missing name and OID to empty and 0 in the Create row', () => {
        component['logDuplicateAccess'](null as never, null as never, MidasFunctions.FD);
        expect(postedLog().FocusName).toBe('');
        expect(postedLog().OID).toBe(0);
      });

      it('carries the OID the save allocated for the copy', () => {
        focusService.setUserFormDefinition.and.returnValue(of(4242) as never);
        confirmDuplicate();
        expect(postedLog().OID).toBe(4242);
      });

      it('falls back to OID 0 when the save returns nothing', () => {
        focusService.setUserFormDefinition.and.returnValue(of(null) as never);
        confirmDuplicate();
        expect(postedLog().OID).toBe(0);
      });

      it('posts before the toast and the refetch', () => {
        focusService.getFocusCriteriaDefnList.calls.reset();
        toastService.genericToast.calls.reset();
        const order: string[] = [];
        accesslogService.addAuditLog.and.callFake(() => {
          order.push('audit');
          return of(1) as never;
        });
        toastService.genericToast.and.callFake(() => order.push('toast'));
        focusService.getFocusCriteriaDefnList.and.callFake(() => {
          order.push('reload');
          return listOf(activeRow()) as never;
        });
        confirmDuplicate();
        expect(order).toEqual(['audit', 'toast', 'reload']);
      });

      it('posts no row when the duplicate save fails', () => {
        focusService.setUserFormDefinition.and.returnValue(throwError(() => new Error('x')) as never);
        confirmDuplicate();
        expect(accesslogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('survives an audit POST failure — the duplicate still completes', () => {
        accesslogService.addAuditLog.and.returnValue(throwError(() => new Error('audit down')) as never);
        const consoleError = spyOn(console, 'error');
        expect(() => confirmDuplicate()).not.toThrow();
        expect(consoleError).toHaveBeenCalled();
        expect(toastService.genericToast).toHaveBeenCalledWith('Focus study duplicated', '', 'success');
      });
    });
  });

  // ── 10. export ─────────────────────────────────────────────────────────────────────────────

  describe('export (cases 18, 23b)', () => {
    beforeEach(() => init());

    it('exports by the stored name and never consults the lock', () => {
      // Only an Active row is exportable (isExportable), and Active — by definition here — never
      // carries the deactivated `@` suffix, so the stored name and the row's raw Name always agree.
      component.onRowMenu({ id: 'export', row: activeRow({ Name: 'ALPHA' }) });
      expect(focusService.focusExport).toHaveBeenCalledWith('ALPHA');
      expect(focusService.getUserFormDefinition).not.toHaveBeenCalled();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(component.loading()).toBe(false);
    });

    it('refuses to export a deactivated row', () => {
      component.onRowMenu({ id: 'export', row: activeRow({ Name: 'ALPHA@' }) });
      expect(focusService.focusExport).not.toHaveBeenCalled();
    });

    it('toasts rather than downloading when the server returns nothing', () => {
      focusService.focusExport.and.returnValue(of(null as never) as never);
      component.onRowMenu({ id: 'export', row: activeRow() });
      expect(toastService.genericToast).toHaveBeenCalledWith('Export failed', '', 'warning');
    });

    it('toasts on an export error and clears the spinner', () => {
      focusService.focusExport.and.returnValue(throwError(() => new Error('x')) as never);
      component.onRowMenu({ id: 'export', row: activeRow() });
      expect(toastService.genericToast).toHaveBeenCalledWith('Export failed', '', 'warning');
      expect(component.loading()).toBe(false);
    });

    it('refuses to export a row with no OID or no name', () => {
      component.onRowMenu({ id: 'export', row: activeRow({ OID: 0 }) });
      component.onRowMenu({ id: 'export', row: activeRow({ Name: '' }) });
      expect(focusService.focusExport).not.toHaveBeenCalled();
    });

    /**
     * `si-export`, not `si-download` (AB#1765616). The design's glyph is the tray with a gapped top
     * edge and the arrow pointing *up out of* it; `si-download` is the same tray with the arrow
     * pointing down *into* it, which reads as "save a file here" rather than "send this out of the
     * system". `si-upload`/`si-share` draw an unbroken tray and do not match either.
     */
    it('uses the si-export glyph, not si-download', () => {
      const exportItem = component.rowMenu().find((i) => i.id === 'export');
      expect(exportItem.icon).toBe('si-export');
      expect(exportItem.icon).not.toBe('si-download');
    });

    /**
     * Names created today cannot carry these (`noInvalidFormNameCharacters`), but names stored before
     * that rule can, and they would download as an illegal file name.
     */
    describe('a name with path-reserved characters', () => {
      const expectRefusalToast = (): void =>
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'Cannot export focus because the focus name contains unsupported characters: \\ / : * ? < > | ".',
          'Rename the focus and try again.',
          'error'
        );

      EXPORT_BLOCKED_NAME_CHARACTERS.forEach((char) => {
        it(`spends no request and toasts for \`${char}\``, () => {
          const saveAsSpy = spyOn(fileSaver, 'saveAs');
          component.onRowMenu({ id: 'export', row: activeRow({ Name: `ALPHA${char}BETA` }) });

          expect(focusService.focusExport).not.toHaveBeenCalled();
          expect(saveAsSpy).not.toHaveBeenCalled();
          expectRefusalToast();
        });
      });

      it('names every blocked character, not just the one found', () => {
        component.onRowMenu({ id: 'export', row: activeRow({ Name: 'ALPHA/BETA' }) });
        // The message is a fixed sentence listing the whole rule, so it reads the same whichever
        // character tripped it — the user renames once rather than one character per attempt.
        const [header] = toastService.genericToast.calls.mostRecent().args;
        EXPORT_BLOCKED_NAME_CHARACTERS.forEach((char) => expect(header).toContain(char));
      });

      it('leaves the Export menu item enabled so the click can be answered', () => {
        // Deliberately not folded into `isExportable`: a greyed-out item gives no reason, and unlike
        // Draft/Deactivated this one is the user's to fix.
        const exportItem = component.rowMenu().find((i) => i.id === 'export');
        expect(exportItem.disabled(activeRow({ Name: 'ALPHA/BETA' }))).toBe(false);
      });

      it('still exports a name holding only legal characters', () => {
        const saveAsSpy = spyOn(fileSaver, 'saveAs');
        component.onRowMenu({ id: 'export', row: activeRow({ Name: 'ALPHA (2026) #1 - 50%' }) });

        expect(focusService.focusExport).toHaveBeenCalledWith('ALPHA (2026) #1 - 50%');
        expect(saveAsSpy).toHaveBeenCalled();
      });

      it('does not block on the characters its message never names', () => {
        // `^ ~` are refused on entry but are legal in a file name, so export has no reason to stop
        // on them — and the toast does not list them. `"` is not in that group: it is path-reserved,
        // so it is blocked and named like the rest.
        const saveAsSpy = spyOn(fileSaver, 'saveAs');
        component.onRowMenu({ id: 'export', row: activeRow({ Name: 'ALPHA^BETA~GAMMA' }) });

        expect(focusService.focusExport).toHaveBeenCalledWith('ALPHA^BETA~GAMMA');
        expect(saveAsSpy).toHaveBeenCalled();
      });
    });
  });

  // ── 11. import ─────────────────────────────────────────────────────────────────────────────

  describe('import (cases 19, 20, 23b)', () => {
    beforeEach(() => init());

    const pick = (name: string): Event =>
      ({
        target: { files: [new File(['<xml/>'], name)], value: name },
      }) as unknown as Event;

    const confirmWith = (value: string): void => {
      lastModalRef.content['formsaved'] = value === 'Import';
      lastModalRef.content['value'] = value;
      modalService.onHidden.next('');
    };

    it('clicks the hidden file input when Import is triggered from the toolbar', () => {
      // Capture the input element reference
      fixture.detectChanges();
      const inputEl = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
      if (inputEl) {
        spyOn(inputEl, 'click');
        component.onAction('import');
        expect(inputEl.click).toHaveBeenCalled();
        expect(inputEl.value).toBe('');
      }
    });

    it('rejects a non-XML file before any request or confirmation', () => {
      component.onImportFileSelected(pick('definition.txt'));
      expect(modalService.show).not.toHaveBeenCalled();
      expect(focusService.focusImportFileUpload).not.toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import requires an XML file',
        'definition.txt is not an .xml file.',
        'warning'
      );
    });

    it('does nothing when the picker is dismissed with no file', () => {
      component.onImportFileSelected({ target: { files: [] } } as unknown as Event);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('confirms first and uploads only on Import', () => {
      component.onImportFileSelected(pick('study.xml'));
      expect(shownModals[0].component).toBe(MessageComponent);
      expect(
        (shownModals[0].options as { initialState: Record<string, unknown> }).initialState['message']
      ).toBe('Import study.xml? This action cannot be undone.');

      confirmWith('Import');
      expect(focusService.focusImportFileUpload).toHaveBeenCalled();
      expect(focusService.focusImport).toHaveBeenCalledWith({ FileOID: 501, FocusFileName: 'study.xml' });
    });

    it('issues nothing on Cancel', () => {
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Cancel');
      expect(focusService.focusImportFileUpload).not.toHaveBeenCalled();
    });

    it('reads the outcome from the typed DTO and reloads on success', () => {
      focusService.getFocusCriteriaDefnList.calls.reset();
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith('File Imported Successfully', '', 'success');
      expect(focusService.getFocusCriteriaDefnList).toHaveBeenCalledTimes(1);
    });

    it('reports Success: false as a failure without reloading', () => {
      focusService.focusImport.and.returnValue(of({ Success: false, Message: 'bad file' }) as never);
      focusService.getFocusCriteriaDefnList.calls.reset();
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith('Import failed', 'bad file', 'warning');
      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
    });

    it('reports Success: false with no Message as a failure', () => {
      focusService.focusImport.and.returnValue(of({ Success: false } as never) as never);
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith('Import failed', '', 'warning');
    });

    /**
     * A duplicate name gets the offending focus named, which legacy's fixed sentence never did. The
     * name is the file's own minus the extension — the same value `FocusImport` is keyed on — so no
     * extra round-trip is needed.
     */
    it('names the offending focus when the failure is a duplicate name', () => {
      focusService.focusImport.and.returnValue(
        of({
          Success: false,
          Status: FocusImportStatus.DuplicateName,
          Message: 'A Focus Definition with this name already exists.',
        }) as never
      );
      component.onImportFileSelected(pick('Readmissions Study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import failed',
        'A Focus Definition with this name, Readmissions Study, already exists',
        'warning'
      );
    });

    it('strips the extension case-insensitively', () => {
      focusService.focusImport.and.returnValue(
        of({ Success: false, Status: FocusImportStatus.DuplicateName }) as never
      );
      component.onImportFileSelected(pick('Study.XML'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import failed',
        'A Focus Definition with this name, Study, already exists',
        'warning'
      );
    });

    /**
     * The status is the whole gate — the proxy already parses Cache's sentence into it, so the message
     * text is never matched here. Every other status shows what Cache returned, verbatim.
     */
    it('shows the server message verbatim for every non-duplicate status', () => {
      focusService.focusImport.and.returnValue(
        of({
          Success: false,
          Status: FocusImportStatus.IncorrectFormat,
          Message: 'The file is not in the correct format.',
        }) as never
      );
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import failed',
        'The file is not in the correct format.',
        'warning'
      );
    });

    it('falls back to an empty detail when a failure carries no status and no message', () => {
      focusService.focusImport.and.returnValue(of({ Success: false } as never) as never);
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith('Import failed', '', 'warning');
    });

    it('toasts and clears the spinner when the upload errors', () => {
      focusService.focusImportFileUpload.and.returnValue(throwError(() => new Error('x')) as never);
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(toastService.genericToast).toHaveBeenCalledWith('Import failed', '', 'warning');
      expect(component.loading()).toBe(false);
    });

    it('never consults the record lock', () => {
      component.onImportFileSelected(pick('study.xml'));
      confirmWith('Import');
      expect(focusService.getUserFormDefinition).not.toHaveBeenCalled();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });
  });

  // ── 11b. import discrepancy report ────────────────────────────────────────────────────────

  /**
   * The dictionary/term discrepancy outcome (AB#1765190). Legacy prompts *"View discrepancies now?"*
   * and shells the report out to Notepad; the browser has none, so the report downloads
   * unconditionally and the toast says so. Cache's own sentence for this status points at a Standard
   * Report that is not reachable from this app, so it is deliberately **not** surfaced.
   */
  describe('import discrepancy report (AB#1765190)', () => {
    beforeEach(() => init());

    const pick = (name: string): Event =>
      ({
        target: { files: [new File(['<xml/>'], name)], value: name },
      }) as unknown as Event;

    const confirmImport = (): void => {
      lastModalRef.content['formsaved'] = true;
      lastModalRef.content['value'] = 'Import';
      modalService.onHidden.next('');
    };

    const row = (over: Partial<FocusImportDiscrepancy> = {}): FocusImportDiscrepancy => ({
      Kind: 'Mismatched',
      DictionaryNumber: '12',
      DictionaryName: 'Payer',
      TermCode: 'AET',
      TermDescription: 'Aetna',
      ...over,
    });

    const importReturns = (discrepancies: FocusImportDiscrepancy[] | undefined): void => {
      focusService.focusImport.and.returnValue(
        of({
          Success: false,
          Status: FocusImportStatus.MissingDictionariesOrTerms,
          Message: 'One or more dictionaries or terms are missing. Run "Focus Import Discrepancies" Standard Report for more details',
          Discrepancies: discrepancies,
        }) as never
      );
    };

    it('downloads the report and says so, instead of echoing Cache\'s unreachable-report message', () => {
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      importReturns([row()]);
      component.onImportFileSelected(pick('study.xml'));
      confirmImport();

      expect(saveAsSpy).toHaveBeenCalled();
      expect(saveAsSpy.calls.mostRecent().args[0] instanceof Blob).toBe(true);
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import failed',
        'Discrepancies exist between the source and destination. The discrepancy report has been downloaded automatically.',
        'warning'
      );
      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Import failed',
        jasmine.stringMatching(/Standard Report/),
        'warning'
      );
    });

    it('stamps the file name the way legacy did', () => {
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      importReturns([row()]);
      component.onImportFileSelected(pick('study.xml'));
      confirmImport();

      expect(saveAsSpy.calls.mostRecent().args[1] as string).toMatch(
        /^FocusImportExport\d{1,2}-\d{1,2}-\d{4} \d{1,2}-\d{2}-\d{2} (AM|PM)\.txt$/
      );
    });

    /** Nothing was imported (Cache's `IMPORTSTATUS = 2`), so no success toast and no refetch. */
    it('does not reload the list or claim success', () => {
      spyOn(fileSaver, 'saveAs');
      focusService.getFocusCriteriaDefnList.calls.reset();
      importReturns([row()]);
      component.onImportFileSelected(pick('study.xml'));
      confirmImport();

      expect(focusService.getFocusCriteriaDefnList).not.toHaveBeenCalled();
      expect(toastService.genericToast).not.toHaveBeenCalledWith('File Imported Successfully', '', 'success');
      expect(component.loading()).toBe(false);
    });

    /**
     * An empty report reads as "no problems found", which is worse than admitting we cannot list them —
     * the server drops unparseable rows silently, so an empty list means the payload was lost.
     */
    it('admits the report could not be read rather than downloading an empty one', () => {
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      importReturns([]);
      component.onImportFileSelected(pick('study.xml'));
      confirmImport();

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import failed',
        'Discrepancies exist between the source and destination, but the discrepancy report could not be read.',
        'warning'
      );
    });

    it('treats an absent Discrepancies array the same as an empty one', () => {
      const saveAsSpy = spyOn(fileSaver, 'saveAs');
      importReturns(undefined);
      component.onImportFileSelected(pick('study.xml'));
      confirmImport();

      expect(saveAsSpy).not.toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Import failed',
        'Discrepancies exist between the source and destination, but the discrepancy report could not be read.',
        'warning'
      );
    });

    // ---- the report body, ported write-for-write from FocusExportImport.vb:261-304 ----

    const build = (rows: FocusImportDiscrepancy[], fileName = 'study.xml'): string =>
      component['buildDiscrepancyReport'](rows, fileName);

    const MISMATCHED_REASON =
      'Reason: The following items are mismatched - code exists in the destination area but the description is different or is inactive';
    const MISSING_REASON = 'Reason: The following items are missing from the destination area';

    it('reproduces the legacy layout byte-for-byte, blank lines included', () => {
      expect(build([row()])).toBe(
        'Attempted to copy study.xml\r\n' +
          'Focus was not copied\r\n' +
          'Please resolve discrepancies prior to copying\r\n' +
          '\r\n\r\n' +
          `${MISMATCHED_REASON}\r\n` +
          '\r\n\r\n' +
          `Dictionary\t${'12'.padEnd(5)}${' '.repeat(16)}${'Payer'.padEnd(45)}\r\n\r\n` +
          `Code: ${'AET'.padEnd(15)}${' '.repeat(16)}Desc: ${'Aetna'.padEnd(210)}\r\n\r\n` +
          '\r\n\r\n' +
          `${MISSING_REASON}\r\n` +
          '\r\n\r\n'
      );
    });

    /** Both `Reason:` headers are emitted even when their half is empty — the reader needs to see it
     * was considered. */
    it('emits both Reason headers when only one kind has rows', () => {
      const report = build([row({ Kind: 'Missing' })]);
      expect(report).toContain(MISMATCHED_REASON);
      expect(report).toContain(MISSING_REASON);
      // The single Missing row lands after the Missing header, not the Mismatched one.
      expect(report.indexOf('Code: AET')).toBeGreaterThan(report.indexOf(MISSING_REASON));
    });

    it('files each row under its own Kind section only', () => {
      const report = build([
        row({ Kind: 'Mismatched', TermCode: 'MH1' }),
        row({ Kind: 'Missing', TermCode: 'MG1' }),
      ]);
      expect(report.indexOf('Code: MH1')).toBeGreaterThan(report.indexOf(MISMATCHED_REASON));
      expect(report.indexOf('Code: MH1')).toBeLessThan(report.indexOf(MISSING_REASON));
      expect(report.indexOf('Code: MG1')).toBeGreaterThan(report.indexOf(MISSING_REASON));
    });

    it('ignores a row whose Kind the server did not decode', () => {
      const report = build([row({ Kind: undefined, TermCode: 'ZZZ' }), row({ Kind: 'XX', TermCode: 'YYY' })]);
      expect(report).not.toContain('ZZZ');
      expect(report).not.toContain('YYY');
    });

    /** The sub-header is written only when the dictionary *number* changes (legacy's running
     * comparison seeded with a single space), which relies on Cache's `$ORDER` ordering. */
    it('writes the Dictionary sub-header once per dictionary, and again when the number changes', () => {
      const report = build([
        row({ DictionaryNumber: '12', DictionaryName: 'Payer', TermCode: 'A' }),
        row({ DictionaryNumber: '12', DictionaryName: 'Payer', TermCode: 'B' }),
        row({ DictionaryNumber: '13', DictionaryName: 'Service', TermCode: 'C' }),
      ]);
      expect(report.match(/Dictionary\t/g)?.length).toBe(2);
      expect(report).toContain('Payer');
      expect(report).toContain('Service');
    });

    it('re-emits the sub-header in the second section — the comparison resets per section', () => {
      const report = build([
        row({ Kind: 'Mismatched', DictionaryNumber: '12' }),
        row({ Kind: 'Missing', DictionaryNumber: '12' }),
      ]);
      expect(report.match(/Dictionary\t/g)?.length).toBe(2);
    });

    it('treats a missing dictionary number as a change from the seeded space', () => {
      const report = build([row({ DictionaryNumber: undefined, DictionaryName: undefined })]);
      expect(report).toContain(`Dictionary\t${''.padEnd(5)}`);
    });

    // ---- ToLen (FocusExportImport.vb:328-342) ----

    const toLen = (value: string, length: number): string => component['toLen'](value, length);

    it('writes a blank code and description when the term carries neither', () => {
      const report = build([row({ TermCode: undefined, TermDescription: undefined })]);
      expect(report).toContain(`Code: ${' '.repeat(15)}${' '.repeat(16)}Desc: ${' '.repeat(210)}\r\n`);
    });

    it('pads a short value to the column width', () => {
      expect(toLen('AET', 15)).toBe('AET'.padEnd(15));
    });

    it('truncates a value longer than the column width', () => {
      expect(toLen('ABCDEFGH', 5)).toBe('ABCDE');
    });

    it('leaves a value of exactly the column width alone', () => {
      expect(toLen('ABCDE', 5)).toBe('ABCDE');
    });

    /** Legacy tests the 120-char wrap **first** and returns early, so a long value is wrapped rather
     * than truncated to `length`. */
    it('wraps past 120 chars under a 43-space indent instead of truncating', () => {
      const long = 'x'.repeat(130);
      expect(toLen(long, 15)).toBe(`${'x'.repeat(120)}\r\n${' '.repeat(43)}${'x'.repeat(10)}`);
    });

    /** The wrap is `> 120`, not `>= 120`, so a value of exactly 120 falls through to the ordinary
     * pad/truncate branch and is cut to the column width. */
    it('does not wrap at exactly 120 chars', () => {
      expect(toLen('x'.repeat(120), 15)).toBe('x'.repeat(15));
      expect(toLen('x'.repeat(121), 15)).toContain('\r\n');
    });

    it('treats a null value as empty', () => {
      expect(toLen(null as unknown as string, 3)).toBe('   ');
    });

    // ---- the file-name stamp (FocusExportImport.vb:244-248) ----

    const stamp = (d: Date): string => component['reportTimestamp'](d);

    it('stamps m-d-yyyy with a 12-hour clock and zero-padded minutes and seconds', () => {
      expect(stamp(new Date(2026, 8, 28, 10, 29, 53))).toBe('9-28-2026 10-29-53 AM');
    });

    it('renders midnight as 12 AM and noon as 12 PM', () => {
      expect(stamp(new Date(2026, 0, 1, 0, 5, 6))).toBe('1-1-2026 12-05-06 AM');
      expect(stamp(new Date(2026, 0, 1, 12, 0, 0))).toBe('1-1-2026 12-00-00 PM');
    });

    it('renders an afternoon hour on the 12-hour clock', () => {
      expect(stamp(new Date(2026, 11, 31, 23, 59, 59))).toBe('12-31-2026 11-59-59 PM');
    });
  });

  // ── 12. qualifying criteria + help ─────────────────────────────────────────────────────────

  describe('qualifying criteria and help (cases 25, 26)', () => {
    beforeEach(() => init());

    // AB#1796516 — the title carries the stored name verbatim, `@` included, matching the Name column.
    it('opens the existing qualifying-criteria modal with the listing name and the OID', () => {
      component.onRowMenu({ id: 'view-criteria', row: activeRow({ OID: 11, Name: 'ALPHA@' }) });
      expect(shownModals[0].component).toBe(QualifyingCreteriaModalComponent);
      const initial = (shownModals[0].options as { initialState: Record<string, unknown> }).initialState;
      expect(initial['FocusID']).toBe(11);
      expect(initial['title']).toBe(quickMenu.qcDisplay + 'ALPHA@');
    });

    it('titles an active definition with its plain name', () => {
      component.onRowMenu({ id: 'view-criteria', row: activeRow({ OID: 12, Name: 'BETA' }) });
      const initial = (shownModals[0].options as { initialState: Record<string, unknown> }).initialState;
      expect(initial['title']).toBe(quickMenu.qcDisplay + 'BETA');
    });

    it('does not open the criteria modal for a non-positive OID', () => {
      component.onRowMenu({ id: 'view-criteria', row: activeRow({ OID: 0 }) });
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('routes Help through the shared help service', () => {
      component.onAction('help');
      expect(helpService.loadHelpDocument).toHaveBeenCalled();
    });

    it('ignores an unknown toolbar action and an unknown row action', () => {
      expect(() => component.onAction('nope')).not.toThrow();
      expect(() => component.onRowMenu({ id: 'nope', row: activeRow() })).not.toThrow();
      expect(() => component.onRowMenu(null)).not.toThrow();
    });
  });

  // ── 13. rows and cleanup ──────────────────────────────────────────────────────────────────

  describe('rows and teardown (cases 29, 30)', () => {
    it('lists exactly what the API returned — no padding, no Type coercion', () => {
      init();
      expect(component.pageRows()).toEqual([activeRow()]);
    });

    it('an OID 0 row can neither be opened nor mutated (CF-024)', () => {
      const navigate = spyOn(component['nv'], 'navigate');
      const mockRow = activeRow({ OID: 0 });
      component.onRowActivate(mockRow);
      component.onRowMenu({ id: 'toggle-active', row: mockRow });
      expect(navigate).not.toHaveBeenCalled();
      expect(focusService.getUserFormDefinition).not.toHaveBeenCalled();
    });

    it('unsubscribes on destroy', () => {
      init();
      const unsub = spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(unsub).toHaveBeenCalled();
    });

    it('survives a fixture destroy after init', fakeAsync(() => {
      init();
      fixture.destroy();
      tick();
      expect(true).toBe(true);
    }));
  });

  // ── RDE config hooks (Task 11.11, embedded by RdeDefinitionListComponent) ──────────────────

  describe('RDE config hooks (canCreate / rowCode / rowVisible / typeLabel / showViewCriteria)', () => {
    const riskRow = (over: Partial<FocusCriteriaDefn> = {}): FocusCriteriaDefn =>
      activeRow({ OID: 21, Name: 'RISK ONE', Origin: FocusDefnCriteriaOrigin.RiskManagement, ...over });
    const prRow = (over: Partial<FocusCriteriaDefn> = {}): FocusCriteriaDefn =>
      activeRow({ OID: 22, Name: 'PR ONE', Origin: FocusDefnCriteriaOrigin.PatientRelations, ...over });

    /** Mirrors the RDE host's config: only Risk is granted, so Patient Relations resolves to no code. */
    const rdeConfig = (over: Partial<DefinitionListConfig> = {}): DefinitionListConfig => ({
      ...FD_LIST_CONFIG,
      origin: FocusDefnCriteriaOrigin.RemoteDataEntry,
      componentKey: 'RDED|',
      createLabel: 'Create RDE',
      createCode: MidasFunctions.RDED,
      itemNoun: 'Remote Data Entry definition',
      showImport: false,
      showExport: false,
      showViewCriteria: false,
      canCreate: () => true,
      rowCode: (row) => (row?.Origin === FocusDefnCriteriaOrigin.RiskManagement ? MidasFunctions.RDEDR : undefined),
      rowVisible: (row) => row?.Origin === FocusDefnCriteriaOrigin.RiskManagement,
      typeLabel: (row) => (row?.Origin === FocusDefnCriteriaOrigin.RiskManagement ? 'Risk' : ''),
      ...over,
    });

    const useRde = (over: Partial<DefinitionListConfig> = {}): void => {
      fixture.componentRef.setInput('config', rdeConfig(over));
    };

    const postedLog = (): AccessLog => accesslogService.addAuditLog.calls.mostRecent().args[0] as AccessLog;

    beforeEach(() => {
      // No FD: every RDE gate below must come from the config, never from FD's canDefine().
      grantedCodes = [];
    });

    it('offers Create from the config gate, not from FD', () => {
      useRde();
      init();
      expect(component.toolbarActions().map((a) => a.id)).toEqual(['create', 'help']);
      expect(component.toolbarActions()[0].text).toBe('Create RDE');
    });

    it('withholds Create when the config gate refuses, even with FD granted', () => {
      grantedCodes = [MidasFunctions.FD];
      useRde({ canCreate: () => false });
      init();
      expect(component.toolbarActions().map((a) => a.id)).toEqual(['help']);
    });

    it('lists only the rows the config accepts', () => {
      focusService.getFocusCriteriaDefnList.and.returnValue(listOf(riskRow(), prRow()) as never);
      useRde();
      init();
      expect(component.pageRows().map((r) => r.OID)).toEqual([21]);
    });

    it('shows the config type label in the Type column (cell and sort value)', () => {
      useRde();
      const typeColumn = component.columns.find((c) => c.field === 'Type');
      expect(typeColumn.value(riskRow())).toBe('Risk');
      expect(typeColumn.value(prRow())).toBe('');
    });

    it('keeps the raw Type field for FD, with no value override', () => {
      expect(component.columns.find((c) => c.field === 'Type').value).toBeUndefined();
    });

    it('drops View qualifying criteria when the config says so', () => {
      useRde();
      init();
      expect(component.rowMenu().map((i) => i.id)).toEqual(['duplicate', 'toggle-active', 'export']);
    });

    it('gates Duplicate and Activate/Deactivate on the row resolving to a granted code', () => {
      useRde();
      init();
      const duplicate = component.rowMenu().find((i) => i.id === 'duplicate');
      const toggle = component.rowMenu().find((i) => i.id === 'toggle-active');
      expect(duplicate.hidden(riskRow())).toBe(false);
      expect(toggle.hidden(riskRow())).toBe(false);
      expect(duplicate.hidden(prRow())).toBe(true);
      expect(toggle.hidden(prRow())).toBe(true);
    });

    it('opens a row under its own per-type code', () => {
      useRde();
      init();
      const navigate = spyOn(component['nv'], 'navigate');
      component.onRowActivate(riskRow());
      const args = navigate.calls.mostRecent().args;
      expect(args[0]).toBe(MidasFunctions.RDEDR);
      expect(args[8]).toBe(21);
    });

    it('refuses to open a row with no granted code and says why, never falling back to another code', () => {
      useRde();
      init();
      const navigate = spyOn(component['nv'], 'navigate');
      const save = spyOn(component, 'saveDataToSessionStorage');
      component.onRowActivate(prRow());
      expect(navigate).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalledWith(DEFINITION_NO_ACCESS_MESSAGE, '', 'warning');
    });

    it('audits deactivate and activate under the row\'s own code, with the config noun', () => {
      useRde();
      init();
      component.onRowMenu({ id: 'toggle-active', row: riskRow() });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.RDEDR);
      expect(toastService.genericToast).toHaveBeenCalledWith('Remote Data Entry definition deactivated', '', 'success');

      component.onRowMenu({ id: 'toggle-active', row: riskRow({ Name: 'RISK ONE@' }) });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.RDEDR);
      expect(toastService.genericToast).toHaveBeenCalledWith('Remote Data Entry definition activated', '', 'success');
    });

    it('audits a duplicate under the source row\'s own code', () => {
      useRde();
      init();
      component.onRowMenu({ id: 'duplicate', row: riskRow() });
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY OF RISK ONE' });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.RDEDR);
      expect(postedLog().FocusName).toBe('COPY OF RISK ONE');
    });

    it('files the audit under the listing createCode (RDED) when a write reaches a row that resolves to no code', () => {
      // The menu hides these items for such a row; this is the defensive `?? config().createCode` fallback (engg-task 11.12; was a hard-coded FD).
      useRde();
      init();
      component.onRowMenu({ id: 'toggle-active', row: prRow() });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.RDED);

      component.onRowMenu({ id: 'toggle-active', row: prRow({ Name: 'PR ONE@' }) });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.RDED);

      component.onRowMenu({ id: 'duplicate', row: prRow() });
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY OF PR ONE' });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.RDED);
    });
  });

  // ── Medical Records Definition support (engg-task 11.12) ──────────────────────────────────────

  describe('Medical Records Definition (MRS) config', () => {
    const mrsConfig: DefinitionListConfig = {
      ...FD_LIST_CONFIG,
      createCode: MidasFunctions.MRS,
      showType: false,
    };

    it('hides the Type column when config.showType is false', () => {
      const testFixture = TestBed.createComponent(FocusStudyDefinitionListComponent);
      testFixture.componentRef.setInput('config', mrsConfig);
      testFixture.detectChanges();
      const cols = testFixture.componentInstance.columns;
      expect(cols.map((c) => c.field)).toEqual(['Name', 'LastUpdate', 'Status']);
      expect(cols.find((c) => c.field === 'Type')).toBeUndefined();
    });

    it('widens Name to 63% when Type is hidden, keeping other columns at 14.5%', () => {
      const testFixture = TestBed.createComponent(FocusStudyDefinitionListComponent);
      testFixture.componentRef.setInput('config', mrsConfig);
      testFixture.detectChanges();
      const widths = testFixture.componentInstance.columns.map((c) => c.width);
      expect(widths).toEqual(['63%', '14.5%', '14.5%']);
      expect(testFixture.componentInstance.columns[0].field).toBe('Name');
    });

    it('auditCodeForRow falls back to the config createCode when rowCode returns undefined', () => {
      const configWithUndefinedRowCode = {
        ...mrsConfig,
        rowCode: () => undefined,
      };
      const testFixture = TestBed.createComponent(FocusStudyDefinitionListComponent);
      testFixture.componentRef.setInput('config', configWithUndefinedRowCode);
      testFixture.detectChanges();
      const postedLog = (): AccessLog => accesslogService.addAuditLog.calls.mostRecent().args[0] as AccessLog;
      testFixture.componentInstance.onRowMenu({ id: 'toggle-active', row: activeRow() });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.MRS);
    });

    it('audits a duplicate under the MRS code the rowCode hook resolves', () => {
      const testFixture = TestBed.createComponent(FocusStudyDefinitionListComponent);
      testFixture.componentRef.setInput('config', { ...mrsConfig, rowCode: () => MidasFunctions.MRS });
      testFixture.detectChanges();
      const postedLog = (): AccessLog => accesslogService.addAuditLog.calls.mostRecent().args[0] as AccessLog;
      testFixture.componentInstance.onRowMenu({ id: 'duplicate', row: activeRow() });
      (lastModalRef.content['confirmed'] as Subject<unknown>).next({ name: 'COPY OF ALPHA' });
      expect(postedLog().FunctionCode).toBe(MidasFunctions.MRS);
    });
  });
});
