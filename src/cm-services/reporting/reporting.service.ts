import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { DocumentGroupListResponse } from 'projects/cm-midas-api/model/documentGroupListResponse';
import { DocumentGroupListRow } from 'projects/cm-midas-api/model/documentGroupListRow';
import { DictLookupResults } from 'projects/cm-midas-api/model/dictLookupResults';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { Dictionary } from 'projects/cm-midas-api/model/dictionary';
import { DictDisplayFields } from 'projects/cm-midas-api/model/dictDisplayFields';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { SortColumnDirection } from 'projects/cm-midas-api/model/sortColumnDirection';

/** One row of the Report Group definition list page. */
export interface DocumentGroupRow {
  groupName: string;
  functionName: string;
}

/** Paged list result for the Report Group definition list page. */
export interface DocumentGroupPage {
  rows: DocumentGroupRow[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
}

/**
 * Wrapper service for the ReporTrack Report Group definition screen (17.15).
 *
 * Legacy source: `SQLReporting/ReporTrackGroupDefn.vb`. Every method here maps 1:1 onto a
 * `DocumentViewerController` endpoint gated with `[RequiredPermissions(MidasFunctions.RTGD)]`.
 */
@Injectable({ providedIn: 'root' })
export class ReportingService {
  private documentViewerService = inject(DocumentViewerService);
  private coreService = inject(CoreService);

  /** Function codes that reveal the Focus field. Legacy `ReportItemsBuildFromGrid`:92. */
  public static readonly FocusFunctionCodes = ['FEE', 'FPE', 'FPRE', 'FBE', 'FOE'];

  /**
   * Legacy `dicFunction_Validated` expands three function codes into a comma list before
   * calling `CareManagementDocsLUSet` (`ReporTrackGroupDefn.vb`:424-460).
   */
  public static expandFunctionCode(functionCode: string): string {
    switch (functionCode) {
      case 'CMRE':
        return 'CMRE,CMRES';
      case 'CMEE':
        return 'CMEE,CMEO';
      case 'CMTE':
        return 'CMTE,CMTES,CMTEG';
      default:
        return functionCode ?? '';
    }
  }

  /**
   * Legacy `SetFocusFilterParameter` (`ReporTrackGroupDefn.vb`:377) — the Focus dictionary's
   * `FilterParameter` per Focus-type function code.
   */
  public static focusFilterParameter(functionCode: string): string {
    switch (functionCode) {
      case 'FEE':
        return 'E^';
      case 'FPE':
        return 'P^';
      case 'FPRE':
        return 'PR^';
      case 'FBE':
        return 'PROV^';
      case 'FOE':
        return 'ORG^';
      default:
        return '';
    }
  }

  /**
   * D-10 — legacy `grdDocuments_BeforeDictionaryLookup` (`ReporTrackGroupDefn.vb`:201) rewrites the
   * typed document-search term before the lookup: punctuation and whitespace become `_`, the whole
   * term is uppercased, and a leading `/` or `?` is exempt. Carried forward verbatim, including the
   * legacy `IndexOf(sChar) > 0` off-by-one that leaves a leading `~` unsubstituted.
   */
  public static rewriteDocumentSearchTerm(term: string): string {
    if (!term) {
      return '';
    }
    const substituted = '~`@#$%^&*()-{};\':"/?!<>,.=|\\';
    let result = '';
    for (let i = 0; i < term.length; i++) {
      const char = term.charAt(i);
      const isLeadingExempt = i === 0 && (char === '/' || char === '?');
      // Legacy uses a 1-based index and `IndexOf(sChar) > 0`, so index 0 ('~') never substitutes.
      const shouldSubstitute =
        !isLeadingExempt && (substituted.indexOf(char) > 0 || /\s/.test(char));
      result += shouldSubstitute ? '_' : char;
    }
    return result.toUpperCase();
  }

  /**
   * Build the session-side lookup sets this screen's dictionaries read from, mirroring legacy
   * `FormDataLoad` (`ReporTrackGroupDefn.vb`:67-69).
   *
   * `DocumentGroupFunctions`, `UserReportDefnReporTrackQueries` and `AllReporTrackGroups` are
   * session-scoped lookup sets, not static dictionaries: `DictLookupExecute` reads
   * `^TPO("SESSION",<id>,…)`, which is empty until the corresponding `…LUSet` / `…LUBuild` has run for
   * that session. That is why an identical `DictionaryLookup` request returned rows for a static
   * dictionary (`Languages_191`) and nothing for `DocumentGroupFunctions` — the request was fine, the
   * term set behind it had never been built. Must complete before any of the three lookups is searched.
   */
  public primeGroupLookups(): Observable<boolean> {
    return this.documentViewerService.reporTrackGroupLookupsPrime().pipe(catchError(() => of(false)));
  }

  /** Paged, name-filtered list of document groups for the list page. */
  public getDocumentGroups(
    searchTerm: string,
    pageNumber: number,
    pageSize: number
  ): Observable<DocumentGroupPage> {
    return this.documentViewerService
      .documentGroupList({ SearchTerm: searchTerm ?? '', PageNumber: pageNumber, PageSize: pageSize })
      .pipe(
        map((response: DocumentGroupListResponse) => ({
          rows: (response?.Rows ?? []).map((row: DocumentGroupListRow) => ({
            groupName: row.GroupName ?? '',
            functionName: row.FunctionName ?? '',
          })),
          totalCount: response?.TotalCount ?? 0,
          pageNumber: response?.PageNumber ?? pageNumber,
          pageSize: response?.PageSize ?? pageSize,
        }))
      );
  }

  /**
   * Fetch all document groups in one call for local pagination and sorting.
   * Passes a large ceiling so the server returns the full list without a SearchTerm filter —
   * searching/filtering is handled in-memory by the component after this call.
   * The existing paged `getDocumentGroups` is kept for any future server-paged caller.
   */
  public getAllDocumentGroups(): Observable<DocumentGroupRow[]> {
    return this.documentViewerService
      .documentGroupList({ SearchTerm: '', PageNumber: 1, PageSize: 9999 })
      .pipe(
        map((response: DocumentGroupListResponse) =>
          (response?.Rows ?? []).map((row: DocumentGroupListRow) => ({
            groupName: row.GroupName ?? '',
            functionName: row.FunctionName ?? '',
          }))
        )
      );
  }

  /** Load one group with its Items[] child rows. `ReturnFriendly` = true, matching legacy's load. */
  public getDocumentGroup(groupName: string): Observable<ReporTrackGroupItemList> {
    return this.documentViewerService.documentGroupGet({
      GroupName: groupName,
      ReturnFriendly: true,
      BWordDocumentsOnly: false,
    });
  }

  /** Create or update a group. `isNew` drives the server-side duplicate guard. */
  public saveDocumentGroup(
    group: ReporTrackGroupItemList,
    isNew: boolean
  ): Observable<boolean> {
    return this.documentViewerService.documentGroupSet({ Group: group, IsNew: isNew });
  }

  /** Delete a group by name. */
  public deleteDocumentGroup(groupName: string): Observable<boolean> {
    return this.documentViewerService.documentGroupDelete({ GroupName: groupName });
  }

  /** Uniqueness check for a new group name (legacy `dicName_Validating`). */
  public isDuplicateGroupName(groupName: string): Observable<boolean> {
    return this.documentViewerService
      .documentGroupIsDuplicate({ GroupName: groupName })
      .pipe(catchError(() => of(false)));
  }

  /** Resolve a Function display name to its function code (legacy `ReporTrackFunctionCodeGet`). */
  public getFunctionCode(functionName: string): Observable<string> {
    if (!functionName) {
      return of('');
    }
    return this.documentViewerService
      .reporTrackFunctionCodeGet({ FunctionName: functionName })
      .pipe(map((code) => code ?? ''));
  }

  /**
   * Rebuild the document lookup set for the chosen function / focus, mirroring legacy
   * `dicFunction_Validated` / `dicFocus_Validated`. Must run before the document dictionary
   * is searched, or the lookup returns the previous function's documents.
   */
  public setCareManagementDocsLookup(
    functionCode: string,
    focusName: string = '',
    focusOID: number = 0
  ): Observable<boolean> {
    return this.documentViewerService.getCareManagementDocsLUSet({
      // The generated DTO types this as a single MidasFunctions, but legacy passes a comma-separated
      // list for the expanded families (CMRE -> "CMRE,CMRES") — `Midas.Models` receives it as a string
      // and splits it, so the cast preserves legacy behaviour rather than narrowing the value.
      FunctionCode: ReportingService.expandFunctionCode(functionCode) as MidasFunctions,
      FocusName: focusName,
      FocusOID: focusOID,
      BWordDocsOnly: false,
    });
  }

  /**
   * Search the document dictionary for rows to add to the group. Returns resolved
   * `ReportName` + `ReportOID` pairs — a row without a resolved OID must not be addable,
   * because legacy stamps `ReportOID` on every `Items` row.
   */
  public searchCareManagementDocuments(
    searchTerm: string,
    maxToReturn: number = 50
  ): Observable<ReporTrackGroupItem[]> {
    return this.coreService
      .dictionaryLookup({
        DictNum: Dictionary.CareManagementDocuments,
        Input: ReportingService.rewriteDocumentSearchTerm(searchTerm),
        DisplayFields: DictDisplayFields.Name,
        SortColumn: 0,
        SortColumnDirection: SortColumnDirection.Ascending,
        MaxToReturn: maxToReturn,
        PageSize: maxToReturn,
      })
      .pipe(map((results: DictLookupResults) => ReportingService.toDocumentRows(results)));
  }

  /** Maps a dictionary lookup result set onto document rows carrying Name + OID. */
  private static toDocumentRows(results: DictLookupResults): ReporTrackGroupItem[] {
    const table = results?.Results?.Tables?.[0];
    const rows: unknown[] = table?.Rows ?? [];
    return rows
      .map((row) => {
        const record = row as { Name?: unknown; Description?: unknown; OID?: unknown; Oid?: unknown };
        const name = (record.Name ?? record.Description ?? '') as string;
        const oid = Number(record.OID ?? record.Oid ?? 0);
        return { ReportName: name, ReportOID: oid } as ReporTrackGroupItem;
      })
      .filter((row) => !!row.ReportName && !!row.ReportOID);
  }
}
