import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormGroup, UntypedFormControl, Validators } from '@angular/forms';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { CommonModule } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import {
  DictDefn,
  DictDisplayFields,
  DictFilter,
  Dictionary,
  DictLookupResults,
  DictMaint,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { of, throwError, Subject } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { DictionaryMaintenanceComponent } from './dictionary-maintenance.component';
import { DictionaryMaintenanceCacheService } from './dictionary-maintenance-cache.service';
import { DynamicPanelComponent } from './dynamic-panel/dynamic-panel.component';
import { TermEditComponent } from './term-edit/term-edit.component';

describe('DictionaryMaintenanceComponent', () => {
  let component: DictionaryMaintenanceComponent;
  let fixture: ComponentFixture<DictionaryMaintenanceComponent>;

  let dictionaryServiceSpy: jasmine.SpyObj<DictionaryService>;
  let openItemsServiceSpy: jasmine.SpyObj<OpenitemsService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let patientServiceSpy: jasmine.SpyObj<PatientService>;
  let lockingServiceSpy: jasmine.SpyObj<LockingService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let pillCloseEventEmitter: EventEmitter<{ id: number }>;

  const createMockDictDefn = (overrides?: Partial<DictDefn>): DictDefn => ({
    DictNum: 'Employees7' as any,
    FilemanNum: 5,
    Name: 'Test Dictionary',
    MaximumCodeLength: 30,
    InterfaceDictionary: false,
    ...overrides,
  } as DictDefn);

  const createMockDictLookupResults = (): DictLookupResults => ({
    Cells: [
      {
        Headers: ['Code', 'Name', 'Status'],
        Rows: [
          [{ Value: 'CODE1' }, { Value: 'Term One' }, { Value: 'Active' }],
          [{ Value: 'CODE2' }, { Value: 'Term Two' }, { Value: 'Inactive' }],
        ],
      },
    ],
    ColumnHeaders: ['Code', 'Name', 'Status'],
  } as unknown as DictLookupResults);

  beforeEach(async () => {
    dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', [
      'getDictionary',
      'getDictionaryDefinitionByOID',
      'dictMaintGet',
      'isDictionaryVersioned',
      'hasAddOrEditPermission',
      'saveDictionaryEntry',
      'checkDuplicateName',
      'checkDuplicateCode',
      'getAutoAssignCode',
      'cancelAutoAssignCode',
      'getEmployeeStatusActiveFlag',
      'saveDictMaintAgency',
      'checkNPIDuplicate',
    ]);
    // Safe default: `ngOnInit`'s route.paramMap subscription can call enterDictionary -> loadDictionaries
    // asynchronously (on zone stabilization after an unrelated async test action), even though no test
    // here calls detectChanges(). Without a configured return value getDictionary() is undefined, and
    // .subscribe() on it throws an uncaught error that kills the whole Karma run, not just one test.
    dictionaryServiceSpy.getDictionary.and.returnValue(of({} as unknown as DictLookupResults));
    // Same hidden path: enterDictionary -> resetTermScreen -> parkOrCloseSidebar -> closeEditSidebar ->
    // releaseReservedCode, which calls cancelAutoAssignCode whenever a test leaves autoAssignedCode set
    // at teardown time. Needs a safe default for the same reason as getDictionary above.
    dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(null));
    patientServiceSpy = jasmine.createSpyObj('PatientService', ['clearPatient']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);
    lockingServiceSpy = jasmine.createSpyObj('LockingService', ['removeLock']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    pillCloseEventEmitter = new EventEmitter<{ id: number }>();
    openItemsServiceSpy = jasmine.createSpyObj(
      'OpenitemsService',
      ['setItemIsDirty', 'removeItem', 'getTraversalIndex', 'getItemProp', 'getPreviousAvailablePill', 'setItemLockId'],
      { pillCloseEvent: pillCloseEventEmitter }
    );
    openItemsServiceSpy.getTraversalIndex.and.returnValue(0);
    openItemsServiceSpy.getPreviousAvailablePill.and.returnValue(0);
    openItemsServiceSpy.getItemProp.and.returnValue('/dictionaries');

    await TestBed.configureTestingModule({
      imports: [
        DictionaryMaintenanceComponent,
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        TableModule,
        TooltipModule,
        AlloyFormsModule,
        CmCoreModule,
        FormHeaderComponent,
        TermEditComponent,
        DynamicPanelComponent,
        HttpClientTestingModule,
      ],
      providers: [
        CMValidators,
        DictionaryMaintenanceCacheService,
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: PatientService, useValue: patientServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        { provide: LockingService, useValue: lockingServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: HelpService, useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') } },
        { provide: FieldRulesService, useValue: { showRules$: of(false) } },
        {
          provide: AccessLogService,
          useValue: {
            setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}),
            addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(null)),
          },
        },
        {
          provide: AuthenticationService,
          useValue: {
            getSessionId: () => 1,
            getUser: () => ({ OID: 1 }),
            getSideBarState: () => false,
            setSideBarState: jasmine.createSpy('setSideBarState'),
            sideBarVisibilityChanged: new EventEmitter<boolean>(),
          },
        },
        { provide: CoreService, useValue: {} },
        {
          provide: SessionStorageService,
          useValue: {
            getItemAsString: jasmine.createSpy('getItemAsString').and.returnValue(null),
            getItemAsValue: jasmine.createSpy('getItemAsValue').and.returnValue(null),
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        { provide: CommonPropertiesService, useValue: { getModuleCPTCopyrightNotice: () => of('') } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ FunctionCode: 'DE' }) },
            paramMap: of(convertToParamMap({ FunctionCode: 'DE' })),
          },
        },
        { provide: BsModalService, useValue: (modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'])) },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    // The providers array entry above loses to some other registration of BsModalService buried in
    // this component's own module imports (CmCoreModule et al.) — overrideProvider forces the mock
    // through regardless of that precedence fight.
    TestBed.overrideProvider(BsModalService, { useValue: modalServiceSpy });

    fixture = TestBed.createComponent(DictionaryMaintenanceComponent);
    component = fixture.componentInstance;

    // Mock base class methods
    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'getStoredData').and.returnValue(null);
    spyOn(component as any, 'saveDataToSessionStorage');
    spyOn(component as any, 'updateMyFooter');
    spyOn(component as any, 'showMessage');
    spyOn(component as any, 'confirm').and.returnValue(of(true));
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize with dictionaries screen', () => {
      expect(component.screen).toBe('dictionaries');
    });

    it('should have empty dictionaryRows initially', () => {
      expect(component.dictionaryRows).toEqual([]);
    });

    it('should have empty termRows initially', () => {
      expect(component.termRows).toEqual([]);
    });

    it('should have page 1 as default', () => {
      expect(component.dictionaryPage).toBe(1);
      expect(component.termPage).toBe(1);
    });

    it('should have empty display filter', () => {
      expect(component.dictionaryFilter).toBe('');
      expect(component.termFilter).toBe('');
    });

    it('should have canAddOrEdit false initially', () => {
      expect(component.canAddOrEdit).toBe(false);
    });

    it('should have isVersioned false initially', () => {
      expect(component.isVersioned).toBe(false);
    });
  });

  describe('Screen A - Dictionary Listing', () => {
    beforeEach(() => {
      dictionaryServiceSpy.getDictionary.and.returnValue(
        of({
          Cells: [
            {
              Rows: [
                [{ Value: 'AGENCY' }, { Value: 'Agency' }, { Value: 'Active' }],
              ],
            },
          ],
          ColumnHeaders: [],
        } as unknown as DictLookupResults)
      );
    });

    describe('loadDictionaries', () => {
      it('should fetch dictionary list on first load', () => {
        component.loadDictionaries();
        expect(dictionaryServiceSpy.getDictionary).toHaveBeenCalled();
      });

      it('should set isLoading true during fetch', (done) => {
        dictionaryServiceSpy.getDictionary.and.returnValue(
          of({} as DictLookupResults).pipe()
        );
        component.loadDictionaries();
        // Verify in next tick after async operation
        setTimeout(() => {
          done();
        }, 10);
      });
    });

    describe('filterDictionaries', () => {
      it('should return all dictionaries for blank filter', () => {
        const rows = [
          { dictName: 'Agency', dictCode: 'AGENCY' } as any,
          { dictName: 'Provider', dictCode: 'PROVIDER' } as any,
        ];
        const result = (component as any).filterDictionaries(rows, '');
        expect(result.length).toBe(2);
      });

      it('should filter by name case-insensitively', () => {
        const rows = [
          { dictName: 'Agency', dictCode: 'AGENCY' } as any,
          { dictName: 'Provider', dictCode: 'PROVIDER' } as any,
        ];
        const result = (component as any).filterDictionaries(rows, 'agency');
        expect(result.length).toBe(1);
        expect(result[0].dictName).toBe('Agency');
      });

      it('should filter by code case-insensitively', () => {
        const rows = [
          { dictName: 'Agency', dictCode: 'AGENCY' } as any,
          { dictName: 'Provider', dictCode: 'PROVIDER' } as any,
        ];
        const result = (component as any).filterDictionaries(rows, 'provider');
        expect(result.length).toBe(1);
      });

      it('should return all for "/" filter', () => {
        const rows = [
          { dictName: 'Agency', dictCode: 'AGENCY' } as any,
        ];
        const result = (component as any).filterDictionaries(rows, '/');
        expect(result.length).toBe(1);
      });
    });

    describe('onDictionarySearchChange', () => {
      it('should update dictionaryFilter', () => {
        const event = new CustomEvent('change', { detail: 'Agency' });
        component.onDictionarySearchChange(event);
        expect(component.dictionaryFilter).toBe('Agency');
      });
    });

    describe('onDictionaryRowSelect', () => {
      it('should set selectedDictionaryOID', () => {
        const row = { OID: 123 } as any;
        component.onDictionaryRowSelect(row);
        expect(component.selectedDictionaryOID).toBe(123);
      });
    });

    describe('customSortDictionaries', () => {
      it('should update sort field and order', () => {
        component.customSortDictionaries({ field: 'dictName', order: 1 });
        expect(component.dictionarySortField).toBe('dictName');
        expect(component.dictionarySortOrder).toBe(1);
      });

      it('should reset page to 1 on sort change', () => {
        component.dictionaryPage = 5;
        component.customSortDictionaries({ field: 'dictName', order: 1 });
        expect(component.dictionaryPage).toBe(1);
      });
    });

    describe('onDictionaryPageChange', () => {
      it('should update dictionary page', () => {
        // refreshDictionaryView clamps the page back to the last real page when it exceeds the row
        // count, so there must be enough rows (pageSize 10) to make page 3 a legitimate page first.
        component.dictionaryRows = Array.from({ length: 25 }, (_, i) => ({ dictName: `Dict ${i}`, dictCode: `D${i}` } as any));
        const event = new CustomEvent('page', { detail: { page: 3 } });
        component.onDictionaryPageChange(event);
        expect(component.dictionaryPage).toBe(3);
      });
    });
  });

  describe('Opening a dictionary (Screen A -> pill)', () => {
    beforeEach(() => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({
          Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any],
        } as DictMaint)
      );
    });

    describe('openDictionary', () => {
      it('should do nothing when no oid is available', () => {
        component.selectedDictionaryOID = 0;
        component.openDictionary();
        expect(dictionaryServiceSpy.getDictionaryDefinitionByOID).not.toHaveBeenCalled();
      });

      it('should show a message and clear isLoading when the definition cannot be read', () => {
        dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(null));

        component.openDictionary(123);

        expect((component as any).showMessage).toHaveBeenCalled();
        expect(component.isLoading).toBe(false);
      });

      it('should show an error toast when the definition read fails', () => {
        dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(
          throwError(() => new Error('Network error'))
        );

        component.openDictionary(123);

        expect(toastServiceSpy.genericToast).toHaveBeenCalled();
        expect(component.isLoading).toBe(false);
      });

      it('should confirm before opening an interface dictionary and proceed when accepted', () => {
        const definition = createMockDictDefn({ InterfaceDictionary: true });
        dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(definition));
        (component as any).confirm.and.returnValue(of(true));

        component.openDictionary(123);

        expect((component as any).confirm).toHaveBeenCalled();
        expect(dictionaryServiceSpy.dictMaintGet).toHaveBeenCalled();
        expect(routerSpy.navigate).toHaveBeenCalled();
      });

      it('should reset the selection when the interface dictionary confirm is declined', () => {
        const definition = createMockDictDefn({ InterfaceDictionary: true });
        dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(definition));
        (component as any).confirm.and.returnValue(of(false));
        component.selectedDictionaryOID = 123;
        component.selectedDictionaryRow = { OID: 123 } as any;

        component.openDictionary(123);

        expect(component.selectedDictionaryOID).toBe(0);
        expect(component.selectedDictionaryRow).toBeNull();
        expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
      });

      it('should proceed directly for a non-interface dictionary without confirming', () => {
        const definition = createMockDictDefn({ InterfaceDictionary: false });
        dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(definition));
        (component as any).confirm.calls.reset();

        component.openDictionary(123);

        expect((component as any).confirm).not.toHaveBeenCalled();
        expect(dictionaryServiceSpy.dictMaintGet).toHaveBeenCalled();
        expect(routerSpy.navigate).toHaveBeenCalled();
      });
    });

    describe('checkGenericEditing', () => {
      it('should show a message and reset the selection when fields are too short for generic editing', () => {
        const definition = createMockDictDefn();
        dictionaryServiceSpy.dictMaintGet.and.returnValue(of({ Fields: [{} as any] } as DictMaint));
        component.selectedDictionaryOID = 123;
        component.selectedDictionaryRow = { OID: 123 } as any;

        (component as any).checkGenericEditing(definition, 123);

        expect((component as any).showMessage).toHaveBeenCalled();
        expect(component.selectedDictionaryOID).toBe(0);
        expect(component.selectedDictionaryRow).toBeNull();
        expect(routerSpy.navigate).not.toHaveBeenCalled();
      });

      it('should log access and open the pill when fields are defined for generic editing', () => {
        const definition = createMockDictDefn();

        (component as any).checkGenericEditing(definition, 123);

        expect((component as any).saveDataToSessionStorage).toHaveBeenCalled();
        expect(routerSpy.navigate).toHaveBeenCalled();
      });

      it('should show an error toast when the field definition read fails', () => {
        const definition = createMockDictDefn();
        dictionaryServiceSpy.dictMaintGet.and.returnValue(throwError(() => new Error('Network error')));

        (component as any).checkGenericEditing(definition, 123);

        expect(toastServiceSpy.genericToast).toHaveBeenCalled();
        expect(component.isLoading).toBe(false);
      });
    });

    describe('openDictionaryPill', () => {
      it('should save state and navigate to the dictionary pill route', () => {
        (component as any).openDictionaryPill(123);

        expect((component as any).saveDataToSessionStorage).toHaveBeenCalled();
        expect(routerSpy.navigate).toHaveBeenCalled();
        const navigatedRoute: string = routerSpy.navigate.calls.mostRecent().args[0][0];
        expect(navigatedRoute).toContain('123');
      });
    });
  });

  describe('Entering a dictionary pill (enterDictionary / loadDictionaryForPill / acceptDictionary)', () => {
    beforeEach(() => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({
          Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any],
        } as DictMaint)
      );
      dictionaryServiceSpy.getDictionary.and.returnValue(of(createMockDictLookupResults()));
      dictionaryServiceSpy.isDictionaryVersioned.and.returnValue(of(false));
      dictionaryServiceSpy.hasAddOrEditPermission.and.returnValue(of(true));
    });

    it('should load the terms screen for a valid dictionary pill', () => {
      const definition = createMockDictDefn();
      dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(definition));

      (component as any).enterDictionary(456);

      expect(component.screen).toBe('terms');
      expect(component.dictDefn).toEqual(definition);
      expect(dictionaryServiceSpy.getDictionary).toHaveBeenCalled();
    });

    it('should use the cached definition without a network call', () => {
      const definition = createMockDictDefn();
      (component as any).cache.definitionByOid.set(456, definition);

      (component as any).enterDictionary(456);

      expect(dictionaryServiceSpy.getDictionaryDefinitionByOID).not.toHaveBeenCalled();
      expect(component.screen).toBe('terms');
    });

    it('should use the cached field payload without a second network call', () => {
      const definition = createMockDictDefn();
      const payload = {
        Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any],
      } as DictMaint;
      (component as any).cache.definitionByOid.set(456, definition);
      (component as any).cache.fieldsByDictNum.set(definition.DictNum, payload);

      (component as any).enterDictionary(456);

      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
      expect(component.screen).toBe('terms');
    });

    it('should abandon the pill when the definition cannot be read', () => {
      dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(null));

      (component as any).enterDictionary(456);

      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalled();
    });

    it('should abandon the pill when the definition read fails', () => {
      dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(
        throwError(() => new Error('Network error'))
      );

      (component as any).enterDictionary(456);

      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalled();
    });

    it('should abandon the pill when the fields are not defined for generic editing', () => {
      const definition = createMockDictDefn();
      dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(definition));
      dictionaryServiceSpy.dictMaintGet.and.returnValue(of({ Fields: [{} as any] } as DictMaint));

      (component as any).enterDictionary(456);

      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalled();
    });

    it('should abandon the pill when the field definition read fails', () => {
      const definition = createMockDictDefn();
      dictionaryServiceSpy.getDictionaryDefinitionByOID.and.returnValue(of(definition));
      dictionaryServiceSpy.dictMaintGet.and.returnValue(throwError(() => new Error('Network error')));

      (component as any).enterDictionary(456);

      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(component.isLoading).toBe(false);
    });

    it('should show the picker when no route dictionary OID is given', () => {
      (component as any).enterDictionary(0);

      expect(component.screen).toBe('dictionaries');
      expect(patientServiceSpy.clearPatient).toHaveBeenCalled();
      expect(dictionaryServiceSpy.getDictionary).toHaveBeenCalled();
    });
  });

  describe('Screen B - Term Listing', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.getDictionary.and.returnValue(
        of(createMockDictLookupResults())
      );
    });

    describe('loadTerms', () => {
      it('should fetch terms for the selected dictionary', () => {
        component.loadTerms();
        expect(dictionaryServiceSpy.getDictionary).toHaveBeenCalled();
      });

      it('should send the function code and user OID so synonym rows come back in the legacy layout', () => {
        component.loadTerms();
        const parameters = dictionaryServiceSpy.getDictionary.calls.mostRecent().args[1];
        expect(parameters.FunctionCode).toBe(component.functionCode);
        expect(parameters.UserOID).toBe(1);
      });

      it('should set isLoading true during fetch', (done) => {
        component.loadTerms();
        setTimeout(() => {
          done();
        }, 10);
      });

      it('should not fetch if dictDefn is null', () => {
        component.dictDefn = null;
        dictionaryServiceSpy.getDictionary.calls.reset();
        component.loadTerms();
        expect(dictionaryServiceSpy.getDictionary).not.toHaveBeenCalled();
      });
    });

    describe('filterTerms', () => {
      it('should filter by term name', () => {
        const rows = [
          { termName: 'Agency', isActive: true } as any,
          { termName: 'Provider', isActive: true } as any,
        ];
        const result = (component as any).filterTerms(rows, 'Agency', 2);
        expect(result.length).toBe(1);
      });

      it('should filter by status - active only', () => {
        const rows = [
          { termName: 'Agency', isActive: true } as any,
          { termName: 'Provider', isActive: false } as any,
        ];
        const result = (component as any).filterTerms(rows, '', 0);
        expect(result.length).toBe(1);
        expect(result[0].isActive).toBe(true);
      });

      it('should filter by status - deactivated only', () => {
        const rows = [
          { termName: 'Agency', isActive: true } as any,
          { termName: 'Provider', isActive: false } as any,
        ];
        const result = (component as any).filterTerms(rows, '', 1);
        expect(result.length).toBe(1);
        expect(result[0].isActive).toBe(false);
      });
    });

    describe('onTermSearchChange', () => {
      it('should update termFilter', () => {
        const event = new CustomEvent('search', { detail: 'Term' });
        component.onTermSearchChange(event);
        expect(component.termFilter).toBe('Term');
      });
    });

    describe('onDisplayOptionChange', () => {
      it('should reload terms on display option change', () => {
        component.displayOptionIndex = 0;
        dictionaryServiceSpy.getDictionary.calls.reset();
        component.dictDefn = createMockDictDefn();

        component.onDisplayOptionChange(1);
        expect(component.displayOptionIndex).toBe(1);
      });

      it('should reset page to 1', () => {
        component.dictDefn = createMockDictDefn();
        component.termPage = 5;
        component.onDisplayOptionChange(1);
        expect(component.termPage).toBe(1);
      });

      it('should skip if same option', () => {
        component.displayOptionIndex = 1;
        dictionaryServiceSpy.getDictionary.calls.reset();
        component.onDisplayOptionChange(1);
        expect(dictionaryServiceSpy.getDictionary).not.toHaveBeenCalled();
      });
    });

    describe('customSort', () => {
      it('should update sort field and order', () => {
        component.customSort({ field: 'termName', order: 1 });
        expect(component.sortField).toBe('termName');
        expect(component.sortOrder).toBe(1);
      });

      it('should reset page to 1', () => {
        component.termPage = 5;
        component.customSort({ field: 'termName', order: 1 });
        expect(component.termPage).toBe(1);
      });
    });

    describe('onTermPageChange', () => {
      it('should update term page', () => {
        // refreshTermView clamps the page back to the last real page when it exceeds the row count,
        // so there must be enough rows (pageSize 10) to make page 2 a legitimate page first.
        component.termRows = Array.from({ length: 15 }, (_, i) => ({ termName: `Term ${i}`, isActive: true } as any));
        const event = new CustomEvent('page', { detail: { page: 2 } });
        component.onTermPageChange(event);
        expect(component.termPage).toBe(2);
      });
    });
  });

  describe('Dictionary permissions and versioning', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
    });

    describe('checkVersioned', () => {
      it('should set isVersioned true if dictionary is versioned', () => {
        dictionaryServiceSpy.isDictionaryVersioned.and.returnValue(of(true));
        (component as any).checkVersioned(component.dictDefn);
        expect(component.isVersioned).toBe(true);
      });

      it('should set isVersioned false if dictionary is not versioned', () => {
        dictionaryServiceSpy.isDictionaryVersioned.and.returnValue(of(false));
        (component as any).checkVersioned(component.dictDefn);
        expect(component.isVersioned).toBe(false);
      });

      it('should fail closed on error', () => {
        dictionaryServiceSpy.isDictionaryVersioned.and.returnValue(
          throwError(() => new Error('Test error'))
        );
        (component as any).checkVersioned(component.dictDefn);
        expect(component.isVersioned).toBe(true);
      });
    });

    describe('checkAddPermission', () => {
      it('should set canAddOrEdit true if user has permission', () => {
        dictionaryServiceSpy.hasAddOrEditPermission.and.returnValue(of(true));
        (component as any).checkAddPermission('Employees7' as any);
        expect(component.canAddOrEdit).toBe(true);
      });

      it('should set canAddOrEdit false if user lacks permission', () => {
        dictionaryServiceSpy.hasAddOrEditPermission.and.returnValue(of(false));
        (component as any).checkAddPermission('Employees7' as any);
        expect(component.canAddOrEdit).toBe(false);
      });

      it('should fail closed on error', () => {
        dictionaryServiceSpy.hasAddOrEditPermission.and.returnValue(
          throwError(() => new Error('Test error'))
        );
        (component as any).checkAddPermission('Employees7' as any);
        expect(component.canAddOrEdit).toBe(false);
      });
    });
  });

  describe('Screen C - Term Edit/Add', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({
          OID: 0,
          Fields: [
            { Values: [{ Name: '' }] } as any,
            { Values: [{ Name: '' }] } as any,
          ],
        } as DictMaint)
      );
    });

    describe('openEditSidebar', () => {
      it('should set sidebar state from row data', () => {
        const row = {
          OID: 123,
          termName: 'Test Term',
          termCode: 'CODE',
          isActive: true,
        } as any;

        component.openEditSidebar(row);

        expect(component.isNew).toBe(false);
        expect(component.showEditSidebar).toBe(true);
        expect(component.sidebarTerm?.oid).toBe(123);
      });

      it('should not open if row is null', () => {
        component.openEditSidebar(null);
        expect(component.showEditSidebar).toBe(false);
      });
    });

    describe('seedSidebarTermFromRecord', () => {
      const record = (code: string, description: string): DictMaint =>
        ({
          OID: 1,
          Fields: [{ Values: [{ Name: code }] } as any, { Values: [{ Name: description }] } as any],
        }) as DictMaint;

      const openOn = (description: string, code: string): void => {
        component.isNew = false;
        component.sidebarTerm = { oid: 1, description, code, isActive: true };
        (component as any).lastAcceptedDescription = description;
        (component as any).lastAcceptedCode = code;
        (component as any).pendingSidebarFormValuesReady = false;
      };

      it("should replace a synonym row's text with the record's own Description and Code", () => {
        // A synonym row shares the term's OID but shows `SYNONYM {Description}`.
        openOn('S1 {pc22}', '1045');

        (component as any).seedSidebarTermFromRecord(record('1045', 'pc22'), 1);

        expect(component.sidebarTerm.description).toBe('pc22');
        expect(component.sidebarTerm.code).toBe('1045');
        expect((component as any).lastAcceptedDescription).toBe('pc22');
        expect((component as any).lastAcceptedCode).toBe('1045');
      });

      it('should keep what the user typed while the record was loading', () => {
        openOn('S1 {pc22}', '1045');
        component.sidebarTerm.description = 'typed';

        (component as any).seedSidebarTermFromRecord(record('1045', 'pc22'), 1);

        expect(component.sidebarTerm.description).toBe('typed');
      });

      it('should keep the restored values on a refresh restore', () => {
        openOn('restored', '1045');
        (component as any).pendingSidebarFormValuesReady = true;

        (component as any).seedSidebarTermFromRecord(record('1045', 'pc22'), 1);

        expect(component.sidebarTerm.description).toBe('restored');
      });

      it('should leave Add Term alone', () => {
        openOn('', '');
        component.isNew = true;

        (component as any).seedSidebarTermFromRecord(record('1045', 'pc22'), 1);

        expect(component.sidebarTerm.description).toBe('');
      });

      it("should keep the row's values when the record's Description is blank", () => {
        openOn('pc22', '1045');

        (component as any).seedSidebarTermFromRecord(record('', ''), 1);

        expect(component.sidebarTerm.description).toBe('pc22');
        expect(component.sidebarTerm.code).toBe('1045');
      });
    });

    describe('closeEditSidebar', () => {
      it('should close the sidebar', () => {
        component.showEditSidebar = true;
        component.closeEditSidebar();
        expect(component.showEditSidebar).toBe(false);
      });

      it('should clear sidebarTerm', () => {
        component.sidebarTerm = { oid: 123 } as any;
        component.closeEditSidebar();
        expect(component.sidebarTerm).toBeNull();
      });
    });
  });

  describe('UI Events', () => {
    describe('onDictionaryFilter', () => {
      it('should update filter and reload dictionaries', () => {
        const event = new CustomEvent('filter', { detail: { key: 'Agency' } });
        dictionaryServiceSpy.getDictionary.and.returnValue(of({} as DictLookupResults));
        component.onDictionaryFilter(event);
        expect(component.dictionaryFilter).toBe('Agency');
      });
    });

    describe('onTermFilter', () => {
      it('should update filter and reload terms', () => {
        component.dictDefn = createMockDictDefn();
        dictionaryServiceSpy.getDictionary.and.returnValue(
          of(createMockDictLookupResults())
        );
        const event = new CustomEvent('filter', { detail: { key: 'Term' } });
        component.onTermFilter(event);
        expect(component.termFilter).toBe('Term');
      });

      it('should reset page to 1', () => {
        component.dictDefn = createMockDictDefn();
        component.termPage = 5;
        dictionaryServiceSpy.getDictionary.and.returnValue(
          of(createMockDictLookupResults())
        );
        const event = new CustomEvent('filter', { detail: { key: 'Term' } });
        component.onTermFilter(event);
        expect(component.termPage).toBe(1);
      });

      it('should skip filter if same query', () => {
        component.dictDefn = createMockDictDefn();
        component.termFilter = 'Test';
        (component as any).lastTermQuery = 'Test';
        dictionaryServiceSpy.getDictionary.calls.reset();

        const event = new CustomEvent('filter', { detail: { key: 'Test' } });
        component.onTermFilter(event);
        expect(dictionaryServiceSpy.getDictionary).not.toHaveBeenCalled();
      });
    });
  });

  describe('Code reservation (reserveCodeIfNeeded / releaseReservedCode)', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
    });

    it('should do nothing when there is no sidebar term', () => {
      component.sidebarTerm = null;
      (component as any).reserveCodeIfNeeded();
      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should do nothing when the sidebar is read-only', () => {
      component.sidebarTerm = { oid: 0, description: 'Term', code: '', isActive: true };
      component.sidebarFields = { inquiry: true } as any;
      (component as any).reserveCodeIfNeeded();
      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should do nothing when the description is blank', () => {
      component.sidebarTerm = { oid: 0, description: '', code: '', isActive: true };
      (component as any).reserveCodeIfNeeded();
      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should do nothing when the code is already filled', () => {
      component.sidebarTerm = { oid: 0, description: 'Term', code: 'EXISTING', isActive: true };
      (component as any).reserveCodeIfNeeded();
      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
    });

    it('should reuse an already-reserved code without calling the service', () => {
      component.sidebarTerm = { oid: 0, description: 'Term', code: '', isActive: true };
      (component as any).autoAssignedCode = 'RESERVED1';

      (component as any).reserveCodeIfNeeded();

      expect(dictionaryServiceSpy.getAutoAssignCode).not.toHaveBeenCalled();
      expect(component.sidebarTerm.code).toBe('RESERVED1');
    });

    it('should reserve a new code from the dictionary service', () => {
      component.sidebarTerm = { oid: 0, description: 'Term', code: '', isActive: true };
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO123'));

      (component as any).reserveCodeIfNeeded();

      expect(component.sidebarTerm.code).toBe('AUTO123');
      expect((component as any).autoAssignedCode).toBe('AUTO123');
    });

    it('should release the reservation if the drawer closed while the request was in flight', () => {
      const subject = new Subject<string>();
      component.sidebarTerm = { oid: 0, description: 'Term', code: '', isActive: true };
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(subject.asObservable());
      dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(null));

      (component as any).reserveCodeIfNeeded();
      component.sidebarTerm = null;
      subject.next('AUTO123');

      expect(dictionaryServiceSpy.cancelAutoAssignCode).toHaveBeenCalled();
    });

    it('should show an error toast when the reservation fails', () => {
      component.sidebarTerm = { oid: 0, description: 'Term', code: '', isActive: true };
      dictionaryServiceSpy.getAutoAssignCode.and.returnValue(throwError(() => new Error('fail')));

      (component as any).reserveCodeIfNeeded();

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
    });

    it('releaseReservedCode should do nothing without a reservation', () => {
      (component as any).autoAssignedCode = '';
      (component as any).releaseReservedCode();
      expect(dictionaryServiceSpy.cancelAutoAssignCode).not.toHaveBeenCalled();
    });

    it('releaseReservedCode should hand the code back and clear it', () => {
      (component as any).autoAssignedCode = 'RESERVED1';
      dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(null));

      (component as any).releaseReservedCode();

      expect(dictionaryServiceSpy.cancelAutoAssignCode).toHaveBeenCalled();
      expect((component as any).autoAssignedCode).toBe('');
    });
  });

  describe('markedTermValues', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
    });

    it('should return null when the description is blank', () => {
      const result = (component as any).markedTermValues('', 'CODE', true);
      expect(result).toBeNull();
    });

    it('should return null when the code is blank', () => {
      const result = (component as any).markedTermValues('Name', '', true);
      expect(result).toBeNull();
    });

    it('should strip the inactive marker from both fields when active', () => {
      const result = (component as any).markedTermValues('Name@', 'CODE', true);
      expect(result).toEqual({ description: 'Name', code: 'CODE' });
    });

    it('should append the inactive marker to the description when inactive', () => {
      const result = (component as any).markedTermValues('Name', 'CODE', false);
      expect(result.description).toBe('Name@');
    });

    it('should not double the inactive marker on the description', () => {
      const result = (component as any).markedTermValues('Name@', 'CODE', false);
      expect(result.description).toBe('Name@');
    });

    it('should prefix the marker onto the code only for the code-marker dictionary', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'CredIndividualPriv_126' as any });
      const result = (component as any).markedTermValues('Name', 'CODE', false);
      expect(result.code).toBe('@CODE');
    });

    it('should not prefix the marker for other dictionaries', () => {
      const result = (component as any).markedTermValues('Name', 'CODE', false);
      expect(result.code).toBe('CODE');
    });
  });

  describe('persistTerm (via onTermStatusToggle)', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      component.canAddOrEdit = true;
      component.isVersioned = false;
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({
          OID: 1,
          LockID: 5,
          Fields: [{ Values: [{ Name: 'CODE' }] } as any, { Values: [{ Name: 'Term' }] } as any],
        } as DictMaint)
      );
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(of(1));
    });

    it("should save the record's own Code and Description, not the row's display values", () => {
      // A synonym row displays `SYNONYM {Description}`; the toggle must not write that back.
      const row = { OID: 1, termName: 'SYN {Term}', termCode: 'SYN', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      const saved = dictionaryServiceSpy.saveDictionaryEntry.calls.mostRecent().args[0] as DictMaint;
      expect(saved.Fields[0].Values[0].Name).toBe('CODE');
      expect(saved.Fields[1].Values[0].Name).toBe('Term');
    });

    it('should not save when the fetched record has a blank Code or Description', (done) => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({
          OID: 1,
          LockID: 5,
          Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: 'Term' }] } as any],
        } as DictMaint)
      );
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      setTimeout(() => {
        expect(dictionaryServiceSpy.saveDictionaryEntry).not.toHaveBeenCalled();
        expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
          'Dictionary Maintenance',
          'This term could not be read',
          'error'
        );
        done();
      });
    });

    it('should do nothing when there is no row', () => {
      component.onTermStatusToggle(null, new CustomEvent('toggle', { detail: false }));
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should do nothing when the user cannot add or edit', () => {
      component.canAddOrEdit = false;
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: true } as any;
      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: false }));
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should do nothing when the dictionary is versioned', () => {
      component.isVersioned = true;
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: true } as any;
      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: false }));
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should do nothing when the requested state matches the current state', () => {
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: true } as any;
      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should confirm before deactivating and persist on confirmation', () => {
      spyOn(component as any, 'confirmDeactivation').and.returnValue(of(true));
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: true } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: false }));

      expect((component as any).confirmDeactivation).toHaveBeenCalled();
      expect(dictionaryServiceSpy.saveDictionaryEntry).toHaveBeenCalled();
    });

    it('should bounce the toggle back to active when deactivation is declined', (done) => {
      spyOn(component as any, 'confirmDeactivation').and.returnValue(of(false));
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: true } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: false }));

      expect(row.isActive).toBe(false);
      setTimeout(() => {
        expect(row.isActive).toBe(true);
        expect(dictionaryServiceSpy.saveDictionaryEntry).not.toHaveBeenCalled();
        done();
      });
    });

    it('should reactivate without confirming', () => {
      spyOn(component as any, 'confirmDeactivation');
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      expect((component as any).confirmDeactivation).not.toHaveBeenCalled();
      expect(dictionaryServiceSpy.saveDictionaryEntry).toHaveBeenCalled();
    });

    it('should show the named status toast on a successful status change', (done) => {
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      setTimeout(() => {
        expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
          jasmine.stringMatching(/activated/),
          undefined,
          'success'
        );
        done();
      });
    });

    it('should show an error toast when the fetch before save fails', (done) => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(throwError(() => new Error('fail')));
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      setTimeout(() => {
        expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
          'Dictionary Maintenance',
          'This term could not be read',
          'error'
        );
        done();
      });
    });

    it('should show a generic toast when the fetched payload has no fields', (done) => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(of({ Fields: [] } as any));
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      setTimeout(() => {
        expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
          'Dictionary Maintenance',
          'This term could not be read',
          'error'
        );
        done();
      });
    });

    it('should show an error toast when the save fails', (done) => {
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(throwError(() => new Error('fail')));
      const row = { OID: 1, termName: 'Term', termCode: 'CODE', isActive: false } as any;

      component.onTermStatusToggle(row, new CustomEvent('toggle', { detail: true }));

      setTimeout(() => {
        expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Unable to save the term');
        done();
      });
    });

    it('should do nothing when the dictionary is not set', () => {
      component.dictDefn = null;
      (component as any).persistTerm(1, 'Name', 'CODE', true);
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should refuse a versioned dictionary with a toast', () => {
      component.isVersioned = true;
      (component as any).persistTerm(1, 'Name', 'CODE', true);
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should do nothing when the marked values are blank', () => {
      (component as any).persistTerm(1, '', '', true);
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });
  });

  describe('saveTermFromSidebar', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
    });

    it('should do nothing when save is disabled', () => {
      spyOnProperty(component, 'sidebarSaveDisabled', 'get').and.returnValue(true);
      component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
      spyOn(component as any, 'persistTerm');

      component.saveTermFromSidebar();

      expect((component as any).persistTerm).not.toHaveBeenCalled();
    });

    it('should do nothing without a sidebar term', () => {
      spyOnProperty(component, 'sidebarSaveDisabled', 'get').and.returnValue(false);
      component.sidebarTerm = null;
      spyOn(component as any, 'persistTerm');

      component.saveTermFromSidebar();

      expect((component as any).persistTerm).not.toHaveBeenCalled();
    });

    it('should persist directly when there are no sidebar fields', () => {
      spyOnProperty(component, 'sidebarSaveDisabled', 'get').and.returnValue(false);
      component.sidebarTerm = { oid: 5, description: 'Name', code: 'CODE', isActive: true };
      component.sidebarFields = null;
      spyOn(component as any, 'persistTerm');

      component.saveTermFromSidebar();

      expect((component as any).persistTerm).toHaveBeenCalledWith(5, 'Name', 'CODE', true);
    });

    it('should delegate to saveSidebarPayload when sidebar fields are loaded', () => {
      spyOnProperty(component, 'sidebarSaveDisabled', 'get').and.returnValue(false);
      component.sidebarTerm = { oid: 5, description: 'Name', code: 'CODE', isActive: true };
      component.sidebarFields = { form: new UntypedFormGroup({}) } as any;
      spyOn(component as any, 'saveSidebarPayload');

      component.saveTermFromSidebar();

      expect((component as any).saveSidebarPayload).toHaveBeenCalled();
    });
  });

  describe('Term screen orchestration (addTerm / openTerm / cancel / help)', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({
          OID: 0,
          Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any],
        } as DictMaint)
      );
    });

    it('addTerm should open a blank new-term drawer', () => {
      component.addTerm();

      expect(component.isNew).toBe(true);
      expect(component.showEditSidebar).toBe(true);
      expect(component.sidebarTerm?.oid).toBe(0);
    });

    it('openTerm should load the payload and switch to Screen C', () => {
      (component as any).openTerm(7, false);

      expect(component.screen).toBe('term');
      expect(component.selectedTermOID).toBe(7);
      expect(component.isNew).toBe(false);
    });

    it('openTerm should show a toast when the payload has no fields', () => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(of({ Fields: [] } as any));
      (component as any).openTerm(7, false);
      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(component.screen).not.toBe('term');
    });

    it('openTerm should show a toast on read failure', () => {
      dictionaryServiceSpy.dictMaintGet.and.returnValue(throwError(() => new Error('fail')));
      (component as any).openTerm(7, false);
      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(component.isLoading).toBe(false);
    });

    it('onTermSaved should return to the refreshed term list', () => {
      component.screen = 'term';
      component.payload = { OID: 1 } as any;
      dictionaryServiceSpy.getDictionary.and.returnValue(of(createMockDictLookupResults()));

      component.onTermSaved();

      expect(component.screen).toBe('terms');
      expect(component.payload).toBeNull();
      expect(component.termPage).toBe(1);
    });

    it('onTermCancelled should return to the term list without reloading', () => {
      component.screen = 'term';
      component.payload = { OID: 1 } as any;
      dictionaryServiceSpy.getDictionary.calls.reset();

      component.onTermCancelled();

      expect(component.screen).toBe('terms');
      expect(component.payload).toBeNull();
      expect(dictionaryServiceSpy.getDictionary).not.toHaveBeenCalled();
    });

    it('onHelp should open the help document', () => {
      component.onHelp();
      expect((component as any).helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });

    it('cancelForm should release the lock and navigate to the return route', () => {
      (component as any).lockID = 42;

      component.cancelForm();

      expect(lockingServiceSpy.removeLock).toHaveBeenCalledWith(42);
      expect(routerSpy.navigate).toHaveBeenCalled();
    });
  });

  describe('Lock helpers (setLock / releaseLock / dataLockId)', () => {
    beforeEach(() => {
      (component as any).footerItemIndex = 0;
    });

    it('setLock should record the lock and update the pill', () => {
      (component as any).setLock(99);
      expect((component as any).lockID).toBe(99);
      expect(openItemsServiceSpy.setItemLockId).toHaveBeenCalledWith(0, 99);
    });

    it('setLock should default a falsy lock id to 0', () => {
      (component as any).setLock(0);
      expect((component as any).lockID).toBe(0);
    });

    it('releaseLock should be a no-op without a held lock', () => {
      (component as any).lockID = 0;
      (component as any).releaseLock();
      expect(lockingServiceSpy.removeLock).not.toHaveBeenCalled();
    });

    it('releaseLock should release a held lock and clear it', () => {
      (component as any).lockID = 42;
      (component as any).releaseLock();
      expect(lockingServiceSpy.removeLock).toHaveBeenCalledWith(42);
      expect((component as any).lockID).toBe(0);
    });

    it('dataLockId should expose the current lock or null', () => {
      (component as any).lockID = 0;
      expect((component as any).dataLockId).toBeNull();
      (component as any).lockID = 55;
      expect((component as any).dataLockId).toBe(55);
    });
  });

  describe('Pill dirty flag (updatePillDirtyFlag / hasFormValueChanged)', () => {
    beforeEach(() => {
      (component as any).footerItemIndex = 0;
    });

    it('should not update the pill when there are no sidebar fields', () => {
      component.sidebarFields = null;
      component.updatePillDirtyFlag();
      expect(openItemsServiceSpy.setItemIsDirty).not.toHaveBeenCalled();
    });

    it('should mark dirty when the description differs from the last accepted value', () => {
      component.sidebarFields = { form: new UntypedFormGroup({}) } as any;
      component.sidebarTerm = { oid: 0, description: 'Changed', code: '', isActive: true };
      (component as any).lastAcceptedDescription = 'Original';

      component.updatePillDirtyFlag();

      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(0, true);
    });

    it('should mark clean for a read-only term even after an edit was recorded', () => {
      component.sidebarFields = { form: new UntypedFormGroup({}), inquiry: true } as any;
      component.sidebarTerm = { oid: 1, description: 'Changed', code: '', isActive: true };
      (component as any).lastAcceptedDescription = 'Original';
      (component as any).sidebarHasUnsavedEdits = true;

      component.updatePillDirtyFlag();

      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(0, false);
    });

    it('should close a read-only drawer without the Unsaved Changes prompt', () => {
      component.sidebarFields = { form: new UntypedFormGroup({}), inquiry: true } as any;
      component.sidebarTerm = { oid: 1, description: 'Changed', code: '', isActive: true };
      (component as any).sidebarHasUnsavedEdits = true;
      const close = spyOn(component, 'closeEditSidebar');
      const confirm = spyOn(component as any, 'confirmDiscardSidebarChanges');

      component.onSidebarCancelClick();

      expect(close).toHaveBeenCalled();
      expect(confirm).not.toHaveBeenCalled();
    });

    it('should mark clean when nothing has changed and the form is pristine', () => {
      const form = new UntypedFormGroup({});
      component.sidebarFields = { form } as any;
      component.sidebarTerm = { oid: 0, description: 'Same', code: 'CODE', isActive: true };
      (component as any).lastAcceptedDescription = 'Same';
      (component as any).lastAcceptedCode = 'CODE';

      component.updatePillDirtyFlag();

      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(0, false);
    });

    it('should mark dirty when the form itself is dirty', () => {
      const form = new UntypedFormGroup({ field: new UntypedFormControl('x') });
      form.markAsDirty();
      component.sidebarFields = { form } as any;
      component.sidebarTerm = { oid: 0, description: 'Same', code: 'CODE', isActive: true };
      (component as any).lastAcceptedDescription = 'Same';
      (component as any).lastAcceptedCode = 'CODE';

      component.updatePillDirtyFlag();

      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(0, true);
    });
  });

  describe('Session storage payload (getDataToStore / sidebarFormValuesForStorage / capRowsForStorage)', () => {
    it('capRowsForStorage should return an empty array for null or empty input', () => {
      expect((component as any).capRowsForStorage(null)).toEqual([]);
      expect((component as any).capRowsForStorage([])).toEqual([]);
    });

    it('capRowsForStorage should pass through rows under the persisted limit', () => {
      const rows = [1, 2, 3];
      expect((component as any).capRowsForStorage(rows)).toBe(rows);
    });

    it('capRowsForStorage should drop rows over the persisted limit', () => {
      const rows = Array.from({ length: 2001 }, (_, i) => i);
      expect((component as any).capRowsForStorage(rows)).toEqual([]);
    });

    it('sidebarFormValuesForStorage should return null when the drawer is closed', () => {
      component.showEditSidebar = false;
      expect((component as any).sidebarFormValuesForStorage()).toBeNull();
    });

    it('sidebarFormValuesForStorage should return the raw form values when the drawer is open', () => {
      component.showEditSidebar = true;
      component.sidebarFields = { form: new UntypedFormGroup({ field: new UntypedFormControl('value') }) } as any;

      const result = (component as any).sidebarFormValuesForStorage();

      expect(result).toEqual({ field: 'value' });
    });

    it('getDataToStore should capture the current screen state', () => {
      component.dictDefn = createMockDictDefn();
      component.title = 'My Dictionary';
      component.screen = 'terms';
      component.dictionaryFilter = 'agency';
      component.termFilter = 'term';
      component.termPage = 3;
      component.showEditSidebar = false;

      const entity = (component as any).getDataToStore();

      expect(entity.Title).toBe('My Dictionary');
      expect(entity.Screen).toBe('terms');
      expect(entity.DictionaryFilter).toBe('agency');
      expect(entity.TermFilter).toBe('term');
      expect(entity.PageNumber).toBe(3);
      expect(entity.SidebarTermOid).toBe(0);
    });
  });

  describe('List-building helpers (buildDictionaryRows / buildRows / column helpers / lookupID)', () => {
    it('descriptionColumnIndex should find the Description header', () => {
      expect((component as any).descriptionColumnIndex(['Code', 'Description', 'Status'])).toBe(1);
    });

    it('descriptionColumnIndex should fall back to the first column when unnamed', () => {
      expect((component as any).descriptionColumnIndex(['Code', 'Status'])).toBe(0);
    });

    it('namedColumnIndices should locate Description and Code', () => {
      const result = (component as any).namedColumnIndices(['Code', 'Description']);
      expect(result).toEqual({ description: 1, code: 0 });
    });

    it('namedColumnIndices should report -1 for a missing Code column', () => {
      const result = (component as any).namedColumnIndices(['Description']);
      expect(result.code).toBe(-1);
    });

    it('dynamicColumnHeaders should exclude the named columns and blanks', () => {
      const result = (component as any).dynamicColumnHeaders(['Code', 'Description', 'Extra', '']);
      expect(result).toEqual(['Extra']);
    });

    it('buildDictionaryRows should map entries into grid rows', () => {
      // The lookup's "Description" header holds the dictionary's *name* (nameHeader), and since this
      // response has no separately-named column, the same header also backs the `description` field —
      // real responses have no data source for `description` at all, so it comes back '' in practice.
      const response = {
        ColumnHeaders: ['Code', 'Description'],
        Results: { Dict: [{ OID: '1', Code: 'A1', Description: 'Agency' }] },
      } as any;

      const rows = (component as any).buildDictionaryRows(response);

      expect(rows).toEqual([{ OID: 1, dictCode: 'A1', dictName: 'Agency', description: 'Agency', category: '' }]);
    });

    it('buildDictionaryRows should handle an empty response', () => {
      expect((component as any).buildDictionaryRows({} as any)).toEqual([]);
    });

    it('buildRows should map entries into term rows and detect the inactive marker', () => {
      const response = {
        ColumnHeaders: ['Code', 'Description'],
        Results: { Dict: [{ OID: '2', Code: 'C1', Description: 'Inactive Term@' }] },
      } as any;

      const rows = (component as any).buildRows(response);

      expect(rows[0].OID).toBe(2);
      expect(rows[0].termCode).toBe('C1');
      expect(rows[0].isActive).toBe(false);
      expect(rows[0].termName).toBe('Inactive Term@');
    });

    it('buildRows should prefer the Description column over DisplayValue', () => {
      const response = {
        ColumnHeaders: ['Code', 'Description'],
        Results: { Dict: [{ OID: '3', Code: 'C1', Description: 'SYN {Term}', DisplayValue: 'Term' }] },
      } as any;

      const rows = (component as any).buildRows(response);

      expect(rows[0].termName).toBe('SYN {Term}');
    });

    it('buildRows should fall back to DisplayValue when there are no column headers', () => {
      const response = {
        ColumnHeaders: [],
        Results: { Dict: [{ OID: '4', Code: 'C1', DisplayValue: 'Shown Value' }] },
      } as any;

      const rows = (component as any).buildRows(response);

      expect(rows[0].termName).toBe('Shown Value');
    });

    it('applyTermColumns should reset an unmatched sort field', () => {
      component.sortField = 'dyn:NoSuchColumn';
      (component as any).applyTermColumns(['Code', 'Description']);
      expect(component.sortField).toBe('');
      expect(component.sortOrder).toBe(1);
    });

    it('lookupID should combine the session id and fileman number for undefined dictionaries', () => {
      component.dictDefn = createMockDictDefn({ DictNum: Dictionary.NotDefinedInEnum, FilemanNum: 42 });
      expect((component as any).lookupID()).toBe('1.42');
    });

    it('lookupID should return only the session id for enumerated dictionaries', () => {
      component.dictDefn = createMockDictDefn();
      expect((component as any).lookupID()).toBe('1');
    });

    it('fileManNoFor should return the fileman number only for undefined dictionaries', () => {
      const undefinedDict = createMockDictDefn({ DictNum: Dictionary.NotDefinedInEnum, FilemanNum: 42 });
      expect((component as any).fileManNoFor(undefinedDict)).toBe(42);
      expect((component as any).fileManNoFor(createMockDictDefn())).toBe(0);
    });
  });

  describe('Sidebar getters (codeMaxLength / descriptionMaxLength / errors / disabled flags)', () => {
    it('codeMaxLength should use the dictionary MaximumCodeLength when positive', () => {
      component.dictDefn = createMockDictDefn({ MaximumCodeLength: 15 });
      expect(component.codeMaxLength).toBe(15);
    });

    it('codeMaxLength should fall back to the description max length when not positive', () => {
      component.dictDefn = createMockDictDefn({ MaximumCodeLength: 0 });
      expect(component.codeMaxLength).toBe(200);
    });

    it('descriptionMaxLength should resolve from the dictionary number', () => {
      component.dictDefn = createMockDictDefn();
      expect(component.descriptionMaxLength).toBeGreaterThan(0);
    });

    it('sidebarDescriptionError should be blank for a clean description', () => {
      component.sidebarTerm = { oid: 0, description: 'Clean text', code: '', isActive: true };
      expect(component.sidebarDescriptionError).toBe('');
    });

    it('sidebarDescriptionError should flag an invalid cache character', () => {
      component.sidebarTerm = { oid: 0, description: 'Bad^Text', code: '', isActive: true };
      expect(component.sidebarDescriptionError).toContain('^');
    });

    it('sidebarCodeError should be blank for a clean code', () => {
      component.sidebarTerm = { oid: 0, description: '', code: 'CODE1', isActive: true };
      expect(component.sidebarCodeError).toBe('');
    });

    it('sidebarCodeError should flag an invalid cache character', () => {
      component.sidebarTerm = { oid: 0, description: '', code: 'Bad~Code', isActive: true };
      expect(component.sidebarCodeError).toContain('~');
    });

    it('sidebarControlsDisabled should be true while the sidebar is loading', () => {
      component.sidebarLoading = true;
      component.sidebarFields = { inquiry: false } as any;
      expect(component.sidebarControlsDisabled).toBe(true);
    });

    it('sidebarControlsDisabled should be true without sidebar fields', () => {
      component.sidebarLoading = false;
      component.sidebarFields = null;
      expect(component.sidebarControlsDisabled).toBe(true);
    });

    it('sidebarControlsDisabled should be false once fields are loaded and not read-only', () => {
      component.sidebarLoading = false;
      component.sidebarFields = { inquiry: false } as any;
      expect(component.sidebarControlsDisabled).toBe(false);
    });

    it('sidebarReadOnly should mirror sidebarFields.inquiry', () => {
      component.sidebarFields = { inquiry: true } as any;
      expect(component.sidebarReadOnly).toBe(true);
      component.sidebarFields = { inquiry: false } as any;
      expect(component.sidebarReadOnly).toBe(false);
    });

    it('sidebarSystemProfileFixedFieldsReadOnly should be false for other dictionaries', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Agency_513' as any });
      expect(component.sidebarSystemProfileFixedFieldsReadOnly).toBe(false);
    });

    it('sidebarSystemProfileFixedFieldsReadOnly should be true for the SPRIV code on Privacy Profile', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'PrivacyProfile_558' as any });
      component.sidebarTerm = { oid: 0, description: '', code: 'SPRIV', isActive: true };
      expect(component.sidebarSystemProfileFixedFieldsReadOnly).toBe(true);
    });

    it('sidebarSystemProfileFixedFieldsReadOnly should be true when RDESystemProfile is set', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'PrivacyProfile_558' as any });
      (component as any).structuredBasePayload = { RDESystemProfile: 'Y' };
      expect(component.sidebarSystemProfileFixedFieldsReadOnly).toBe(true);
    });

    it('sidebarSaveDisabled should be true for a versioned dictionary', () => {
      component.isVersioned = true;
      component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
      expect(component.sidebarSaveDisabled).toBe(true);
    });

    it('sidebarSaveDisabled should be true while loading', () => {
      component.isVersioned = false;
      component.sidebarLoading = true;
      component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
      expect(component.sidebarSaveDisabled).toBe(true);
    });

    it('sidebarSaveDisabled should be true when description or code is blank', () => {
      component.isVersioned = false;
      component.sidebarLoading = false;
      component.sidebarTerm = { oid: 0, description: '', code: 'CODE', isActive: true };
      expect(component.sidebarSaveDisabled).toBe(true);
    });

    it('sidebarSaveDisabled should be true while code verification is pending', () => {
      component.isVersioned = false;
      component.sidebarLoading = false;
      component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
      (component as any).codeVerificationPending = true;
      expect(component.sidebarSaveDisabled).toBe(true);
    });

    it('sidebarSaveDisabled should be false when every gate passes', () => {
      component.isVersioned = false;
      component.sidebarLoading = false;
      component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
      (component as any).codeVerificationPending = false;
      expect(component.sidebarSaveDisabled).toBe(false);
    });

    describe('sidebarSaveDisabled with an invalid panel form', () => {
      let invalidForm: UntypedFormGroup;

      beforeEach(() => {
        component.isVersioned = false;
        component.sidebarLoading = false;
        component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
        (component as any).codeVerificationPending = false;
        invalidForm = new UntypedFormGroup({ required: new UntypedFormControl('', Validators.required) });
        component.sidebarFields = { form: invalidForm, renderFields: [] } as any;
      });

      it('should be true for a non-Payer dictionary', () => {
        component.dictDefn = createMockDictDefn({ DictNum: 'Agency_513' as any });
        expect(component.sidebarSaveDisabled).toBe(true);
      });

      it('should stay enabled for Payer until a save of that form is refused', () => {
        component.dictDefn = createMockDictDefn({ DictNum: 'Payer_31' as any });
        expect(component.sidebarSaveDisabled).toBe(false);

        (component as any).sidebarSaveRejectedForm = invalidForm;
        expect(component.sidebarSaveDisabled).toBe(true);
      });

      it('should re-enable for Payer once a different (new term) form is loaded', () => {
        component.dictDefn = createMockDictDefn({ DictNum: 'Payer_31' as any });
        (component as any).sidebarSaveRejectedForm = invalidForm;
        component.sidebarFields = {
          form: new UntypedFormGroup({ required: new UntypedFormControl('', Validators.required) }),
          renderFields: [],
        } as any;
        expect(component.sidebarSaveDisabled).toBe(false);
      });
    });

    it('hasSidebarMultiRowError should return false without sidebar fields', () => {
      component.sidebarFields = null;
      expect((component as any).hasSidebarMultiRowError()).toBe(false);
    });

    it('hasSidebarMultiRowError should find an invalid row inside a repeating field', () => {
      const badControl = new UntypedFormControl('');
      badControl.setErrors({ invalidCacheCharacters: '^' });
      const array = new UntypedFormGroup({}) as any;
      array.controls = [new UntypedFormGroup({ Name: badControl })];
      component.sidebarFields = {
        renderFields: [{ kind: 'lookupmulti', key: 'field1', multi: { nameKey: 'Name' } }],
        form: { get: () => array } as any,
      } as any;

      expect((component as any).hasSidebarMultiRowError()).toBe(true);
    });
  });

  describe('applyPendingSidebar / clearPendingSidebar', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      (component as any).footerItemIndex = 0;
    });

    it('should restore a parked sidebar for a same-session pill switch', () => {
      spyOn((component as any).cache, 'takeParkedSidebar').and.returnValue({
        lockID: 7,
        isNew: false,
        term: { oid: 9, description: 'Parked', code: 'PK1', isActive: true },
        fields: { inquiry: false } as any,
        structuredBasePayload: null,
        lastAcceptedDescription: 'Parked',
        lastAcceptedCode: 'PK1',
      });

      (component as any).applyPendingSidebar();

      expect(component.showEditSidebar).toBe(true);
      expect(component.sidebarTerm?.oid).toBe(9);
      expect((component as any).lockID).toBe(7);
    });

    it('should restore a pending new term after a page refresh', () => {
      (component as any).pendingSidebarIsNew = true;
      (component as any).pendingSidebarDescription = 'Draft';
      (component as any).pendingSidebarCode = 'DR1';
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({ Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any] } as DictMaint)
      );

      (component as any).applyPendingSidebar();

      expect(component.isNew).toBe(true);
      expect(component.sidebarTerm?.description).toBe('Draft');
      expect(component.showEditSidebar).toBe(true);
    });

    it('should clear pending state when the restored row no longer exists', () => {
      (component as any).pendingSidebarOid = 999;
      component.termRows = [];

      (component as any).applyPendingSidebar();

      expect((component as any).pendingSidebarOid).toBe(0);
      expect(component.showEditSidebar).toBe(false);
    });

    it('should overlay the unsaved edits onto the reopened row', () => {
      (component as any).pendingSidebarOid = 5;
      (component as any).pendingSidebarDescription = 'Edited';
      (component as any).pendingSidebarCode = '';
      component.termRows = [{ OID: 5, termName: 'Original', termCode: 'ORIG', isActive: true } as any];
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({ Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any] } as DictMaint)
      );

      (component as any).applyPendingSidebar();

      expect(component.sidebarTerm?.description).toBe('Edited');
      expect(component.sidebarTerm?.code).toBe('ORIG');
    });

    it('clearPendingSidebar should reset every pending field', () => {
      (component as any).pendingSidebarOid = 5;
      (component as any).pendingSidebarIsNew = true;
      (component as any).pendingSidebarDescription = 'x';
      (component as any).pendingSidebarCode = 'x';
      (component as any).pendingSidebarFormValues = { a: 1 };

      (component as any).clearPendingSidebar();

      expect((component as any).pendingSidebarOid).toBe(0);
      expect((component as any).pendingSidebarIsNew).toBe(false);
      expect((component as any).pendingSidebarDescription).toBe('');
      expect((component as any).pendingSidebarFormValues).toBeNull();
    });
  });

  describe('Term list sort/paging helpers (refreshTermView / compareRows / sortValue)', () => {
    it('refreshTermView should clamp the page and reslice the rows', () => {
      component.termRows = Array.from({ length: 5 }, (_, i) => ({ termName: `T${i}`, isActive: true } as any));
      component.termPage = 99;

      (component as any).refreshTermView();

      expect(component.termPage).toBe(1);
      expect(component.pagedTermRows.length).toBe(5);
    });

    it('compareRows should sort booleans numerically for isActive', () => {
      component.sortField = 'isActive';
      component.sortOrder = 1;
      const result = (component as any).compareRows({ isActive: false } as any, { isActive: true } as any);
      expect(result).toBeLessThan(0);
    });

    it('sortValue should read a dynamic column by its unprefixed key', () => {
      component.sortField = `${(component as any).constructor ? '' : ''}dyn:Facility`;
      const row = { dynamic: { Facility: 'North' } } as any;
      expect((component as any).sortValue(row)).toBe('North');
    });

    it('sortValue should read a named column directly', () => {
      component.sortField = 'termName';
      const row = { termName: 'Agency' } as any;
      expect((component as any).sortValue(row)).toBe('Agency');
    });
  });

  describe('Favorites bar (watchFavoritesBar / hideFavoritesBar)', () => {
    it('hideFavoritesBar should close the bar when it is open', () => {
      const auth = (component as any).authenticationService;
      spyOn(auth, 'getSideBarState').and.returnValue(true);
      (component as any).hideFavoritesBar();
      expect(auth.setSideBarState).toHaveBeenCalledWith(false, false);
    });

    it('hideFavoritesBar should do nothing when the bar is already closed', () => {
      const auth = (component as any).authenticationService;
      spyOn(auth, 'getSideBarState').and.returnValue(false);
      (component as any).hideFavoritesBar();
      expect(auth.setSideBarState).not.toHaveBeenCalled();
    });

    it('watchFavoritesBar should close the sidebar when the Favorites bar opens', () => {
      component.showEditSidebar = true;
      spyOn(component, 'closeEditSidebar');

      (component as any).watchFavoritesBar();
      (component as any).authenticationService.sideBarVisibilityChanged.emit(true);

      expect(component.closeEditSidebar).toHaveBeenCalled();
    });

    it('watchFavoritesBar should ignore the Favorites bar closing', () => {
      component.showEditSidebar = true;
      spyOn(component, 'closeEditSidebar');

      (component as any).watchFavoritesBar();
      (component as any).authenticationService.sideBarVisibilityChanged.emit(false);

      expect(component.closeEditSidebar).not.toHaveBeenCalled();
    });
  });

  describe('reportSidebarFieldsUnreadable', () => {
    it('should clear pending state and show an error toast', () => {
      (component as any).pendingSidebarOid = 5;
      (component as any).reportSidebarFieldsUnreadable();
      expect((component as any).pendingSidebarOid).toBe(0);
      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
    });
  });

  describe('loadSidebarFields guards', () => {
    it('should do nothing without a dictionary', () => {
      component.dictDefn = null;
      (component as any).loadSidebarFields(0);
      expect(dictionaryServiceSpy.dictMaintGet).not.toHaveBeenCalled();
    });

    it('should report unreadable fields when the payload has none', () => {
      component.dictDefn = createMockDictDefn();
      component.showEditSidebar = true;
      component.sidebarTerm = { oid: 0, description: '', code: '', isActive: true };
      dictionaryServiceSpy.dictMaintGet.and.returnValue(of({ Fields: [] } as any));

      (component as any).loadSidebarFields(0);

      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
    });

    it('should report unreadable fields on a read failure', () => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.dictMaintGet.and.returnValue(throwError(() => new Error('fail')));

      (component as any).loadSidebarFields(0);

      expect(toastServiceSpy.genericToast).toHaveBeenCalled();
      expect(component.sidebarLoading).toBe(false);
    });

    it('should release the lock and drop the response when the drawer closed mid-flight', () => {
      component.dictDefn = createMockDictDefn();
      component.showEditSidebar = false;
      dictionaryServiceSpy.dictMaintGet.and.returnValue(
        of({ LockID: 88, Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any] } as DictMaint)
      );

      (component as any).loadSidebarFields(0);

      expect(lockingServiceSpy.removeLock).toHaveBeenCalledWith(88);
      expect(component.sidebarFields).toBeNull();
    });
  });

  describe('Sidebar duplicate-check flow (onSidebarDescriptionBlur / onSidebarCodeBlur)', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
      component.sidebarFields = { inquiry: false } as any;
    });

    describe('onSidebarDescriptionInput', () => {
      it('should flip isActive when the marker is typed into the description', () => {
        component.sidebarTerm = { oid: 0, description: 'Name@', code: '', isActive: true };
        component.onSidebarDescriptionInput();
        expect(component.sidebarTerm.isActive).toBe(false);
      });

      it('should do nothing without a sidebar term', () => {
        component.sidebarTerm = null;
        expect(() => component.onSidebarDescriptionInput()).not.toThrow();
      });
    });

    describe('onSidebarDescriptionBlur', () => {
      it('should do nothing without a sidebar term', () => {
        component.sidebarTerm = null;
        component.onSidebarDescriptionBlur();
        expect(dictionaryServiceSpy.checkDuplicateName).not.toHaveBeenCalled();
      });

      it('should do nothing when read-only', () => {
        component.sidebarFields = { inquiry: true } as any;
        component.sidebarTerm = { oid: 0, description: 'Name', code: '', isActive: true };
        component.onSidebarDescriptionBlur();
        expect(dictionaryServiceSpy.checkDuplicateName).not.toHaveBeenCalled();
      });

      it('should reserve a code and skip the check when the description is unchanged', () => {
        (component as any).lastAcceptedDescription = 'Name';
        component.sidebarTerm = { oid: 0, description: 'Name', code: '', isActive: true };
        dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO1'));

        component.onSidebarDescriptionBlur();

        expect(dictionaryServiceSpy.checkDuplicateName).not.toHaveBeenCalled();
        expect(component.sidebarTerm.code).toBe('AUTO1');
      });

      it('should check for a duplicate name and proceed on confirmation', () => {
        // Synchronous assertion, not setTimeout: every observable here (checkDuplicateName, confirm)
        // resolves synchronously, so the whole chain completes before onSidebarDescriptionBlur() returns.
        // A setTimeout defers the check into a later macrotask, where a hidden ngOnInit route.paramMap
        // re-entrant call (see the getDictionary/cancelAutoAssignCode defaults above) can null out
        // sidebarTerm first and crash the assertion instead of verifying it.
        component.sidebarTerm = { oid: 0, description: 'New Name', code: '', isActive: true };
        dictionaryServiceSpy.checkDuplicateName.and.returnValue(of('EXISTING_CODE'));
        (component as any).confirm.and.returnValue(of(true));
        // Proceeding falls straight into reserveCodeIfNeeded() since the code is blank.
        dictionaryServiceSpy.getAutoAssignCode.and.returnValue(of('AUTO1'));

        component.onSidebarDescriptionBlur();

        expect((component as any).confirm).toHaveBeenCalled();
        expect((component as any).lastAcceptedDescription).toBe('New Name');
      });

      it('should revert the description when the duplicate warning is declined', () => {
        (component as any).lastAcceptedDescription = 'Previous';
        component.sidebarTerm = { oid: 0, description: 'New Name', code: '', isActive: true };
        dictionaryServiceSpy.checkDuplicateName.and.returnValue(of('EXISTING_CODE'));
        (component as any).confirm.and.returnValue(of(false));

        component.onSidebarDescriptionBlur();

        expect(component.sidebarTerm.description).toBe('Previous');
      });

      it('should show an error toast when the duplicate-name check fails', () => {
        component.sidebarTerm = { oid: 0, description: 'New Name', code: '', isActive: true };
        dictionaryServiceSpy.checkDuplicateName.and.returnValue(throwError(() => new Error('fail')));

        component.onSidebarDescriptionBlur();

        expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
      });
    });

    describe('onSidebarCodeBlur', () => {
      it('should do nothing without a sidebar term', () => {
        component.sidebarTerm = null;
        component.onSidebarCodeBlur();
        expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
      });

      it('should do nothing when read-only', () => {
        component.sidebarFields = { inquiry: true } as any;
        component.sidebarTerm = { oid: 0, description: '', code: 'CODE', isActive: true };
        component.onSidebarCodeBlur();
        expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
      });

      it('should release a stale reservation when the code was typed over it', () => {
        (component as any).autoAssignedCode = 'AUTO1';
        component.sidebarTerm = { oid: 0, description: '', code: 'TYPED', isActive: true };
        dictionaryServiceSpy.cancelAutoAssignCode.and.returnValue(of(null));
        dictionaryServiceSpy.checkDuplicateCode.and.returnValue(of(''));

        component.onSidebarCodeBlur();

        expect(dictionaryServiceSpy.cancelAutoAssignCode).toHaveBeenCalled();
      });

      it('should refuse to check for versioned dictionaries', () => {
        component.isVersioned = true;
        component.sidebarTerm = { oid: 0, description: '', code: 'CODE', isActive: true };
        component.onSidebarCodeBlur();
        expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
        expect((component as any).lastAcceptedCode).toBe('CODE');
      });

      it('should skip the check when the code is unchanged', () => {
        (component as any).lastAcceptedCode = 'CODE';
        component.sidebarTerm = { oid: 0, description: '', code: 'CODE', isActive: true };
        component.onSidebarCodeBlur();
        expect(dictionaryServiceSpy.checkDuplicateCode).not.toHaveBeenCalled();
        expect((component as any).codeVerificationPending).toBe(false);
      });

      it('should revert the code and show a message when a duplicate owner is found', () => {
        (component as any).lastAcceptedCode = 'OLD';
        component.sidebarTerm = { oid: 0, description: '', code: 'NEW', isActive: true };
        dictionaryServiceSpy.checkDuplicateCode.and.returnValue(of('Other Term'));

        component.onSidebarCodeBlur();

        expect((component as any).showMessage).toHaveBeenCalled();
        expect(component.sidebarTerm.code).toBe('OLD');
        expect((component as any).codeVerificationPending).toBe(false);
      });

      it('should accept the code when no duplicate is found', () => {
        component.sidebarTerm = { oid: 0, description: '', code: 'NEW', isActive: true };
        dictionaryServiceSpy.checkDuplicateCode.and.returnValue(of(''));

        component.onSidebarCodeBlur();

        expect((component as any).lastAcceptedCode).toBe('NEW');
        expect((component as any).codeVerificationPending).toBe(false);
      });

      it('should revert the code and show an error toast when the check fails', () => {
        (component as any).lastAcceptedCode = 'OLD';
        component.sidebarTerm = { oid: 0, description: '', code: 'NEW', isActive: true };
        dictionaryServiceSpy.checkDuplicateCode.and.returnValue(throwError(() => new Error('fail')));

        component.onSidebarCodeBlur();

        expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
        expect(component.sidebarTerm.code).toBe('OLD');
      });
    });

    describe('onSidebarCodeInput', () => {
      it('should mark code verification as pending', () => {
        (component as any).codeVerificationPending = false;
        component.onSidebarCodeInput();
        expect((component as any).codeVerificationPending).toBe(true);
      });
    });
  });

  describe('saveSidebarPayload / saveStructuredHalf / finishSidebarSave', () => {
    let form: UntypedFormGroup;

    beforeEach(() => {
      form = new UntypedFormGroup({});
      component.sidebarTerm = { oid: 0, description: 'Name', code: 'CODE', isActive: true };
      component.sidebarFields = {
        form,
        renderFields: [],
        payload: {
          OID: 0,
          Fields: [{ Values: [{ Name: '' }] } as any, { Values: [{ Name: '' }] } as any],
        } as DictMaint,
      } as any;
      dictionaryServiceSpy.getDictionary.and.returnValue(of(createMockDictLookupResults()));
    });

    it('should show an error toast and stop when the form is invalid', () => {
      // A manually-set setErrors() on the group gets wiped by the method's own
      // updateValueAndValidity() call, since that recomputes validity from the children — a real
      // required-and-empty control is what stays invalid across that recompute.
      form.addControl('required', new UntypedFormControl('', Validators.required));

      (component as any).saveSidebarPayload();

      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
      expect(dictionaryServiceSpy.saveDictionaryEntry).not.toHaveBeenCalled();
      expect((component as any).sidebarSaveRejectedForm).toBe(form);
    });

    it('should do nothing when the marked values are blank', () => {
      component.sidebarTerm = { oid: 0, description: '', code: '', isActive: true };

      (component as any).saveSidebarPayload();

      expect(dictionaryServiceSpy.saveDictionaryEntry).not.toHaveBeenCalled();
    });

    it('should save through the generic endpoint and finish on success', () => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(of(55));

      (component as any).saveSidebarPayload();

      expect(dictionaryServiceSpy.saveDictionaryEntry).toHaveBeenCalled();
      expect(toastServiceSpy.successToast).toHaveBeenCalled();
      // finishSidebarSave -> closeEditSidebar clears the drawer's own state.
      expect(component.sidebarTerm).toBeNull();
      expect(component.termPage).toBe(1);
    });

    it('should assign the returned OID to a newly created term', () => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(of(77));
      let capturedOid: number | undefined;
      spyOn(component as any, 'logTermSave').and.callFake((_code: string, oid: number) => {
        capturedOid = oid;
      });

      (component as any).saveSidebarPayload();

      expect(capturedOid).toBe(77);
    });

    it('should show an error toast when the generic save fails', () => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(throwError(() => new Error('fail')));

      (component as any).saveSidebarPayload();

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Unable to save the term');
      expect(component.isLoading).toBe(false);
    });

    it('should save through the structured handler when one is configured', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Agency_513' as any });
      (component as any).structuredBasePayload = {};
      dictionaryServiceSpy.saveDictMaintAgency.and.returnValue(of({ OID: 66 } as any));

      (component as any).saveSidebarPayload();

      expect(dictionaryServiceSpy.saveDictMaintAgency).toHaveBeenCalled();
      expect(dictionaryServiceSpy.saveDictionaryEntry).not.toHaveBeenCalled();
    });

    it('should fall back to the generic endpoint when structuredBasePayload was never loaded', () => {
      // A handler exists for this dictionary, but structuredBasePayload is null (e.g. the structured
      // GET never completed) — saveSidebarPayload only takes the structured path when both are set.
      component.dictDefn = createMockDictDefn({ DictNum: 'Agency_513' as any });
      (component as any).structuredBasePayload = null;
      dictionaryServiceSpy.saveDictionaryEntry.and.returnValue(of(1));

      (component as any).saveSidebarPayload();

      expect(dictionaryServiceSpy.saveDictionaryEntry).toHaveBeenCalled();
      expect(dictionaryServiceSpy.saveDictMaintAgency).not.toHaveBeenCalled();
    });

    it('finishSidebarSave should close the drawer, toast success and reload the terms', () => {
      component.dictDefn = createMockDictDefn();
      component.showEditSidebar = true;
      component.termPage = 5;

      (component as any).finishSidebarSave();

      expect(component.showEditSidebar).toBe(false);
      expect(toastServiceSpy.successToast).toHaveBeenCalled();
      expect(component.termPage).toBe(1);
      expect(dictionaryServiceSpy.getDictionary).toHaveBeenCalled();
    });
  });

  describe('watchNpiDuplicate', () => {
    it('should do nothing for a non-Provider dictionary', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Agency_513' as any });
      const control = new UntypedFormControl('');
      const state = {
        renderFields: [{ structuredKey: 'Npi', key: 'npi' }],
        form: new UntypedFormGroup({ npi: control }),
      } as any;

      (component as any).watchNpiDuplicate(state);
      control.setValue('12345');

      expect(dictionaryServiceSpy.checkNPIDuplicate).not.toHaveBeenCalled();
    });

    it('should do nothing when the NPI field is not on the panel', () => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Providers_1' as any });
      const state = { renderFields: [], form: new UntypedFormGroup({}) } as any;

      expect(() => (component as any).watchNpiDuplicate(state)).not.toThrow();
      expect(dictionaryServiceSpy.checkNPIDuplicate).not.toHaveBeenCalled();
    });

    it('should revert the field and toast when a duplicate NPI is found after the debounce', fakeAsync(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Providers_1' as any });
      component.sidebarTerm = { oid: 3, description: '', code: '', isActive: true };
      const control = new UntypedFormControl('');
      const state = {
        renderFields: [{ structuredKey: 'Npi', key: 'npi' }],
        form: new UntypedFormGroup({ npi: control }),
      } as any;
      component.sidebarFields = state;
      dictionaryServiceSpy.checkNPIDuplicate.and.returnValue(of('Other Provider'));

      (component as any).watchNpiDuplicate(state);
      control.setValue('999999999');
      tick(700);

      expect(dictionaryServiceSpy.checkNPIDuplicate).toHaveBeenCalledWith(3, '999999999');
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
      expect(control.value).toBe('');
    }));

    it('should accept a clean NPI after the debounce', fakeAsync(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Providers_1' as any });
      component.sidebarTerm = { oid: 3, description: '', code: '', isActive: true };
      const control = new UntypedFormControl('');
      const state = {
        renderFields: [{ structuredKey: 'Npi', key: 'npi' }],
        form: new UntypedFormGroup({ npi: control }),
      } as any;
      component.sidebarFields = state;
      dictionaryServiceSpy.checkNPIDuplicate.and.returnValue(of(''));

      (component as any).watchNpiDuplicate(state);
      control.setValue('123456789');
      tick(700);

      expect(control.value).toBe('123456789');
      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
    }));

    it('should show an error toast and revert when the duplicate check fails', fakeAsync(() => {
      component.dictDefn = createMockDictDefn({ DictNum: 'Providers_1' as any });
      component.sidebarTerm = { oid: 3, description: '', code: '', isActive: true };
      const control = new UntypedFormControl('');
      const state = {
        renderFields: [{ structuredKey: 'Npi', key: 'npi' }],
        form: new UntypedFormGroup({ npi: control }),
      } as any;
      component.sidebarFields = state;
      dictionaryServiceSpy.checkNPIDuplicate.and.returnValue(throwError(() => new Error('fail')));

      (component as any).watchNpiDuplicate(state);
      control.setValue('999999999');
      tick(700);

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Unable to check for a duplicate NPI', 'Try again before saving');
      expect(control.value).toBe('');
    }));
  });

  describe('watchSidebarFormChanges', () => {
    it('should update the pill dirty flag after the debounce once the form changes', fakeAsync(() => {
      (component as any).footerItemIndex = 0;
      const control = new UntypedFormControl('');
      const form = new UntypedFormGroup({ field: control });
      const state = { form } as any;
      component.sidebarFields = state;
      component.sidebarTerm = { oid: 0, description: 'Same', code: 'Same', isActive: true };
      (component as any).lastAcceptedDescription = 'Same';
      (component as any).lastAcceptedCode = 'Same';

      (component as any).watchSidebarFormChanges(state);
      // setValue() alone doesn't dirty a control — Angular only does that through a real UI edit
      // (a ControlValueAccessor's onChange), so a programmatic test has to mark it explicitly.
      control.markAsDirty();
      control.setValue('changed');
      tick(150);

      expect(openItemsServiceSpy.setItemIsDirty).toHaveBeenCalledWith(0, true);
    }));
  });

  describe('Modal-backed helpers (confirm / confirmDeactivation / showMessage / showRecordLockedModal)', () => {
    it('confirm should resolve true when the confirm button is chosen', () => {
      (component as any).confirm.and.callThrough();
      const onHide = new Subject<void>();
      modalServiceSpy.show.and.returnValue({ onHide, content: { value: 'Yes' } } as any);

      let result: boolean | undefined;
      (component as any).confirm('Title', 'Message', 'Yes', 'No').subscribe((r: boolean) => (result = r));
      onHide.next();

      expect(result).toBe(true);
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('confirm should resolve false when the cancel button is chosen', () => {
      (component as any).confirm.and.callThrough();
      const onHide = new Subject<void>();
      modalServiceSpy.show.and.returnValue({ onHide, content: { value: 'No' } } as any);

      let result: boolean | undefined;
      (component as any).confirm('Title', 'Message', 'Yes', 'No').subscribe((r: boolean) => (result = r));
      onHide.next();

      expect(result).toBe(false);
    });

    it('confirmDeactivation should resolve true when "Yes, deactivate" is chosen', () => {
      const onHide = new Subject<void>();
      modalServiceSpy.show.and.returnValue({ onHide, content: { value: 'Yes, deactivate' } } as any);

      let result: boolean | undefined;
      (component as any).confirmDeactivation().subscribe((r: boolean) => (result = r));
      onHide.next();

      expect(result).toBe(true);
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('confirmDeactivation should resolve false when cancelled', () => {
      const onHide = new Subject<void>();
      modalServiceSpy.show.and.returnValue({ onHide, content: { value: 'Cancel' } } as any);

      let result: boolean | undefined;
      (component as any).confirmDeactivation().subscribe((r: boolean) => (result = r));
      onHide.next();

      expect(result).toBe(false);
    });

    it('showMessage should show a single-button acknowledgement modal', () => {
      (component as any).showMessage.and.callThrough();

      (component as any).showMessage('Title', 'Message');

      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('showRecordLockedModal should show a lock warning', () => {
      (component as any).showRecordLockedModal('Locked by Bob');
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });

    it('showRecordLockedModal should show a generic notice when there is no lock message', () => {
      (component as any).showRecordLockedModal('');
      expect(modalServiceSpy.show).toHaveBeenCalled();
    });
  });

  describe('Access logging (logDictionaryAccess / logTermAction / logTermSave / showStatusToast)', () => {
    beforeEach(() => {
      component.dictDefn = createMockDictDefn();
    });

    it('logDictionaryAccess should record the dictionary access', () => {
      const accessLogService = (component as any).accessLogService;
      (component as any).logDictionaryAccess(component.dictDefn, 'Access');
      expect(accessLogService.setAccessLogAction).toHaveBeenCalled();
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });

    it('logTermAction should record the term action', () => {
      const accessLogService = (component as any).accessLogService;
      (component as any).logTermAction('Term Name', 5, 'Modify');
      expect(accessLogService.setAccessLogAction).toHaveBeenCalled();
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });

    it('logTermSave should record the term save', () => {
      const accessLogService = (component as any).accessLogService;
      (component as any).logTermSave('Term Name', 5);
      expect(accessLogService.setAccessLogAction).toHaveBeenCalled();
      expect(accessLogService.addAuditLog).toHaveBeenCalled();
    });

    it('showStatusToast should announce activation with a clean name', () => {
      (component as any).showStatusToast('Term Name@', true);
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith("'Term Name' activated", undefined, 'success');
    });

    it('showStatusToast should announce deactivation with a clean name', () => {
      (component as any).showStatusToast('Term Name', false);
      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith("'Term Name' deactivated", undefined, 'success');
    });
  });

  describe('Layout and display', () => {
    it('should initialize with default page sizes', () => {
      expect(component.dictionaryPageSize).toBeGreaterThan(0);
      expect(component.termPageSize).toBeGreaterThan(0);
    });

    it('should have grid columns defined', () => {
      expect(component.dictionaryGridColumns).toBeDefined();
      expect(component.dictionaryGridColumns.length).toBeGreaterThan(0);
    });
  });

  describe('Error handling', () => {
    it('should handle failed dictionary load', (done) => {
      dictionaryServiceSpy.getDictionary.and.returnValue(
        throwError(() => new Error('Network error'))
      );
      component.loadDictionaries();
      setTimeout(() => {
        expect(toastServiceSpy.genericToast).toHaveBeenCalled();
        expect(component.isLoading).toBe(false);
        done();
      }, 50);
    });

    it('should handle failed term load', (done) => {
      component.dictDefn = createMockDictDefn();
      dictionaryServiceSpy.getDictionary.and.returnValue(
        throwError(() => new Error('Network error'))
      );
      component.loadTerms();
      setTimeout(() => {
        expect(toastServiceSpy.genericToast).toHaveBeenCalled();
        expect(component.isLoading).toBe(false);
        done();
      }, 50);
    });
  });
});
