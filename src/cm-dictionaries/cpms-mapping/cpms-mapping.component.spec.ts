import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { of, throwError, Subject } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import {
  AccessLogAction,
  CoreService as ApiCoreService,
  CPMSMapper,
  CPMSMapperGroup,
  CPMSMapperGroupStandardTerm,
  DictTerm,
  DocumentListService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Dictionaries } from 'src/cm-core/classes/dictionaries';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CpmsService } from 'src/cm-services/core/cpms.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { CpmsMappingComponent } from './cpms-mapping.component';
import { CpmsMappingStorageEntity } from './cpms-mapping.model';

describe('CpmsMappingComponent', () => {
  let component: CpmsMappingComponent;
  let fixture: ComponentFixture<CpmsMappingComponent>;

  let cpmsSpy: jasmine.SpyObj<CpmsService>;
  let dictionaryServiceSpy: jasmine.SpyObj<DictionaryService>;
  let patientServiceSpy: jasmine.SpyObj<PatientService>;
  let openItemsServiceSpy: jasmine.SpyObj<OpenitemsService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;
  let helpServiceSpy: jasmine.SpyObj<HelpService>;
  let pillCloseEventEmitter: EventEmitter<{ id: number; closeDirtyForm: boolean }>;

  const buildGraph = (): CPMSMapper =>
    ({
      LockID: 5,
      Groups: [
        {
          DictName: 'PROCEDURE CODES',
          DictNum: 101 as any,
          StandardTerms: [
            {
              Term: { Name: 'Term A' },
              MappedTerms: [{ OID: 1, Name: 'Row One', Code: 'C1' }],
            } as CPMSMapperGroupStandardTerm,
          ],
        } as unknown as CPMSMapperGroup,
      ],
    } as unknown as CPMSMapper);

  beforeEach(async () => {
    cpmsSpy = jasmine.createSpyObj('CpmsService', ['getMapping', 'setMapping']);
    dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    patientServiceSpy = jasmine.createSpyObj('PatientService', ['clearPatient']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast']);
    spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinnerSpy.getSpinner.and.returnValue(of({} as any));
    helpServiceSpy = jasmine.createSpyObj('HelpService', ['navigatetoHelpDoc']);
    pillCloseEventEmitter = new EventEmitter<{ id: number; closeDirtyForm: boolean }>();
    openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', ['setItemIsDirty'], {
      pillCloseEvent: pillCloseEventEmitter,
    });

    await TestBed.configureTestingModule({
      imports: [CpmsMappingComponent, ReactiveFormsModule, HttpClientTestingModule],
      providers: [
        ApiCoreService,
        DocumentListService,
        { provide: CpmsService, useValue: cpmsSpy },
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: PatientService, useValue: patientServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: NgxSpinnerService, useValue: spinnerSpy },
        { provide: HelpService, useValue: helpServiceSpy },
        { provide: AuthenticationService, useValue: {} },
        { provide: AccessLogService, useValue: {} },
        { provide: CoreService, useValue: {} },
        { provide: LockingService, useValue: { removeLock: jasmine.createSpy('removeLock') } },
        { provide: FieldRulesService, useValue: { showRules$: of(false) } },
        { provide: LoaderService, useValue: { isLoading: of(false) } },
        { provide: RulesService, useValue: { getInterQualValue: () => of(null) } },
        { provide: ToastrService, useValue: {} },
        { provide: BsModalService, useValue: {} },
        {
          provide: Router,
          useValue: { events: new Subject(), currentNavigation: () => null },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ FunctionCode: MidasFunctions.CDBM }) } },
        },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(CpmsMappingComponent);
    component = fixture.componentInstance;

    // Every inherited ModuleComponent/OpenComponent method CPMS code calls is spied so this spec
    // only exercises CpmsMappingComponent's own logic (out of scope: the base classes' behaviour).
    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'getStoredData').and.returnValue(null);
    spyOn(component as any, 'updateMyFooter');
    spyOn(component as any, 'setInquiryMode');
    spyOn(component as any, 'accessLogAdd');
    spyOn(component as any, 'cancelForm');
    spyOn(component as any, 'leavePage');
    spyOn(component as any, 'cleanupPage');
    spyOn(component as any, 'afterSuccessfulSave');
    spyOn(component as any, 'openMessage').and.returnValue(new EventEmitter<void>());
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default graph to null', () => {
      expect(component.graph()).toBeNull();
    });

    it('should default selected to null', () => {
      expect(component.selected()).toBeNull();
    });

    it('should default expandedGroups to an empty Set', () => {
      expect(component.expandedGroups().size).toBe(0);
    });

    it('should default treeFilter to an empty string', () => {
      expect(component.treeFilter()).toBe('');
    });

    it('should default facilityTerms to an empty array', () => {
      expect(component.facilityTerms()).toEqual([]);
    });

    it('should default facilityFilter to an empty string', () => {
      expect(component.facilityFilter()).toBe('');
    });
  });

  describe('getReactiveForm / getTabReferences / cleanUpForm', () => {
    it('should build an empty form group', () => {
      expect(component['getReactiveForm']().value).toEqual({});
    });

    it('should return an empty ByField map (no tabs)', () => {
      expect(component['getTabReferences']()).toEqual({ ByField: {} });
    });

    it('should be a no-op', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe('treeGroups', () => {
    it('should return an empty array when the graph has no Groups', () => {
      component.graph.set(null);
      expect(component.treeGroups()).toEqual([]);
    });

    it('should map each group and term, computing mapped/total counts and link counts', () => {
      component.graph.set(buildGraph());
      const [group] = component.treeGroups();

      expect(group.name).toBe('Procedure Codes');
      expect(group.totalCount).toBe(1);
      expect(group.mappedCount).toBe(1);
      expect(group.terms[0].linkCount).toBe(1);
      expect(group.terms[0].name).toBe('Term A');
    });

    it('should count a term with no MappedTerms as unmapped', () => {
      const graph = buildGraph();
      graph.Groups[0].StandardTerms[0].MappedTerms = [];
      component.graph.set(graph);

      const [group] = component.treeGroups();
      expect(group.mappedCount).toBe(0);
      expect(group.terms[0].linkCount).toBe(0);
    });

    it('should keep every term of a group whose name matches the filter', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('procedure');

      const [group] = component.treeGroups();
      expect(group.terms.length).toBe(1);
    });

    it('should keep only the terms matching the filter when the group name does not match', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('term a');

      const [group] = component.treeGroups();
      expect(group.terms.length).toBe(1);
    });

    it('should drop a group entirely when neither its name nor any term matches the filter', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('nothing-matches');

      expect(component.treeGroups()).toEqual([]);
    });
  });

  describe('effectiveExpanded', () => {
    it('should return the plain toggle set when no filter is active', () => {
      component.expandedGroups.set(new Set([0]));
      component.treeFilter.set('');

      expect(component.effectiveExpanded()).toEqual(new Set([0]));
    });

    it('should auto-expand every surviving group when a filter is active', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('procedure');

      expect(component.effectiveExpanded().has(0)).toBeTrue();
    });

    it('should apply an override to collapse a group that would otherwise auto-expand', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('procedure');
      component.filterExpandOverrides.set(new Map([[0, false]]));

      expect(component.effectiveExpanded().has(0)).toBeFalse();
    });

    it('should apply an override to expand a group beyond the auto-expand default', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('procedure');
      component.filterExpandOverrides.set(new Map([[5, true]]));

      expect(component.effectiveExpanded().has(5)).toBeTrue();
    });
  });

  describe('selectedGroupName / selectedTermName / showEmptyState', () => {
    it('should title-case the selected group name', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      expect(component.selectedGroupName()).toBe('Procedure Codes');
    });

    it('should return an empty group name when nothing is selected', () => {
      component.selected.set(null);
      expect(component.selectedGroupName()).toBe('');
    });

    it('should return the term name verbatim (no title-casing)', () => {
      const graph = buildGraph();
      graph.Groups[0].StandardTerms[0].Term.Name = 'mixedCase Name';
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      expect(component.selectedTermName()).toBe('mixedCase Name');
    });

    it('should return an empty term name when nothing is selected', () => {
      component.selected.set(null);
      expect(component.selectedTermName()).toBe('');
    });

    it('should show the empty state when nothing is selected', () => {
      component.selected.set(null);
      expect(component.showEmptyState()).toBeTrue();
    });

    it('should hide the empty state when a term is selected', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      expect(component.showEmptyState()).toBeFalse();
    });
  });

  describe('linkedOIDs / linkedCount', () => {
    it('should return an empty Set when nothing is selected', () => {
      component.selected.set(null);
      expect(component.linkedOIDs().size).toBe(0);
      expect(component.linkedCount()).toBe(0);
    });

    it('should coerce MappedTerms OIDs to Number', () => {
      const graph = buildGraph();
      graph.Groups[0].StandardTerms[0].MappedTerms = [{ OID: '7' as unknown as number, Name: 'x', Code: 'x' }];
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });

      expect(component.linkedOIDs().has(7)).toBeTrue();
      expect(component.linkedCount()).toBe(1);
    });

    it('should return an empty Set when the selected term has no MappedTerms', () => {
      const graph = buildGraph();
      graph.Groups[0].StandardTerms[0].MappedTerms = undefined;
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });

      expect(component.linkedOIDs().size).toBe(0);
    });
  });

  describe('releaseLockOnUnload', () => {
    it('should call cleanupPage when theData has a positive LockID', () => {
      component.theData = { LockID: 9 } as CPMSMapper;
      component['releaseLockOnUnload']();
      expect(component['cleanupPage']).toHaveBeenCalledWith(9);
    });

    it('should not call cleanupPage when theData has no positive LockID', () => {
      component.theData = { LockID: 0 } as CPMSMapper;
      component['releaseLockOnUnload']();
      expect(component['cleanupPage']).not.toHaveBeenCalled();
    });

    it('should not call cleanupPage when theData is undefined', () => {
      component.theData = undefined;
      expect(() => component['releaseLockOnUnload']()).not.toThrow();
      expect(component['cleanupPage']).not.toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      cpmsSpy.getMapping.and.returnValue(of(buildGraph()));
    });

    it('should read FunctionCode from the route and clear patient context', () => {
      component.ngOnInit();
      expect(component.functionCode).toBe(MidasFunctions.CDBM);
      expect(patientServiceSpy.clearPatient).toHaveBeenCalledTimes(1);
    });

    it('should register a beforeunload listener that releases the lock', () => {
      const addSpy = spyOn(window, 'addEventListener').and.callThrough();
      component.ngOnInit();
      expect(addSpy).toHaveBeenCalledWith('beforeunload', component['releaseLockOnUnload']);
    });

    it('should show the spinner and load the mapping when theData is not already set', () => {
      component.theData = undefined;
      component.ngOnInit();
      expect(spinnerSpy.show).toHaveBeenCalled();
      expect(cpmsSpy.getMapping).toHaveBeenCalledTimes(1);
    });

    it('should hide the spinner and skip loading when restored from pill storage (theData already set)', () => {
      component.theData = buildGraph();
      component.ngOnInit();
      expect(spinnerSpy.hide).toHaveBeenCalledTimes(1);
      expect(cpmsSpy.getMapping).not.toHaveBeenCalled();
    });

    describe('loadTerms$ switchMap chain', () => {
      it('should query the dictionary and set facilityTerms when dictNum is truthy', fakeAsync(() => {
        const parsed: DictTerm[] = [{ OID: 1, Name: 'Row', Code: 'C1' } as DictTerm];
        dictionaryServiceSpy.getDictionary.and.returnValue(of([] as any));
        spyOn(Dictionaries, 'parseDictionary').and.returnValue(parsed);

        component.functionCode = MidasFunctions.CDBM;
        component.ngOnInit();
        component['loadTerms$'].next({ dictNum: 101 as any, search: 'abc' });
        tick();

        expect(dictionaryServiceSpy.getDictionary).toHaveBeenCalledWith(
          101 as any,
          {
            ShowDeactivatedTerms: true,
            Input: 'abc',
            SearchColumn: '',
            PageSize: 500,
            FunctionCode: MidasFunctions.CDBM,
            MaxToReturn: 10000,
            DisplayFields: 'DefaultValue',
            Filter: 'DefaultValue',
            Fetch: 'DefaultValue',
            IndexExactMatch: 'DefaultValue',
            SearchIndices: 'DefaultValue',
          },
          true
        );
        expect(component.facilityTerms()).toEqual(parsed);
      }));

      it('should set facilityTerms to an empty array when dictNum is falsy', fakeAsync(() => {
        component.ngOnInit();
        component['loadTerms$'].next({ dictNum: 0 as any, search: '' });
        tick();

        expect(dictionaryServiceSpy.getDictionary).not.toHaveBeenCalled();
        expect(component.facilityTerms()).toEqual([]);
      }));

      it('should recover to an empty array when the dictionary lookup errors', fakeAsync(() => {
        dictionaryServiceSpy.getDictionary.and.returnValue(throwError(() => new Error('boom')));

        component.ngOnInit();
        component['loadTerms$'].next({ dictNum: 101 as any, search: '' });
        tick();

        expect(component.facilityTerms()).toEqual([]);
      }));
    });

    describe('facilitySearch$ debounced chain', () => {
      it('should push a loadTerms$ request when a group with DictNum is selected', fakeAsync(() => {
        const graph = buildGraph();
        component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
        const nextSpy = spyOn(component['loadTerms$'], 'next');

        component.ngOnInit();
        component['facilitySearch$'].next('search text');
        tick(300);

        expect(nextSpy).toHaveBeenCalledWith({ dictNum: 101 as any, search: 'search text' });
      }));

      it('should not push a loadTerms$ request when no group is selected', fakeAsync(() => {
        const nextSpy = spyOn(component['loadTerms$'], 'next');

        component.ngOnInit();
        component['facilitySearch$'].next('search text');
        tick(300);

        expect(nextSpy).not.toHaveBeenCalled();
      }));
    });
  });

  describe('initializePageTracking', () => {
    it('should register the pill and wire the pill-close subscription without restoring when not found', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(false);
      component['initializePageTracking']();

      expect(component['updateMyFooter']).toHaveBeenCalled();
      expect(component['getStoredData']).not.toHaveBeenCalled();
    });

    it('should restore AccessLogID/isDirty/invalidTabAndFields and call assignDataFromStorage when found with stored data', () => {
      const stored: CpmsMappingStorageEntity = {
        theData: buildGraph(),
        accessLogID: 42,
        isDirty: true,
        invalidTabAndFields: new Map([['tab', new Set(['field'])]]),
      };
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component['getStoredData'] as jasmine.Spy).and.returnValue(stored);
      const assignSpy = spyOn(component as any, 'assignDataFromStorage').and.callThrough();

      component['initializePageTracking']();

      expect(component.AccessLogID).toBe(42);
      expect(component.isDirty).toBeTrue();
      expect(assignSpy).toHaveBeenCalledWith(stored);
    });

    it('should not restore anything when found but getStoredData returns null', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component['getStoredData'] as jasmine.Spy).and.returnValue(null);
      const assignSpy = spyOn(component as any, 'assignDataFromStorage');

      component['initializePageTracking']();

      expect(assignSpy).not.toHaveBeenCalled();
    });

    it('should call cancelForm when the pill-close event matches this footerItemIndex', () => {
      component.footerItemIndex = 3;
      component['initializePageTracking']();

      pillCloseEventEmitter.emit({ id: 3, closeDirtyForm: true });

      expect(component['cancelForm']).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog, true);
    });

    it('should not call cancelForm when the pill-close event is for a different pill', () => {
      component.footerItemIndex = 3;
      component['initializePageTracking']();

      pillCloseEventEmitter.emit({ id: 9, closeDirtyForm: false });

      expect(component['cancelForm']).not.toHaveBeenCalled();
    });
  });

  describe('loadMapping', () => {
    it('should populate theData/graph and log Access when the load succeeds with a positive LockID', () => {
      const graph = buildGraph();
      cpmsSpy.getMapping.and.returnValue(of(graph));

      component['loadMapping']();

      expect(component.theData).toBe(graph);
      expect(component.graph()).toBe(graph);
      expect(component['setInquiryMode']).toHaveBeenCalledWith(
        graph,
        undefined,
        MidasFunctions.CDBM,
        component.theForm,
        component['formName']
      );
      expect(component['accessLogAdd']).toHaveBeenCalledWith(
        AccessLogAction.Access,
        component.accessLog,
        component.functionCode,
        graph
      );
      expect(spinnerSpy.hide).toHaveBeenCalled();
    });

    it('should default theData to an empty Groups array when the server returns null', () => {
      cpmsSpy.getMapping.and.returnValue(of(null));
      component['loadMapping']();
      expect(component.theData).toEqual({ Groups: [] } as any);
    });

    it('should append "- Read-Only" to the formName when LockID is 0 and there is no ItemIndex param', () => {
      const graph = { ...buildGraph(), LockID: 0 };
      cpmsSpy.getMapping.and.returnValue(of(graph));

      component['loadMapping']();

      expect(component['setInquiryMode']).toHaveBeenCalledWith(
        graph,
        undefined,
        MidasFunctions.CDBM,
        component.theForm,
        component['formName'] + ' - Read-Only'
      );
    });

    it('should show an error toast and hide the spinner when the load fails', () => {
      cpmsSpy.getMapping.and.returnValue(throwError(() => new Error('network error')));

      component['loadMapping']();

      expect(spinnerSpy.hide).toHaveBeenCalled();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Unable to load', 'The CPMS mapping could not be loaded.');
    });
  });

  describe('onGroupSelected', () => {
    it('should clear the selection, facility terms and facility filter', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      component.facilityTerms.set([{ OID: 1 } as DictTerm]);
      component.facilityFilter.set('typed text');

      component.onGroupSelected();

      expect(component.selected()).toBeNull();
      expect(component.facilityTerms()).toEqual([]);
      expect(component.facilityFilter()).toBe('');
    });
  });

  describe('onToggleExpand', () => {
    it('should toggle an override on top of the auto-expand default while a filter is active', () => {
      component.graph.set(buildGraph());
      component.treeFilter.set('procedure');

      component.onToggleExpand(0); // currently auto-expanded -> override collapses it

      expect(component.filterExpandOverrides().get(0)).toBeFalse();
    });

    it('should add an index to expandedGroups when no filter is active and it was collapsed', () => {
      component.treeFilter.set('');
      component.expandedGroups.set(new Set());

      component.onToggleExpand(2);

      expect(component.expandedGroups().has(2)).toBeTrue();
    });

    it('should remove an index from expandedGroups when no filter is active and it was expanded', () => {
      component.treeFilter.set('');
      component.expandedGroups.set(new Set([2]));

      component.onToggleExpand(2);

      expect(component.expandedGroups().has(2)).toBeFalse();
    });
  });

  describe('onTermSelected', () => {
    it('should select the term, reset the facility filter, and request the group dictionary when DictNum is set', () => {
      const graph = buildGraph();
      const nextSpy = spyOn(component['loadTerms$'], 'next');
      component.facilityFilter.set('stale text');

      component.onTermSelected({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });

      expect(component.selected()).toEqual({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      expect(component.facilityFilter()).toBe('');
      expect(nextSpy).toHaveBeenCalledWith({ dictNum: 101 as any, search: '' });
    });

    it('should clear facilityTerms directly when the group has no DictNum', () => {
      const group = { DictName: 'X', DictNum: undefined, StandardTerms: [] } as unknown as CPMSMapperGroup;
      const term = { Term: { Name: 'T' } } as CPMSMapperGroupStandardTerm;
      const nextSpy = spyOn(component['loadTerms$'], 'next');
      component.facilityTerms.set([{ OID: 1 } as DictTerm]);

      component.onTermSelected({ group, term });

      expect(nextSpy).not.toHaveBeenCalled();
      expect(component.facilityTerms()).toEqual([]);
    });
  });

  describe('toggleLink', () => {
    it('should not modify anything in inquiry mode', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      component.isInquiryMode = true;
      const originalCount = graph.Groups[0].StandardTerms[0].MappedTerms.length;

      component.toggleLink({ OID: 99, Name: 'New', Code: 'C99' } as DictTerm);

      expect(graph.Groups[0].StandardTerms[0].MappedTerms.length).toBe(originalCount);
    });

    it('should do nothing when no term is selected', () => {
      component.selected.set(null);
      expect(() => component.toggleLink({ OID: 1 } as DictTerm)).not.toThrow();
      expect(openItemsServiceSpy.setItemIsDirty).not.toHaveBeenCalled();
    });

    it('should unlink a row that is already mapped', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });

      component.toggleLink({ OID: 1, Name: 'Row One', Code: 'C1' } as DictTerm);

      expect(graph.Groups[0].StandardTerms[0].MappedTerms.length).toBe(0);
      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, true);
    });

    it('should link a row that is not yet mapped, initializing MappedTerms if missing', () => {
      const graph = buildGraph();
      graph.Groups[0].StandardTerms[0].MappedTerms = undefined;
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });

      component.toggleLink({ OID: 55, Name: 'New Row', Code: 'C55' } as DictTerm);

      expect(graph.Groups[0].StandardTerms[0].MappedTerms).toEqual([{ OID: 55, Name: 'New Row', Code: 'C55' }]);
    });

    it('should match on numeric OID even when the row OID is a string', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });

      component.toggleLink({ OID: '1' as unknown as number, Name: 'Row One', Code: 'C1' } as DictTerm);

      expect(graph.Groups[0].StandardTerms[0].MappedTerms.length).toBe(0);
    });

    it('should bump mutationVersion so computed signals re-evaluate', () => {
      const graph = buildGraph();
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      const before = component.linkedCount();

      component.toggleLink({ OID: 1, Name: 'Row One', Code: 'C1' } as DictTerm);

      expect(component.linkedCount()).not.toBe(before);
    });
  });

  describe('onDictionarySearch / onFacilitySearch', () => {
    it('should set treeFilter and reset filterExpandOverrides', () => {
      component.filterExpandOverrides.set(new Map([[0, true]]));
      const event = new CustomEvent('symplvalue', { detail: 'search term' });

      component.onDictionarySearch(event);

      expect(component.treeFilter()).toBe('search term');
      expect(component.filterExpandOverrides().size).toBe(0);
    });

    it('should default treeFilter to empty string when the event has no detail', () => {
      const event = new CustomEvent('symplvalue');
      component.onDictionarySearch(event);
      expect(component.treeFilter()).toBe('');
    });

    it('should set facilityFilter and push into facilitySearch$', () => {
      const nextSpy = spyOn(component['facilitySearch$'], 'next');
      const event = new CustomEvent('symplvalue', { detail: 'facility text' });

      component.onFacilitySearch(event);

      expect(component.facilityFilter()).toBe('facility text');
      expect(nextSpy).toHaveBeenCalledWith('facility text');
    });
  });

  describe('onSave', () => {
    it('should do nothing when saveAndClose is null (split-button option)', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.onSave(null);
      expect(saveFormSpy).not.toHaveBeenCalled();
    });

    it('should call saveForm(true) for Save & Close', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.onSave(true);
      expect(saveFormSpy).toHaveBeenCalledWith(true);
    });

    it('should call saveForm(false) for a plain Save', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.onSave(false);
      expect(saveFormSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('saveForm', () => {
    it('should not open the advisory when already in inquiry mode', () => {
      component.isInquiryMode = true;
      component.saveForm();
      expect(component['openMessage']).not.toHaveBeenCalled();
    });

    it('should not open the advisory when a save is already in flight', () => {
      component.saveClicked = true;
      component.saveForm();
      expect(component['openMessage']).not.toHaveBeenCalled();
    });

    it('should open the Midas advisory and persist the mapping once the modal closes', () => {
      const emitter = new EventEmitter<void>();
      (component['openMessage'] as jasmine.Spy).and.returnValue(emitter);
      const persistSpy = spyOn(component as any, 'persistMapping');

      component.saveForm(true);
      emitter.emit();

      expect(component['openMessage']).toHaveBeenCalledWith(
        'Midas',
        'Notify Midas+ Clinical Decision Support Services, if you made changes to your CPMS Mapping Terms.',
        jasmine.anything(),
        jasmine.anything()
      );
      expect(persistSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('persistMapping', () => {
    it('should mark the form pristine, clear the dirty pill flag and call afterSuccessfulSave on success', () => {
      cpmsSpy.setMapping.and.returnValue(of(1));
      component.theForm.markAsDirty();

      component['persistMapping'](true);

      expect(component.saveClicked).toBeFalse();
      expect(component.theForm.pristine).toBeTrue();
      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, false);
      expect(component['afterSuccessfulSave']).toHaveBeenCalledWith(false, false, false, null);
    });

    it('should pass blockRedirection = true (i.e. !saveAndClose = false when saveAndClose is true)', () => {
      cpmsSpy.setMapping.and.returnValue(of(1));
      component['persistMapping'](false);
      expect(component['afterSuccessfulSave']).toHaveBeenCalledWith(false, true, false, null);
    });

    it('should show an error toast when the setter returns a non-positive result (CF-027)', () => {
      cpmsSpy.setMapping.and.returnValue(of(0));
      component['persistMapping'](true);

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith(
        'Unable to save',
        'The CPMS mapping could not be saved. Please try again.'
      );
      expect(component['afterSuccessfulSave']).not.toHaveBeenCalled();
    });

    it('should show an error toast and reset saveClicked when the save errors', () => {
      cpmsSpy.setMapping.and.returnValue(throwError(() => new Error('save failed')));
      component['persistMapping'](true);

      expect(component.saveClicked).toBeFalse();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith(
        'Unable to save',
        'The CPMS mapping could not be saved. Please try again.'
      );
    });
  });

  describe('getDataToStore', () => {
    it('should capture the selected group/term indices and current UI state', () => {
      const graph = buildGraph();
      component.theData = graph;
      component.graph.set(graph);
      component.selected.set({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      component.treeFilter.set('abc');
      component.expandedGroups.set(new Set([0]));
      component.filterExpandOverrides.set(new Map([[0, true]]));
      component.theForm.markAsDirty();

      const stored = component['getDataToStore']();

      expect(stored.theData).toBe(graph);
      expect(stored.selectedGroupIndex).toBe(0);
      expect(stored.selectedTermIndex).toBe(0);
      expect(stored.isDirty).toBeTrue();
      expect(stored.treeFilter).toBe('abc');
      expect(stored.expandedGroups).toEqual([0]);
      expect(stored.filterExpandOverrides).toEqual([[0, true]]);
    });

    it('should default to -1/-1 indices when nothing is selected', () => {
      component.theData = buildGraph();
      component.selected.set(null);

      const stored = component['getDataToStore']();

      expect(stored.selectedGroupIndex).toBe(-1);
      expect(stored.selectedTermIndex).toBe(-1);
    });
  });

  describe('assignDataFromStorage', () => {
    it('should do nothing when stored.theData is missing', () => {
      component['assignDataFromStorage']({} as CpmsMappingStorageEntity);
      expect(component.theData).toBeUndefined();
    });

    it('should restore theData/graph/filter/expansion state and reselect the stored group+term', () => {
      const graph = buildGraph();
      const nextSpy = spyOn(component['loadTerms$'], 'next');
      const stored: CpmsMappingStorageEntity = {
        theData: graph,
        expandedGroups: [0],
        treeFilter: 'abc',
        filterExpandOverrides: [[0, true]],
        selectedGroupIndex: 0,
        selectedTermIndex: 0,
      };

      component['assignDataFromStorage'](stored);

      expect(component.theData).toBe(graph);
      expect(component.graph()).toBe(graph);
      expect(component.expandedGroups()).toEqual(new Set([0]));
      expect(component.treeFilter()).toBe('abc');
      expect(component.filterExpandOverrides()).toEqual(new Map([[0, true]]));
      expect(component.selected()).toEqual({ group: graph.Groups[0], term: graph.Groups[0].StandardTerms[0] });
      expect(nextSpy).toHaveBeenCalledWith({ dictNum: 101 as any, search: '' });
    });

    it('should not reselect when the stored group index is out of range', () => {
      const graph = buildGraph();
      const stored: CpmsMappingStorageEntity = { theData: graph, selectedGroupIndex: 9, selectedTermIndex: 0 };

      component['assignDataFromStorage'](stored);

      expect(component.selected()).toBeNull();
    });

    it('should not reselect when the stored term index is out of range', () => {
      const graph = buildGraph();
      const stored: CpmsMappingStorageEntity = { theData: graph, selectedGroupIndex: 0, selectedTermIndex: 9 };

      component['assignDataFromStorage'](stored);

      expect(component.selected()).toBeNull();
    });

    it('should not request a dictionary reload when the restored group has no DictNum', () => {
      const graph = buildGraph();
      graph.Groups[0].DictNum = undefined;
      const nextSpy = spyOn(component['loadTerms$'], 'next');
      const stored: CpmsMappingStorageEntity = { theData: graph, selectedGroupIndex: 0, selectedTermIndex: 0 };

      component['assignDataFromStorage'](stored);

      expect(nextSpy).not.toHaveBeenCalled();
    });

    it('should force inquiry mode when functionCode equals the view function code', () => {
      const graph = buildGraph();
      component.functionCode = component['moduleFunction'].IDView;
      const stored: CpmsMappingStorageEntity = { theData: graph };

      component['assignDataFromStorage'](stored);

      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('should leave inquiry mode untouched when functionCode is the edit function code', () => {
      const graph = buildGraph();
      component.functionCode = component['moduleFunction'].IDEdit;
      const stored: CpmsMappingStorageEntity = { theData: graph };

      component['assignDataFromStorage'](stored);

      expect(component.isInquiryMode).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should navigate to the help topic when one is configured', () => {
      component.loadHelpDocument();
      expect(helpServiceSpy.navigatetoHelpDoc).toHaveBeenCalledWith(component.helpTopic);
    });

    it('should not navigate when helpTopic is empty', () => {
      (component as any).helpTopic = '';
      component.loadHelpDocument();
      expect(helpServiceSpy.navigatetoHelpDoc).not.toHaveBeenCalled();
    });
  });

  describe('showRecordLockedOnLoadMessage', () => {
    it('should stay on the form (not leave) when the user picks Open as Read-Only', () => {
      const emitter = new EventEmitter<void>();
      (component['openMessage'] as jasmine.Spy).and.returnValue(emitter);
      component['messageRef'] = { content: { value: 'oaro' } } as any;

      component['showRecordLockedOnLoadMessage']({ LockMessage: 'Locked by Jane' } as CPMSMapper);
      emitter.emit();

      expect(component['leavePage']).not.toHaveBeenCalled();
    });

    it('should leave the page when the user picks Cancel', () => {
      const emitter = new EventEmitter<void>();
      (component['openMessage'] as jasmine.Spy).and.returnValue(emitter);
      component['messageRef'] = { content: { value: 'cancel' } } as any;
      component.theData = buildGraph();

      component['showRecordLockedOnLoadMessage']({ LockMessage: 'Locked by Jane' } as CPMSMapper);
      emitter.emit();

      expect(component['leavePage']).toHaveBeenCalledWith(component.theData, component.accessLog);
    });

    it('should include the LockMessage and the mode-conversion notice in the modal text', () => {
      const emitter = new EventEmitter<void>();
      (component['openMessage'] as jasmine.Spy).and.returnValue(emitter);

      component['showRecordLockedOnLoadMessage']({ LockMessage: 'Locked by Jane' } as CPMSMapper);

      expect(component['openMessage']).toHaveBeenCalledWith(
        'Record is Locked',
        'Locked by Jane Function will be converted to Inquiry Mode.',
        jasmine.anything(),
        jasmine.anything()
      );
    });
  });
});
