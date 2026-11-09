import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { of } from 'rxjs';
import { FileStructureExplorerComponent } from './file-structure-explorer.component';
import { FileStructureExplorerService } from 'src/cm-services/reporting/file-structure-explorer.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FileStructureExplorerState, FileStructureVm } from 'src/cm-model/file-structure-explorer';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

describe('FileStructureExplorerComponent', () => {
  let component: FileStructureExplorerComponent;
  let fixture: ComponentFixture<FileStructureExplorerComponent>;

  let mockFseService: jasmine.SpyObj<FileStructureExplorerService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockOpenItemsService: any;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockActivatedRoute: any;

  const mockStructure = (overrides: Partial<FileStructureVm> = {}): FileStructureVm => ({
    ClassName: 'CSQL.Foo',
    ErrorMessage: undefined,
    Rows: [{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any],
    Title: 'Foo',
    ...overrides,
  });

  beforeEach(async () => {
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem').and.stub();
    spyOn(sessionStorage, 'removeItem').and.stub();

    mockFseService = jasmine.createSpyObj('FileStructureExplorerService', [
      'getDataSources',
      'getStructure',
      'toDictLookupResults',
    ]);
    mockFseService.getDataSources.and.returnValue(of([]));
    mockFseService.toDictLookupResults.and.returnValue({ Results: { Results: [], ColumnHeaders: [] } } as any);

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient']);

    mockOpenItemsService = {
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{}]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      selectItem: jasmine.createSpy('selectItem'),
      accessArray: [],
      pillCloseEvent: of(),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(-1),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(-1),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
    };

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['getModalsCount', 'hide']);
    mockActivatedRoute = { snapshot: { paramMap: { get: () => 'FSE' } } };

    await TestBed.configureTestingModule({
      // `CmCoreModule` (pulled in transitively for `cm-dictionarylocal`) resolves
      // `DictionaryLocalComponent` -> `AuthenticationService`, whose real constructor pulls in
      // `Idle` (`@ng-idle/core`), `ToastrService` -> `ToastConfig` (`ngx-toastr`), and its own
      // `CoreService` (`src/cm-services/core/core.service.ts`) -> `ApiCoreService` (the generated
      // client, needing `HttpClient`) — real DI chains the test module has to satisfy, not something
      // `NO_ERRORS_SCHEMA` papers over, since `cm-dictionarylocal` is a registered component the
      // template actually instantiates. Same fix as `favoritelookup.component.spec.ts:37-65`; the
      // other generated-client services (`ApiAuthService`/`ApiHomeService`/`ApiHelpService`) are
      // provided up front too since `AuthenticationService`'s constructor reaches all of them.
      imports: [
        FileStructureExplorerComponent,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        { provide: FileStructureExplorerService, useValue: mockFseService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: Router, useValue: mockRouter },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        ApiCoreService,
        ApiAuthService,
        ApiHomeService,
        ApiHelpService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FileStructureExplorerComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // Verifies the designer.vb:296-297 defaults — Modules checked, Dictionaries unchecked — on a
    // fresh instance before ngOnInit runs.
    it('should default includeModules to true and includeDictionaries to false', () => {
      expect(component.includeModules()).toBeTrue();
      expect(component.includeDictionaries()).toBeFalse();
    });

    // Verifies the listing/history/loading state all start empty on a fresh instance.
    it('should start with an empty listing, no history, and not loading', () => {
      expect(component.rows()).toEqual([]);
      expect(component.structureTitle()).toBe('');
      expect(component.isLoading()).toBeFalse();
      expect(component.errorMessage()).toBe('');
      expect(component.canGoBack()).toBeFalse();
    });

    // Verifies dataSourceSearchSelectors is configured to only allow 'Description' search,
    // since File Structure data sources have no codes (only DisplayName).
    it('should configure dataSourceSearchSelectors to only include Description search', () => {
      expect(component.dataSourceSearchSelectors).toEqual(['Description']);
    });
  });

  describe('COMPUTED SIGNALS', () => {
    // Verifies canGoBack is false with no history and true once the cursor has advanced past the
    // first entry (legacy CurrentI > 1).
    it('should gate canGoBack on the cursor being past the first history entry', () => {
      fixture.detectChanges();
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'A' })));
      component.onPointerSelected('CSQL.A');
      expect(component.canGoBack()).toBeFalse();

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.B', Title: 'B' })));
      component.onPointerSelected('CSQL.B');
      expect(component.canGoBack()).toBeTrue();
    });

    // Verifies backLabel reads the PREVIOUS step's title (not the class name), and is empty when
    // there is nothing to go back to.
    it('should compute backLabel as the previous step title, empty when canGoBack is false', () => {
      fixture.detectChanges();
      expect(component.backLabel()).toBe('');

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'Title A' })));
      component.onPointerSelected('CSQL.A');
      expect(component.backLabel()).toBe('');

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.B', Title: 'Title B' })));
      component.onPointerSelected('CSQL.B');
      expect(component.backLabel()).toBe('Title A');
    });

    // Verifies canDownload (D-14) is gated purely on there being at least one row.
    it('should gate canDownload on the listing having rows', () => {
      expect(component.canDownload()).toBeFalse();
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      expect(component.canDownload()).toBeTrue();
    });

    // Verifies hasError is true only once loading has finished AND an error message is present.
    it('should compute hasError from isLoading and errorMessage', () => {
      component.isLoading.set(true);
      component.errorMessage.set('Boom');
      expect(component.hasError()).toBeFalse();

      component.isLoading.set(false);
      expect(component.hasError()).toBeTrue();

      component.errorMessage.set('');
      expect(component.hasError()).toBeFalse();
    });

    // Verifies showEmpty (D-17) requires not loading, no error, AND zero rows — all three factors.
    it('should compute showEmpty only when not loading, no error, and no rows', () => {
      component.isLoading.set(false);
      component.errorMessage.set('');
      component.rows.set([]);
      expect(component.showEmpty()).toBeTrue();

      component.isLoading.set(true);
      expect(component.showEmpty()).toBeFalse();

      component.isLoading.set(false);
      component.errorMessage.set('Boom');
      expect(component.showEmpty()).toBeFalse();

      component.errorMessage.set('');
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      expect(component.showEmpty()).toBeFalse();
    });
  });

  describe('ngOnInit()', () => {
    // Verifies patient context is cleared to prevent the patient banner from showing.
    it('should clear patient context on initialization', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    // Verifies the functionCode route param is read and falls back to the 'FSE' default when absent.
    it('should read functionCode from the route params', () => {
      fixture.detectChanges();
      expect(component.functionCode).toBe('FSE');
    });

    it('should fall back to the default functionCode when the route param is absent', () => {
      mockActivatedRoute.snapshot.paramMap.get = () => null;
      fixture.detectChanges();
      expect(component.functionCode).toBe('FSE');
    });

    // Verifies a fresh pill (no existing pill found) subscribes to pill-close and loads the picker,
    // without attempting to restore any stored state.
    it('should load data sources on a fresh pill with no stored state', () => {
      mockOpenItemsService.getItemIndexByProp.and.returnValue(-1);
      fixture.detectChanges();
      expect(mockFseService.getDataSources).toHaveBeenCalledWith(true, false);
    });

    // Verifies an existing pill with stored session data restores it instead of re-loading fresh,
    // and CF-005 still wires the pill-close subscription on this branch.
    it('should restore stored state when an existing pill has session data', () => {
      const stored: FileStructureExplorerState = {
        includeModules: false,
        includeDictionaries: true,
        title: 'Restored',
        // `fixture.detectChanges()` below renders the real `<cm-fse-structure-table>`, whose
        // `isHidden()` calls `row.Path.startsWith(...)` (fse-structure-table.component.ts:94) — a
        // row with no `Path` throws there, so the mock needs one even though this test never
        // asserts on it directly.
        rows: [{ ReporTrackObjectName: 'R', Path: '/0' } as any],
        history: ['CSQL.R'],
        historyTitles: ['Restored'],
        historyCursor: 0,
        collapsedPaths: ['/0'],
      } as any;
      // `getStoredData()` also reads `<key>Tabs` / `<key>More` for the Map-valued fields
      // (`opencomponent.ts:109,115`) — a blanket `.and.returnValue(...)` returns the SAME stringified
      // state for those suffixed keys too, and `new Map(JSON.parse(...))` then throws on a
      // non-iterable object. Only the exact base key should resolve to the stored state.
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key.endsWith('Tabs') || key.endsWith('More') ? null : JSON.stringify(stored)
      );
      mockOpenItemsService.getItemIndexByProp.and.returnValue(1);

      fixture.detectChanges();

      expect(component.includeModules()).toBeFalse();
      expect(component.includeDictionaries()).toBeTrue();
      expect(component.structureTitle()).toBe('Restored');
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'R', Path: '/0' } as any]);
      expect(component.collapsedPaths()).toEqual(['/0']);
      // Restoring re-fetches the picker options rather than reusing stored ones.
      expect(mockFseService.getDataSources).toHaveBeenCalledWith(false, true);
    });

    // Verifies restoreState re-seats the picker's selected value once the option list re-arrives,
    // matching it by DisplayName.
    it('should re-seat the selected data source after restoring, matched by DisplayName', () => {
      const stored: FileStructureExplorerState = {
        selectedDisplayName: 'Foo',
        history: [],
        historyTitles: [],
        historyCursor: -1,
      } as any;
      // See the note in the previous test — only the exact base key resolves to the stored state.
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key.endsWith('Tabs') || key.endsWith('More') ? null : JSON.stringify(stored)
      );
      mockOpenItemsService.getItemIndexByProp.and.returnValue(1);
      mockFseService.getDataSources.and.returnValue(
        of([{ OID: 7, DisplayName: 'Foo', ClassName: 'CSQL.Foo' } as any])
      );

      fixture.detectChanges();

      expect(component.selectedDataSource).toEqual({ OID: 7, Name: 'Foo', Code: null } as any);
    });

    // A class reached only through a pointer link is not in the root picker list, so matching by
    // DisplayName misses and the picker would render blank. The display-only OID `-1` sentinel keeps
    // the drilled-down name visible instead.
    it('should fall back to the display-only sentinel when no data source matches the stored display name', () => {
      const stored: FileStructureExplorerState = {
        selectedDisplayName: 'Accommodation Type',
        history: [],
        historyTitles: [],
        historyCursor: -1,
      } as any;
      // See the note above — only the exact base key resolves to the stored state.
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key.endsWith('Tabs') || key.endsWith('More') ? null : JSON.stringify(stored)
      );
      mockOpenItemsService.getItemIndexByProp.and.returnValue(1);
      mockFseService.getDataSources.and.returnValue(of([{ OID: 7, DisplayName: 'Foo', ClassName: 'CSQL.Foo' } as any]));

      fixture.detectChanges();

      expect(component.selectedDataSource).toEqual({
        OID: -1,
        Name: 'Accommodation Type',
        Code: null,
      } as any);
    });

    // The sentinel is display-only: unlike the matched path it must NOT re-derive selectionOwner,
    // which is meaningful only for a real root-list pick.
    it('should not re-derive selectionOwner when falling back to the sentinel', () => {
      const stored: FileStructureExplorerState = {
        selectedDisplayName: 'Accommodation Type',
        history: [],
        historyTitles: [],
        historyCursor: -1,
      } as any;
      (sessionStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key.endsWith('Tabs') || key.endsWith('More') ? null : JSON.stringify(stored)
      );
      mockOpenItemsService.getItemIndexByProp.and.returnValue(1);
      mockFseService.getDataSources.and.returnValue(of([{ OID: 7, DisplayName: 'Foo', ClassName: 'CSQL.Foo' } as any]));
      const determineSpy = spyOn(component as any, 'determineSelectionOwner').and.callThrough();

      fixture.detectChanges();

      expect(determineSpy).not.toHaveBeenCalled();
    });
  });

  describe('restoreState()', () => {
    it('should apply defaults when state values are undefined', () => {
      mockFseService.getDataSources.and.returnValue(of([]));
      (component as any).restoreState({});
      expect(component.includeModules()).toBeTrue();
      expect(component.includeDictionaries()).toBeFalse();
      expect(component.structureTitle()).toBe('');
      expect(component.rows()).toEqual([]);
      expect(component.collapsedPaths()).toEqual([]);
    }); 

    it('should assign selectionOwner when restored item matches', () => {
      mockFseService.getDataSources.and.returnValue(
        of([{ OID: 1, DisplayName: 'Foo', ClassName: 'CSQL.Foo' }] as any)
      );

      (component as any).restoreState({
        selectedDisplayName: 'Foo'
      } as any);

      expect(component.selectedDataSource).toEqual({
        OID: 1,
        Name: 'Foo',
        Code: null
      } as any);
    });

    it('should skip re-seating the selection when selectedDisplayName is not provided', () => {
      mockFseService.getDataSources.and.returnValue(of([
        { OID: 1, DisplayName: 'Foo', ClassName: 'CSQL.Foo' }
      ] as any));

      (component as any).restoreState({
        includeModules: true,
        includeDictionaries: false
      } as any);

      expect(component.selectedDataSource).toBeNull();
    });

    it('should not attempt to restore a selection when selectedDisplayName is not provided', () => {
      mockFseService.getDataSources.and.returnValue(of([
        {
          OID: 1,
          DisplayName: 'Foo',
          ClassName: 'CSQL.Foo'
        } as any
      ]));

      (component as any).restoreState({
        includeModules: true,
        includeDictionaries: false
      } as any);

      expect(component.selectedDataSource).toBeNull();
    });

    it('should not attempt to restore a selection when selectedDisplayName is not provided', () => {
      mockFseService.getDataSources.and.returnValue(of([]));

      (component as any).restoreState({} as any);

        expect(component.selectedDataSource).toBeNull();
    });

    // An empty list is just the extreme case of "no match", so it takes the same sentinel fallback
    // rather than leaving the picker blank.
    it('should fall back to the sentinel when the datasource list is empty', () => {
      mockFseService.getDataSources.and.returnValue(of([]));

      (component as any).restoreState({
        selectedDisplayName: 'Foo'
      } as any);

      expect(component.selectedDataSource).toEqual({ OID: -1, Name: 'Foo', Code: null } as any);
    });

    it('should not restore a selection when selectedDisplayName is undefined', () => {
      mockFseService.getDataSources.and.returnValue(
        of([
          {
            OID: 1,
            DisplayName: 'Foo',
            ClassName: 'CSQL.Foo'
          } as any
        ])
      );

      (component as any).restoreState({} as any);

      expect(component.selectedDataSource).toBeNull();
    });
  });

  describe('ngOnDestroy()', () => {
    // Verifies the component saves its state to session storage on destroy.
    it('should save state to session storage on destroy', () => {
      fixture.detectChanges();
      component.ngOnDestroy();
      expect(sessionStorage.setItem).toHaveBeenCalled();
    });
  });

  describe('loadDataSources()', () => {
    // Verifies loadDataSources never raises isLoading — legacy shows no wait state for the picker.
    it('should not toggle isLoading while fetching data sources', () => {
      let sawLoadingTrue = false;
      const spy = jasmine.createSpy().and.callFake(() => {
        if (component.isLoading()) {
          sawLoadingTrue = true;
        }
        return of([]);
      });
      mockFseService.getDataSources = spy;
      component.loadDataSources();
      expect(sawLoadingTrue).toBeFalse();
    });

    // Verifies the fetched items populate both the raw dataSources list and the wrapped picker data.
    it('should populate dataSources and pickerData from the fetched items', () => {
      const items = [{ OID: 1, DisplayName: 'Foo', ClassName: 'CSQL.Foo' } as any];
      mockFseService.getDataSources.and.returnValue(of(items));
      mockFseService.toDictLookupResults.and.returnValue({ Results: { Results: items, ColumnHeaders: [] } } as any);

      component.loadDataSources();

      expect(component.dataSources()).toEqual(items);
      expect(mockFseService.toDictLookupResults).toHaveBeenCalledWith(items);
    });
  });

  describe('onIncludeModulesChange()', () => {
    // Selects a record through the real flow (`onDataSourceChanged`) so `selectionOwner` is captured
    // exactly as it would be in the app, rather than poking `selectedDataSource` directly and
    // bypassing that capture.
    const selectRecord = () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.Foo', Title: 'Foo' })));
      component.selectedDataSource = { OID: 1, Name: 'Foo' } as any;
      component.onDataSourceChanged();
    };

    // Verifies a Modules checkbox change updates the signal and re-fetches the picker OPTIONS.
    it('should update includeModules and re-fetch picker options', () => {
      component.onIncludeModulesChange(true);
      expect(component.includeModules()).toBeTrue();
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });

    // Reproduces the reported bug: a record selected while Modules was checked and Dictionaries was
    // unchecked must survive Dictionaries being repeatedly checked and unchecked, as long as Modules
    // stays checked — Modules is the box that actually covered the selection at pick time, and that
    // ownership never changes just because the OID happens to also appear in a Dictionaries-only list.
    it('should NOT clear a Module-sourced selection through repeated Dictionaries toggling while Modules stays checked', () => {
      component.includeModules.set(true);
      component.includeDictionaries.set(false);
      selectRecord();

      component.onIncludeDictionariesChange(true);
      component.onIncludeDictionariesChange(false);
      component.onIncludeDictionariesChange(true);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);
      expect(component.structureTitle()).toBe('Foo');
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies unchecking Modules is a no-op when Dictionaries — checked LAST, so it owns the tie —
    // stays checked. Modules was checked first (a `.set()`, simulating its default-checked state),
    // then Dictionaries was explicitly checked via the real handler, making it `lastChecked`.
    it('should NOT clear the selection or listing when unchecking Modules while Dictionaries (checked last) stays checked', () => {
      component.includeModules.set(true);
      component.onIncludeDictionariesChange(true);
      selectRecord();

      component.onIncludeModulesChange(false);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);
      expect(component.structureTitle()).toBe('Foo');
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies unchecking Modules clears the selection/listing (no loader) when Modules was the ONLY
    // box checked at pick time — nothing covers the selection any more. The selection resets to the
    // `{ OID: 0, Name: '' }` sentinel, not `null` — `DictionaryLocalComponent.writeValue()` no-ops on
    // a falsy value, so a bare `null` would clear this component's rows but leave the picker's
    // displayed text behind.
    it('should clear the selection and listing (no loader) when Modules was the only box covering it', () => {
      component.includeModules.set(true);
      component.includeDictionaries.set(false);
      selectRecord();
      component.errorMessage.set('Boom');

      component.onIncludeModulesChange(false);

      expect(component.selectedDataSource).toEqual({ OID: 0, Name: '', Code: null } as any);
      expect(component.rows()).toEqual([]);
      expect(component.structureTitle()).toBe('');
      expect(component.errorMessage()).toBe('');
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies checking Modules never clears anything.
    it('should not clear the selection or listing when checking Modules', () => {
      component.includeModules.set(false);
      component.onIncludeDictionariesChange(true);
      selectRecord();

      component.onIncludeModulesChange(true);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);
    });

    // Verifies a checkbox change with no prior selection is a no-op on the reconciliation step.
    it('should do nothing on reconciliation when there is no current selection', () => {
      component.onIncludeModulesChange(true);
      expect(component.rows()).toEqual([]);
    });

    // Verifies the boolean-event branch of readCheckboxValue.
    it('should accept a plain boolean event', () => {
      component.onIncludeModulesChange(false);
      expect(component.includeModules()).toBeFalse();
    });

    // Verifies the CustomEvent-with-boolean-detail branch of readCheckboxValue.
    it('should accept a CustomEvent with a boolean detail', () => {
      component.onIncludeModulesChange(new CustomEvent('symplvalue', { detail: true }));
      expect(component.includeModules()).toBeTrue();
    });

    // Verifies the CustomEvent-with-string-detail branch of readCheckboxValue ('true'/'false' strings).
    it('should accept a CustomEvent with a string detail', () => {
      component.onIncludeModulesChange(new CustomEvent('symplvalue', { detail: 'true' }));
      expect(component.includeModules()).toBeTrue();

      component.onIncludeModulesChange(new CustomEvent('symplvalue', { detail: 'false' }));
      expect(component.includeModules()).toBeFalse();
    });

    // Verifies the plain-Event fallback branch of readCheckboxValue, reading target.checked.
    it('should fall back to reading target.checked from a plain Event', () => {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = true;
      const event = new Event('change');
      Object.defineProperty(event, 'target', { value: input });

      component.onIncludeModulesChange(event);

      expect(component.includeModules()).toBeTrue();
    });

    it('should return false when a plain Event has no target', () => {
      component.onIncludeModulesChange(new Event('change'));
      expect(component.includeModules()).toBeFalse();
    });

  });

  describe('onIncludeDictionariesChange()', () => {
    // Same helper as the Modules describe block, so the ownership snapshot is captured for real.
    const selectRecord = () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.Foo', Title: 'Foo' })));
      component.selectedDataSource = { OID: 1, Name: 'Foo' } as any;
      component.onDataSourceChanged();
    };

    // Verifies a Dictionaries checkbox change updates its own signal and re-fetches picker OPTIONS.
    it('should update includeDictionaries and re-fetch picker options', () => {
      component.onIncludeDictionariesChange(true);
      expect(component.includeDictionaries()).toBeTrue();
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });

    // Reproduces the other direction of the reported bug: a record selected while Dictionaries was
    // checked and Modules was unchecked must survive Modules being repeatedly checked/unchecked, as
    // long as Dictionaries stays checked.
    it('should NOT clear a Dictionaries-sourced selection through repeated Modules toggling while Dictionaries stays checked', () => {
      component.includeModules.set(false);
      component.includeDictionaries.set(true);
      selectRecord();

      component.onIncludeModulesChange(true);
      component.onIncludeModulesChange(false);
      component.onIncludeModulesChange(true);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);
      expect(component.structureTitle()).toBe('Foo');
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies unchecking Dictionaries is a no-op when Modules — checked LAST, so it owns the tie —
    // stays checked.
    it('should NOT clear the selection or listing when unchecking Dictionaries while Modules (checked last) stays checked', () => {
      component.includeDictionaries.set(true);
      component.onIncludeModulesChange(true);
      selectRecord();

      component.onIncludeDictionariesChange(false);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);
      expect(component.structureTitle()).toBe('Foo');
      expect(component.isLoading()).toBeFalse();
    });

    // Reproduces the exact reported bug: BOTH boxes checked at pick time, with Dictionaries checked
    // LAST (e.g. Modules was already checked from load, then the user also checked Dictionaries
    // before opening the modal) — Dictionaries owns the selection via the tie-break, so unchecking
    // Dictionaries must clear, while unchecking Modules (never the owner here) must NOT.
    it('should clear only on unchecking Dictionaries — the box checked last — when both were checked at pick time', () => {
      component.includeModules.set(true);
      component.onIncludeDictionariesChange(true);
      selectRecord();

      component.onIncludeModulesChange(false);
      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);

      component.onIncludeModulesChange(true);
      component.onIncludeDictionariesChange(false);

      expect(component.selectedDataSource).toEqual({ OID: 0, Name: '', Code: null } as any);
      expect(component.rows()).toEqual([]);
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies unchecking Dictionaries clears the selection/listing (no loader) when Dictionaries
    // was the ONLY box checked at pick time.
    it('should clear the selection and listing (no loader) when Dictionaries was the only box covering it', () => {
      component.includeModules.set(false);
      component.includeDictionaries.set(true);
      selectRecord();
      component.errorMessage.set('Boom');

      component.onIncludeDictionariesChange(false);

      expect(component.selectedDataSource).toEqual({ OID: 0, Name: '', Code: null } as any);
      expect(component.rows()).toEqual([]);
      expect(component.structureTitle()).toBe('');
      expect(component.errorMessage()).toBe('');
      expect(component.isLoading()).toBeFalse();
    });

    // Verifies checking Dictionaries never clears anything.
    it('should not clear the selection or listing when checking Dictionaries', () => {
      component.includeModules.set(true);
      component.includeDictionaries.set(false);
      selectRecord();

      component.onIncludeDictionariesChange(true);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo', SqlObjectName: 'CSQL.Foo' } as any]);
    });

    // Verifies the boolean-event branch of readCheckboxValue.
    it('should accept a plain boolean event', () => {
      component.onIncludeDictionariesChange(false);
      expect(component.includeDictionaries()).toBeFalse();
    });

    // Verifies the CustomEvent-with-boolean-detail branch of readCheckboxValue.
    it('should accept a CustomEvent with a boolean detail', () => {
      component.onIncludeDictionariesChange(new CustomEvent('symplvalue', { detail: true }));
      expect(component.includeDictionaries()).toBeTrue();
    });

    // Verifies the CustomEvent-with-string-detail branch of readCheckboxValue ('true'/'false' strings).
    it('should accept a CustomEvent with a string detail', () => {
      component.onIncludeDictionariesChange(new CustomEvent('symplvalue', { detail: 'true' }));
      expect(component.includeDictionaries()).toBeTrue();

      component.onIncludeDictionariesChange(new CustomEvent('symplvalue', { detail: 'false' }));
      expect(component.includeDictionaries()).toBeFalse();
    });

    // Verifies the plain-Event fallback branch of readCheckboxValue, reading target.checked.
    it('should fall back to reading target.checked from a plain Event', () => {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = true;
      const event = new Event('change');
      Object.defineProperty(event, 'target', { value: input });

      component.onIncludeDictionariesChange(event);

      expect(component.includeDictionaries()).toBeTrue();
    });

    it('should fall back to reading target.checked from a plain Event', () => {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = true;

      const event = new Event('change');
      Object.defineProperty(event, 'target', { value: input });

      component.onIncludeDictionariesChange(event);
      expect(component.includeDictionaries()).toBeTrue();
    });

    it('should return false when a plain Event has no target', () => {
      component.onIncludeDictionariesChange(new Event('change'));
      expect(component.includeDictionaries()).toBeFalse();
      });

    });

    describe('clearSelectionIfUncovered()', () => {
      it('should return immediately when no selection exists', () => {
        component['selectedDataSource'] = null;

        expect(() =>
          (component as any).clearSelectionIfUncovered()
        ).not.toThrow();
      });

      it('should clear when selectionOwner is null', () => {
        component.selectedDataSource = {
          OID: 1,
          Name: 'Foo'
        } as any;

        component['selectionOwner'] = null;
        (component as any).clearSelectionIfUncovered();

        expect(component.selectedDataSource).toEqual({
            OID: 0,
            Name: '',
            Code: null
          } as any);
        });

        it('should not clear the selection when modules owner is still covered', () => {
          component.selectedDataSource = {
            OID: 1,
            Name: 'Foo'
          } as any;

          component['selectionOwner'] = 'modules';
          component.includeModules.set(true);

          (component as any).clearSelectionIfUncovered();
          expect(component.selectedDataSource).toEqual({
            OID: 1,
            Name: 'Foo'
          } as any);
        });

    it('should not clear the selection when dictionaries owner is still covered', () => {
      component.selectedDataSource = {
        OID: 1,
        Name: 'Foo'
      } as any;
      component['selectionOwner'] = 'dictionaries';
      component.includeDictionaries.set(true);
      (component as any).clearSelectionIfUncovered();
      expect(component.selectedDataSource).toEqual({
        OID: 1,
        Name: 'Foo'
      } as any);
    });
  });

  describe('onDataSourceChanged()', () => {
    // Verifies that when OID is -1 (pointer navigation sentinel), onDataSourceChanged does nothing —
    // no clear, no load. The grid stays as-is, and the picker input just updates to display the name.
    it('should skip processing entirely when OID is -1 (pointer navigation sentinel)', () => {
      component.selectedDataSource = { OID: -1, Name: 'Encounter', Code: null } as any;
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      component.structureTitle.set('Existing Title');

      component.onDataSourceChanged();

      // Grid unchanged, no structure fetch, no clear.
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo' } as any]);
      expect(component.structureTitle()).toBe('Existing Title');
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
    });

    // Verifies selecting a picker item with no OID (blank/cleared) clears the listing rather than
    // attempting a fetch.
    it('should clear the listing when the selection has no OID', () => {
      component.selectedDataSource = { OID: 0, Name: '', Code: null } as any;
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);

      component.onDataSourceChanged();

      expect(component.rows()).toEqual([]);
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
    });

    // Verifies a real picker selection resolves ClassName from the selected DictTermItem's own
    // ClassName field first, and opens the structure with history pushed (true).
    it('should open the selected class using the ClassName carried on the selection', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure()));
      component.selectedDataSource = { OID: 3, Name: 'Foo', ClassName: 'CSQL.FromSelection' } as any;

      component.onDataSourceChanged();

      expect(mockFseService.getStructure).toHaveBeenCalledWith(3, 'CSQL.FromSelection');
    });

    // Verifies ClassName falls back to the in-memory dataSources list match when the selection itself
    // doesn't carry one.
    it('should fall back to the in-memory dataSources match for ClassName', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure()));
      component.dataSources.set([{ OID: 3, DisplayName: 'Foo', ClassName: 'CSQL.FromList' } as any]);
      component.selectedDataSource = { OID: 3, Name: 'Foo' } as any;

      component.onDataSourceChanged();

      expect(mockFseService.getStructure).toHaveBeenCalledWith(3, 'CSQL.FromList');
    });

    // Verifies ClassName falls back to the display Name as a last resort when neither the selection
    // nor the in-memory list carries one.
    it('should fall back to the display name when no ClassName is available anywhere', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure()));
      component.selectedDataSource = { OID: 3, Name: 'FooName' } as any;

      component.onDataSourceChanged();

      expect(mockFseService.getStructure).toHaveBeenCalledWith(3, 'FooName');
    });

    // Verifies a fresh picker selection resets history/cursor BEFORE opening — so the new chain
    // starts with canGoBack() false rather than continuing a stale chain from a previous selection.
    it('should reset history before opening so canGoBack starts false on a new selection', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.Old', Title: 'Old' })));
      component.onPointerSelected('CSQL.Old');
      expect(component.canGoBack()).toBeFalse();
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.Old2', Title: 'Old2' })));
      component.onPointerSelected('CSQL.Old2');
      expect(component.canGoBack()).toBeTrue();

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.New', Title: 'New' })));
      component.selectedDataSource = { OID: 9, Name: 'New', ClassName: 'CSQL.New' } as any;
      component.onDataSourceChanged();

      expect(component.canGoBack()).toBeFalse();
    });
  });

  describe('openClass()', () => {
    it('should push history when pushHistory is true', () => {
      mockFseService.getStructure.and.returnValue(
        of(
          mockStructure({
            ClassName: 'CSQL.Test',
            Title: 'Test Title',
          })
        )
      );
      (component as any).openClass(
        0,
        'CSQL.Test',
        true
      );
      expect((component as any).history()).toEqual([
        'CSQL.Test',
      ]);
      expect((component as any).historyTitles()).toEqual([
        'Test Title',
      ]);
      expect((component as any).cursor()).toBe(0);
    });

    it('should not change history when pushHistory is false', () => {
      mockFseService.getStructure.and.returnValue(
        of(
          mockStructure({
            ClassName: 'CSQL.Test',
            Title: 'Test Title',
          })
          )  
        );

      (component as any).history.set(['Existing']);
      (component as any).historyTitles.set(['Existing Title']);
      (component as any).cursor.set(0);

      (component as any).openClass(
        0,
        'CSQL.Test',
        false
      );
      expect((component as any).history()).toEqual([
        'Existing',
      ]);
      expect((component as any).historyTitles()).toEqual([
        'Existing Title',
      ]);
      expect((component as any).cursor()).toBe(0);
    });
  });

  describe('onPointerSelected()', () => {
    // Verifies a pointer drill-down opens the target class with oid 0 and pushes history.
    it('should open the target class with oid 0', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure()));
      component.onPointerSelected('CSQL.Target');
      expect(mockFseService.getStructure).toHaveBeenCalledWith(0, 'CSQL.Target');
    });

    // Verifies a falsy class name is a no-op (early-return guard).
    it('should do nothing for a falsy class name', () => {
      component.onPointerSelected('');
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
    });

    // Verifies the picker input field updates to show the current class Title when navigating via
    // pointer links, matching legacy WinForms behavior. Uses OID -1 as a sentinel to prevent the
    // dictionary control from treating it as a real picker selection.
    it('should update the picker input field to show the new class Title after pointer navigation', () => {
      // Start with a picker selection ("Blood Bank").
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'BBBloodBank', Title: 'Blood Bank' })));
      component.selectedDataSource = { OID: 5, Name: 'Blood Bank', ClassName: 'BBBloodBank' } as any;
      component.onDataSourceChanged();
      expect(component.selectedDataSource.Name).toBe('Blood Bank');
      expect(component.selectedDataSource.OID).toBe(5);

      // Click a pointer link to "Encounter" — the picker updates to "Encounter" with OID -1.
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CMEncounter', Title: 'Encounter' })));
      component.onPointerSelected('CMEncounter');
      expect(component.selectedDataSource.Name).toBe('Encounter');
      expect(component.selectedDataSource.OID).toBe(-1);
      expect(component.structureTitle()).toBe('Encounter');

      // Drill deeper to "Accommodation Type" — picker shows "Accommodation Type" with OID -1.
      mockFseService.getStructure.and.returnValue(
        of(mockStructure({ ClassName: 'CMAccommodationType', Title: 'Accommodation Type' }))
      );
      component.onPointerSelected('CMAccommodationType');
      expect(component.selectedDataSource.Name).toBe('Accommodation Type');
      expect(component.selectedDataSource.OID).toBe(-1);
      expect(component.structureTitle()).toBe('Accommodation Type');
    });

    // Verifies that pointer navigation updates the picker field and preserves the grid — the reported
    // bug fix where clicking "Encounter" should show "Encounter" in the picker without clearing rows.
    it('should update the picker field during pointer navigation while preserving the grid', () => {
      // Start with "Blood Bank" selected from picker.
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'BBBloodBank', Title: 'Blood Bank', Rows: [{ ReporTrackObjectName: 'Bank Field' } as any] })));
      component.selectedDataSource = { OID: 5, Name: 'Blood Bank' } as any;
      component.onDataSourceChanged();
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Bank Field' } as any]);

      // Click "Encounter..." pointer link — picker updates to "Encounter", grid stays.
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CMEncounter', Title: 'Encounter', Rows: [{ ReporTrackObjectName: 'Encounter Field' } as any] })));
      component.onPointerSelected('CMEncounter');

      expect(component.selectedDataSource.OID).toBe(-1);
      expect(component.selectedDataSource.Name).toBe('Encounter');
      expect(component.structureTitle()).toBe('Encounter');
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Encounter Field' } as any]);
    });

    // Verifies that after pointer navigation (OID -1), selecting a NEW item from the picker works
    // correctly — the new selection has a positive OID and loads its structure.
    it('should allow selecting a new data source from the picker after pointer navigation', () => {
      // Navigate via pointer to "Encounter" (OID -1).
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CMEncounter', Title: 'Encounter' })));
      component.selectedDataSource = { OID: 5, Name: 'Blood Bank' } as any;
      component.onDataSourceChanged();
      component.onPointerSelected('CMEncounter');
      expect(component.selectedDataSource.OID).toBe(-1);

      // Select a NEW item from the picker ("Module XYZ" with OID 10) — should load its structure.
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'ModuleXYZ', Title: 'Module XYZ' })));
      component.selectedDataSource = { OID: 10, Name: 'Module XYZ', ClassName: 'ModuleXYZ' } as any;
      component.onDataSourceChanged();

      expect(mockFseService.getStructure).toHaveBeenCalledWith(10, 'ModuleXYZ');
      expect(component.structureTitle()).toBe('Module XYZ');
      expect(component.rows().length).toBeGreaterThan(0);
    });

    it('should clear rows and title when structure returns an error message', () => {
      mockFseService.getStructure.and.returnValue(
        of(
          mockStructure({
            ErrorMessage: 'Boom',
            Title: 'Bad Title',
            Rows: [{ ReporTrackObjectName: 'Foo' } as any],
          })
        )
      );

      component.onPointerSelected('CSQL.Test');
      expect(component.errorMessage()).toBe('Boom');
      expect(component.structureTitle()).toBe('');
      expect(component.rows()).toEqual([]);
    });

    it('should clear title and rows when the structure call returns an error', () => {
      mockFseService.getStructure.and.returnValue(
        of(
          mockStructure({
            ErrorMessage: 'Boom',
            Title: 'Bad Title',
            Rows: [{ ReporTrackObjectName: 'Foo' } as any],
          })
        )
      );

      component.onPointerSelected('CSQL.Test');
      expect(component.errorMessage()).toBe('Boom');
      expect(component.structureTitle()).toBe('');
      expect(component.rows()).toEqual([]);
    });

    it('should clear rows and title when structure returns an error message', () => {
      mockFseService.getStructure.and.returnValue(
        of(
          mockStructure({
            ErrorMessage: 'Boom',
            Title: 'Bad Title',
            Rows: [{ ReporTrackObjectName: 'Foo' } as any],
          })
        )
      );
      component.onPointerSelected('CSQL.Test');
      expect(component.errorMessage()).toBe('Boom');
      expect(component.structureTitle()).toBe('');
      expect(component.rows()).toEqual([]);
    });
  });

  describe('back()', () => {
    // Verifies back() is a no-op when canGoBack is false (early-return guard).
    it('should do nothing when canGoBack is false', () => {
      component.back();
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
    });

    // Verifies back() moves the cursor to the previous history entry and reloads it WITHOUT pushing
    // a new history entry (mirrors legacy tbtnBack's openOID=False).
    it('should move the cursor back one step and reload without pushing history', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'A' })));
      component.onPointerSelected('CSQL.A');
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.B', Title: 'B' })));
      component.onPointerSelected('CSQL.B');

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'A' })));
      component.back();

      expect(mockFseService.getStructure).toHaveBeenCalledWith(0, 'CSQL.A');
      expect(component.canGoBack()).toBeFalse();
    });

    // Verifies that back() also updates the picker field to show the previous class Title.
    it('should update the picker field when navigating back through history', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'Class A' })));
      component.selectedDataSource = { OID: 1, Name: 'Class A' } as any;
      component.onDataSourceChanged();

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.B', Title: 'Class B' })));
      component.onPointerSelected('CSQL.B');
      expect(component.selectedDataSource.Name).toBe('Class B');
      expect(component.selectedDataSource.OID).toBe(-1);

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'Class A' })));
      component.back();
      expect(component.selectedDataSource.Name).toBe('Class A');
      expect(component.selectedDataSource.OID).toBe(-1);
    });
  });

  describe('onCollapsedChanged()', () => {
    // Verifies the collapsed-paths signal updates and the state is persisted to session storage.
    // `saveDataToSessionStorage()` no-ops until `footerItemIndex` is set, which happens in
    // `ngOnInit()` (via `getOrInitializePill`) — so `detectChanges()` has to run first.
    it('should update collapsedPaths and persist to session storage', () => {
      fixture.detectChanges();
      component.onCollapsedChanged(['/0']);
      expect(component.collapsedPaths()).toEqual(['/0']);
      expect(sessionStorage.setItem).toHaveBeenCalled();
    });
  });

  describe('download()', () => {
    let exportSpy: jasmine.Spy;

    beforeEach(() => {
      exportSpy = spyOn(Utilities, 'exportTextDelimitedFile').and.returnValue(Promise.resolve({ success: true }));
    });

    // Verifies download() is a no-op when canDownload is false (no rows).
    it('should do nothing when there are no rows', () => {
      component.download();
      expect(exportSpy).not.toHaveBeenCalled();
    });

    // Verifies the download uses the current listing title (not the picker selection) for the file
    // name, and strips spaces + appends .HTM.
    it('should name the file from the structure title with spaces stripped and a .HTM extension', () => {
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      component.structureTitle.set('My Title');
      component.selectedDataSource = { OID: 1, Name: 'Picker Name', Code: null } as any;

      component.download();

      expect(exportSpy).toHaveBeenCalledWith(jasmine.any(String), 'MyTitle.HTM');
    });

    // Verifies the file name falls back to the picker selection's Name when there is no structure
    // title (e.g. an error state that still had rows momentarily, or a stale title).
    it('should fall back to the selected data source name when there is no structure title', () => {
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      component.structureTitle.set('');
      component.selectedDataSource = { OID: 1, Name: 'Picker Name', Code: null } as any;

      component.download();

      expect(exportSpy).toHaveBeenCalledWith(jasmine.any(String), 'PickerName.HTM');
    });

    // Verifies the final fallback file name when neither a title nor a selection is available.
    it('should fall back to the default file name when neither a title nor a selection exists', () => {
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      component.structureTitle.set('');
      component.selectedDataSource = null;

      component.download();

      expect(exportSpy).toHaveBeenCalledWith(jasmine.any(String), 'FileStructure.HTM');
    });

    it('should escape HTML special characters in generated html', () => {
      component.rows.set([
        {
          ReporTrackObjectName: '<Foo>',
          SqlObjectName: '&Bar'
        } as any
      ]);
      const html = (component as any).buildDownloadHtml();
      expect(html).toContain('&lt;');
    });

    it('should export html when rows are present', () => {
      component.rows.set([
        {
          ReporTrackObjectName: 'Foo',
          SqlObjectName: 'CSQL.Foo',
        } as any,
      ]);
      component.structureTitle.set('Test');
      component.download();
      expect(exportSpy).toHaveBeenCalled();
    });

    it('should call exportTextDelimitedFile when rows are available', () => {
      component.rows.set([
        {
          ReporTrackObjectName: 'Foo',
          SqlObjectName: 'CSQL.Foo',
        } as any,
      ]);
      component.structureTitle.set('Test');
      component.download();
      expect(exportSpy).toHaveBeenCalled();
    });
    
    it('should build html content before exporting', () => {
      component.rows.set([
        {
          ReporTrackObjectName: 'Foo',
          SqlObjectName: 'CSQL.Foo',
          IndentLevel: 0,
          IsPointer: false,
          IsClass: false,
        } as any,
    ]);

      component.structureTitle.set('Test');
      const html = (component as any).buildDownloadHtml();
      expect(html).toContain('Foo');
      expect(html).toContain('CSQL.Foo');
    });
    
    it('should use structureTitle before selectedDataSource name', () => {
      component.rows.set([
        { ReporTrackObjectName: 'Foo' } as any,
      ]);
      component.structureTitle.set('StructureTitle');
      component.selectedDataSource = {
        OID: 1,
        Name: 'PickerName',
      } as any;
      component.download();
      expect(exportSpy).toHaveBeenCalledWith(
        jasmine.any(String),
        'StructureTitle.HTM'
      );
    });

    it('should use selectedDataSource name when structureTitle is empty', () => {
      component.rows.set([
        { ReporTrackObjectName: 'Foo' } as any,
      ]);
      component.structureTitle.set('');
      component.selectedDataSource = {
        OID: 1,
        Name: 'PickerName',
      } as any;
      component.download();
      expect(exportSpy).toHaveBeenCalledWith(
        jasmine.any(String),
        'PickerName.HTM'
      );
    });

    it('should use FileStructure when both title and selection are missing', () => {
      component.rows.set([
        { ReporTrackObjectName: 'Foo' } as any,
      ]);
      component.structureTitle.set('');
      component.selectedDataSource = null;
      component.download();
      expect(exportSpy).toHaveBeenCalledWith(
        jasmine.any(String),
        'FileStructure.HTM'
      );
    });
  });

  describe('close()', () => {
    // Verifies close() purges the pill and navigates to the return route — the same path the pill
    // "X" takes.
    it('should purge the pill and navigate to the return route', () => {
      fixture.detectChanges();
      component.close();
      expect(mockOpenItemsService.removeItem).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });
  });

  describe('loadHelpDocument()', () => {
    // Verifies the (currently empty) help topic constant is passed straight through — a falsy topic
    // makes HelpService open the help index rather than a 404'ing deep link.
    it('should delegate to HelpService with the configured (empty) topic', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('retry()', () => {
    // Verifies retry() re-opens the last history entry without pushing a new one, when history exists.
    it('should re-open the current history entry without pushing when history exists', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'A' })));
      component.onPointerSelected('CSQL.A');

      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'A' })));
      component.retry();

      expect(mockFseService.getStructure).toHaveBeenCalledWith(0, 'CSQL.A');
    });

    // Verifies retry() falls back to reloading the picker's data sources when there is no history
    // entry to retry (e.g. the picker fetch itself failed before any class was ever opened).
    it('should reload the data sources when there is no history to retry', () => {
      component.retry();
      // Called once from the fallback path (no ngOnInit call in this spec since fixture.detectChanges
      // was not invoked before this assertion).
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });

    it('should reload data sources when current history entry is empty', () => {
      component['history'].set(['']);
      component['cursor'].set(0);
      component.retry();
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });

    it('should reload data sources when history item is empty string', () => {
      component['history'].set(['']);
      component['cursor'].set(0);
      component.retry();
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });
  });

  describe('getDataToStore()', () => {
    // Verifies the full pill-persistence payload shape, including the parallel historyTitles array
    // this redesign introduced for the Back control's label.
    it('should serialize the full state including historyTitles', () => {
      mockFseService.getStructure.and.returnValue(of(mockStructure({ ClassName: 'CSQL.A', Title: 'Title A' })));
      component.onPointerSelected('CSQL.A');
      component.selectedDataSource = { OID: 1, Name: 'Picker', Code: null } as any;

      const stored = component['getDataToStore']();

      expect(stored.history).toEqual(['CSQL.A']);
      expect(stored.historyTitles).toEqual(['Title A']);
      expect(stored.historyCursor).toBe(0);
      expect(stored.selectedClassName).toBe('CSQL.A');
      expect(stored.selectedDisplayName).toBe('Picker');
      expect(stored.title).toBe('Title A');
    });
  });
});
