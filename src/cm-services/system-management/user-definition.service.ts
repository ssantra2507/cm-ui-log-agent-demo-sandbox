import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Configuration,
  DictFetch,
  DictFilter,
  Dictionary,
  DictLookupResults,
  MidasFunctions,
  SortColumnDirection,
  UserDefinitionLookup as ApiUserDefinitionLookup,
  UserDefinitionService as UserDefinitionApiService,
  UserDefn,
} from 'projects/cm-midas-api';
import { UserDefnSystemSecurities } from 'projects/cm-midas-api/model/userDefnSystemSecurities';
import { UserDefnTreeNodeDefinitions } from 'projects/cm-midas-api/model/userDefnTreeNodeDefinitions';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Paging } from 'src/cm-model/public-api';
import {
  DeactivateUserRequest,
  DictTermRef,
  SaveUserDefinitionRequest,
  SaveUserDefinitionResult,
  UserDefinitionLookup,
  UserDefinitionLookupItem,
  UserDefnRecord,
  UserDefnSystemSecuritiesResult,
  UserDefnTreeNodeDefinitionsResult,
} from 'src/cm-model/user-definition';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';

/**
 * Data access for System Management -> System/User Securities -> User Definition (legacy
 * `SystemManager/UserDefinition.vb` with `Context.User`, function code `DP`).
 *
 * Server side: `Midas.WebAPI/Controllers/UserDefinitionController.cs`.
 *
 * Wraps the generated `UserDefinitionService` client (`projects/cm-midas-api`, produced by
 * `projects/cm-midas-api/build.bat`) rather than exposing it directly, so this file's own public
 * surface — the one every component in this module imports — never has to change shape just because the
 * generated client was regenerated. `SessionId` on the save/deactivate commands is populated server-side
 * from the auth token (`UserDefinitionController.cs`); the client never sets it.
 *
 * One method per endpoint, no business logic. Deliberately **no `catchError` anywhere**: every call here
 * is either the record load, a write, or a pick list the screen is built around, and on each of them
 * "empty" and "the read failed" are different facts the caller has to be able to tell apart. Swallowing
 * a failed securities read in particular would render an empty security tree, which a user could then
 * save — revoking every permission the record had.
 */
@Injectable({
  providedIn: 'root',
})
export class UserDefinitionService {
  private api = inject(UserDefinitionApiService);
  private http = inject(HttpClient);
  private config = inject(Configuration);
  private dictionaryService = inject(DictionaryService);
  private authenticationService = inject(AuthenticationService);

  /**
   * Loads one user and **takes the record lock** — the lock rides the response as `LockID` /
   * `LockMessage`, exactly as legacy's `UserDefnGet` does (UserDefinition.vb:3257).
   *
   * `userOID = 0` is the new-record call, not an error, and it is legacy's own Add path (:3661-3672). The
   * underlying `UserDefnGet(0, ...)` does **not** allocate a blank record — it returns a real, populated
   * user row — so the server blanks it and returns only the lock, exactly as legacy discards the data and
   * keeps `LockID`/`LockMessage`. Anything arriving here for a 0 OID is therefore already empty; do not
   * re-add a "populate from the response" step. A non-empty `LockMessage` on that call is legacy's
   * abort-the-Add condition, so the caller must check it rather than assuming a 0 OID cannot contend.
   *
   * `Password` always arrives empty — the server scrubs it. Nothing here re-derives a placeholder; that
   * is presentation and belongs to the component.
   */
  getUser(userOID: number): Observable<UserDefnRecord> {
    return (this.api.getUserDefinition(userOID) as Observable<UserDefn>).pipe(
      map(response => this.normalizeUser(response))
    );
  }

  /**
   * Saves the record. A refusal comes back as `Saved: false` with one reason member populated — callers
   * branch on `Saved`, never on whether a message string is empty (CF-008).
   */
  saveUser(
    request: SaveUserDefinitionRequest
  ): Observable<SaveUserDefinitionResult> {
    return (this.api.saveUserDefinition({
      User: request?.User as unknown as UserDefn,
      NewPassword: request?.NewPassword,
      IsDeactivating: request?.IsDeactivating === true,
      ConfirmedNoSecurities: request?.ConfirmedNoSecurities === true,
      ConfirmedBlankAccess: request?.ConfirmedBlankAccess === true,
    }) as Observable<SaveUserDefinitionResult>).pipe(
      map(response => this.normalizeSaveResult(response))
    );
  }

  /**
   * Deactivates the user — the soft delete: `UserID` and `Password` are cleared on the **same OID** and
   * the row survives. `LockedOut` is not touched; it is an independent flag.
   *
   * Reactivation has no endpoint of its own: it is {@link saveUser} with a non-blank `UserID`, which is
   * exactly how legacy reactivates too.
   */
  deactivateUser(request: DeactivateUserRequest): Observable<SaveUserDefinitionResult> {
    return (
      this.api.deactivateUserDefinition({
        User: request?.User as unknown as UserDefn,
        DeleteReminderNotes: request?.DeleteReminderNotes === true,
      }) as Observable<SaveUserDefinitionResult>
    ).pipe(
      map(response => this.normalizeSaveResult(response))
    );
  }

  /** Releases the lock the GET acquired. Must run on every exit path or the next user is locked out. */
  releaseLock(lockId: number): Observable<boolean> {
    return (this.api.releaseUserDefinitionLock(lockId) as Observable<boolean>).pipe(
      map(response => response === true)
    );
  }

  /**
   * Checks if a User ID (or, in Role context, a Role ID) is already in use. Used for inline validation to
   * provide immediate feedback rather than failing the save. Returns true if the ID exists (is taken), false
   * if available.
   *
   * AB#1775149 — `context` is required because legacy switches the duplicate-lookup's dictionary filter at
   * runtime depending on context (`UserDefinition.vb:3085-3089`: `DictFilter.UserDefnRole` for Role,
   * `DictFilter.UserDefnCheckProduct` for User). Omitting it always checked the User-scoped slice, so a
   * colliding Role ID never surfaced as a duplicate.
   *
   * @param userId The User ID / Role ID to check (will be trimmed and upper-cased server-side to match legacy)
   * @param excludeOID The OID of the current record being edited (to exclude from the check). Pass 0 for new records.
   * @param context 'U' for User Definition, 'R' for Role Definition. Defaults to 'U'.
   */
  checkUserIdExists(userId: string, excludeOID: number = 0, context: 'U' | 'R' = 'U'): Observable<boolean> {
    const basePath = this.config.basePath || '';
    return this.http
      .get<{ exists: boolean; oid: number }>(
        `${basePath}/api/UserDefinition/check-userid`,
        {
          params: {
            userId: userId ?? '',
            excludeOID: excludeOID.toString(),
            context
          }
        }
      )
      .pipe(map(response => response?.exists === true));
  }

  /**
   * Checks if a Name is already in use by another user. Legacy: `dicDesc_Validating`
   * (UserDefinition.vb:3751) -> `MaintenanceBaseForm.dicDesc_Validating` (:363) ->
   * `Utilities.NameCheckDuplicate` (:920) against `Dictionary.UserDefn_2006`. Routed through the
   * generated client (`checkUserDefinitionNameExists`), not a raw `HttpClient` call — unlike
   * {@link checkUserIdExists}, whose endpoint predates the client's last regeneration.
   *
   * @param name The Name to check (trimmed server-side).
   * @param excludeOID The OID of the current user being edited (to exclude from the check). Pass 0 for new users.
   */
  checkNameExists(name: string, excludeOID: number = 0): Observable<boolean> {
    return (this.api.checkUserDefinitionNameExists(name, excludeOID) as Observable<boolean>).pipe(
      map(response => response === true)
    );
  }

  /** `ValEUMEmail`'s own argument guards, returned in the same slot as a user name — not duplicates. */
  private static readonly EUM_EMAIL_GUARD_ANSWERS = ['EUM EMAIL IS NULL', 'INVALID USER LFN'];

  /**
   * Is this EUM Email/UPN already used by another user? Returns the other user's name, or `''` when the
   * address is free. Caché: `$$ValEUMEmail^mmEUMUtil`.
   *
   * Routed through the generated client (`checkEUMEmailDuplicate`).
   *
   * @param eumEmail The address to check (case-insensitive).
   * @param excludeOID OID of the record being edited, so it does not match itself. 0 for a new user.
   */
  checkEUMEmailDuplicate(eumEmail: string, excludeOID: number = 0): Observable<string> {
    return (this.api.checkEUMEmailDuplicate(eumEmail ?? '', excludeOID) as Observable<{ duplicateUserName: string }>)
      .pipe(
        map(response => `${response?.duplicateUserName ?? ''}`.trim()),
        map(answer =>
          UserDefinitionService.EUM_EMAIL_GUARD_ANSWERS.includes(answer.toUpperCase()) ? '' : answer
        )
      );
  }

  /** Every security the site defines, with each one's loaded `SubLevelSecurity`. */
  getSecurities(): Observable<UserDefnSystemSecuritiesResult> {
    return (this.api.getUserDefinitionSecurities() as Observable<UserDefnSystemSecurities>).pipe(
    map((response) => ({
      SystemSecurities: (response.SystemSecurities ?? []).map((security) => ({
          IndependentNode: security?.IndependentNode ?? '',
          Security: {
          Code: security?.Security?.Code ?? '',
          Name: security?.Security?.Name ?? '',
          OID: security?.Security?.OID ?? 0,
          },
          SecurityCode: security?.SecurityCode ?? '',
          SubLevelSecurity: security?.SubLevelSecurity ?? '',
        })),
      }))
    );
  }

  /** The parent/child edges that give the securities their tree shape. */
  getTreeDefinitions(): Observable<UserDefnTreeNodeDefinitionsResult> {
  return (
    this.api.getUserDefinitionTreeDefinitions() as Observable<UserDefnTreeNodeDefinitions>
  ).pipe(
    map((response) => ({
      TreeNodeDefinition: (response.TreeNodeDefinition ?? []).map((definition) => ({
        ActionContradictsLabel: definition?.ActionContradictsLabel ?? '',
        ChildName: definition?.ChildName ?? '',
        ChildOID: definition?.ChildOID ?? 0,
        IndependentNode: definition?.IndependentNode ?? '',
        Order: definition?.Order ?? 0,
        ParentName: definition?.ParentName ?? '',
        ParentOID: definition?.ParentOID ?? 0,
        TreeBranchOIDs: definition?.TreeBranchOIDs ?? [],
        UserSecurity: {
          IndependentNode: definition?.UserSecurity?.IndependentNode ?? '',
          Security: this.term(definition?.UserSecurity?.Security),
          SecurityCode: definition?.UserSecurity?.SecurityCode ?? '',
          SubLevelSecurity: definition?.UserSecurity?.SubLevelSecurity ?? '',
        },
      })),
      }))
    );
  }
  /**
   * True when the signed-in user may only reach PASSWORD CHANGE/RESET here. When true the security trees
   * are not shown **and** the edited user's existing securities must be preserved untouched on save
   * (legacy UserDefinition.vb:3447-3449) — a narrower permission than the `DP` function code itself.
   */
  hasPasswordSecurityOnly(): Observable<boolean> {
    return (this.api.getUserDefinitionHasPasswordSecurityOnly() as Observable<boolean>).pipe(
      map(response => response === true)
    );
  }

  /** Reminder-note count, for the Deactivate prompt. */
  getReminderNoteCount(userOID: number): Observable<number> {
    return this.api.getUserDefinitionReminderNoteCount(userOID) as Observable<number>;
  }


  /**
   * One dictionary-backed pick list, complete (the server asks for up to 9999 rows). Flattens
   * `DictLookupResults` to the three fields every caller needs.
   *
   * `DictLookupResults.Results` is a **`System.Data.DataSet`**, not an array (ServerClasses.vb:1150), so
   * the rows arrive under the table name — `Results.Dict` — and every cell is a **string**. This is the
   * same shape `dictlookup.component.ts:335` (`dictionaryResponse.Results.Dict`) reads, and reading
   * `Results` as a flat array is why the list rendered empty on a 200 response. The display column is
   * `Description` for most dictionaries and `Name` for a few — `logicalName()` in that component treats
   * the two as the same field, so both are accepted here.
   */
  getLookup(lookup: UserDefinitionLookup, search?: string): Observable<UserDefinitionLookupItem[]> {
    return (
      this.api.getUserDefinitionLookup(
        lookup as unknown as ApiUserDefinitionLookup,
        search
      ) as Observable<DictLookupResults>
    ).pipe(
      map(response => this.parseLookup(response))
    );
  }

  /**
   * Pre-populates the LDAP cache in the server session so that `<cm-dictionary dictionary="LDAPList1">`
   * can work. The standard dictionary lookup expects `^TPO("SESSION",SessionID,"LDAPList",...)` to already
   * be populated, which only happens if `UserDefinitionController.GetLookup(NetworkUsers)` is called first.
   * This method makes that pre-population call, discards the results, and returns void — the side effect
   * (populated session global) is the point. Must be called during component initialization, before the
   * user clicks into the Network ID field. See `mmDictLU.MAC:462` and `UserDefinitionController.cs:398`.
   */
  primeNetworkUsersCache(): Observable<void> {
    return this.getLookup(UserDefinitionLookup.NetworkUsers, '').pipe(
      map((): void => undefined)
    );
  }

  /**
   * Resolves lookup rows by **`ColumnHeaders`**, not by fixed key names. Every cell but `OID` is keyed by
   * the dictionary's own raw header, which differs per dictionary, so `row.Name` is empty for any
   * dictionary whose display column is called something else. Two naming quirks are absorbed here, both
   * the same ones `dictionary-maintenance.component.ts:2760-2771` and `dictlookup.component.ts:370`
   * absorb: **"Description" holds the term's name**, and a dictionary with no `Description` header puts
   * the name in its first column.
   */
  private parseLookup(response: DictLookupResults): UserDefinitionLookupItem[] {
    const headers: string[] = response?.ColumnHeaders ?? [];
    const rows = (response?.Results?.Dict ?? []) as unknown as Record<string, string>[];

    const nameIndex = headers.findIndex((header) => header?.toUpperCase() === 'DESCRIPTION');
    const nameHeader = headers[nameIndex >= 0 ? nameIndex : 0];
    const codeHeader = headers.find((header) => header?.toUpperCase() === 'CODE');

    return rows
      .map((row) => ({
        Code: codeHeader ? String(row?.[codeHeader] ?? '') : '',
        Name: String(row?.DisplayValue ?? (nameHeader ? row?.[nameHeader] ?? '' : '')).trim(),
        // Quoted in the DataSet JSON, so coerce rather than trusting a declared number type — a string
        // OID would reach the detail route and the copyFrom query param unparsed.
        OID: Number(row?.OID ?? 0) || 0,
      }))
      .filter((item) => item.OID > 0);
  }

  /**
   * Legacy's own `frmExpandedDLU` request for `UserDefn_2006`/`UserDefnCheckProduct` sends
   * `MaxToReturn: 10000` and `PageSize: 500`. The WebAPI's configured defaults
   * (`Settings.DictLookupMaxToReturn`/`DictLookupDefaultPageSize`, surfaced to the client as
   * `authenticationService.Config.*` and applied by `DictionaryService.getDictionary` when neither is
   * passed) are `1000`/`50` today — a site-wide value shared by every dictionary picker in the app, not
   * something to override globally just to match this one screen. Passed explicitly in
   * {@link searchUsers} instead, so only the User Definition list gets legacy's numbers.
   */
  private static readonly LEGACY_MAX_TO_RETURN = 10000;
  private static readonly LEGACY_PAGE_SIZE = 500;

  /**
   * `SortColumn` on `DictLookupParameters` indexes the Cache-side DataSet's own columns, not the two
   * names `ColumnHeaders` exposes — the DataSet's column 0 is `OID` (`parseRowForDisplay`'s "the OID is
   * always the first piece of the row"), so `Code` is 1 and `Description`/Name is 2. Confirmed against a
   * captured legacy `DictLookupExecute` request for this exact dictionary/filter. `0` itself is legacy's
   * own "no explicit column" sentinel for an unsorted initial load (its very first request sends
   * `SortColumn: 0`/`SortColumnDirection: Descending`) — not a real sort by `OID`, and not reproduced
   * here: this screen's grid always shows an explicit Name-ascending arrow by default, so its first
   * request sends that sort for real (`SortColumn: 2`, `Ascending`) rather than legacy's unsorted `0`.
   */
  private static readonly SORT_COLUMN_INDEX: Record<'Name' | 'Code', number> = { Code: 1, Name: 2 };

  /**
   * Server-side paginated search over `UserDefn_2006`, shared by both the User Definition and Role
   * Definition list views — same dictionary, same request shape, only `Filter` differs
   * (`UserDefnCheckProduct` vs `UserDefnActiveRoles`, the same split `getLookup`'s `ResolveLookup`
   * already draws for `Users`/`Roles`). Through `core/dictionarylookup` instead of
   * `UserDefinition/lookup/{lookup}`: that endpoint always sends `MaxToReturn = 9999` with no `PageSize`,
   * so it can only ever return everything in one call (see `UserDefinitionController.cs:GetLookup`).
   * `DictionaryService.getDictionary(..., paging: true)` sets `PageSize` from the site's configured
   * default, which is what makes the Cache side actually page and hand back a `WorkID`
   * {@link pageUserDefnList} can walk with Next/Previous.
   *
   * `FunctionCode`/`ShowDeactivatedTerms` are passed explicitly because `core/dictionarylookup`
   * (`CoreController.DictionaryLookup`) does not default either one — unlike `GetLookup`, which already
   * hardcoded `FunctionCode = DP` server-side. Legacy's own `frmExpandedDLU` request for this exact
   * dictionary/filter sends both (`FunctionCode: DP`, `ShowDeactivatedTerms: true`); omitting them changes
   * the actual row set the filter returns, not just its order.
   *
   * `UserOID`/`EpisodeOID`/`Fetch` are also on legacy's request. `LookupID` is deliberately **not**
   * sent — `CoreController.DictionaryLookup` already defaults it from `this.Token.SessionId` exactly the
   * way legacy's own `objDLU.LookupID = Globals.MidasObj.SessionID.ToString` does, so there is nothing
   * for the client to supply there. The other three have no such server-side default:
   * - `UserOID`: `this.authenticationService.getUser()?.OID`, the same accessor
   *   `errorLogging.service.ts` already uses for this exact field.
   * - `EpisodeOID`: legacy always sends `0` here (Users/Roles is not an episode-scoped lookup); explicit
   *   rather than relying on the field being merely absent from the JSON body.
   * - `Fetch`: legacy always sends `DefaultValue` (no fetch-shape override); same reasoning.
   *
   * `sortField`/`sortOrder` are sent as `SortColumn`/`SortColumnDirection` so a grid-column-header click
   * re-sorts the whole result set server-side, not just whatever page happens to be loaded — matching
   * legacy's own picker, where every sort change is a fresh `DictLookupExecute`. {@link pageUserDefnList}
   * needs no equivalent parameter: Next/Previous walk the `WorkID` the Cache side already built *from*
   * this call's sort, so the sort stays in effect across pages without being re-sent.
   */
  private searchUserDefn(
    filter: DictFilter,
    search: string,
    sortField: 'Name' | 'Code',
    sortOrder: 1 | -1,
    pageSize?: number
  ): Observable<{ items: UserDefinitionLookupItem[]; paging: Paging }> {
    return this.dictionaryService
      .getDictionary(
        Dictionary.UserDefn2006,
        {
          Filter: filter,
          // Legacy's own search box defaults to the literal text "?" and treats it as equivalent to
          // empty everywhere it actually filters (frmExpandedDLU.vb:1103, 1323) — but that unresolved
          // "?" is still what rides the very first request, before the user types anything.
          // The "[" prefix tells Cache/IRIS to do "contains" search instead of "starts with"
          // (frmExpandedDLU.vb:1104, dictlookup.component.ts:432-435). So "[TLB" finds "TLB", "TLB_NONSM"
          // (Code contains "TLB") and "Travis L. Baker" (Name contains "TLB").
          Input: search.trim() ? `[${search.trim()}` : '?',
          FunctionCode: MidasFunctions.DP,
          ShowDeactivatedTerms: true,
          MaxToReturn: pageSize ?? UserDefinitionService.LEGACY_MAX_TO_RETURN,
          PageSize: pageSize ?? UserDefinitionService.LEGACY_PAGE_SIZE,
          UserOID: this.authenticationService.getUser()?.OID ?? 0,
          EpisodeOID: 0,
          Fetch: DictFetch.DefaultValue,
          SortColumn: UserDefinitionService.SORT_COLUMN_INDEX[sortField],
          SortColumnDirection: sortOrder === 1 ? SortColumnDirection.Ascending : SortColumnDirection.Descending,
          // SearchColumn: "Both" tells Cache/IRIS to search BOTH the "C" index (Code) and "B" index (Description/Name)
          // (M2ALU.MAC:299-312). Normally Cache stops after finding matches in the first index; "Both" overrides
          // that and searches all indices. Combined with "[" contains prefix, it finds matches in both Code AND Name.
          // The WebAPI (CoreController.cs:114-126) then re-sorts to put exact matches first.
          //
          // TODO (AB#1773590 pagination follow-up): legacy's own captured request for this exact
          // dictionary/filter sends SearchColumn: "" where Angular sends "Both" — a gap between the two
          // that hasn't been reconciled yet. Temporarily set to '' here while isolating whether
          // CoreController.cs's "Both" branch (the only place a custom re-sort runs between IRIS and the
          // client) is implicated in a separate pagination symptom under investigation. '' is NOT a safe
          // permanent value: this screen's search box is explicitly "Search by name or user ID"
          // (user-definition-list.component.html:53-54; Role Definition's own "...or role ID" sibling has
          // the same contract), and per the comment above, Cache only searches ONE index without "Both"
          // — so '' silently stops matching on User ID/Code, not just Name. Must revert to 'Both' once
          // the investigation concludes, regardless of outcome.
          SearchColumn: search.trim() ? 'Both' : '',
        },
        true
      )
      .pipe(map((response) => this.toPagedUsers(response)));
  }

  /**
   * User Definition List View — {@link searchUserDefn} with the `Users` filter.
   * @param pageSize Optional page size override for two-phase bulk loads (defaults to LEGACY_PAGE_SIZE)
   */
  searchUsers(
    search: string = '',
    sortField: 'Name' | 'Code' = 'Name',
    sortOrder: 1 | -1 = 1,
    pageSize?: number
  ): Observable<{ items: UserDefinitionLookupItem[]; paging: Paging }> {
    return this.searchUserDefn(DictFilter.UserDefnCheckProduct, search, sortField, sortOrder, pageSize);
  }

  /**
   * Role Definition List View — {@link searchUserDefn} with the Role-scoped filter.
   *
   * AB#1776180 — `DictFilter.UserDefnActiveRoles` is active-only server-side and excludes deactivated
   * roles even with `ShowDeactivatedTerms: true` set, so a deactivated role vanished from the list
   * entirely instead of showing with a "Disabled" badge like a deactivated User does.
   * `DictFilter.UserDefnRole` is the correct Role-scoped filter — already proven the Role equivalent of
   * `UserDefnCheckProduct` by the duplicate-ID check above (AB#1775149, `:130-133`).
   * @param pageSize Optional page size override for two-phase bulk loads (defaults to LEGACY_PAGE_SIZE)
   */
  searchRoles(
    search: string = '',
    sortField: 'Name' | 'Code' = 'Name',
    sortOrder: 1 | -1 = 1,
    pageSize?: number
  ): Observable<{ items: UserDefinitionLookupItem[]; paging: Paging }> {
    return this.searchUserDefn(DictFilter.UserDefnRole, search, sortField, sortOrder, pageSize);
  }

  /**
   * Jumps to any page for the `WorkID` either {@link searchUsers} or {@link searchRoles} returned — the
   * numbered `<< < 1 2 3 … > >>` pager (`sympl-paginator`, `[compact]="true"`) always sends `'page'` with
   * the clicked page number; `'next'`/`'previous'` remain for any future caller that walks the cursor
   * one step at a time (the same `getBatch` the generic `DictLookupComponent` and `focus-search` already
   * use). One method for both lists: the `WorkID` cursor is Cache-side state from the original search
   * (filter, sort, and all), so paging never needs to know which list it came from.
   */
  pageUserDefnList(
    direction: 'next' | 'previous' | 'page',
    workID: number,
    page: number = 0
  ): Observable<{ items: UserDefinitionLookupItem[]; paging: Paging }> {
    return this.dictionaryService.getBatch(direction, workID, page).pipe(map((response) => this.toPagedUsers(response)));
  }

  private toPagedUsers(response: DictLookupResults): { items: UserDefinitionLookupItem[]; paging: Paging } {
    return {
      items: this.parseLookup(response),
      paging: {
        TotalCases: response?.NumResults ?? 0,
        TotalBatches: response?.PageCount ?? 0,
        BatchNumber: response?.CurrentPage ?? 1,
        WorkID: response?.WorkID ?? 0,
        SelectedBatch: response?.CurrentPage ?? 1,
      },
    };
  }

  /**
   * Fills in every member so the component never has to null-guard the record. The WebAPI serialises with
   * `NullValueHandling.Ignore`, so a null string is ABSENT from the JSON and arrives as `undefined` — and
   * an undefined child collection posted back would be indistinguishable from a deliberately emptied one.
   */
  /** `DictTerm` (generated, every field optional) -> `DictTermRef` (app model, every field required). */
  private term(value: { OID?: number; Name?: string; Code?: string } | undefined): DictTermRef {
    return {
      Code: value?.Code ?? '',
      Name: value?.Name ?? '',
      OID: value?.OID ?? 0,
    };
  }

  /**
   * Re-keys an array of one-field `{ [key]: DictTerm }` wrappers (every generated child-collection
   * shape below) onto the app model's `{ [key]: DictTermRef }` counterpart.
   */
  private mapTermList<K extends string>(
    items: Array<Partial<Record<K, { OID?: number; Name?: string; Code?: string }>>> | undefined,
    key: K
  ): Array<Record<K, DictTermRef>> {
    return (items ?? []).map((item) => ({ [key]: this.term(item?.[key]) }) as Record<K, DictTermRef>);
  }

  private normalizeUser(response: UserDefn): UserDefnRecord {
    const term = (value: { OID?: number; Name?: string; Code?: string } | undefined) => this.term(value);

    return {
      Active: response?.Active === true,
      AllEntryFacilities: response?.AllEntryFacilities === true,
      AllEntryOrganizations: response?.AllEntryOrganizations === true,
      AllEntryPayers: response?.AllEntryPayers === true,
      AllInquiryFacilities: response?.AllInquiryFacilities === true,
      AllInquiryOrganizations: response?.AllInquiryOrganizations === true,
      AllInquiryPayers: response?.AllInquiryPayers === true,
      AllowEmergencyAccess: response?.AllowEmergencyAccess === true,
      AllowUserToChangePassword: response?.AllowUserToChangePassword === true,
      AllReportingFacilities: response?.AllReportingFacilities === true,
      AllReportingOrganizations: response?.AllReportingOrganizations === true,
      CommCaseMgmtRestrictions: this.mapTermList(response?.CommCaseMgmtRestrictions, 'CommCaseMgmtRestriction'),
      Comments: response?.Comments ?? '',
      // Wire `Context` is the generated enum ('User'|'Role'); app model uses 'U'|'R'.
      Context: response?.Context === 'Role' ? 'R' : 'U',
      Dashboards: this.mapTermList(response?.Dashboards, 'Dashboard'),
      DateCopyrightLastDisplayed: response?.DateCopyrightLastDisplayed ?? '',
      EMailAddress: response?.EMailAddress ?? '',
      Employee: term(response?.Employee),
      EntryFacilities: this.mapTermList(response?.EntryFacilities, 'EntryFacilities'),
      EntryOrganizations: this.mapTermList(response?.EntryOrganizations, 'EntryOrganizations'),
      EntryPayers: this.mapTermList(response?.EntryPayers, 'EntryPayers'),
      EUMEmail: response?.EUMEmail ?? '',
      FailedLoginAttempts: response?.FailedLoginAttempts ?? '',
      FocusRestrictions: this.mapTermList(response?.FocusRestrictions, 'FocusRestrictions'),
      GraceLoginsUsed: response?.GraceLoginsUsed ?? '',
      IndicatorRestrictions: this.mapTermList(response?.IndicatorRestrictions, 'IndicatorRestrictions'),
      InquiryFacilities: this.mapTermList(response?.InquiryFacilities, 'InquiryFacilities'),
      InquiryOrganizations: this.mapTermList(response?.InquiryOrganizations, 'InquiryOrganizations'),
      InquiryPayers: this.mapTermList(response?.InquiryPayers, 'InquiryPayers'),
      InterqualSQLServerLoginID: response?.InterqualSQLServerLoginID ?? '',
      InterqualSQLServerPassword: response?.InterqualSQLServerPassword ?? '',
      LastLoginDate: response?.LastLoginDate ?? '',
      LastLoginTime: response?.LastLoginTime ?? '',
      LockedOut: response?.LockedOut === true,
      LockID: response?.LockID ?? 0,
      LockMessage: response?.LockMessage ?? '',
      Name: response?.Name ?? '',
      NetworkID: response?.NetworkID ?? '',
      OID: response?.OID ?? 0,
      Password: '',
      PasswordBirthdate: response?.PasswordBirthdate ?? '',
      PasswordGroups: this.mapTermList(response?.PasswordGroups, 'PasswordGroups'),
      PatientLvlSecurity: response?.PatientLvlSecurity === true,
      PrimaryCredOrg: term(response?.PrimaryCredOrg),
      PrimaryFacility: term(response?.PrimaryFacility),
      PrivacyProfile: term(response?.PrivacyProfile),
      Product: response?.Product ?? '',
      Provider: term(response?.Provider),
      RDESystemPassword: response?.RDESystemPassword === true,
      ReportingFacilities: this.mapTermList(response?.ReportingFacilities, 'ReportingFacilities'),
      ReportingOrganizations: this.mapTermList(response?.ReportingOrganizations, 'ReportingOrganizations'),
      RoleDefinesEmergencyAccess: response?.RoleDefinesEmergencyAccess === true,
      Roles: this.mapTermList(response?.Roles, 'Role'),
      RoleUsers: this.mapTermList(response?.RoleUsers, 'User'),
      SSOID: response?.SSOID ?? '',
      SSOLogin: response?.SSOLogin ?? '',
      SystemSecurity: (response?.SystemSecurity ?? []).map((security) => ({
        IndependentNode: security?.IndependentNode ?? '',
        Security: term(security?.Security),
        SecurityCode: security?.SecurityCode ?? '',
        SubLevelSecurity: security?.SubLevelSecurity ?? '',
      })),
      UserID: response?.UserID ?? '',
      WorklistAdditionalFunctions: (response?.WorklistAdditionalFunctions ?? []).map((entry) => ({
        SubLevelSecurity: entry?.SubLevelSecurity ?? '',
        WorklistAdditionalFunctions: term(entry?.WorklistAdditionalFunctions),
      })),
      WorklistReviewerRestrictions: this.mapTermList(response?.WorklistReviewerRestrictions, 'WorklistReviewerRestrictions'),
    };
  }

  private normalizeSaveResult(response: SaveUserDefinitionResult): SaveUserDefinitionResult {
    return {
      DuplicateSSOLoginUserName: response?.DuplicateSSOLoginUserName ?? '',
      PasswordRuleMessage: response?.PasswordRuleMessage ?? '',
      RequiresBlankAccessConfirmation: response?.RequiresBlankAccessConfirmation === true,
      RequiresNoSecuritiesConfirmation: response?.RequiresNoSecuritiesConfirmation === true,
      Saved: response?.Saved === true,
      UserOID: response?.UserOID ?? 0,
    };
  }
}
