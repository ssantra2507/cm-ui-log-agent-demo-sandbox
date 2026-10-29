import { Injectable, inject } from '@angular/core';
import { FileStructure, FileStructureDataSourceList, ReporTrackService } from 'projects/cm-midas-api';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { FileStructureDataSourceItem, FileStructureVm } from 'src/cm-model/file-structure-explorer';

type FileStructureDataSourceListResponse = FileStructureDataSourceList;
type FileStructureResponse = FileStructure;

/** Data-access for the File Structure Explorer (SQL Reporting, legacy FileStructureExplorer.vb). */
@Injectable({
  providedIn: 'root',
})
export class FileStructureExplorerService {
  private api = inject(ReporTrackService);

  /**
   * The "Data Source" picker options. Both flags false returns an empty list, matching legacy
   * DictLookupFSELookup() (FileStructureExplorer.vb:112-132), which passes the two checkbox states
   * straight through to the server.
   */
  getDataSources(
  includeModules: boolean,
  includeDictionaries: boolean
): Observable<FileStructureDataSourceItem[]> {
  return (
    this.api.getFileStructureDataSources(
      includeModules,
      includeDictionaries
    ) as Observable<FileStructureDataSourceListResponse>
  ).pipe(
    map((response): FileStructureDataSourceItem[] => {
      const dataSources =
        (response.DataSources ?? []) as FileStructureDataSourceItem[];

      return dataSources.map(
        (source): FileStructureDataSourceItem => ({
          ClassName: source.ClassName ?? '',
          DisplayName: source.DisplayName ?? '',
          OID: source.OID ?? 0,
        })
      );
    }),
    catchError(() => of([] as FileStructureDataSourceItem[]))
    );
  }
  /**
   * One class's structure listing. `oid` is the data-source OID on the picker path and 0 on the
   * pointer drill-down path — the same `openOID` distinction legacy makes at
   * FileStructureExplorer.vb:176 vs :233.
   */
  getStructure(oid: number, className: string): Observable<FileStructureVm> {
    const structure$ =
      this.api.getFileStructure(
        oid,
        className ?? ''
      ) as Observable<FileStructureResponse>;

    return structure$.pipe(
      map((response: FileStructureResponse) =>
        this.mapStructure(response, className)
      ),
      catchError(() =>
        of({
          ClassName: className ?? '',
          ErrorMessage: 'The file structure could not be retrieved.',
          Rows: [],
          Title: '',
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
        ColumnHeaders: ['Name', 'ClassName'],
        // `Title` and `NumResults` are both load-bearing, not decoration. `dictionarylocal.component.ts:544`
        // gates the local-vs-server lookup on `Results.NumResults < Config.DictLookupMaxToReturn`; leaving
        // it undefined makes that comparison false, so the control abandons the local list and POSTs to
        // `api/Core/dictionarylookup` with no DictNum — a 500, since this is not a real Cache dictionary.
        // `Title` keeps `:561` from falling back to the literal 'ID Type' in the popup header.
        NumResults: items.length,
        Results: items.map((item) => ({
          ClassName: item.ClassName,
          Name: item.DisplayName,
          OID: item.OID,
        })),
        Title: 'Data Sources',
      },
    };
  }

  private mapStructure(response: FileStructureResponse, requestedClassName: string): FileStructureVm {
    return {
      ClassName: response?.ClassName ?? requestedClassName ?? '',
      ErrorMessage: response?.ErrorMessage,
      Rows: (response?.Rows ?? []).map((row, index) => ({
        FieldKind: row.FieldKind ?? '',
        ForeignKeyTarget: row.ForeignKeyTarget,
        HasIndentMarker: row.HasIndentMarker === true,
        IndentLevel: row.IndentLevel ?? 0,
        IsClass: row.IsClass === true,
        IsPointer: row.IsPointer === true,
        // Path is server-assigned and stable; the index fallback keeps collapse keys unique if an
        // older server build omits it.
        Path: row.Path ?? `/${index}`,
        PointerTooltip: row.PointerTooltip,
        ReporTrackObjectName: row.ReporTrackObjectName ?? '',
        SqlObjectName: row.SqlObjectName ?? '',
      })),
      Title: response?.Title ?? '',
    };
  }
}