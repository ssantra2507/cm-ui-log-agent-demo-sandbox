import {
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
  ViewEncapsulation,
  OnDestroy,
  ViewChildren,
  QueryList,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';

import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria, MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import {
  FieldSubTabsUFD,
  FieldSubTabsRDE,
  FocusSubTabProcess,
  FocusSubTabPatient,
  FocusSubTabEncounter,
  UFDResponseTypes,
  ResponseSingleSelectDropDownType,
  RDEResponseTypes,
  MemberOfTypes,
  ConditionalMemberOfTypes,
} from 'src/cm-model/form-definition';
import { SelectItem } from 'primeng/api';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Subscription, delay, of } from 'rxjs';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

import { warningMessages, fieldsTabComponentText } from 'src/cm-core/classes/constant';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, OnChanges, OnDestroy
{
  responseTypeChangeModelRef: BsModalRef;
  cancelSubscription;
  previousResponseType: string = '';
  previousFieldName: string = '';

  @Input() theModel;
  @Input() theType;
  @Input() displayDeactivatedItems;
  @Input() screenModeValue;
  @ViewChild('fields') fieldsTableWrapper: Table;
  @ViewChildren('rowExpansionContent') rowExpansionContentList: QueryList<unknown>;

  @ViewChild('datatable') pTable: Table;

  @ViewChild('tableDrag', { static: false }) tableDrag: Table;
  @ViewChild('menu') public menu;
  @ViewChild('tableDrag') FormsTable: Table;

  columns = ['Field Name', 'Response Type', 'Active', 'Member Of'];
  selectedField;
  fieldsData = [];
  subtabList: string[] = [];
  isRDE: boolean = false;
  isFD: boolean = false;
  isCustomize: boolean = false;
  hasTexError: boolean = false;
  hasErrorindex: number;
  isESD: boolean = false;
  contMenuExpand: boolean = true;
  splChar: string = '';
  type: string = '';
  selectedTab = '';
  statuses: SelectItem[] = [];
  memberoFList: SelectItem[] = [];
  items: ISymplContextualMenuItem[] = [];
  dragging = false;
  currentRowIndex: number;
  currentRowIndexDragging: number;
  fieldClassName: string;
  itemsbtn: ISymplContextualMenuItem[] = [];
  selectedIndex: number;
  duplicateWarningRef;
  mandatoryWarningModalRef;
  toolTipelement;
  public isTabDevice: boolean = false;

  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService,
    protected route: ActivatedRoute
  ) {
    super(modalService, cdRef);
    this.isTabDevice = isIOSDevice();
  }
  private previewSubscription: Subscription;
  public addTopsubscription: Subscription;
  public addBottomsubscription: Subscription;
  public addAboveSelectedsubscription: Subscription;
  ngOnInit(): void {
    if (parseInt(this.route.snapshot.paramMap.get('FormOID')) === 0 && !this.fieldsData?.length) {
      this.addbottom();
    }

    this.isRDE =
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
        ? true
        : false;

    this.isFD = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
    this.isESD = this.route.snapshot.paramMap.get('FunctionCode') === 'ESD' ? true : false;
    this.previewSubscription = this.formDefinitionService.enableEditBInfo$.subscribe((className: string) => {
      this.fieldClassName = this.isTabDevice && className === 'field-wrapper' ? 'field-wrapper-ipad' : className;
    });
    this.addTopsubscription = this.formDefinitionService.addtopRow$.subscribe(() => {
      this.addtop();
      this.selectedIndex += 1;
    });
    this.addBottomsubscription = this.formDefinitionService.addbottomRow$.subscribe(() => {
      this.addbottom();
    });
    this.addAboveSelectedsubscription = this.formDefinitionService.addaboveSelectedRow$.subscribe(() => {
      this.addselected(this.selectedIndex);
    });
  }
  noInvalidCacheCharacters(event, index) {
    const val = event?.target?.value;
    const chars = [];
    this.hasErrorindex = index;
    if (val && typeof val === 'string') {
      const regex = /^(?!.*[~^\\\\])/;
      if (regex.exec(val)) {
        this.splChar = '';
        this.fieldsData[index].IsValid = false;
      } else {
        this.hasTexError = true;
        this.fieldsData[index].IsValid = true;
        this.splChar = event.key;
        if (val.indexOf('^') >= 0) {
          chars.push('^');
        }
        if (val.indexOf('~') >= 0) {
          chars.push('~');
        }
        if (val.indexOf('\\') >= 0) {
          chars.push('\\');
        }

        if (chars.length === 1) {
          this.splChar = chars[0];
        } else if (chars.length === 2) {
          this.splChar = chars[0] + ' or ' + chars[1];
        } else if (chars.length === 3) {
          this.splChar = chars[0] + ', ' + chars[1] + ', or ' + chars[2];
        }
        event.preventDefault();
        return false;
      }
    }
  }
  ngOnDestroy(): void {
    if (this.previewSubscription) {
      this.previewSubscription.unsubscribe();
    }
    if (this.addTopsubscription) {
      this.addTopsubscription.unsubscribe();
    }
    if (this.addBottomsubscription) {
      this.addBottomsubscription.unsubscribe();
    }
    if (this.addAboveSelectedsubscription) {
      this.addAboveSelectedsubscription.unsubscribe();
    }
  }

  cloneRow(rowIndex, definitionGridData) {
    let newData = Object.assign({}, definitionGridData);
    newData.isDuplicate = true;
    newData.FieldID = this.generateUniqueFieldID();
    newData.ResponseValidation = {
      OID: null,
      Name: definitionGridData.ResponseValidation.Name,
      Code: definitionGridData.ResponseValidation.Code,
    };
    const nextIndex = rowIndex + 1;
    this.fieldsData.splice(nextIndex, 0, newData);
  }
  removeRow(rowIndex) {
    this.fieldsData.splice(rowIndex, 1);
    this.unselected();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.fieldsData = Utilities.filterArrayWithFlag(this.theModel, this.displayDeactivatedItems, 'Active');
      this.updateFieldMemberOfListData();
    }
    if (!this.fieldsData.find((fieldData) => fieldData.quickMenuItems)) {
      this.setQuickMenuItems();
    }
  }
  // Context Menu value are setting here.
  private setQuickMenuItems() {
    let newquickMenuItems = [];
    this.fieldsData.forEach((fieldData, index) => {
      newquickMenuItems = [
        { text: 'Copy & paste row', icon: 'pi si-copy', key: 'CloneRow' },
        { text: 'Customize row', icon: 'pi si-edit', key: 'Customize', disabled: false },
        { text: 'Delete row', icon: 'pi si-trash-2', key: 'Delete' },
      ];
      this.fieldsData[index].quickMenuItems = newquickMenuItems;
    });
  }

  updateFieldMemberOfListData(newMemberOfName: string = null) {
    this.memberoFList = [];
    this.fieldsData?.forEach((rowData) => {
      if (
        this.previousFieldName !== '' &&
        rowData?.MemberOf?.Name !== '' &&
        newMemberOfName?.trim() !== '' &&
        rowData?.MemberOf?.Name === this.previousFieldName
      ) {
        rowData.MemberOf.Name = newMemberOfName;
      }

      if (
        MemberOfTypes.includes(rowData?.ResponseValidation?.Name) &&
        this.memberoFList?.indexOf(rowData?.Criteria) === -1 &&
        rowData?.Criteria?.trim() !== ''
      ) {
        this.memberoFList?.push(rowData?.Criteria);
      }
    });
    this.fieldsData = this.fieldsData?.map((rowData) => {
      let rowObj: FocusCriteriaDefnCriteria = {};
      rowObj = rowData.MemberOf ? rowData : { ...rowData, MemberOf: {} };
      return rowObj;
    });
  }

  checkValidTab() {
    this.type = '';
    if (this.selectedField?.MemberOf) {
      this.fieldsData?.map((value) => {
        if (value.Criteria === this.selectedField?.MemberOf?.Name) {
          this.type = value?.ResponseValidation?.Name;
        }
      });
    }
  }

  getSubtabList() {
    this.checkValidTab();

    const selectedRow = this.selectedField;
    this.selectedIndex = this.fieldsData?.findIndex((row) => row === selectedRow);
    this.subtabList = [];
    this.cdRef.detectChanges();
    if (this.selectedField?.ResponseValidation?.Name) {
      if (this.isRDE) {
        this.subtabList = FieldSubTabsRDE[this.selectedField?.ResponseValidation?.Name]?.split('|');
      } else if (this.isFD) {
        if (this.theType === 'Process') {
          this.subtabList = FocusSubTabProcess[this.selectedField?.ResponseValidation?.Name]?.split('|');
          if (this.type === 'GRID') {
            this.subtabList = this.subtabList.filter((element) => element !== 'Lookup');
          }
        } else {
          this.subtabList =
            this.theType === 'Patient'
              ? FocusSubTabPatient[this.selectedField?.ResponseValidation?.Name]?.split('|')
              : FocusSubTabEncounter[this.selectedField?.ResponseValidation?.Name]?.split('|');
          if (this.type === 'GRID') {
            this.subtabList = this.subtabList.filter((element) => element !== 'Explorer');
          }
        }
      } else {
        this.subtabList = FieldSubTabsUFD[this.selectedField?.ResponseValidation?.Name]?.split('|');
      }
    }
  }

  selected() {
    if (this.isFD) {
      this.formDefinitionService?.toggleAddAboveFD(false);
    } else if (this.isRDE) {
      this.formDefinitionService?.toggleAddAboveRDE(false);
    } else if (this.isESD) {
      this.formDefinitionService?.toggleAddAboveESD(false);
    }
  }
  unselected() {
    if (this.isFD) {
      this.formDefinitionService?.toggleAddAboveFD(true);
    } else if (this.isRDE) {
      this.formDefinitionService?.toggleAddAboveRDE(true);
    } else if (this.isESD) {
      this.formDefinitionService?.toggleAddAboveESD(true);
    }
  }

  getResponseTypes(definitionRowData) {
    return definitionRowData.Saved &&
      (definitionRowData?.ResponseValidation.Name === 'SELECT SINGLE' ||
        definitionRowData?.ResponseValidation.Name === 'DROP DOWN SINGLE SELECT')
      ? ResponseSingleSelectDropDownType
      : this.isRDEForm(this.route?.snapshot?.paramMap?.get('FunctionCode'))
      ? RDEResponseTypes
      : UFDResponseTypes;
  }

  oncontextMenuClick(menuItemKey: string, rowIndex, definitionGridData): void {
    switch (menuItemKey) {
      case 'CloneRow':
        this.cloneRow(rowIndex, definitionGridData);

        return;
      case 'Delete':
        this.removeRow(rowIndex);

        return;
      case 'Customize':
        this.onClickCustomize(rowIndex, false);
        this.selectedField = rowIndex;
        return;
    }
  }

  onClickCustomize(rowInd, methodType: boolean) {
    let expandedRowIndexNum;
    let checkIsCustomize = this.fieldsData.some((fieldsValue, index) => {
      expandedRowIndexNum = index;
      return fieldsValue.isCustomize === true;
    });

    if (checkIsCustomize && !methodType) {
      delete this.fieldsData[expandedRowIndexNum].isCustomize;
      this.onClickOfToggleBtn(expandedRowIndexNum);
    }

    this.onClickOfToggleBtn(rowInd);
    this.fieldsData[rowInd].isCustomize = !this.fieldsData[rowInd].isCustomize;
    //to select the row for which the Customize button is clicked
    this.selectedField = rowInd;
  }

  onClickOfToggleBtn(rowInd) {
    let strBtnName: string = 'btnName' + rowInd;
    const btnSelector = `#${strBtnName}`;
    const elementValue: HTMLElement = document.querySelector(btnSelector);
    elementValue.click();
  }

  setDefaultMenuItems() {
    return [
      { text: 'Copy & paste row', icon: 'pi si-copy', key: 'CloneRow' },
      { text: 'Customize row', icon: 'pi si-edit', key: 'Customize', disabled: true },
      { text: 'Delete row', icon: 'pi si-trash-2', key: 'Delete' },
    ];
  }

  addtop() {
    if (this.FieldNameResponseTypeMandatoryCheck()) {
      const newRowTop = {
        FieldID: this.generateUniqueFieldID(),
        Criteria: '',
        ResponseValidation: { OID: null, Name: '', Code: '' },
        Active: true,
        MemberOf: { Name: '' },
        IsNew: true,
        IsValid: false,
        quickMenuItems: this.setDefaultMenuItems(),
      };
      const nextIndex = 0;
      if (this.fieldsData.length) {
        this.fieldsData?.splice(nextIndex, 0, newRowTop);
      } else {
        this.fieldsData.push(newRowTop);
      }
      //Scroll to the top
      this.FormsTable.scrollTo({
        top: 0,
        behavior: 'smooth',
      });
    }
  }

  addbottom() {
    if (this.FieldNameResponseTypeMandatoryCheck()) {
      const newRowBottom = {
        FieldID: this.generateUniqueFieldID(),
        Criteria: '',
        ResponseValidation: { OID: null, Name: '', Code: '' },
        Active: true,
        MemberOf: { Name: '' },
        IsNew: true,
        IsValid: false,
        quickMenuItems: this.setDefaultMenuItems(),
      };
      const nextIndex = this.fieldsData?.length ? this.fieldsData?.length : 0;
      if (this.fieldsData.length) {
        this.fieldsData?.splice(nextIndex, 0, newRowBottom);
      } else {
        this.fieldsData.push(newRowBottom);
      }
      //let the new row load
      of({})
        .pipe(
          delay(0) // Use delay operator to introduce a delay of 0 milliseconds
        )
        .subscribe(() => {
          const lastRow = document.querySelector(`.p-datatable-tbody tr:nth-child(${nextIndex + 1})`);
          if (lastRow) {
            lastRow.scrollIntoView({ behavior: 'smooth', block: 'end' });
          }
        });
    }
  }
  addselected(rowIndex) {
    if (this.FieldNameResponseTypeMandatoryCheck()) {
      const newRowSelected = {
        FieldID: this.generateUniqueFieldID(),
        Criteria: '',
        ResponseValidation: { OID: null, Name: '', Code: '' },
        Active: true,
        MemberOf: { Name: '' },
        IsNew: true,
        IsValid: false,
        quickMenuItems: this.setDefaultMenuItems(),
      };
      this.fieldsData?.splice(rowIndex, 0, newRowSelected);

      // Use RxJS 'of' and 'delay' operators to wait for the new row to be rendered
      of({})
        .pipe(delay(0))
        .subscribe(() => {
          const specificRow = document.querySelector(`.p-datatable-tbody tr:nth-child(${rowIndex + 1})`);
          if (specificRow) {
            specificRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
    }
  }

  checkDuplicateEntry(fieldObj) {
    fieldObj.Criteria = fieldObj.Criteria.trim();
    const matched =
      this.fieldsData?.length > 1
        ? this.fieldsData?.filter((rowData) => rowData?.Criteria?.toLowerCase() === fieldObj.Criteria?.toLowerCase())
        : [];
    if (matched.length > 1) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Caution',
          message:
            fieldsTabComponentText.getModalOptionsMessage1 +
            matched[1]?.Criteria +
            fieldsTabComponentText.getModalOptionsMessage2,
          icon: MessageIcon.warning,
          cancelbuttontext: 'OK',
          cancelstyle: 'btn-primary',
          responseButtons: [],
        },
        'message-dialog'
      );
      if (fieldObj.FieldID) {
        fieldObj.Criteria = this.previousFieldName;
      } else {
        matched[0].Criteria = '';
      }
      this.duplicateWarningRef = this.modalService.show(MessageComponent, modalOptions);
    } else {
      this.updateFieldMemberOfListData(fieldObj.Criteria);
    }
  }

  private FieldNameResponseTypeMandatoryCheck() {
    let warningMessage: string = '';
    const name = 'Name';
    if (!this.fieldsData || !this.fieldsData?.length) {
      return true;
    }
    for (let rowObj of this.fieldsData) {
      if (!rowObj?.Criteria) {
        warningMessage = fieldsTabComponentText.criteriaWarningMessage;
      } else if (!rowObj?.ResponseValidation[name]) {
        warningMessage = fieldsTabComponentText.responseWarningMessage;
      }
    }
    if (warningMessage) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Caution',
          message: warningMessage,
          icon: MessageIcon.warning,
          cancelbuttontext: 'OK',
          cancelstyle: 'btn-primary',
          responseButtons: [],
        },
        'message-dialog'
      );
      this.mandatoryWarningModalRef = this.modalService.show(MessageComponent, modalOptions);
    }
    return warningMessage === '';
  }
  /*
   * This method is used to return its RDE form or not
   * @param functionCode : MidasFunctioncode
   * @returns true or false based on form type
   */
  private isRDEForm(functionCode: string): boolean {
    let isRDEForm: boolean = false;
    if (
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP
    ) {
      isRDEForm = true;
    } else if (functionCode === MidasFunctions.ESD || functionCode === MidasFunctions.FD) {
      isRDEForm = false;
    }
    return isRDEForm;
  }
  /**
   * This method is used to hold previously selected response type
   * @param previousValue response type before change
   */
  getpreviousResponseType(previousValue) {
    this.previousResponseType = previousValue;
  }
  /**
   * This method is used to update response type
   * @param selectedRowData Selected row data
   */
  responseTypeChange(selectedRowData) {
    this.updateFieldMemberOfListData(selectedRowData?.Criteria);
    if (this.previousResponseType !== '' && ConditionalMemberOfTypes.includes(this.previousResponseType)) {
      let isNoMemberOfAvailable =
        this.fieldsData?.some(
          (data) =>
            data.MemberOf?.Name !== '' &&
            selectedRowData.Criteria !== '' &&
            data.MemberOf?.Name === selectedRowData.Criteria
        ) ?? false;
      if (isNoMemberOfAvailable) {
        this.showResponseTypeChangeWarning(this.previousResponseType, selectedRowData);
      }
    }
    if (this.formDefinitionService?.checkValidity(selectedRowData?.ResponseValidation?.Name, 'ExcludeFromMandatory')) {
      this.updateMandatoryBasedOnResponseType(selectedRowData?.Criteria);
    }
    this.fieldsData.forEach((fieldData) => {
      if (fieldData?.FieldID === selectedRowData?.FieldID) {
        let indexNumber = fieldData?.quickMenuItems?.findIndex((menuItem) => menuItem.key === 'Customize');
        fieldData.quickMenuItems[indexNumber].disabled = false;
      }
    });
  }

  /**
   * This method is used for showing warning message for customer when changing tab/grop response type to some other.
   * @param previousResponseType - Saved form data
   * @param selectedRowData - Selected Row Data
   */
  showResponseTypeChangeWarning(previousResponseType, selectedRowData) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Caution',
        message: warningMessages.warningStart + selectedRowData?.Criteria + warningMessages.responseTypeChangeWarning,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        cancelstyle: 'btn-light',
        responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    this.responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

    this.cancelSubscription = this.modalService?.onHide.subscribe(() => {
      if (this.responseTypeChangeModelRef) {
        this.responseTypeChangeModelRef?.hide();
        if (this.cancelSubscription) {
          this.cancelSubscription?.unsubscribe();
        }
        if (this.responseTypeChangeModelRef?.content?.formsaved) {
          if (this.responseTypeChangeModelRef?.content?.value === 'OK') {
            this.removeMemberOfDataFromField(selectedRowData?.Criteria);
          }
        } else {
          this.fieldsData?.forEach((data) => {
            if (data?.Criteria === selectedRowData?.Criteria) {
              data.ResponseValidation.Name = previousResponseType;
            }
          });
        }
      }
    });
  }

  /**
   * This method is used to remove member of field for the group/tab
   * @param fieldName - Edited field name
   */
  removeMemberOfDataFromField(fieldName: string) {
    this.fieldsData?.forEach((data) => {
      if (data?.MemberOf?.Name === fieldName) {
        data.MemberOf = {};
      }
    });
  }

  /**
   *
   * @param fieldData - Completed selected field object
   * @returns if condtion match retuen true else false
   */
  isResponseTypeDisabled(fieldData): boolean {
    let isResponseDisable: boolean = false;
    isResponseDisable =
      fieldData?.ReadOnly ||
      this.disableRowForInfectionControlField(fieldData) ||
      (fieldData?.LocationToStore &&
        !this.formDefinitionService?.checkValidity(
          fieldData?.ResponseValidation?.Name,
          'ExcludeFromActiveResponseType'
        )) ||
      this.fieldFacilityCheckForRDE(fieldData);
    return isResponseDisable;
    /**To DO
     * Implement all coumn based read only rules here
     */
  }

  /**
   * This method is used to hold previously selected field name
   * @param previousValue field name  before change
   */

  private getpreviousFieldName(fieldName) {
    this.previousFieldName = fieldName;
  }
  /**
   * This method is used to validate the member of selection valid or not.
   * A grouping response type cannot be a member of itself
   * @param selectedRowData : Selected field data
   */
  private filterMemberOfDataList(selectedRowData) {
    if (selectedRowData && this.memberoFList?.length) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return this.formDefinitionService?.validateMemberOfList(selectedRowData, this.memberoFList, this.fieldsData);
    }
  }
  /**
   *
   * @param selectedRowData - Complete selected field object
   * @returns if condtion match retuen true else false
   */
  private isMemberDisabled(selectedRowData) {
    if (
      this.disableRowForInfectionControlField(selectedRowData) ||
      (selectedRowData?.LocationToStore &&
        this.formDefinitionService?.isSelectedMemberOfIsGrid(selectedRowData?.MemberOf?.Name, this.fieldsData, 'GRID'))
    ) {
      return true;
    }
  }
  disableTooltip(elementRef) {
    let element = elementRef?.querySelector('p-cellEditor')
      ? elementRef?.querySelector('p-cellEditor')
      : elementRef?.querySelector('.rt_disabled_type');

    return element?.offsetWidth >= element?.scrollWidth;
  }
  /*
   * This method will be called when rows are reordered.
   * @param event event will contain the drag(initial posstion) and drop(final position) Index
   */

  onRowReorder(event) {
    // This line will update the selectedIndex when we select and drag it to another index.
    this.selectedIndex = event?.dropIndex;
  }
  /**
   * This method is used to check whether the value exist in array or not
   * @param resType : Response Type
   * @param filterList : Filter array
   * @returns True/False based on condition
   */
  private isReadOnlyDisabled(resType: string, filterList: string): boolean {
    return this.formDefinitionService?.checkValidity(resType, filterList);
  }

  /**
   * This method is used to update mandatory status to false when response type is not support Mandatory
   * @param fieldName : Field name of the particular selected row
   */
  private updateMandatoryBasedOnResponseType(fieldName: string) {
    this.fieldsData?.forEach((data) => {
      if (data?.Criteria === fieldName) {
        data.Mandatory = false;
      }
    });
  }

  private isFieldNameDisabled(fieldRowData) {
    return this.fieldFacilityCheckForRDE(fieldRowData);
  }

  private isActiveDisabled(fieldRowData): Boolean {
    let isActiveDisable: boolean = false;
    isActiveDisable =
      fieldRowData?.Readonly ||
      this.disableRowForInfectionControlField(fieldRowData) ||
      (this.isRDE && fieldRowData.LocationToStore && fieldRowData.Mandatory) ||
      this.fieldFacilityCheckForRDE(fieldRowData);
    return isActiveDisable;
  }

  private fieldFacilityCheckForRDE(fieldRowData) {
    return (
      this.isRDE &&
      fieldRowData?.Criteria === 'Facility' &&
      fieldRowData?.ResponseValidation?.Name === 'DROP DOWN SINGLE SELECT'
    );
  }

  /**
   * This method is used to get the uniqueFieldID when we create a new row
   */
  generateUniqueFieldID() {
    return this.formDefinitionService.ReturnMax(this.fieldsData);
  }

  private disableRowForInfectionControlField(rowData) {
    let isFieldDisabled = false;
    isFieldDisabled = this.isESD && rowData?.SystemField;
    return isFieldDisabled;
  }
}
