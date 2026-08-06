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
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { HelpService } from 'src/cm-help/service/help.service';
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

    // Verifies a restore where no data source matches the stored display name leaves the selection
    // untouched (null guard on the `.find()` result).
    it('should leave the selection unset when no data source matches the stored display name', () => {
      const stored: FileStructureExplorerState = {
        selectedDisplayName: 'Missing',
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

    // Verifies the default call (no arg, e.g. the Dictionaries path) never reconciles the selection —
    // getStructure is never invoked even when a selection exists.
    it('should not reconcile the selection when called with no argument', () => {
      component.selectedDataSource = { OID: 1, Name: 'Foo' } as any;
      mockFseService.getDataSources.and.returnValue(of([{ OID: 1, DisplayName: 'Foo', ClassName: 'CSQL.Foo' } as any]));

      component.loadDataSources();

      expect(mockFseService.getStructure).not.toHaveBeenCalled();
    });
  });

  describe('onIncludeModulesChange()', () => {
    // Verifies a Modules checkbox change updates the signal and re-fetches the picker OPTIONS.
    it('should update includeModules and re-fetch picker options', () => {
      component.onIncludeModulesChange(true);
      expect(component.includeModules()).toBeTrue();
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });

    // Verifies that when the currently selected data source is STILL among the newly re-fetched
    // options, the selection is kept and its listing is re-fetched using the SAME OID-scoped call
    // shape as picking it from the modal (`onDataSourceChanged`) — not the oid-0 pointer-drill-down
    // shape — so the rows reflect the latest server state, WITH the loader shown (a real navigation).
    it('should re-fetch the listing (OID-scoped, with loader) when the current selection is still offered under the new flag', () => {
      component.selectedDataSource = { OID: 1, Name: 'Foo' } as any;

      mockFseService.getDataSources.and.returnValue(
        of([{ OID: 1, DisplayName: 'Foo', ClassName: 'CSQL.Foo' } as any])
      );
      let sawLoadingTrue = false;
      mockFseService.getStructure.and.callFake(() => {
        if (component.isLoading()) {
          sawLoadingTrue = true;
        }
        return of(mockStructure({ ClassName: 'CSQL.Foo', Title: 'Foo' }));
      });
      component.onIncludeModulesChange(true);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(mockFseService.getStructure).toHaveBeenCalledWith(1, 'CSQL.Foo');
      expect(sawLoadingTrue).toBeTrue();
    });

    // Verifies that when the currently selected data source is NO LONGER among the newly re-fetched
    // options (e.g. it was a module item and Modules was just unchecked), the grid blanks (rows,
    // title, error) with NO loader — there is no server call to wait on — but the selection itself
    // (OID + displayed text) is kept, so re-checking Modules can re-validate and re-fetch it.
    it('should blank the grid without a loader, but KEEP the selection, when it is no longer offered', () => {
      component.selectedDataSource = { OID: 1, Name: 'Foo' } as any;
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      component.structureTitle.set('Foo');
      component.errorMessage.set('Boom');

      mockFseService.getDataSources.and.returnValue(of([]));
      component.onIncludeModulesChange(false);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([]);
      expect(component.structureTitle()).toBe('');
      expect(component.errorMessage()).toBe('');
      expect(component.isLoading()).toBeFalse();
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
    });

    // Verifies a checkbox change with NO prior selection is a no-op on the reconciliation step —
    // it only re-fetches picker options, never calls getStructure.
    it('should not call getStructure when there is no current selection', () => {
      component.onIncludeModulesChange(true);
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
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
  });

  describe('onIncludeDictionariesChange()', () => {
    // Verifies a Dictionaries checkbox change updates its own signal and re-fetches picker OPTIONS.
    it('should update includeDictionaries and re-fetch picker options', () => {
      component.onIncludeDictionariesChange(true);
      expect(component.includeDictionaries()).toBeTrue();
      expect(mockFseService.getDataSources).toHaveBeenCalled();
    });

    // Verifies Dictionaries NEVER reconciles the selection, unlike Modules — the current selection,
    // its listing, and the loader are all left completely untouched regardless of what the
    // re-fetched picker options contain.
    it('should never touch the current selection, listing, or loader', () => {
      component.selectedDataSource = { OID: 1, Name: 'Foo' } as any;
      component.rows.set([{ ReporTrackObjectName: 'Foo' } as any]);
      component.structureTitle.set('Foo');

      // Even an empty re-fetched option list (the selection is "no longer offered") must not clear
      // anything — Dictionaries has no reconciliation branch at all.
      mockFseService.getDataSources.and.returnValue(of([]));
      component.onIncludeDictionariesChange(true);

      expect(component.selectedDataSource).toEqual({ OID: 1, Name: 'Foo' } as any);
      expect(component.rows()).toEqual([{ ReporTrackObjectName: 'Foo' } as any]);
      expect(component.structureTitle()).toBe('Foo');
      expect(component.isLoading()).toBeFalse();
      expect(mockFseService.getStructure).not.toHaveBeenCalled();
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
  });

  describe('onDataSourceChanged()', () => {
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
