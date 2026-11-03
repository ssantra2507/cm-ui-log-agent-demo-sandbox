import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, throwError } from 'rxjs';
import { MidasFunctions } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';
import { RoleDefinitionListComponent } from './role-definition-list.component';

const makeRole = (OID: number, Name: string, Code: string): UserDefinitionLookupItem =>
  ({ OID, Name, Code } as UserDefinitionLookupItem);

describe('RoleDefinitionListComponent', () => {
  let component: RoleDefinitionListComponent;
  let fixture: ComponentFixture<RoleDefinitionListComponent>;
  let openItemsServiceSpy: jasmine.SpyObj<OpenitemsService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let patientServiceSpy: jasmine.SpyObj<PatientService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let userDefinitionServiceSpy: jasmine.SpyObj<UserDefinitionService>;
  let spinnerServiceSpy: jasmine.SpyObj<NgxSpinnerService>;
  let helpServiceSpy: jasmine.SpyObj<HelpService>;
  let pillCloseEventEmitter: EventEmitter<{ id: number }>;

  beforeEach(async () => {
    pillCloseEventEmitter = new EventEmitter<{ id: number }>();
    openItemsServiceSpy = jasmine.createSpyObj(
      'OpenitemsService',
      ['getItemList', 'registerItem', 'setItemRoute', 'removeItem', 'getItemIndexByProp', 'selectItem'],
      { pillCloseEvent: pillCloseEventEmitter, accessArray: [] }
    );
    openItemsServiceSpy.getItemList.and.returnValue([{} as any]);
    openItemsServiceSpy.getItemIndexByProp.and.returnValue(-1);
    openItemsServiceSpy.registerItem.and.returnValue(7);

    routerSpy = jasmine.createSpyObj('Router', ['navigate'], {
      url: '/role-definition/DP',
      routeReuseStrategy: { shouldReuseRoute: () => true },
    });
    patientServiceSpy = jasmine.createSpyObj('PatientService', ['clearPatient']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    userDefinitionServiceSpy = jasmine.createSpyObj('UserDefinitionService', ['searchRoles']);
    userDefinitionServiceSpy.searchRoles.and.returnValue(of({ items: [], paging: { TotalBatches: 0 } as any }));
    spinnerServiceSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    helpServiceSpy = jasmine.createSpyObj('HelpService', ['getFieldHelp']);

    await TestBed.configureTestingModule({
      imports: [RoleDefinitionListComponent],
      providers: [
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: PatientService, useValue: patientServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: UserDefinitionService, useValue: userDefinitionServiceSpy },
        { provide: NgxSpinnerService, useValue: spinnerServiceSpy },
        { provide: HelpService, useValue: helpServiceSpy },
        { provide: FieldRulesService, useValue: { showRules$: of(false) } },
        { provide: BsModalService, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ FunctionCode: 'DP' }) } },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleDefinitionListComponent);
    component = fixture.componentInstance;

    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'getStoredData').and.returnValue(null);
    spyOn(component, 'saveDataToSessionStorage');
  });

  describe('INITIAL STATE', () => {
    // default signal state before ngOnInit runs
    it('should default searchText, sortField, sortOrder and currentPage', () => {
      expect((component as any).searchText()).toBe('');
      expect((component as any).sortField()).toBe('Name');
      expect((component as any).sortOrder()).toBe(1);
      expect((component as any).currentPage()).toBe(1);
      expect((component as any).loading()).toBeTrue();
    });

    it('should set the title to Role Definition', () => {
      expect(component.title).toBe('Role Definition');
    });
  });

  describe('ngOnInit', () => {
    // disables router route-reuse so a re-navigation to this same path re-runs ngOnInit
    it('should disable route reuse', () => {
      component.ngOnInit();
      expect(routerSpy.routeReuseStrategy.shouldReuseRoute(null, null)).toBeFalse();
    });

    // resolves the function code from the route, defaulting to ROLEDF when absent
    it('should default functionCode to ROLEDF when the route has none', () => {
      (TestBed.inject(ActivatedRoute).snapshot as any).paramMap = convertToParamMap({});
      component.ngOnInit();
      expect((component as any).functionCode).toBe(MidasFunctions.ROLEDF);
    });

    // reads the function code from the route when present
    it('should read functionCode from the route when present', () => {
      (TestBed.inject(ActivatedRoute).snapshot as any).paramMap = convertToParamMap({ FunctionCode: 'RI' });
      component.ngOnInit();
      expect((component as any).functionCode).toBe('RI');
    });

    // clears any patient context left by a previous pill (CF-030)
    it('should clear patient context', () => {
      component.ngOnInit();
      expect(patientServiceSpy.clearPatient).toHaveBeenCalled();
    });

    // a fresh pill (no stored data) leaves search/sort at their defaults
    it('should leave defaults in place when there is no stored data', () => {
      component.ngOnInit();
      expect((component as any).searchText()).toBe('');
      expect((component as any).sortField()).toBe('Name');
    });

    // a found pill with stored data restores search/sort, defaulting missing sub-fields
    it('should restore search and sort from stored data when found', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({ search: 'admin', sortField: 'Code', sortOrder: -1 });
      component.ngOnInit();
      expect((component as any).searchText()).toBe('admin');
      expect((component as any).searchInput()).toBe('admin');
      expect((component as any).sortField()).toBe('Code');
      expect((component as any).sortOrder()).toBe(-1);
    });

    // a found pill whose stored data is missing fields defaults them
    it('should default missing stored fields to Name/1/empty search', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({});
      component.ngOnInit();
      expect((component as any).searchText()).toBe('');
      expect((component as any).sortField()).toBe('Name');
      expect((component as any).sortOrder()).toBe(1);
    });

    // a found pill reporting no stored data at all leaves defaults untouched
    it('should leave defaults when a found pill has no stored data', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue(null);
      component.ngOnInit();
      expect((component as any).searchText()).toBe('');
    });

    // kicks off the initial role search
    it('should call runSearch via searchRoles', () => {
      component.ngOnInit();
      expect(userDefinitionServiceSpy.searchRoles).toHaveBeenCalled();
    });

    // the pill-close listener closes the page when the event matches this pill
    it('should close the page when the pill-close event matches this footer item', () => {
      component.ngOnInit();
      (component as any).footerItemIndex = 7;
      pillCloseEventEmitter.emit({ id: 7 });
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
      expect(openItemsServiceSpy.removeItem).toHaveBeenCalledWith(7);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
    });

    // a pill-close event for a different footer item is ignored
    it('should ignore a pill-close event for a different footer item', () => {
      component.ngOnInit();
      (component as any).footerItemIndex = 7;
      (component.saveDataToSessionStorage as jasmine.Spy).calls.reset();
      pillCloseEventEmitter.emit({ id: 99 });
      expect(component.saveDataToSessionStorage).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    // persists pill state before the base class unsubscribes
    it('should save to session storage before destroying', () => {
      component.ngOnDestroy();
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    // reflects the current committed search/sort state
    it('should return the current search and sort state', () => {
      (component as any).searchText.set('admin');
      (component as any).sortField.set('Code');
      (component as any).sortOrder.set(-1);
      expect((component as any).getDataToStore()).toEqual({ search: 'admin', sortField: 'Code', sortOrder: -1 });
    });
  });

  describe('onHelp', () => {
    // wires dynamic help with the legacy form/module names (shared UserDefinition.vb form)
    it('should request field help for Role Definition', () => {
      (component as any).onHelp();
      expect(helpServiceSpy.getFieldHelp).toHaveBeenCalledWith('Role Definition', 'UserDefinition', 'CareMgmt');
    });
  });

  describe('onSearch', () => {
    // reads a string CustomEvent detail
    it('should set searchInput from a string event detail', () => {
      (component as any).onSearch({ detail: 'abc' } as unknown as CustomEvent);
      expect((component as any).searchInput()).toBe('abc');
    });

    // falls back to event.target.value when there is no usable detail
    it('should fall back to event.target.value when there is no usable detail', () => {
      (component as any).onSearch({ detail: undefined, target: { value: 'typed' } } as unknown as Event);
      expect((component as any).searchInput()).toBe('typed');
    });

    // does not yet filter — searchText is untouched
    it('should not commit the search text', () => {
      (component as any).onSearch({ detail: 'abc' } as unknown as CustomEvent);
      expect((component as any).searchText()).toBe('');
    });
  });

  describe('onSearchSubmit', () => {
    // commits searchInput into searchText and resets to page 1
    it('should commit searchInput into searchText and reset to page 1', () => {
      (component as any).searchInput.set('admin');
      (component as any).currentPage.set(3);
      (component as any).onSearchSubmit();
      expect((component as any).searchText()).toBe('admin');
      expect((component as any).currentPage()).toBe(1);
    });
  });

  describe('clearResults', () => {
    // empties both the typed and committed search text, resets to page 1
    it('should clear both search signals and reset to page 1', () => {
      (component as any).searchInput.set('admin');
      (component as any).searchText.set('admin');
      (component as any).currentPage.set(2);
      (component as any).clearResults();
      expect((component as any).searchInput()).toBe('');
      expect((component as any).searchText()).toBe('');
      expect((component as any).currentPage()).toBe(1);
    });
  });

  describe('onSort', () => {
    // same field toggles direction
    it('should toggle sortOrder when sorting by the already-active field', () => {
      (component as any).sortField.set('Name');
      (component as any).sortOrder.set(1);
      (component as any).onSort('Name');
      expect((component as any).sortOrder()).toBe(-1);
    });

    // a different field switches to it and resets to ascending
    it('should switch field and reset to ascending when sorting by a new field', () => {
      (component as any).sortField.set('Name');
      (component as any).sortOrder.set(-1);
      (component as any).onSort('Code');
      expect((component as any).sortField()).toBe('Code');
      expect((component as any).sortOrder()).toBe(1);
    });

    // always resets to page 1
    it('should reset to page 1 on any sort change', () => {
      (component as any).currentPage.set(4);
      (component as any).onSort('Code');
      expect((component as any).currentPage()).toBe(1);
    });
  });

  describe('openRole', () => {
    // saves pill state then navigates to the detail route
    it('should save session storage and navigate to the detail route', () => {
      (component as any).functionCode = MidasFunctions.ROLEDF;
      (component as any).openRole(123);
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalledWith([`/role-definition/${MidasFunctions.ROLEDF}/123`]);
    });
  });

  describe('createRole', () => {
    // navigates with an incrementing new-N nonce segment
    it('should navigate with an incrementing new-N nonce', () => {
      (component as any).functionCode = MidasFunctions.ROLEDF;
      (component as any).createRole();
      const firstCall = routerSpy.navigate.calls.mostRecent().args[0] as string[];
      expect(firstCall[0]).toBe('/role-definition');
      expect(firstCall[1]).toBe(MidasFunctions.ROLEDF);
      expect(firstCall[2]).toMatch(/^new-\d+$/);
      const firstNonce = Number(firstCall[2].split('-')[1]);

      (component as any).createRole();
      const secondCall = routerSpy.navigate.calls.mostRecent().args[0] as string[];
      const secondNonce = Number(secondCall[2].split('-')[1]);
      expect(secondNonce).toBe(firstNonce + 1);
    });

    // saves session storage before navigating
    it('should save session storage before navigating', () => {
      (component as any).createRole();
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });
  });

  describe('duplicateRole', () => {
    // stops propagation, saves, and navigates with a dup-<oid>-<nonce> segment
    it('should stop propagation and navigate with a dup-<oid>-<nonce> segment', () => {
      (component as any).functionCode = MidasFunctions.ROLEDF;
      const event = { stopPropagation: jasmine.createSpy() } as unknown as Event;
      (component as any).duplicateRole(55, event);

      expect(event.stopPropagation).toHaveBeenCalled();
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
      const call = routerSpy.navigate.calls.mostRecent().args[0] as string[];
      expect(call[0]).toBe('/role-definition');
      expect(call[1]).toBe(MidasFunctions.ROLEDF);
      expect(call[2]).toMatch(/^dup-55-\d+$/);
    });

    // two duplicate clicks on the same source role mint two independent nonces
    it('should mint independent nonces for repeated duplicates of the same role', () => {
      const event = { stopPropagation: jasmine.createSpy() } as unknown as Event;
      (component as any).duplicateRole(55, event);
      const firstCall = routerSpy.navigate.calls.mostRecent().args[0] as string[];
      const firstNonce = Number(firstCall[2].split('-')[2]);

      (component as any).duplicateRole(55, event);
      const secondCall = routerSpy.navigate.calls.mostRecent().args[0] as string[];
      const secondNonce = Number(secondCall[2].split('-')[2]);

      expect(secondNonce).toBe(firstNonce + 1);
    });
  });

  describe('runSearch', () => {
    // a single page of results needs no second call
    it('should load once when the first page is the only page', () => {
      userDefinitionServiceSpy.searchRoles.and.returnValue(
        of({ items: [makeRole(1, 'Pharmacist', 'PHARM')], paging: { TotalBatches: 1 } as any })
      );
      (component as any).runSearch();
      expect(userDefinitionServiceSpy.searchRoles).toHaveBeenCalledTimes(1);
      expect((component as any).allRoles()).toEqual([makeRole(1, 'Pharmacist', 'PHARM')]);
      expect((component as any).loading()).toBeFalse();
      expect(spinnerServiceSpy.hide).toHaveBeenCalled();
    });

    // more than one page triggers a second, full-dataset fetch
    it('should fetch the full dataset when there is more than one page', () => {
      userDefinitionServiceSpy.searchRoles.and.returnValues(
        of({ items: [makeRole(1, 'Pharmacist', 'PHARM')], paging: { TotalBatches: 2 } as any }),
        of({
          items: [makeRole(1, 'Pharmacist', 'PHARM'), makeRole(2, 'Nursing Staff', 'NURS')],
          paging: { TotalBatches: 2 } as any,
        })
      );
      (component as any).runSearch();
      expect(userDefinitionServiceSpy.searchRoles).toHaveBeenCalledTimes(2);
      expect((component as any).allRoles()).toHaveSize(2);
    });

    // the second-phase call failing falls back to the first page's data
    it('should fall back to first-page data when the second-phase fetch errors', () => {
      userDefinitionServiceSpy.searchRoles.and.returnValues(
        of({ items: [makeRole(1, 'Pharmacist', 'PHARM')], paging: { TotalBatches: 2 } as any }),
        throwError(() => new Error('boom'))
      );
      (component as any).runSearch();
      expect((component as any).allRoles()).toEqual([makeRole(1, 'Pharmacist', 'PHARM')]);
      expect((component as any).loading()).toBeFalse();
    });

    // the first-phase call failing announces the failure rather than showing an empty grid
    it('should announce the failure when the first-phase fetch errors', () => {
      userDefinitionServiceSpy.searchRoles.and.returnValue(throwError(() => new Error('boom')));
      (component as any).runSearch();
      expect((component as any).loadFailed()).toBeTrue();
      expect((component as any).allRoles()).toEqual([]);
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'Roles could not be loaded',
        'Try again, or contact support.',
        'error'
      );
    });

    // loadFailed is reset to false at the start of a fresh search
    it('should reset loadFailed at the start of a fresh search', () => {
      (component as any).loadFailed.set(true);
      userDefinitionServiceSpy.searchRoles.and.returnValue(of({ items: [], paging: { TotalBatches: 1 } as any }));
      (component as any).runSearch();
      expect((component as any).loadFailed()).toBeFalse();
    });
  });

  describe('onPageChange', () => {
    // sets currentPage from the event detail
    it('should set currentPage from the event detail', () => {
      (component as any).onPageChange({ detail: { page: 3 } } as unknown as CustomEvent);
      expect((component as any).currentPage()).toBe(3);
    });

    // a falsy page defaults to 1
    it('should default to page 1 when the event has no usable page', () => {
      (component as any).onPageChange({ detail: { page: 0 } } as unknown as CustomEvent);
      expect((component as any).currentPage()).toBe(1);
    });
  });

  describe('filteredRoles / rows / totalPages computed', () => {
    beforeEach(() => {
      (component as any).allRoles.set([makeRole(1, 'Pharmacist', 'PHARM'), makeRole(2, 'Nursing Staff', 'NURS')]);
    });

    // filters by Name or Code, case-insensitively
    it('should filter by Name or Code case-insensitively', () => {
      (component as any).searchText.set('pharm');
      expect((component as any).filteredRoles()).toEqual([makeRole(1, 'Pharmacist', 'PHARM')]);
    });

    // no search term returns every role
    it('should return every role when there is no search term', () => {
      expect((component as any).filteredRoles()).toHaveSize(2);
    });

    // sorts ascending/descending by the active field
    it('should sort ascending and descending by the active field', () => {
      (component as any).sortField.set('Name');
      (component as any).sortOrder.set(1);
      expect((component as any).filteredRoles().map((r: UserDefinitionLookupItem) => r.Name)).toEqual([
        'Nursing Staff',
        'Pharmacist',
      ]);

      (component as any).sortOrder.set(-1);
      expect((component as any).filteredRoles().map((r: UserDefinitionLookupItem) => r.Name)).toEqual([
        'Pharmacist',
        'Nursing Staff',
      ]);
    });

    // totalPages derives from the filtered count, not the raw count
    it('should derive totalPages from the filtered result count', () => {
      (component as any).searchText.set('pharm');
      expect((component as any).totalPages()).toBe(1);
    });

    // rows slices filteredRoles for the current page
    it('should slice filteredRoles for the current page', () => {
      (component as any).currentPage.set(1);
      expect((component as any).rows()).toHaveSize(2);
    });
  });
});
