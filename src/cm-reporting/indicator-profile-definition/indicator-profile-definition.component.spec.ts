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

  const profileServiceMock = {
    loadAllProfiles: jasmine.createSpy('loadAllProfiles').and.returnValue(of({ items: [], truncated: false })),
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
      profileServiceMock.loadAllProfiles,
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
    profileServiceMock.loadAllProfiles.and.returnValue(of({ items: [], truncated: false }));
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

    // Fresh pill (not restored from storage) — runs the initial load unconditionally (instruction #5b).
    it('should run the initial load on a fresh pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(-1); // forces a brand-new pill, not a restore
      component.ngOnInit();
      expect(profileServiceMock.loadAllProfiles).toHaveBeenCalled();
    });

    // A restored pill (an existing pill matched by route/componentKey) rehydrates search/sort from storage.
    it('should restore searchInput/sortField/sortOrder from storage on a restored pill', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1); // an existing pill is found -> fromStorage=true
      spyOn(component, 'getStoredData').and.returnValue({ search: 'cardia', sortField: 'Code', sortOrder: -1 } as never);
      component.ngOnInit();
      expect(component['searchInput']()).toBe('cardia');
      expect(component['sortField']()).toBe('Code');
      expect(component['sortOrder']()).toBe(-1);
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
    // AB#1783028: the neutral '' default (no active sort icon) is the real default — a prior version of this
    // test asserted 'Name', which was the same bug the ngOnInit restore ternary had: coercing "nothing was
    // ever stored" into "Name was explicitly sorted".
    it('should keep default search/sort when a restored pill has no stored data', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue(null as never);
      component.ngOnInit();
      expect(component['searchInput']()).toBe('');
      expect(component['sortField']()).toBe('');
    });

    // AB#1783028: a stored-but-neutral sortField ('' — nothing was ever actually sorted) must survive the
    // restore unchanged, not get coerced into 'Name' the way the old ternary's fallback did.
    it('should restore the neutral (never-sorted) sortField as empty, not coerce it to Name', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1 } as never);
      component.ngOnInit();
      expect(component['sortField']()).toBe('');
    });

    // AB#1788060: the page the user left the list on must survive a pill restore — applied only after
    // loadList()'s data lands (see `restoredPage`'s own doc comment for why restoring it directly here
    // would be clamped straight back to 1).
    it('should restore currentPage from storage once the list finishes loading', () => {
      const items = Array.from({ length: 25 }, (_, i) => ({ ...sampleRow, OID: i + 1 }));
      profileServiceMock.loadAllProfiles.and.returnValue(of({ items, truncated: false }));
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1, currentPage: 3 } as never);
      component.ngOnInit();
      expect(component['currentPage']()).toBe(3);
    });

    // A restored page past the (now smaller) result set must still be clamped, same as any other
    // out-of-range page — the restore must not bypass the existing clamp effect.
    it('should clamp a restored currentPage that is now out of range for the loaded result set', () => {
      profileServiceMock.loadAllProfiles.and.returnValue(of({ items: [sampleRow], truncated: false }));
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      spyOn(component, 'getStoredData').and.returnValue({ search: '', sortField: '', sortOrder: 1, currentPage: 5 } as never);
      component.ngOnInit();
      TestBed.flushEffects(); // runs the constructor's out-of-range-page effect synchronously
      expect(component['currentPage']()).toBe(1);
    });

    // A falsy/never-set stored page (0) must not be treated as a real restore target.
    it('should not restore a stored currentPage of 0', () => {
      const items = Array.from({ length: 25 }, (_, i) => ({ ...sampleRow, OID: i + 1 }));
      profileServiceMock.loadAllProfiles.and.returnValue(of({ items, truncated: false }));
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

    // An editor save/delete notifies via lastSavedProfileOID$ — the landing list re-loads. No skip(1): this
    // component can be a fresh instance subscribing after the save already happened (navigate-away/back), so
    // the reload must fire on the BehaviorSubject's replayed value too, not just a later .next().
    it('should re-load the list when another pill reports a saved/deleted profile', () => {
      component.ngOnInit();
      profileServiceMock.loadAllProfiles.calls.reset();
      lastSavedProfileOID$.next(55);
      expect(profileServiceMock.loadAllProfiles).toHaveBeenCalled();
    });

    // Regression: a save that happened BEFORE this instance subscribed (e.g. Create -> navigate to editor,
    // save, navigate back — a fresh landing instance per `shouldReuseRoute`) must still reload off the
    // BehaviorSubject's replayed value. skip(1) used to swallow exactly this.
    it('should re-load the list from a saved OID already on the subject when this instance subscribes', () => {
      lastSavedProfileOID$.next(55);
      component.ngOnInit();
      expect(profileServiceMock.loadAllProfiles).toHaveBeenCalledTimes(2);
    });

    // A notification of OID 0 (unknown) must not trigger a reload.
    it('should not re-load the list when the saved OID is 0', () => {
      component.ngOnInit();
      profileServiceMock.loadAllProfiles.calls.reset();
      lastSavedProfileOID$.next(0);
      expect(profileServiceMock.loadAllProfiles).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // loadList (via ngOnInit)
  // ---------------------------------------------------------------------------
  describe('loadList', () => {
    it('should populate profiles and truncated on a successful load', () => {
      profileServiceMock.loadAllProfiles.and.returnValue(of({ items: [sampleRow], truncated: true }));
      component.ngOnInit();
      expect(component['profiles']()).toEqual([sampleRow]);
      expect(component['truncated']()).toBeTrue();
    });

    // "No profiles" and "the list could not be read" are different facts — a failed load announces itself.
    it('should set loadFailed, clear profiles, and toast an error when the load fails', () => {
      profileServiceMock.loadAllProfiles.and.returnValue(throwError(() => new Error('fail')));
      component.ngOnInit();
      expect(component['loadFailed']()).toBeTrue();
      expect(component['profiles']()).toEqual([]);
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
    it('should report searchInput, sortField, sortOrder, and currentPage', () => {
      component['searchInput'].set('cardia');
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
  // Search bar: onSearchChange / onSearchSubmit / clearResults — all client-side, in-memory now (RPTRK pattern)
  // ---------------------------------------------------------------------------
  describe('onSearchChange', () => {
    // `sympl-search-box` emits a plain string.
    it('should accept a plain string and reset to page 1', () => {
      component['currentPage'].set(3);
      component['onSearchChange']('anchana');
      expect(component['searchInput']()).toBe('anchana');
      expect(component['currentPage']()).toBe(1);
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
    // The grid already filters live off searchInput() — Enter/the search-trigger only persists state.
    it('should not call the server — it only persists state', () => {
      component['searchInput'].set('cardia');
      component['onSearchSubmit']();
      expect(profileServiceMock.loadAllProfiles).not.toHaveBeenCalled();
    });
  });

  describe('clearResults', () => {
    it('should clear searchInput and reset to page 1', () => {
      component['searchInput'].set('cardia');
      component['currentPage'].set(3);
      component['clearResults']();
      expect(component['searchInput']()).toBe('');
      expect(component['currentPage']()).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // onSort — client-side now, no server round trip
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

    // Last Modified is sortable too now that the column carries real data (D-22, landed).
    it('should switch to LastModified ascending when sorting that column', () => {
      component['sortField'].set('Name');
      component['onSort']('LastModified');
      expect(component['sortField']()).toBe('LastModified');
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
  // onPageChange — client-side pagination (RPTRK's own grid, no server round trip)
  // ---------------------------------------------------------------------------
  describe('onPageChange', () => {
    it('should set currentPage from the paginate event', () => {
      component['onPageChange']({ detail: { page: 3 } } as unknown as CustomEvent);
      expect(component['currentPage']()).toBe(3);
    });

    // No detail.page at all defaults to page 1.
    it('should default to page 1 when no page is given in the event', () => {
      component['currentPage'].set(2);
      component['onPageChange']({ detail: {} } as unknown as CustomEvent);
      expect(component['currentPage']()).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // Template rendering — subtitle and Title column fallback
  // ---------------------------------------------------------------------------
  describe('template', () => {
    // The landing page must display the subtitle below the page title (prototype requirement).
    it('should render the page subtitle below the heading', () => {
      profileServiceMock.loadAllProfiles.and.returnValue(of({ items: [], truncated: false }));
      fixture.detectChanges();
      const subtitle: HTMLElement = fixture.nativeElement.querySelector('.ipd-list__subtitle');
      expect(subtitle).not.toBeNull();
      expect(subtitle.textContent).toContain('Define and manage groups of indicators for reporting profiles.');
    });

    // A row whose Title field is blank must render a dash so the column is never silently empty.
    it('should display a dash in the Title column for a row with an empty Title', () => {
      profileServiceMock.loadAllProfiles.and.returnValue(
        of({ items: [{ OID: 1, Code: 'C1', Name: 'Test Profile', Title: '', LastModified: '' }], truncated: false })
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
      profileServiceMock.loadAllProfiles.and.returnValue(
        of({ items: [{ OID: 2, Code: 'C2', Name: 'Other', Title: 'My Title', LastModified: '' }], truncated: false })
      );
      fixture.detectChanges();
      const titleCell: HTMLTableCellElement =
        fixture.nativeElement.querySelectorAll('.ipd-list__row')[0].querySelectorAll('td')[2];
      expect(titleCell.textContent?.trim()).toBe('My Title');
    });

    it('should truncate a long Name with an ellipsis and keep the full name for the tooltip', () => {
      const longName = 'DV AHRQ Inpatient Quality Indicators (v2020):AHRQ Inpatient Quality Indicators (v2020) - Inpatients';
      profileServiceMock.loadAllProfiles.and.returnValue(
        of({ items: [{ OID: 4, Code: 'DV-12-3-2', Name: longName, Title: '', LastModified: '' }], truncated: false })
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
      profileServiceMock.loadAllProfiles.and.returnValue(
        of({ items: [{ OID: 3, Code: 'C3', Name: 'Del', Title: '', LastModified: '' }], truncated: false })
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
  // Computed signals — filteredRows / rows / resultCount / pageCount / pagedRows / lastModifiedSortable
  // ---------------------------------------------------------------------------
  describe('computed signals', () => {
    const rowA: IndicatorProfileRow = { OID: 1, Code: 'C1', Name: 'Alpha', Title: '', LastModified: '' };
    const rowB: IndicatorProfileRow = { OID: 2, Code: 'C2', Name: 'Beta', Title: '', LastModified: '' };
    const rowC: IndicatorProfileRow = { OID: 3, Code: 'C3', Name: 'Gamma Alpha', Title: '', LastModified: '' };

    beforeEach(() => {
      component['profiles'].set([rowA, rowB, rowC]);
    });

    // Search is name-OR-code, matching the search box's own "Search by name or code" label.
    it('filteredRows should match on Name OR Code, case-insensitively', () => {
      component['searchInput'].set('alpha');
      expect(component['filteredRows']()).toEqual([rowA, rowC]);
    });

    it('filteredRows should return every row when searchInput is empty', () => {
      component['searchInput'].set('');
      expect(component['filteredRows']()).toEqual([rowA, rowB, rowC]);
    });

    it('rows should sort filteredRows by the active sortField/sortOrder', () => {
      component['sortField'].set('Name');
      component['sortOrder'].set(1);
      expect(component['rows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta', 'Gamma Alpha']);
      component['sortOrder'].set(-1);
      expect(component['rows']().map((r) => r.Name)).toEqual(['Gamma Alpha', 'Beta', 'Alpha']);
    });

    // Codes carry numbers ("DV-2-1-2", "DV-11-1-2") — a plain text compare put "DV-11…" before "DV-2…".
    it('rows should sort Code in natural (numeric-aware) order, both directions', () => {
      const code = (oid: number, c: string): IndicatorProfileRow => ({ OID: oid, Code: c, Name: c, Title: '', LastModified: '' });
      component['profiles'].set([
        code(1, 'DV-11-1-2'),
        code(2, 'DV-2-1-2'),
        code(3, 'DV-18-1-1X'),
        code(4, 'DV-18-1-2'),
        code(5, 'DV-10-1-2'),
        code(6, 'dv-3-1-2'),
      ]);
      component['sortField'].set('Code');
      component['sortOrder'].set(1);
      const ascending = ['DV-2-1-2', 'dv-3-1-2', 'DV-10-1-2', 'DV-11-1-2', 'DV-18-1-1X', 'DV-18-1-2'];
      expect(component['rows']().map((r) => r.Code)).toEqual(ascending);
      component['sortOrder'].set(-1);
      expect(component['rows']().map((r) => r.Code)).toEqual([...ascending].reverse());
    });

    // Real codes are mixed: pure numbers, pure text, text+number and DV-style codes in one list.
    it('rows should sort a mixed Code list (numbers, text, text+number, DV codes) in natural order', () => {
      const codes = ['test123', '23', 'abc', 'DV-11-1-2', '24', 'test', 'DV-2-1-2', 'test12', '100', '9', 'test2', 'zeta', '1abc'];
      component['profiles'].set(
        codes.map((c, i): IndicatorProfileRow => ({ OID: i + 1, Code: c, Name: c, Title: '', LastModified: '' }))
      );
      component['sortField'].set('Code');
      component['sortOrder'].set(1);
      expect(component['rows']().map((r) => r.Code)).toEqual([
        '1abc', '9', '23', '24', '100', // numbers by value, before letters
        'abc', // plain text alphabetical
        'DV-2-1-2', 'DV-11-1-2', // numbers inside codes by value
        'test', 'test2', 'test12', 'test123', // text first, then its numbers by value
        'zeta',
      ]);
    });

    it('rows should sort Name with numbers in natural order too', () => {
      const named = (oid: number, n: string): IndicatorProfileRow => ({ OID: oid, Code: `C${oid}`, Name: n, Title: '', LastModified: '' });
      component['profiles'].set([named(1, '10 Burns'), named(2, '2 Falls'), named(3, '1 Sepsis')]);
      component['sortField'].set('Name');
      component['sortOrder'].set(1);
      expect(component['rows']().map((r) => r.Name)).toEqual(['1 Sepsis', '2 Falls', '10 Burns']);
    });

    it('onSort should sort Code ascending first, then flip to descending on a second click', () => {
      component['onSort']('Code');
      expect(component['sortField']()).toBe('Code');
      expect(component['sortOrder']()).toBe(1);
      component['onSort']('Code');
      expect(component['sortOrder']()).toBe(-1);
    });

    // LastModified is a formatted date string ("MM/DD/YYYY") — sorted chronologically (Date.parse), not
    // lexicographically, so "1/2/2026" doesn't sort ahead of "10/3/2025" the way a plain string compare would.
    it('rows should sort LastModified chronologically, not lexicographically', () => {
      component['profiles'].set([
        { ...rowA, LastModified: '01/02/2026' },
        { ...rowB, LastModified: '10/03/2025' },
        { ...rowC, LastModified: '06/15/2025' },
      ]);
      component['sortField'].set('LastModified');
      component['sortOrder'].set(1);
      expect(component['rows']().map((r) => r.Name)).toEqual(['Gamma Alpha', 'Beta', 'Alpha']);
      component['sortOrder'].set(-1);
      expect(component['rows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta', 'Gamma Alpha']);
    });

    it('rows should treat an unparseable/blank LastModified as earliest', () => {
      component['profiles'].set([
        { ...rowA, LastModified: '01/02/2026' },
        { ...rowB, LastModified: '' },
      ]);
      component['sortField'].set('LastModified');
      component['sortOrder'].set(1);
      expect(component['rows']().map((r) => r.Name)).toEqual(['Beta', 'Alpha']);
    });

    // The "N results" line is the FILTERED count, not the fetched total.
    it('resultCount should reflect the filtered set, not the full fetched set', () => {
      component['searchInput'].set('alpha');
      expect(component['resultCount']()).toBe(2);
    });

    it('pageCount should be the ceiling of resultCount over pageSize', () => {
      component['pageSize'].set(2);
      expect(component['pageCount']()).toBe(2); // 3 rows / 2 per page
    });

    it('pagedRows should return only the current page\'s slice', () => {
      component['pageSize'].set(2);
      component['sortField'].set('Name');
      component['sortOrder'].set(1);
      component['currentPage'].set(1);
      expect(component['pagedRows']().map((r) => r.Name)).toEqual(['Alpha', 'Beta']);
      component['currentPage'].set(2);
      expect(component['pagedRows']().map((r) => r.Name)).toEqual(['Gamma Alpha']);
    });

    // A filter change that shrinks the result set below the current page clamps back (the constructor's effect).
    // `TestBed.flushEffects()` runs the constructor's `effect()` synchronously without touching lifecycle hooks
    // (`fixture.detectChanges()` would also run `ngOnInit`, re-loading `profiles` from the mocked empty default).
    it('should clamp currentPage back when a filter shrinks the result set', () => {
      component['pageSize'].set(1);
      component['searchInput'].set('nonexistent-term');
      component['currentPage'].set(3);
      TestBed.flushEffects();
      expect(component['currentPage']()).toBe(1);
      expect(component['pageCount']()).toBe(0);
    });

    it('lastModifiedSortable should be false when no row carries LastModified and true when one does', () => {
      component['profiles'].set([{ ...sampleRow, LastModified: '' }]);
      expect(component['lastModifiedSortable']()).toBeFalse();
      component['profiles'].set([{ ...sampleRow, LastModified: '08/15/2026' }]);
      expect(component['lastModifiedSortable']()).toBeTrue();
    });
  });
});
