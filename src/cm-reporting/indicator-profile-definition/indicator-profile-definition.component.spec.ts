import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { MidasFunctions } from 'projects/cm-midas-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { IndicatorProfileDefnService } from 'src/cm-services/reporting/indicator-profile-defn.service';
import { IndicatorProfileRow } from 'src/cm-model/indicator-profile-definition';
import { Paging } from 'src/cm-model/public-api';
import { IndicatorProfileDefinitionComponent } from './indicator-profile-definition.component';

describe('IndicatorProfileDefinitionComponent', () => {
  let component: IndicatorProfileDefinitionComponent;
  let fixture: ComponentFixture<IndicatorProfileDefinitionComponent>;

  let pillCloseEvent: Subject<{ id: number; closeDirtyForm?: boolean }>;
  let lastSavedProfileOID$: BehaviorSubject<number>;

  const openItemsServiceMock = {
    getItemList: jasmine.createSpy('getItemList').and.returnValue([{ route: '/home' }]),
    registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    removeItem: jasmine.createSpy('removeItem'),
    getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
    selectItem: jasmine.createSpy('selectItem'),
    accessArray: [] as number[],
    get pillCloseEvent() {
      return pillCloseEvent.asObservable();
    },
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show').and.returnValue({ content: {} }),
    onHide: new Subject<void>(),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
    url: '/reporting/indicator-profile-definition/DINP',
    routeReuseStrategy: { shouldReuseRoute: null as ((...args: unknown[]) => boolean) | null },
  };

  const fieldRulesServiceMock = { showRules$: of(false) };

  const routeMock = {
    snapshot: { paramMap: { get: jasmine.createSpy('get').and.returnValue(null) } },
  };

  const patientServiceMock = { clearPatient: jasmine.createSpy('clearPatient') };
  const spinnerServiceMock = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
    // The real `<ngx-spinner>` in the template calls this itself on ngOnInit — its instance is created as part
    // of initial view creation, independent of fixture.detectChanges(), so this must be mocked even though no
    // test here interacts with the spinner's own subscription.
    getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({ show: false })),
  };
  const toastServiceMock = { genericToast: jasmine.createSpy('genericToast') };

  /** A `Paging` with a real `WorkID`, matching what a live `DictLookupExecute` first page returns. */
  const samplePaging = (overrides: Partial<Paging> = {}): Paging => ({
    TotalCases: 0,
    TotalBatches: 0,
    BatchNumber: 1,
    WorkID: 999,
    SelectedBatch: 1,
    ...overrides,
  });

  const profileServiceMock = {
    loadProfilesPage: jasmine
      .createSpy('loadProfilesPage')
      .and.returnValue(of({ items: [], paging: samplePaging(), truncated: false })),
    pageProfiles: jasmine
      .createSpy('pageProfiles')
      .and.returnValue(of({ items: [], paging: samplePaging(), truncated: false })),
    searchAllProfiles: jasmine.createSpy('searchAllProfiles').and.returnValue(of({ items: [], truncated: false })),
    setDuplicateSourceName: jasmine.createSpy('setDuplicateSourceName'),
    get: jasmine.createSpy('get').and.returnValue(of(null)),
    delete: jasmine.createSpy('delete').and.returnValue(of(true)),
    releaseLock: jasmine.createSpy('releaseLock').and.returnValue(of(true)),
    notifyProfileChanged: jasmine.createSpy('notifyProfileChanged'),
    get lastSavedProfileOID$() {
      return lastSavedProfileOID$.asObservable();
    },
  };

  const accessLogServiceMock = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
  };

  const sampleRow: IndicatorProfileRow = { OID: 10, Code: 'PROF-010', Name: 'Risk Profile', Title: '', LastModified: '' };

  beforeEach(async () => {
    pillCloseEvent = new Subject();
    lastSavedProfileOID$ = new BehaviorSubject<number>(0);
    // Fresh every test: a module-scoped Subject would let a `.next()` in test N re-fire a subscription a
    // stale component instance from an EARLIER test never tore down, corrupting later, unrelated tests.
    modalServiceMock.onHide = new Subject<void>();

    [
      openItemsServiceMock.getItemList,
      openItemsServiceMock.registerItem,
      openItemsServiceMock.setItemRoute,
      openItemsServiceMock.removeItem,
      openItemsServiceMock.getItemIndexByProp,
      openItemsServiceMock.selectItem,
      modalServiceMock.show,
      routerMock.navigate,
      routeMock.snapshot.paramMap.get,
      patientServiceMock.clearPatient,
      spinnerServiceMock.show,
      spinnerServiceMock.hide,
      toastServiceMock.genericToast,
      profileServiceMock.loadProfilesPage,
      profileServiceMock.pageProfiles,
      profileServiceMock.searchAllProfiles,
      profileServiceMock.setDuplicateSourceName,
      profileServiceMock.get,
      profileServiceMock.delete,
      profileServiceMock.releaseLock,
      profileServiceMock.notifyProfileChanged,
      accessLogServiceMock.setAccessLogAction,
      accessLogServiceMock.addAuditLog,
    ].forEach((spy) => spy.calls.reset());
    openItemsServiceMock.getItemList.and.returnValue([{ route: '/home' }]);
    openItemsServiceMock.registerItem.and.returnValue(1);
    openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
    openItemsServiceMock.accessArray = [];
    modalServiceMock.show.and.returnValue({ content: {} });
    routeMock.snapshot.paramMap.get.and.returnValue(null);
    profileServiceMock.loadProfilesPage.and.returnValue(of({ items: [], paging: samplePaging(), truncated: false }));
    profileServiceMock.pageProfiles.and.returnValue(of({ items: [], paging: samplePaging(), truncated: false }));
    profileServiceMock.searchAllProfiles.and.returnValue(of({ items: [], truncated: false }));
    profileServiceMock.get.and.returnValue(of(null));
    profileServiceMock.delete.and.returnValue(of(true));
    profileServiceMock.releaseLock.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [IndicatorProfileDefinitionComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: IndicatorProfileDefnService, useValue: profileServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        // `cm-form-header` (used in the landing template) injects HelpService itself — its instance is created
        // as part of initial view creation, independent of fixture.detectChanges(), so a provider is required
        // even though no test here calls a help-related method directly.
        { provide: HelpService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IndicatorProfileDefinitionComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------
  // ngOnInit
  // ---------------------------------------------------------------------------
  describe('ngOnInit', () => {
    // CF-030: a non-patient Reporting screen must drop any patient a previous pill left behind.
    it('should clear patient context on initialization', () => {
      component.ngOnInit();
      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
    });

    // A Favorite / mega-menu click re-navigates to this same path; routeReuseStrategy must be disabled.
    it('should disable route reuse', () => {
      component.ngOnInit();
      expect(routerMock.routeReuseStrategy.shouldReuseRoute?.(null as never, null as never)).toBeFalse();
    });

    // No FunctionCode route param — defaults to DINP.
    it('should default functionCode to DINP when the route carries none', () => {
      routeMock.snapshot.paramMap.get.and.returnValue(null);
      component.ngOnInit();
      expect(component['functionCode']).toBe(MidasFunctions.DINP);
    });

    // Fresh pill (not restored from storage), no committed search — browses via loadProfilesPage.
    it('should run the initial browse load on a fresh pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(-1); // forces a brand-new pill, not a restore
      component.ngOnInit();
      expect(profileServiceMock.loadProfilesPage).toHaveBeenCalled();
      expect(profileServiceMock.searchAllProfiles).not.toHaveBeenCalled();
    });

    // A restored pill (an existing pill matched by route/componentKey) rehydrates search/sort from storage.
    it('should restore searchInput/searchText/sortField/sortOrder from storage on a restored pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1); // an existing pill is found -> fromStorage=true
      spyOn(component, 'getStoredData').and.returnValue({ search: 'cardia', sortField: 'Code', sortOrder: -1 } as never);
      component.ngOnInit();
      expect(component['searchInput']()).toBe('cardia');
      expect(component['searchText']()).toBe('cardia');
      expect(component['sortField']()).toBe('Code');
      expect(component['sortOrder']()).toBe(-1);
    });

    // A restored search commits straight into search mode — the bulk-fetch path, not browse paging.
    it('should restore into search mode (searchAllProfiles) when a non-empty search was stored', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: 'cardia', sortField: '', sortOrder: 1, currentPage: 1 } as never);
      component.ngOnInit();
      expect(profileServiceMock.searchAllProfiles).toHaveBeenCalledWith('cardia');
      expect(profileServiceMock.loadProfilesPage).not.toHaveBeenCalled();
    });

    // LastModified round-trips through storage too, same as Code.
    it('should restore sortField LastModified from storage on a restored pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: 'LastModified', sortOrder: 1 } as never);
      component.ngOnInit();
      expect(component['sortField']()).toBe('LastModified');
    });

    // An explicit prior Name sort also round-trips — distinct from the neutral '' case below.
    it('should restore an explicitly-stored Name sort from storage on a restored pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: 'Name', sortOrder: -1 } as never);
      component.ngOnInit();
      expect(component['sortField']()).toBe('Name');
      expect(component['sortOrder']()).toBe(-1);
    });

    // A restored pill with no actual stored data (e.g. first-ever restore) must not throw and keeps defaults.
    it('should keep default search/sort when a restored pill has no stored data', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue(null as never);
      component.ngOnInit();
      expect(component['searchInput']()).toBe('');
      expect(component['sortField']()).toBe('');
    });

    // AB#1783028: a stored-but-neutral sortField ('' — nothing was ever actually sorted) must survive the
    // restore unchanged, not get coerced into 'Name'.
    it('should restore the neutral (never-sorted) sortField as empty, not coerce it to Name', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1 } as never);
      component.ngOnInit();
      expect(component['sortField']()).toBe('');
    });

    // AB#1788060/AB#1790102: the page the user left the browse list on must survive a pill restore — walked
    // via pageProfiles once loadProfilesPage's own page-1/WorkID response lands.
    it('should walk to a restored browse page via pageProfiles once page 1 has a WorkID', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({ items: [sampleRow], paging: samplePaging({ TotalBatches: 5, TotalCases: 50 }), truncated: false })
      );
      profileServiceMock.pageProfiles.and.returnValue(
        of({ items: [{ ...sampleRow, OID: 99 }], paging: samplePaging({ TotalBatches: 5, BatchNumber: 3 }), truncated: false })
      );
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1, currentPage: 3 } as never);
      component.ngOnInit();
      expect(profileServiceMock.pageProfiles).toHaveBeenCalledWith('page', 999, 3);
      expect(component['currentPage']()).toBe(3);
      expect(component['browseRows']()).toEqual([{ ...sampleRow, OID: 99 }]);
    });

    // A restored browse page beyond the (now smaller) result set clamps to the real last page instead of
    // walking somewhere that doesn't exist.
    it('should clamp a restored browse page that is now out of range for the loaded result set', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({ items: [sampleRow], paging: samplePaging({ TotalBatches: 1, TotalCases: 1 }), truncated: false })
      );
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1, currentPage: 5 } as never);
      component.ngOnInit();
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
      expect(component['currentPage']()).toBe(1);
    });

    // A restored search page clamps to the full matched set's own last page, purely client-side.
    it('should clamp a restored search-mode page to the matched set\'s own last page', () => {
      const items = Array.from({ length: 12 }, (_, i) => ({ ...sampleRow, OID: i + 1 }));
      profileServiceMock.searchAllProfiles.and.returnValue(of({ items, truncated: false }));
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: 'risk', sortField: '', sortOrder: 1, currentPage: 9 } as never);
      component.ngOnInit();
      // 12 items / pageSize 10 => last page is 2.
      expect(component['currentPage']()).toBe(2);
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
    });

    // A falsy/never-set stored page (0) must not be treated as a real restore target.
    it('should not restore a stored currentPage of 0', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1, currentPage: 0 } as never);
      component.ngOnInit();
      expect(component['currentPage']()).toBe(1);
    });

    // The pill "X" must close the page: save, remove the pill, go home.
    it('should close the page when its own pill close event fires', () => {
      component.ngOnInit();
      component['footerItemIndex'] = 1;
      pillCloseEvent.next({ id: 1 });
      expect(openItemsServiceMock.removeItem).toHaveBeenCalledWith(1);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    // A different pill's close event must not affect this page.
    it('should ignore a pill close event for a different pill', () => {
      component.ngOnInit();
      component['footerItemIndex'] = 1;
      pillCloseEvent.next({ id: 2 });
      expect(openItemsServiceMock.removeItem).not.toHaveBeenCalledWith(1);
    });

    // AB#1790102 follow-up: a `BehaviorSubject` already holding a non-zero OID (left over from an earlier
    // save/delete anywhere this session) replays that value synchronously on subscribe. `skip(1)` must drop
    // that replay so it doesn't fire a second, redundant loadData() right alongside the explicit initial one.
    it('should NOT re-load from a saved OID already on the subject when this instance subscribes (skip(1))', () => {
      lastSavedProfileOID$.next(55);
      profileServiceMock.loadProfilesPage.calls.reset();
      component.ngOnInit();
      // Exactly the one, explicit initial load — the replayed 55 must not have triggered a second.
      expect(profileServiceMock.loadProfilesPage).toHaveBeenCalledTimes(1);
    });

    // A genuinely later emission — this same instance's own Delete, or another pill's save while this one
    // stays mounted — must still reload in place.
    it('should re-load the list when a save/delete is reported AFTER this instance has mounted', () => {
      component.ngOnInit();
      profileServiceMock.loadProfilesPage.calls.reset();
      lastSavedProfileOID$.next(55);
      expect(profileServiceMock.loadProfilesPage).toHaveBeenCalled();
    });

    // A notification of OID 0 (unknown) must not trigger a reload.
    it('should not re-load the list when the saved OID is 0', () => {
      component.ngOnInit();
      profileServiceMock.loadProfilesPage.calls.reset();
      lastSavedProfileOID$.next(0);
      expect(profileServiceMock.loadProfilesPage).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // loadData (via ngOnInit) — browse path
  // ---------------------------------------------------------------------------
  describe('loadData — browse path', () => {
    it('should populate browseRows/browsePaging and truncated on a successful page-1 load', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({ items: [sampleRow], paging: samplePaging({ TotalCases: 1, TotalBatches: 1 }), truncated: true })
      );
      component.ngOnInit();
      expect(component['browseRows']()).toEqual([sampleRow]);
      expect(component['browsePaging']().TotalCases).toBe(1);
      expect(component['truncated']()).toBeTrue();
      expect(component['currentPage']()).toBe(1);
    });

    // "No profiles" and "the list could not be read" are different facts — a failed load announces itself.
    it('should set loadFailed, clear browseRows, and toast an error when the load fails', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(throwError(() => new Error('fail')));
      component.ngOnInit();
      expect(component['loadFailed']()).toBeTrue();
      expect(component['browseRows']()).toEqual([]);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Profiles could not be loaded',
        'Try again, or contact support.',
        'error'
      );
    });

    // A failed walk to a later page falls back to the page-1 data already in hand rather than hanging.
    it('should fall back to page-1 data when goToBrowsePage\'s pageProfiles call fails', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({ items: [sampleRow], paging: samplePaging({ TotalBatches: 5 }), truncated: false })
      );
      profileServiceMock.pageProfiles.and.returnValue(throwError(() => new Error('fail')));
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1, currentPage: 3 } as never);
      component.ngOnInit();
      expect(component['browseRows']()).toEqual([sampleRow]);
      expect(component['currentPage']()).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // loadData (via ngOnInit) — search path
  // ---------------------------------------------------------------------------
  describe('loadData — search path', () => {
    it('should populate searchRows and truncated on a successful bulk fetch', () => {
      profileServiceMock.searchAllProfiles.and.returnValue(of({ items: [sampleRow], truncated: true }));
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: 'risk', sortField: '', sortOrder: 1, currentPage: 1 } as never);
      component.ngOnInit();
      expect(component['searchRows']()).toEqual([sampleRow]);
      expect(component['truncated']()).toBeTrue();
    });

    it('should set loadFailed, clear searchRows, and toast an error when the search fails', () => {
      profileServiceMock.searchAllProfiles.and.returnValue(throwError(() => new Error('fail')));
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: 'risk', sortField: '', sortOrder: 1, currentPage: 1 } as never);
      component.ngOnInit();
      expect(component['loadFailed']()).toBeTrue();
      expect(component['searchRows']()).toEqual([]);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Profiles could not be loaded',
        'Try again, or contact support.',
        'error'
      );
    });
  });

  // ---------------------------------------------------------------------------
  // getDataToStore / pill restore
  // ---------------------------------------------------------------------------
  describe('getDataToStore', () => {
    it('should report searchText (the committed value), sortField, sortOrder, and currentPage', () => {
      component['searchInput'].set('typed-but-not-submitted');
      component['searchText'].set('cardia');
      component['sortField'].set('Code');
      component['sortOrder'].set(-1);
      component['currentPage'].set(3);
      expect(component['getDataToStore']()).toEqual({
        search: 'cardia',
        sortField: 'Code',
        sortOrder: -1,
        currentPage: 3,
      });
    });
  });

  // ---------------------------------------------------------------------------
  // Search bar: onSearchChange / onSearchSubmit / clearResults
  // ---------------------------------------------------------------------------
  describe('onSearchChange', () => {
    // `sympl-search-box` emits a plain string. AB#1790102: tracks typing only — no server call, no page reset.
    it('should accept a plain string without committing or calling the server', () => {
      component['currentPage'].set(3);
      component['onSearchChange']('anchana');
      expect(component['searchInput']()).toBe('anchana');
      expect(component['searchText']()).toBe('');
      expect(component['currentPage']()).toBe(3);
      expect(profileServiceMock.searchAllProfiles).not.toHaveBeenCalled();
    });

    // `sympl-search-box` emits `symplvalue` as a `CustomEvent` with the text in `detail`.
    it('should accept a CustomEvent with a string detail', () => {
      component['onSearchChange']({ detail: 'risk' } as unknown as CustomEvent);
      expect(component['searchInput']()).toBe('risk');
    });

    // Defensively reachable with a native input Event too.
    it('should accept a native Event, reading target.value', () => {
      const target = { value: 'defensive' } as HTMLInputElement;
      component['onSearchChange']({ target } as unknown as Event);
      expect(component['searchInput']()).toBe('defensive');
    });
  });

  describe('onSearchSubmit', () => {
    it('should commit searchInput into searchText and run a bulk search', () => {
      component['searchInput'].set('cardia');
      component['onSearchSubmit']();
      expect(component['searchText']()).toBe('cardia');
      expect(profileServiceMock.searchAllProfiles).toHaveBeenCalledWith('cardia');
    });

    // Re-submitting the same text (e.g. clicking Search again) re-runs the bulk fetch.
    it('should re-run the search even if the committed text is unchanged', () => {
      component['searchInput'].set('cardia');
      component['searchText'].set('cardia');
      component['onSearchSubmit']();
      expect(profileServiceMock.searchAllProfiles).toHaveBeenCalledWith('cardia');
    });
  });

  describe('clearResults', () => {
    it('should clear searchInput and searchText and resume browsing', () => {
      component['searchInput'].set('cardia');
      component['searchText'].set('cardia');
      component['currentPage'].set(3);
      profileServiceMock.loadProfilesPage.calls.reset();
      component['clearResults']();
      expect(component['searchInput']()).toBe('');
      expect(component['searchText']()).toBe('');
      expect(profileServiceMock.loadProfilesPage).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // onSort
  // ---------------------------------------------------------------------------
  describe('onSort', () => {
    // Clicking the already-sorted column reverses direction.
    it('should flip sortOrder when sorting the already-active field', () => {
      component['sortField'].set('Name');
      component['sortOrder'].set(1);
      component['onSort']('Name');
      expect(component['sortOrder']()).toBe(-1);
    });

    // Clicking a different column switches to it, ascending, and resets to page 1.
    it('should switch to a new field ascending and reset to page 1 when sorting a different column', () => {
      component['sortField'].set('Name');
      component['sortOrder'].set(-1);
      component['currentPage'].set(3);
      component['onSort']('Code');
      expect(component['sortField']()).toBe('Code');
      expect(component['sortOrder']()).toBe(1);
      expect(component['currentPage']()).toBe(1);
    });

    // Browsing (no committed search): the server does the sort, so toggling re-runs the browse load.
    it('should re-run the browse load when sorting while not searching', () => {
      component['searchText'].set('');
      profileServiceMock.loadProfilesPage.calls.reset();
      component['onSort']('Code');
      expect(profileServiceMock.loadProfilesPage).toHaveBeenCalled();
    });

    // Searching: the full matched set is already in memory — sort is purely client-side, no network call.
    it('should NOT call the server when sorting while a search is committed', () => {
      component['searchText'].set('risk');
      profileServiceMock.searchAllProfiles.calls.reset();
      profileServiceMock.loadProfilesPage.calls.reset();
      component['onSort']('Code');
      expect(profileServiceMock.searchAllProfiles).not.toHaveBeenCalled();
      expect(profileServiceMock.loadProfilesPage).not.toHaveBeenCalled();
    });

    // Last Modified is sortable too now that the column carries real data (D-22, landed).
    it('should switch to LastModified ascending when sorting that column', () => {
      component['sortField'].set('Name');
      component['onSort']('LastModified');
      expect(component['sortField']()).toBe('LastModified');
      expect(component['sortOrder']()).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // onPageChange
  // ---------------------------------------------------------------------------
  describe('onPageChange', () => {
    it('should ignore a click on the already-current page', () => {
      component['currentPage'].set(2);
      profileServiceMock.pageProfiles.calls.reset();
      component['onPageChange']({ detail: { page: 2 } } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
    });

    // Searching: the full matched set is already in memory — just move the client-side window.
    it('should move the window client-side without a network call while searching', () => {
      component['searchText'].set('risk');
      component['currentPage'].set(1);
      profileServiceMock.pageProfiles.calls.reset();
      component['onPageChange']({ detail: { page: 2 } } as unknown as CustomEvent);
      expect(component['currentPage']()).toBe(2);
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
    });

    // Browsing: walks the committed search's WorkID via the 'page' action.
    it('should call pageProfiles with the \'page\' action, WorkID, and target page while browsing', () => {
      component['searchText'].set('');
      component['currentPage'].set(1);
      component['browsePaging'].set(samplePaging({ WorkID: 777 }));
      profileServiceMock.pageProfiles.and.returnValue(
        of({ items: [sampleRow], paging: samplePaging({ WorkID: 777, BatchNumber: 4 }), truncated: false })
      );
      component['onPageChange']({ detail: { page: 4 } } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).toHaveBeenCalledWith('page', 777, 4);
      expect(component['browseRows']()).toEqual([sampleRow]);
      expect(component['currentPage']()).toBe(4);
    });

    // No WorkID yet (nothing loaded) — nothing to walk, so this is a no-op rather than a broken call.
    it('should do nothing while browsing if there is no WorkID yet', () => {
      component['searchText'].set('');
      component['currentPage'].set(1);
      component['browsePaging'].set(samplePaging({ WorkID: 0 }));
      component['onPageChange']({ detail: { page: 2 } } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
    });

    // A failed page-change call announces the failure without crashing.
    it('should toast an error when pageProfiles fails while browsing', () => {
      component['searchText'].set('');
      component['currentPage'].set(1);
      component['browsePaging'].set(samplePaging({ WorkID: 777 }));
      profileServiceMock.pageProfiles.and.returnValue(throwError(() => new Error('fail')));
      component['onPageChange']({ detail: { page: 2 } } as unknown as CustomEvent);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Profiles could not be loaded',
        'Try again, or contact support.',
        'error'
      );
    });

    // No detail.page at all defaults to page 1 — a no-op when already on page 1.
    it('should default to page 1 when no page is given in the event', () => {
      component['currentPage'].set(1);
      profileServiceMock.pageProfiles.calls.reset();
      component['onPageChange']({ detail: {} } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // Navigation: openProfile / createProfile / duplicateProfile
  // ---------------------------------------------------------------------------
  describe('openProfile', () => {
    it('should navigate to the given profile OID under the current function code', () => {
      component.ngOnInit();
      component['openProfile'](123);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/indicator-profile-definition/DINP/123']);
    });
  });

  describe('createProfile', () => {
    it('should navigate with a "new-<nonce>" path segment under the current function code', () => {
      component.ngOnInit();
      component['createProfile']();
      const args = routerMock.navigate.calls.mostRecent().args[0] as string[];
      expect(args[0]).toBe('/reporting/indicator-profile-definition');
      expect(args[1]).toBe(MidasFunctions.DINP);
      expect(args[2]).toMatch(/^new-\d+$/);
    });
  });

  describe('duplicateProfile', () => {
    // The pill/header "Copy of <source>" label depends on this — `…Copy`'s own response blanks Name/Code,
    // so the landing row is the only place left with the source's real name.
    it('should stash the source row\'s Name for the editor to read', () => {
      component.ngOnInit();
      component['duplicateProfile'](sampleRow);
      expect(profileServiceMock.setDuplicateSourceName).toHaveBeenCalledWith(sampleRow.Name);
    });

    it('should navigate with a "dup-<source>-<nonce>" path segment naming the source profile', () => {
      component.ngOnInit();
      component['duplicateProfile']({ ...sampleRow, OID: 77 });
      const args = routerMock.navigate.calls.mostRecent().args[0] as string[];
      expect(args[2]).toMatch(/^dup-77-\d+$/);
    });
  });

  // ---------------------------------------------------------------------------
  // deleteProfile / runDelete
  // ---------------------------------------------------------------------------
  describe('deleteProfile', () => {
    // Confirming OK runs the delete.
    it('should delete the profile when the user confirms OK', () => {
      modalServiceMock.show.and.returnValue({ content: { value: 'OK' } });
      component['deleteProfile'](sampleRow);
      modalServiceMock.onHide.next();
      expect(profileServiceMock.get).toHaveBeenCalledWith(sampleRow.OID, MidasFunctions.DINP);
    });

    // Any other response (including the default Cancel) must not run the delete.
    it('should not delete when the user cancels', () => {
      modalServiceMock.show.and.returnValue({ content: { value: 'Cancel' } });
      component['deleteProfile'](sampleRow);
      modalServiceMock.onHide.next();
      expect(profileServiceMock.get).not.toHaveBeenCalled();
    });
  });

  describe('runDelete (via deleteProfile confirm)', () => {
    const confirmDelete = (): void => {
      modalServiceMock.show.and.returnValue({ content: { value: 'OK' } });
      component['deleteProfile'](sampleRow);
      modalServiceMock.onHide.next();
    };

    // Lock contention: the delete is refused and announced; the lock is still released; delete() is never called.
    it('should refuse and announce when the profile is locked by another session', () => {
      profileServiceMock.get.and.returnValue(of({ OID: 10, LockID: 999, LockMessage: 'Held by another user' }));
      confirmDelete();
      expect(profileServiceMock.delete).not.toHaveBeenCalled();
      expect(profileServiceMock.releaseLock).toHaveBeenCalledWith(999);
    });

    // No contention — deletes, logs, toasts success, and notifies listeners (the landing grid itself).
    it('should delete, log, toast success, and notify on a clean delete', () => {
      profileServiceMock.get.and.returnValue(of({ OID: 10, LockID: 5, LockMessage: '' }));
      profileServiceMock.delete.and.returnValue(of(true));
      confirmDelete();
      expect(profileServiceMock.delete).toHaveBeenCalledWith(sampleRow.OID);
      expect(profileServiceMock.releaseLock).toHaveBeenCalledWith(5);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Profile deleted', `${sampleRow.Name} was deleted.`, 'success');
      expect(profileServiceMock.notifyProfileChanged).toHaveBeenCalledWith(sampleRow.OID);
    });

    // A failed delete call releases the lock and toasts an error, without crashing.
    it('should release the lock and toast an error when the delete call fails', () => {
      profileServiceMock.get.and.returnValue(of({ OID: 10, LockID: 5, LockMessage: '' }));
      profileServiceMock.delete.and.returnValue(throwError(() => new Error('server error')));
      confirmDelete();
      expect(profileServiceMock.releaseLock).toHaveBeenCalledWith(5);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'The profile could not be deleted',
        'Try again, or contact support.',
        'error'
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Template rendering — subtitle and Title column fallback
  // ---------------------------------------------------------------------------
  describe('template', () => {
    // The landing page must display the subtitle below the page title (prototype requirement).
    it('should render the page subtitle below the heading', () => {
      fixture.detectChanges();
      const subtitle: HTMLElement = fixture.nativeElement.querySelector('.ipd-list__subtitle');
      expect(subtitle).not.toBeNull();
      expect(subtitle.textContent).toContain('Define and manage groups of indicators for reporting profiles.');
    });

    // A row whose Title field is blank must render a dash so the column is never silently empty.
    it('should display a dash in the Title column for a row with an empty Title', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({
          items: [{ OID: 1, Code: 'C1', Name: 'Test Profile', Title: '', LastModified: '' }],
          paging: samplePaging({ TotalCases: 1, TotalBatches: 1 }),
          truncated: false,
        })
      );
      fixture.detectChanges();
      const rows: NodeListOf<HTMLTableRowElement> = fixture.nativeElement.querySelectorAll('.ipd-list__row');
      expect(rows.length).toBe(1);
      // Columns: Name(0) Code(1) Title(2) LastModified(3) Actions(4)
      const titleCell: HTMLTableCellElement = rows[0].querySelectorAll('td')[2];
      expect(titleCell.textContent?.trim()).toBe('-');
    });

    // A row with a real Title must show the value, not a dash.
    it('should display the Title value when the row carries one', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({
          items: [{ OID: 2, Code: 'C2', Name: 'Other', Title: 'My Title', LastModified: '' }],
          paging: samplePaging({ TotalCases: 1, TotalBatches: 1 }),
          truncated: false,
        })
      );
      fixture.detectChanges();
      const titleCell: HTMLTableCellElement =
        fixture.nativeElement.querySelectorAll('.ipd-list__row')[0].querySelectorAll('td')[2];
      expect(titleCell.textContent?.trim()).toBe('My Title');
    });

    it('should truncate a long Name with an ellipsis and keep the full name for the tooltip', () => {
      const longName = 'DV AHRQ Inpatient Quality Indicators (v2020):AHRQ Inpatient Quality Indicators (v2020) - Inpatients';
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({
          items: [{ OID: 4, Code: 'DV-12-3-2', Name: longName, Title: '', LastModified: '' }],
          paging: samplePaging({ TotalCases: 1, TotalBatches: 1 }),
          truncated: false,
        })
      );
      fixture.detectChanges();
      const nameCell: HTMLTableCellElement = fixture.nativeElement.querySelectorAll('.ipd-list__row')[0].querySelectorAll('td')[0];
      const span = nameCell.querySelector('.ipd-list__link') as HTMLElement;
      expect(span.classList).toContain('ipd-list__truncate');
      expect(span.textContent?.trim()).toBe(longName);
      const style = getComputedStyle(span);
      expect(style.textOverflow).toBe('ellipsis');
      expect(style.whiteSpace).toBe('nowrap');
    });

    it('should render the row Delete action with the si-trash-2 icon', () => {
      profileServiceMock.loadProfilesPage.and.returnValue(
        of({
          items: [{ OID: 3, Code: 'C3', Name: 'Del', Title: '', LastModified: '' }],
          paging: samplePaging({ TotalCases: 1, TotalBatches: 1 }),
          truncated: false,
        })
      );
      fixture.detectChanges();
      const del: HTMLElement = fixture.nativeElement
        .querySelectorAll('.ipd-list__row')[0]
        .querySelector('sympl-tertiary-button[aria-label="Delete"]');
      expect(del).toBeTruthy();
      expect(del.getAttribute('icon')).toBe('si-trash-2');
    });
  });

  // ---------------------------------------------------------------------------
  // Computed signals
  // ---------------------------------------------------------------------------
  describe('computed signals', () => {
    const rowA: IndicatorProfileRow = { OID: 1, Code: 'C1', Name: 'Alpha', Title: '', LastModified: '' };
    const rowB: IndicatorProfileRow = { OID: 2, Code: 'C2', Name: 'Beta', Title: '', LastModified: '' };
    const rowC: IndicatorProfileRow = { OID: 3, Code: 'C3', Name: 'Gamma Alpha', Title: '', LastModified: '' };

    describe('isSearching', () => {
      it('should be false for an empty/whitespace-only committed search', () => {
        component['searchText'].set('');
        expect(component['isSearching']()).toBeFalse();
        component['searchText'].set('   ');
        expect(component['isSearching']()).toBeFalse();
      });

      it('should be true once a search is committed', () => {
        component['searchText'].set('risk');
        expect(component['isSearching']()).toBeTrue();
      });
    });

    describe('browse mode (not searching)', () => {
      beforeEach(() => {
        component['searchText'].set('');
        component['browseRows'].set([rowA, rowB, rowC]);
        component['browsePaging'].set(samplePaging({ TotalCases: 30, TotalBatches: 3 }));
      });

      it('pagedRows should return browseRows directly, not a further slice', () => {
        expect(component['pagedRows']()).toEqual([rowA, rowB, rowC]);
      });

      it('resultCount should read the server\'s own TotalCases', () => {
        expect(component['resultCount']()).toBe(30);
      });

      it('pageCount should read the server\'s own TotalBatches', () => {
        expect(component['pageCount']()).toBe(3);
      });

      it('lastModifiedSortable should check browseRows', () => {
        expect(component['lastModifiedSortable']()).toBeFalse();
        component['browseRows'].set([{ ...rowA, LastModified: '08/15/2026' }]);
        expect(component['lastModifiedSortable']()).toBeTrue();
      });
    });

    describe('search mode (searching)', () => {
      beforeEach(() => {
        component['searchText'].set('alpha');
        component['searchRows'].set([rowA, rowB, rowC]);
      });

      it('resultCount should be the full matched-set length', () => {
        expect(component['resultCount']()).toBe(3);
      });

      it('pageCount should be the ceiling of resultCount over pageSize', () => {
        component['pageSize'].set(2);
        expect(component['pageCount']()).toBe(2); // 3 rows / 2 per page
      });

      it('pagedRows should return only the current page\'s client-side slice, sorted', () => {
        component['pageSize'].set(2);
        component['sortField'].set('Name');
        component['sortOrder'].set(1);
        component['currentPage'].set(1);
        expect(component['pagedRows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta']);
        component['currentPage'].set(2);
        expect(component['pagedRows']().map((r) => r.Name)).toEqual(['Gamma Alpha']);
      });

      it('lastModifiedSortable should check searchRows', () => {
        component['searchRows'].set([{ ...rowA, LastModified: '' }]);
        expect(component['lastModifiedSortable']()).toBeFalse();
        component['searchRows'].set([{ ...rowA, LastModified: '08/15/2026' }]);
        expect(component['lastModifiedSortable']()).toBeTrue();
      });
    });

    describe('sortedSearchRows', () => {
      beforeEach(() => {
        component['searchRows'].set([rowA, rowB, rowC]);
      });

      it('should sort by the active sortField/sortOrder', () => {
        component['sortField'].set('Name');
        component['sortOrder'].set(1);
        expect(component['sortedSearchRows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta', 'Gamma Alpha']);
        component['sortOrder'].set(-1);
        expect(component['sortedSearchRows']().map((r) => r.Name)).toEqual(['Gamma Alpha', 'Beta', 'Alpha']);
      });

      // LastModified is a formatted date string ("MM/DD/YYYY") — sorted chronologically (Date.parse), not
      // lexicographically, so "1/2/2026" doesn't sort ahead of "10/3/2025" the way a plain string compare would.
      it('should sort LastModified chronologically, not lexicographically', () => {
        component['searchRows'].set([
          { ...rowA, LastModified: '01/02/2026' },
          { ...rowB, LastModified: '10/03/2025' },
          { ...rowC, LastModified: '06/15/2025' },
        ]);
        component['sortField'].set('LastModified');
        component['sortOrder'].set(1);
        expect(component['sortedSearchRows']().map((r) => r.Name)).toEqual(['Gamma Alpha', 'Beta', 'Alpha']);
        component['sortOrder'].set(-1);
        expect(component['sortedSearchRows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta', 'Gamma Alpha']);
      });

      it('should treat an unparseable/blank LastModified as earliest', () => {
        component['searchRows'].set([
          { ...rowA, LastModified: '01/02/2026' },
          { ...rowB, LastModified: '' },
        ]);
        component['sortField'].set('LastModified');
        component['sortOrder'].set(1);
        expect(component['sortedSearchRows']().map((r) => r.Name)).toEqual(['Beta', 'Alpha']);
      });

      it('should leave order unchanged (no-op comparator) when sortField is the neutral empty string', () => {
        component['sortField'].set('');
        expect(component['sortedSearchRows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta', 'Gamma Alpha']);
      });
    });
  });
});
