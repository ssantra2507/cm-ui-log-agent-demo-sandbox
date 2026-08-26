import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { of, throwError } from 'rxjs';
import { MidasFunctions } from 'projects/cm-midas-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { SelectCaseComponent, SelectCaseResult } from 'src/cm-core/modal/selectcase/selectcase.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AuthenticationService,
  CoreService,
  DictionaryService,
  EmployeeHealthService,
  EncounterService,
  LockingService,
  OpenitemsService,
  WorkersCompensationService,
} from 'src/cm-services/public-api';
import { EmployeeLookupComponent, EmployeeLookupResult } from './employeelookup.component';

describe('EmployeeLookupComponent', () => {
  let component: EmployeeLookupComponent;
  let fixture: ComponentFixture<EmployeeLookupComponent>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let wcService: jasmine.SpyObj<WorkersCompensationService>;
  let employeeHealthService: jasmine.SpyObj<EmployeeHealthService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  /** Stand-in for the Select Case popup ref returned by modalService.show — the component subscribes
   *  to THIS ref's own onHidden and reads content.result, so tests drive the flow by emitting on it. */
  let caseModalRef: { content: { result: SelectCaseResult }; onHidden: EventEmitter<unknown> };

  const employee: EmployeeLookupResult = { OID: 42, Name: 'Doe, Jane' };

  /** The grid columns the Employees dictionary returns (the response drives columnDefs, not the template). */
  const columnHeaders = ['Description', 'Birthdate', 'Job Title', 'Code'];

  /** Builds a dictionary-lookup response the way the Employees dictionary returns one. */
  const dictResponse = (rows: Record<string, string>[], paging: Record<string, number> = {}) =>
    ({ ColumnHeaders: columnHeaders, Results: { Dict: rows }, ...paging } as any);

  /** Closes the Select Case popup with the given result (mirrors the user acting on the popup). */
  const closeCaseModalWith = (result: SelectCaseResult): void => {
    caseModalRef.content.result = result;
    caseModalRef.onHidden.emit(null);
  };

  /** Navigation is constructed inside the component (not injected), so the prototype is stubbed for
   *  every test — letting the real one run reaches the router/lock/modal stack this suite does not own. */
  let navigateSpy: jasmine.Spy;

  beforeEach(() => {
    navigateSpy = spyOn(Navigation.prototype, 'navigate').and.callFake(() => {});

    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary', 'getBatch']);
    coreService = jasmine.createSpyObj('CoreService', ['getEpisodes']);
    authService = jasmine.createSpyObj('AuthenticationService', ['getUser']);
    wcService = jasmine.createSpyObj('WorkersCompensationService', ['getWorkersCompInfo']);
    employeeHealthService = jasmine.createSpyObj('EmployeeHealthService', ['getEmployeeHealthOID']);
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    caseModalRef = { content: { result: { action: 'cancel' } }, onHidden: new EventEmitter<unknown>() };
    modalService.show.and.returnValue(caseModalRef as unknown as BsModalRef<SelectCaseComponent>);

    dictionaryService.getDictionary.and.returnValue(of(dictResponse([])));
    dictionaryService.getBatch.and.returnValue(of(dictResponse([])));
    coreService.getEpisodes.and.returnValue(of({ Episodes: [] } as any));
    authService.getUser.and.returnValue({ OID: 7 } as any);
    wcService.getWorkersCompInfo.and.returnValue(of({} as any));
    employeeHealthService.getEmployeeHealthOID.and.returnValue(of(123) as any);

    TestBed.configureTestingModule({
      imports: [EmployeeLookupComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: CoreService, useValue: coreService },
        { provide: AuthenticationService, useValue: authService },
        { provide: WorkersCompensationService, useValue: wcService },
        { provide: EmployeeHealthService, useValue: employeeHealthService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['clear']) },
        {
          provide: ToastNotificationService,
          useValue: jasmine.createSpyObj('ToastNotificationService', ['genericToast']),
        },
        { provide: BsModalService, useValue: modalService },
        { provide: OpenitemsService, useValue: jasmine.createSpyObj('OpenitemsService', ['getItemByProp']) },
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['lockCheck']) },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['getEncounter']) },
        { provide: HelpService, useValue: helpService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      // `imports: []` is required, not just cosmetic: CmCoreModule pulls in ModalModule.forRoot(), whose
      // BsModalService provider lands on the component's own injector and shadows the spy provided above.
    }).overrideComponent(EmployeeLookupComponent, { set: { template: '', imports: [] } });

    fixture = TestBed.createComponent(EmployeeLookupComponent);
    component = fixture.componentInstance;
    component.cmFunction = { FunctionCode: MidasFunctions.WKCPE };
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should fetch the unfiltered employee list on open (mirrors legacy DictionaryLookup.vb wildcard fetch)', () => {
    dictionaryService.getDictionary.and.returnValue(
      of(dictResponse([{ OID: '1', Description: 'Adams, Oliver' }]))
    );

    fixture.detectChanges();

    expect(dictionaryService.getDictionary).toHaveBeenCalledWith(DictionaryEnum.Employees as any, {
      FunctionCode: MidasFunctions.WKCPE,
      PageSize: component.pageSize,
      SearchColumn: 'Description',
    } as any);
    expect(component.results().length).toEqual(1);
  });

  describe('title', () => {
    it('should build the WC modal title', () => {
      expect(component.title).toEqual("Employee Lookup - Worker's Compensation");
    });

    it('should title Employee Health from the entry function code', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      expect(component.title).toEqual('Employee Lookup - Employee Health');
    });

    it('should title Employee Health from the inquiry function code', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.EMHI };
      expect(component.title).toEqual('Employee Lookup - Employee Health');
    });

    it('should prefer an explicit lookup title when the caller supplies one', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.WKCPE, LookupOptions: { LookupTitle: 'Claims' } };
      expect(component.title).toEqual('Employee Lookup - Claims');
    });

    it('should fall back to the display name without its Entry/Inquiry suffix', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.RE, DisplayName: 'Risk Entry' };
      expect(component.title).toEqual('Employee Lookup - Risk');
      component.cmFunction = { FunctionCode: MidasFunctions.RI, DisplayName: 'Risk Inquiry' };
      expect(component.title).toEqual('Employee Lookup - Risk');
    });

    it('should use the bare title when no suffix can be resolved', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.RE };
      expect(component.title).toEqual('Employee Lookup');
    });

    it('should use the bare title before the caller sets a function', () => {
      component.cmFunction = undefined as any;
      expect(component.title).toEqual('Employee Lookup');
    });
  });

  it('should show the Select-Case step for Workers Comp only', () => {
    expect(component.hasCaseStep).toBeTrue();
    component.cmFunction = { FunctionCode: MidasFunctions.WKCPI };
    expect(component.hasCaseStep).toBeTrue();
    component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
    expect(component.hasCaseStep).toBeFalse();
    component.cmFunction = undefined as any;
    expect(component.hasCaseStep).toBeFalse();
  });

  describe('searchDisabled', () => {
    it('should disable Search until a criterion is entered', () => {
      expect(component.searchDisabled).toBeTrue();
    });

    it('should stay disabled for whitespace-only criteria', () => {
      component.dictBeginsWith = '   ';
      component.dictContains = '  ';
      component.fileNo = ' ';
      expect(component.searchDisabled).toBeTrue();
    });

    it('should enable Search for a Begins With term', () => {
      component.dictBeginsWith = 'Adams';
      expect(component.searchDisabled).toBeFalse();
    });

    it('should enable Search for a Contains term', () => {
      component.dictContains = 'Oliver';
      expect(component.searchDisabled).toBeFalse();
    });

    it('should enable Search for a File No. on Workers Comp only', () => {
      component.fileNo = 'WC-1';
      expect(component.searchDisabled).toBeFalse();
      // Employee Health has no File No. field, so it must not enable Search on its own.
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      expect(component.searchDisabled).toBeTrue();
    });
  });

  describe('searchStatusClass', () => {
    it('should style the in-flight message as happy-text', () => {
      component.statusMessage.set('Search underway, please wait...');
      expect(component.searchStatusClass).toEqual('happy-text');
    });

    it('should style a no-results message as unhappy-text (mirrors PatientLookup getSearchStatusClass)', () => {
      component.statusMessage.set('No results found.');
      expect(component.searchStatusClass).toEqual('unhappy-text');
    });

    it('should style an error message as unhappy-text', () => {
      component.statusMessage.set('Error encountered while searching.');
      expect(component.searchStatusClass).toEqual('unhappy-text');
    });
  });

  describe('search', () => {
    it('should scope the employee-dictionary search by the target function code and page size', () => {
      component.dictBeginsWith = 'Adams';
      component.search();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(DictionaryEnum.Employees as any, {
        FunctionCode: MidasFunctions.WKCPE,
        PageSize: component.pageSize,
        SearchColumn: 'Description',
        Input: 'Adams',
      } as any);
    });

    it('should not search when no criteria are entered (the Enter-key path)', () => {
      component.search();
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should send the selected Search By column', () => {
      component.dictSearchBy = 'Code';
      component.dictBeginsWith = '5632';
      component.search();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Employees as any,
        jasmine.objectContaining({ SearchColumn: 'Code' })
      );
    });

    it('should omit the Search By column when none is selected', () => {
      component.dictSearchBy = '';
      component.dictBeginsWith = 'Adams';
      component.search();
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1] as any).not.toEqual(
        jasmine.objectContaining({ SearchColumn: jasmine.anything() })
      );
    });

    it('should left-anchor the Begins With term and mark up Contains with the Cache delimiter', () => {
      component.dictBeginsWith = 'Bell';
      component.dictContains = 'marvin';
      component.search();
      // dictlookup.component.ts:412-434 — `Bell[marvin` = begins with "Bell" AND contains "marvin".
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Employees as any,
        jasmine.objectContaining({ Input: 'Bell[marvin' })
      );
    });

    it('should search on Contains alone', () => {
      component.dictContains = 'marvin';
      component.search();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Employees as any,
        jasmine.objectContaining({ Input: '[marvin' })
      );
    });

    it('should not double the contains delimiter when the user typed it', () => {
      component.dictContains = '[marvin';
      component.search();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Employees as any,
        jasmine.objectContaining({ Input: '[marvin' })
      );
    });

    it('should clear any prior selection and announce the search while it is in flight', () => {
      const statuses: string[] = [];
      dictionaryService.getDictionary.and.callFake(() => {
        statuses.push(component.statusMessage());
        expect(component.searching()).toBeTrue();
        return of(dictResponse([]));
      });
      component.selectEmployee(employee);
      component.dictBeginsWith = 'Adams';

      component.search();

      expect(statuses).toEqual(['Search underway, please wait...']);
      expect(component.selectedEmployee()).toBeNull();
    });

    it('should clear stale rows before a re-fetch so the grid does not linger while the new search is in flight', () => {
      dictionaryService.getDictionary.and.returnValue(
        of(dictResponse([{ OID: '42', Description: 'Adams, Oliver' }]))
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      expect(component.results().length).toEqual(1);

      let resultsDuringFetch: unknown;
      dictionaryService.getDictionary.and.callFake(() => {
        resultsDuringFetch = component.results();
        return of(dictResponse([]));
      });
      component.dictBeginsWith = 'Bell';
      component.search();

      expect(resultsDuringFetch).toEqual([]);
    });

    it('should map dictionary rows into results and clear the status when rows return', () => {
      dictionaryService.getDictionary.and.returnValue(
        of(
          dictResponse([
            { OID: '42', Description: 'Adams, Oliver', Birthdate: '1/28/1920', 'Job Title': 'Nurse', Code: '563214879' },
          ])
        )
      );

      component.dictBeginsWith = 'Adams';
      component.search();

      expect(component.results().length).toEqual(1);
      expect(component.results()[0].OID).toEqual(42);
      expect(component.results()[0].Name).toEqual('Adams, Oliver');
      expect(component.results()[0].Birthdate).toEqual('1/28/1920');
      expect(component.results()[0].JobTitle).toEqual('Nurse');
      expect(component.results()[0].Code).toEqual('563214879');
      expect(component.statusMessage()).toEqual('');
      expect(component.searching()).toBeFalse();
    });

    it('should default a non-numeric OID and a blank name so the row still keys the case lookup safely', () => {
      // Description must be present (even empty): Dictionaries.parseDictionary drops rows whose resolved
      // Name is undefined, because it compares against an undefined filterValue.
      dictionaryService.getDictionary.and.returnValue(
        of(dictResponse([{ OID: 'not-a-number', Description: '' } as any]))
      );
      component.dictBeginsWith = 'Adams';
      component.search();

      expect(component.results().length).toEqual(1);
      expect(component.results()[0].OID).toEqual(0);
      expect(component.results()[0].Name).toEqual('');
    });

    it('should build the grid columns from the response headers and widths', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Job Title'],
          ColumnWidths: [200, 9999],
          Results: { Dict: [] },
        } as any)
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      // 'Description' maps to the 'Name' row key, is relabelled 'Name', and takes its share of the
      // table instead of its server width (200). Job Title is not a known column, so its 9999 width
      // still means "no explicit width".
      expect(component.columnDefs()).toEqual([
        { header: 'Name', field: 'Name', widthPercent: 35 },
        { header: 'Job Title', field: 'JobTitle' },
      ]);
    });

    it('should relabel the Code/Description headers for the employee context', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Code', 'Description', 'Dept.'], Results: { Dict: [] } } as any)
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      // Display-only relabel — the row keys (fields) are unchanged. Code is not width-managed, so with
      // no ColumnWidths in the response it passes through unsized.
      expect(component.columnDefs()).toEqual([
        { header: 'Emp. ID', field: 'Code' },
        { header: 'Name', field: 'Name', widthPercent: 35 },
        { header: 'Dept.', field: 'Dept', widthPercent: 25 },
      ]);
    });

    it('should override only Name and Dept. across the full Employee Health column set', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Code', 'Description', 'Dept.', 'Hosp.', 'Hire Date', 'Term. Date'],
          ColumnWidths: [80, 300, 150, 60, 100, 100],
          Results: { Dict: [] },
        } as any)
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      // Name and Dept. take their shares; every other column keeps the dictionary's own pixel width, so
      // a dictionary change to the column set needs no code change here.
      expect(component.columnDefs()).toEqual([
        { header: 'Emp. ID', field: 'Code', width: 80 },
        { header: 'Name', field: 'Name', widthPercent: 35 },
        { header: 'Dept.', field: 'Dept', widthPercent: 25 },
        { header: 'Hosp.', field: 'Hosp', width: 60 },
        { header: 'Hire Date', field: 'HireDate', width: 100 },
        { header: 'Term. Date', field: 'TermDate', width: 100 },
      ]);
    });

    it('should leave an unrecognised column set entirely to the dictionary widths', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Code', 'Job Title'], ColumnWidths: [80, 9999], Results: { Dict: [] } } as any)
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      // No width-managed column present — behaviour is unchanged from the generic dictionary grid.
      expect(component.columnDefs()).toEqual([
        { header: 'Emp. ID', field: 'Code', width: 80 },
        { header: 'Job Title', field: 'JobTitle' },
      ]);
    });

    it('should ignore widths that do not line up with the headers', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Description', 'Job Title'], ColumnWidths: [200], Results: { Dict: [] } } as any)
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      // Mismatched ColumnWidths are discarded, so the unknown Job Title column is left unsized; Name's
      // share is independent of the server widths and still applies.
      expect(component.columnDefs()).toEqual([
        { header: 'Name', field: 'Name', widthPercent: 35 },
        { header: 'Job Title', field: 'JobTitle' },
      ]);
    });

    it('should keep the previous columns and show no rows when the response has no headers', () => {
      dictionaryService.getDictionary.and.returnValue(of(dictResponse([{ OID: '1', Description: 'A' }])));
      component.dictBeginsWith = 'Adams';
      component.search();
      const columns = component.columnDefs();

      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } } as any));
      component.search();

      expect(component.columnDefs()).toEqual(columns);
      expect(component.results()).toEqual([]);
    });

    it('should surface the no-results message when a search matches nothing', () => {
      dictionaryService.getDictionary.and.returnValue(of(dictResponse([])));
      component.dictBeginsWith = 'Nobody';
      component.search();
      expect(component.statusMessage()).toEqual('No results found.');
    });

    it('should surface an error message when the dictionary lookup fails', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('boom')));
      component.dictBeginsWith = 'Adams';
      component.search();
      expect(component.results()).toEqual([]);
      expect(component.paging().WorkID).toEqual(0);
      expect(component.statusMessage()).toEqual('Error encountered while searching.');
      expect(component.searching()).toBeFalse();
    });

    it('should capture the server paging cursor for the results pager', () => {
      dictionaryService.getDictionary.and.returnValue(
        of(dictResponse([{ OID: '1', Description: 'A' }], { WorkID: 555, NumResults: 40, PageCount: 2, CurrentPage: 1 }))
      );
      component.dictBeginsWith = 'Adams';
      component.search();
      expect(component.paging()).toEqual({
        TotalCases: 40,
        TotalBatches: 2,
        BatchNumber: 1,
        WorkID: 555,
        SelectedBatch: 1,
      });
    });

    it('should clear the paging cursor when the response carries no WorkID', () => {
      component.paging.set({ TotalCases: 40, TotalBatches: 2, BatchNumber: 1, WorkID: 555, SelectedBatch: 1 });
      dictionaryService.getDictionary.and.returnValue(of(dictResponse([{ OID: '1', Description: 'A' }])));
      component.dictBeginsWith = 'Adams';
      component.search();
      expect(component.paging()).toEqual({
        TotalCases: 0,
        TotalBatches: 0,
        BatchNumber: 0,
        WorkID: 0,
        SelectedBatch: 0,
      });
    });

    it('should run the search on Enter and ignore other keys', () => {
      const searchSpy = spyOn(component, 'search');
      component.searchOnEnter(new KeyboardEvent('keyup', { key: 'a' }));
      expect(searchSpy).not.toHaveBeenCalled();
      component.searchOnEnter(new KeyboardEvent('keyup', { key: 'Enter' }));
      expect(searchSpy).toHaveBeenCalled();
    });

    it('should clear fields and reload the unfiltered employee list on reset', () => {
      component.dictBeginsWith = 'Adams';
      component.dictContains = 'Oliver';
      component.fileNo = 'WC-1';
      component.selectEmployee(employee);
      component.paging.set({ TotalCases: 40, TotalBatches: 2, BatchNumber: 1, WorkID: 555, SelectedBatch: 1 });
      dictionaryService.getDictionary.and.returnValue(
        of(dictResponse([{ OID: '1', Description: 'Adams, Oliver' }]))
      );

      component.resetSearch();

      expect(component.dictBeginsWith).toEqual('');
      expect(component.dictContains).toEqual('');
      expect(component.fileNo).toEqual('');
      expect(component.selectedEmployee()).toBeNull();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
        DictionaryEnum.Employees as any,
        jasmine.objectContaining({ FunctionCode: MidasFunctions.WKCPE })
      );
      // Reset re-fetches unfiltered, so the results reflect the fresh (not cleared) fetch.
      expect(component.results().length).toEqual(1);
    });
  });

  describe('search by File No.', () => {
    it('should resolve an employee by File No. via getWorkersCompInfo (WC only) and open that exact case', () => {
      wcService.getWorkersCompInfo.and.returnValue(of({ OID: 77, EmployeeOID: 99, EmployeeNumber: 'E-99' } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.fileNo = 'WC-123';

      component.search();

      expect(wcService.getWorkersCompInfo).toHaveBeenCalledWith('WC-123');
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
      // Legacy resolves the case OID from the incident number (WorkersComp.vb:3402); open it, not a new one.
      expect(navSpy).toHaveBeenCalledWith(99, 77);
      expect(component.selectedEmployee()).toEqual({ OID: 99, Name: '', Code: 'E-99' });
      expect(component.searching()).toBeFalse();
    });

    it('should open a new case when the incident carries no case OID', () => {
      wcService.getWorkersCompInfo.and.returnValue(of({ EmployeeOID: 99 } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.fileNo = 'WC-123';

      component.search();

      expect(navSpy).toHaveBeenCalledWith(99, 0);
      expect(component.selectedEmployee()).toEqual({ OID: 99, Name: '', Code: '' });
    });

    it('should show the no-results message when a File No. resolves no employee', () => {
      wcService.getWorkersCompInfo.and.returnValue(of({} as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.fileNo = 'WC-404';

      component.search();

      expect(navSpy).not.toHaveBeenCalled();
      expect(component.results()).toEqual([]);
      expect(component.statusMessage()).toEqual('No results found.');
    });

    it('should surface an error message when the File No. lookup fails', () => {
      wcService.getWorkersCompInfo.and.returnValue(throwError(() => new Error('boom')));
      component.fileNo = 'WC-123';

      component.search();

      expect(component.statusMessage()).toEqual('Error encountered while searching.');
      expect(component.searching()).toBeFalse();
    });

    it('should prefer the dictionary search when the File No. is only whitespace', () => {
      component.dictBeginsWith = 'Adams';
      component.fileNo = '   ';

      component.search();

      expect(wcService.getWorkersCompInfo).not.toHaveBeenCalled();
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('should ignore the File No. field for functions without a case step (Employee Health)', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      component.fileNo = 'WC-123';
      component.dictBeginsWith = 'Adams';

      component.search();

      expect(wcService.getWorkersCompInfo).not.toHaveBeenCalled();
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });
  });

  describe('paging', () => {
    beforeEach(() => {
      component.paging.set({ TotalCases: 40, TotalBatches: 2, BatchNumber: 1, WorkID: 555, SelectedBatch: 1 });
    });

    it('should fetch the requested batch by the server WorkID cursor', () => {
      component.loadBatch('page', 2);
      expect(dictionaryService.getBatch).toHaveBeenCalledWith('page', 555, 2);
      expect(component.selectedEmployee()).toBeNull();
    });

    it('should re-render the grid from the fetched batch', () => {
      dictionaryService.getBatch.and.returnValue(
        of(dictResponse([{ OID: '9', Description: 'Zed' }], { WorkID: 555, NumResults: 40, PageCount: 2, CurrentPage: 2 }))
      );
      component.loadBatch('next', 2);
      expect(component.results()[0].Name).toEqual('Zed');
      expect(component.paging().BatchNumber).toEqual(2);
    });

    it('should not re-fetch the page already displayed', () => {
      dictionaryService.getBatch.and.returnValue(
        of(dictResponse([{ OID: '9', Description: 'Zed' }], { WorkID: 555, PageCount: 2, CurrentPage: 2 }))
      );
      component.loadBatch('page', 2);
      dictionaryService.getBatch.calls.reset();
      component.loadBatch('page', 2);
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
    });

    it('should do nothing without a WorkID cursor', () => {
      component.paging.set({ TotalCases: 0, TotalBatches: 0, BatchNumber: 0, WorkID: 0, SelectedBatch: 0 });
      component.loadBatch('next', 2);
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
    });

    it('should do nothing without a target batch number', () => {
      component.loadBatch('next', 0);
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
    });

    it('should stop searching when a batch fetch fails', () => {
      dictionaryService.getBatch.and.returnValue(throwError(() => new Error('boom')));
      component.loadBatch('next', 2);
      expect(component.searching()).toBeFalse();
    });

    it('should bridge the paginator event to the batch cursor', () => {
      const loadSpy = spyOn(component, 'loadBatch');
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } as any }));
      expect(loadSpy).toHaveBeenCalledWith('page', 2);
    });

    it('should ignore a paginator event with no page', () => {
      const loadSpy = spyOn(component, 'loadBatch');
      component.onPageChange(new CustomEvent('paginate', { detail: {} as any }));
      component.onPageChange(new CustomEvent('paginate'));
      expect(loadSpy).not.toHaveBeenCalled();
    });
  });

  describe('confirm', () => {
    it('should do nothing without a selected employee', () => {
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.confirm();
      expect(coreService.getEpisodes).not.toHaveBeenCalled();
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('should do nothing for a selected row with no OID', () => {
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee({ OID: 0, Name: 'Nobody' });
      component.confirm();
      expect(coreService.getEpisodes).not.toHaveBeenCalled();
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('should look up the employee cases by employee OID and non-patient name', () => {
      component.selectEmployee(employee);

      component.confirm();

      // Legacy WorkersComp.vb:3035 sends the EMPLOYEE OID in the EncounterOID slot alongside NonPatientName.
      expect(coreService.getEpisodes).toHaveBeenCalledWith(MidasFunctions.WKCPE, 42, 0, 7, 0, false, {
        NonPatientName: 'Doe, Jane',
      });
      expect(spinner.show).toHaveBeenCalled();
      expect(spinner.hide).toHaveBeenCalled();
      expect(component.searching()).toBeFalse();
    });

    it('should pass user OID 0 when no user is resolved', () => {
      authService.getUser.and.returnValue(null as any);
      component.selectEmployee(employee);

      component.confirm();

      expect(coreService.getEpisodes).toHaveBeenCalledWith(MidasFunctions.WKCPE, 42, 0, 0, 0, false, {
        NonPatientName: 'Doe, Jane',
      });
    });

    it('should open the Select-Case popup when the employee has cases', () => {
      coreService.getEpisodes.and.returnValue(
        of({
          Episodes: [
            { OID: 1, Fields: ['1/1/2020', 'WC-1', 'Sprain'] },
            { OID: 2, Fields: ['2/2/2021', 'WC-2', 'Strain'] },
          ],
        } as any)
      );
      component.selectEmployee(employee);

      component.confirm();

      expect(modalService.show).toHaveBeenCalledWith(
        SelectCaseComponent,
        jasmine.objectContaining({
          initialState: jasmine.objectContaining({
            employeeName: 'Doe, Jane',
            // IsSecured rides along so the popup can gate secured rows (AB#1707222).
            cases: [
              { OID: 1, Date: '1/1/2020', FileNo: 'WC-1', InjuryIllness: 'Sprain', IsSecured: false },
              { OID: 2, Date: '2/2/2021', FileNo: 'WC-2', InjuryIllness: 'Strain', IsSecured: false },
            ],
          }),
        }) as any
      );
      // The case popup stacks OVER this lookup, so the lookup must stay open behind it.
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('should still show the popup for a single case so Add stays reachable (AB#1705800)', () => {
      coreService.getEpisodes.and.returnValue(
        of({ Episodes: [{ OID: 1, Fields: ['1/1/2020', 'WC-1', 'Sprain'] }] } as any)
      );
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);

      component.confirm();

      expect(modalService.show).toHaveBeenCalled();
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('should default missing episode fields for the popup grid', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{}] } as any));
      component.selectEmployee(employee);

      component.confirm();

      expect(modalService.show).toHaveBeenCalledWith(
        SelectCaseComponent,
        jasmine.objectContaining({
          initialState: jasmine.objectContaining({
            cases: [{ OID: 0, Date: '', FileNo: '', InjuryIllness: '', IsSecured: false }],
          }),
        }) as any
      );
    });

    it('should open the case picked in the Select-Case popup', () => {
      coreService.getEpisodes.and.returnValue(
        of({
          Episodes: [
            { OID: 1, Fields: ['1/1/2020', 'WC-1', 'Sprain'] },
            { OID: 88, Fields: ['2/2/2021', 'WC-2', 'Strain'] },
          ],
        } as any)
      );
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);
      component.confirm();

      closeCaseModalWith({ action: 'select', caseOID: 88 });

      // Legacy passes the resolved episode OID to WorkersCompFormDataLoad (WorkersComp.vb:3045-3048);
      // navigating with case OID 0 would load an empty/new record instead of the picked case. The third
      // arg is the secured/read-only flag from SelectCaseResult.useInquiryFunction (AB#1707222) — false
      // for an unsecured case.
      expect(navSpy).toHaveBeenCalledWith(42, 88, false);
    });

    it('should open a new case when the popup selects without a case OID', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 1, Fields: [] }] } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);
      component.confirm();

      closeCaseModalWith({ action: 'select' });

      expect(navSpy).toHaveBeenCalledWith(42, 0, false);
    });

    it('should open a new case (OID 0) from the Add button on the Select-Case popup', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 1, Fields: [] }] } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);
      component.confirm();

      closeCaseModalWith({ action: 'add' });

      // Add is never a secured launch — the third arg stays false (AB#1707222).
      expect(navSpy).toHaveBeenCalledWith(42, 0, false);
    });

    it('should stay on the employee lookup when the Select-Case popup is cancelled', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 1, Fields: [] }] } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);
      component.confirm();

      closeCaseModalWith({ action: 'cancel' });

      expect(navSpy).not.toHaveBeenCalled();
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('should stay on the employee lookup when the Select-Case popup is dismissed with no result', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 1, Fields: [] }] } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);
      component.confirm();

      caseModalRef.content.result = undefined as any;
      caseModalRef.onHidden.emit(null);

      expect(navSpy).not.toHaveBeenCalled();
    });

    it('should not fail when the case popup exposes no onHidden emitter', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 1, Fields: [] }] } as any));
      modalService.show.and.returnValue({ content: {} } as unknown as BsModalRef<SelectCaseComponent>);
      component.selectEmployee(employee);

      expect(() => component.confirm()).not.toThrow();
    });

    it('should navigate straight to a new record when the employee has no cases', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [] } as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);

      component.confirm();

      expect(navSpy).toHaveBeenCalledWith(42);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('should navigate straight to a new record when the case list is absent', () => {
      coreService.getEpisodes.and.returnValue(of({} as any));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);

      component.confirm();

      expect(navSpy).toHaveBeenCalledWith(42);
    });

    it('should navigate straight to the form for Employee Health (no case step)', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee({ OID: 5, Name: 'Fry, Philip' });

      component.confirm();

      expect(coreService.getEpisodes).not.toHaveBeenCalled();
      expect(navSpy).toHaveBeenCalledWith(5);
    });

    it('should fall back to a new record if the case lookup errors', () => {
      coreService.getEpisodes.and.returnValue(throwError(() => new Error('boom')));
      const navSpy = spyOn<any>(component, 'navigateToForm');
      component.selectEmployee(employee);

      component.confirm();

      expect(navSpy).toHaveBeenCalledWith(42);
      expect(component.searching()).toBeFalse();
      expect(spinner.hide).toHaveBeenCalled();
    });

    it('should ignore a second confirm while a record is already opening', () => {
      component.selectEmployee(employee);
      component.opening.set(true);

      component.confirm();

      expect(coreService.getEpisodes).not.toHaveBeenCalled();
    });
  });

  describe('navigation', () => {
    it('should navigate with the employee OID in the patient slot and the case OID in the episode slot', () => {
      coreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 88, Fields: [] }] } as any));
      component.selectEmployee(employee);
      component.confirm();

      closeCaseModalWith({ action: 'select', caseOID: 88 });

      expect(navigateSpy).toHaveBeenCalledWith(MidasFunctions.WKCPE, 42, 0, 88, 'Doe, Jane', null, modalRef);
      expect(component.opening()).toBeTrue();
      expect(employeeHealthService.getEmployeeHealthOID).not.toHaveBeenCalled();
    });

    it('should do nothing without an employee OID', () => {
      component.selectEmployee({ OID: 0, Name: 'Nobody' });
      component.confirm();
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should resolve the Employee Health record OID first so the lock check has something to check', () => {
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      component.selectEmployee({ OID: 5, Name: 'Fry, Philip' });

      component.confirm();

      // legacy EmplHealth.vb:3564 EmplHealthGetOID — the resolved OID only feeds Navigation's lock check.
      expect(employeeHealthService.getEmployeeHealthOID).toHaveBeenCalledWith(5);
      expect(navigateSpy).toHaveBeenCalledWith(MidasFunctions.EMHE, 5, 0, 123, 'Fry, Philip', null, modalRef);
    });

    it('should treat an empty Employee Health OID as a new record', () => {
      employeeHealthService.getEmployeeHealthOID.and.returnValue(of(null) as any);
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      component.selectEmployee({ OID: 5, Name: 'Fry, Philip' });

      component.confirm();

      expect(navigateSpy).toHaveBeenCalledWith(MidasFunctions.EMHE, 5, 0, 0, 'Fry, Philip', null, modalRef);
    });

    it('should still launch when the Employee Health OID lookup fails', () => {
      employeeHealthService.getEmployeeHealthOID.and.returnValue(throwError(() => new Error('boom')));
      component.cmFunction = { FunctionCode: MidasFunctions.EMHE };
      component.selectEmployee({ OID: 5, Name: 'Fry, Philip' });

      component.confirm();

      expect(navigateSpy).toHaveBeenCalledWith(MidasFunctions.EMHE, 5, 0, 0, 'Fry, Philip', null, modalRef);
    });

    it('should pass an empty non-patient name for a File No. launch', () => {
      wcService.getWorkersCompInfo.and.returnValue(of({ OID: 77, EmployeeOID: 99 } as any));
      component.fileNo = 'WC-123';
      component.search();
      expect(navigateSpy).toHaveBeenCalledWith(MidasFunctions.WKCPE, 99, 0, 77, '', null, modalRef);
    });
  });

  it('confirmDisabled should reflect the current selection', () => {
    expect(component.confirmDisabled).toBeTrue();
    component.selectEmployee({ OID: 1, Name: 'A' });
    expect(component.confirmDisabled).toBeFalse();
  });

  it('should bridge the grid selection through selectedEmployeeModel', () => {
    component.selectedEmployeeModel = employee;
    expect(component.selectedEmployee()).toEqual(employee);
    expect(component.selectedEmployeeModel).toEqual(employee);
  });

  it('should offer the name and code search selectors', () => {
    expect(component.searchSelectors).toEqual(['Description', 'Code']);
  });

  it('cancel should hide the modal', () => {
    component.cancel();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('loadHelp should open the Workers Comp help document', () => {
    component.loadHelp();
    expect(helpService.loadHelpDocument).toHaveBeenCalledWith('RiskManagement_WorkersComp');
  });
});
