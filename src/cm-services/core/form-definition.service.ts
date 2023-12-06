import { Injectable } from '@angular/core';
import { SelectItem } from 'primeng/api';
import {
  RDEService,
  FocusService,
  FocusCriteriaDefn,
  FocusCriteriaDefnCheckName,
  RDEParameters,
  MidasFunctions,
  CoreService,
  DictLookupResults,
  DictFilter,
} from 'projects/cm-midas-api';
import { DictLookupParameters } from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import {
  ExcludeGridFromListedResponseType,
  ExcludeList,
  responseTypeSubTabCommonConfig,
  responseTypeSubtabMap,
  ResponseTypeObject,
} from 'src/cm-model/form-definition';

@Injectable({
  providedIn: 'root',
})
export class FormDefinitionService {
  public disableAddaboveFD = new BehaviorSubject<boolean>(true);
  public disableAddaboveFD$ = this.disableAddaboveFD.asObservable();

  public disableAddaboveRDE = new BehaviorSubject<boolean>(true);
  public disableAddaboveRDE$ = this.disableAddaboveRDE.asObservable();

  public disableAddaboveESD = new BehaviorSubject<boolean>(true);
  public disableAddaboveESD$ = this.disableAddaboveESD.asObservable();

  public addtopRow = new Subject<void>();
  public addbottomRow = new Subject<void>();
  public addaboveSelectedRow = new Subject<void>();
  public FavouriteClass = new Subject<void>();
  public updateReponseType = new BehaviorSubject<ResponseTypeObject>({} as ResponseTypeObject);

  FavouriteClass$ = this.FavouriteClass.asObservable();

  addtopRow$ = this.addtopRow.asObservable();
  addbottomRow$ = this.addbottomRow.asObservable();
  addaboveSelectedRow$ = this.addaboveSelectedRow.asObservable();
  formDefinitionType: string = '';
  updateReponseType$ = this.updateReponseType.asObservable();

  constructor(
    private rdeDefinitionService: RDEService,
    private focusService: FocusService,
    private coreservice: CoreService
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
   * getRdeUserFormData this methode is to get form details based on form id
   * @param focusOID  form id
   * @returns  form details
   */
  public getRdeUserFormData(focusOID: number): Observable<FocusCriteriaDefn> {
    return this.focusService.getUserFormDefinition(focusOID);
  }

  /**
   * getResponseType this methode is to get form details based on form id
   * @param focusOID  form id
   * @returns  form details
   */
  public getResponseType(functionCode): Observable<DictLookupResults> {
    let filterValue: DictFilter;
    // if (functionCode === MidasFunctions.RDEDR || functionCode === MidasFunctions.RDEEHE || functionCode === MidasFunctions.RDEDP) {
    //   filterValue = 'FocusDefnLabelTypes';
    // }else{
    //   filterValue = 'FocusDefnFocusTypes'
    // }

    filterValue =
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP
        ? 'FocusDefnLabelTypes'
        : 'FocusDefnFocusTypes';

    const modalStructure: DictLookupParameters = {
      DictNum: 'CriteriaRespValid_94',
      MaxToReturn: 1000,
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
    //console.log(modalStructure)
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
  triggerClassToggleFav() {
    this.FavouriteClass.next();
  }

  toggleAddAboveFD(newValue: boolean): void {
    this.disableAddaboveFD.next(newValue);
  }
  toggleAddAboveESD(newValue: boolean): void {
    this.disableAddaboveESD.next(newValue);
  }
  toggleAddAboveRDE(newValue: boolean): void {
    this.disableAddaboveRDE.next(newValue);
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
    if (selectedRowData?.value?.LocationToStore !== '') {
      /*For saved fields - If LocationToStore is empty then its a newly added or drafte mode added field,
      if its not empty then its a saved row*/
      filteredData = memberList?.filter((data) => {
        if (this.isSelectedMemberOfIsGrid(data, fieldData, 'GRID')) {
          /*Return GRID items*/
          return data === selectedRowData?.value?.MemberOf?.Name;
        } else {
          /*Eleminating GRID items*/
          return data !== selectedRowData?.value?.Criteria && !this.isSelectedMemberOfIsGrid(data, fieldData, 'GRID');
        }
      });
    } else {
      /*For newly added fields*/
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
    fieldData?.forEach((data) => {
      if (data?.Criteria === memberOfItemName && data?.ResponseValidation?.Name === type) {
        status = true;
      }
    });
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
    }

    if (functionCode === MidasFunctions.FD || functionCode === MidasFunctions.FDI) {
      this.formDefinitionType = formResData?.Type ? formResData?.Type : userDefinedFormType;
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
    return subTabData;
  }

  public setHeaderItems(endsWith: boolean, formname: string, functionCode: string) {
    const activationText = endsWith ? 'Activate form' : 'Deactivate form';
    const items: object[] = [];
    const qualifyingCriteriaItem = {
      text: 'View qualifying criteria',
      icon: 'si-list-checks',
      key: 'View qualifying criteria',
    };
    const activationItem = {
      text: activationText,
      icon: endsWith ? 'si-power' : 'si-power-off',
      key: activationText,
      disabled: formname === '',
    };
    if (functionCode !== 'ESD' && functionCode !== 'ESDI') {
      items?.push(activationItem);
    }
    if (functionCode === 'FD') {
      items?.push(qualifyingCriteriaItem);
    }
    return items;
  }

  triggerReponseTypeChange(responseType) {
    this.updateReponseType.next(responseType);
  }
}
