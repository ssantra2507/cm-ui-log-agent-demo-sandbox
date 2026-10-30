import { Injectable } from '@angular/core';
import {
  CoreService,
  FileDictTerm,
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
}
