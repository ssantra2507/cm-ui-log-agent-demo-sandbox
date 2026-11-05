import { Injectable } from '@angular/core';
import { SelectItem } from 'primeng/api';
import {
  RDEService,
  FocusService,
  FocusCriteriaDefn,
  FocusCriteriaDefnCheckName,
  RDEParameters,
  MidasFunctions,
  DictLookupResults,
  DictFilter,
  DictLookupParameters,
  CoreService,
  FocusCriteriaDefnCriteria,
  DictTerm,
  FocusDefnType,
  FocusDefnCriteriaOrigin,
  UserFormDefnRuleCondition,
  UserFormDefnLayoutDefaults,
  ModelError,
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, Subject, firstValueFrom, forkJoin } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  ExcludeGridFromListedResponseType,
  ExcludeList,
  ResponseTypeObject,
  ResponseTypeObjectAPI,
  responseTypeSubTabCommonConfig,
  responseTypeSubtabMap,
  validationMessage,
} from 'src/cm-model/form-definition';
import { SubSink } from 'subsink';
import { AuthenticationService } from './authentication.service';

/** The id property of a CATEGORICAL / RADIO GROUP option row. */
export type OptionIdKey = 'Identifier' | 'RadioButtonID';
/** What legacy's `CType(String, Integer)` accepts for an id the client allocated. */
const INTEGER_PATTERN = /^\d+$/;

/**
 * A definition failed the pre-save data check (legacy `FinalDataCheck`). Raised on the client before any
 * request is made, so nothing about it reaches the server unless the caller logs it.
 *
 * `message` is the technical text the Error Log records. `userAction` names the field and what the user must
 * do to save: the option ids are hidden, so the user can't correct them in place. Deleting the option and adding
 * it again allocates a fresh id (`nextOptionId`); deleting the field removes the bad row entirely.
 */
export class FinalDataCheckError extends Error {
  constructor(
    message: string,
    public readonly fieldName = '',
    public readonly userAction = ''
  ) {
    super(message);
    this.name = 'FinalDataCheckError';
  }
}

/** Payload for definition update notifications across pills */
export interface DefinitionUpdatedPayload {
  oid: number;
  name: string;
  draft?: boolean;
  type?: string;
  /**
   * User Fields (`ESD`) only: the extended screen's standard file number. A User Fields listing row
   * for a screen with no definition yet carries OID 0, so a definition *created* in the editor can
   * only be matched back to its row by this number, never by OID.
   */
  standardFileNumber?: number | string;
}

@Injectable({
  providedIn: 'root',
})
export class FormDefinitionService {
  public disableAddabove: boolean = true;
  public addtopRow = new Subject<void>();
  public addbottomRow = new Subject<void>();
  public addaboveSelectedRow = new Subject<void>();
  public addbelowSelectedRow = new Subject<void>();
  public FavouriteClass = new Subject<void>();
  public updateReponseType = new BehaviorSubject<ResponseTypeObject>({} as ResponseTypeObject);
  public ResponseTypeob = new Subject();
  /** edit info at focus designer page */
  public enableEditInfo: boolean;
  public fieldActiveStatusChanged: boolean = false; // If user check or uncheck any field active checkbox it showud be true
  public customization = new Subject<void>();
  /** Notifies when a definition is updated in an editor pill */
  private definitionUpdatedSubject = new Subject<DefinitionUpdatedPayload>();
  /**
   * OIDs whose listing rows are known to be out of date because an editor pill saved them.
   *
   * This has to live on the service, not on the listing component: a pill switch destroys the
   * listing (`shouldReuseRoute` is forced to `false`, `modulecomponent.ts:1943`), so at the moment
   * the editor saves there is no listing instance subscribed to `definitionUpdated$` and the
   * emission is dropped. The service is `providedIn: 'root'`, so this set outlives every pill and
   * the rebuilt listing can *read* it instead of having to have been listening.
   */
  private readonly staleDefinitionOIDs = new Set<number>();
  /**
   * The same, keyed by standard file number, for the User Fields listing — see
   * `DefinitionUpdatedPayload.standardFileNumber`. Stored as the numeric value, so `'90'` and `90`
   * match.
   */
  private readonly staleStandardFileNumbers = new Set<number>();
  private subSink = new SubSink();
  FavouriteClass$ = this.FavouriteClass.asObservable();

  addtopRow$ = this.addtopRow.asObservable();
  addbottomRow$ = this.addbottomRow.asObservable();
  addaboveSelectedRow$ = this.addaboveSelectedRow.asObservable();
  addbelowSelectedRow$ = this.addbelowSelectedRow.asObservable();
  formDefinitionType: string = '';
  updateReponseType$ = this.updateReponseType.asObservable();
  public errorMessage: string = '';
  public formNameRef: string = ''; //This variable hold form name
  public validateSaveModal: BsModalRef;
  public cancelSubscription;
  customization$ = this.customization.asObservable();
  definitionUpdated$ = this.definitionUpdatedSubject.asObservable();
  constructor(
    private rdeDefinitionService: RDEService,
    private focusService: FocusService,
    public coreservice: CoreService,
    public modalService: BsModalService,
    protected authenticationService: AuthenticationService
  ) {}

  /** Verifies the given Name is not already in use. Returns 1 if it is, 0 if not, in result object.
   * @param formName The form name to search on
   */

  /**
   * isRdeFormExist this methode is used to check Duplication
   * @param formName  form  name
   * @returns  object with isduplicate key
   */
  public isRdeFormExist(formName: string): Observable<FocusCriteriaDefnCheckName> {
    return this.rdeDefinitionService.userFormDefnCheckName(formName);
  }

  /**
   * The duplicate-name message for an `isRdeFormExist` hit. FD, RDE, User Fields and Medical Records share one
   * name namespace, so the noun names the definition that already owns the name (`check.FocusOrigin`), not the
   * screen the user is on — legacy `UserFormDefinition.vb:8105-8121` (AB#1794480). Legacy's `CCMAssessment` case
   * is omitted: the CCM module is out of migration scope, so that origin falls back to "Focus".
   */
  public static duplicateNameMessage(name: string, check: FocusCriteriaDefnCheckName): string {
    let type = 'Focus';
    switch (check?.FocusOrigin) {
      case FocusDefnCriteriaOrigin.ExtendedScreen:
        type = 'User Fields';
        break;
      case FocusDefnCriteriaOrigin.MedicalRecordsQM:
        type = 'Medical Records QM';
        break;
      // `RemoteDataEntry` is not in the legacy enum; it is the combined RDE origin, so it reads as RDE too.
      case FocusDefnCriteriaOrigin.PatientRelations:
      case FocusDefnCriteriaOrigin.RiskManagement:
      case FocusDefnCriteriaOrigin.RiskRdeEmphealth:
      case FocusDefnCriteriaOrigin.RemoteDataEntry:
        type = 'Remote Data Entry';
        break;
    }
    const system = check?.IsSystem ? 'system ' : '';
    return `${name} is an existing ${system}${type} name. Use another name.`;
  }

  /**
   * getRdeUserFormData this methode is to get form details based on form id
   * @param focusOID  form id
   * @param inquiryMode read the definition without taking an edit lock on it. The server's
   * `UserFormDefnGet` locks the definition for the session whenever this is false ("If true, locking
   * isn't done"), and the only release is the editor's own save/cancel — so every caller that merely
   * *reads* another definition (copying its fields into the form being built) must pass `true`, or it
   * leaves the source definition locked with nothing to unlock it. Defaults to `false` for the editor
   * opening a definition it intends to edit.
   * @returns  form details
   */
  public getRdeUserFormData(focusOID: number, inquiryMode: boolean = false): Observable<FocusCriteriaDefn> {
    return this.focusService.getUserFormDefinition(focusOID, inquiryMode);
  }

  public ResponseType(functionCode): Observable<ResponseTypeObjectAPI> {
    let code: MidasFunctions;
    let single = 'Single';
    let responseType = JSON.parse(sessionStorage?.getItem('responseType')) || {};
    // Medical Records Definition keeps its own bucket (engg-task 11.12, D-7): its type list is the
    // `FocusDefnMedRecQATypes` whitelist, which must never be served from (or into) the FD cache key.
    code =
      functionCode === MidasFunctions.RDEDP ||
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE
        ? MidasFunctions.RDEDP
        : functionCode === MidasFunctions.MRS
        ? MidasFunctions.MRS
        : MidasFunctions.FD;

    if (!responseType[code]) {
      const apiCalls$ = forkJoin([this.getResponseType(functionCode), this.getResponseType(single)]);
      firstValueFrom(apiCalls$).then(([response1, response2]) => {
        responseType[code] = response1?.Results?.Dict;
        responseType[single] = response2?.Results?.Dict;
        sessionStorage.setItem('responseType', JSON.stringify(responseType));
        this.ResponseTypeob.next(responseType);
      });
    }
    return this.ResponseTypeob?.asObservable();
  }
  /**
   * getResponseType this method is to get form details based on form id
   * @param functionCode  form Function code
   * @returns  Response type object
   */
  public getResponseType(functionCode): Observable<DictLookupResults> {
    let filterValue: DictFilter;

    filterValue =
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP
        ? 'FocusDefnLabelTypes'
        : functionCode === 'Single'
        ? 'FocusDefnSingleTypes'
        : functionCode === MidasFunctions.MRS
        ? // Legacy `FocusDefinition.vb:3104`: the server whitelist `,YN,NU,SE,TX,DT,SS,TM,WP,` (`mmDictLU.MAC:724`).
          'FocusDefnMedRecQATypes'
        : 'FocusDefnFocusTypes';

    const modalStructure: DictLookupParameters = {
      DictNum: 'CriteriaRespValid_94',
      MaxToReturn: 10000,
      PageSize: 500,
      DisplayFields: 'DefaultValue',
      Filter: filterValue, // Assign the value of filter based on the condition
      FilterParameter: '',
      Fetch: 'DefaultValue',
      FunctionCode: functionCode,
      IndexExactMatch: 'DefaultValue',
      SearchIndices: 'DefaultValue',
      ShowDeactivatedTerms: false,
      SortColumnDirection: 'Descending',
    };
    return this.coreservice.dictionaryLookup(modalStructure);
  }

  /**  Service to get form module global options
   * @param formOID - the oid of the form
   * @returns observable (RDEParameters)
   */
  public getFormOptions(formOID: number): Observable<RDEParameters> {
    return this.rdeDefinitionService.getFormOptions(formOID);
  }

  /**  Service to set parameter value to backend
   * @param rdeParameter - rde parameter model
   * @returns observable (number)
   */
  public setRdeParameter(rdeParameter: RDEParameters): Observable<number> {
    return this.rdeDefinitionService.saveParameters(rdeParameter);
  }

  /**
   * getRdeUserFormData this methode is to get form details based on form id
   * @param   form details
   * @returns  focusOID  form id
   */
  public setRdeUserFormData(body: FocusCriteriaDefn): Observable<number> {
    return this.focusService.setUserFormDefinition(body);
  }

  /**
   * GetSaveddata this method is to get form details based on form id
   * @param   form details
   * @returns  form Object
   */
  public GetSaveddata(body: FocusCriteriaDefn): Observable<FocusCriteriaDefn> {
    return this.focusService.getSaveddata(body);
  }

  /**
   * Stages the per-session `FocusDefnConditions` on-the-fly dictionary (legacy `dicCondField`) for the given
   * definition, mirroring the legacy Criteria->Rules tab switch. Returns the WorkID the dictionary was staged
   * under; the Rules-tab field-name picker composes its lookup key as `SessionID.WorkID`.
   * @param body the current form definition object
   * @returns the WorkID the condition dictionary was staged under
   */
  public buildUserFormDefnCondDict(body: FocusCriteriaDefn): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.focusService.buildUserFormDefnCondDict(body);
  }

  /**
   * The definition's underlying-database comparison fields (legacy `UserFormDefnCondDBFieldsGet`,
   * `UserFormDefinition.vb:11388`) — the `^MIDIC(2044)` Database Appvar fields (e.g. `ENCOUNTER:Accommodation
   * Type`) the Rules-tab condition picker offers alongside the definition's own criteria. Without this domain
   * a condition on one of those fields renders — and round-trips — blank, because its name/value can only be
   * resolved against this list.
   */
  public getUserFormDefnCondDBFields(body: FocusCriteriaDefn) {
    return this.focusService.getUserFormDefnCondDBFields(body?.Name, body?.Origin, body?.Type, body?.StandardFileNumber);
  }

  /**
   * The definition's Rule-Action target app-vars (legacy `UserFormDefnActionAppVarsGet`,
   * `UserFormDefinition.vb:11743`, Focus origin only) — `:COMPLETED`, `:FOCUS ID NUMBER` — merged into the
   * action field lists.
   */
  public getUserFormDefnActionAppVars(body: FocusCriteriaDefn) {
    return this.focusService.getUserFormDefnActionAppVars(body?.Name);
  }

  /**
   * Default Field Width / Field Height per response type (legacy `UserFormDefnLayoutDefaultsGet`,
   * `UserFormDefinition.vb:12101`). Cached by `FieldTabService.loadLayoutDefaults`.
   */
  public getUserFormDefnLayoutDefaults(): Observable<UserFormDefnLayoutDefaults> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.rdeDefinitionService.getUserFormDefnLayoutDefaults();
  }

  public getUserFormDefnConditionNew(fieldOID: number, workID: number): Observable<UserFormDefnRuleCondition> {
    return this.focusService.getUserFormDefnConditionNew(fieldOID, workID);
  }

  private enableEditBInfoSubject = new BehaviorSubject<string>('field-wrapper');
  enableEditBInfo$ = this.enableEditBInfoSubject.asObservable();

  private PreviewClassSubject = new BehaviorSubject<string>('main-content-pt-header-expanded-without-patient');
  PreviewClass$ = this.PreviewClassSubject.asObservable();

  updateClassNamefield(className: string) {
    this.enableEditBInfoSubject.next(className);
  }

  updateClassNameprev(className: string) {
    this.PreviewClassSubject.next(className);
  }

  triggerAddtopRow() {
    this.addtopRow.next();
  }
  triggerAddbottomRow() {
    this.addbottomRow.next();
  }
  triggerAddaboveselectedRow() {
    this.addaboveSelectedRow.next();
  }
  triggerAddbelowselectedRow() {
    this.addbelowSelectedRow.next();
  }
  triggercustomization() {
    this.customization.next();
  }
  triggerClassToggleFav() {
    this.FavouriteClass.next();
  }

  /**
   * Notifies subscribers that a definition has been updated in an editor pill.
   * Used for cross-pill communication to invalidate cached listing data.
   * @param payload - Contains OID, name, draft status, and type of the updated definition
   */
  public notifyDefinitionUpdated(payload: DefinitionUpdatedPayload): void {
    this.markDefinitionStale(payload.oid, payload.standardFileNumber);
    this.definitionUpdatedSubject.next(payload);
  }

  /**
   * Records that `oid`'s listing row can no longer be trusted, without broadcasting a payload.
   *
   * Separate from `notifyDefinitionUpdated` because **delete** needs the invalidation but has nothing
   * worth broadcasting — the definition is gone, so there is no name/draft/type to hand a subscriber.
   * The row is every bit as untrustworthy as an edited one, and the listing only ever reads the set.
   *
   * Non-positive OIDs are ignored: a negative `FormOID` is a client-side new-definition pill slot
   * (`CF-024`) and can never match a row the server listed.
   */
  public markDefinitionStale(oid: number, standardFileNumber?: number | string): void {
    if (oid > 0) {
      this.staleDefinitionOIDs.add(oid);
    }
    const fileNumber = Number(standardFileNumber);
    if (standardFileNumber !== undefined && standardFileNumber !== null && standardFileNumber !== '' && fileNumber > 0) {
      this.staleStandardFileNumbers.add(fileNumber);
    }
  }

  /** True when `oid` was saved in an editor pill since the last listing refresh. */
  public isDefinitionStale(oid: number): boolean {
    return this.staleDefinitionOIDs.has(oid);
  }

  /**
   * User Fields listing: true when the extended screen `standardFileNumber` was saved or deleted in an
   * editor pill since the last listing refresh (see `DefinitionUpdatedPayload.standardFileNumber`).
   */
  public isStandardFileNumberStale(standardFileNumber: number | string): boolean {
    return this.staleStandardFileNumbers.has(Number(standardFileNumber));
  }

  /**
   * True when any definition was saved or deleted in an editor pill since the last listing refresh.
   * The listing's pill restore reloads on this (F-6), not only on a stale row of the stored page, so a
   * created definition, or one a save moved onto that page, is picked up.
   */
  public hasStaleDefinitions(): boolean {
    return this.staleDefinitionOIDs.size > 0;
  }

  /** Called by the listing once it has fetched fresh rows from the server. */
  public clearStaleDefinitions(): void {
    this.staleDefinitionOIDs.clear();
    this.staleStandardFileNumbers.clear();
  }

  /**
   * This method is used to validate the member of selection valid or not.
   * A grouping response type cannot be a member of itself
   * @param selectedRowData - Selected field data
   * @param FieldData - Fileda dat - selected row
   * @param memberList - Existing member of list
   */
  validateMemberOfList(selectedRowData, memberList, fieldData) {
    let filteredData: SelectItem[] = [];
    if (!memberList.includes('')) {
      memberList?.unshift('');
    }
    memberList = [...new Set(memberList)];
    // Saved and new fields get the same list, filtered by response type only — legacy's
    // `UserFormDefinition.vb` `BeforeColEdit` (`MEMBEROF_COLIDX`) never hides a container because the field
    // is saved. A saved field picking a container is refused at pick time instead ("A saved Field Name cannot
    // be added to a ... Response Type.", `FieldsTabV2Component.onMemberOfChange`); hiding GRID here left that
    // modal unreachable and showed "No results found" (AB#1760409).
    if (selectedRowData?.value?.ResponseValidation?.Name !== '') {
      filteredData = ExcludeGridFromListedResponseType?.includes(selectedRowData?.value?.ResponseValidation?.Name)
        ? this.extractDataFromTheList('GRID', selectedRowData, memberList, fieldData, true)
        : this.extractDataFromTheList('GRID', selectedRowData, memberList, fieldData, false);
    }
    return filteredData;
  }
  /**
   *
   * @param memberOfItemName - Selected field member of name
   * @param fieldData fielda data list
   * @param type GRID/TAB/GROUP
   * @returns based on condition it will return true or false - Disabled or not
   */
  public isSelectedMemberOfIsGrid(memberOfItemName, fieldData, type) {
    let status: boolean = false;
    // `<`, not `<=`: the last iteration read one past the end. Harmless thanks to the optional chaining
    // below, but it is a wasted pass on every call and this is called once per row per candidate.
    for (let i = 0; i < (fieldData?.length ?? 0); i++) {
      if (fieldData[i]?.Criteria === memberOfItemName && fieldData[i]?.ResponseValidation?.Name === type) {
        status = true;
        break;
      }
    }
    return status;
  }
  /**
   *
   * @param type GRID/TAB/GROUP
   * @param selectedRowData - Selected field data
   * @param memberList - Member list array
   * @param fieldData  Fileda data - selected row
   * @param checkCondition True/False
   * @returns Return filtered member of list
   */
  private extractDataFromTheList(type, selectedRowData, memberList, fieldData, checkCondition: boolean = false) {
    const result: SelectItem[] = memberList?.filter((data) => {
      if (checkCondition) {
        return data !== selectedRowData?.value?.Criteria && !this.isSelectedMemberOfIsGrid(data, fieldData, type);
      } else {
        return data !== selectedRowData?.value?.Criteria;
      }
    });
    return result;
  }

  /**
   * This method is used to check whether the value exist in array or not
   * @param resType : Response Type
   * @param filterList : Filter array
   * @returns True/False based on condition
   */
  public checkValidity(resType: string, filterList: string): boolean {
    return ExcludeList[filterList]?.includes(resType) as boolean;
  }

  /**
   * This method is used to return the max value of FieldsID +1 all the fieldsData, return 1 if fieldsdata=0
   * @param fieldData : Data with all FieldsData
   */
  public ReturnMax(fieldsData) {
    const maxFieldID: number = fieldsData?.reduce((max, obj) => Math.max(max, obj?.FieldID ?? 0), 0);
    return maxFieldID + 1;
  }

  /**
   * The next CATEGORICAL `Identifier` / RADIO GROUP `RadioButtonID` for one field's option grid — the
   * highest integer id already in the grid + 1, as legacy `GetNextCategoricalID` / `GetNextRadioButtonID`
   * allocate it client-side (`Focus/UserFormDefinition.vb:17704`, `:17732`). Cache stores the id verbatim
   * (`mmUserFormDefn2.MAC:835`, `:893`) and never allocates one, so a row without it persists blank.
   * @param options the grid's option rows
   * @param idKey the id property on those rows
   */
  public nextOptionId(options: Array<Record<string, unknown>>, idKey: OptionIdKey): string {
    const maxId = (options ?? []).reduce((max, option) => {
      const id = String(option?.[idKey] ?? '').trim();
      return INTEGER_PATTERN.test(id) ? Math.max(max, Number(id)) : max;
    }, 0);
    return String(maxId + 1);
  }

  /**
   * Blank a `CriteriaCode` (e.g. `HT01`) that another row already uses, so the server allocates the row its own.
   *
   * The save files each row's sub-data — an HTML CODE row's HTML, a label's font, a radio group's buttons — under
   * the code (`M2C01A.MAC:354`, `^TPO($J,"SC",CRITCOD,J)`), so rows sharing a code overwrite each other and all
   * reload with the last one's data. Copies used to keep their source's code (fixed in `clearSavedIdentity`), and
   * definitions saved before that still carry the duplicates; this repairs them on the next save.
   *
   * Only a row the server will re-code is blanked: one not yet stored (`LocationToStore` blank) outside RDE
   * (`mmUserFormDefn2.MAC:724`). A stored row's code is fixed, so it keeps it and the unstored row gives way.
   * RDE allocates literal codes itself on every save (`:728-733`).
   * @param definition the save payload `saveFocusDefinition` built; repaired in place
   * @param isRde whether the definition is an RDE definition
   */
  public releaseDuplicateCriteriaCodes(definition: FocusCriteriaDefn, isRde: boolean): void {
    if (isRde) {
      return;
    }
    const rows = definition?.Criteria ?? [];
    const code = (row: (typeof rows)[number]): string => String(row?.CriteriaCode ?? '').trim();
    const isStored = (row: (typeof rows)[number]): boolean => String(row?.LocationToStore ?? '').trim() !== '';
    const taken = new Set(rows.filter(isStored).map(code).filter(Boolean));
    rows
      .filter((row) => !isStored(row) && code(row))
      .forEach((row) => {
        if (taken.has(code(row))) {
          row.CriteriaCode = '';
        } else {
          taken.add(code(row));
        }
      });
  }

  /**
   * The checks legacy `FinalDataCheck` makes on the definition before `UserFormDefnSet`
   * (`Focus/UserFormDefinition.vb:9496-9500`, `:9548-9570`), each of which stops the save there:
   * - a value that is not an integer — `CType(String, Integer)` throws `Conversion from string "" to type
   *   'Integer' is not valid`; JavaScript's `Number('')` is `0` and throws nothing, so the same value would
   *   otherwise go to the server unchecked;
   * - an option id already used in the same field — legacy adds each id to a `Hashtable` (`SelectedTerms`,
   *   `:5979`), whose `Add` throws on a repeated key.
   *
   * A blank id is reported, not repaired: the editors allocate ids for new and duplicated rows, so a blank one
   * means the stored definition itself is bad, and legacy refuses to save it too.
   * @param definition the save payload `saveFocusDefinition` built
   * @throws FinalDataCheckError on the first value that fails
   */
  public finalDataCheck(definition: FocusCriteriaDefn): void {
    for (const row of definition?.Criteria ?? []) {
      const fieldName = row?.Criteria ?? '';
      const fieldID = String(row?.FieldID ?? '').trim();
      // Legacy converts the Field ID only when the cell is valued (`:9496`).
      if (fieldID !== '' && !INTEGER_PATTERN.test(fieldID)) {
        throw new FinalDataCheckError(
          `Field "${fieldName}" has an invalid Field ID "${fieldID}".`,
          fieldName,
          `Field Name "${fieldName}" has an invalid Field ID. Delete the field and add it again, then save.`
        );
      }
      switch (row?.ResponseValidation?.Name?.toUpperCase()) {
        case 'CATEGORICAL': {
          const seen = new Set<number>();
          for (const option of row.CategoricalFields ?? []) {
            // Legacy converts and adds the Identifier only for an option with a Coded Value (`:9550`).
            if (String(option?.CodedValue ?? '') === '') {
              continue;
            }
            const id = String(option?.Identifier ?? '').trim();
            if (!INTEGER_PATTERN.test(id)) {
              throw new FinalDataCheckError(
                `Categorical field "${fieldName}", coded value "${option.CodedValue}", has an invalid Identifier "${option?.Identifier ?? ''}".`,
                fieldName,
                `Field Name "${fieldName}" can't be saved: coded value "${option.CodedValue}" has no valid identifier. ` +
                  'Delete that coded value and add it again, or delete the field, then save.'
              );
            }
            if (seen.has(Number(id))) {
              throw new FinalDataCheckError(
                `Categorical field "${fieldName}" has duplicate Identifier "${id}".`,
                fieldName,
                `Field Name "${fieldName}" can't be saved: two of its coded values share the same identifier. ` +
                  'Delete one of them and add it again, or delete the field, then save.'
              );
            }
            seen.add(Number(id));
          }
          break;
        }
        case 'RADIO GROUP': {
          const seen = new Set<number>();
          for (const option of row.RadioGroups ?? []) {
            const id = String(option?.RadioButtonID ?? '').trim();
            if (!INTEGER_PATTERN.test(id)) {
              throw new FinalDataCheckError(
                `Radio group field "${fieldName}", button "${option?.RadioButtonLabel ?? ''}", has an invalid Radio Button ID "${option?.RadioButtonID ?? ''}".`,
                fieldName,
                `Field Name "${fieldName}" can't be saved: radio button "${option?.RadioButtonLabel ?? ''}" has no valid ID. ` +
                  'Delete that radio button and add it again, or delete the field, then save.'
              );
            }
            if (seen.has(Number(id))) {
              throw new FinalDataCheckError(
                `Radio group field "${fieldName}" has duplicate Radio Button ID "${id}".`,
                fieldName,
                `Field Name "${fieldName}" can't be saved: two of its radio buttons share the same ID. ` +
                  'Delete one of them and add it again, or delete the field, then save.'
              );
            }
            seen.add(Number(id));
          }
          break;
        }
      }
    }
  }

  /**
   * Writes a failure from preparing a definition save to the server `ErrorLog` — the call legacy
   * `MidasErrors.ProcessError` makes from the `Catch` in `FinalDataCheck` (`Focus/UserFormDefinition.vb:9916`).
   * @param error what was thrown
   * @param functionCode the definition's function code (FD / ESD / RDE…), legacy's `FuncCode`
   * @returns the Error Log # the server allocated
   */
  public logSaveError(error: unknown, functionCode: MidasFunctions): Observable<number> {
    const err = error instanceof Error ? error : new Error(String(error));
    const entry: ModelError = {
      DateTime: new Date().toISOString(),
      UserOID: this.authenticationService.getUser()?.OID || 0,
      SessionID: this.authenticationService.getSessionId() || 0,
      ErrorID: 0,
      PatientOID: 0,
      EncounterOID: 0,
      EpisodeOID: 0,
      FuncCode: functionCode,
      WorkstationInfo: `${window.location.hostname}, ${navigator.platform}`,
      ContextInfo: 'Runtime Error',
      // Mirrors legacy's `at MidasPlus.Modules.UserFormDefinition.FinalDataCheck(...)`; `ProductInfo` tells the two apart.
      OtherInfo: 'at UserFormDefinition.FinalDataCheck',
      Message: err.message || 'NA',
      InnerException: 'NA',
      Source: err.name || 'NA',
      Queued: false,
      StackTrace: err.stack || 'NA',
      AuthenticationSource: this.authenticationService.getUser()?.Name || 'NA',
      APIUrlInfo: 'NA',
      BrowserInfo: navigator.userAgent,
      DeviceInfo: `${navigator.platform}, ${window.screen.width}x${window.screen.height}`,
      StatusCode: 0,
      ProductInfo: 'CMANGULAR',
    };
    return this.coreservice.saveErrorEntry(entry);
  }

  /**
   * This method is used to update the form definition type
   * @param functionCode : function code
   * @param formResData: form resposne data
   */

  public getFormDefinitionType(functionCode: string, formResData?, userDefinedFormType?) {
    switch (functionCode) {
      case MidasFunctions.RDEDR:
      case 'RDEDRI': {
        this.formDefinitionType = 'Risk';
        break;
      }
      case MidasFunctions.RDEEHE:
      case 'RDEEHEI': {
        this.formDefinitionType = 'Employee Health';
        break;
      }
      case 'RDEDPI':
      case MidasFunctions.RDEDP: {
        this.formDefinitionType = 'Patient Relations';
        break;
      }
      default: {
        this.formDefinitionType = 'User Fields Definition';
      }
    }

    if (functionCode === MidasFunctions.FD) {
      this.formDefinitionType = formResData?.Type ? formResData?.Type : userDefinedFormType;
    }
    // Medical Records Definition: legacy forces the type to Encounter on every save (`FocusDefinition.vb:2390-2391`).
    if (functionCode === MidasFunctions.MRS) {
      this.formDefinitionType = 'Encounter';
    }

    return this.formDefinitionType;
  }

  resetFormDefinitiontype() {
    this.formDefinitionType = '';
  }

  getResponseTypeSubtabConfig(functionCode, isRDE) {
    let subTabData = {};
    responseTypeSubtabMap.forEach((mapItem) => {
      if (mapItem.name === this.formDefinitionType || mapItem.name === functionCode) {
        subTabData = responseTypeSubTabCommonConfig[mapItem.key];
      }
    });
    if (isRDE) {
      subTabData = responseTypeSubTabCommonConfig.FieldSubTabsRDE;
    }
    if (functionCode === 'FD') {
      subTabData = responseTypeSubTabCommonConfig.FocusSubTabPatient;
    }
    return subTabData;
  }

  public setHeaderItems(endsWith: boolean, formOID: number, functionCode: string, fieldsTabData: number) {
    const activationText = endsWith ? 'Activate form' : 'Deactivate form';
    let items: object[] = [];
    const qualifyingCriteriaItem = {
      text: 'View qualifying criteria',
      icon: 'si-list-checks',
      key: 'View qualifying criteria',
    };
    const activationItem = {
      text: activationText,
      icon: endsWith ? 'si-power' : 'si-power-off',
      key: activationText,
    };
    const deleteItem = {
      text: 'Delete form',
      icon: 'si-trash-2',
      key: 'Delete',
    };
    if (functionCode !== 'ESD' && formOID !== 0) {
      items?.push(activationItem);
    }
    if (fieldsTabData > 0 && formOID !== 0) {
      items?.push(deleteItem);
    }
    if (functionCode === 'FD') {
      items?.push(qualifyingCriteriaItem);
    }
    return items;
  }

  public openModal(message) {
    const modalOptions = this.modalWindowConfig(message, true);
    modalOptions.ignoreBackdropClick = false;
    return this.modalService?.show(MessageComponent, modalOptions);
  }

  triggerReponseTypeChange(responseType) {
    this.updateReponseType.next(responseType);
  }

  /**
   * This method is used to validate all grid related functionality while saving a form.
   * @param formData  formdefinition form data
   * @returns true/false based on validtity
   */
  public validateFormRename(formData): boolean {
    if (
      this.formNameRef !== undefined &&
      this.formNameRef?.toLocaleLowerCase() !== formData?.name?.toLocaleLowerCase() &&
      formData?.OID !== ''
    ) {
      let deactivated =
        this.formNameRef?.includes('@') && !formData?.name?.includes('@')
          ? validationMessage.Activated
          : !this.formNameRef?.includes('@') && formData?.name?.includes('@')
          ? validationMessage.Deactivated
          : '.';
      this.errorMessage =
        validationMessage.Renamed_From +
        this.formNameRef?.toUpperCase() +
        validationMessage.To +
        formData?.name?.toUpperCase() +
        deactivated;
      return true;
    }
    return false;
  }
  /**
   * This method is used to validate all grid related functionality while saving a form.
   * @param formData  formdefinition form data
   * @returns true/false based on validtity
   */
  public validateGrid(formData): boolean {
    const gridList = this.getDataBasedOnResponseType(formData, 'GRID');
    if (gridList?.length) {
      let msAllGridMsg: string = '';
      gridList.forEach((data) => {
        const counter = formData?.fieldsTab?.filter((row) => row?.MemberOf?.OID === data?.FieldID);
        if (!counter.length) {
          msAllGridMsg += data?.Criteria + '\n <br/>';
        }
      });
      if (msAllGridMsg !== '') {
        this.errorMessage = validationMessage?.No_Child_Grid_Error + msAllGridMsg;
        return true;
      }
    }
    return false;
  }
  /**
   * This method is used to validate all computed repose type related functionality while saving a form.
   * @param formData  formdefinition form data
   * @returns true/false based on validtity
   */
  public validateComputed(formData): boolean {
    const gridList = this.getDataBasedOnResponseType(formData, 'COMPUTED');
    if (gridList?.length) {
      /**'First check if this is a new calc field.  If so, no need to check further.**/
      const newField = gridList?.filter((data) => data.LocationToStore === '');
      if (newField.length) {
        this.errorMessage = validationMessage?.Computed_Warning;
        return true;
      }
    }
    return false;
  }
  public validateExplorerLookUp(formData): boolean {
    let responseTpe = [
      'CATEGORICAL',
      'TEXT',
      'CHECKBOX',
      'NUMERIC',
      'ELAPSED DAYS',
      'ELAPSED TIME',
      'ELAPSED COMBINED DAYS/TIME',
      'COMPUTED',
      'COMBINED DATE/TIME',
      'DATE',
      'DROP DOWN SINGLE SELECT',
      'TIME',
      'RADIO GROUP',
      'SELECT SINGLE',
      'YES/NO',
      'YES/NO/BLANK',
      'YES/NO/NA/BLANK',
      'YES/NO/UNKNOWN',
      'YES/NO/UNKNOWN/BLANK',
    ];

    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return formData?.some((data) => {
      if (responseTpe.includes(data?.ResponseValidation?.Name)) {
        return true;
      } else {
        return false;
      }
    });
  }
  /**
   * This method will filter data based on response type
   * @param formData formdefinition form data
   * @param resType Response type
   * @returns Filtered list based on response type
   */
  private getDataBasedOnResponseType(formData, resType) {
    const list: Array<FocusCriteriaDefnCriteria> = formData?.fieldsTab?.filter(
      (row: FocusCriteriaDefnCriteria) => row?.ResponseValidation?.Name === resType && row?.LocationToStore === ''
    );
    return list;
  }

  /**
   *
   * @param ErrorMessage Error message content
   * @param isCancelRequired show cancel and ok button status
   * @returns modal service observable
   */
  public userResponseModal(
    ErrorMessage: String = 'Error!',
    isCancelRequired: boolean = true,
    scrollable: boolean = false
  ): Observable<boolean> {
    const message = ErrorMessage;
    const modalOptions = this.modalWindowConfig(message, isCancelRequired);
    modalOptions.ignoreBackdropClick = true;
    // For unbounded lists (e.g. one line per empty grid): cap the dialog to the viewport and scroll
    // only the message so the title and buttons stay in view.
    if (scrollable) {
      modalOptions.class += ' message-dialog-scroll';
    }
    this.validateSaveModal = this.modalService?.show(MessageComponent, modalOptions);
    const resultSubject = new Subject<boolean>();
    this.subSink.sink = this.modalService?.onHide?.subscribe(() => {
      if (this.validateSaveModal) {
        this.validateSaveModal?.hide();

        if (this.validateSaveModal?.content?.value === 'OK') {
          resultSubject.next(true);
        } else {
          resultSubject.next(false);
        }
        resultSubject.complete();
      }
    });

    return resultSubject.asObservable();
  }

  public modalWindowConfig(windowMessage, canButton: boolean = false, confirmOK: boolean = false) {
    const btnConfirmOK = confirmOK ? 'Confirm' : 'OK';
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Caution',
        message: windowMessage,
        icon: MessageIcon?.warning,
        responseButtons: canButton
          ? [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: btnConfirmOK, value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]
          : [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
  }
  public getDropdownlist(functionCode): Observable<DictLookupResults> {
    const modalStructure: DictLookupParameters = {
      DictNum: functionCode,
      MaxToReturn: 10000,
      PageSize: 500,
      DisplayFields: 'DefaultValue',
      Fetch: 'DefaultValue',
      IndexExactMatch: 'DefaultValue',
      SearchIndices: 'DefaultValue',
      ShowDeactivatedTerms: false,
      SortColumnDirection: 'Descending',
    };
    return this.coreservice.dictionaryLookup(modalStructure);
  }

  /**
   * @param theData - the current server object
   * @param theForm - the definition form
   * @param rulesTabData - the Rules-tab payload
   * @param previewSave - `true` when this save was started by `Preview` (legacy's `Save and Preview`);
   *   see the `Preview` field below.
   * @param functionCode - the editor's function code. Only `MRS` changes the payload (see the end of
   *   this method); every other caller may omit it.
   * @returns the `FocusCriteriaDefn` to send
   */
  public saveFocusDefinition(theData, theForm, rulesTabData, previewSave: boolean = false, functionCode?: string) {
    let formType: FocusDefnType;
    let originType: FocusDefnCriteriaOrigin;
    const UserInfo: DictTerm = {
      OID: this.authenticationService.getUser()?.OID,
      Name: this.authenticationService.getUser()?.Name,
      Code: this.authenticationService.getUser()?.Code,
    };
    const validTypes = ['Patient Relations', 'Employee Health', 'Encounter', '', 'Risk', 'User Fields Definition'];

    formType = validTypes.includes(theForm?.getRawValue()?.focusDefnType)
      ? 'Encounter'
      : theForm?.getRawValue()?.focusDefnType;

    switch (theForm?.getRawValue()?.focusDefnType) {
      case 'User Fields Definition':
        originType = 'ExtendedScreen';
        break;
      case 'Encounter':
      case 'Process':
      case 'Patient':
        originType = 'Focus';
        break;
      case 'Risk':
        originType = 'RiskManagement';
        break;
      case 'Employee Health':
        originType = 'RiskRdeEmphealth';
        break;
      case 'Patient Relations':
        originType = 'PatientRelations';
        break;
    }
    let SaveObject: FocusCriteriaDefn = {
      OID: theData?.OID,
      AuthenticationRequired: theForm.getRawValue()?.authentication,
      Name: theForm?.getRawValue()?.name,
      Criteria: theForm?.getRawValue()?.fieldsTab,
      QualifyingCriteria: theForm?.getRawValue()?.qualifyingTab?.qualifyingCriteria,
      Draft: theForm?.getRawValue()?.draft,
      Type: formType,
      Origin: originType,
      SaveValidation: theData?.SaveValidation,
      StandardFileNumber: theData?.StandardFileNumber,
      LockID: theData?.LockID,
      LockMessage: theData?.LockMessage,
      DisplayDeactivatedItems: theForm?.getRawValue()?.displayDeactivatedItems,
      /*
       * `Preview` is NOT the `Display rules in preview` toggle, which is what used to be sent here
       * (`theForm.getRawValue().preview`).
       *
       * In legacy it is `mbPreview` (`Focus/UserFormDefinition.vb:6979`, `:23494`/`:23623`) — a flag set
       * only for the duration of a `Save and Preview` click and cleared again afterwards, telling the
       * Cache save "this save is the one that precedes a preview". Legacy never reads it back off the
       * object it loads, and `^MIDFD` does not keep it; sending the view toggle in its place therefore
       * both mis-stated the save mode and, because the `Get` returns nothing for it, reset the user's
       * toggle to `false` on every Save & continue.
       *
       * The `Display rules in preview` toggle's legacy counterpart is `chkBlockRules`, which is read
       * straight into the preview launch's `PreviewBlockRules` parameter and is never persisted at all.
       */
      Preview: previewSave,
      // `cm-text` yields a string; `FocusCriteriaDefn.PromptColumnWidth` is an Integer on the server.
      PromptColumnWidth: Number(theForm?.getRawValue()?.formTab?.PromptColumnWidth),
      AllowLoadFromLastEntry: theForm?.getRawValue()?.formTab?.AllowLoadFromLastEntry,
      FocusRestriction: theForm?.getRawValue()?.formTab?.FocusRestriction,
      UpdateBy: UserInfo,
      RDESaveButtonDisplay: theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions?.RDESaveButtonDisplay || 'MakeAnotherEntry',
      RDESaveLinkLabel: theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions?.RDESaveLinkLabel || '',
      RDESaveLinkPtName: theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions?.RDESaveLinkPtName || false,
      RDESaveLinkUrl: theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions?.RDESaveLinkUrl || '',
      RDESaveText: theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions?.RDESaveText || '',
      // D-10 — `|| ''` sent an empty *string* for a definition with no rules, which the server reads as a
      // malformed list rather than an empty one. `Rules` is an array on the wire, so an empty array is the
      // only correct "no rules" payload.
      Rules: rulesTabData?.length ? rulesTabData : [],
    };
    if (functionCode === MidasFunctions.MRS) {
      // Medical Records Definition (engg-task 11.12, CF-018 / CF-027). The `focusDefnType` switch above maps
      // `Encounter` to origin `Focus`, which would file the record as a Focus Definition that the legacy
      // `MRS` screen (filtered on `FocusDefnMedRecQA`, piece 6 = `M`) can never see again. Set explicitly:
      // - `Origin`: `MedicalRecordsQM` (^ENUM `M`);
      // - `Type`: always `Encounter` (legacy `FocusDefinition.vb:2390-2391`);
      // - `Draft` / `AuthenticationRequired` / `Preview`: `false` — legacy MR has none of them (D-5);
      // - `DisplayDeactivatedItems`: the control, which the MRS editor never writes (its Settings toggle is a
      //   UI-only filter, Q3), so this is the value the definition was loaded with.
      SaveObject = {
        ...SaveObject,
        Origin: FocusDefnCriteriaOrigin.MedicalRecordsQM,
        Type: FocusDefnType.Encounter,
        Draft: false,
        AuthenticationRequired: false,
        Preview: false,
      };
    }
    return SaveObject;
  }

  public isMandatoryFieldsMissing(fieldTableData, mandatoryList) {
    let missingMandatoryList: string[] = [];

    if (mandatoryList?.Fields?.length) {
      for (const data of mandatoryList.Fields) {
        if (data.LocatationToStore !== '36.037||3') {
          let isExist = false;
          for (const fieldData of fieldTableData) {
            if (fieldData.LocationToStore === data.LocatationToStore) {
              isExist = true;
              break;
            }
          }
          if (!isExist) {
            missingMandatoryList.push(data.FieldName);
          }
        }
      }
    }
    return missingMandatoryList;
  }

  public setValidationMessage(missingMandatoryList) {
    const oneOrMOre = missingMandatoryList.length === 1 ? ' field is' : ' fields are';
    let message = missingMandatoryList.join('<br>');
    return (
      validationMessage?.RDE_Mandatory_Start +
      oneOrMOre +
      validationMessage?.RDE_Mandatory_Middle +
      '<br>' +
      message +
      '<br> ' +
      validationMessage?.RDE_Change_Msg
    );
  }
}
