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
} from 'projects/cm-midas-api';
import { BehaviorSubject, Observable, Subject, firstValueFrom, forkJoin } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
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

interface request {
  errorMessage: string;
  isCancelRequired: boolean;
  resultSubject: Subject<boolean>;
}

@Injectable({
  providedIn: 'root',
})
export class FormDefinitionService {
  public disableAddabove = new BehaviorSubject<boolean>(true);
  public disableAddabove$ = this.disableAddabove.asObservable();

  public addtopRow = new Subject<void>();
  public addbottomRow = new Subject<void>();
  public addaboveSelectedRow = new Subject<void>();
  public FavouriteClass = new Subject<void>();
  public updateReponseType = new BehaviorSubject<ResponseTypeObject>({} as ResponseTypeObject);
  public ResponseTypeob = new Subject();
  /** edit info at focus designer page */
  public enableEditInfo: boolean;

  FavouriteClass$ = this.FavouriteClass.asObservable();

  addtopRow$ = this.addtopRow.asObservable();
  addbottomRow$ = this.addbottomRow.asObservable();
  addaboveSelectedRow$ = this.addaboveSelectedRow.asObservable();
  formDefinitionType: string = '';
  updateReponseType$ = this.updateReponseType.asObservable();
  public errorMessage: string = '';
  public formNameRef: string = ''; //This variable hold form name
  public validateSaveModal: BsModalRef;
  public cancelSubscription;
  modalQueue: request[] = [];
  constructor(
    private rdeDefinitionService: RDEService,
    private focusService: FocusService,
    public coreservice: CoreService,
    protected modalService: BsModalService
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

  public ResponseType(functionCode): Observable<ResponseTypeObjectAPI> {
    let code: MidasFunctions;
    let single = 'Single';
    let responseType = JSON.parse(sessionStorage?.getItem('responseType')) || {};
    code =
      functionCode === MidasFunctions.RDEDP ||
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE
        ? MidasFunctions.RDEDP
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

  toggleAddAbove(newValue: boolean): void {
    this.disableAddabove.next(newValue);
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
          return data !== selectedRowData?.value?.Criteria;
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
    for (let i = 0; i <= fieldData?.length; i++) {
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

  public setHeaderItems(endsWith: boolean, formOID: number, functionCode: string) {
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
    };
    if (functionCode !== 'ESD' && formOID !== 0) {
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

  // /**
  //  * This method is used to handle form validation
  //  * @param formReference - formdefinition form data
  //  * @param draft - Draft mode status
  //  * @returns true/false based on validation check
  //  */
  // public validateSave(formReference, draft): Observable<boolean> {
  //   const formData = formReference.getRawValue();
  //   return new Observable<boolean>((observer) => {
  //     if (!draft) {
  //       /**'If in non-draft mode and a grid, check if grid has at least one member*/
  //       if (this.validateGrid(formData)) {
  //         this.modalWindow(this.errorMessage).subscribe((result) => {
  //           observer.next(result);
  //         });
  //       } else if (this.validateComputed(formData)) {
  //         this.modalWindow(this.errorMessage).subscribe((result) => {
  //           observer.next(result);
  //         });
  //       }
  //     }
  //     if (this.validateFormRename(formData)) {
  //       this.modalWindow(this.errorMessage).subscribe((result) => {
  //         observer.next(result);
  //       });
  //     } else {
  //       observer.next(true);
  //     }
  //     observer.complete();
  //   });
  // }

  // /**
  //  * This method is used to validate all grid related functionality while saving a form.
  //  * @param formData  formdefinition form data
  //  * @returns true/false based on validtity
  //  */
  // public validateFormRename(formData) {
  //   if (this.formNameRef !== undefined && this.formNameRef !== formData?.name && formData?.OID !== '') {
  //     let deactivated =
  //       this.formNameRef?.includes('@') && !formData?.name?.includes('@')
  //         ? ' and activated.'
  //         : !this.formNameRef?.includes('@') && formData?.name?.includes('@')
  //         ? ' and deactivated.'
  //         : '.';
  //     this.errorMessage =
  //       'The definition will be renamed from ' +
  //       this.formNameRef?.toUpperCase() +
  //       ' to ' +
  //       formData?.name?.toUpperCase() +
  //       deactivated;
  //     return true;
  //   }
  //   return false;
  // }
  // /**
  //  * This method is used to validate all grid related functionality while saving a form.
  //  * @param formData  formdefinition form data
  //  * @returns true/false based on validtity
  //  */
  // public validateGrid(formData) {
  //   const gridList = this.getDataBasedOnResponseType(formData, 'GRID');
  //   if (gridList.length) {
  //     let msAllGridMsg: string = '';
  //     gridList.forEach((data) => {
  //       const counter = formData?.fieldsTab?.filter((row) => row?.MemberOf?.OID === data.FieldID);
  //       if (!counter.length) {
  //         msAllGridMsg += data.Criteria + '\n <br/>';
  //       }
  //     });
  //     if (msAllGridMsg !== '') {
  //       this.errorMessage = validationMessage?.No_Child_Grid_Error + msAllGridMsg;
  //       return true;
  //     }
  //   }
  //   return false;
  // }
  // /**
  //  * This method is used to validate all computed repose type related functionality while saving a form.
  //  * @param formData  formdefinition form data
  //  * @returns true/false based on validtity
  //  */
  // public validateComputed(formData) {
  //   const gridList = this.getDataBasedOnResponseType(formData, 'COMPUTED');
  //   if (gridList.length) {
  //     /**'First check if this is a new calc field.  If so, no need to check further.**/
  //     const newField = gridList?.filter((data) => data.LocationToStore === '');
  //     if (newField.length) {
  //       this.errorMessage = validationMessage.Computed_Warning;
  //       return true;
  //     }
  //   }
  //   return false;
  // }
  // /**
  //  * This method will filter data based on response type
  //  * @param formData formdefinition form data
  //  * @param resType Response type
  //  * @returns Filtered list based on response type
  //  */
  // private getDataBasedOnResponseType(formData, resType) {
  //   const list: Array<FocusCriteriaDefnCriteria> = formData?.fieldsTab?.filter(
  //     (row: FocusCriteriaDefnCriteria) => row?.ResponseValidation?.Name === resType
  //   );
  //   return list;
  // }

  // public modalWindow(ErrorMessage: String = 'Error!', isCancelRequired: boolean = true): Observable<boolean> {
  //   const message = ErrorMessage;
  //   const modalOptions = this.modalWindowConfig(message, isCancelRequired);
  //   modalOptions.ignoreBackdropClick = true;
  //   this.validateSaveModal = this.modalService?.show(MessageComponent, modalOptions);
  //   const resultSubject = new Subject<boolean>();
  //   this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
  //     if (this.validateSaveModal) {
  //       this.validateSaveModal?.hide();
  //       if (this.cancelSubscription) {
  //         this.cancelSubscription?.unsubscribe();
  //       }
  //       if (this.validateSaveModal?.content?.value === 'OK') {
  //         resultSubject.next(true);
  //       } else {
  //         resultSubject.next(false);
  //       }
  //       resultSubject.complete();
  //     }
  //   });

  //   return resultSubject.asObservable();
  // }
  // private modalWindowConfig(windowMessage, canButton: boolean = false) {
  //   return Utilities?.getModalOptions<MessageComponent>(
  //     {
  //       title: 'Caution',
  //       message: windowMessage,
  //       icon: MessageIcon?.warning,
  //       cancelbuttontext: canButton ? 'Cancel' : 'OK',
  //       cancelstyle: 'btn-primary',
  //       responseButtons: canButton ? [{ text: 'OK', value: 'OK', class: '' }] : [],
  //     },
  //     'message-dialog'
  //   );
  // }

  // public clearFormName() {
  //   this.formNameRef = '';
  // }
  /**
   * This method is used to handle form validation
   * @param formReference - formdefinition form data
   * @param draft - Draft mode status
   * @returns true/false based on validation check
   */
  public validateSave(formReference, draft): Observable<boolean> {
    const formData = formReference.getRawValue();
    return new Observable<boolean>((observer) => {
      if (!draft) {
        /**'If in non-draft mode and a grid, check if grid has at least one member*/
        if (this.validateGrid(formData)) {
          this.modalWindow(this.errorMessage).subscribe((result) => {
            observer.next(result);
          });
        } else if (this.validateComputed(formData)) {
          this.modalWindow(this.errorMessage).subscribe((result) => {
            observer.next(result);
          });
        }
      }
      if (this.validateFormRename(formData)) {
        this.modalWindow(this.errorMessage).subscribe((result) => {
          observer.next(result);
        });
      } else {
        observer.next(true);
      }
      observer.complete();
    });
  }

  /**
   * This method is used to validate all grid related functionality while saving a form.
   * @param formData  formdefinition form data
   * @returns true/false based on validtity
   */
  public validateFormRename(formData) {
    if (this.formNameRef !== undefined && this.formNameRef !== formData?.name && formData?.OID !== '') {
      let deactivated =
        this.formNameRef?.includes('@') && !formData?.name?.includes('@')
          ? ' and activated.'
          : !this.formNameRef?.includes('@') && formData?.name?.includes('@')
          ? ' and deactivated.'
          : '.';
      this.errorMessage =
        'The definition will be renamed from ' +
        this.formNameRef?.toUpperCase() +
        ' to ' +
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
  public validateGrid(formData) {
    const gridList = this.getDataBasedOnResponseType(formData, 'GRID');
    if (gridList.length) {
      let msAllGridMsg: string = '';
      gridList.forEach((data) => {
        const counter = formData?.fieldsTab?.filter((row) => row?.MemberOf?.OID === data.FieldID);
        if (!counter.length) {
          msAllGridMsg += data.Criteria + '\n <br/>';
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
  public validateComputed(formData) {
    const gridList = this.getDataBasedOnResponseType(formData, 'COMPUTED');
    if (gridList.length) {
      /**'First check if this is a new calc field.  If so, no need to check further.**/
      const newField = gridList?.filter((data) => data.LocationToStore === '');
      if (newField.length) {
        this.errorMessage = validationMessage.Computed_Warning;
        return true;
      }
    }
    return false;
  }
  /**
   * This method will filter data based on response type
   * @param formData formdefinition form data
   * @param resType Response type
   * @returns Filtered list based on response type
   */
  private getDataBasedOnResponseType(formData, resType) {
    const list: Array<FocusCriteriaDefnCriteria> = formData?.fieldsTab?.filter(
      (row: FocusCriteriaDefnCriteria) => row?.ResponseValidation?.Name === resType
    );
    return list;
  }

  // public modalWindow(ErrorMessage: String = 'Error!', isCancelRequired: boolean = true): Observable<boolean> {
  //   const message = ErrorMessage;
  //   const modalOptions = this.modalWindowConfig(message, isCancelRequired);
  //   modalOptions.ignoreBackdropClick = true;
  //   this.validateSaveModal = this.modalService?.show(MessageComponent, modalOptions);
  //   const resultSubject = new Subject<boolean>();
  //   this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
  //     if (this.validateSaveModal) {
  //       this.validateSaveModal?.hide();
  //       if (this.cancelSubscription) {
  //         this.cancelSubscription?.unsubscribe();
  //       }
  //       if (this.validateSaveModal?.content?.value === 'OK') {
  //         resultSubject.next(true);
  //       } else {
  //         resultSubject.next(false);
  //       }
  //       resultSubject.complete();
  //     }
  //   });

  //   return resultSubject.asObservable();
  // }

  public modalWindow(ErrorMessage: string = 'Error!', isCancelRequired: boolean = true): Observable<boolean> {
    const request: request = {
      errorMessage: ErrorMessage,
      isCancelRequired,
      resultSubject: new Subject<boolean>(),
    };
    this.modalQueue.push(request);
    this.processModalQueue();
    return request.resultSubject.asObservable();
  }

  private processModalQueue(): void {
    if (this.modalQueue.length === 1) {
      this.processNextModalRequest();
    }
  }

  private processNextModalRequest(): void {
    if (this.modalQueue.length === 0) {
      return; // No more requests in the queue
    }
    const request = this.modalQueue[0];
    const message = request.errorMessage;
    const isCancelRequired = request.isCancelRequired;
    const modalOptions = this.modalWindowConfig(message, isCancelRequired);
    modalOptions.ignoreBackdropClick = true;
    this.validateSaveModal = this.modalService?.show(MessageComponent, modalOptions);
    this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
      if (this.validateSaveModal) {
        this.validateSaveModal?.hide();
        if (this.cancelSubscription) {
          this.cancelSubscription?.unsubscribe();
        }
        if (this.validateSaveModal?.content?.value === 'OK') {
          request.resultSubject.next(true);
        } else {
          request.resultSubject.next(false);
        }
        request.resultSubject.complete();
        this.modalQueue.shift(); // Remove the processed request from the queue
        this.processNextModalRequest(); // Process the next request in the queue
      }
    });
  }

  private modalWindowConfig(windowMessage, canButton: boolean = false) {
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Caution',
        message: windowMessage,
        icon: MessageIcon?.warning,
        cancelbuttontext: canButton ? 'Cancel' : 'OK',
        cancelstyle: 'btn-primary',
        responseButtons: canButton ? [{ text: 'OK', value: 'OK', class: '' }] : [],
      },
      'message-dialog'
    );
  }

  public clearFormName() {
    this.formNameRef = '';
  }
}
