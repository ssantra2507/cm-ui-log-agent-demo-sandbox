import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CoreService,
  FileDictTerm,
  FocusCriteriaDefn,
  FocusCriteriaDefnList,
  FocusDefnCriteriaOrigin,
  FocusImportRequest,
  FocusImportResult,
  FocusDefnType,
  FocusService as ApiFocusService,
  ProcessFocusLUParams,
  UserFormForm,
  UserFormGetParams,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';

/** injectable allows the service to be injected */
@Injectable({
  providedIn: 'root',
})

/** Service class used to retrieve focus forms */
export class FocusService {
  constructor(private apiFocusService: ApiFocusService, private apiCoreService: CoreService) {}

  /** Finds the Focus ID
   * @param focusid The focus ID (e.g. 20-172) to search on
   * @param focusType Optional focus type (e.g. the selected Standard Report sub-report) the ID must belong to
   */
  public findFocusID(focusId: string, inquiryMode: boolean, Precheck: boolean = false, focusType?: FocusDefnType) {
    return this.apiFocusService.focusLookupByIDAllTypes(focusId, inquiryMode, Precheck, focusType);
  }

  /** Finds the Focus ID
   * @param focusDate The focus date to be parsed to generate the new ID
   */
  public autoAssignFocusID(focusDate: string) {
    return this.apiFocusService.focusIDAutoAssign(focusDate);
  }

  /** Verifies the given focus ID is not already in use. Returns 1 if it is, 0 if not, in result object.
   * @param focusid The focus ID (e.g. 20-172) to search on
   * @param formOID is the OID for the form
   * @param episodeOID is the OID for the particular documented instance of the form.
   */
  public checkForDuplicateFocusID(focusID: string, formOID: number, episodeOID: number) {
    return this.apiFocusService.duplicateIDCheck(formOID, episodeOID, focusID);
  }

  /** deleteFocusProcessEntry deletes the focus process entry
   *  Get Request using the focus OID and Episode OID.
   *  serviceUrl/focus/Delete/focusOID/EpisodeOID/
   *  @param focusOID - number - The focus OID for the focus definition
   *  @param EpisodeOID - number -  OID of the Focus Form Instance
   *  @returns boolean - True
   */
  public deleteFocusProcessEntry(focusOID: number, episodeOID: number) {
    return this.apiFocusService.focusDelete(focusOID, episodeOID);
  }

  /** saveFocusEntry takes a focusEntry object and sends it to the database to be saved.
   *  @param focusEntry is the focusEntry JSON object containing all data for the Focus Entry to be saved.
   *  @param updateOnly part of expected payload for save call. Defaults to 0.
   */
  public saveFocusEntry(focusEntry: UserFormForm, updateOnly: boolean = false, saveOnly: number = 0) {
    return this.apiCoreService.saveUserForm(focusEntry, updateOnly, saveOnly);
  }

  /** getFocusFiles set the focus files.
   *  Builds POST request
   *  @param payload is the a JSON object containing params and files to be saved.
   */
  public getFocusFiles(payload: UserFormGetParams) {
    return this.apiFocusService.getFocusFiles(payload);
  }

  /** setFocusFiles set the focus files.
   *  @param payload is the a JSON object containing files to be saved.
   *  @param params focus parameters
   */
  public setFocusFiles(payload: FileDictTerm[], params: UserFormGetParams) {
    return this.apiFocusService.setFocusFiles({ Item1: payload, Item2: params });
  }

  /** GetProcessFocusLookupFields gets any special lookup fields for a given focus definition
   *  @param focusOID - number - The focus OID for the focus definition
   */
  public getProcessFocusLookupFields(focusOID: number) {
    return this.apiFocusService.getProcessFocusLookupFields(focusOID);
  }

  /** GetProcessFocusLookup gets the extended definition of the process focus form definition
   *  @param params - JSON object with any desired parameters
   */
  public getProcessFocusLookup(params: ProcessFocusLUParams) {
    return this.apiFocusService.processFocusLookup(params);
  }

  /** GetProcessFocusLookupPrevious paginates to the previous page of the focus lookup for process
   */
  public getProcessFocusLookupPrevious() {
    return this.apiFocusService.processFocusLookupPrevious();
  }

  /** GetProcessFocusLookupNext paginates to the next page of the focus lookup for process
   */
  public getProcessFocusLookupNext() {
    return this.apiFocusService.processFocusLookupNext();
  }

  /** getProcessFocusLookupControlType gets the lookup control type for a focus process custom lookup field
   *  @param fieldType - string - The focus field type to render
   *  @returns string - 4FR,2FR,TXT,DDL for the control type to render
   */
  public getProcessFocusLookupControlType(fieldType: string): string {
    let returnVal = '';
    switch (fieldType) {
      // 4 FIELD RANGE
      case BaseFieldTypes.CombinedDateTime:
      case BaseFieldTypes.ElapsedCombinedDateTime:
      case BaseFieldTypes.ElapsedTime:
        returnVal = '4FR';
        break;
      // 2 FIELD RANGE Full Width
      case BaseFieldTypes.DateField:
        returnVal = '2FRFW';
        break;
      // 2 FIELD RANGE
      case BaseFieldTypes.Computed:
      case BaseFieldTypes.ElapsedDays:
      case BaseFieldTypes.Numeric:
      case BaseFieldTypes.TimeField:
        returnVal = '2FR';
        break;
      // TEXTBOX
      case BaseFieldTypes.TextSingle:
        returnVal = 'TXT';
        break;
      // DDL
      case BaseFieldTypes.Categorical:
      case BaseFieldTypes.CheckBox:
      case BaseFieldTypes.RadioGroup:
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoUnknownBlank:
        returnVal = 'DDL';
        break;
      case BaseFieldTypes.SelectSingleFromLookup:
      case BaseFieldTypes.SelectSingleFromList:
        returnVal = 'DIC';
    }
    return returnVal;
  }

  /** getProcessFocusLookupControlWidth gets the lookup control type
   *  width in bootstrap columns for a focus process custom lookup field
   *  @param fieldType - string - The focus field type to render
   *  @returns number - 3,6 for the control type to render
   */
  public getProcessFocusLookupControlWidth(fieldType: string): number {
    switch (fieldType) {
      // 4 FIELD RANGE
      case BaseFieldTypes.CombinedDateTime:
      case BaseFieldTypes.ElapsedCombinedDateTime:
      case BaseFieldTypes.ElapsedTime:
      // 2 FIELD RANGE DATE
      case BaseFieldTypes.DateField:
        return 12;
      // 2 FIELD RANGE
      case BaseFieldTypes.Computed:
      case BaseFieldTypes.ElapsedDays:
      case BaseFieldTypes.Numeric:
      case BaseFieldTypes.TimeField:
      // TEXTBOX
      case BaseFieldTypes.TextSingle:
      // DDL
      case BaseFieldTypes.Categorical:
      case BaseFieldTypes.CheckBox:
      case BaseFieldTypes.RadioGroup:
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoUnknownBlank:
      // DICT
      case BaseFieldTypes.SelectSingleFromLookup:
      case BaseFieldTypes.SelectSingleFromList:
        return 6;
      default:
        return 0;
    }
  }
  public fetchQCData(focusQCid: number) {
    return this.apiFocusService?.focusQualifyingCriteria(focusQCid);
  }

  public getIndicatorMsg(formOid: number, StandardFileNumber: number, functionCode: string) {
    if (functionCode === MidasFunctions.ESD) {
      return this.apiFocusService?.getIndicatorMsg(formOid, StandardFileNumber);
    } else {
      return this.apiFocusService?.getIndicatorMsg(formOid);
    }
  }

  // ─── Focus Study Definition listing ────────────────────────────────────────────────────────

  /**
   * Lists focus definitions for an origin, **one server-side page at a time**.
   *
   * The response's `TotalCount` / `PageCount` are what drive the pager — never the returned array's
   * length, which is only ever the current page. Both are populated on every call, including the
   * unpaged one, so callers read a single shape.
   *
   * `searchText` filters on the definition name (case-insensitive, the deactivated `@` suffix ignored)
   * and is applied **before** paging, so a match on page 4 is still reachable from page 1.
   *
   * ⚠ **Sorting is not a server concern.** Cache exposes no sort parameter, so `cm-listing-page`
   * sorts the page it is handed — a sort re-orders the current page only. Cross-page sorting needs
   * a sort parameter on Cache's `getFocusCriteriaDefnList`; it cannot be faked here.
   *
   * @param origin which definition family to list; the Focus Study Definition listing uses `Focus`
   * @param curPage 1-based page number; ignored when `pageSize` is 0
   * @param pageSize rows per page; `0` returns every row unpaged (the pre-pagination behaviour)
   * @param searchText optional name filter
   */
  public getFocusCriteriaDefnList(
    origin: FocusDefnCriteriaOrigin = FocusDefnCriteriaOrigin.Focus,
    curPage: number = 1,
    pageSize: number = 0,
    searchText: string = ''
  ): Observable<FocusCriteriaDefnList> {
    return this.apiFocusService.getFocusCriteriaDefnList(origin, curPage, pageSize, searchText);
  }

  /**
   * Reads one definition. ⚠ **This acquires a record lock** (the response carries `LockID` /
   * `LockMessage`); there is no separate acquire endpoint, and nothing releases it automatically —
   * every caller must `POST api/Core/Unlock` with the returned `LockID`.
   * @param focusOID the definition OID
   * @param inquiryMode true to read without taking an entry lock
   */
  public getUserFormDefinition(focusOID: number, inquiryMode: boolean = false): Observable<FocusCriteriaDefn> {
    return this.apiFocusService.getUserFormDefinition(focusOID, inquiryMode);
  }

  /**
   * Persists a definition and returns its OID.
   * @param definition the definition DTO
   * @param saveOnly 0 = save and release, matching the legacy `UserFormDefnSet` call
   */
  public setUserFormDefinition(definition: FocusCriteriaDefn, saveOnly: number = 0): Observable<number> {
    return this.apiFocusService.setUserFormDefinition(definition, saveOnly);
  }

  /**
   * Server-side copy of a definition — the same Cache method the legacy client uses, so criteria,
   * rules, sub-criteria and grid members are copied by Cache rather than re-derived in TypeScript.
   * The returned DTO still carries the *source's* name; the caller overrides it before saving.
   * @param focusOID the source definition OID
   * @param newFocusType the type to create the copy as — always the source's own type
   */
  public userFormDefnCopy(focusOID: number, newFocusType: string): Observable<FocusCriteriaDefn> {
    return this.apiFocusService.userFormDefnCopy(focusOID, newFocusType);
  }

  /**
   * Exports a definition as XML. The XML is generated server-side — never build it client-side.
   * @param focusName the definition name; legacy requires the file name to equal it
   */
  public focusExport(focusName: string): Observable<Blob> {
    return this.apiFocusService.focusExport(focusName);
  }

  /**
   * Uploads the import file to the server's temp folder and returns its file OID.
   * @param file the `.xml` file the user chose
   * @param originalFileName the file's own name — the server identifies the focus from it
   */
  public focusImportFileUpload(file: Blob, originalFileName: string): Observable<number> {
    return this.apiFocusService.focusImportFileUpload(file, originalFileName);
  }

  /**
   * Imports a previously uploaded definition file. ⚠ Destructive — confirm before calling.
   * @param request the uploaded file's OID + its original file name
   */
  public focusImport(request: FocusImportRequest): Observable<FocusImportResult> {
    return this.apiFocusService.focusImport(request);
  }

}
