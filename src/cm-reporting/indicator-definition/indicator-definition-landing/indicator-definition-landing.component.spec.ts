import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observable, of, Subject, throwError } from 'rxjs';

import { DictLookupResults, IndicatorDefinitionService, MidasFunctions, SmarTrackRuleType } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { IndicatorListRow, ManualIndicatorDraft } from 'src/cm-model/indicator-definition';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { SmarTrackDefinitionAccessLogService } from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { IndicatorDefinitionLandingComponent } from './indicator-definition-landing.component';
import { IndicatorDefinitionLandingTestIds } from './indicator-definition-landing.testids';
import { INDICATOR_LIST_DEFAULT_PAGE_SIZE, INDICATOR_LIST_DICT } from './indicator-definition-listing';

const PILL = 7;
const STORE_KEY = `OpenItems|${PILL}`;
const HEADERS = ['Description', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified'];

interface FakeModal {
  confirmClose: jasmine.Spy;
  discard: jasmine.Spy;
  snapshot: jasmine.Spy;
  heldLockId: jasmine.Spy;
}

const lookup = (patch: Partial<DictLookupResults> = {}, dict: unknown[] = []): DictLookupResults =>
  ({
    ColumnHeaders: HEADERS,
    WorkID: 11,
    PageCount: 1,
    NumResults: dict.length,
    PageSize: 25,
    CurrentPage: 1,
    Results: { Dict: dict },
    ...patch,
  }) as unknown as DictLookupResults;

const entry = (oid: number, type = 'Count', name = `Ind ${oid}`) => ({
  OID: oid,
  Description: name,
  Code: `C${oid}`,
  Type: type,
  Monitoring: '',
  Status: 'Active',
  'Last Modified': '',
});

const listRow = (oid: number, type = 'Count'): IndicatorListRow => ({
  OID: oid,
  Name: `Ind ${oid}`,
  Code: `C${oid}`,
  Type: type,
  Monitoring: '',
  Status: 'Active',
  LastModified: '',
});

describe('IndicatorDefinitionLandingComponent', () => {
  let component: IndicatorDefinitionLandingComponent;
  let fixture: ComponentFixture<IndicatorDefinitionLandingComponent>;

  let answers: string[];
  let pillClose$: Subject<{ id: number; closeDirtyForm?: boolean } | null>;
  let found: boolean;
  let paramFunctionCode: string | null;

  let openItemsService: {
    getItemList: jasmine.Spy;
    registerItem: jasmine.Spy;
    setItemRoute: jasmine.Spy;
    removeItem: jasmine.Spy;
    getItemIndexByProp: jasmine.Spy;
    selectItem: jasmine.Spy;
    getItemByProp: jasmine.Spy;
    setItemIsDirty: jasmine.Spy;
    accessArray: number[];
    pillCloseEvent: Observable<unknown>;
  };
  let router: { url: string; routeReuseStrategy: { shouldReuseRoute?: () => boolean }; navigate: jasmine.Spy };
  let modalService: { show: jasmine.Spy };
  let patientService: { clearPatient: jasmine.Spy };
  let authenticationService: { isUserLoggedIn: jasmine.Spy; Config: { DictLookupMaxToReturn?: number } | undefined };
  let dictionaryService: { getDictionary: jasmine.Spy; getBatch: jasmine.Spy };
  let indicatorService: { indicatorDefnGet: jasmine.Spy; indicatorDefnCopy: jasmine.Spy; indicatorDefnDelete: jasmine.Spy };
  let lockingService: { removeLock: jasmine.Spy };
  let indicatorAccessLog: Record<string, jasmine.Spy>;
  let toastService: { genericToast: jasmine.Spy };
  let helpService: { loadHelpDocument: jasmine.Spy };

  const call = <T = unknown>(name: string, ...args: unknown[]): T =>
    (component as unknown as Record<string, (...a: unknown[]) => T>)[name](...args);

  const setModal = (modal: FakeModal | undefined): void => {
    (component as unknown as { manualModal: () => FakeModal | undefined }).manualModal = () => modal;
  };

  const fakeModal = (patch: Partial<Record<keyof FakeModal, unknown>> = {}): FakeModal => ({
    confirmClose: jasmine.createSpy('confirmClose').and.returnValue(of(patch.confirmClose ?? true)),
    discard: jasmine.createSpy('discard'),
    snapshot: jasmine.createSpy('snapshot').and.returnValue(patch.snapshot === undefined ? { oid: 5 } : patch.snapshot),
    heldLockId: jasmine.createSpy('heldLockId').and.returnValue(patch.heldLockId === undefined ? 3 : patch.heldLockId),
  });

  const stored = (): Record<string, unknown> => JSON.parse(sessionStorage.getItem(STORE_KEY));

  const create = (data: Record<string, unknown> | null = null): void => {
    found = data !== null;
    if (data) {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(data));
    }
    fixture = TestBed.createComponent(IndicatorDefinitionLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    sessionStorage.removeItem(STORE_KEY);
    answers = [];
    found = false;
    paramFunctionCode = 'STDF';
    pillClose$ = new Subject();

    openItemsService = {
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{}]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(PILL),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.callFake(() => (found ? PILL : -1)),
      selectItem: jasmine.createSpy('selectItem'),
      getItemByProp: jasmine.createSpy('getItemByProp').and.returnValue(undefined),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      accessArray: [],
      pillCloseEvent: pillClose$,
    };
    router = {
      url: '/reporting/indicator-definition/STDF?x=1#frag',
      routeReuseStrategy: {},
      navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
    };
    modalService = {
      show: jasmine.createSpy('show').and.callFake(() => ({ content: { value: answers.shift() ?? '' }, onHidden: of(undefined) })),
    };
    patientService = { clearPatient: jasmine.createSpy('clearPatient') };
    authenticationService = {
      isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
      Config: { DictLookupMaxToReturn: 0 },
    };
    dictionaryService = {
      getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(lookup({}, [entry(1), entry(2, 'Manual Entry')]))),
      getBatch: jasmine.createSpy('getBatch').and.callFake((_a: string, workId: number, page: number) =>
        of(lookup({ WorkID: workId, CurrentPage: page, ColumnHeaders: [] }, [entry(page * 10)]))
      ),
    };
    indicatorService = {
      indicatorDefnGet: jasmine.createSpy('indicatorDefnGet').and.returnValue(of({ LockID: 9 })),
      indicatorDefnCopy: jasmine.createSpy('indicatorDefnCopy').and.returnValue(of({ TypeOfRule: SmarTrackRuleType.Count })),
      indicatorDefnDelete: jasmine.createSpy('indicatorDefnDelete').and.returnValue(of({})),
    };
    lockingService = { removeLock: jasmine.createSpy('removeLock') };
    indicatorAccessLog = {
      open: jasmine
        .createSpy('open')
        .and.callFake((functionCode: MidasFunctions) => ({ functionCode, id: 1, closed: false, dataSaved: false })),
      restore: jasmine.createSpy('restore').and.returnValue(null),
      close: jasmine.createSpy('close'),
      attach: jasmine.createSpy('attach'),
      detach: jasmine.createSpy('detach'),
      handOff: jasmine.createSpy('handOff'),
      takeHandOff: jasmine.createSpy('takeHandOff').and.returnValue(null),
    };
    toastService = { genericToast: jasmine.createSpy('genericToast') };
    helpService = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

    await TestBed.configureTestingModule({
      imports: [IndicatorDefinitionLandingComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: BsModalService, useValue: modalService },
        { provide: Router, useValue: router },
        {
          provide: FieldRulesService,
          useValue: { showRules$: of(false), setShowRules: jasmine.createSpy('setShowRules') },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => paramFunctionCode } } },
        },
        { provide: PatientService, useValue: patientService },
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: IndicatorDefinitionService, useValue: indicatorService },
        { provide: LockingService, useValue: lockingService },
        { provide: SmarTrackDefinitionAccessLogService, useValue: indicatorAccessLog },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: helpService },
      ],
    })
      .overrideComponent(IndicatorDefinitionLandingComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    sessionStorage.removeItem(STORE_KEY);
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith('IndicatorDefinitionPreLoad|') || k.startsWith('IndicatorDefinitionCopy|'))
      .forEach((k) => sessionStorage.removeItem(k));
  });

  // ---------------------------------------------------------------------------
  // INIT
  // ---------------------------------------------------------------------------

  describe('ngOnInit', () => {
    it('should expose its test ids', () => {
      create();
      expect(component.testIds).toEqual(IndicatorDefinitionLandingTestIds);
    });

    it('should create, register the pill and load the first page', () => {
      create();
      expect(component).toBeTruthy();
      expect(router.routeReuseStrategy.shouldReuseRoute()).toBeFalse();
      expect(patientService.clearPatient).toHaveBeenCalled();
      expect(openItemsService.registerItem).toHaveBeenCalledWith(
        'Indicator Definition',
        '',
        '/reporting/indicator-definition/STDF',
        MidasFunctions.STDF
      );
      expect(component.footerItemIndex).toBe(PILL);
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        INDICATOR_LIST_DICT,
        jasmine.objectContaining({ Input: '?', PageSize: INDICATOR_LIST_DEFAULT_PAGE_SIZE, FilterParameter: '^' }),
        true
      );
      expect(component['rows']().map((r) => r.OID)).toEqual([1, 2]);
      expect(component['total']()).toBe(2);
      expect(component['loading']()).toBeFalse();
      expect(component['loadError']()).toBe('');
      expect(component['manualOpen']()).toBeFalse();
      expect(component.createItems.length).toBe(5);
    });

    it('should fall back to STDF when the route has no function code', () => {
      paramFunctionCode = null;
      create();
      expect(component['functionCode']).toBe(MidasFunctions.STDF);
    });

    it('should use the route function code', () => {
      paramFunctionCode = 'XYZ';
      create();
      expect(component['functionCode']).toBe('XYZ' as MidasFunctions);
    });

    it('should use defaults for a found pill with no stored data', () => {
      found = true;
      fixture = TestBed.createComponent(IndicatorDefinitionLandingComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
      expect(openItemsService.selectItem).toHaveBeenCalledWith(PILL);
      expect(component['pageSize']()).toBe(INDICATOR_LIST_DEFAULT_PAGE_SIZE);
      expect(component['sort']()).toBeNull();
      expect(component['filterType']()).toBe('');
    });

    it('should restore the view state and requery at the stored page', () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup({ PageCount: 4, PageSize: 10 }, [entry(1)])));
      create({
        search: 'falls',
        filterType: 'C',
        filterStatus: 'Active',
        page: 3,
        pageSize: 10,
        sort: { field: 'Name', order: 1 },
      });
      expect(component['search']().value).toBe('falls');
      expect(component['filterType']()).toBe('C');
      expect(component['filterStatus']()).toBe('Active');
      expect(component['sort']()).toEqual({ field: 'Name', order: 1 });
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1]).toEqual(
        jasmine.objectContaining({ Input: '[falls', PageSize: 10, FilterParameter: 'C^Active' })
      );
      expect(dictionaryService.getBatch).toHaveBeenCalledWith('page', 11, 3);
      expect(component['currentPage']()).toBe(3);
      expect(component['rows']()[0].OID).toBe(30);
    });

    it('should reopen a stored Manual Entry draft', () => {
      create({ manualDraft: { oid: 12, lockId: 4 } });
      expect(component['manualOpen']()).toBeTrue();
      expect(component['manualOid']()).toBe(12);
      expect(component['manualDraft']()).toEqual(jasmine.objectContaining({ oid: 12 }));
    });

    it('should reopen a new-indicator draft with OID 0', () => {
      create({ manualDraft: { dirty: true } });
      expect(component['manualOpen']()).toBeTrue();
      expect(component['manualOid']()).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // PILL CLOSE
  // ---------------------------------------------------------------------------

  describe('pill close', () => {
    beforeEach(() => create());

    it('should ignore events for other pills and empty events', () => {
      pillClose$.next(null);
      pillClose$.next({ id: 99 });
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should close the page directly when no modal is open', () => {
      pillClose$.next({ id: PILL });
      expect(component['closing']).toBeTrue();
      expect(openItemsService.removeItem).toHaveBeenCalledWith(PILL);
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should close the page when the modal flag is set but no modal is rendered', () => {
      component['manualOpen'].set(true);
      setModal(undefined);
      pillClose$.next({ id: PILL });
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
      expect(component['manualOpen']()).toBeFalse();
    });

    it('should prompt through the open modal and close when it does', () => {
      const modal = fakeModal({ confirmClose: true });
      component['manualOpen'].set(true);
      setModal(modal);
      pillClose$.next({ id: PILL });
      expect(modal.confirmClose).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should stay open when the modal prompt is cancelled', () => {
      const modal = fakeModal({ confirmClose: false });
      component['manualOpen'].set(true);
      setModal(modal);
      pillClose$.next({ id: PILL });
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component['closing']).toBeFalse();
    });

    it('should discard the modal without a prompt for a forced close', () => {
      const modal = fakeModal();
      component['manualOpen'].set(true);
      setModal(modal);
      pillClose$.next({ id: PILL, closeDirtyForm: true });
      expect(modal.confirmClose).not.toHaveBeenCalled();
      expect(modal.discard).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/home']);
    });
  });

  // ---------------------------------------------------------------------------
  // PERSISTENCE
  // ---------------------------------------------------------------------------

  describe('persistState / ngOnDestroy', () => {
    beforeEach(() => create());

    it('should store the view state on destroy', () => {
      component['searchTerm'].set('abc');
      component['sort'].set({ field: 'Code', order: -1 });
      fixture.destroy();
      expect(stored()).toEqual(
        jasmine.objectContaining({
          manualDraft: null,
          search: 'abc',
          filterType: '',
          filterStatus: '',
          page: 1,
          pageSize: 25,
          sort: { field: 'Code', order: -1 },
          DataLockID: 0,
        })
      );
    });

    it('should not store once the pill is closing', () => {
      component['closing'] = true;
      call('persistState');
      expect(sessionStorage.getItem(STORE_KEY)).toBeNull();
    });

    it('should not store when the user is logging out', () => {
      authenticationService.isUserLoggedIn.and.returnValue(false);
      call('persistState');
      expect(sessionStorage.getItem(STORE_KEY)).toBeNull();
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => create());

    it('should store the modal snapshot when the modal is open', () => {
      component['manualOpen'].set(true);
      setModal(fakeModal({ snapshot: { oid: 5, dirty: true } }));
      expect(call<{ manualDraft: unknown }>('getDataToStore').manualDraft).toEqual({ oid: 5, dirty: true });
    });

    it('should fall back to the restored draft without a snapshot or modal', () => {
      const draft = { oid: 8 } as ManualIndicatorDraft;
      component['manualOpen'].set(true);
      component['manualDraft'].set(draft);
      setModal(fakeModal({ snapshot: null }));
      expect(call<{ manualDraft: unknown }>('getDataToStore').manualDraft).toBe(draft);
      setModal(undefined);
      expect(call<{ manualDraft: unknown }>('getDataToStore').manualDraft).toBe(draft);
    });
  });

  describe('dataLockId', () => {
    beforeEach(() => create());

    it('should be 0 when no modal is open', () => {
      expect(component['dataLockId']).toBe(0);
    });

    it("should be the modal's held lock", () => {
      component['manualOpen'].set(true);
      setModal(fakeModal({ heldLockId: 6 }));
      expect(component['dataLockId']).toBe(6);
    });

    it("should fall back to the draft's lock, then 0", () => {
      component['manualOpen'].set(true);
      setModal(undefined);
      component['manualDraft'].set({ lockId: 4 } as ManualIndicatorDraft);
      expect(component['dataLockId']).toBe(4);
      setModal(fakeModal({ heldLockId: null }));
      expect(component['dataLockId']).toBe(4);
      component['manualDraft'].set({} as ManualIndicatorDraft);
      expect(component['dataLockId']).toBe(0);
      component['manualDraft'].set(null);
      expect(component['dataLockId']).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // LIST STREAM
  // ---------------------------------------------------------------------------

  describe('list stream', () => {
    it('should show an error state when the lookup fails', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('x')));
      create();
      expect(component['rows']()).toEqual([]);
      expect(component['total']()).toBe(0);
      expect(component['loading']()).toBeFalse();
      expect(component['loadError']()).toBe('Indicator definitions could not be loaded.');
      expect(toastService.genericToast).toHaveBeenCalledWith('Unable to load indicator definitions', '', 'warning');
    });

    it('should keep working after a failure and clear the error', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('x')));
      create();
      dictionaryService.getDictionary.and.returnValue(of(lookup({}, [entry(4)])));
      call('onSearch', 'new');
      expect(component['loadError']()).toBe('');
      expect(component['rows']()[0].OID).toBe(4);
    });

    it('should cope with an empty response', () => {
      dictionaryService.getDictionary.and.returnValue(of(null));
      authenticationService.Config = undefined;
      create();
      expect(component['rows']()).toEqual([]);
      expect(component['total']()).toBe(0);
      expect(component['currentPage']()).toBe(1);
      expect(component['pageSize']()).toBe(25);
      expect(component['workId']).toBe(0);
      expect(component['pageCount']).toBe(0);
      expect(component['subtitle']()).toBe('');
      expect('MaxToReturn' in dictionaryService.getDictionary.calls.mostRecent().args[1]).toBeFalse();
    });

    it('should mark a capped list', () => {
      authenticationService.Config = { DictLookupMaxToReturn: 2 };
      create();
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1].MaxToReturn).toBe(2);
      expect(component['subtitle']()).toBe('Showing the first 2 indicators. Refine the search to see the rest.');
    });

    it('should not mark an empty response as capped', () => {
      authenticationService.Config = { DictLookupMaxToReturn: 2 };
      dictionaryService.getDictionary.and.returnValue(of(null));
      create();
      expect(component['capped']()).toBeFalse();
    });

    it('should start a new lookup at page 1 by default', () => {
      create();
      dictionaryService.getDictionary.calls.reset();
      component['currentPage'].set(3);
      call('loadList');
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
      expect(component['currentPage']()).toBe(1);
    });

    it('should not mark a list under the cap', () => {
      authenticationService.Config = { DictLookupMaxToReturn: 50 };
      create();
      expect(component['subtitle']()).toBe('');
    });

    it("should follow the server's page size", () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup({ PageSize: 10 }, [entry(1)])));
      create();
      expect(component['pageSize']()).toBe(10);
      expect(component['paging']()).toEqual({
        currentPage: 1,
        pageSize: 10,
        total: 1,
        pageSizeOptions: [10, 25, 50, 100],
        showTotal: false,
      });
    });

    it('should hide the paginator when there is nothing to show', () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup()));
      create();
      expect(component['paging']()).toBeNull();
      dictionaryService.getDictionary.and.returnValue(of(lookup({}, [entry(1)])));
      call('onSearch', 'ind');
      expect(component['paging']()?.total).toBe(1);
    });

    it('should keep the column headers and work id when a page omits them', () => {
      dictionaryService.getDictionary.and.returnValue(
        of(lookup({ ColumnHeaders: ['Description', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified'], WorkID: 21, PageCount: 3 }))
      );
      create();
      dictionaryService.getBatch.and.returnValue(
        of({ CurrentPage: 0, Results: { Dict: [entry(5)] } } as unknown as DictLookupResults)
      );
      call('onPage', { page: 2, pageSize: 25 });
      expect(dictionaryService.getBatch).toHaveBeenCalledWith('page', 21, 2);
      expect(component['workId']).toBe(21);
      expect(component['currentPage']()).toBe(2);
      expect(component['columnHeaders']).toEqual(HEADERS);
      expect(component['rows']()[0].Name).toBe('Ind 5');
    });
  });

  describe('fetch (stored page)', () => {
    it('should clamp a stored page to the page count', () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup({ PageCount: 2, WorkID: 30, ColumnHeaders: [] })));
      create({ page: 9 });
      expect(dictionaryService.getBatch).toHaveBeenCalledWith('page', 30, 2);
      expect(component['workId']).toBe(30);
    });

    it('should not page a lookup with no cursor', () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup({ PageCount: 5, WorkID: 0 })));
      create({ page: 3 });
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
      expect(component['currentPage']()).toBe(1);
    });

    it('should treat a null first page as a single page', () => {
      dictionaryService.getDictionary.and.returnValue(of(null));
      create({ page: 3 });
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
      expect(component['currentPage']()).toBe(3);
    });

    it('should run a new lookup for a page request with no cursor', () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup({ WorkID: 0 })));
      create();
      dictionaryService.getDictionary.calls.reset();
      call('onPage', { page: 2 });
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // SEARCH / FILTERS / PAGING
  // ---------------------------------------------------------------------------

  describe('onSearch', () => {
    beforeEach(() => {
      create();
      dictionaryService.getDictionary.calls.reset();
    });

    it('should not requery an equivalent term', () => {
      call('onSearch', null);
      call('onSearch', ' ? ');
      call('onSearch', '/');
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should requery a changed term from page 1', () => {
      call('onSearch', ' falls ');
      expect(component['searchTerm']()).toBe('falls');
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1].Input).toBe('[falls');
    });
  });

  describe('filters', () => {
    const detail = (d: unknown) => ({ detail: d }) as unknown as Event;

    beforeEach(() => {
      create();
      dictionaryService.getDictionary.calls.reset();
    });

    it('should open the popover seeded from the applied filters and close it again', () => {
      component['filterType'].set('C');
      component['filterStatus'].set('Active');
      call('toggleFilters');
      expect(component['filtersOpen']()).toBeTrue();
      expect(component['draftType']()).toBe('C');
      expect(component['draftStatus']()).toBe('Active');
      call('toggleFilters');
      expect(component['filtersOpen']()).toBeFalse();
    });

    it('should read the type from an object, string or missing detail', () => {
      call('onTypeFilter', detail({ key: 'R' }));
      expect(component['draftType']()).toBe('R');
      call('onTypeFilter', detail('all'));
      expect(component['draftType']()).toBe('');
      call('onTypeFilter', detail('S'));
      expect(component['draftType']()).toBe('S');
      call('onTypeFilter', detail({}));
      expect(component['draftType']()).toBe('');
      call('onTypeFilter', detail(null));
      expect(component['draftType']()).toBe('');
      call('onTypeFilter', null);
      expect(component['draftType']()).toBe('');
    });

    it('should read the status, mapping "all" to blank', () => {
      call('onStatusFilter', detail({ key: 'Inactive' }));
      expect(component['draftStatus']()).toBe('Inactive');
      call('onStatusFilter', detail({ key: 'all' }));
      expect(component['draftStatus']()).toBe('');
    });

    it('should clear the draft only', () => {
      component['filterType'].set('C');
      component['draftType'].set('C');
      component['draftStatus'].set('Active');
      call('clearFilters');
      expect(component['draftType']()).toBe('');
      expect(component['draftStatus']()).toBe('');
      expect(component['filterType']()).toBe('C');
    });

    it('should not requery an unchanged selection', () => {
      component['filtersOpen'].set(true);
      call('applyFilters');
      expect(component['filtersOpen']()).toBeFalse();
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should apply a changed type', () => {
      component['draftType'].set('C');
      call('applyFilters');
      expect(component['filterType']()).toBe('C');
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1].FilterParameter).toBe('C^');
    });

    it('should apply a changed status', () => {
      component['draftStatus'].set('Inactive');
      call('applyFilters');
      expect(component['filterStatus']()).toBe('Inactive');
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1].FilterParameter).toBe('^Inactive');
    });
  });

  describe('onDocumentClick', () => {
    let filters: HTMLElement;
    let inside: HTMLElement;
    const click = (target: unknown) => call('onDocumentClick', { target } as unknown as MouseEvent);

    beforeEach(() => {
      create();
      component['filtersOpen'].set(true);
    });

    it('should do nothing while the popover is closed', () => {
      component['filtersOpen'].set(false);
      click(document.body);
      expect(component['filtersOpen']()).toBeFalse();
    });

    it('should ignore a click without a target', () => {
      click(null);
      expect(component['filtersOpen']()).toBeTrue();
    });

    it('should close when there is no popover element', () => {
      click(document.body);
      expect(component['filtersOpen']()).toBeFalse();
    });

    describe('with the popover rendered', () => {
      beforeEach(() => {
        filters = document.createElement('div');
        filters.className = 'filters';
        inside = document.createElement('span');
        filters.appendChild(inside);
        (fixture.nativeElement as HTMLElement).appendChild(filters);
      });

      it('should stay open for a click inside', () => {
        click(inside);
        expect(component['filtersOpen']()).toBeTrue();
      });

      it('should close for a click outside', () => {
        click(document.body);
        expect(component['filtersOpen']()).toBeFalse();
      });
    });
  });

  describe('onPage', () => {
    beforeEach(() => {
      create();
      dictionaryService.getDictionary.calls.reset();
    });

    it('should rerun the lookup for a page size change', () => {
      dictionaryService.getDictionary.and.returnValue(of(lookup({ PageSize: 50 })));
      call('onPage', { page: 1, pageSize: 50 });
      expect(component['pageSize']()).toBe(50);
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1].PageSize).toBe(50);
    });

    it('should ignore the current page and an empty event', () => {
      call('onPage', { page: 1, pageSize: 25 });
      call('onPage', null);
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
    });

    it('should read another page of the cursor', () => {
      call('onPage', { page: 2 });
      expect(dictionaryService.getBatch).toHaveBeenCalledWith('page', 11, 2);
      expect(component['currentPage']()).toBe(2);
      expect(component['loading']()).toBeFalse();
    });
  });

  describe('onSort / onHelp', () => {
    beforeEach(() => create());

    it('should keep the sort', () => {
      call('onSort', { field: 'Name', order: 1 });
      expect(component['sort']()).toEqual({ field: 'Name', order: 1 });
    });

    it('should load the help document', () => {
      call('onHelp');
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('SmarTrackReporting_IndicatorRuleDefn');
    });
  });

  // ---------------------------------------------------------------------------
  // ROW ACTIONS
  // ---------------------------------------------------------------------------

  describe('rowMenu', () => {
    beforeEach(() => create());

    it('should hide Duplicate for Manual Entry rows only', () => {
      const copy = component['rowMenu'].find((m) => m.id === 'copy');
      expect(copy.hidden(listRow(1, 'Manual Entry'))).toBeTrue();
      expect(copy.hidden(listRow(1, 'Count'))).toBeFalse();
    });
  });

  describe('onRowMenu', () => {
    beforeEach(() => create());

    it('should ignore an event without a saved row or with an unknown id', () => {
      call('onRowMenu', null);
      call('onRowMenu', { id: 'open', row: listRow(0) });
      call('onRowMenu', { id: 'other', row: listRow(3) });
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
      expect(indicatorService.indicatorDefnCopy).not.toHaveBeenCalled();
    });

    it('should dispatch open, copy and delete', () => {
      call('onRowMenu', { id: 'open', row: listRow(3) });
      expect(indicatorService.indicatorDefnGet).toHaveBeenCalledWith(3);
      call('onRowMenu', { id: 'copy', row: listRow(4) });
      expect(indicatorService.indicatorDefnCopy).toHaveBeenCalledWith(4);
      call('onRowMenu', { id: 'delete', row: listRow(5) });
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(5, false);
    });
  });

  describe('openRow', () => {
    beforeEach(() => create());

    it('should ignore a row without an OID', () => {
      call('onRowActivate', null);
      call('onRowActivate', listRow(0));
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
      expect(component['manualOpen']()).toBeFalse();
    });

    it('should open a Manual Entry row in the modal', () => {
      component['manualDraft'].set({ oid: 1 } as ManualIndicatorDraft);
      call('onRowActivate', listRow(12, 'Manual Entry'));
      expect(component['manualOpen']()).toBeTrue();
      expect(component['manualOid']()).toBe(12);
      expect(component['manualDraft']()).toBeNull();
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
    });

    it('should not replace an open Manual Entry modal', () => {
      call('onRowActivate', listRow(12, 'Manual Entry'));
      call('onRowActivate', listRow(13, 'Manual Entry'));
      expect(component['manualOid']()).toBe(12);
    });

    it('should re-activate an already-open editor pill', () => {
      openItemsService.getItemByProp.and.returnValue({ route: '/reporting/indicator-definition/STDF/3' });
      call('onRowActivate', listRow(3));
      expect(openItemsService.getItemByProp).toHaveBeenCalledWith('componentKey', 'STDF|3');
      expect(router.navigate).toHaveBeenCalledWith(['/reporting/indicator-definition/STDF/3']);
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
    });

    it('should take the lock, stash it and navigate', () => {
      openItemsService.getItemByProp.and.returnValue({});
      const rule = { OID: 3, LockID: 9 };
      indicatorService.indicatorDefnGet.and.returnValue(of(rule));
      call('onRowActivate', listRow(3));
      expect(component['loading']()).toBeFalse();
      expect(JSON.parse(sessionStorage.getItem('IndicatorDefinitionPreLoad|3'))).toEqual({
        lockId: 9,
        rule,
        readOnly: false,
      });
      expect(stored()).toBeTruthy();
      expect(router.navigate).toHaveBeenCalledWith(['/reporting/indicator-definition', MidasFunctions.STDF, '3']);
    });

    it('should navigate with lock 0 for an empty Get or a blank lock message', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(null));
      call('onRowActivate', listRow(3));
      expect(JSON.parse(sessionStorage.getItem('IndicatorDefinitionPreLoad|3')).lockId).toBe(0);
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 0, LockMessage: '  ' }));
      call('onRowActivate', listRow(4));
      expect(JSON.parse(sessionStorage.getItem('IndicatorDefinitionPreLoad|4')).lockId).toBe(0);
      expect(modalService.show).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledTimes(2);
    });

    it('should open read-only when the user chooses so on a locked record', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 0, LockMessage: 'Locked by Bob' }));
      answers = ['oaro'];
      call('onRowActivate', listRow(3));
      const options = modalService.show.calls.mostRecent().args[1];
      expect(options.initialState.title).toBe('Record is Locked');
      expect(options.initialState.message).toBe('Locked by Bob');
      expect(options.initialState.responseButtons.map((b: { value: string }) => b.value)).toEqual(['Cancel', 'oaro']);
      expect(JSON.parse(sessionStorage.getItem('IndicatorDefinitionPreLoad|3'))).toEqual({
        lockId: 0,
        rule: null,
        readOnly: true,
      });
      expect(router.navigate).toHaveBeenCalledWith(['/reporting/indicator-definition', MidasFunctions.STDF, '3']);
    });

    it('should stay on the listing when the lock dialog is cancelled', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockMessage: 'Locked' }));
      answers = ['Cancel'];
      call('onRowActivate', listRow(3));
      expect(router.navigate).not.toHaveBeenCalled();
      expect(sessionStorage.getItem('IndicatorDefinitionPreLoad|3')).toBeNull();
    });

    it('should toast when the Get fails', () => {
      indicatorService.indicatorDefnGet.and.returnValue(throwError(() => new Error('x')));
      call('onRowActivate', listRow(3));
      expect(component['loading']()).toBeFalse();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'The indicator could not be opened.',
        'error'
      );
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('copyRow', () => {
    const failToast = ['Duplicate', 'The selected indicator could not be duplicated.', 'error'];
    beforeEach(() => create());

    it('should not copy a Manual Entry row', () => {
      call('onRowMenu', { id: 'copy', row: listRow(4, 'Manual Entry') });
      expect(indicatorService.indicatorDefnCopy).not.toHaveBeenCalled();
    });

    it('should stash the copy with its source term and open a new editor pill', () => {
      const source = { TypeOfRule: SmarTrackRuleType.Rate, Name: 'Copy' };
      const row = listRow(4);
      indicatorService.indicatorDefnCopy.and.returnValue(of(source));
      call('onRowMenu', { id: 'copy', row });
      const [, fn, segment] = router.navigate.calls.mostRecent().args[0];
      expect(fn).toBe(MidasFunctions.STDF);
      const match = /^new-Rate-(\d+)$/.exec(segment);
      expect(match).toBeTruthy();
      expect(JSON.parse(sessionStorage.getItem(`IndicatorDefinitionCopy|${match[1]}`))).toEqual({
        source,
        from: { OID: row.OID, Name: row.Name, Code: row.Code },
      });
      expect(component['loading']()).toBeFalse();
    });

    it('should toast for an unusable copy result', () => {
      for (const result of [null, {}, { TypeOfRule: SmarTrackRuleType.ManualIndicator }]) {
        indicatorService.indicatorDefnCopy.and.returnValue(of(result));
        call('onRowMenu', { id: 'copy', row: listRow(4) });
      }
      expect(toastService.genericToast).toHaveBeenCalledTimes(3);
      expect(toastService.genericToast).toHaveBeenCalledWith(...failToast);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should toast when the copy fails', () => {
      indicatorService.indicatorDefnCopy.and.returnValue(throwError(() => new Error('x')));
      call('onRowMenu', { id: 'copy', row: listRow(4) });
      expect(component['loading']()).toBeFalse();
      expect(toastService.genericToast).toHaveBeenCalledWith(...failToast);
    });
  });

  describe('deleteRow', () => {
    const del = (oid = 5) => call('onRowMenu', { id: 'delete', row: listRow(oid) });

    beforeEach(() => {
      create();
      dictionaryService.getDictionary.calls.reset();
    });

    it('should wait for a delete in progress', () => {
      component['deleting'] = true;
      del();
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
    });

    it('should refuse to delete an indicator open in a pill', () => {
      openItemsService.getItemByProp.and.returnValue({ route: '/x' });
      del();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Indicator Definition',
        'Close the open indicator before deleting it.',
        'warning'
      );
      expect(indicatorService.indicatorDefnGet).not.toHaveBeenCalled();
    });

    it('should delete, log, release the lock and requery', () => {
      del();
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(5, false);
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
      expect(component['deleting']).toBeFalse();
      const session = indicatorAccessLog.open.calls.first().returnValue;
      expect(indicatorAccessLog.close).toHaveBeenCalledOnceWith(session, true);
      expect(indicatorAccessLog.open).toHaveBeenCalledTimes(2);
      expect(indicatorAccessLog.attach).toHaveBeenCalledWith(PILL, indicatorAccessLog.open.calls.mostRecent().returnValue);
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should treat an empty delete result as success and not release a lock never taken', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of(null));
      indicatorService.indicatorDefnDelete.and.returnValue(of(null));
      del();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
    });

    it('should show the server message after a delete before refreshing', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ ConfirmationMessage: 'Summary data removed.' }));
      answers = ['ok'];
      del();
      expect(modalService.show.calls.mostRecent().args[1].initialState.message).toBe('Summary data removed.');
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
    });

    it('should announce a lock held elsewhere and delete nothing', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 0, LockMessage: 'Locked by Ann' }));
      del();
      const options = modalService.show.calls.mostRecent().args[1];
      expect(options.initialState.title).toBe('Record is Locked');
      expect(options.initialState.responseButtons.map((b: { value: string }) => b.value)).toEqual(['Cancel']);
      expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
      expect(indicatorAccessLog.close).not.toHaveBeenCalled();
      expect(component['deleting']).toBeFalse();
    });

    it('should show why a delete cannot be processed', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ CannotBeProcessed: true, ConfirmationMessage: 'In use' }));
      del();
      expect(modalService.show.calls.mostRecent().args[1].initialState.message).toBe('In use');
      expect(indicatorAccessLog.close).not.toHaveBeenCalled();
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
    });

    it('should stop silently for an unprocessable delete with no message', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ CannotBeProcessed: true }));
      del();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(indicatorAccessLog.close).not.toHaveBeenCalled();
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
    });

    it('should confirm and delete again when the user says Yes', () => {
      indicatorService.indicatorDefnDelete.and.callFake((_oid: number, confirmed: boolean) =>
        of(confirmed ? {} : { NeedsConfirmation: true, ConfirmationMessage: 'Really?' })
      );
      answers = ['yes'];
      del();
      const options = modalService.show.calls.mostRecent().args[1];
      expect(options.initialState.title).toBe('Midas');
      expect(options.initialState.message).toBe('Really?');
      expect(options.initialState.responseButtons.map((b: { value: string }) => b.value)).toEqual(['yes', 'no']);
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(5, true);
      expect(indicatorAccessLog.close).toHaveBeenCalledWith(jasmine.anything(), true);
    });

    it('should use the default confirm text and stop when the user says No', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(of({ NeedsConfirmation: true }));
      answers = ['no'];
      del();
      expect(modalService.show.calls.mostRecent().args[1].initialState.message).toBe(
        'Delete this indicator and all of its summary data?'
      );
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledTimes(1);
      expect(indicatorAccessLog.close).not.toHaveBeenCalled();
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
    });

    it('should confirm a Rate before deleting and delete on Yes', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 9, TypeOfRule: SmarTrackRuleType.Rate }));
      answers = ['yes'];
      del();
      const options = modalService.show.calls.mostRecent().args[1];
      expect(options.initialState.title).toBe('Midas');
      expect(options.initialState.message).toBe('Are you sure you want to delete this Rate indicator?');
      expect(options.initialState.responseButtons.map((b: { value: string }) => b.value)).toEqual(['yes', 'no']);
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledOnceWith(5, false);
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator deleted', '', 'success');
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
    });

    it('should not delete a Rate on No and still release the lock', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 9, TypeOfRule: SmarTrackRuleType.Rate }));
      answers = ['no'];
      del();
      expect(indicatorService.indicatorDefnDelete).not.toHaveBeenCalled();
      expect(indicatorAccessLog.close).not.toHaveBeenCalled();
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
      expect(component['deleting']).toBeFalse();
    });

    it('should not ask the client-side confirm for a non-Rate', () => {
      indicatorService.indicatorDefnGet.and.returnValue(of({ LockID: 9, TypeOfRule: SmarTrackRuleType.Count }));
      del();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(indicatorService.indicatorDefnDelete).toHaveBeenCalledWith(5, false);
    });

    it('should toast when the delete fails and allow another', () => {
      indicatorService.indicatorDefnDelete.and.returnValue(throwError(() => new Error('x')));
      del();
      expect(toastService.genericToast).toHaveBeenCalledWith('Indicator could not be deleted', 'Try again.', 'error');
      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
      expect(component['deleting']).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // CREATE / MANUAL MODAL
  // ---------------------------------------------------------------------------

  describe('onCreate', () => {
    const ev = (detail: unknown) => ({ detail }) as CustomEvent<unknown>;
    beforeEach(() => create());

    it('should ignore unknown or missing keys', () => {
      call('onCreate', null);
      call('onCreate', ev(null));
      call('onCreate', ev('Worklist'));
      call('onCreate', ev({ key: 'Focus' }));
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component['manualOpen']()).toBeFalse();
    });

    it('should open a new editor pill for an item object or a key', () => {
      call('onCreate', ev({ key: SmarTrackRuleType.Count }));
      const first = router.navigate.calls.mostRecent().args[0];
      expect(first[0]).toBe('/reporting/indicator-definition');
      expect(first[2]).toMatch(/^new-Count-\d+$/);
      call('onCreate', ev(SmarTrackRuleType.DaysAtRisk));
      const second = router.navigate.calls.mostRecent().args[0];
      expect(second[2]).toMatch(/^new-DaysAtRisk-\d+$/);
      expect(Number(second[2].split('-')[2])).toBeGreaterThan(Number(first[2].split('-')[2]));
      expect(stored()).toBeTruthy();
    });

    it('should open a fresh Manual Entry modal, once', () => {
      component['manualDraft'].set({ oid: 3 } as ManualIndicatorDraft);
      component['manualOid'].set(3);
      call('onCreate', ev(SmarTrackRuleType.ManualIndicator));
      expect(component['manualOpen']()).toBeTrue();
      expect(component['manualDraft']()).toBeNull();
      expect(component['manualOid']()).toBe(0);
      component['manualOid'].set(8);
      call('onCreate', ev(SmarTrackRuleType.ManualIndicator));
      expect(component['manualOid']()).toBe(8);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('onManualClosed / onManualDirtyChange', () => {
    beforeEach(() => {
      create();
      dictionaryService.getDictionary.calls.reset();
      component['manualOpen'].set(true);
      component['manualDraft'].set({ oid: 3 } as ManualIndicatorDraft);
      component['manualOid'].set(3);
    });

    it('should reset the modal state without requerying when nothing was saved', () => {
      call('onManualClosed', false);
      expect(component['manualOpen']()).toBeFalse();
      expect(component['manualDraft']()).toBeNull();
      expect(component['manualOid']()).toBe(0);
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(PILL, false);
      expect(stored().manualDraft).toBeNull();
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should requery the current page after a save', () => {
      call('onManualClosed', true);
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should mirror the dirty state on the pill', () => {
      call('onManualDirtyChange', true);
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(PILL, true);
    });
  });
});
