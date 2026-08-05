import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { FileStructureDataSourceItem, FileStructureRowVm, FileStructureVm } from 'src/cm-model/file-structure-explorer';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

/**
 * Raw shape of GET api/ReporTrack/filestructure/datasources.
 *
 * Declared locally rather than imported from `projects/cm-midas-api` because the generated client is
 * produced by `projects/cm-midas-api/build.bat` (swagger-codegen against a running WebAPI) and must
 * never be hand-edited. Once the client is regenerated these interfaces can be replaced by the
 * generated models and `ReporTrackService`; the public surface of this service does not change.
 */
interface FileStructureDataSourceResponse {
  DisplayName?: string;
  ClassName?: string;
  OID?: number;
}

interface FileStructureDataSourceListResponse {
  DataSources?: FileStructureDataSourceResponse[];
}

/** Raw shape of GET api/ReporTrack/filestructure/{oid}. */
interface FileStructureRowResponse {
  ReporTrackObjectName?: string;
  SqlObjectName?: string;
  IndentLevel?: number;
  FieldKind?: string;
  IsClass?: boolean;
  IsPointer?: boolean;
  ForeignKeyTarget?: string;
  PointerTooltip?: string;
  HasIndentMarker?: boolean;
  Path?: string;
}

interface FileStructureResponse {
  Title?: string;
  ClassName?: string;
  ErrorMessage?: string;
  Rows?: FileStructureRowResponse[];
}

/** Data-access for the File Structure Explorer (SQL Reporting, legacy FileStructureExplorer.vb). */
@Injectable({
  providedIn: 'root',
})
export class FileStructureExplorerService {
  private http = inject(HttpClient);
  private environmentService = inject(EnvironmentService);

  /**
   * The "Data Source" picker options. Both flags false returns an empty list, matching legacy
   * DictLookupFSELookup() (FileStructureExplorer.vb:112-132), which passes the two checkbox states
   * straight through to the server.
   */
  getDataSources(includeModules: boolean, includeDictionaries: boolean): Observable<FileStructureDataSourceItem[]> {
    const url = `${this.baseUrl}/api/ReporTrack/filestructure/datasources`;

    return this.http
      .get<FileStructureDataSourceListResponse>(url, {
        params: {
          includeModules: includeModules ? 'true' : 'false',
          includeDictionaries: includeDictionaries ? 'true' : 'false',
        },
      })
      .pipe(
        map((response) =>
          (response?.DataSources ?? []).map((source) => ({
            DisplayName: source.DisplayName ?? '',
            ClassName: source.ClassName ?? '',
            OID: source.OID ?? 0,
          }))
        ),
        catchError(() => of([] as FileStructureDataSourceItem[]))
      );
  }

  /**
   * One class's structure listing. `oid` is the data-source OID on the picker path and 0 on the
   * pointer drill-down path — the same `openOID` distinction legacy makes at
   * FileStructureExplorer.vb:176 vs :233.
   */
  getStructure(oid: number, className: string): Observable<FileStructureVm> {
    const url = `${this.baseUrl}/api/ReporTrack/filestructure/${oid}`;

    return this.http
      .get<FileStructureResponse>(url, { params: { className: className ?? '' } })
      .pipe(
        map((response) => this.mapStructure(response, className)),
        catchError(() =>
          of({
            Title: '',
            ClassName: className ?? '',
            ErrorMessage: 'The file structure could not be retrieved.',
            Rows: [] as FileStructureRowVm[],
          })
        )
      );
  }

  /**
   * Wraps the picker options in the doubly-nested shape `cm-dictionarylocal` requires: its `dictdata`
   * setter only parses when `value.Results.Results` is present, and `Dictionaries.parseDictionary`
   * reads `Name` / `OID` off each entry plus any column named in `ColumnHeaders`
   * (src/cm-core/classes/dictionaries.ts:822). `ClassName` rides along as an extra column so the
   * selected `DictTermItem` carries the true class name the structure call needs.
   */
  toDictLookupResults(items: FileStructureDataSourceItem[]): DictLookupAndLookupResults {
    return {
      Results: {
        // `Title` and `NumResults` are both load-bearing, not decoration. `dictionarylocal.component.ts:544`
        // gates the local-vs-server lookup on `Results.NumResults < Config.DictLookupMaxToReturn`; leaving
        // it undefined makes that comparison false, so the control abandons the local list and POSTs to
        // `api/Core/dictionarylookup` with no DictNum — a 500, since this is not a real Cache dictionary.
        // `Title` keeps `:561` from falling back to the literal 'ID Type' in the popup header.
        Title: 'Data Sources',
        NumResults: items.length,
        Results: items.map((item) => ({
          OID: item.OID,
          Name: item.DisplayName,
          ClassName: item.ClassName,
        })),
        ColumnHeaders: ['Name', 'ClassName'],
      },
    };
  }

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  private mapStructure(response: FileStructureResponse, requestedClassName: string): FileStructureVm {
    return {
      Title: response?.Title ?? '',
      ClassName: response?.ClassName ?? requestedClassName ?? '',
      ErrorMessage: response?.ErrorMessage,
      Rows: (response?.Rows ?? []).map((row, index) => ({
        ReporTrackObjectName: row.ReporTrackObjectName ?? '',
        SqlObjectName: row.SqlObjectName ?? '',
        IndentLevel: row.IndentLevel ?? 0,
        FieldKind: row.FieldKind ?? '',
        IsClass: row.IsClass === true,
        IsPointer: row.IsPointer === true,
        ForeignKeyTarget: row.ForeignKeyTarget,
        PointerTooltip: row.PointerTooltip,
        HasIndentMarker: row.HasIndentMarker === true,
        // Path is server-assigned and stable; the index fallback keeps collapse keys unique if an
        // older server build omits it.
        Path: row.Path ?? `/${index}`,
      })),
    };
  }
}
