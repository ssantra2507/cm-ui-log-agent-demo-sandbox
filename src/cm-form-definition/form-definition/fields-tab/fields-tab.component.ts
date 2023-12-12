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
  AfterContentChecked,
  Renderer2,
  ElementRef,
  ChangeDetectionStrategy,
} from '@angular/core';

import { ActivatedRoute } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';

import { Table } from 'primeng/table';
import { FocusCriteriaDefnCriteria } from 'projects/cm-midas-api';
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
  ExcludeGridFromListedResponseType,
  ResponseTypeObject,
} from 'src/cm-model/form-definition';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { Subscription, delay, of } from 'rxjs';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

import { warningMessages, fieldsTabComponentText } from 'src/cm-core/classes/constant';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { RdeService } from 'src/cm-services/core/rde.service';
import { Dropdown } from 'primeng/dropdown';

@Component({
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, OnChanges, OnDestroy, AfterContentChecked
{
  protected responseTypeChangeModelRef: BsModalRef;
  protected cancelSubscription;
  protected previousResponseType: string = '';
  protected previousFieldName: string = '';
  private rdeFormMandatoryFields;
  @Input() theModel;
  @Input() theType;
  @Input() theForm: FormGroup;
  @Input() displayDeactivatedItems;
  @Input() screenModeValue;
  @ViewChild('fields') fieldsTableWrapper: Table;
  @ViewChildren('rowExpansionContent') rowExpansionContentList: QueryList<unknown>;
  @Input() isInquiryMode: boolean;

  @ViewChild('datatable') pTable: Table;

  @ViewChild('tableDrag', { static: false }) tableDrag: Table;
  @ViewChild('menu') protected menu: ElementRef;
  @ViewChild('tableDrag') protected FormsTable: Table;
  @ViewChild('memberDrop') protected memberDrop: Dropdown;
  @ViewChild('responseTypeDrop') protected responseTypeDrop: Dropdown;

  protected columns = ['Field Name', 'Response Type', 'Active', 'Member Of'];
  protected selectedField;
  protected fieldsData = [];
  private subtabList: string[] = [];
  protected isRDE: boolean = false;
  protected isFD: boolean = false;
  private isCustomize: boolean = false;
  private hasTexError: boolean = false;
  protected isESD: boolean = false;
  protected isUFD: boolean = false;
  protected type: string = '';
  protected selectedTab = '';
  protected memberoFList = [];
  protected items: ISymplContextualMenuItem[] = [];
  protected dragging = false;
  protected fieldClassName: string;
  protected itemsbtn: ISymplContextualMenuItem[] = [];
  protected selectedIndex: number;
  protected duplicateWarningRef;
  protected isTabDevice: boolean = false;
  private FunctionCode: string;
  private rowCounters: object = {};
  private editRow: number = 0;
  protected newRowAdded: boolean = false;
  protected customizedRow: number;
  protected rowClone: boolean = false;
  protected ellipseClick: boolean = false;
  protected newRowAdd: boolean = false;
  protected cloneRowvar: boolean = false;
  protected isRowCloned: boolean = false;
  protected addedNewRow: boolean = false;
  protected responseObj;

  private selectedRowIds = []; // This array hold the previously selected rows index
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    private formDefinitionService: FormDefinitionService,
    protected route: ActivatedRoute,
    private fieldTabService: FieldTabService,
    private rdeService: RdeService,
    public renderer: Renderer2,
    public elementRef: ElementRef
  ) {
    super(modalService, cdRef);
    this.isTabDevice = isIOSDevice();
  }
  private previewSubscription: Subscription;
  public addTopsubscription: Subscription;
  public addBottomsubscription: Subscription;
  public addAboveSelectedsubscription: Subscription;
  public delaySubscriptions: Subscription;
  public delaySubscriptionclone: Subscription;
  ngOnInit(): void {
    if (parseInt(this.route.snapshot.paramMap.get('FormOID')) === 0 && !this.fieldsData?.length) {
      this.addNewRow(0, true);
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
      this.setCustomizeRowReset();
      this.addNewRow(0);
      this.selectedIndex += 1;
    });
    this.addBottomsubscription = this.formDefinitionService.addbottomRow$.subscribe(() => {
      this.setCustomizeRowReset();
      this.addNewRow(this.fieldsTab?.getRawValue()?.length ? this.fieldsTab?.getRawValue()?.length : 0);
    });
    this.addAboveSelectedsubscription = this.formDefinitionService.addaboveSelectedRow$.subscribe(() => {
      this.setCustomizeRowReset();
      this.addNewRow(this.selectedIndex);
      this.selectedIndex += 1;
    });

    this.resetCustomize();
  }

  getRDEFormMandatoryFields() {
    return this.rdeService.getRDEFormTypeMandatoryFields(this.FunctionCode);
  }
  resetCustomize() {
    if (this.fieldsTab?.controls?.length)
      for (let i = 0; i <= this.fieldsTab?.controls?.length; i++) {
        if (this.fieldsTab?.controls[i]?.get('isCustomize').value) {
          let Btn: string = 'btnName' + i;
          const btnSelct = `#${Btn}`;
          const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
          this.setFieldData(i, 'isCustomize', false);
          eleValue.click();
          i = this.fieldsTab?.controls?.length + 1;
        }
      }
  }

  setCustomizeRowReset() {
    if (this.fieldsTab?.controls?.length)
      for (let i = 0; i <= this.fieldsTab?.controls?.length; i++) {
        if (this.fieldsTab?.controls[i]?.get('isCustomize')?.value) {
          this.toggleBtnClick(i, false);
          this.ellipseClick = false;
          i = this.fieldsTab?.controls?.length + 1;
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
    if (this.delaySubscriptions) {
      this.delaySubscriptions.unsubscribe();
    }
    if (this.delaySubscriptionclone) {
      this.delaySubscriptionclone.unsubscribe();
    }
  }

  cloneRow(rowIndex, definitionGridData) {
    let newData = Object.assign({}, definitionGridData);
    newData.isDuplicate = true;
    const FieldID = this.generateUniqueFieldID();
    const nextIndex = rowIndex + 1;
    this.fieldsTab?.insert(nextIndex, this.populateDatatableForm());
    this.fieldsTab?.controls[nextIndex]?.patchValue(newData.value);
    this.fieldsTab?.controls[nextIndex]?.get('FieldID')?.setValue(FieldID);
    this.fieldsTab?.controls[nextIndex]?.get('LocationToStore')?.setValue('');
    this.fieldsTab?.controls[nextIndex]?.markAsDirty();
    this.subSink.sink = of({})
      .pipe(delay(0))
      .subscribe(() => {
        this.newRowAdd = true;
        const firstInvalidControl: HTMLElement = this.elementRef?.nativeElement?.querySelector(
          '#cm_criteria' + nextIndex
        );
        if (firstInvalidControl) {
          firstInvalidControl?.click();
          this.subSink.sink = of({})
            .pipe(delay(0))
            .subscribe(() => {
              const InputField = this.elementRef?.nativeElement?.querySelector(
                `.p-datatable-tbody tr:nth-child(${nextIndex + 1}) td.p-criteria input`
              );
              if (InputField !== null) {
                this.renderer?.selectRootElement(InputField)?.focus();
              }
              this.scrollToRow(true, rowIndex);
            });
        }
      });

    this.ClonerowFunctionality(rowIndex, nextIndex);
    this.cloneRowvar = true;
    this.rowClone = true;
    this.isRowCloned = true;
    this.newRowAdded = true;
  }

  ngAfterContentChecked() {
    if (this.isTabDevice) {
      if (this.newRowAdded) {
        this.createInputElement();
        this.delaySubscriptions = of({})
          .pipe(
            delay(0) // Use delay operator to introduce a delay of 0 milliseconds
          )
          .subscribe(() => {
            let index = this.selectedIndex;
            index += this.isCustomize && this.selectedIndex > this.customizedRow ? 1 : 0;
            const InputField = this.elementRef?.nativeElement?.querySelector(
              `.p-datatable-tbody tr:nth-child(${index + 1}) td.p-criteria input`
            );
            this.renderer?.selectRootElement(InputField)?.focus();
          });
        this.newRowAdded = false;
      }
      if (this.cloneRowvar) {
        this.createInputElement();
        this.delaySubscriptionclone = of({})
          .pipe(
            delay(0) // Use delay operator to introduce a delay of 0 milliseconds
          )
          .subscribe(() => {
            let index = this.selectedIndex;
            index += this.isCustomize && this.selectedIndex > this.customizedRow ? 1 : 0;
            const InputField = this.elementRef?.nativeElement?.querySelector(
              `.p-datatable-tbody tr:nth-child(${index + 1}) td.p-criteria input`
            );
            this.renderer?.selectRootElement(InputField)?.focus();
          });
        this.cloneRowvar = false;
      }
    }
  }
  /**
   * This method is used to get the value of new copied Row and update the rowCounter.
   */
  ClonerowFunctionality(rowIndex, nextIndex) {
    if (
      this.fieldsTab?.controls[nextIndex]?.get('MemberOf')?.get('Name')?.value !== '' &&
      this.memberoFList?.includes(this.fieldsTab?.controls[nextIndex]?.get('MemberOf')?.get('Name')?.value)
    ) {
      this.selectDeselectActiveItem(this.fieldsTab?.controls[nextIndex], true);
    }
    // Get current counter for this row
    const originalRow = this.fieldsTab?.controls[rowIndex]?.get('Criteria')?.value;
    // Use a regular expression to check if fieldName ends with 2 digits
    let originalRowName = originalRow;
    let count = 0;
    let copyrow;
    // Extract the text before the digits
    const match = originalRowName.match(/\d{2}$/);
    let rowName = originalRowName;
    if (match) {
      rowName = originalRowName.slice(0, -2);
      if (rowName.charAt(rowName.length - 1) === ' ') {
        rowName = rowName.slice(0, -1);
      }
      rowName = rowName in this.rowCounters ? rowName : originalRowName;
    }
    count = this?.rowCounters[rowName] || 0;
    count++;
    this.rowCounters[rowName] = count;

    const formattedCount = String(count).padStart(2, '0');
    copyrow = `${rowName} ${formattedCount}`;
    this.fieldsTab?.controls[nextIndex]?.get('Criteria')?.setValue(copyrow);
    this.updateFieldMemberOfListData(originalRow);
  }

  removeRow(rowIndex, selectedRowData) {
    if (
      selectedRowData?.get('ResponseValidation')?.get('Name')?.value !== '' &&
      MemberOfTypes?.includes(selectedRowData?.get('ResponseValidation')?.get('Name')?.value) &&
      this.isItContainerField(selectedRowData)
    ) {
      const message =
        warningMessages.warningStart +
        selectedRowData?.get('Criteria')?.value +
        warningMessages.responseTypeChangeWarning;
      const modalOptions = this.modelWindow(message, true);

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
              this.setActiveChekBoxStatus(selectedRowData, true);
              this.removeMemberOfDataFromField(selectedRowData?.get('Criteria')?.value);
              this.fieldsTab?.removeAt(rowIndex);
              this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
              this.unselected();
              //on deletion of row set SelectedField = none
              this.selectedField = [];
            }
          }
        }
      });
    } else {
      this.fieldsTab?.removeAt(rowIndex);
      this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
      this.unselected();
      //on deletion of row set SelectedField = none
      this.selectedField = [];
    }
  }
  public checkStatus: boolean = false;
  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes.theModel || changes.displayDeactivatedItems) &&
      this.theModel &&
      this.displayDeactivatedItems !== undefined
    ) {
      this.checkStatus = true;

      this.fieldsData = this.theModel;
      this.FunctionCode = this.route.snapshot.paramMap.get('FunctionCode');

      this.isRDE =
        this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
        this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
        this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
          ? true
          : false;
      if (this.isRDE) {
        this.rdeFormMandatoryFields = this.getRDEFormMandatoryFields();
      }
      this.populateData();
      this.updateFieldMemberOfListData();
      of({}) //Added another delay so that scrolling in the previous delay can be completed
        .pipe(delay(10))
        .subscribe(() => {
          this.fieldTabStateChage();
        });
    }
  }

  private modelWindow(windowMessage, canButton: boolean = false) {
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
  /**
   * This method is used to update active/inactive field
   * @param selectedField - Selected row controller
   */
  selectDeselectActiveItem(selectedField, IsChained: boolean = false) {
    this.isEdited(selectedField);
    if (IsChained) {
      if (this.isParentDeactivated(selectedField)) {
        this.setFieldValue(selectedField, 'Active', false);
        this.setActiveChekBoxStatus(selectedField, false);
      } else {
        if (selectedField?.value?.Active === false && this.isRowCloned === true) {
          selectedField?.get('Active')?.setValue(false);
        } else {
          if (!this.isParentDeactivated(selectedField)) {
            this.setFieldValue(selectedField, 'Active', true);
            this.setActiveChekBoxStatus(selectedField, true);
          } else {
            this.setFieldValue(selectedField, 'Active', true);
          }
        }
      }
    } else {
      if (
        selectedField?.value?.Active === false &&
        selectedField?.value?.Criteria !== '' &&
        this.isItContainerField(selectedField) &&
        this.memberoFList?.includes(selectedField?.value?.Criteria)
      ) {
        const message =
          warningMessages?.warningStart + selectedField?.get('Criteria')?.value + warningMessages?.activeChangeWarning;
        const modalOptions = this.modelWindow(message, true);
        modalOptions.ignoreBackdropClick = true;
        this.responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

        this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
          if (this.responseTypeChangeModelRef) {
            this.responseTypeChangeModelRef?.hide();
            if (this.cancelSubscription) {
              this.cancelSubscription?.unsubscribe();
            }
            if (this.responseTypeChangeModelRef?.content?.value === 'OK') {
              this.setActiveChekBoxStatus(selectedField, false);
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
          this.setActiveChekBoxStatus(selectedField, true);
        }
        if (this.isParentDeactivated(selectedField)) {
          this.setFieldValue(selectedField, 'Active', false);
          this.setActiveChekBoxStatus(selectedField, false);
        }
      } else if (selectedField?.value?.Criteria) {
        this.setActiveChekBoxStatus(selectedField, false);
      }
    }
    if (this.checkRDEDBFormFields(selectedField)) {
      selectedField?.get('Active')?.disable();
    }
  }
  /**
   * This method is used to check whethe the container field is associated with any other member field
   * @param selectedField - Selected row controller
   * @returns True/False Based on condition
   */
  isItContainerField(selectedField) {
    const memberOfData = this.fieldsTab?.controls?.length ? this.fieldsTab?.controls : [];
    return this.fieldTabService.isItContainerField(selectedField, memberOfData);
  }
  /**
   * This method is used to set value for a form control object
   * @param selectedField - Selected row controller
   * @param fieldName - Specific field name
   * @param value - Field value
   */
  private setFieldValue(selectedField, fieldName, value) {
    if (fieldName === 'Active' && value === false) {
      selectedField?.get('Active')?.disable();
    } else if (fieldName === 'Active' && value === true) {
      selectedField?.get('Active')?.enable();
    }
    selectedField?.get(fieldName)?.setValue(value);
  }
  /**
   * This method is used to check whether the member of the field is disabled or not
   * @param selectedField - Selected row controller
   * @returns True/False based on condition
   */
  private isParentDeactivated(selectedField): boolean {
    return this.fieldTabService.isParentDeactivated(selectedField, this.fieldsTab);
  }
  private isChild(selectedField): boolean {
    return this.fieldTabService.isChild(selectedField, this.fieldsTab);
  }
  private setActiveChekBoxStatus(
    selectedField: AbstractControl,
    checkBoxValue: boolean = false,
    childStatus: boolean = false,
    initialLoad: boolean = false
  ) {
    this.fieldsTab?.controls?.forEach((rowData) => {
      if (
        rowData?.get('MemberOf')?.get('Name')?.value !== '' &&
        rowData?.get('MemberOf')?.get('Name')?.value === selectedField?.value?.Criteria
      ) {
        rowData?.get('Active')?.setValue(checkBoxValue);
        if (!initialLoad) {
          this.isEdited(rowData);
        }
        if (childStatus) {
          rowData?.get('Active')?.enable();
          rowData?.get('Active')?.setValue(selectedField?.get('Active')?.value);
        } else if (selectedField?.get('Active')?.value === false && checkBoxValue === false) {
          rowData?.get('Active')?.disable();
        } else {
          rowData?.get('Active')?.enable();
        }
        if (this.memberoFList?.includes(rowData?.get('Criteria')?.value)) {
          if (!this.isParentDeactivated(rowData) && !this.isActiveDisabled(rowData)) {
            this.setActiveChekBoxStatus(rowData, false, true, initialLoad);
          } else {
            if (childStatus) {
              this.setActiveChekBoxStatus(rowData, selectedField?.get('Active')?.value, childStatus, initialLoad);
            } else {
              this.setActiveChekBoxStatus(rowData, selectedField?.get('Active')?.value, false, initialLoad);
            }
          }
        }
      }
      if (this.checkRDEDBFormFields(rowData)) {
        rowData?.get('Active')?.disable();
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
        this.setFieldDataObject(index, 'MemberOf', 'Name', newMemberOfName);
      }

      if (
        MemberOfTypes?.includes(rowData?.ResponseValidation?.Name) &&
        this.memberoFList?.indexOf(rowData?.Criteria) === -1 &&
        rowData?.Criteria?.trim() !== ''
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
    this.selectedIndex = this.fieldsTab
      ?.getRawValue()
      ?.findIndex((row) => row?.FieldID === selectedRow?.value?.FieldID);
    this.fieldsTab.controls[this.selectedIndex]?.markAsTouched();
    this.subtabList = [];
    this.cdRef?.detectChanges();
    if (this.selectedField?.value?.ResponseValidation?.Name) {
      if (this.isRDE) {
        this.subtabList = FieldSubTabsRDE[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
      } else if (this.isFD) {
        if (this.theType === 'Process') {
          this.subtabList = FocusSubTabProcess[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
          if (this.type === 'GRID') {
            this.subtabList = this.subtabList?.filter((element) => element !== 'Lookup');
          }
        } else {
          this.subtabList =
            this.theType === 'Patient'
              ? FocusSubTabPatient[this.selectedField?.value?.ResponseValidation?.Name]?.split('|')
              : FocusSubTabEncounter[this.selectedField?.value?.ResponseValidation?.Name]?.split('|');
          if (this.type === 'GRID') {
            this.subtabList = this.subtabList?.filter((element) => element !== 'Explorer');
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
    //To remove last selectedIndex Value on unselection
    this.selectedIndex = null;
  }

  getResponseTypes(definitionRowData) {
    return definitionRowData.get('Saved')?.value &&
      (definitionRowData.get('ResponseValidation')?.get('Name')?.value === 'SELECT SINGLE' ||
        definitionRowData.get('ResponseValidation')?.get('Name')?.value === 'DROP DOWN SINGLE SELECT')
      ? ResponseSingleSelectDropDownType
      : this.isRDEForm(this.route?.snapshot?.paramMap?.get('FunctionCode'))
      ? RDEResponseTypes
      : UFDResponseTypes;
  }

  resetContextMenu(definitionGridData) {
    const toggle = definitionGridData?.get('contextVisible')?.value;
    if (toggle) {
      definitionGridData?.get('contextVisible')?.setValue(!toggle);
    }
  }

  menuClose(definitionGridData) {
    definitionGridData?.get('contextVisible')?.setValue(false);
  }

  oncontextMenuClick(menuItemKey: string, rowIndex, definitionGridData): void {
    switch (menuItemKey) {
      case 'CloneRow':
        this.cloneRow(rowIndex, definitionGridData);
        this.resetContextMenu(definitionGridData);
        return;
      case 'Delete':
        this.removeRow(rowIndex, definitionGridData);
        this.resetContextMenu(definitionGridData);
        return;
      case 'Customize':
        this.onClickCustomize(rowIndex);
        this.selectedField = rowIndex;
        return;
    }
  }

  onClickCustomize(rowInd) {
    this.closingCustomizeSection(rowInd);
    this.toggleBtnClick(rowInd, !this.fieldsTab?.controls[rowInd]?.get('isCustomize').value);
    this.scrollToSelectedRow();
  }

  closingCustomizeSection(index) {
    this.fieldsTab?.controls.forEach((field, fieldIndex) => {
      if (field.get('isCustomize').value && index !== fieldIndex) {
        this.toggleBtnClick(fieldIndex, false);
      }
    });
  }

  handleRowButtonClick(action, isNewrow: boolean = false) {
    if (action === 'edit' && this.editRow !== this?.selectedIndex) {
      this.editRow = this?.selectedIndex;
    }
    if (!isNewrow) {
      this.fieldsTab?.controls?.forEach((field, fieldIndex) => {
        let btuttonName = 'btnEditSave';
        btuttonName += fieldIndex;
        let btuttonNameElement: HTMLElement = this.elementRef?.nativeElement?.querySelector(`#${btuttonName}`);

        if (
          field?.get('Criteria')?.value !== '' &&
          field?.get('ResponseValidation')?.get('Name')?.value !== '' &&
          field?.get('Criteria')?.status !== 'INVALID'
        ) {
          // eslint-disable-next-line @typescript-eslint/no-unused-expressions
          btuttonNameElement?.parentElement?.parentElement?.classList?.contains('errordata')
            ? btuttonNameElement?.parentElement?.parentElement?.classList?.remove('errordata')
            : '';
          this.checkForSelectedRow(fieldIndex);
        } else {
          // eslint-disable-next-line @typescript-eslint/no-unused-expressions
          btuttonNameElement?.parentElement?.parentElement?.classList?.contains('errordata')
            ? ''
            : btuttonNameElement?.parentElement?.parentElement?.classList?.add('errordata');
          this.selectedRowIds.push(fieldIndex);
        }
      });
      this.selectedIndex = this?.selectedIndex === -1 ? this?.editRow : this?.selectedIndex;
    }
    if (this.selectedIndex !== -1 && action !== 'save') {
      let btnName =
        action === 'edit'
          ? 'btnEdit'
          : this.fieldsTab?.controls[this.selectedIndex]?.get('Criteria')?.value === '' ||
            this.fieldsTab?.controls[this.selectedIndex]?.get('ResponseValidation')?.get('Name')?.value === '' ||
            this.fieldsTab?.controls[this.selectedIndex]?.get('Criteria')?.status === 'INVALID'
          ? 'btnEdit'
          : 'btnEditSave';
      btnName += action === 'edit' ? this?.selectedIndex : this?.editRow;
      const btnElement: HTMLElement = this.elementRef?.nativeElement?.querySelector(`#${btnName}`);
      btnElement?.click();
    }
    let allowfocus = true;
    let focusIndex = 0;
    if (this.rowClone === true) {
      allowfocus = true;
      this.rowClone = false;
    } else {
      allowfocus = this.ellipseClick === false ? true : false;
    }
    if (isNewrow === false && action === 'edit' && allowfocus === true) {
      this.editRow = focusIndex = this.selectedIndex;
      focusIndex += this.isCustomize && this.selectedIndex > this.customizedRow ? 1 : 0;
      this.createInputElement();
      this.focusFieldNameToSelectedRow(focusIndex, false, false);
    }
    this.ellipseClick = false;
  }

  //create input Element for Ipad Focus(fix)
  createInputElement() {
    let inputField;
    //Create a dummy input to focus on(Ipad focus fix)
    if (this.isTabDevice) {
      inputField = this.renderer.createElement('input');
      this.renderer.addClass(inputField, 'hidden-element');
      this.renderer.appendChild(this.elementRef.nativeElement, inputField);
      const elementsToFocus = this.elementRef?.nativeElement?.querySelector('.hidden-element');
      this.renderer?.selectRootElement(elementsToFocus).focus();
    }
  }
  toggleBtnClick(fieldIndex, value) {
    let Btn: string = 'btnName' + fieldIndex;
    const btnSelct = `#${Btn}`;
    const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
    this.setFieldData(fieldIndex, 'isCustomize', value);
    eleValue.click();
    this.customizedRow = fieldIndex;
    this.isCustomize = value;
  }
  setDefaultMenuItems(definitionGridData) {
    this.isUFD = this.isUFDForm(this.route?.snapshot?.paramMap?.get('FunctionCode'));
    return this.fieldTabService.setDefaultMenuItems(
      definitionGridData,
      this.isInquiryMode,
      this.isRDE,
      this.isUFD,
      this.rdeFormMandatoryFields
    );
  }

  /**
   *
   * @param index index to add new row
   */
  addNewRow(index, newForm?) {
    this.addedNewRow = true;
    const newFieldID = this.generateUniqueFieldID();
    if (this.fieldsTab?.value?.length) {
      this.fieldsTab?.insert(index, this.populateDatatableForm());
    } else {
      this.fieldsTab.push(this.populateDatatableForm());
    }
    this.setFieldData(index, 'FieldID', newFieldID);
    this.setFieldData(index, 'Active', true);
    this.fieldsTab?.controls[index]?.markAsDirty();
    this.updateUserSelectedRows(index);
    of({}) //Added another delay so that scrolling in the previous delay can be completed
      .pipe(delay(0))
      .subscribe(() => {
        this.newRowAdd = true;
        const specificRow = this.elementRef?.nativeElement?.querySelector(`#cm_rowId` + index + ` td.p-criteria`);
        (specificRow as HTMLElement)?.click();
        if (newForm && !this.isTabDevice) {
          this.focusFieldNameToSelectedRow(this.selectedIndex, true, true);
        }
      });
    this.cdRef?.markForCheck();
    this.newRowAdded = true;
  }

  scrollToSelectedRow() {
    of({})
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        const custRow = this.elementRef?.nativeElement?.querySelector(`.p-datatable-tbody .customize`);
        if (custRow) {
          (custRow as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
  }

  checkDuplicateEntry(fieldObj) {
    if (fieldObj?.value?.Criteria !== '') {
      const matched =
        this.fieldsTab?.value?.length > 1
          ? this.fieldsTab?.controls.filter(
              (rowData) => rowData?.get('Criteria')?.value?.toLowerCase() === fieldObj?.value?.Criteria?.toLowerCase()
            )
          : [];
      if (matched.length > 1) {
        const message =
          fieldsTabComponentText.getModalOptionsMessage1 +
          matched[1]?.get('Criteria')?.value +
          fieldsTabComponentText.getModalOptionsMessage2;
        const modalOptions = this.modelWindow(message, false);

        if (fieldObj?.get('FieldID')?.value) {
          fieldObj?.get('Criteria')?.setValue(this.previousFieldName);
        } else {
          matched[0]?.get('Criteria')?.setValue('');
        }
        this.duplicateWarningRef = this.modalService.show(MessageComponent, modalOptions);
      } else {
        if (
          fieldObj?.value?.Criteria !== '' &&
          (this.previousFieldName === '' || this.previousFieldName !== fieldObj?.value?.Criteria)
        ) {
          this.updateFieldMemberOfListData(fieldObj?.value?.Criteria);
        }
      }
    } else if (
      fieldObj?.value?.Criteria === '' &&
      (this.previousFieldName === '' || this.previousFieldName !== fieldObj?.value?.Criteria)
    ) {
      this.updateFieldMemberOfListData(this.previousFieldName);
    }
  }

  /*
   * This method is used to return its RDE form or not
   * @param functionCode : MidasFunctioncode
   * @returns true or false based on form type
   */
  private isRDEForm(functionCode: string): boolean {
    return this.fieldTabService.isRDEForm(functionCode);
  }

  private isUFDForm(functionCode: string): boolean {
    return this.fieldTabService.isUFDForm(functionCode);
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
  responseTypeChange(selectedRowData, rowIndex) {
    let excludeFromNew = false;
    if (selectedRowData?.get('Criteria')?.value !== '') {
      this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
    }

    if (
      this.formDefinitionService?.checkValidity(
        selectedRowData?.get('ResponseValidation')?.get('Name')?.value,
        'ExcludeFromNew'
      ) &&
      this.fieldsTab?.get('LocationToStore')?.value === undefined &&
      this.fieldsData.length === 0
    ) {
      excludeFromNew = true;
      const message =
        warningMessages?.computaionStart +
        selectedRowData?.get('ResponseValidation')?.get('Name')?.value +
        warningMessages?.computaionChangeWarning;
      const modalOptions = this.modelWindow(message, false);
      this.duplicateWarningRef = this.modalService.show(MessageComponent, modalOptions);
      if (this.previousResponseType) {
        selectedRowData?.get('ResponseValidation')?.get('Name')?.setValue(this.previousResponseType);
        this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
      } else {
        selectedRowData?.get('ResponseValidation')?.get('Name')?.setValue('');
      }
    }
    if (
      this.previousResponseType !== '' &&
      MemberOfTypes?.includes(this.previousResponseType) &&
      this.isItContainerField(selectedRowData) &&
      !excludeFromNew
    ) {
      this.showResponseTypeChangeWarning(this.previousResponseType, selectedRowData, true);
    }
    if (ExcludeGridFromListedResponseType?.includes(selectedRowData?.value?.ResponseValidation?.Name)) {
      selectedRowData?.get('Active')?.enable();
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

    this.responseObj = {} as ResponseTypeObject;
    this.responseObj.index = rowIndex;
    this.responseObj.responseType = selectedRowData?.get('ResponseValidation')?.get('Name')?.value;
  }

  /**
   * This method is used for showing warning message for customer when changing tab/grop response type to some other.
   * @param previousResponseType - Saved form data
   * @param selectedRowData - Selected Row Data
   */
  showResponseTypeChangeWarning(previousResponseType, selectedRowData, responseTypeChange: boolean = false) {
    const message =
      warningMessages.warningStart +
      selectedRowData?.get('Criteria')?.value +
      warningMessages.responseTypeChangeWarning;
    const modalOptions = this.modelWindow(message, true);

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
            this.setActiveChekBoxStatus(selectedRowData, true, responseTypeChange);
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
              this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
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
        this.setFieldDataObject(index, 'MemberOf', 'Name', '');
        this.setFieldDataObject(index, 'MemberOf', 'OID', '');
        this.setFieldDataObject(index, 'MemberOf', 'Code', '');
      }
    });
    this.cdRef?.markForCheck();
  }

  /**
   *
   * @param index field controller index
   * @param fieldName string to get field name
   * @param objectName inner object name
   * @param value particular controller value
   */
  private setFieldDataObject(index, fieldName, objectName, value) {
    this.fieldsTab?.controls[index]?.get(fieldName)?.get(objectName).setValue(value);
  }

  /**
   * @returns if the form in inquirymode it will return true else false
   */
  private isFormInquiryModeEnabled(): boolean {
    return this.isInquiryMode;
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
      this.isFormInquiryModeEnabled() ||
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
        )) ||
      this.isFormInquiryModeEnabled()
    ) {
      return true;
    }
  }
  disableTooltip(elementRef) {
    return this.fieldTabService.disableTooltip(elementRef);
  }
  /*
   * This method will be called when rows are reordered.
   * @param event event will contain the drag(initial posstion) and drop(final position) Index
   */

  onRowReorder(event) {
    // This line will update the selectedIndex when we select and drag it to another index.
    this.selectedIndex = event?.dropIndex;
    this.editRow = this?.selectedIndex;
    this.customizedRow =
      this.isCustomize && event?.dragIndex === this.customizedRow ? event?.dropIndex : this.customizedRow;
  }
  /**
   * This method is used to check whether the value exist in array or not
   * @param resType : Response Type
   * @param filterList : Filter array
   * @returns True/False based on condition
   */
  private isReadOnlyDisabled(resType: string, filterList: string): boolean {
    return this.isFormInquiryModeEnabled() || this.formDefinitionService?.checkValidity(resType, filterList);
  }

  public isFieldNameDisabled(fieldRowData) {
    return (
      this.isFormInquiryModeEnabled() ||
      this.fieldFacilityCheckForRDE(fieldRowData) ||
      this.disableRowForInfectionControlField(fieldRowData)
    );
  }

  private isActiveDisabled(fieldRowData): Boolean {
    let isActiveDisable: boolean = false;
    isActiveDisable =
      fieldRowData?.get('Readonly')?.value ||
      this.isFormInquiryModeEnabled() ||
      this.disableRowForInfectionControlField(fieldRowData) ||
      this.checkRDEDBFormFields(fieldRowData) ||
      this.fieldFacilityCheckForRDE(fieldRowData);
    return isActiveDisable;
  }

  private isMandatoryFieldDisabled(rowData) {
    return this.isFormInquiryModeEnabled() || this.checkRDEDBFormFields(rowData);
  }

  private checkRDEDBFormFields(rowData): boolean {
    return this.fieldTabService.checkRDEDBFormFields(rowData, this.isRDE, this.rdeFormMandatoryFields);
  }

  private fieldFacilityCheckForRDE(fieldRowData) {
    return this.isRDE && this.fieldTabService.fieldFacilityCheckForRDE(fieldRowData);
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
    return this.fieldTabService.populateFieldTable();
  }

  toggleContext($event, index, definitionGridData) {
    const toggle = !definitionGridData?.get('contextVisible')?.value;
    definitionGridData?.get('contextVisible')?.setValue(toggle);
    this.handleRowEdit($event, index, 'menu');
  }

  private populateData() {
    this.fieldsTab.controls = [];
    this.fieldsData?.forEach((data, index) => {
      if (data?.Criteria?.light !== 1) {
        this.fieldsTab.push(this.populateDatatableForm());
        this.fieldsTab?.controls[index].patchValue(data);
        this.fieldsTab?.controls[index]?.get('Edited')?.setValue(data?.Edited);
        if (
          this.isActiveDisabled(this.fieldsTab?.controls[index]) ||
          this.checkRDEDBFormFields(this.fieldsTab?.controls[index])
        ) {
          this.fieldsTab?.controls[index]?.get('Active')?.disable();
        } else {
          this.fieldsTab?.controls[index]?.get('Active')?.enable();
        }
        // if (this.checkRDEDBFormFields(this.fieldsTab?.controls[index])) {
        //   this.fieldsTab?.controls[index]?.get('Active').disable();
        // }
      }
    });
    this.checkStatus = false;
    this.fieldsTab?.controls?.forEach((data) => {
      if (data?.get('Active')?.value === false) {
        this.setActiveChekBoxStatus(data, data?.get('Active')?.value, false, true);
      }
    });
    this.checkStatus = false;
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
    let isMemberChained = true;

    this.fieldsTab?.getRawValue()?.forEach((data) => {
      if (data?.Criteria !== '' && data?.Criteria === selectedField?.get('MemberOf')?.get('Name')?.value) {
        if (data?.MemberOf?.Name === selectedField?.get('Criteria')?.value && data.MemberOf?.Name !== '') {
          isMemberChained = false;
          const message =
            selectedField?.get('Criteria')?.value +
            ' cannot be a member of ' +
            data?.Criteria +
            ',' +
            data?.Criteria +
            ' already a member of ' +
            selectedField?.get('Criteria')?.value;
          const modalOptions = this.modelWindow(message, false);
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

    if (isMemberChained) {
      this.selectDeselectActiveItem(selectedField, true);
    }
  }

  menuDropDownHide(elementKey, rowFormData) {
    if (elementKey === 'menu') {
      if (this.memberDrop) {
        this.memberDrop?.hide();
      }
      if (this.responseTypeDrop) {
        this.responseTypeDrop?.hide();
      }
    } else {
      if (rowFormData?.get('contextVisible')?.value) {
        const toggle = !rowFormData?.get('contextVisible')?.value;
        rowFormData?.get('contextVisible')?.setValue(toggle);
      }
      if (elementKey === 'memberof' && this.responseTypeDrop && !this.responseTypeDrop?.el?.nativeElement?.hidden) {
        this.responseTypeDrop?.hide();
      } else if (elementKey === 'responseType' && this.memberDrop && !this.memberDrop?.el?.nativeElement?.hidden) {
        this.memberDrop?.hide();
      }
    }
    this.cdRef?.markForCheck();
  }

  contextMenuAction($event, index) {
    this.ellipseClick = true;
    this.handleRowEdit($event, index, 'menu');
  }

  //Added Stoppropogation to stop click on Row Field to close the rowEdit State
  handleRowEdit(event, index, path?: string, rowData?): void {
    if (index >= 0 && index === this.selectedIndex) {
      this.menuDropDownHide(path, rowData);
      event?.stopPropagation();
      this.ellipseClick = false;
    }
  }

  private fieldTabStateChage() {
    this.fieldsTab?.controls?.forEach((field, fieldIndex) => {
      if (field?.get('Criteria')?.invalid || field?.get('ResponseValidation')?.get('Name')?.invalid) {
        let cmRowId = 'cm_rowId';
        cmRowId += fieldIndex;
        let buttonNameElement: HTMLElement = this.elementRef?.nativeElement?.querySelector(`#${cmRowId}`);
        buttonNameElement?.classList?.add('errordata');
        this.fieldsTab.controls[fieldIndex]?.markAsTouched();
        buttonNameElement?.click();
      }
    });
  }

  //Focus to fieldName of SelectedRow
  public focusFieldNameToSelectedRow(rowIndex, newRow?, newForm?) {
    this.delaySubscriptions = of({})
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        if (!this.isFieldNameDisabled(this.fieldsTab.controls[this.selectedIndex])) {
          const InputField = this.elementRef?.nativeElement?.querySelector(
            `#cm_rowId` + rowIndex + ` td.p-criteria input`
          );
          if (InputField) this.renderer?.selectRootElement(InputField)?.focus();
        }
        if (this.isTabDevice) {
          const elementsToRemove = this.elementRef?.nativeElement?.querySelectorAll('.hidden-element');
          elementsToRemove?.forEach((element) => {
            element?.parentNode?.removeChild(element);
          });
        }
        if (newForm === false) {
          this.scrollToRow(this.newRowAdd, rowIndex);
        }
        this.newRowAdd = this.newRowAdd === true ? false : this.newRowAdd;
      });
  }

  scrollToRow(newRow, rowIndex) {
    let selector = newRow ? 'td span p-celleditor span' : ' ';
    const spanField = this.elementRef?.nativeElement?.querySelector(
      `.p-datatable-tbody tr:nth-child(${rowIndex}) ${selector}`
    );
    if (newRow === true) {
      (spanField as HTMLElement)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    } else {
      (spanField as HTMLElement)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' });
    }
  }
  /**Show row based on display inactive item checkbox value */
  public showInactiveItems(rowData) {
    return !this.displayDeactivatedItems && rowData?.getRawValue()?.Edited
      ? true
      : !this.displayDeactivatedItems && !rowData?.getRawValue()?.Active
      ? false
      : true;
  }
  /**Check row is edited or not */
  public isEdited(rowData) {
    rowData?.get('Edited')?.setValue(true);
  }

  /**
   * Adding row ID in store
   * @param rowID Selected row ID
   */
  public getSelectedRows(rowID?) {
    if (this.selectedRowIds.indexOf(rowID) === -1) {
      this.selectedRowIds.push(rowID);
    }
  }

  /**
   * Updating row index when user adding a new row
   * @param index  - Row index
   */
  private updateUserSelectedRows(index) {
    if (index === 0) {
      // If any row adding above selected then update the index
      for (let i = 0; i < this.selectedRowIds?.length; i++) {
        this.selectedRowIds[i] += 1;
      }
      this.selectedRowIds.push(index);
    } else if (index !== this.fieldsTab?.length) {
      // If any row adding above selected then update the index
      for (let i = 0; i < this.selectedRowIds?.length; i++) {
        if (this.selectedRowIds[i] >= index) {
          this.selectedRowIds[i] += 1;
        }
      }
    }
  }
  /**
   * This method will trigger cancel edit drictive based on previously selected row
   * @param index - Row index
   */
  private checkForSelectedRow(index) {
    if (this.selectedRowIds.indexOf(index) !== -1) {
      const btuttonNameElements: HTMLElement = this.elementRef?.nativeElement?.querySelector(`#btnEditSave${index}`);
      btuttonNameElements?.click();
      this.selectedRowIds.splice(this.selectedRowIds.indexOf(index));
    }
  }

  public rowTrackBy(row) {
    return row.FieldID as Number;
  }
}
