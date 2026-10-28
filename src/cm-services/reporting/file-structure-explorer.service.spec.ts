import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { ReporTrackService } from 'projects/cm-midas-api';
import { FileStructureExplorerService } from './file-structure-explorer.service';

/**
 * `FileStructureExplorerService` delegates to the generated `ReporTrackService` client
 * (`projects/cm-midas-api/api/reporTrack.service.ts`) rather than building URLs with `HttpClient` +
 * `EnvironmentService`. So these specs mock that client and assert the two things this service is
 * actually responsible for:
 *
 *   1. the arguments it forwards (including the `className ?? ''` guard), and
 *   2. the response -> view-model mapping, defaulting and error fallbacks.
 *
 * Request URLs, query-param serialization and `basePath` resolution belong to the generated client and
 * are not re-asserted here — doing so via `HttpTestingController` was what tied the previous version of
 * this spec to the removed hand-rolled HTTP implementation.
 */
describe('FileStructureExplorerService', () => {
  let service: FileStructureExplorerService;
  let api: jasmine.SpyObj<ReporTrackService>;

  beforeEach(() => {
    api = jasmine.createSpyObj<ReporTrackService>('ReporTrackService', [
      'getFileStructureDataSources',
      'getFileStructure',
    ]);

    TestBed.configureTestingModule({
      providers: [FileStructureExplorerService, { provide: ReporTrackService, useValue: api }],
    });

    service = TestBed.inject(FileStructureExplorerService);
  });

  /** Typed helpers — the generated client's overloads return `Observable<any>` at the call site. */
  const dataSources = (body: unknown) =>
    api.getFileStructureDataSources.and.returnValue(of(body) as Observable<never>);
  const structure = (body: unknown) => api.getFileStructure.and.returnValue(of(body) as Observable<never>);
  const failWith = (spy: jasmine.Spy) =>
    spy.and.returnValue(throwError(() => new Error('Server Error')) as Observable<never>);

  describe('getDataSources()', () => {
    // Verifies both checkbox states are forwarded to the client as BOOLEANS, positionally. Legacy
    // DictLookupFSELookup() (FileStructureExplorer.vb:112-132) passes them straight through; the
    // generated client owns turning them into query params.
    it('should delegate to getFileStructureDataSources with both flags as booleans', () => {
      dataSources({ DataSources: [] });

      service.getDataSources(true, false).subscribe();

      expect(api.getFileStructureDataSources).toHaveBeenCalledOnceWith(true, false);
    });

    // Verifies the opposite flag combination is forwarded in the same order (both booleans covered).
    it('should forward includeModules=false and includeDictionaries=true in order', () => {
      dataSources({ DataSources: [] });

      service.getDataSources(false, true).subscribe();

      expect(api.getFileStructureDataSources).toHaveBeenCalledOnceWith(false, true);
    });

    // Verifies each response item is mapped to the typed FileStructureDataSourceItem shape.
    it('should map DataSources into typed items', () => {
      dataSources({ DataSources: [{ ClassName: 'CSQL.Foo', DisplayName: 'Foo', OID: 5 }] });

      let result: unknown[] = [];
      service.getDataSources(true, false).subscribe((items) => (result = items));

      expect(result).toEqual([{ ClassName: 'CSQL.Foo', DisplayName: 'Foo', OID: 5 }]);
    });

    // Verifies missing fields on a response item fall back to safe defaults ('' / 0), not undefined.
    it('should default missing item fields to empty string / zero', () => {
      dataSources({ DataSources: [{}] });

      let result: unknown[] = [];
      service.getDataSources(true, false).subscribe((items) => (result = items));

      expect(result).toEqual([{ ClassName: '', DisplayName: '', OID: 0 }]);
    });

    // Verifies a missing DataSources key on the response yields an empty array rather than throwing.
    it('should return an empty array when the response has no DataSources key', () => {
      dataSources({});

      let result: unknown[] = [];
      service.getDataSources(true, false).subscribe((items) => (result = items));

      expect(result).toEqual([]);
    });

    // Verifies a failed request is caught and resolves to an empty array rather than propagating an
    // error to the subscriber.
    it('should catch an error and emit an empty array', () => {
      failWith(api.getFileStructureDataSources);

      let result: unknown[] | undefined;
      let errored = false;
      service.getDataSources(true, false).subscribe({
        next: (items) => (result = items),
        error: () => (errored = true),
      });

      expect(errored).toBeFalse();
      expect(result).toEqual([]);
    });
  });

  describe('getStructure()', () => {
    // Verifies the picker path (oid non-zero) forwards oid and className positionally.
    it('should delegate to getFileStructure with the oid and className', () => {
      structure({ ClassName: 'CSQL.Foo', Rows: [], Title: 'Foo' });

      service.getStructure(42, 'CSQL.Foo').subscribe();

      expect(api.getFileStructure).toHaveBeenCalledOnceWith(42, 'CSQL.Foo');
    });

    // Verifies the pointer drill-down path forwards oid 0 — the same `openOID` distinction legacy makes
    // at FileStructureExplorer.vb:176 vs :233.
    it('should forward oid 0 on the pointer drill-down path', () => {
      structure({ ClassName: 'CSQL.Target', Rows: [], Title: 'Target' });

      service.getStructure(0, 'CSQL.Target').subscribe();

      expect(api.getFileStructure).toHaveBeenCalledOnceWith(0, 'CSQL.Target');
    });

    // Verifies the `className ?? ''` guard: a null className is forwarded as an empty string rather
    // than null, so the client never serializes the literal 'null'.
    it('should forward an empty string when className is null', () => {
      structure({ ClassName: '', Rows: [], Title: '' });

      service.getStructure(1, null as unknown as string).subscribe();

      expect(api.getFileStructure).toHaveBeenCalledOnceWith(1, '');
    });

    // Verifies a successful response maps every row field into the typed FileStructureRowVm shape,
    // including boolean fields normalized from `=== true`.
    it('should map a successful response into a typed FileStructureVm', () => {
      structure({
        ClassName: 'CSQL.Foo',
        Title: 'Foo',
        Rows: [
          {
            FieldKind: 'class',
            ForeignKeyTarget: 'CSQL.Bar',
            HasIndentMarker: true,
            IndentLevel: 1,
            IsClass: true,
            IsPointer: true,
            Path: '/0',
            PointerTooltip: 'tip',
            ReporTrackObjectName: 'Foo',
            SqlObjectName: 'CSQL.Foo',
          },
        ],
      });

      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      expect(result).toEqual({
        ClassName: 'CSQL.Foo',
        ErrorMessage: undefined,
        Title: 'Foo',
        Rows: [
          {
            FieldKind: 'class',
            ForeignKeyTarget: 'CSQL.Bar',
            HasIndentMarker: true,
            IndentLevel: 1,
            IsClass: true,
            IsPointer: true,
            Path: '/0',
            PointerTooltip: 'tip',
            ReporTrackObjectName: 'Foo',
            SqlObjectName: 'CSQL.Foo',
          },
        ],
      });
    });

    // Verifies a row missing its server-assigned Path falls back to an index-derived path, keeping
    // collapse keys unique for an older server build that omits Path.
    it('should fall back to an index-derived Path when the server omits it', () => {
      structure({ ClassName: 'CSQL.Foo', Title: 'Foo', Rows: [{ ReporTrackObjectName: 'Foo' }] });

      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      expect(result.Rows[0].Path).toBe('/0');
    });

    // Verifies missing boolean/text fields on a row default safely (IsClass/IsPointer/HasIndentMarker
    // false, names empty string) rather than undefined.
    it('should default missing row fields safely', () => {
      structure({ ClassName: 'CSQL.Foo', Title: 'Foo', Rows: [{}] });

      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      expect(result.Rows[0]).toEqual({
        FieldKind: '',
        ForeignKeyTarget: undefined,
        HasIndentMarker: false,
        IndentLevel: 0,
        IsClass: false,
        IsPointer: false,
        Path: '/0',
        PointerTooltip: undefined,
        ReporTrackObjectName: '',
        SqlObjectName: '',
      });
    });

    // Verifies a server-reported ErrorMessage surfaces on the mapped VM with empty rows, rather than
    // being silently discarded the way legacy did.
    it('should surface a server ErrorMessage on the mapped VM', () => {
      structure({ ClassName: 'CSQL.Foo', ErrorMessage: 'Not found', Rows: [], Title: '' });

      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      expect(result.ErrorMessage).toBe('Not found');
    });

    // Verifies a failed request is caught and resolves to a client-side error VM (rather than
    // propagating), with the requested className preserved and an empty row list.
    it('should catch an error and emit a fallback error VM', () => {
      failWith(api.getFileStructure);

      let result: any;
      let errored = false;
      service.getStructure(1, 'CSQL.Foo').subscribe({
        next: (vm) => (result = vm),
        error: () => (errored = true),
      });

      expect(errored).toBeFalse();
      expect(result).toEqual({
        ClassName: 'CSQL.Foo',
        ErrorMessage: 'The file structure could not be retrieved.',
        Rows: [],
        Title: '',
      });
    });

    // Verifies the error VM falls back to an empty className when none was requested (null guard).
    it('should fall back to an empty className in the error VM when none was given', () => {
      failWith(api.getFileStructure);

      let result: any;
      service.getStructure(1, null as unknown as string).subscribe((vm) => (result = vm));

      expect(result.ClassName).toBe('');
    });
  });

  describe('toDictLookupResults()', () => {
    // Verifies the doubly-nested shape cm-dictionarylocal requires is produced, with ClassName riding
    // along as an extra column and NumResults/Title populated so the control's local-lookup gate and
    // popup header both resolve correctly.
    it('should wrap items in the nested Results shape with ClassName as an extra column', () => {
      const items = [
        { ClassName: 'CSQL.Foo', DisplayName: 'Foo', OID: 1 },
        { ClassName: 'CSQL.Bar', DisplayName: 'Bar', OID: 2 },
      ];

      const result = service.toDictLookupResults(items);

      expect(result).toEqual({
        Results: {
          ColumnHeaders: ['Name', 'ClassName'],
          NumResults: 2,
          Results: [
            { ClassName: 'CSQL.Foo', Name: 'Foo', OID: 1 },
            { ClassName: 'CSQL.Bar', Name: 'Bar', OID: 2 },
          ],
          Title: 'Data Sources',
        },
      });
    });

    // Verifies an empty item list produces NumResults: 0, not undefined — the load-bearing gate this
    // service's own comment calls out (dictionarylocal.component.ts:544).
    it('should set NumResults to 0 for an empty item list', () => {
      const result = service.toDictLookupResults([]);
      expect(result.Results.NumResults).toBe(0);
      expect(result.Results.Results).toEqual([]);
    });
  });
});
