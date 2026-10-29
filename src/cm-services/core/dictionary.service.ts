import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { from } from 'linq-to-typescript';
import { DictionaryObject } from 'src/cm-model/form-definition';
import {
  CoreService,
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
import { iif, map, Observable, of, Subject } from 'rxjs';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import { FavoritesService } from 'src/cm-services/public-api';
import { AuthenticationService } from './authentication.service';
import { RdeFormStateParameters } from './rde.service';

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
    public favoriteService: FavoritesService
  ) {
    this.authenticationService?.logoutEvent?.subscribe(() => {
      DictionaryService.dictionaryCache.clear();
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
    return this.apiCoreService.saveDictionaryEntry(dictionary, fileManNo);
  }

  /** Get Dictionary Lookup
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

    return this.apiCoreService.dictionaryLookup(body);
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
        // AB#1773998: the per-type RDE Definition functions are one combined function in Angular, so a
        // lookup keeps only the first per-type row, captioned with all three legacy types.
        if (code === 'Code' && this.isRdeDefinitionFunction(item[code])) {
          const firstSupported = data.find(
            (i) =>
              this.isRdeDefinitionFunction(i?.[code]) && this.authenticationService.isFunctionSupported(i?.[code])
          );
          if (firstSupported !== item) {
            return false;
          }
          item[label] = DictionaryService.RDE_DEFINITION_FAVORITE_TEXT;
          return true;
        }
        // The server returns a saved per-type RDE favorite with its own caption; show the combined one.
        if (
          code === 'FunctionCode' &&
          item[code] !== MidasFunctions.RDED &&
          this.isRdeDefinitionFunction(item[code])
        ) {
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

  /** Favorites caption for the per-type RDE Definition functions, which Angular merges into one (AB#1773998). */
  public static readonly RDE_DEFINITION_FAVORITE_TEXT =
    'Remote Data Entry Definition - Risk/Patient Relations/Employee Health';

  /** True for the combined RDE Definition (`RDED`) and its per-type functions (Risk, Pat Rel, Employee Health). */
  public isRdeDefinitionFunction(functionCode: string): boolean {
    return [MidasFunctions.RDED, MidasFunctions.RDEDR, MidasFunctions.RDEDP, MidasFunctions.RDEEHE].includes(
      functionCode as MidasFunctions
    );
  }
}
