import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';

import { DictLookupResults, MidasFunctions } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { SmarTrackDefinitionAccessLogService } from 'src/cm-services/smartrack/smartrack-definition-access-log.service';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { takeWorklistRulePreLoad } from './worklist-rule-definition-listing';
import { WorklistRuleDefinitionLandingComponent } from './worklist-rule-definition-landing.component';

const PILL = 7;
const STORE_KEY = `OpenItems|${PILL}`;

/** The CMDEV1-verified lookup page shape (US 1776379). */
const lookup = (patch: Record<string, unknown> = {}): DictLookupResults =>
  ({
    WorkID: 11,
    PageSize: 25,
    PageCount: 22,
    NumResults: 528,
    CurrentPage: 1,
    ColumnHeaders: ['Name', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified'],
    Results: {
      Dict: [
        { OID: '209125', DisplayValue: 'ASHMEDWORK', Name: 'ASHMEDWORK', Code: '2414', Type: 'Worklist', Monitoring: 'Module', Status: 'Active', 'Last Modified': '9/28/2026' },
      ],
    },
    ...patch,
  }) as unknown as DictLookupResults;

/** Worklist / Rule Definition landing (engg-task T3a): list contract, filters, lock-on-open, delete loop. */
describe('WorklistRuleDefinitionLandingComponent', () => {
  let component: WorklistRuleDefinitionLandingComponent;
  let fixture: ComponentFixture<WorklistRuleDefinitionLandingComponent>;
  let answers: string[];
  let pillClose$: Subject<{ id: number } | null>;
  let api: Record<string, jasmine.Spy>;
  let router: { url: string; routeReuseStrategy: object; navigate: jasmine.Spy };
  let patientService: { clearPatient: jasmine.Spy };
  let lockingService: { removeLock: jasmine.Spy };
  let dictionaryService: { getDictionary: jasmine.Spy; getBatch: jasmine.Spy };
  let getItemByProp: jasmine.Spy;

  const call = <T = unknown>(name: string, ...args: unknown[]): T =>
    (component as unknown as Record<string, (...a: unknown[]) => T>)[name](...args);
  const read = <T = unknown>(name: string): T => (component as unknown as Record<string, () => T>)[name]();

  const create = (): void => {
    fixture = TestBed.createComponent(WorklistRuleDefinitionLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    sessionStorage.clear();
    answers = [];
    pillClose$ = new Subject();
    getItemByProp = jasmine.createSpy('getItemByProp').and.returnValue(undefined);
    api = {
      getRule: jasmine.createSpy('getRule').and.returnValue(of({ OID: 1, LockID: 9 })),
      copyRule: jasmine.createSpy('copyRule').and.returnValue(of({ TypeOfRule: 'Focus' })),
      deleteRule: jasmine.createSpy('deleteRule').and.returnValue(of({})),
    };
    dictionaryService = {
      getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of(lookup())),
      getBatch: jasmine.createSpy('getBatch').and.callFake((_a: string, workId: number, pageNo: number) => of(lookup({ WorkID: workId, CurrentPage: pageNo, ColumnHeaders: [] }))),
    };
    router = {
      url: '/worklist-rule-definition/STDW',
      routeReuseStrategy: {},
      navigate: jasmine.createSpy('navigate').and.returnValue(Promise.resolve(true)),
    };
    patientService = { clearPatient: jasmine.createSpy('clearPatient') };
    lockingService = { removeLock: jasmine.createSpy('removeLock') };

    await TestBed.configureTestingModule({
      imports: [WorklistRuleDefinitionLandingComponent],
      providers: [
        {
          provide: OpenitemsService,
          useValue: {
            getItemList: () => [{}],
            registerItem: () => PILL,
            setItemRoute: () => undefined,
            removeItem: () => undefined,
            getItemIndexByProp: () => -1,
            selectItem: () => undefined,
            getItemByProp,
            setItemIsDirty: () => undefined,
            accessArray: [],
            pillCloseEvent: pillClose$,
          },
        },
        {
          provide: BsModalService,
          useValue: {
            show: jasmine.createSpy('show').and.callFake(() => ({ content: { value: answers.shift() ?? '' }, onHidden: of(undefined) })),
          },
        },
        { provide: Router, useValue: router },
        { provide: FieldRulesService, useValue: { showRules$: of(false), setShowRules: () => undefined } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'STDW' } } } },
        { provide: PatientService, useValue: patientService },
        { provide: AuthenticationService, useValue: { isUserLoggedIn: () => true, Config: { DictLookupMaxToReturn: 0 } } },
        { provide: WorklistRuleDefinitionApiService, useValue: api },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: LockingService, useValue: lockingService },
        {
          provide: SmarTrackDefinitionAccessLogService,
          useValue: {
            open: (functionCode: MidasFunctions) => ({ functionCode, id: 1, closed: false, dataSaved: false }),
            restore: () => null,
            close: jasmine.createSpy('close'),
            attach: () => undefined,
            detach: () => undefined,
            handOff: jasmine.createSpy('handOff'),
            takeHandOff: () => null,
          },
        },
        { provide: ToastNotificationService, useValue: { genericToast: jasmine.createSpy('genericToast') } },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
      ],
    })
      .overrideComponent(WorklistRuleDefinitionLandingComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' },
      })
      .compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    sessionStorage.clear();
  });

  it('CF-030: clears the patient context and runs the verified core lookup (US 1776379)', () => {
    create();
    expect(patientService.clearPatient).toHaveBeenCalled();
    expect(dictionaryService.getDictionary).toHaveBeenCalledTimes(1);
    const [dictNum, params] = dictionaryService.getDictionary.calls.mostRecent().args;
    expect(dictNum).toBe('SmarTrackRules_136');
    expect(params).toEqual({
      Filter: 'WorklistDefnList',
      FilterParameter: '^',
      DisplayFields: 'WorklistDefnList',
      Input: '?',
      // An unsearched list reads the Name index only; the server default returns every rule twice (71af37efa).
      SearchIndices: 'Name',
      PageSize: 25,
    });
    expect(read<Array<{ Name: string }>>('rows').map((r) => r.Name)).toEqual(['ASHMEDWORK']);
    expect(read<number>('total')).toBe(528);
  });

  it('hides the paginator when there is nothing to show', () => {
    dictionaryService.getDictionary.and.returnValue(of(lookup({ NumResults: 0, PageCount: 0, Results: { Dict: [] } })));
    create();
    expect(read('paging')).toBeNull();
    dictionaryService.getDictionary.and.returnValue(of(lookup()));
    call('onSearch', 'ash');
    expect(read<{ total: number }>('paging')?.total).toBe(528);
  });

  it('pages through the lookup cursor (WorkID + page call), as Indicator Definition', () => {
    create();
    call('onPage', { page: 2, pageSize: 25 });
    expect(dictionaryService.getBatch).toHaveBeenCalledWith('page', 11, 2);
    expect(read<number>('currentPage')).toBe(2);
  });

  it('applies Type / Status on Done as TypeCode^Status, from page 1', () => {
    create();
    call('toggleFilters');
    call('onTypeFilter', { detail: 'F' } as unknown as Event);
    call('onStatusFilter', { detail: 'Inactive' } as unknown as Event);
    call('applyFilters');
    expect(dictionaryService.getDictionary.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ FilterParameter: 'F^Inactive' }));
  });

  it('hides Search by assignee for Focus / Patient tracking and drops a picked assignee in the same re-query', () => {
    create();
    call('onAssigneeSelect', { OID: 42, Name: 'DOE,JANE', Rules: 3 });
    expect(read<boolean>('showAssigneeSearch')).toBeTrue();
    for (const type of ['F', 'P']) {
      call('toggleFilters');
      call('onTypeFilter', { detail: type } as unknown as Event);
      const before = dictionaryService.getDictionary.calls.count();
      call('applyFilters');
      expect(read<boolean>('showAssigneeSearch')).toBeFalse();
      expect(read('filterAssignee')).toBeNull();
      expect(read('assigneeText')).toBe('');
      expect(dictionaryService.getDictionary.calls.count()).toBe(before + 1);
      expect(dictionaryService.getDictionary.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ FilterParameter: `${type}^` }));
    }
    call('toggleFilters');
    call('onTypeFilter', { detail: 'W' } as unknown as Event);
    call('applyFilters');
    expect(read<boolean>('showAssigneeSearch')).toBeTrue();
  });

  it('puts a newly picked assignee in the box even when one is already shown (blank first: AB#1788922)', fakeAsync(() => {
    create();
    call('onAssigneeSelect', { OID: 42, Name: 'Bell,Jason', Rules: 1 });
    expect(read('assigneeText')).toBe('Bell,Jason');
    call('onAssigneeSelect', { OID: 8, Name: 'Alexander,JoAnn', Rules: 5 });
    // sympl-search-box skips a non-empty → non-empty value change, so the text passes through ''.
    expect(read('assigneeText')).toBe('');
    tick();
    expect(read('assigneeText')).toBe('Alexander,JoAnn');
    expect((read('filterAssignee') as { OID: number }).OID).toBe(8);
  }));

  it('keeps the box blank when the assignee filter is removed before the deferred name lands (AB#1788922)', fakeAsync(() => {
    create();
    call('onAssigneeSelect', { OID: 42, Name: 'Bell,Jason', Rules: 1 });
    call('onAssigneeSelect', { OID: 8, Name: 'Alexander,JoAnn', Rules: 5 });
    call('removeFilter', 'assignee');
    tick();
    expect(read('assigneeText')).toBe('');
    expect(read('filterAssignee')).toBeNull();
  }));

  it('narrows the assignee lookup to the grid criteria, never the picked assignee (AB#1788922)', fakeAsync(() => {
    create();
    call('onSearch', 'test');
    call('onAssigneeSelect', { OID: 42, Name: 'Bell,Jason', Rules: 1 });
    tick();
    call('onAssigneeFocus');
    tick(300);
    const params = dictionaryService.getDictionary.calls.mostRecent().args[1];
    expect(params).toEqual(jasmine.objectContaining({ FilterParameter: '^^[test', Input: '' }));
  }));

  it('drops the previous assignee list when the grid criteria changed, instead of flashing it (AB#1788922)', fakeAsync(() => {
    create();
    call('onAssigneeFocus');
    tick(300);
    expect(read<unknown[]>('assigneeOptions').length).toBeGreaterThan(0);
    call('onAssigneeEscape');

    // Same criteria: the loaded list shows at once.
    call('onAssigneeFocus');
    expect(read<unknown[]>('assigneeOptions').length).toBeGreaterThan(0);
    tick(300);
    call('onAssigneeEscape');

    // New search: the stale list is cleared and "Loading…" shows until the new lookup answers.
    call('onSearch', 'test');
    call('onAssigneeFocus');
    expect(read<unknown[]>('assigneeOptions').length).toBe(0);
    expect(read<boolean>('assigneeLoading')).toBeTrue();
    tick(300);
    expect(read<unknown[]>('assigneeOptions').length).toBeGreaterThan(0);
    expect(read<boolean>('assigneeLoading')).toBeFalse();
  }));

  it('searches Name + Code as a contains term', () => {
    create();
    call('onSearch', 'ash');
    expect(dictionaryService.getDictionary.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ Input: '[ash' }));
  });

  it('shows the Assignee column between Type and Monitoring (the assignee filter, 71af37efa)', () => {
    create();
    const fields = (component as unknown as { columns: Array<{ field: string }> }).columns.map((c) => c.field);
    expect(fields.slice(fields.indexOf('Type'), fields.indexOf('Monitoring') + 1)).toEqual(['Type', 'Assignee', 'Monitoring']);
  });

  it('CF-024: Open takes the lock with the real OID before navigating, and stashes it for the editor', () => {
    create();
    call('onRowMenu', { id: 'open', row: { OID: 1 } });
    expect(api.getRule).toHaveBeenCalledWith(1);
    expect(router.navigate).toHaveBeenCalledWith(['/worklist-rule-definition', 'STDW', '1']);
    expect(takeWorklistRulePreLoad(1)?.lockId).toBe(9);
  });

  it('Open on a contended rule offers Open as Read-Only and takes no lock', () => {
    api.getRule.and.returnValue(of({ OID: 1, LockID: 0, LockMessage: 'Locked by JDOE' }));
    create();
    answers.push('oaro');
    call('onRowMenu', { id: 'open', row: { OID: 1 } });
    expect(takeWorklistRulePreLoad(1)).toEqual({ lockId: 0, rule: null, readOnly: true });
  });

  it('Open: a Get with no lock and no message is announced, and Cancel opens nothing', () => {
    api.getRule.and.returnValue(of({ OID: 1, LockID: 0 }));
    create();
    answers.push('Cancel');
    call('onRowMenu', { id: 'open', row: { OID: 1 } });
    expect(router.navigate).not.toHaveBeenCalledWith(['/worklist-rule-definition', 'STDW', '1']);
    expect(takeWorklistRulePreLoad(1)).toBeNull();
  });

  it('Delete: confirm → delete loop → the Get lock released on every branch (CF-008)', () => {
    create();
    answers.push('delete');
    call('onRowMenu', { id: 'delete', row: { OID: 1 } });
    expect(api.deleteRule).toHaveBeenCalledWith(1, false);
    expect(lockingService.removeLock).toHaveBeenCalledWith(9);
  });

  it('Delete cancelled: nothing deleted, the lock still released', () => {
    create();
    answers.push('cancel');
    call('onRowMenu', { id: 'delete', row: { OID: 1 } });
    expect(api.deleteRule).not.toHaveBeenCalled();
    expect(lockingService.removeLock).toHaveBeenCalledWith(9);
  });

  it('Create ▾ opens a new editor pill for the type', () => {
    create();
    call('onCreate', { detail: 'Worklist' } as unknown as CustomEvent<unknown>);
    const segment = router.navigate.calls.mostRecent().args[0][2] as string;
    expect(segment).toMatch(/^new-Worklist-\d+$/);
  });

  it('CF-005: the pill X closes the landing', () => {
    create();
    pillClose$.next({ id: PILL });
    expect(router.navigate).toHaveBeenCalledWith(['/home']);
    expect(sessionStorage.getItem(STORE_KEY)).toBeNull();
  });
});
