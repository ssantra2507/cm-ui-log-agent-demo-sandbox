import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { from } from 'linq-to-typescript';
import { DictionaryObject } from 'src/cm-model/form-definition';
import {
  CoreService,
  DictDefn,
  DictDisplayFields,
  DictFetch,
  DictFilter,
  DictIndexExactMatch,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictMaint,
  DictSearchIndices,
  MidasFunctions,
  MultipleDictLookupResults,
  SortColumnDirection,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import {
  catchError,
  iif,
  map,
  MonoTypeOperatorFunction,
  Observable,
  of,
  shareReplay,
  Subject,
  tap,
  throwError,
} from 'rxjs';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import { FavoritesService } from 'src/cm-services/app/favorites.service';
import { AuthenticationService } from './authentication.service';
import type { RdeFormStateParameters } from './rde.service';
import { EnvironmentService } from './environment.service';
import {
  PayerVersionsResponse,
  PayerVersionSaveRequest,
  PayerVersionSaveResponse,
  PrivacyProfTreeDefsResponse,
  StructuredDictResponse,
} from './dictionary-structured.model';

/** Injectable declarator for the dictionary service */
@Injectable({
  providedIn: 'root',
})

/** Export class for the dictionary service
 * @param authenticationService - Authentication Service, used here to gather environment specific data.
 */
export class DictionaryService {
  /** Contains all functions available from Care Management Functions  */
  protected careManagementFunctions = new CareManagementFunctions();

  private readonly http = inject(HttpClient);

  /** Constructor for Dictionary Service
   * @param apiCoreService is the core service
   * @param authenticationService is the authentication service
   * @param favoriteService is the service that maintains favorites
   */
  constructor(
    private apiCoreService: CoreService,
    private authenticationService: AuthenticationService,
    public favoriteService: FavoritesService,
    private apiDictionaryService: ApiDictionaryService
  ) {
    this.authenticationService?.logoutEvent?.subscribe(() => {
      DictionaryService.dictionaryCache.clear();
      DictionaryService.lookupCache.clear();
    });
  }

  private modalValuePass = new Subject();
  private modalValuePassObs: Observable<DictionaryObject> = this.modalValuePass?.asObservable();

  private focusOut = new Subject();
  private focusOutObs = this.focusOut?.asObservable();

  /** Get Dictionary
   * @param dictNum is the dictionary number
   * @param addlParameters contains any additional parameters
   * @param paging defaults to true. if true, this call will return paginated results
   * @return HTTP post object
   */
  public getDictionary(dictNum: Dictionary, addlParameters: DictLookupParameters = {}, paging: boolean = true) {
    // `FocusDefnConditions` is a server-staged, per-session on-the-fly dictionary (legacy `dicCondField`,
    // `UserFormDefinition.vb:12770`). It returns nothing under the default lookup shape, so it must send the
    // exact key set legacy's `DictLookupExecute` uses. Dynamic values (`LookupID = SessionID.WorkID`,
    // `FunctionCode`, `DisplayFields = Name`, `Input = ?`, `MaxToReturn`) arrive from the `cm-dictionary`
    // inputs on the Rules-tab picker; the rest are the fixed legacy defaults.
    if (dictNum === Dictionary.FocusDefnConditions) {
      const focusBody = {
        DictNum: dictNum,
        Input: addlParameters?.Input ?? '?',
        MaxToReturn: addlParameters?.MaxToReturn ?? 10000,
        // Page the results at the app-wide default (Config.DictLookupDefaultPageSize, 50) like every other
        // lookup, not the former hardcoded 500 — an explicit caller-supplied PageSize still wins.
        PageSize: addlParameters?.PageSize ?? this.authenticationService.Config.DictLookupDefaultPageSize,
        DisplayFields: addlParameters?.DisplayFields ?? DictDisplayFields.Name,
        LookupID: addlParameters?.LookupID,
        Filter: DictFilter.DefaultValue,
        Fetch: DictFetch.DefaultValue,
        FunctionCode: addlParameters?.FunctionCode,
        EncounterOID: 0,
        EpisodeOID: 0,
        IndexExactMatch: DictIndexExactMatch.DefaultValue,
        SearchIndices: DictSearchIndices.DefaultValue,
        ShowDeactivatedTerms: false,
        UserOID: this.authenticationService.getUser()?.OID ?? 0,
        LookupPayerOID: 0,
        SortColumn: 0,
        SortColumnDirection: SortColumnDirection.Descending,
        SearchColumn: '',
      };
      return this.apiCoreService.dictionaryLookup(focusBody);
    }

    // Need to pass this FacilityOID in Dictionary Lookup for UnAuthenticated RDE to honor
    // Facility Restrictions for Locations. Bug #800116,#844877
    const rdeFormParams = JSON.parse(sessionStorage?.getItem('RdeFormParams')) as RdeFormStateParameters;
    if (rdeFormParams) {
      addlParameters.FacilityOID = rdeFormParams?.FacilityOID;
    }
    let body = {
      DictNum: dictNum,
      ShowDeactivatedTerms: addlParameters?.ShowDeactivatedTerms,
      DisplayFields: DictDisplayFields.DefaultValue,
      SortColumnDirection: SortColumnDirection.Ascending,
      MaxToReturn: this.authenticationService.Config.DictLookupMaxToReturn,
      SortColumn: 0,
      SearchColumn: addlParameters.SearchColumn ? addlParameters.SearchColumn : '',
      EncounterOID: addlParameters.EncounterOID ?? 0,
    };
    if (paging) {
      addlParameters = {
        ...addlParameters,
        ...{
          PageSize: addlParameters.FromFocusList
            ? addlParameters.PageSize
            : addlParameters?.PageSize ?? this.authenticationService.Config.DictLookupDefaultPageSize,
        },
      };
    }
    if (addlParameters) {
      body = { ...body, ...addlParameters };
    }

    return this.apiCoreService.dictionaryLookup(body);
  }

  /**
   * Names the dictionary a MIDAS fileman number stands for — 342 answers `ProviderGroups_242`. The
   * pairing is only known server-side (`DictionaryValueToEnum` off the cache factory), and a number
   * cannot be turned into a name here: 131 is `Payer_31`, not `PhysicianQMNumAssign_131`.
   *
   * Written by hand rather than generated, because the route is newer than the swagger this client was
   * built from. When the spec is regenerated this gives way to the generated `CoreService` method.
   *
   * @param filemanNum fileman number as the calling form reports it, e.g. `Assign1DictNumber`
   * @returns the `Dictionary` the number stands for, or null when the server names none
   */
  public getFilemanDictionaryEnum(filemanNum: number): Observable<Dictionary | null> {
    const url = `${this.authenticationService.Config.ApiUrl}/api/Core/dictionary/filemanenum/${filemanNum}`;
    // The route answers with the bare enum name, so it is read as text rather than parsed as JSON.
    return this.http.get(url, { responseType: 'text' }).pipe(map((name: string) => this.asDictionary(name)));
  }

  /** Reads the route's answer as a `Dictionary`, allowing for the quotes a JSON string would carry. */
  private asDictionary(name: string): Dictionary | null {
    const named = (name ?? '').trim().replace(/^"|"$/g, '');
    if (!named || named === 'None' || named === 'NotDefinedInEnum') {
      return null;
    }
    return named as Dictionary;
  }

  private static dictionaryCache = new Map<Dictionary, MultipleDictLookupResults>();

  /** How long a `getDictionaryLookup` response is reused before the next identical request goes back to the API. */
  private static readonly lookupCacheTtlMs = 5 * 60 * 1000;

  /** `getDictionaryLookup` responses keyed by the serialized request body. Each entry holds the shared
   * (`shareReplay`) observable rather than the resolved value, so identical requests made while the first is
   * still in flight — e.g. several user fields on one form pointing at the same dictionary/LookupID — join
   * that one HTTP call instead of each firing their own. */
  private static lookupCache = new Map<string, { expiresAt: number; response$: Observable<DictLookupResults> }>();

  /** Drops every cached {@link getDictionaryLookup} response. Call this after anything that makes the server
   * re-stage a lookup dictionary — e.g. a Form Definition save, which rebuilds the per-session
   * (`LookupID` = SessionID) dictionaries such as `FocusSubcriteria_144`, so the same request body would
   * otherwise keep returning the pre-save list. */
  public static clearLookupCache(): void {
    DictionaryService.lookupCache.clear();
  }

  /** Piped onto every dictionary write this service exposes (`saveDictionaryEntry`, `saveDictMaint*`,
   * `savePayerVersions`) so a term added/edited anywhere — Dictionary Maintenance, Add To Dictionary, Focus
   * Restriction — is never served stale from {@link lookupCache}. Clears on success only: a failed write
   * changed nothing on the server. */
  private static clearsLookupCache<T>(): MonoTypeOperatorFunction<T> {
    return tap<T>(() => DictionaryService.clearLookupCache());
  }

  /** Drops expired {@link lookupCache} entries. Run on every insert so keys that are never requested again
   * (other forms, other sessions' LookupIDs) can't accumulate for the life of the app. */
  private static pruneExpiredLookups(now: number): void {
    DictionaryService.lookupCache.forEach((entry, key) => {
      if (entry.expiresAt <= now) {
        DictionaryService.lookupCache.delete(key);
      }
    });
  }

  /** Get Dictionaries
   * @param dictionaries Array of dictionaries
   */
  public getDictionaries(dictionaries: Dictionary[]): Observable<MultipleDictLookupResults[]> {
    let cachedDictionary = from(dictionaries)
      .where((d) => !!DictionaryService.dictionaryCache.get(d))
      .toArray();

    let notCachedDictionary = from(dictionaries).except(cachedDictionary).toArray();

    return iif(
      () => notCachedDictionary.length > 0,
      this.apiCoreService.dictionariesLookup(notCachedDictionary),
      of([])
    ).pipe(
      map((result: MultipleDictLookupResults[]) => {
        for (let newDictionary of result) {
          DictionaryService.dictionaryCache.set(newDictionary.DictNum, newDictionary);
        }

        for (let oldDictionary of cachedDictionary) {
          result.push(DictionaryService.dictionaryCache.get(oldDictionary));
        }
        return result;
      })
    );
  }

  /**Get new code
   * @return HTTP get unique code generated for dictionary
   */
  public getAutoAssignCode(dictionary: Dictionary, fileManNo: number = 0): Observable<string> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.nextDictionaryCode(dictionary, fileManNo);
  }

  /**Cancel new generated code
   * @return HTTP get unique code generated for dictionary
   */
  public cancelAutoAssignCode(dictionary: Dictionary, code: string, fileManNo: number = 0): Observable<string> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.cancelDictionaryCode(dictionary, code, fileManNo);
  }

  /**Save new dictionary entry
   * @return HTTP get unique code generated for dictionary
   */
  public saveDictionaryEntry(dictionary: DictMaint, fileManNo: number = 0): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.saveDictionaryEntry(dictionary, fileManNo).pipe(DictionaryService.clearsLookupCache());
  }

  /** Get Dictionary Lookup
   *
   * Identical requests (same body) share one HTTP call and reuse its response for
   * {@link lookupCacheTtlMs}; see {@link lookupCache}. A failed request is evicted so the next caller retries.
   * Every subscriber receives its own deep copy of the response, so one consumer mutating its result can't
   * change what the other fields sharing the cached call see.
   * @return HTTP get object containing dictionary items in User Fields
   */
  public getDictionaryLookup(dictionary): Observable<DictLookupResults> {
    const body = {
      DictNum: dictionary.Dictionary,
      LookupID: dictionary.DictLookupID,
      SortID: dictionary.DictSortID,
      DisplayFields: DictDisplayFields.DefaultValue,
      MaxToReturn: 1000,
      SortColumnDirection: SortColumnDirection.Ascending,
      SortColumn: 0,
    };

    const key = JSON.stringify(body);
    const now = Date.now();
    const cached = DictionaryService.lookupCache.get(key);
    // The response is plain JSON straight off the wire, so a JSON round-trip is a complete deep copy
    // (and, unlike `structuredClone`, works on every browser in the support matrix).
    const copyPerSubscriber = map(
      (response: DictLookupResults) => JSON.parse(JSON.stringify(response)) as DictLookupResults
    );
    if (cached && cached.expiresAt > now) {
      return cached.response$.pipe(copyPerSubscriber);
    }

    const response$: Observable<DictLookupResults> = this.apiCoreService.dictionaryLookup(body).pipe(
      catchError((error: unknown) => {
        if (DictionaryService.lookupCache.get(key)?.response$ === response$) {
          DictionaryService.lookupCache.delete(key);
        }
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    DictionaryService.pruneExpiredLookups(now);
    DictionaryService.lookupCache.set(key, { expiresAt: now + DictionaryService.lookupCacheTtlMs, response$ });
    return response$.pipe(copyPerSubscriber);
  }

  /** getBatch - Gets page from paginated dictionary lookup
   * @param pageAction - The paging action (next, previous, page (get certain page))
   * @param workID - The database work ID that contains the data and the pages associated with it
   * @param batchNumber - The actual page from the paginated dictionary results
   * @return HTTP get object
   */
  public getBatch(pageAction: 'next' | 'previous' | 'page', workID: number, batchNumber: number) {
    switch (pageAction) {
      case 'next':
        return this.apiCoreService.nextDictionaryPage(workID);
      case 'previous':
        return this.apiCoreService.previousDictionaryPage(workID);
      case 'page':
        return this.apiCoreService.getDictionaryPage(workID, batchNumber);
    }
  }

  /** isDictionaryVersionOK retrieves a boolean to determine if a specific LFN (OID) for a dictionary entry is in the right version
   * of the dictionary.
   * Builds GET request using parameters provided:
   * serviceURL/core/isversionok/:LFN/:ContextDate"
   * @param LFN is the database OID for the dictionary entry
   * @param ContextDate is the date being checked in MM/DD/YYYY format
   * @param dictionary dictionary id
   */
  public isDictionaryVersionOK(LFN: number, contextDate: string, dictionary: number = 20) {
    return this.apiCoreService.isDictionaryVersionOK(dictionary, LFN, contextDate);
  }

  /** hasAddOrEditPermission check if the user has permission to add or edit dictionary
   * @param dictNum is dictionary code for which permission needs checking
   */
  public hasAddOrEditPermission(dictNum: Dictionary): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.apiCoreService.hasAddOrEditPermission(dictNum);
  }

  public selectedValuePass(selectedValue) {
    this.modalValuePass?.next(selectedValue);
  }

  public getSelectedValue(): Observable<DictionaryObject> {
    return this.modalValuePassObs;
  }

  public focusOutObsMethod(selectedValue) {
    this.focusOut?.next(selectedValue);
  }

  public getfocusOutObs() {
    return this.focusOutObs;
  }

  /** Update/Filter Favorites Lookup to combine modular Entry/Inquiry items and remove modules not available in Web (e.g. Drug Therapy module, Concurrent Review History, etc.)
   * @param data an array of either type 'DictTerm' or 'FunctionListItem', depending on what component is calling method (Dictionary Lookup or Other, respectively)
   * @param code  is the property name of the data array object type for searching on coded value (e.g. 'Code' or 'FunctionCode')
   * @param label is the property name of the data array object type for updating the display value (e.g. 'Name' or 'ButtonText')
   * @returns updated DictTerm or FunctionListItem array
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public updateFavoriteList(data: any[], code: string, label: string): unknown[] {
    return data?.filter((item) => {
      // Check if function is supported
      if (this.authenticationService.isFunctionSupported(item[code])) {
        // AB#1780622: Security Definition's password-policy settings don't apply once the site
        // authenticates via SSO — drop "Security Parameters" (SD) from every surface this method
        // feeds (saved Favorites, the Add Favorite picker, and every cm-dictionary/dictlookup search),
        // without narrowing `isFunctionSupported` itself, which also backs the whole System Security
        // screen's SD-OR-SCM-OR-CS menu gate (`hasFunctionOrWorklistFunctionSecurity`) — doing it there
        // would wrongly hide the whole screen from a user who only holds SCM/CS.
        if (item[code] === MidasFunctions.SD && this.authenticationService.isSiteSSO()) {
          return false;
        }
        // AB#1773998: the per-type RDE Definition functions are one combined function in Angular, so a
        // lookup keeps only the first per-type row, captioned with all three legacy types.
        if (code === 'Code' && this.isRdeDefinitionFunction(item[code])) {
          const firstSupported = data.find(
            (i) => this.isRdeDefinitionFunction(i?.[code]) && this.authenticationService.isFunctionSupported(i?.[code])
          );
          if (firstSupported !== item) {
            return false;
          }
          item[label] = DictionaryService.RDE_DEFINITION_FAVORITE_TEXT;
          return true;
        }
        // The server returns a saved per-type RDE favorite with its own caption; show the combined one.
        if (code === 'FunctionCode' && item[code] !== MidasFunctions.RDED && this.isRdeDefinitionFunction(item[code])) {
          item[label] = DictionaryService.RDE_DEFINITION_FAVORITE_TEXT;
        }
        // If this method was invoked from a Dictionary Lookup, do not update Focus items
        if (code === 'Code' && this.favoriteService.isFocusFunction(item[code])) {
          return true;
        } else {
          // Otherwise, update accordingly
          const isEdit = this.careManagementFunctions.editFunctions.find((e) => e === item[code]);
          const isView = this.careManagementFunctions.viewFunctions.find((e) => e === item[code]);
          // Rename display text, if applicable
          // CF-037: the grouped RDED has no (or a different) Cache FunctionList caption
          if (item[code] === MidasFunctions.RDED) {
            item[label] = 'Remote Data Entry Definition';
          }
          if (!item[code].startsWith('RDE')) {
            //  Generic Focus Entry/Inquiry -> 'Focus Study', and remove 'Level'
            if (this.favoriteService.isFocusFunction(item[code])) {
              item[label] = this.favoriteService.getFocusText(item[label]);
            }
            // Remove 'Entry/Inquiry' for all others
            item[label] = item[label].replace(' Entry', '').replace(' Inquiry', '');
            // Quality Management -> Quality Event
            if (item[label] === 'Quality Management') {
              item[label] = 'Quality Event';
            }
            if (
              item[code] === MidasFunctions.GIND ||
              item[code] === MidasFunctions.RIND ||
              item[code] === MidasFunctions.MIND
            ) {
              item[label] = 'Indicators';
            }
            // Legacy caption differs from the migrated tab label
            if (item[code] === MidasFunctions.QART) {
              item[label] = 'QM Review Templates';
            }
            if (item[code] === MidasFunctions.BBRT) {
              item[label] = 'Blood Review Templates';
            }
            // Cache's FunctionList caption predates the Report/Document Definition migration (AB#1744250).
            if (item[code] === MidasFunctions.RTGD) {
              item[label] = 'Report Group definition';
            }
            if (item[code] === MidasFunctions.RPTRK) {
              item[label] = 'Report & Document Definition';
            }
            // Cache's FunctionList row for SD still carries the older, module-qualified caption
            // ("System Security Parameters"); the tab itself is labelled 'Security Parameters'
            // (system-security-tab.ts) and the two are otherwise never reconciled.
            if (item[code] === MidasFunctions.SD) {
              item[label] = 'Security Parameters (System Security Parameters)'; // 'Security Parameters';
            }
            // Same reconciliation for the Files and Interfaces tabs (files-and-interfaces.
            // component.ts:45-51, FILES_AND_INTERFACES_TABS) and CPMS Mapping (cpms-mapping.
            // component.ts:60) — Cache's FunctionList captions predate the Angular tab labels
            // chosen during migration (AB#1756362). FM and OUTB already match their tabs.
            if (item[code] === MidasFunctions.FLOAD) {
              item[label] = 'Dictionary Data Load';
            }
            if (item[code] === MidasFunctions.LOAD) {
              item[label] = 'Patient Data Load';
            }
            if (item[code] === MidasFunctions.IFDM) {
              item[label] = 'Interface Mapping';
            }
            if (item[code] === MidasFunctions.CDBM) {
              item[label] = 'Comparative Database Dictionary';
            }
            // Patient Data Management's Record Delete tab (PTDEL). `PTDEL` has existed in Cache since
            // long before this tab did, and its FunctionList caption could NOT be read while
            // implementing task 18.25 (no live Cache instance) — so this override is deliberately
            // unconditional rather than conditional on a caption we could not observe. That is safe in
            // both directions: the tab is labelled 'Record Delete'
            // (patient-data-management-tab.ts, PATIENT_DATA_MANAGEMENT_TABS), so forcing the Favorites
            // caption is to the tab label is a no-op when Cache already agrees and the fix when it does
            // not. Note MVENC needs no override — its Cache caption already matches its tab.
            if (item[code] === MidasFunctions.PTDEL) {
              item[label] = 'Record Delete (Patient Delete)'; // 'Record Delete';
            }
            // Same reconciliation for Merge (task 18.26a). Cache's FunctionList caption for `MG`
            // is the legacy menu's "Patient/Encounter Merge" — one form that handled both halves — while
            // the migrated screen splits it into two tabs and `MG` lands on 'Merge Patient'
            // (patient-data-management-tab.ts). Without this, a favourited MG opens a tab labelled
            // 'Merge' from a Favorites entry labelled 'Patient/Encounter Merge'.
            if (item[code] === MidasFunctions.MG) {
              item[label] = 'Merge (Merge Patient/Encounter)'; // 'Merge';
            }
            // Same reconciliation for Change Encounter Facility (task 18.28). Cache's FunctionList caption
            // for `CFAC` predates this tab and could not be read while implementing the task (no live Cache
            // instance), so the override is deliberately unconditional rather than conditional on a caption
            // we could not observe — a no-op when Cache already agrees, and the fix when it does not. The
            // tab is labelled 'Change Encounter Facility' (patient-data-management-tab.ts,
            // PATIENT_DATA_MANAGEMENT_TABS), so the Favorites entry and the tab it opens now read the same.
            if (item[code] === MidasFunctions.CFAC) {
              item[label] = 'Change Encounter Facility (Change Facility)'; //'Change Encounter Facility';
            }
            // NHSN Recomputation (task 18.31, CF-037). The legacy form's caption is the pre-rename
            // "NNIS Recomputation", and the live Cache FunctionList caption for `NHSN` could not be read
            // (no live Cache instance) — so, like PTDEL above, the override is unconditional: a no-op
            // when Cache already says 'NHSN Recomputation', the fix when it does not. Keeps the
            // Favorites label equal to the page title, mega-menu leaf and pill (D-1).
            if (item[code] === MidasFunctions.NHSN) {
              item[label] = 'NHSN Recomputation';
            }
            // Rule & Indicator Processing (task 14.5, CF-037). STP and STPW are two legacy functions
            // (Indicator Processing, Worklist/Rule Processing) that now open one
            // merged page, so a Favorite from either code must carry the page's own label. Unconditional,
            // like NHSN above: the live captions could not be read (no Cache instance), and forcing the
            // label is a no-op if Cache already agrees.
            //
            // The code itself is normalised to STPW too (same precedent as RIND/MIND -> GIND a few lines
            // below): whichever code a user's SAVED Favorite happens to carry (legacy data, almost always
            // STP) is what `MenuService.openDefaultRouteFunction` tries first — it only falls back to
            // `AlternateFunctionCodes` when the user lacks that code — so without this, a Favorite saved
            // as STP always opens Indicator Summaries, regardless of the mega-menu leaf's own STPW-first
            // fix (`care-management-functions.ts`'s SubMenus leaf — a completely separate list this
            // method's `data` has no connection to). Forcing STPW here makes every Rule & Indicator
            // Processing Favorite open on Worklists for a user holding either code;
            // `getFavoriteListDataForItem(STPW)` (back in `sidebar.component.ts`'s `getUserFavoriteObject`)
            // then supplies `AlternateFunctionCodes: [STP]` from the Cache FunctionList row, so an
            // STP-only user's Favorite still falls back correctly and opens. The already-open-pill case
            // (user feedback: "if already opened then open that pill") needs no change here — `Navigation`
            // matches an open pill by its bare function-code `componentKey` against the STP/STPW sibling
            // group (`RuleIndicatorProcessing.GetPillKey`'s own comment explains why it is deliberately not
            // a constant key, CF-035), so once the launch code is right, the existing-pill focus already
            // works the same way the mega-menu launch does.
            if (item[code] === MidasFunctions.STP || item[code] === MidasFunctions.STPW) {
              // A legacy account could have both the old Indicator Processing (STP) and Worklist/Rule
              // Processing (STPW) favorites saved as two separate entries; normalising STP's code below
              // would otherwise produce two identical "Rule & Indicator Processing" rows. Same dedup
              // pattern as RIND/MIND -> GIND just below: drop the STP one once a true STPW sibling is
              // confirmed present (an original STPW item is never itself rewritten, so this is safe
              // regardless of which item this `.filter` visits first).
              if (
                item[code] === MidasFunctions.STP &&
                data.find((i) => i !== item && i[code] === MidasFunctions.STPW)
              ) {
                return false;
              }
              // User feedback: the Edit Favorites search list's label spells out both legacy functions
              // this merged entry stands in for, so a user searching by either old name still recognizes
              // the result. The search itself is unaffected — it still runs server-side against Cache's
              // own (unchanged) FunctionList caption; this only renames what's displayed once a row has
              // already matched.
              item[label] = 'Rule & Indicator Processing (Worklist/Rule Processing, Indicator Processing)';
              item[code] = MidasFunctions.STPW;
            }
            // Worklist / Rule Definition (task 14.4, CF-037). The legacy caption is "Worklist/Rule
            // Definition" (no spaces round the slash); the migrated menu leaf and page title read
            // 'Worklist / Rule Definition'.
            if (item[code] === MidasFunctions.STDW) {
              item[label] = 'Worklist / Rule Definition';
            }
          }
          // If ENTRY function, do not filter
          // If INQUIRY function - filter only if ENTRY function exists
          if (isEdit) {
            if (item[code] === MidasFunctions.RIND || item[code] === MidasFunctions.MIND) {
              if (data.find((i) => i[code] === MidasFunctions.GIND)) {
                return false;
              }
              item[code] = MidasFunctions.GIND;
            }
            return true;
          } else if (isView) {
            // Get corresponding ENTRY function
            const editFunc = this.careManagementFunctions.getEditFromView(item[code]);
            // Check appropriate data array type and remove INQUIRY function if EDIT is available
            // Special circumstances for Focus Studies:
            //  1) viewFunc 'FCI' -> editFunc='FEE,FPE'
            //  2) must verify Focus Name, if applicable
            if (code === 'FunctionCode') {
              // Non-Focus Functions
              if (!this.favoriteService.isFocusFunction(item[code])) {
                if (data.find((i) => i?.FunctionCode === editFunc)) {
                  return false;
                } else {
                  // Check if user has access to ENTRY function and update local array only
                  //  This is needed for cases where a user is granted ENTRY access after having setup an INQUIRY favorite item
                  //  Bug 1149441: This is being resolved for non-Focus modules only at this time
                  if (
                    this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
                      MidasFunctions[editFunc],
                      true,
                      false,
                      true
                    )
                  ) {
                    item[code] = editFunc;
                  }
                  return true;
                }
              } else {
                // Focus Object Associated
                if (item.Focus) {
                  // Filter if there is a Focus Entry with same name
                  if (
                    data.find(
                      (i) =>
                        (i?.FunctionCode === 'FEE' || i?.FunctionCode === 'FPE' || i?.FunctionCode === 'FPRE') &&
                        i?.Focus?.Name === item.Focus.Name
                    )
                  ) {
                    return false;
                  } else {
                    return true;
                  }
                } else {
                  // Filter by Type
                  if (data.find((i) => i?.FunctionCode === 'FEE' || i?.FunctionCode === 'FPE')) {
                    return false;
                  } else {
                    return true;
                  }
                }
              }
            } else if (code === 'Code') {
              if (data.find((i) => i?.Code === editFunc)) {
                return false;
              } else {
                return true;
              }
            }
          }
          // Otherwise, retain non-Entry/Inquiry functions
          return true;
        }
      } else {
        // Remove un-supported functions
        return false;
      }
    });
  }

  /**
   * Favorites caption for the per-type RDE Definition functions, which Angular merges into one (AB#1773998).
   * The legacy names go in brackets after the Angular name, same format as Rule & Indicator Processing above.
   */
  public static readonly RDE_DEFINITION_FAVORITE_TEXT =
    'Remote Data Entry Definition (Risk/Patient Relations/Employee Health)';

  /** True for the combined RDE Definition (`RDED`) and its per-type functions (Risk, Pat Rel, Employee Health). */
  public isRdeDefinitionFunction(functionCode: string): boolean {
    return [MidasFunctions.RDED, MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE].includes(
      functionCode as MidasFunctions
    );
  }

  /*
   * ---------------------------------------------------------------------------------------------
   * Dictionary Maintenance (function DE) calls.
   *
   * These go through HttpClient rather than `apiCoreService` because the generated client is
   * produced by `projects/cm-midas-api/build.bat` (swagger-codegen against a running WebAPI) and
   * must never be hand-edited — the endpoints they call were added to CoreController in the same
   * change and are not in the client yet. The response *models* (DictMaint, DictDefn, BaseField)
   * already exist in the generated client and are imported from there, so once the client is
   * regenerated only the bodies below change; the public surface of this service does not.
   * ---------------------------------------------------------------------------------------------
   */

  private environmentService = inject(EnvironmentService);

  private get baseUrl(): string {
    return this.environmentService?.Config?.ApiUrl ?? '';
  }

  /** dictMaintGet loads the whole maintenance payload for one dictionary term.
   *
   * `Fields[0]` is Code, `Fields[1]` is Description and `Fields[2..]` is the dynamic panel, in
   * server order — position is what identifies them, not name, so the array order must be preserved
   * end to end. Pass `oid = 0` to get the field definition for a new term.
   *
   * `LockID` / `LockMessage` on the result are the *only* contention signal on this form: it is
   * FeatureLevel.System, so Navigation resolves lockCheckID to the constant 1 and the pre-navigation
   * lock check always passes (CF-024).
   * @param dictionary the dictionary being maintained
   * @param oid the term OID, or 0 for a new term
   * @param fileManNo DictDefn.FilemanNum, but only when DictNum is NotDefinedInEnum — otherwise 0
   */
  public dictMaintGet(dictionary: Dictionary, oid: number, fileManNo: number = 0): Observable<DictMaint> {
    return this.apiDictionaryService.dictMaintGet(dictionary, oid, fileManNo);
  }

  /** getDictionaryDefinitionByOID resolves a DictDefn from the OID the Dictionary Directory picker
   * returns. Needed before the term list can be shown: Name, FilemanNum, MaximumCodeLength,
   * InterfaceDictionary and SystemDictionary all come from here.
   * @param oid the Dictionary Directory OID
   */
  public getDictionaryDefinitionByOID(oid: number): Observable<DictDefn> {
    return this.apiDictionaryService.getDictionaryDefinitionByOID(oid);
  }

  /** isDictionaryVersioned reports whether the dictionary keeps dated versions of its terms.
   * Takes the Fileman number, not the Dictionary enum value.
   * @param fileManNum DictDefn.FilemanNum
   */
  public isDictionaryVersioned(fileManNum: number): Observable<boolean> {
    return this.apiDictionaryService.isDictionaryVersioned(fileManNum);
  }

  /** checkDuplicateCode is the **hard** duplicate check. Returns the description of the term already
   * holding the code, or an empty string when the code is free. Legacy blocks the save and reverts
   * the field on a hit, so the caller must treat a non-empty result as blocking.
   *
   * The code travels as a query value because a dictionary code may legally contain characters that
   * break a route segment.
   * @param dictionary the dictionary being maintained
   * @param currentOID the term being edited (0 for a new term), so it does not collide with itself
   * @param code the code to test
   * @param fileManNo DictDefn.FilemanNum when DictNum is NotDefinedInEnum, otherwise 0
   */
  public checkDuplicateCode(
    dictionary: Dictionary,
    currentOID: number,
    code: string,
    fileManNo: number = 0
  ): Observable<string> {
    return this.apiDictionaryService.checkDuplicateDictionaryCode(dictionary, currentOID, code, fileManNo);
  }

  /** checkDuplicateName is the **soft** duplicate check. Returns the code of the term already using
   * the description, or an empty string. Legacy only warns on a hit (Yes/No, defaulting to No) —
   * unlike checkDuplicateCode, a hit must not block the save.
   * @param dictionary the dictionary being maintained
   * @param currentOID the term being edited (0 for a new term)
   * @param name the description to test
   * @param fileManNo DictDefn.FilemanNum when DictNum is NotDefinedInEnum, otherwise 0
   */
  public checkDuplicateName(
    dictionary: Dictionary,
    currentOID: number,
    name: string,
    fileManNo: number = 0
  ): Observable<string> {
    return this.apiDictionaryService.checkDuplicateDictionaryName(dictionary, currentOID, name, fileManNo);
  }

  /** checkNPIDuplicate is Provider's own hard duplicate check for National Provider ID — same
   * "empty string means no duplicate, otherwise the owning term's name" contract as checkDuplicateCode.
   * @param currentOID the term being edited (0 for a new term), so it does not collide with itself
   * @param code the NPI value to test
   */
  public checkNPIDuplicate(currentOID: number, code: string): Observable<string> {
    return this.apiDictionaryService.npiCheckDuplicate('Providers_1' as Dictionary, currentOID, code);
  }

  /** getEmployeeStatusActiveFlag returns 'Y' / 'N' / '' for an employee-status term.
   *
   * Only Employees_7 needs it, and only at save time: legacy `FormDataSave` cross-checks the chosen
   * Status against the Termination Date and asks the user to confirm the mismatch. It lives here
   * rather than in an employee service because Dictionary Maintenance is its only caller.
   * @param statusOID the OID held by the Status field's value
   */
  public getEmployeeStatusActiveFlag(statusOID: number): Observable<string> {
    const url = `${this.baseUrl}/api/Employee/statusactiveflag/${encodeURIComponent(String(statusOID))}`;

    return this.http.get<string>(url);
  }

  /** dictMaintAgencyGet loads the structured maintenance payload for one Agency dictionary term.
   * POST with { AgencyOID } — mirrors the legacy DictMaintAgencyGet XML request shape.
   * @param oid the Agency term OID
   */
  public dictMaintAgencyGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService.dictMaintAgencyGet(oid).pipe(map((agency) => agency as StructuredDictResponse));
  }

  /** saveDictMaintAgency writes the structured Agency payload back after an edit.
   * @param data the full agency payload as returned by dictMaintAgencyGet, with the user's edits applied
   */
  public saveDictMaintAgency(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintAgencySet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  /** dictMaintProviderGet loads the structured maintenance payload for one Provider dictionary term.
   * @param oid the Provider term OID
   */
  public dictMaintProviderGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintProviderGet(oid)
      .pipe(map((provider) => provider as StructuredDictResponse));
  }

  /** saveDictMaintProvider writes the structured Provider payload back after an edit. */
  public saveDictMaintProvider(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintProviderSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  /*
   * ---------------------------------------------------------------------------------------------
   * The remaining "special maintenance" dictionaries (legacy `DoRightClickSpecialMaintenance`).
   * GET routes and the `inquiryMode` query param come from CoreController as it exists today; the
   * SAVE routes follow the same `maint{Entity}Get` -> `maint{Entity}Set` naming the controller uses,
   * and are unverified — correct the string literal once the real route is confirmed. Response shape
   * is generic (`StructuredDictResponse`) because none of these 10 have a known field list yet — the
   * generic BaseField panel is still the primary renderer; this is only read for the `Grid`-type
   * fields it cannot render on its own (see `injectStructuredGrids` in dictionary-maintenance.model.ts).
   * ---------------------------------------------------------------------------------------------
   */

  public dictMaintPrivacyProfileGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintPrivacyProfileGet(oid)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintPrivacyProfile(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintPrivacyProfileSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintHCMRuleGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService.dictMaintHCMRuleGet(oid).pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintHCMRule(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintHCMRuleSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintAttendeesOthersGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintAttendeesOthersGet(oid)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintAttendeesOthers(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintAttendeesOthersSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintPracticeGet(oid: number, inquiryMode = false): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintPracticeGet(oid, inquiryMode)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintPractice(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintPracticeSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintMajorPrivilegeGet(oid: number, inquiryMode = false): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintMajorPrivilegeGet(oid, inquiryMode)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintMajorPrivilege(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintMajorPrivilegeSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintIndividualPrivilegeGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintIndividualPrivilegeGet(oid)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintIndividualPrivilege(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintIndividualPrivilegeSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintPayerGet(oid: number, inquiryMode = false): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintPayerGet(oid, inquiryMode)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintPayer(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintPayerSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintFacilityGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService.dictMaintFacilityObjGet(oid).pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintFacility(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintFacilityObjSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintOrganizationGet(oid: number, inquiryMode = false): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintOrganizationGet(oid, inquiryMode)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintOrganization(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintOrganizationSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintSpecialtiesGet(oid: number, inquiryMode = false): Observable<StructuredDictResponse> {
    return this.apiDictionaryService
      .dictMaintSpecialtiesGet(oid, inquiryMode)
      .pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintSpecialties(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintSpecialtiesSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  public dictMaintContractTypeGet(oid: number): Observable<StructuredDictResponse> {
    return this.apiDictionaryService.dictMaintContractTypeGet(oid).pipe(map((resp) => resp as StructuredDictResponse));
  }

  public saveDictMaintContractType(data: StructuredDictResponse): Observable<StructuredDictResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.dictMaintContractTypeSet(data as any).pipe(
      map((oid) => ({ ...data, OID: oid })),
      DictionaryService.clearsLookupCache()
    );
  }

  /** getPayerVersions loads Payer's "Dictionary Versions" tab — a separate endpoint from
   * `dictMaintPayerGet`, paired with `savePayerVersions` below rather than `saveDictMaintPayer`. */
  public getPayerVersions(oid: number): Observable<PayerVersionsResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService
      .dictMaintPayerVersionsGet({ PayerOID: oid })
      .pipe(map((resp) => resp as PayerVersionsResponse));
  }

  /** savePayerVersions writes Payer's "Dictionary Versions" tab back — `payerVersionDataSet`. */
  public savePayerVersions(payload: PayerVersionSaveRequest): Observable<PayerVersionSaveResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return this.apiDictionaryService.payerVersionDataSet(payload as any).pipe(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map((resp) => resp as any as PayerVersionSaveResponse),
      DictionaryService.clearsLookupCache()
    );
  }

  /** getPrivacyProfTreeDefs loads the "Block the following:" tree's own definition for one term —
   * turns out to be term-specific after all, keyed by `DictOID` (the term's own OID). */
  public getPrivacyProfTreeDefs(oid: number): Observable<PrivacyProfTreeDefsResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (
      this.apiDictionaryService
        .privacyProfTreeDefsGet(oid)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .pipe(map((resp) => resp as any as PrivacyProfTreeDefsResponse))
    );
  }

  /**
   * AB#1774799. `updateFavoriteList` (above) only relabels whatever the "Favorites" dictionary
   * search already matched — that search runs server-side against Cache's own FunctionList
   * caption, which for several functions is the *pre-rename* caption (see each `item[label] = …`
   * override's own comment above: SD, PTDEL, MG, CFAC, FLOAD, LOAD, IFDM, CDBM, NHSN). So typing
   * the *new* label finds nothing — there is no later client-side filter step for this rename to
   * feed into. Returns a legacy caption to search as a fallback, for the renames whose old caption
   * is actually confirmed by a citation elsewhere in this file; `null` otherwise, deliberately —
   * guessing an unconfirmed legacy caption for the rest (FLOAD/LOAD/IFDM/CDBM/CFAC/NHSN) risks
   * fabricating a fallback that silently never matches, which is worse than not trying one.
   */
  getFavoritesSearchFallbackTerm(searchText: string): string | null {
    const typed = (searchText ?? '').trim().toLowerCase();
    if (!typed) {
      return null;
    }

    const match = DictionaryService.FAVORITES_SEARCH_FALLBACK_TERMS.find((entry) =>
      entry.newLabel.toLowerCase().includes(typed)
    );

    return match && match.legacyTerm.toLowerCase() !== typed ? match.legacyTerm : null;
  }

  /** See {@link getFavoritesSearchFallbackTerm}. */
  private static readonly FAVORITES_SEARCH_FALLBACK_TERMS: ReadonlyArray<{
    newLabel: string;
    legacyTerm: string;
  }> = [
    // Confirmed by the ADO bug's own comment quoting the legacy module names.
    { newLabel: 'QM Review Templates', legacyTerm: 'Quality Review Template Definition' },
    { newLabel: 'Blood Review Templates', legacyTerm: 'Blood Review Template Definition' },
    // Confirmed by `PATIENT_LOOKUP_TITLE` in record-delete.constants.ts, which echoes this same
    // legacy name, and by the ADO bug itself listing 'Patient Delete' as an already-working
    // search term for this function.
    { newLabel: 'Record Delete', legacyTerm: 'Patient Delete' },
    // Confirmed by this file's own MG override comment, above.
    { newLabel: 'Merge', legacyTerm: 'Patient/Encounter Merge' },
    // Confirmed by this file's own SD override comment, above.
    { newLabel: 'Security Parameters', legacyTerm: 'System Security Parameters' },
    // AB#1777995. Confirmed by `care-management-functions.ts`'s own CFAC override comment
    // ("CFAC's is 'Change Encounter Facility'") and by the legacy Help manuals, which document the
    // module as "Change Facility" — 'Encounter'/'Encounter Facility' have no substring match against
    // the legacy caption, so they returned empty despite 'Change'/'Facility' already working.
    { newLabel: 'Change Encounter Facility', legacyTerm: 'Change Facility' },
    // AB#1744250. RTGD/RPTRK's FunctionList caption predates the Report/Document Definition migration.
    { newLabel: 'Report Group definition', legacyTerm: 'ReporTrack Group Definition' },
    { newLabel: 'Report & Document Definition', legacyTerm: 'ReporTrack' },
  ];
}
