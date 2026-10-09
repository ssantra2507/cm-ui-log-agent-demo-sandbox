import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { TypeaheadMatch } from 'ngx-bootstrap/typeahead';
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

  const emptyPaging: Paging = { WorkID: 0, BatchNumber: 1, TotalBatches: 0, TotalCases: 0, SelectedBatch: 1 };
  const samplePage = (items: IndicatorProfileRow[] = [], paging: Paging = emptyPaging, truncated = false) => ({
    items,
    paging,
    truncated,
  });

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
    // ngx-spinner's own NgxSpinnerComponent.initObservable() reads `spinner.show` directly off whatever this
    // emits (Object.assign(this.spinner, spinner); if (spinner.show) {...}) — a null emission throws
    // "Cannot read properties of null (reading 'show')" during the component's own lifecycle, not a null-safe read.
    getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({ show: false })),
  };
  const toastServiceMock = { genericToast: jasmine.createSpy('genericToast') };

  const profileServiceMock = {
    searchProfiles: jasmine.createSpy('searchProfiles').and.returnValue(of(samplePage())),
    pageProfiles: jasmine.createSpy('pageProfiles').and.returnValue(of(samplePage())),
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
      profileServiceMock.searchProfiles,
      profileServiceMock.pageProfiles,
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
    profileServiceMock.searchProfiles.and.returnValue(of(samplePage()));
    profileServiceMock.pageProfiles.and.returnValue(of(samplePage()));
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

    // Fresh pill (not restored from storage) — runs the initial search unconditionally (instruction #5b).
    it('should run the initial search on a fresh pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(-1); // forces a brand-new pill, not a restore
      component.ngOnInit();
      expect(profileServiceMock.searchProfiles).toHaveBeenCalled();
    });

    // A restored pill (an existing pill matched by route/componentKey) rehydrates search/sort from storage
    // before running the search, so the restored page reflects what the user left behind.
    it('should restore search/sortField/sortOrder from storage on a restored pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1); // an existing pill is found -> fromStorage=true
      spyOn(component, 'getStoredData').and.returnValue({ search: 'cardia', sortField: 'Code', sortOrder: -1 } as never);
      component.ngOnInit();
      expect(component['searchInput']()).toBe('cardia');
      expect(component['search']()).toBe('cardia');
      expect(component['sortField']()).toBe('Code');
      expect(component['sortOrder']()).toBe(-1);
    });

    // A restored pill with no actual stored data (e.g. first-ever restore) must not throw and keeps defaults.
    it('should keep default search/sort when a restored pill has no stored data', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue(null as never);
      component.ngOnInit();
      expect(component['search']()).toBe('');
      expect(component['sortField']()).toBe('Name');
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

    // An editor save/delete notifies via lastSavedProfileOID$ — the landing list re-runs its search.
    // skip(1) drops the BehaviorSubject's replay of its initial 0, which the ngOnInit search already reflects.
    it('should re-run the search when another pill reports a saved/deleted profile', () => {
      component.ngOnInit();
      profileServiceMock.searchProfiles.calls.reset();
      lastSavedProfileOID$.next(55);
      expect(profileServiceMock.searchProfiles).toHaveBeenCalled();
    });

    // A notification of OID 0 (unknown) must not trigger a reload.
    it('should not re-run the search when the saved OID is 0', () => {
      component.ngOnInit();
      profileServiceMock.searchProfiles.calls.reset();
      lastSavedProfileOID$.next(0);
      expect(profileServiceMock.searchProfiles).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // getDataToStore / pill restore
  // ---------------------------------------------------------------------------
  describe('getDataToStore', () => {
    it('should report the committed search, sortField, and sortOrder', () => {
      component['search'].set('cardia');
      component['sortField'].set('Code');
      component['sortOrder'].set(-1);
      expect(component['getDataToStore']()).toEqual({ search: 'cardia', sortField: 'Code', sortOrder: -1 });
    });
  });

  // ---------------------------------------------------------------------------
  // Search bar: profileTypeahead / onProfileTypeaheadSelect / openProfileLookup / onSearchSubmit / clearResults
  // ---------------------------------------------------------------------------
  describe('profileTypeahead', () => {
    // Empty typed text short-circuits to no suggestions, without calling the server.
    it('should emit an empty array without calling the server when searchInput is empty', (done) => {
      component['searchInput'].set('');
      component['profileTypeahead'].subscribe((rows) => {
        expect(rows).toEqual([]);
        expect(profileServiceMock.searchProfiles).not.toHaveBeenCalled();
        done();
      });
    });

    // Non-empty typed text runs the server-side search and emits its items.
    it('should emit the server search results when searchInput has text', (done) => {
      profileServiceMock.searchProfiles.and.returnValue(of(samplePage([sampleRow])));
      component['searchInput'].set('risk');
      component['profileTypeahead'].subscribe((rows) => {
        expect(rows).toEqual([sampleRow]);
        done();
      });
    });

    // A failed search resolves to an empty suggestion list rather than erroring the typeahead.
    it('should emit an empty array when the server search errors', (done) => {
      profileServiceMock.searchProfiles.and.returnValue(throwError(() => new Error('fail')));
      component['searchInput'].set('risk');
      component['profileTypeahead'].subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });
  });

  describe('onProfileTypeaheadSelect', () => {
    // Picking a suggestion with a real OID jumps straight to that profile.
    it('should navigate to the picked profile', () => {
      component.ngOnInit();
      component['onProfileTypeaheadSelect']({ item: sampleRow } as unknown as TypeaheadMatch);
      expect(routerMock.navigate).toHaveBeenCalledWith([`/reporting/indicator-profile-definition/DINP/10`]);
    });

    // A match with no OID (defensive — should not occur from real data) must not navigate.
    it('should not navigate when the matched item has no OID', () => {
      component.ngOnInit();
      routerMock.navigate.calls.reset();
      component['onProfileTypeaheadSelect']({ item: { OID: 0 } } as unknown as TypeaheadMatch);
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });
  });

  describe('openProfileLookup', () => {
    // Picking exactly one result from the full lookup dialog jumps straight to that profile.
    it('should navigate to the single selected profile when the lookup dialog closes with one pick', () => {
      component.ngOnInit();
      modalServiceMock.show.and.returnValue({ content: { selectedData: [sampleRow] } });
      component['openProfileLookup']();
      modalServiceMock.onHide.next();
      expect(routerMock.navigate).toHaveBeenCalledWith([`/reporting/indicator-profile-definition/DINP/10`]);
    });

    // Closing the dialog with no selection must not navigate.
    it('should not navigate when the lookup dialog closes with no selection', () => {
      component.ngOnInit();
      routerMock.navigate.calls.reset();
      modalServiceMock.show.and.returnValue({ content: { selectedData: [] } });
      component['openProfileLookup']();
      modalServiceMock.onHide.next();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });
  });

  describe('onSearchSubmit', () => {
    // Enter commits the typed text as the server-side search and re-runs it at page 1.
    it('should commit searchInput as the search and run a fresh search', () => {
      component['searchInput'].set('cardia');
      component['onSearchSubmit']();
      expect(component['search']()).toBe('cardia');
      expect(profileServiceMock.searchProfiles).toHaveBeenCalledWith('cardia', 'Name', 1);
    });
  });

  describe('clearResults', () => {
    it('should clear both searchInput and search, then re-run the search', () => {
      component['searchInput'].set('cardia');
      component['search'].set('cardia');
      profileServiceMock.searchProfiles.calls.reset();
      component['clearResults']();
      expect(component['searchInput']()).toBe('');
      expect(component['search']()).toBe('');
      expect(profileServiceMock.searchProfiles).toHaveBeenCalledWith('', 'Name', 1);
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

    // Clicking a different column switches to it, ascending.
    it('should switch to a new field ascending when sorting a different column', () => {
      component['sortField'].set('Name');
      component['sortOrder'].set(-1);
      component['onSort']('Code');
      expect(component['sortField']()).toBe('Code');
      expect(component['sortOrder']()).toBe(1);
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
    it('should navigate with a "dup-<source>-<nonce>" path segment naming the source profile', () => {
      component.ngOnInit();
      component['duplicateProfile'](77);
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
  // onPageChange
  // ---------------------------------------------------------------------------
  describe('onPageChange', () => {
    // Clicking the already-current page is a no-op.
    it('should do nothing when the requested page matches the current page', () => {
      component['paging'].set({ ...emptyPaging, BatchNumber: 1 });
      component['onPageChange']({ detail: { page: 1 } } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).not.toHaveBeenCalled();
    });

    // A different page fetches via the existing getBatch wrapper.
    it('should fetch the requested page when it differs from the current page', () => {
      component['paging'].set({ ...emptyPaging, BatchNumber: 1, WorkID: 42 });
      component['onPageChange']({ detail: { page: 2 } } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).toHaveBeenCalledWith('page', 42, 2);
    });

    // No detail.page at all defaults to page 1 — which, if already on page 1, is a no-op.
    it('should default the requested page to 1 when no page is given in the event', () => {
      component['paging'].set({ ...emptyPaging, BatchNumber: 2 });
      component['onPageChange']({ detail: {} } as unknown as CustomEvent);
      expect(profileServiceMock.pageProfiles).toHaveBeenCalledWith('page', 0, 1);
    });

    // A failed page fetch toasts an error without crashing.
    it('should toast an error when the page fetch fails', () => {
      profileServiceMock.pageProfiles.and.returnValue(throwError(() => new Error('fail')));
      component['paging'].set({ ...emptyPaging, BatchNumber: 1 });
      component['onPageChange']({ detail: { page: 2 } } as unknown as CustomEvent);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Profiles could not be loaded',
        'Try again, or contact support.',
        'error'
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Computed signals
  // ---------------------------------------------------------------------------
  describe('computed signals', () => {
    it('showPager should be false with one page and true with more than one', () => {
      component['paging'].set({ ...emptyPaging, TotalBatches: 1 });
      expect(component['showPager']()).toBeFalse();
      component['paging'].set({ ...emptyPaging, TotalBatches: 2 });
      expect(component['showPager']()).toBeTrue();
    });

    it('lastModifiedSortable should be false when no row carries LastModified and true when one does', () => {
      component['profiles'].set([{ ...sampleRow, LastModified: '' }]);
      expect(component['lastModifiedSortable']()).toBeFalse();
      component['profiles'].set([{ ...sampleRow, LastModified: '08/15/2026' }]);
      expect(component['lastModifiedSortable']()).toBeTrue();
    });
  });
});
