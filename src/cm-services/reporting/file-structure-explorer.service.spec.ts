import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { FileStructureExplorerService } from './file-structure-explorer.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

describe('FileStructureExplorerService', () => {
  let service: FileStructureExplorerService;
  let httpMock: HttpTestingController;

  const mockEnvironmentService = {
    Config: { ApiUrl: 'https://api.test' },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [FileStructureExplorerService, { provide: EnvironmentService, useValue: mockEnvironmentService }],
    });
    service = TestBed.inject(FileStructureExplorerService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  describe('getDataSources()', () => {
    // Verifies the request URL, method, and that both checkbox flags are passed through as the
    // string params the server expects — matching legacy DictLookupFSELookup's straight pass-through.
    it('should GET the datasources endpoint with both flags as string params', () => {
      service.getDataSources(true, false).subscribe();

      const req = httpMock.expectOne(
        (r) =>
          r.url === 'https://api.test/api/ReporTrack/filestructure/datasources' &&
          r.params.get('includeModules') === 'true' &&
          r.params.get('includeDictionaries') === 'false'
      );
      expect(req.request.method).toBe('GET');
      req.flush({ DataSources: [] });
    });

    // Verifies the opposite flag combination serializes correctly too (both booleans covered).
    it('should serialize includeModules=false and includeDictionaries=true', () => {
      service.getDataSources(false, true).subscribe();

      const req = httpMock.expectOne(
        (r) => r.params.get('includeModules') === 'false' && r.params.get('includeDictionaries') === 'true'
      );
      req.flush({ DataSources: [] });
    });

    // Verifies each response item is mapped to the typed FileStructureDataSourceItem shape.
    it('should map DataSources into typed items', () => {
      let result: any[] = [];
      service.getDataSources(true, false).subscribe((items) => (result = items));

      const req = httpMock.expectOne(
        (r) => r.url === 'https://api.test/api/ReporTrack/filestructure/datasources'
      );
      req.flush({
        DataSources: [{ ClassName: 'CSQL.Foo', DisplayName: 'Foo', OID: 5 }],
      });

      expect(result).toEqual([{ ClassName: 'CSQL.Foo', DisplayName: 'Foo', OID: 5 }]);
    });

    // Verifies missing fields on a response item fall back to safe defaults ('' / 0), not undefined.
    it('should default missing item fields to empty string / zero', () => {
      let result: any[] = [];
      service.getDataSources(true, false).subscribe((items) => (result = items));

      const req = httpMock.expectOne((r) => r.url.includes('/filestructure/datasources'));
      req.flush({ DataSources: [{}] });

      expect(result).toEqual([{ ClassName: '', DisplayName: '', OID: 0 }]);
    });

    // Verifies a missing DataSources key on the response yields an empty array rather than throwing.
    it('should return an empty array when the response has no DataSources key', () => {
      let result: any[] = [];
      service.getDataSources(true, false).subscribe((items) => (result = items));

      const req = httpMock.expectOne((r) => r.url.includes('/filestructure/datasources'));
      req.flush({});

      expect(result).toEqual([]);
    });

    // Verifies a failed request is caught and resolves to an empty array rather than propagating an
    // error to the subscriber.
    it('should catch an HTTP error and emit an empty array', () => {
      let result: any[] | undefined;
      let errored = false;
      service.getDataSources(true, false).subscribe({
        next: (items) => (result = items),
        error: () => (errored = true),
      });

      const req = httpMock.expectOne((r) => r.url.includes('/filestructure/datasources'));
      req.flush('error', { status: 500, statusText: 'Server Error' });

      expect(errored).toBeFalse();
      expect(result).toEqual([]);
    });
  });

  describe('getStructure()', () => {
    // Verifies the request targets the OID-scoped endpoint and carries the class name as a param —
    // the picker path (oid non-zero).
    it('should GET the structure endpoint by oid with className as a param', () => {
      service.getStructure(42, 'CSQL.Foo').subscribe();

      const req = httpMock.expectOne(
        (r) => r.url === 'https://api.test/api/ReporTrack/filestructure/42' && r.params.get('className') === 'CSQL.Foo'
      );
      expect(req.request.method).toBe('GET');
      req.flush({ ClassName: 'CSQL.Foo', Rows: [], Title: 'Foo' });
    });

    // Verifies the pointer drill-down path (oid = 0) hits the same endpoint shape with oid 0 in the URL.
    it('should GET with oid 0 on the pointer drill-down path', () => {
      service.getStructure(0, 'CSQL.Target').subscribe();

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/0');
      req.flush({ ClassName: 'CSQL.Target', Rows: [], Title: 'Target' });
    });

    // Verifies a null className is sent as an empty string param rather than the literal 'null'.
    it('should send an empty string param when className is null', () => {
      service.getStructure(1, null as unknown as string).subscribe();

      const req = httpMock.expectOne((r) => r.params.get('className') === '');
      req.flush({ ClassName: '', Rows: [], Title: '' });
    });

    // Verifies a successful response maps every row field into the typed FileStructureRowVm shape,
    // including boolean fields normalized from `=== true` and the Path fallback using the row index.
    it('should map a successful response into a typed FileStructureVm', () => {
      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/1');
      req.flush({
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
      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/1');
      req.flush({ ClassName: 'CSQL.Foo', Title: 'Foo', Rows: [{ ReporTrackObjectName: 'Foo' }] });

      expect(result.Rows[0].Path).toBe('/0');
    });

    // Verifies missing boolean/text fields on a row default safely (IsClass/IsPointer/HasIndentMarker
    // false, names empty string) rather than undefined.
    it('should default missing row fields safely', () => {
      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/1');
      req.flush({ ClassName: 'CSQL.Foo', Title: 'Foo', Rows: [{}] });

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

    // Verifies a server-reported ErrorMessage (D-6) surfaces on the mapped VM with empty rows, rather
    // than being silently discarded the way legacy did.
    it('should surface a server ErrorMessage on the mapped VM', () => {
      let result: any;
      service.getStructure(1, 'CSQL.Foo').subscribe((vm) => (result = vm));

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/1');
      req.flush({ ClassName: 'CSQL.Foo', ErrorMessage: 'Not found', Rows: [], Title: '' });

      expect(result.ErrorMessage).toBe('Not found');
    });

    // Verifies a failed HTTP request is caught and resolves to a client-side error VM (rather than
    // propagating), with the requested className preserved and an empty row list.
    it('should catch an HTTP error and emit a fallback error VM', () => {
      let result: any;
      let errored = false;
      service.getStructure(1, 'CSQL.Foo').subscribe({
        next: (vm) => (result = vm),
        error: () => (errored = true),
      });

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/1');
      req.flush('error', { status: 500, statusText: 'Server Error' });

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
      let result: any;
      service.getStructure(1, null as unknown as string).subscribe((vm) => (result = vm));

      const req = httpMock.expectOne((r) => r.url === 'https://api.test/api/ReporTrack/filestructure/1');
      req.flush('error', { status: 500, statusText: 'Server Error' });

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
