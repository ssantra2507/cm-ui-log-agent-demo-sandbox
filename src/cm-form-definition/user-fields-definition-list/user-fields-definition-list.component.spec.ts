import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ListingPageComponent } from 'src/cm-core/layout/listing-page/listing-page.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';
import {
  USER_FIELDS_LISTING_KEY,
  UserFieldsDefinitionListComponent,
  UserFieldsDefnListEntity,
} from './user-fields-definition-list.component';

describe('UserFieldsDefinitionListComponent', () => {
  let component: UserFieldsDefinitionListComponent;
  let fixture: ComponentFixture<UserFieldsDefinitionListComponent>;

  let userFieldDefinitionService: jasmine.SpyObj<UserFieldDefinitionService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let patientService: jasmine.SpyObj<PatientService>;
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
    accessArray: number[];
    newPageStatus: boolean;
    standardFileNumber: string;
    userSelectedValue: string;
    pillCloseEvent: Subject<{ id: number }>;
  };
  let staleOIDs: Set<number>;
  let staleFileNumbers: Set<number>;
  let formDefinitionService: Pick<
    FormDefinitionService,
    'markDefinitionStale' | 'isDefinitionStale' | 'isStandardFileNumberStale' | 'clearStaleDefinitions'
  >;
  let sessionStore: Map<string, unknown>;
  let router: jasmine.SpyObj<Router>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let modalService: jasmine.SpyObj<BsModalService>;

  const row = (over: Partial<UserFieldItem> = {}): UserFieldItem =>
    ({
      Name: 'SURGERY USER FIELDS',
      OID: 11,
      StandardFileNumber: 1290,
      LastUpdate: '2026-01-02',
      Status: 'Active',
      ...over,
    }) as UserFieldItem;

  const pageOf = (rows: UserFieldItem[], counts = { total: rows.length, pageCount: rows.length ? 1 : 0 }) =>
    of({ UserFieldItems: rows, TotalCount: counts.total, PageCount: counts.pageCount } as unknown) as Observable<never>;

  beforeEach(async () => {
    sessionStore = new Map<string, unknown>();
    // Logged in by default, so a plain destroy is an ordinary navigation (AB#1780054).
    authService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['isUserLoggedIn']);
    authService.isUserLoggedIn.and.returnValue(true);
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show', 'hide', 'getModalsCount']);

    userFieldDefinitionService = jasmine.createSpyObj<UserFieldDefinitionService>('UserFieldDefinitionService', [
      'getUserFieldDefinitionList',
    ]);
    userFieldDefinitionService.getUserFieldDefinitionList.and.returnValue(pageOf([row()]));

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);
    helpService = jasmine.createSpyObj<HelpService>('HelpService', ['loadHelpDocument']);
    patientService = jasmine.createSpyObj<PatientService>('PatientService', ['clearPatient']);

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
      accessArray: [],
      newPageStatus: true,
      standardFileNumber: '',
      userSelectedValue: '',
      pillCloseEvent: new Subject<{ id: number }>(),
    };

    router = jasmine.createSpyObj<Router>('Router', ['navigate'], { url: '/formdefinition/ESD' });

    const sessionStorage = {
      getItemAsValue: (key: string) => sessionStore.get(key) ?? null,
      getItemAsString: () => null as string,
      setItem: (key: string, value: unknown) => sessionStore.set(key, value),
      removeItem: (key: string) => sessionStore.delete(key),
    };

    // Backed by real Sets so the semantics match the service (`form-definition.service.spec.ts`).
    staleOIDs = new Set<number>();
    staleFileNumbers = new Set<number>();
    formDefinitionService = {
      markDefinitionStale: (oid: number, standardFileNumber?: number | string) => {
        if (oid > 0) {
          staleOIDs.add(oid);
        }
        if (Number(standardFileNumber) > 0) {
          staleFileNumbers.add(Number(standardFileNumber));
        }
      },
      isDefinitionStale: (oid: number) => staleOIDs.has(oid),
      isStandardFileNumberStale: (fileNumber: number | string) => staleFileNumbers.has(Number(fileNumber)),
      clearStaleDefinitions: () => {
        staleOIDs.clear();
        staleFileNumbers.clear();
      },
    };

    await TestBed.configureTestingModule({
      imports: [UserFieldsDefinitionListComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UserFieldDefinitionService, useValue: userFieldDefinitionService },
        { provide: AuthenticationService, useValue: authService },
        { provide: LockingService, useValue: jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']) },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: HelpService, useValue: helpService },
        { provide: PatientService, useValue: patientService },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: openItemsService },
        { provide: SessionStorageService, useValue: sessionStorage },
        { provide: Router, useValue: router },
        { provide: ToastrService, useValue: jasmine.createSpyObj<ToastrService>('ToastrService', ['error']) },
        { provide: EncounterService, useValue: {} },
        { provide: FormDefinitionService, useValue: formDefinitionService },
      ],
    })
      // The shared listing child has its own spec; the host test must not depend on its rendering.
      .overrideComponent(UserFieldsDefinitionListComponent, { remove: { imports: [ListingPageComponent] } })
      .compileComponents();

    fixture = TestBed.createComponent(UserFieldsDefinitionListComponent);
    component = fixture.componentInstance;
  });

  const init = (): void => component.ngOnInit();

  describe('loading the list', () => {
    it('clears patient context before anything else (CF-030)', () => {
      init();
      expect(patientService.clearPatient).toHaveBeenCalled();
    });

    it('fetches page 1 with the page size and an empty search', () => {
      init();
      expect(userFieldDefinitionService.getUserFieldDefinitionList).toHaveBeenCalledWith(1, 10, '');
      expect(component.pageRows().length).toBe(1);
      expect(component.loading()).toBeFalse();
    });

    it('takes total and page count from the response, not from the returned array', () => {
      userFieldDefinitionService.getUserFieldDefinitionList.and.returnValue(
        pageOf([row()], { total: 37, pageCount: 4 })
      );
      init();
      expect(component.total()).toBe(37);
      expect(component.pageCount()).toBe(4);
    });

    it('re-requests the last real page when the requested page is past PageCount', () => {
      userFieldDefinitionService.getUserFieldDefinitionList.and.returnValues(
        pageOf([], { total: 12, pageCount: 2 }),
        pageOf([row()], { total: 12, pageCount: 2 })
      );
      init();
      userFieldDefinitionService.getUserFieldDefinitionList.calls.reset();
      userFieldDefinitionService.getUserFieldDefinitionList.and.returnValues(
        pageOf([], { total: 12, pageCount: 2 }),
        pageOf([row()], { total: 12, pageCount: 2 })
      );
      component.loadList(4);
      expect(userFieldDefinitionService.getUserFieldDefinitionList.calls.allArgs()).toEqual([
        [4, 10, ''],
        [2, 10, ''],
      ]);
      expect(component.currentPage()).toBe(2);
    });

    it('leaves an empty grid, an error bar and a toast when the fetch fails', () => {
      userFieldDefinitionService.getUserFieldDefinitionList.and.returnValue(throwError(() => new Error('boom')));
      init();
      expect(component.pageRows()).toEqual([]);
      expect(component.loadError()).toBe('User field definitions could not be loaded.');
      expect(toastService.genericToast).toHaveBeenCalledWith('Unable to load user field definitions', '', 'warning');
    });

    it('keeps only the latest request when an older one is still in flight (switchMap)', () => {
      const slow = new Subject<never>();
      userFieldDefinitionService.getUserFieldDefinitionList.and.returnValues(slow.asObservable(), pageOf([row({ OID: 22 })]));
      init();
      component.onSearch('risk');
      slow.next({ UserFieldItems: [row({ OID: 99 })], TotalCount: 1, PageCount: 1 } as never);
      expect(component.pageRows().map((r) => r.OID)).toEqual([22]);
    });
  });

  describe('search, page and sort', () => {
    beforeEach(() => init());

    it('passes the trimmed search term to the server and starts again at page 1', () => {
      component.onSearch('  risk ');
      expect(userFieldDefinitionService.getUserFieldDefinitionList).toHaveBeenCalledWith(1, 10, 'risk');
    });

    it('does not refetch for an unchanged term', () => {
      userFieldDefinitionService.getUserFieldDefinitionList.calls.reset();
      component.onSearch('');
      expect(userFieldDefinitionService.getUserFieldDefinitionList).not.toHaveBeenCalled();
    });

    it('refetches page 1 on a page-size change', () => {
      component.onPage({ page: 3, pageSize: 25 });
      expect(userFieldDefinitionService.getUserFieldDefinitionList).toHaveBeenCalledWith(1, 25, '');
    });

    it('stores the sort for the pill restore without refetching', () => {
      userFieldDefinitionService.getUserFieldDefinitionList.calls.reset();
      component.onSort({ field: 'Name', direction: 'asc' } as never);
      expect(component.sort()).toEqual({ field: 'Name', direction: 'asc' } as never);
      expect(userFieldDefinitionService.getUserFieldDefinitionList).not.toHaveBeenCalled();
    });

    it('opens Help from the title action', () => {
      component.onAction('help');
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('presentation (U-1)', () => {
    it('shows exactly Name and Last Modified as data columns — no Status, no In Use', () => {
      expect(component.columns.map((c) => c.header)).toEqual(['Name', 'Last Modified']);
      expect(component.columns[0].type).toBe('link');
      expect(component.columns[1].field).toBe('LastUpdate');
    });

    it('sizes Name at 77.5% so the actions column keeps ~8%, as on the Focus listing', () => {
      expect(component.columns.map((c) => c.width)).toEqual(['77.5%', '14.5%']);
    });

    it('offers a single Open row action and no Create / Import', () => {
      expect(component.rowMenu).toEqual([{ id: 'open', text: 'Open' }]);
      expect(component.toolbarActions.map((a) => a.id)).toEqual(['help']);
    });

    it('keys rows by StandardFileNumber, since undefined screens share OID 0', () => {
      fixture.detectChanges();
      const listing = fixture.nativeElement.querySelector('cm-listing-page');
      expect(listing.getAttribute('rowKey')).toBe('StandardFileNumber');
    });
  });

  describe('opening a definition', () => {
    let navigate: jasmine.Spy;

    beforeEach(() => {
      init();
      navigate = spyOn(component['nv'], 'navigate');
    });

    it('opens a defined screen by its OID, which is also the MIDPFC lock id', () => {
      component.openDefinition(row({ OID: 11 }));
      expect(navigate.calls.mostRecent().args[0]).toBe(MidasFunctions.ESD);
      expect(navigate.calls.mostRecent().args[8]).toBe(11);
    });

    it('opens an undefined screen on the deterministic slot -StandardFileNumber, never 0 (CF-024)', () => {
      component.openDefinition(row({ OID: 0, StandardFileNumber: 1290 }));
      expect(navigate.calls.mostRecent().args[8]).toBe(-1290);
    });

    it('seeds the editor exactly as the retired modal did', () => {
      component.openDefinition(row({ OID: 0, StandardFileNumber: 1290, Name: 'RISK MANAGEMENT USER FIELDS' }));
      expect(openItemsService.standardFileNumber).toBe('90');
      expect(openItemsService.userSelectedValue).toBe('RISK MANAGEMENT USER FIELDS');
      expect(openItemsService.newPageStatus).toBeFalse();
    });

    it('treats the Name link and the Open button as the same navigation', () => {
      const open = spyOn(component, 'openDefinition');
      const target = row();
      component.onRowActivate(target);
      component.onRowMenu({ id: 'open', row: target });
      expect(open.calls.allArgs()).toEqual([[target], [target]]);
    });

    it('ignores a row with no standard file number', () => {
      component.openDefinition(row({ StandardFileNumber: 0 }));
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  describe('pill lifecycle', () => {
    const snapshot = (rows: UserFieldItem[]): UserFieldsDefnListEntity =>
      ({
        pageRows: rows,
        total: 30,
        pageCount: 3,
        searchTerm: 'risk',
        currentPage: 2,
        pageSize: 25,
        sort: null,
      }) as UserFieldsDefnListEntity;

    const restoreFrom = (stored: UserFieldsDefnListEntity): void => {
      openItemsService.getItemIndexByProp.and.returnValue(4);
      sessionStore.set('OpenItems|4', stored);
    };

    it('registers the pill under the bare function-code key', () => {
      init();
      expect(openItemsService.registerItem.calls.mostRecent().args[3]).toBe(USER_FIELDS_LISTING_KEY);
    });

    it('restores the snapshot without refetching', () => {
      restoreFrom(snapshot([row()]));
      init();
      expect(userFieldDefinitionService.getUserFieldDefinitionList).not.toHaveBeenCalled();
      expect(component.currentPage()).toBe(2);
      expect(component.pageSize()).toBe(25);
      expect(component.searchTerm()).toBe('risk');
      expect(component.total()).toBe(30);
    });

    it('refetches when an editor saved or deleted a row by OID', () => {
      formDefinitionService.markDefinitionStale(11);
      restoreFrom(snapshot([row({ OID: 11 })]));
      init();
      expect(userFieldDefinitionService.getUserFieldDefinitionList).toHaveBeenCalledWith(2, 25, 'risk');
    });

    it('refetches when a definition was created on an undefined (OID 0) screen', () => {
      formDefinitionService.markDefinitionStale(-1290, 1290);
      restoreFrom(snapshot([row({ OID: 0, StandardFileNumber: 1290 })]));
      init();
      expect(userFieldDefinitionService.getUserFieldDefinitionList).toHaveBeenCalled();
    });

    it('closes itself on its own pill X (CF-005)', () => {
      init();
      openItemsService.pillCloseEvent.next({ id: component.footerItemIndex });
      expect(openItemsService.removeItem).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('ignores another pill’s X', () => {
      init();
      openItemsService.pillCloseEvent.next({ id: component.footerItemIndex + 1 });
      expect(router.navigate).not.toHaveBeenCalled();
    });

    // AB#1780054 — this lazy module's modals are not reached by AuthenticationService.logout().
    it('closes its open modals on destroy once the user has been logged out', () => {
      init();
      authService.isUserLoggedIn.and.returnValue(false);
      modalService.getModalsCount.and.returnValue(1);

      component.ngOnDestroy();

      expect(modalService.hide).toHaveBeenCalledOnceWith();
    });

    it('leaves modals open on an ordinary destroy while logged in', () => {
      init();
      modalService.getModalsCount.and.returnValue(1);

      component.ngOnDestroy();

      expect(modalService.hide).not.toHaveBeenCalled();
    });
  });
});
