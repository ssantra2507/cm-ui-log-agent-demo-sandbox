import { Injectable } from '@angular/core';
import { from } from 'linq-to-typescript';
import { DictionaryObject } from 'src/cm-model/form-definition';
import {
  CoreService,
  DictDisplayFields,
  Dictionary,
  DictLookupParameters,
  DictLookupResults,
  DictMaint,
  MultipleDictLookupResults,
  SortColumnDirection,
} from 'projects/cm-midas-api';
import { iif, map, Observable, of, Subject } from 'rxjs';
import { MidasUser } from 'src/cm-model/user';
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
  constructor(private apiCoreService: CoreService, private authenticationService: AuthenticationService) {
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
        ...{ PageSize: this.authenticationService.Config.DictLookupDefaultPageSize },
      };
    }
    if (addlParameters) {
      body = { ...body, ...addlParameters };
    }

    return this.apiCoreService.dictionaryLookup(body);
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

  public updateFavoriteList(data: unknown[], code: string, label: string): unknown[] {
    /** Remove Inquiry and Entry terms from Favorites list
     *  Update button text from 'Concurrent Review Entry' or 'Concurrent Review Inquiry' to 'Concurrent Review'
     */

    const midasUser = JSON.parse(sessionStorage.getItem('MidasUser')) as MidasUser;
    const hasURE = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === 'URE');
    const hasURC = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === 'URC');
    const hasURAD = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === 'URAD');
    const hasURDP = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === 'URDP');
    const hasURSE = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === 'URSE');
    return data?.filter((item) => {
      switch (item[code]) {
        case 'URE':
        case 'URI':
          item[label] = 'Concurrent Review';
          break;
        case 'URC':
        case 'URCI':
          item[label] = 'Certification';
          break;
        case 'URAD':
        case 'URADI':
          item[label] = 'Avoidable/Denied Days';
          break;
        case 'URDP':
        case 'URDPI':
          item[label] = 'Discharge Planning';
          break;
        case 'URSE':
        case 'URSI':
          item[label] = 'Support Services';
          break;
      }
      return (
        item[code] !== 'URH' &&
        item[code] !== 'URSH' &&
        (hasURE ? item[code] !== 'URI' : true) &&
        (hasURC ? item[code] !== 'URCI' : true) &&
        (hasURAD ? item[code] !== 'URADI' : true) &&
        (hasURDP ? item[code] !== 'URDPI' : true) &&
        (hasURSE ? item[code] !== 'URSI' : true) &&
        (hasURSE ? item[code] !== 'URSH' && item[code] !== 'URSI' : true)
      );
    });
  }
}
