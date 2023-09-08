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
  RDERemoteDataEntryMandatoryDBFields,
  RDEPatientRelationDataMandatoryDBFields,
} from 'src/cm-model/form-definition';
import { SelectItem } from 'primeng/api';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { Subscription, delay, of } from 'rxjs';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

import { warningMessages, fieldsTabComponentText } from 'src/cm-core/classes/constant';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';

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
  @Input() theForm: FormGroup;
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
  private FunctionCode: string;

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
      this.addNewRow(0);
    }

    this.FunctionCode = this.route.snapshot.paramMap.get('FunctionCode');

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
      this.addNewRow(0);
      this.selectedIndex += 1;
    });
    this.addBottomsubscription = this.formDefinitionService.addbottomRow$.subscribe(() => {
      this.addNewRow(this.fieldsTab?.value.length ? this.fieldsTab?.value.length : 0);
    });
    this.addAboveSelectedsubscription = this.formDefinitionService.addaboveSelectedRow$.subscribe(() => {
      this.addNewRow(this.selectedIndex);
    });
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
    const FieldID = this.generateUniqueFieldID();

    const nextIndex = rowIndex + 1;
    this.fieldsTab?.insert(nextIndex, this.populateDatatableForm());

    this.fieldsTab?.controls[nextIndex]?.patchValue(newData.value);
    this.setFieldData(nextIndex, 'FieldID', FieldID);
  }
  removeRow(rowIndex) {
    this.fieldsTab?.removeAt(rowIndex);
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
      this.populateData();
    }
  }

  /**
   * This method is used to update active/inactive field
   * @param selectedField - Selected row controller
   */
  selectDeselectActiveItem(selectedField, IsChained: boolean = false) {
    if (IsChained) {
      if (this.isParentDeactivated(selectedField)) {
        this.setFieldValue(selectedField, 'Active', false);
      }
      this.activateDeactivate(selectedField, false);
    } else {
      if (
        selectedField?.value?.Active === false &&
        this.isItContainerField(selectedField) &&
        this.memberoFList?.includes(selectedField?.value?.Criteria)
      ) {
        const modalOptions = Utilities?.getModalOptions<MessageComponent>(
          {
            title: 'Caution',
            message:
              warningMessages?.warningStart +
              selectedField?.get('Criteria')?.value +
              warningMessages?.activeChangeWarning,

            icon: MessageIcon?.warning,
            cancelbuttontext: 'Cancel',
            cancelstyle: 'btn-primary',
            responseButtons: [{ text: 'OK', value: 'OK', class: '' }],
          },
          'message-dialog'
        );
        modalOptions.ignoreBackdropClick = true;
        // if (!IsChained) {
        this.responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

        this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
          if (this.responseTypeChangeModelRef) {
            this.responseTypeChangeModelRef?.hide();
            if (this.cancelSubscription) {
              this.cancelSubscription?.unsubscribe();
            }
            if (this.responseTypeChangeModelRef?.content?.value === 'OK') {
              this.activateDeactivate(selectedField, false);
            } else {
              this.setFieldValue(selectedField, 'Active', true);
            }
          }
        });
      } else if (selectedField?.value?.Active === true) {
        if (
          this.isItContainerField(selectedField) &&
          this.memberoFList?.includes(selectedField?.value?.Criteria) &&
          !this.isParentDeactivated(selectedField)
        ) {
          this.activateDeactivate(selectedField, true);
        }
        if (this.isParentDeactivated(selectedField)) {
          this.setFieldValue(selectedField, 'Active', false);
          this.activateDeactivate(selectedField, false);
        }
      } else {
        this.activateDeactivate(selectedField, false);
      }
    }
  }
  /**
   * This method is used to check whethe the container field is associated with any other member field
   * @param selectedField - Selected row controller
   * @returns True/False Based on condition
   */
  isItContainerField(selectedField) {
    let isNoMemberOfAvailable = false;
    const memberOfData = this.fieldsTab?.controls?.length ? this.fieldsTab?.controls : [];
    isNoMemberOfAvailable =
      memberOfData?.some(
        (data) =>
          data?.get('MemberOf')?.get('Name')?.value !== '' &&
          selectedField?.get('Criteria')?.value !== '' &&
          data?.get('MemberOf')?.get('Name')?.value === selectedField?.get('Criteria')?.value
      ) ?? false;
    return isNoMemberOfAvailable;
  }
  /**
   * This method is used to set value for a form control object
   * @param selectedField - Selected row controller
   * @param fieldName - Specific field name
   * @param value - Field value
   */
  private setFieldValue(selectedField, fieldName, value) {
    selectedField?.get(fieldName)?.setValue(value);
  }
  /**
   * This method is used to check whether the member of the field is disabled or not
   * @param selectedField - Selected row controller
   * @returns True/False based on condition
   */
  private isParentDeactivated(selectedField): boolean {
    let isParentDeactivated: boolean = false;
    this.fieldsTab?.controls?.forEach((rowData) => {
      if (
        rowData?.get('Criteria')?.value === selectedField?.value?.MemberOf?.Name &&
        rowData?.get('Active')?.value === false
      ) {
        isParentDeactivated = true;
      }
    });
    return isParentDeactivated;
  }

  private activateDeactivate(selectedField, setValue) {
    this.fieldsTab?.controls?.forEach((rowData) => {
      if (rowData?.get('MemberOf')?.get('Name')?.value === selectedField?.value?.Criteria) {
        rowData?.get('Active')?.setValue(setValue);
        if (this.memberoFList?.includes(rowData?.get('Criteria')?.value)) {
          this.selectDeselectActiveItem(rowData, true);
        }
      }
    });
  }

  updateFieldMemberOfListData(newMemberOfName: string = null) {
    this.memberoFList = [];
    const memberOfData = newMemberOfName !== null ? this.fieldsTab?.value : this.fieldsData;
    memberOfData?.forEach((rowData, index) => {
      if (
        this.previousFieldName !== '' &&
        rowData?.MemberOf?.Name !== '' &&
        newMemberOfName?.trim() !== '' &&
        rowData?.MemberOf?.Name === this.previousFieldName
      ) {
        rowData.MemberOf.Name = newMemberOfName;
        this.fieldsTab?.controls[index]?.get('MemberOf')?.get('Name')?.setValue(newMemberOfName);
      }

      if (
        MemberOfTypes?.includes(rowData?.ResponseValidation?.Name) &&
        this.memberoFList?.indexOf(rowData?.Criteria) === -1 &&
        rowData?.Criteria?.trim() !== '' &&
        rowData?.Active
      ) {
        this.memberoFList?.push(rowData?.Criteria);
      }
    });
  }

  checkValidTab() {
    this.type = '';
    if (this.selectedField?.value?.MemberOf?.Name) {
      this.fieldsData?.map((value) => {
        if (value.Criteria === this.selectedField?.value?.MemberOf?.Name) {
          this.type = value?.ResponseValidation?.Name;
        }
      });
    }
  }

  getSubtabList() {
    this.checkValidTab();

    const selectedRow = this.selectedField;
    this.selectedIndex = this.fieldsTab?.value?.findIndex((row) => row?.Criteria === selectedRow?.value?.Criteria);
    this.subtabList = [];
    this.cdRef.detectChanges();
    if (this.selectedField?.value?.ResponseValidation?.Name) {
      if (this.isRDE) {
        this.subtabList = FieldSubTabsRDE[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
      } else if (this.isFD) {
        if (this.theType === 'Process') {
          this.subtabList = FocusSubTabProcess[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
          if (this.type === 'GRID') {
            this.subtabList = this.subtabList.filter((element) => element !== 'Lookup');
          }
        } else {
          this.subtabList =
            this.theType === 'Patient'
              ? FocusSubTabPatient[this.selectedField?.value?.ResponseValidation?.Name]?.split('|')
              : FocusSubTabEncounter[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
          if (this.type === 'GRID') {
            this.subtabList = this.subtabList.filter((element) => element !== 'Explorer');
          }
        }
      } else {
        this.subtabList = FieldSubTabsUFD[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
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
        this.onClickCustomize(rowIndex);
        this.selectedField = rowIndex;
        return;
    }
  }

  onClickCustomize(rowInd) {
    this.fieldsTab?.controls.forEach((element, index) => {
      if (element.get('isCustomize').value && rowInd !== index) {
        let Btn: string = 'btnName' + index;
        const btnSelct = `#${Btn}`;
        const eleValue: HTMLElement = document.querySelector(btnSelct);
        this.setFieldData(index, 'isCustomize', false);
        eleValue.click();
      }
    });
    let strBtnName: string = 'btnName' + rowInd;
    const btnSelector = `#${strBtnName}`;
    const elementValue: HTMLElement = document.querySelector(btnSelector);
    this.setFieldData(rowInd, 'isCustomize', !this.fieldsTab?.controls[rowInd]?.get('isCustomize').value);

    elementValue.click();
    this.scrollToSelectedRow(rowInd);
  }

  setDefaultMenuItems(definitionGridData) {
    return [
      {
        text: 'Copy & paste row',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled:
          definitionGridData.get('ResponseValidation')?.get('Name')?.value && definitionGridData.get('Criteria')?.value
            ? false
            : true,
      },
      {
        text: 'Customize row',
        icon: 'pi si-edit',
        key: 'Customize',
        disabled: definitionGridData.get('ResponseValidation')?.get('Name')?.value ? false : true,
      },
      { text: 'Delete row', icon: 'pi si-trash-2', key: 'Delete' },
    ];
  }
  /**
   *
   * @param index index to add new row
   */
  addNewRow(index) {
    const newFieldID = this.generateUniqueFieldID();
    if (this.fieldsData.length) {
      this.fieldsTab?.insert(index, this.populateDatatableForm());
    } else {
      this.fieldsTab.push(this.populateDatatableForm());
    }
    this.setFieldData(index, 'FieldID', newFieldID);
    this.setFieldData(index, 'Active', true);
    //Scroll to the top
    of({})
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        const lastRow = document.querySelector(`.p-datatable-tbody tr:nth-child(${index + 1})`);
        if (lastRow) {
          lastRow.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
      });
  }

  scrollToSelectedRow(Index) {
    of({})
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        const lastRow = document.querySelector(`.p-datatable-tbody tr:nth-child(${Index})`);
        if (lastRow) {
          lastRow.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
  }

  checkDuplicateEntry(fieldObj) {
    const matched =
      this.fieldsTab?.value?.length > 1
        ? this.fieldsTab?.controls.filter(
            (rowData) => rowData?.get('Criteria')?.value?.toLowerCase() === fieldObj?.value?.Criteria?.toLowerCase()
          )
        : [];
    if (matched.length > 1) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Caution',
          message:
            fieldsTabComponentText.getModalOptionsMessage1 +
            matched[1]?.get('Criteria')?.value +
            fieldsTabComponentText.getModalOptionsMessage2,
          icon: MessageIcon.warning,
          cancelbuttontext: 'OK',
          cancelstyle: 'btn-primary',
          responseButtons: [],
        },
        'message-dialog'
      );
      if (fieldObj?.get('FieldID')?.value) {
        fieldObj?.get('Criteria')?.setValue(this.previousFieldName);
      } else {
        matched[0]?.get('Criteria')?.setValue('');
      }
      this.duplicateWarningRef = this.modalService.show(MessageComponent, modalOptions);
    } else {
      if (fieldObj?.value?.Criteria !== '') {
        this.updateFieldMemberOfListData(fieldObj?.value?.Criteria);
      }
    }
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

  private setClassUpdate(definitionGridData) {
    return definitionGridData?.get('Criteria')?.invalid
      ? 'trhasError pt-3 pb-0'
      : this.isFieldNameDisabled(definitionGridData)
      ? 'disabled'
      : '';
  }
  /**
   * This method is used to update response type
   * @param selectedRowData Selected row data
   */
  responseTypeChange(selectedRowData) {
    if (selectedRowData?.get('Criteria')?.value !== '') {
      this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
    }

    if (
      this.previousResponseType !== '' &&
      ConditionalMemberOfTypes?.includes(this.previousResponseType) &&
      this.isItContainerField(selectedRowData)
    ) {
      this.showResponseTypeChangeWarning(this.previousResponseType, selectedRowData);
    }

    if (
      this.formDefinitionService?.checkValidity(
        selectedRowData?.get('ResponseValidation')?.get('Name')?.value,
        'ExcludeFromMandatory'
      ) ||
      this.disableRowForInfectionControlField(selectedRowData)
    ) {
      selectedRowData?.get('Mandatory')?.setValue(false);
      selectedRowData?.get('Mandatory')?.disable();
    } else {
      if (!this.isItContainerField(selectedRowData)) {
        selectedRowData?.get('Mandatory')?.enable();
      }
    }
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
        message:
          warningMessages.warningStart +
          selectedRowData?.get('Criteria')?.value +
          warningMessages.responseTypeChangeWarning,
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
            this.removeMemberOfDataFromField(selectedRowData?.get('Criteria')?.value);
            if (
              this.isReadOnlyDisabled(selectedRowData?.value?.ResponseValidation?.Name, 'ExcludeFromMandatory') ||
              this.disableRowForInfectionControlField(selectedRowData)
            ) {
              selectedRowData?.get('Mandatory')?.disable();
            } else {
              selectedRowData?.get('Mandatory')?.enable();
            }
          }
        } else {
          const memberOfData = this.fieldsTab?.value.length ? this.fieldsTab?.value : [];
          memberOfData?.forEach((data) => {
            if (data?.Criteria === selectedRowData?.get('Criteria')?.value) {
              data.ResponseValidation.Name = previousResponseType;
              selectedRowData?.get('ResponseValidation')?.get('Name')?.setValue(previousResponseType);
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
    const memberOfData = this.fieldsTab?.controls.length ? this.fieldsTab?.controls : [];
    memberOfData?.forEach((rowData, index) => {
      if (rowData?.get('MemberOf')?.get('Name')?.value === fieldName) {
        this.fieldsTab?.controls[index]?.get('MemberOf').get('Name').setValue('');
        this.fieldsTab?.controls[index]?.get('MemberOf').get('OID').setValue('');
        this.fieldsTab?.controls[index]?.get('MemberOf').get('Code').setValue('');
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
      fieldData?.get('Readonly')?.value ||
      this.disableRowForInfectionControlField(fieldData) ||
      (fieldData?.get('LocationToStore')?.value &&
        !this.formDefinitionService?.checkValidity(
          fieldData?.get('ResponseValidation')?.get('Name')?.value,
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
      return this.formDefinitionService?.validateMemberOfList(
        selectedRowData,
        this.memberoFList,
        this.fieldsTab?.value
      );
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
      (selectedRowData?.value?.LocationToStore &&
        this.formDefinitionService?.isSelectedMemberOfIsGrid(
          selectedRowData?.value?.MemberOf?.Name,
          this.fieldsData,
          'GRID'
        ))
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

  private isFieldNameDisabled(fieldRowData) {
    return this.fieldFacilityCheckForRDE(fieldRowData) || this.disableRowForInfectionControlField(fieldRowData);
  }

  private isActiveDisabled(fieldRowData): Boolean {
    let isActiveDisable: boolean = false;
    isActiveDisable =
      fieldRowData?.get('Readonly')?.value ||
      this.disableRowForInfectionControlField(fieldRowData) ||
      this.checkRDEDBFormFields(fieldRowData) ||
      this.fieldFacilityCheckForRDE(fieldRowData);
    return isActiveDisable;
  }

  private isMandatoryFieldDisabled(rowData) {
    return this.checkRDEDBFormFields(rowData);
  }

  private checkRDEDBFormFields(rowData): boolean {
    const dbConfigData =
      this.FunctionCode === MidasFunctions.RDEDR
        ? RDERemoteDataEntryMandatoryDBFields
        : RDEPatientRelationDataMandatoryDBFields;
    const checkRDEMatch = dbConfigData.filter(
      (item) =>
        item.criteria === rowData?.value?.Criteria && item.responseType === rowData?.value?.ResponseValidation?.Name
    );

    return this.isRDE && checkRDEMatch.length > 0;
  }

  private fieldFacilityCheckForRDE(fieldRowData) {
    return (
      this.isRDE &&
      fieldRowData?.value?.Criteria === 'Facility' &&
      fieldRowData?.value?.ResponseValidation?.Name === 'DROP DOWN SINGLE SELECT' &&
      fieldRowData?.value?.Mandatory === true
    );
  }

  /**
   * This method is used to get the uniqueFieldID when we create a new row
   */
  generateUniqueFieldID() {
    return this.formDefinitionService.ReturnMax(this.fieldsTab.value);
  }

  private disableRowForInfectionControlField(rowData) {
    return this.isESD && rowData?.value?.SystemField ? true : false;
  }

  get fieldsTab(): FormArray {
    return this.theForm.get('fieldsTab') as FormArray;
  }

  populateDatatableForm(): FormGroup {
    return new FormGroup({
      Criteria: new FormControl('', {
        validators: [Validators.required, this.customValidators.noInvalidCacheCharacters()],
      }),
      ResponseValidation: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Active: new FormControl(''),
      MemberOf: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Saved: new FormControl(''),
      Draft: new FormControl(''),
      FieldID: new FormControl(''),
      Readonly: new FormControl(''),
      LocationToStore: new FormControl(''),
      isCustomize: new FormControl(false),
      Mandatory: new FormControl(false),
      SystemField: new FormControl(false),
    });
  }

  private populateData() {
    this.fieldsTab.controls = [];
    this.fieldsData?.forEach((data, index) => {
      if (data?.Criteria?.light !== 1) {
        this.fieldsTab.push(this.populateDatatableForm());
        this.fieldsTab?.controls[index].patchValue(data);
        if (
          this.isReadOnlyDisabled(data?.ResponseValidation?.Name, 'ExcludeFromMandatory') ||
          this.disableRowForInfectionControlField(this.fieldsTab?.controls[index]) ||
          this.isMandatoryFieldDisabled(this.fieldsTab?.controls[index])
        ) {
          this.fieldsTab?.controls[index]?.get('Mandatory')?.disable();
        } else {
          this.fieldsTab?.controls[index]?.get('Mandatory')?.enable();
        }
      }
    });
  }
  /**
   *
   * @param index field controller index
   * @param fieldName string to get field name
   * @param value particular controller value
   */
  private setFieldData(index, fieldName, value) {
    this.fieldsTab?.controls[index]?.get(fieldName)?.setValue(value);
  }

  /**
   * This method is used to check whether chaining happen between member of
   * @param selectedField - Selected row object
   */
  private isMemberChained(selectedField) {
    this.fieldsTab?.value?.forEach((data) => {
      if (data?.Criteria === selectedField?.get('MemberOf')?.get('Name')?.value) {
        if (data?.MemberOf?.Name === selectedField?.get('Criteria')?.value) {
          const modalOptions = Utilities?.getModalOptions<MessageComponent>(
            {
              title: 'Caution',
              message:
                selectedField?.get('Criteria')?.value +
                ' cannot be a member of ' +
                data?.Criteria +
                ',' +
                data?.Criteria +
                ' already a member of ' +
                selectedField?.get('Criteria')?.value,
              icon: MessageIcon?.warning,
              cancelbuttontext: 'OK',
              cancelstyle: 'btn-primary',
              responseButtons: [],
            },
            'message-dialog'
          );
          modalOptions.ignoreBackdropClick = true;
          this.responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);
          this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
            if (this.responseTypeChangeModelRef) {
              this.responseTypeChangeModelRef?.hide();
              if (this.cancelSubscription) {
                this.cancelSubscription?.unsubscribe();
              }
              selectedField.get('MemberOf')?.get('Name')?.setValue('');
            }
          });
        }
      }
    });
  }
}
