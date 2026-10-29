import { Injectable, inject } from '@angular/core';
import {
  CoreService as CoreApiService,
  DictDisplayFields,
  DictFetch,
  DictFilter,
  Dictionary,
  DictLookupResults,
  DictTerm,
  IndicatorProfileService as IndicatorProfileApiService,
  IndicatorProfiles,
  IndicatorProfilesCrosstabVariables,
  MidasFunctions,
  SortColumnDirection,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  IndicatorProfileCTVValuesLookup,
  IndicatorProfileRow,
  IndicatorProfileSortField,
} from 'src/cm-model/indicator-profile-definition';
import { Paging } from 'src/cm-model/public-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

/**
 * Data access for SmarTrack Reporting -> **Indicator Profile Definition** (legacy
 * `SmarTrackReporting/IndicatorProfileDefn.vb`, function code `DINP`).
 *
 * Server side: `Midas.WebAPI/Controllers/IndicatorProfileController.cs` (`IndicatorProfileDefn*`).
 *
 * ### Generated client
 * All calls go through the generated `IndicatorProfileService`. The endpoints this task added (`Set`, `Delete`,
 * `Copy`, `CTVGet`, `CTVModify`, `CTVClear`, `CTVValuesLookup`, `DeletedIndicators`, `NameCheckDuplicate`) were
 * regenerated into `projects/cm-midas-api/api/indicatorProfile.service.ts` from a locally running WebAPI and
 * spliced in alongside the pre-existing methods in that file — a full `build.bat` regeneration was **not** taken
 * as-is, because it also renamed/retyped unrelated pre-existing methods on this same controller
 * (`getExcelFieldInfo` → `reportExcelFieldInfo`, `fileInfoGet`'s body type) that `report-data-transfer.service.ts`
 * already depends on by their old names/types.
 *
 * ### State
 * Signals inside the components, `BehaviorSubject` here for anything shared across components — the repo's
 * shipped pattern (no NgRx). {@link lastSavedProfileOID$} lets the landing grid refresh after an editor saves or
 * deletes a profile while the landing pill is in the background.
 *
 * Deliberately **no `catchError`**: on every call here "empty" and "the read failed" are different facts the
 * caller must be able to tell apart.
 */
@Injectable({
  providedIn: 'root',
})
export class IndicatorProfileDefnService {
  private readonly api = inject(IndicatorProfileApiService);
  private readonly coreApi = inject(CoreApiService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly authenticationService = inject(AuthenticationService);

  /** Emits the OID of a profile that was just saved or deleted (0 = unknown). The landing grid re-runs its search. */
  private readonly profileChanged = new BehaviorSubject<number>(0);
  readonly lastSavedProfileOID$: Observable<number> = this.profileChanged.asObservable();

  /**
   * The landing row's Name, stashed across the Duplicate navigation so the editor's pill/header can read
   * "Copy of <source>" — `IndicatorProfileDefnCopy` blanks `Name`/`Code` on its own response, so the editor
   * has no other way to know the source's name without a second `…Get` that would also re-take its lock.
   * Take-once: read and cleared together, so a later direct dup-route visit (no landing click in between)
   * falls back to blank rather than reusing a stale name.
   */
  private pendingDuplicateSourceName = '';

  setDuplicateSourceName(name: string): void {
    this.pendingDuplicateSourceName = `${name ?? ''}`;
  }

  takeDuplicateSourceName(): string {
    const name = this.pendingDuplicateSourceName;
    this.pendingDuplicateSourceName = '';
    return name;
  }

  /**
   * Legacy's own `frmExpandedDLU` paging numbers for a dictionary picker (`MaxToReturn` 10000, `PageSize` 500),
   * the same values `UserDefinitionService` sends for the sibling Role/User lists — passed explicitly so only this
   * screen gets them, rather than changing the site-wide `DictLookupMaxToReturn`/`DictLookupDefaultPageSize`.
   */
  static readonly MAX_TO_RETURN = 10000;
  static readonly PAGE_SIZE = 500;

  /**
   * `SortColumn` indexes the Cache DataSet's columns: 0 = OID, 1 = Code, 2 = Description (Name). This DataSet
   * carries no `LastModified` column, so that sort field (client-side only, the landing grid's `rows()`) has
   * no entry here — `searchProfiles` falls back to Name for it.
   */
  private static readonly SORT_COLUMN_INDEX: Partial<Record<IndicatorProfileSortField, number>> = { Code: 1, Name: 2 };

  // ---------------------------------------------------------------------------
  // Landing list — dictionary IndicatorProfiles_137 through the shared lookup
  // ---------------------------------------------------------------------------

  /**
   * One server-paged page of profiles — the data legacy's `Indicator Profiles` lookup dialog shows, rendered as
   * the landing grid (`D-33`). Goes through the **existing** `DictionaryService.getDictionary` (`core/dictionarylookup`)
   * rather than a parallel lookup method, with the same rule-type filter legacy applies to this dictionary
   * (`DictFilter.IndicatorProfileDefnRuleType`, `IndicatorProfileDefn.vb:228`).
   *
   * Search is server-side: `[` makes Cache do a "contains" match and `SearchColumn: 'Both'` searches Code and
   * Description, with exact matches re-sorted first by `CoreController.DictionaryLookup`. `?` is legacy's own
   * "no filter" input on the very first request.
   */
  searchProfiles(
    search: string = '',
    sortField: IndicatorProfileSortField = 'Name',
    sortOrder: 1 | -1 = 1
  ): Observable<{ items: IndicatorProfileRow[]; paging: Paging; truncated: boolean }> {
    return this.dictionaryService
      .getDictionary(
        Dictionary.IndicatorProfiles137,
        {
          Filter: DictFilter.IndicatorProfileDefnRuleType,
          Input: search.trim() ? `[${search.trim()}` : '?',
          FunctionCode: MidasFunctions.DINP,
          ShowDeactivatedTerms: true,
          MaxToReturn: IndicatorProfileDefnService.MAX_TO_RETURN,
          PageSize: IndicatorProfileDefnService.PAGE_SIZE,
          UserOID: this.authenticationService.getUser()?.OID ?? 0,
          EpisodeOID: 0,
          Fetch: DictFetch.DefaultValue,
          SortColumn: IndicatorProfileDefnService.SORT_COLUMN_INDEX[sortField] ?? 2,
          SortColumnDirection: sortOrder === 1 ? SortColumnDirection.Ascending : SortColumnDirection.Descending,
          SearchColumn: 'Both',
        },
        true
      )
      .pipe(map((response) => this.toPagedProfiles(response)));
  }

  /** Jumps to a page of the committed search's `WorkID` — the existing `DictionaryService.getBatch`. Parsed
   * with {@link toProfilePage}, not {@link toPagedProfiles}, so a page beyond 1 still carries Title/Last
   * Modified — the server remembers the original call's `DisplayFields` for every subsequent page on the
   * same `WorkID`. */
  pageProfiles(
    direction: 'next' | 'previous' | 'page',
    workID: number,
    page: number = 0
  ): Observable<{ items: IndicatorProfileRow[]; paging: Paging; truncated: boolean }> {
    return this.dictionaryService.getBatch(direction, workID, page).pipe(map((response) => this.toProfilePage(response)));
  }

  /**
   * AB#1790102 (second pass): real per-page server pagination for the **browsing** (no committed search)
   * case only — `Input` is always `''`, matching the proven `loadAllProfiles` request exactly, just with
   * `PageSize` added and `paging: true`.
   *
   * Deliberately never sends `SearchColumn: 'Both'`. `CoreController.cs:100-141`'s `DictionaryLookup`
   * action only returns the Cache layer's own `NumResults`/`PageCount` untouched when
   * `parameters.SearchColumn != "Both"` (the `if` branch, `:100-103`); the `else` branch it takes for
   * `"Both"` — needed to search the Code *and* Description indices and re-sort exact matches first —
   * unconditionally overwrites `result.NumResults` with `result.Results.Tables[0].Rows.Count` (`:138`), i.e.
   * **this response's own row count**, not the true match total. Confirmed live: with `PageSize: 10` that
   * made the landing grid report "10 results" instead of the true ~1499. Browsing never searches by text at
   * all (`Input` is always `''`), so there is nothing to search "Both" indices for — omitting it keeps this
   * call on the `if` branch, where `TotalBatches`/`TotalCases` are the server's real numbers. A committed
   * search still needs `'Both'` and so still needs {@link searchAllProfiles}'s bulk-fetch shape instead.
   */
  loadProfilesPage(
    sortField: IndicatorProfileSortField = '',
    sortOrder: 1 | -1 = 1,
    pageSize: number = IndicatorProfileDefnService.PAGE_SIZE
  ): Observable<{ items: IndicatorProfileRow[]; paging: Paging; truncated: boolean }> {
    return this.dictionaryService
      .getDictionary(
        Dictionary.IndicatorProfiles137,
        {
          Filter: DictFilter.IndicatorProfileDefnRuleType,
          Input: '',
          DisplayFields: DictDisplayFields.IndicatorProfiles,
          FunctionCode: MidasFunctions.DINP,
          ShowDeactivatedTerms: true,
          MaxToReturn: IndicatorProfileDefnService.MAX_TO_RETURN,
          PageSize: pageSize,
          UserOID: this.authenticationService.getUser()?.OID ?? 0,
          EpisodeOID: 0,
          Fetch: DictFetch.DefaultValue,
          SortColumn: IndicatorProfileDefnService.SORT_COLUMN_INDEX[sortField] ?? 2,
          SortColumnDirection: sortOrder === 1 ? SortColumnDirection.Ascending : SortColumnDirection.Descending,
        },
        true
      )
      .pipe(map((response) => this.toProfilePage(response)));
  }

  /**
   * AB#1790102 (second pass): the **search** (committed non-empty text) case — a bulk fetch, same one-call
   * shape `loadAllProfiles` already uses for the unsearched case, just with `Input`/`SearchColumn: 'Both'`
   * added so Cache searches both the Code and Description indices ("Search by name or code"). Deliberately
   * does not try to paginate server-side: per {@link loadProfilesPage}'s own doc comment, `SearchColumn:
   * 'Both'` makes `NumResults` unusable for that — but a bulk fetch never reads `NumResults` for anything
   * (the caller uses `items.length` once everything is in hand), so the bug simply doesn't apply here.
   */
  searchAllProfiles(search: string): Observable<{ items: IndicatorProfileRow[]; truncated: boolean }> {
    return this.dictionaryService
      .getDictionary(
        Dictionary.IndicatorProfiles137,
        {
          Filter: DictFilter.IndicatorProfileDefnRuleType,
          Input: `[${search.trim()}`,
          DisplayFields: DictDisplayFields.IndicatorProfiles,
          FunctionCode: MidasFunctions.DINP,
          ShowDeactivatedTerms: true,
          MaxToReturn: IndicatorProfileDefnService.MAX_TO_RETURN,
          UserOID: this.authenticationService.getUser()?.OID ?? 0,
          EpisodeOID: 0,
          Fetch: DictFetch.DefaultValue,
          SearchColumn: 'Both',
        },
        false
      )
      .pipe(map((response) => this.toProfileRows(response)));
  }

  /**
   * The whole list in one call — the `RPTRK`/`report-document-definition.component.ts` landing-list pattern
   * (`fetchReportDocumentSet`): one `DictLookupExecute` with a high `MaxToReturn` and no `PageSize`, so search,
   * sort and paging all become the component's job over an in-memory array instead of a server round trip per
   * keystroke/page. `DisplayFields: IndicatorProfiles` (D-32, now real — Cache returns `ProfileTitle`/
   * `DateLastUpdate` for this display-fields set) is what `toProfileRows` reads `Title`/`LastModified` from;
   * the plain `DictionaryService.getDictionary` default (`toPagedProfiles`) still gets blank cells, which is why
   * this is a new method rather than a parameter on the old one.
   *
   * Passes `paging=false` deliberately: `getDictionary` injects its own `DictLookupDefaultPageSize` (e.g. 50)
   * onto `PageSize` whenever `paging` is true and no `PageSize` is supplied, which would silently cap this
   * one-shot call below `MaxToReturn` regardless of how many rows actually matched.
   */
  loadAllProfiles(): Observable<{ items: IndicatorProfileRow[]; truncated: boolean }> {
    return this.dictionaryService
      .getDictionary(
        Dictionary.IndicatorProfiles137,
        {
          Filter: DictFilter.IndicatorProfileDefnRuleType,
          Input: '',
          DisplayFields: DictDisplayFields.IndicatorProfiles,
          FunctionCode: MidasFunctions.DINP,
          ShowDeactivatedTerms: true,
          MaxToReturn: IndicatorProfileDefnService.MAX_TO_RETURN,
          UserOID: this.authenticationService.getUser()?.OID ?? 0,
          EpisodeOID: 0,
          Fetch: DictFetch.DefaultValue,
        },
        false
      )
      .pipe(map((response) => this.toProfileRows(response)));
  }

  // ---------------------------------------------------------------------------
  // Record operations
  // ---------------------------------------------------------------------------

  /**
   * Loads one profile and **takes the record lock** unless in inquiry mode — the lock rides the payload as
   * `LockID`/`LockMessage` (legacy `HandleLockInfo`, :749).
   *
   * `InquiryMode` is derived from the function code, never from a component flag. `DINP` has no inquiry sibling,
   * so `getViewFromEdit('DINP')` is `''` and this is always an editing load — read-only is reached only through
   * lock contention, which the component announces (`D-9`).
   *
   * `profOID = 0` returns **null by design** (`ServerFactory.vb:7029`) and is called anyway on the Create path for
   * its server-side effect of resetting the session crosstab node (legacy :978).
   */
  get(profOID: number, functionCode: MidasFunctions = MidasFunctions.DINP): Observable<IndicatorProfiles | null> {
    const inquiryCode = this.authenticationService?.cmFunctions?.getViewFromEdit(functionCode);
    const inquiry = !!inquiryCode && inquiryCode === functionCode;
    return this.api.indicatorProfileDefnGet(profOID, inquiry) as Observable<IndicatorProfiles | null>;
  }

  /** Saves. Returns the saved `^MIDIC(137)` OID. The server commits a reserved auto-assigned Code on success. */
  set(profile: IndicatorProfiles): Observable<number> {
    return (this.api.indicatorProfileDefnSet(profile) as Observable<number>).pipe(map((oid) => Number(oid) || 0));
  }

  /** Hard delete (profiles are destroyed, not deactivated — `D-16`). */
  delete(profOID: number): Observable<boolean> {
    return (this.api.indicatorProfileDefnDelete(profOID) as Observable<boolean>).pipe(map((result) => result === true));
  }

  /** Duplicate / Copy From — the source's whole graph with `OID` 0 and `Name`/`Code` blanked server-side (`D-14`). */
  copy(profOID: number): Observable<IndicatorProfiles | null> {
    return this.api.indicatorProfileDefnCopy(profOID) as Observable<IndicatorProfiles | null>;
  }

  /** One crosstab variable — carries `DictionaryNumber` (≠0 ⇒ dictionary values, 0 ⇒ free text). */
  ctvGet(ctvOID: number): Observable<IndicatorProfilesCrosstabVariables | null> {
    return this.api.indicatorProfileDefnCTVGet(ctvOID) as Observable<IndicatorProfilesCrosstabVariables | null>;
  }

  /**
   * Rebuilds the session crosstab node after an indicator mutation. The result is the OID of a crosstab variable
   * that just became invalid for the profile (the caller removes that row), or 0.
   */
  ctvModify(oldOID: number, newOID: number): Observable<number> {
    return (this.api.indicatorProfileDefnCTVModify(oldOID || 0, newOID || 0) as Observable<number>).pipe(
      map((oid) => Number(oid) || 0)
    );
  }

  /** Clears the session crosstab node. */
  ctvClear(): Observable<boolean> {
    return (this.api.indicatorProfileDefnCTVClear() as Observable<boolean>).pipe(map((r) => r === true));
  }

  /**
   * Every crosstab variable currently valid for this session's selected indicators — legacy's own
   * `grdCrosstabVariables.Columns(0).DictLookup.LookupID = SessionID` (`IndicatorProfileDefn.vb:1004`), rebuilt
   * server-side by `ctvModify`/`ctvClear` as indicators change. Fetched as a single `DictLookupExecute` (no
   * `PageSize`) rather than per-row, so the editor can render the whole set as a checklist instead of a
   * pick-one-at-a-time lookup.
   */
  listAvailableCrosstabVariables(): Observable<DictTerm[]> {
    return this.dictionaryService
      .getDictionary(Dictionary.IndicatorProfileDefnCrosstabs, { Input: '' }, false)
      .pipe(
        map((response) => {
          const headers: string[] = response?.ColumnHeaders ?? [];
          const nameIndex = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
          const nameHeader = headers[nameIndex >= 0 ? nameIndex : 0];
          const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');
          const rows = (response?.Results?.Dict ?? []) as unknown as Record<string, string>[];
          return rows
            .map(
              (row): DictTerm => ({
                OID: Number(row?.OID ?? 0) || 0,
                Name: String(row?.DisplayValue ?? (nameHeader ? row?.[nameHeader] ?? '' : '')).trim(),
                Code: codeHeader ? String(row?.[codeHeader] ?? '') : '',
              })
            )
            .filter((term) => term.OID > 0);
        })
      );
  }

  /** How the "Values for <x>" dictionary list must be looked up for a crosstab variable. */
  ctvValuesLookup(dictionaryNumber: number, ctvOID: number): Observable<IndicatorProfileCTVValuesLookup> {
    if (!dictionaryNumber) {
      return of({ Dictionary: undefined, LookupID: undefined });
    }
    return this.api.indicatorProfileDefnCTVValuesLookup(
      dictionaryNumber,
      ctvOID || 0
    ) as Observable<IndicatorProfileCTVValuesLookup>;
  }

  /** The save-time referential check (legacy :813-832) in one call. Returns the indicator OIDs that no longer exist. */
  deletedIndicators(indicatorOIDs: number[]): Observable<number[]> {
    const oids = Array.from(new Set((indicatorOIDs ?? []).filter((oid) => oid > 0)));
    if (!oids.length) {
      return of([] as number[]);
    }
    return (this.api.indicatorProfileDefnDeletedIndicators(oids) as Observable<number[]>).pipe(
      map((result) => (result ?? []).map((oid) => Number(oid) || 0).filter((oid) => oid > 0))
    );
  }

  /** Soft duplicate-name check. Returns the Code of the profile already using `name`, or ''. Warn, never block. */
  nameDuplicate(name: string, currentOID: number): Observable<string> {
    return (
      this.api.indicatorProfileDefnNameCheckDuplicate(name ?? '', currentOID || 0) as Observable<string>
    ).pipe(map((code) => `${code ?? ''}`));
  }

  /**
   * AB#1783026: a true inline duplicate-Code check, hand-spliced into the generated client the same way
   * this controller's other new endpoints were (see this file's header doc) — deliberately not legacy's
   * own Save-time popup + auto-restore (`MaintenanceBaseForm.vb` `FormDataSave`), per the user's explicit
   * choice to deviate from legacy for this field.
   */
  codeDuplicate(code: string, currentOID: number): Observable<string> {
    return (
      this.api.indicatorProfileDefnCodeCheckDuplicate(code ?? '', currentOID || 0) as Observable<string>
    ).pipe(map((duplicateName) => `${duplicateName ?? ''}`));
  }

  /**
   * Releases the record lock `…Get` took. Legacy releases through the generic `LockRelease` (base class,
   * `MaintenanceBaseForm.vb:223`), which is `core/Unlock` — **not** `lockingService.removeLock`, which posts to
   * `UnlockFunction`, a different server routine.
   */
  releaseLock(lockId: number): Observable<boolean> {
    if (!lockId) {
      return of(true);
    }
    return (this.coreApi.unlock(lockId) as Observable<boolean>).pipe(map((result) => result === true));
  }

  /** Reserves the next Code for a brand-new profile (legacy `CodeAutoAssign`, `MaintenanceBaseForm.vb:470-475`). */
  reserveCode(): Observable<string> {
    return this.dictionaryService.getAutoAssignCode(Dictionary.IndicatorProfiles137).pipe(map((code) => `${code ?? ''}`));
  }

  /** Hands back an unused reservation (legacy `CodeAutoAssignCancel`) — every non-saving exit must call it. */
  cancelReservedCode(code: string): Observable<string> {
    if (!code) {
      return of('');
    }
    return this.dictionaryService.cancelAutoAssignCode(Dictionary.IndicatorProfiles137, code);
  }

  /** Tells any listener (the landing grid) that a profile changed. */
  notifyProfileChanged(profOID: number): void {
    this.profileChanged.next(profOID || 0);
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * `DictLookupResults.Results` is a serialised DataSet: the rows are under `Results.Dict` and every cell is keyed
   * by the dictionary's own `ColumnHeaders`, so the name/code columns are resolved by header — the same parse
   * `dictlookup.component.ts` and `UserDefinitionService.parseLookup` use. `Description` holds the term's name.
   */
  private toPagedProfiles(response: DictLookupResults): {
    items: IndicatorProfileRow[];
    paging: Paging;
    truncated: boolean;
  } {
    const headers: string[] = response?.ColumnHeaders ?? [];
    const rows = (response?.Results?.Dict ?? []) as unknown as Record<string, string>[];
    const nameIndex = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    const nameHeader = headers[nameIndex >= 0 ? nameIndex : 0];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');

    const items = rows
      .map(
        (row): IndicatorProfileRow => ({
          OID: Number(row?.OID ?? 0) || 0,
          Code: codeHeader ? String(row?.[codeHeader] ?? '') : '',
          Name: String(row?.DisplayValue ?? (nameHeader ? row?.[nameHeader] ?? '' : '')).trim(),
          // PROVISION (D-32): not on the dictionary term yet — the cells render blank until Cache returns them.
          Title: '',
          LastModified: '',
        })
      )
      .filter((item) => item.OID > 0);

    const numResults = response?.NumResults ?? 0;
    return {
      items,
      paging: {
        TotalCases: numResults,
        TotalBatches: response?.PageCount ?? 0,
        BatchNumber: response?.CurrentPage ?? 1,
        WorkID: response?.WorkID ?? 0,
        SelectedBatch: response?.CurrentPage ?? 1,
      },
      // "No silent caps": the lookup stops at MaxToReturn, so a count at the cap means there may be more.
      truncated: numResults >= IndicatorProfileDefnService.MAX_TO_RETURN,
    };
  }

  /**
   * Same `Results.Dict` parse as `toPagedProfiles`, plus `Title`/`LastModified` — real now that
   * `DisplayFields: IndicatorProfiles` is requested (`DictLookupExecute`/`ServerMethods.DictLookupExecute`
   * with `DictNum IndicatorProfiles` returns `OID / DisplayValue / Name / Code / Title / LastModified`, per the
   * Cache team). Matched by header name, same `.toUpperCase()` convention as the existing `CODE`/`DESCRIPTION`
   * lookups here, so a header-casing change on the Cache side doesn't silently blank the column again.
   */
  private toProfileRows(response: DictLookupResults): { items: IndicatorProfileRow[]; truncated: boolean } {
    const headers: string[] = response?.ColumnHeaders ?? [];
    const rows = (response?.Results?.Dict ?? []) as unknown as Record<string, string>[];
    const nameIndex = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    const nameHeader = headers[nameIndex >= 0 ? nameIndex : 0];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');
    const titleHeader = headers.find((header) => header?.toUpperCase() === 'TITLE');
    // Cache returns this header as "Last Modified" (with a space), not "LastModified".
    const lastModifiedHeader = headers.find((header) => header?.toUpperCase().replace(/\s+/g, '') === 'LASTMODIFIED');

    const items = rows
      .map(
        (row): IndicatorProfileRow => ({
          OID: Number(row?.OID ?? 0) || 0,
          Code: codeHeader ? String(row?.[codeHeader] ?? '') : '',
          Name: String(row?.DisplayValue ?? (nameHeader ? row?.[nameHeader] ?? '' : '')).trim(),
          Title: titleHeader ? String(row?.[titleHeader] ?? '') : '',
          LastModified: lastModifiedHeader ? String(row?.[lastModifiedHeader] ?? '') : '',
        })
      )
      .filter((item) => item.OID > 0);

    const numResults = response?.NumResults ?? items.length;
    return {
      items,
      truncated: numResults >= IndicatorProfileDefnService.MAX_TO_RETURN,
    };
  }

  /**
   * AB#1790102: {@link toPagedProfiles}'s paging-contract parse, plus {@link toProfileRows}'s Title/Last
   * Modified header extraction — the shape {@link loadProfilesPage} and {@link pageProfiles} both need. A
   * new method rather than changing either existing parser, so neither's own passing spec cases move.
   */
  private toProfilePage(response: DictLookupResults): {
    items: IndicatorProfileRow[];
    paging: Paging;
    truncated: boolean;
  } {
    const headers: string[] = response?.ColumnHeaders ?? [];
    const rows = (response?.Results?.Dict ?? []) as unknown as Record<string, string>[];
    const nameIndex = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    const nameHeader = headers[nameIndex >= 0 ? nameIndex : 0];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');
    const titleHeader = headers.find((header) => header?.toUpperCase() === 'TITLE');
    // Cache returns this header as "Last Modified" (with a space), not "LastModified".
    const lastModifiedHeader = headers.find((header) => header?.toUpperCase().replace(/\s+/g, '') === 'LASTMODIFIED');

    const items = rows
      .map(
        (row): IndicatorProfileRow => ({
          OID: Number(row?.OID ?? 0) || 0,
          Code: codeHeader ? String(row?.[codeHeader] ?? '') : '',
          Name: String(row?.DisplayValue ?? (nameHeader ? row?.[nameHeader] ?? '' : '')).trim(),
          Title: titleHeader ? String(row?.[titleHeader] ?? '') : '',
          LastModified: lastModifiedHeader ? String(row?.[lastModifiedHeader] ?? '') : '',
        })
      )
      .filter((item) => item.OID > 0);

    const numResults = response?.NumResults ?? 0;
    return {
      items,
      paging: {
        TotalCases: numResults,
        TotalBatches: response?.PageCount ?? 0,
        BatchNumber: response?.CurrentPage ?? 1,
        WorkID: response?.WorkID ?? 0,
        SelectedBatch: response?.CurrentPage ?? 1,
      },
      truncated: numResults >= IndicatorProfileDefnService.MAX_TO_RETURN,
    };
  }
}
