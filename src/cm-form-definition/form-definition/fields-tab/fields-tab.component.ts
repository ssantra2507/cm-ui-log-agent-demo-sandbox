import {
  ChangeDetectorRef,
  Component,
  Input,
  OnInit,
  AfterViewInit,
  ViewChild,
  ViewEncapsulation,
  OnDestroy,
  AfterContentChecked,
  Renderer2,
  ElementRef,
  ChangeDetectionStrategy,
  inject,
  NgZone,
} from '@angular/core';

import { ActivatedRoute } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FocusCriteriaDefnCriteria, MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabPushComponent } from 'src/cm-core/classes/tab-push-component';
import {
  UFDResponseTypes,
  ResponseSingleSelectDropDownType,
  RDEResponseTypes,
  MemberOfTypes,
  ResponseTypeObject,
  ConditionalMemberOfTypes,
  CriteriaDefn,
} from 'src/cm-model/form-definition';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { debounceTime, delay, distinctUntilChanged, of, startWith, Subject, Subscription } from 'rxjs';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';

import { warningMessages, fieldsTabComponentText } from 'src/cm-core/classes/constant';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { RdeService } from 'src/cm-services/core/rde.service';
import { Dropdown } from 'primeng/dropdown';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { IndexDbService } from '../formdefinition/service/index-db.service';
import { FieldsTabTestIds } from './fields-tab.testids';

@Component({
  standalone: false,
  selector: 'cm-app-fields-tab',
  templateUrl: './fields-tab.component.html',
  styleUrls: ['./fields-tab.component.scss'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldsTabComponent
  extends MidasTabPushComponent<FocusCriteriaDefnCriteria[]>
  implements OnInit, AfterViewInit, OnDestroy, AfterContentChecked
{
  readonly testIds: Readonly<Record<string, string>> = FieldsTabTestIds;


  protected responseTypeChangeModelRef: BsModalRef;
  protected previousResponseType: string = '';
  protected previousFieldName: string = '';
  private rdeFormMandatoryFields;
  @Input() theModel = [];
  @Input() theForm: FormGroup;
  @Input() displayDeactivatedItems;
  @Input() isInquiryMode: boolean;
  @Input() screenModeValue: string;
  @ViewChild('menu') protected menu: ElementRef;
  @ViewChild('memberDrop') protected memberDrop: Dropdown;
  @ViewChild('responseTypeDrop') protected responseTypeDrop: Dropdown;
  protected selectedField;
  protected fieldsData = new Set<CriteriaDefn>();
  protected isFD: boolean = false;
  private isCustomize: boolean = false;
  protected isESD: boolean = false;
  protected isUFD: boolean = false;
  public type: string = '';
  protected selectedTab = '';
  protected memberoFList = [];
  protected items: ISymplContextualMenuItem[] = [];
  protected dragging = false;
  protected fieldClassName: string;
  protected itemsbtn: ISymplContextualMenuItem[] = [];
  protected selectedIndex: number;
  protected duplicateWarningRef;
  protected isTabDevice: boolean = false;
  public FunctionCode: string;

  protected RDEResponseTypesDrop = RDEResponseTypes;
  protected reseponseTypesDrop = UFDResponseTypes;
  protected selectResponseTypeDrop = ResponseSingleSelectDropDownType;
  private rowCounters: object = {};
  private editRow: number = 0;
  protected newRowAdded: boolean = false;
  protected customizedRow: number;
  protected rowClone: boolean = false;
  protected ellipseClick: boolean = false;
  protected newRowAdd: boolean = false;
  protected isRowCloned: boolean = false;
  protected addedNewRow: boolean = false;
  protected responseObj;
  protected disableTooltipStatus: boolean = true;
  public rowBasedContextList: Array<{}> = []; // This will hold conext menu items list based on row
  private selectedRowIds = []; // This array hold the previously selected rows index  responseTypeObject: object;
  public responseTypeObject: object;
  public FDresponse = [];
  public RDEresponse = [];
  public Singleresponse = [];
  public memberOfListOptions; // This will hold member of dropdown options list
  public isCommentInlineError: boolean = false;
  public formOID: number;
  public tabvalid;
  public selectMultiple: boolean = false;
  public isRDE: boolean = false;
  private TypeChangeSub:Subscription;
  constructor(
    protected modalService: BsModalService,
    public cdRef: ChangeDetectorRef,
    public formDefinitionService: FormDefinitionService,
    protected route: ActivatedRoute,
    private fieldTabService: FieldTabService,
    private rdeService: RdeService,
    public renderer: Renderer2,
    public elementRef: ElementRef,
    protected sessionStorage: SessionStorageService = new SessionStorageService(),
    protected openitemsService: OpenitemsService,
    private commonProperties: CommonPropertiesService,
    private dataBaseService: IndexDbService,
    protected spinner: NgxSpinnerService
  ) {
    super(modalService, cdRef);
    this.isTabDevice = isIOSDevice();
  }

  ngOnInit(): void {
    this.spinner.show();
    this.formOID = parseInt(this.route?.snapshot?.paramMap?.get('FormOID'));
    this.getFieldsData(false);
    this.FunctionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.isRDE = this.isRDEForm();
    this.SetResponseType();
    this.isFD = this.route.snapshot.paramMap.get('FunctionCode') === 'FD' ? true : false;
    this.isESD = this.route.snapshot.paramMap.get('FunctionCode') === 'ESD' ? true : false;
    this.initFieldTableAction();

    // Outside the zone: this capture listener sees every scroll in the app. It was also never removed,
    // so each visit to the tab leaked one more listener.
    this.ngZone.runOutsideAngular(() => window.addEventListener('scroll', this.scrollListener, true));
  }

  private readonly ngZone = inject(NgZone);
  private readonly scrollListener = (event: Event) => this.scroll(event);
  private readonly tableScroll$ = new Subject<void>();
  private tableScrollSub: Subscription;

  scroll(event) {
    //to hide response or member of drop down on table scroll
    if (event?.target?.className === 'p-datatable-wrapper') {
      // One shared debounced stream; the previous `of({}).pipe(debounceTime(200))` was created per
      // event, so it never debounced anything.
      this.tableScrollSub ??= this.tableScroll$
        .pipe(debounceTime(200))
        .subscribe(() => this.ngZone.run(() => this.hideDropdownsOnScroll()));
      this.tableScroll$.next();
    }
  }

  private hideDropdownsOnScroll(): void {
    if (!this.memberDrop?.el?.nativeElement?.hidden) {
      this.memberDrop?.hide();
      this.cdRef.detectChanges();
    }
    if (!this.responseTypeDrop?.el?.nativeElement?.hidden) {
      this.responseTypeDrop?.hide();
      this.cdRef.detectChanges();
    }
  }

  ngAfterViewInit() {
    this.subSink.sink = this.commonProperties.inlineError.subscribe((data) => {
      this.isCommentInlineError = data;
      this.cdRef.detectChanges();
    });
  }

  private initFieldTableAction() {
    this.subSink.sink = this.formDefinitionService.enableEditBInfo$.subscribe((className: string) => {
      this.fieldClassName = this.isTabDevice && className === 'field-wrapper' ? 'field-wrapper-ipad' : className;
    });
    this.subSink.sink = this.formDefinitionService.addtopRow$.subscribe(() => {
      this.setCustomizeRowReset();
      this.addNewRow(0);
      this.selectedIndex += 1;
    });
    this.subSink.sink = this.formDefinitionService.addbottomRow$.subscribe(() => {
      this.setCustomizeRowReset();
      this.addNewRow(this.fieldsTab?.getRawValue()?.length ? this.fieldsTab?.getRawValue()?.length : 0);
    });
    this.subSink.sink = this.formDefinitionService.addaboveSelectedRow$.subscribe(() => {
      this.setCustomizeRowReset();
      this.addNewRow(this.selectedIndex);
      this.selectedIndex += 1;
    });
    this.subSink.sink = this.fieldTabService?.tabvalid?.subscribe((data) => {
      this.tabvalid = data;
    });
    this.subSink.sink = this.fieldTabService?.selectMultiple?.subscribe(() => {
      this.selectMultiple = true;
      this.onClickCustomize(this.selectedIndex);
    });
  }

  getRDEFormMandatoryFields() {
    return this.rdeService.getRDEFormTypeMandatoryFields(this.FunctionCode);
  }

  updateApply() {
    /**Reset edit status when user click Apply Button */
    this.fieldsTab?.controls.forEach((data) => {
      data?.get('Edited')?.setValue(false);
    });
  }

  getFieldsData(newForm) {
    this.FunctionCode = this.route?.snapshot?.paramMap?.get('FunctionCode');
    const request = window?.indexedDB?.open(this.FunctionCode);
    request.onsuccess = (event) => {
      let database = (event.target as IDBOpenDBRequest)?.result;
      if (database?.objectStoreNames?.contains(this.FunctionCode)) {
        let transaction = database?.transaction(this.FunctionCode, 'readonly');
        const objectStore = transaction?.objectStore(this.FunctionCode);
        const dataRequest = objectStore?.getAll();
        dataRequest.onsuccess = () => {
          const storedData = dataRequest?.result[0]?.Criteria;
          this.fieldsData = new Set(storedData);
          if (this.fieldsData?.size) {
            if (this.isRDEForm()) {
              this.rdeFormMandatoryFields = this.getRDEFormMandatoryFields();
            }
            this.populateData(newForm);
            this.updateFieldMemberOfListData();
            this.fieldTabStateChage();
            this.enableCutomize();
            this.spinner.hide();
          } else {
            this.addNewRow(0, true);
            this.spinner.hide();
          }
        };
      } else if (this.formOID === 0) {
        this.addNewRow(0, true);
        this.spinner.hide();
      }
    };
  }

  enableCutomize() {
    if (this.fieldsTab?.controls?.length)
      for (let i = 0; i <= this.fieldsTab?.controls?.length; i++) {
        if (this.fieldsTab?.controls[i]?.get('isCustomize').value) {
          let Btn: string = 'btnName' + i;
          const btnSelct = `#${Btn}`;
          const eleValue: HTMLElement = this.elementRef?.nativeElement?.querySelector(btnSelct);
          this.setFieldData(i, 'isCustomize', true);
          if (eleValue) eleValue.click();

          break;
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

  /**
   * This method is used to get the Memeber of from API of not there in Session Storage and Store it in Variable,
   * if there in session storage set Value from Session Storage
   */
  SetResponseType() {
    if (this.FunctionCode !== undefined) {
      let code: MidasFunctions;
      let responseType = JSON.parse(sessionStorage?.getItem('responseType')) || {};
      code = this.isRDEForm() ? MidasFunctions.RDEDP : MidasFunctions.FD;

      if (!responseType[code]) {
        this.subSink.sink = this.formDefinitionService?.ResponseType(this.FunctionCode)?.subscribe((response) => {
          this.setMemberofResponse(code, response);
        });
      } else {
        this.setMemberofResponse(code, responseType);
      }
    }
  }
  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.scrollListener, true);
    this.tableScrollSub?.unsubscribe();
    this.subSink?.unsubscribe();
    this.TypeChangeSub?.unsubscribe();
  }

  setMemberofResponse(code, responseType) {
    let singleOB = 'Single';
    this.Singleresponse = responseType[singleOB];
    if (code === MidasFunctions.RDEDP) {
      this.RDEresponse = responseType[MidasFunctions.RDEDP];
    } else {
      this.FDresponse = responseType[MidasFunctions.FD];
    }
  }

  cloneRow(rowIndex, definitionGridData) {
    let newData = Object.assign({}, definitionGridData);
    newData.isDuplicate = true;
    const FieldID = this.generateUniqueFieldID();
    const nextIndex = rowIndex + 1;
    this.fieldsTab?.insert(nextIndex, this.fieldTabService?.populateFieldTable(definitionGridData?.value));

    this.fieldsTab?.controls[nextIndex]?.patchValue(newData.value);
    this.fieldsTab?.controls[nextIndex]?.get('FieldID')?.setValue(FieldID);
    this.fieldsTab?.controls[nextIndex]?.get('LocationToStore')?.setValue('');
    this.fieldsTab?.controls[nextIndex]?.get('contextVisible')?.setValue(false);
    if (definitionGridData?.get('Active').status === 'DISABLED') {
      this.fieldsTab?.controls[nextIndex]?.get('Active').disable();
    }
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
    this.rowClone = true;
    this.isRowCloned = true;
    this.newRowAdded = true;
  }

  ngAfterContentChecked() {
    if (this.isTabDevice) {
      if (this.newRowAdded) {
        this.getCustomizeNativeElement();
        this.newRowAdded = false;
      }
    }
  }

  private getCustomizeNativeElement() {
    this.createInputElement();
    this.subSink.sink = of({})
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
  }
  /**
   * This method is used to get the value of new copied Row and update the rowCounter.
   */
  ClonerowFunctionality(rowIndex, nextIndex) {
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
    if (this.type === 'GRID' && !this.checkRDEDBFormFields(selectedRowData) && this.isRDEForm()) {
      const message = warningMessages.DBFieldWarning;
      const modalOptions = this.modelWindow(message, false);
      modalOptions.ignoreBackdropClick = true;
      this.modalService?.show(MessageComponent, modalOptions);
    } else if (!this.isRDEForm() && selectedRowData?.value?.LocationToStore !== '') {
      {
        const message = warningMessages.nonDraftModeWarning;
        const modalOptions = this.modelWindow(message, false);
        modalOptions.ignoreBackdropClick = true;
        this.modalService?.show(MessageComponent, modalOptions);
      }
    } else if (
      selectedRowData?.get('ResponseValidation')?.get('Name')?.value !== '' &&
      MemberOfTypes?.includes(selectedRowData?.get('ResponseValidation')?.get('Name')?.value) &&
      this.isItContainerField(selectedRowData)
    ) {
      const message =
        warningMessages.warningStart + selectedRowData?.get('Criteria')?.value + warningMessages.responseDeleteWarning;
      const modalOptions = this.formDefinitionService?.modalWindowConfig(message, true, true);

      modalOptions.ignoreBackdropClick = true;
      const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

      let removeData;
      removeData = this.modalService?.onHide?.subscribe(() => {
        if (this.modalServiceRespoceCheck(responseTypeChangeModelRef, removeData)) {
          if (this.isRDEForm() && this.isDBField(selectedRowData)) {
            this.removeEntryFromForm(selectedRowData);
          }
          this.removeDiableField(selectedRowData?.get('Criteria')?.value);
          this.removeMemberOfDataFromField(selectedRowData?.get('Criteria')?.value);
          this.fieldsTab?.removeAt(rowIndex);

          if (this.memberoFList?.indexOf(selectedRowData?.get('Criteria')?.value !== -1)) {
            const removeMemberOFIndex = this.memberoFList?.findIndex(
              (row) => row === selectedRowData?.get('Criteria')?.value
            );
            this.memberoFList.splice(removeMemberOFIndex, 1);
          }
          this.rowSelected(true);

          this.selectedField = [];

          this.cdRef?.detectChanges();
          this.theForm?.markAsTouched();
          this.theForm?.markAsDirty();
        }
      });
    } else {
      this.fieldsTab?.removeAt(rowIndex);
      if (this.fieldsTab.status === 'VALID') {
        this.fieldTabService?.tabvalid.next(false);
        this.fieldTabService?.CriteriaInvalid.next(false);
      } else {
        this.fieldTabService?.tabvalid.next(true);
      }
      if (this.memberoFList?.indexOf(selectedRowData?.get('Criteria')?.value !== -1)) {
        const removeMemberOFIndex = this.memberoFList?.findIndex(
          (row) => row === selectedRowData?.get('Criteria')?.value
        );
        this.memberoFList.splice(removeMemberOFIndex, 1);
      }
      this.rowSelected(true);
      //on deletion of row set SelectedField = none
      this.selectedField = [];
      this.theForm.markAsTouched();
      this.theForm.markAsDirty();
    }
  }

  private removeEntryFromForm(selectedRowData): void {
    const memberOfData = this.fieldsTab?.value || [];
    for (let i = memberOfData.length - 1; i >= 0; i--) {
      if (memberOfData[i]?.MemberOf?.Name === selectedRowData?.value?.Criteria) {
        this.fieldsTab.removeAt(i);
      }
    }
  }
  /**
   * @param selectedRow selected row data
   * @returns  true if its database field
   */
  private isDBField(selectedRow) {
    return !this.RDEresponse?.some((data) => data?.DisplayValue === selectedRow?.value?.ResponseValidation?.Name);
  }
  public isRDEForm() {
    return (
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDR' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEEHE' ||
      this.route.snapshot.paramMap.get('FunctionCode') === 'RDEDP'
    );
  }

  public modelWindow(windowMessage, canButton: boolean = false) {
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Caution',
        message: windowMessage,
        icon: MessageIcon?.warning,
        responseButtons: canButton
          ? [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]
          : [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
  }
  /**
   * This method is used to update active/inactive field
   * @param selectedField - Selected row controller
   */
  selectDeselectActiveItem(selectedField) {
    this.isEdited(selectedField);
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
      const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

      let removeSubscribe;
      removeSubscribe = this.modalService?.onHide?.subscribe(() => {
        if (this.modalServiceRespoceCheck(responseTypeChangeModelRef, removeSubscribe)) {
          this.setActiveChekBoxStatus(selectedField, false, false, false);
        } else {
          selectedField?.get('Active')?.setValue(true);
        }
      });
    } else {
      this.setActiveChekBoxStatus(selectedField, true, false, false);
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
  private setFieldValue(selectedField, selectedFieldName, selectedValue) {
    if (selectedValue === false) {
      selectedField?.get('Active')?.disable();
    } else {
      selectedField?.get('Active')?.enable();
    }
    selectedField?.get(selectedFieldName)?.setValue(selectedValue);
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
        selectedField?.value?.Criteria !== rowData?.get('Criteria')?.value &&
        rowData?.get('MemberOf')?.get('Name')?.value !== '' &&
        rowData?.get('MemberOf')?.get('Name')?.value === selectedField?.value?.Criteria
      ) {
        if (!initialLoad) {
          this.isEdited(rowData);
          this.updateActiveCheckStatus();
        }
        rowData?.get('Active')?.setValue(checkBoxValue);
        if (childStatus) {
          rowData?.get('Active')?.enable();
        } else if (rowData?.get('Active')?.value === false && checkBoxValue === false) {
          rowData?.get('Active')?.disable();
        } else {
          rowData?.get('Active')?.enable();
        }
        if (this.memberoFList?.includes(rowData?.get('Criteria')?.value)) {
          if (!this.isParentDeactivated(rowData) && !this.isActiveDisabled(rowData)) {
            this.setActiveChekBoxStatus(rowData, true, false, false);
          } else {
            this.setActiveChekBoxStatus(rowData, checkBoxValue, false, false);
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
      for (let value of this.fieldsData) {
        if (value.Criteria === this.selectedField?.value?.MemberOf?.Name) {
          this.type = value?.ResponseValidation?.Name;
        }
      }
    }
  }

  getSubtabList() {
    this.checkValidTab();
    this.selectedIndex = this.fieldsTab
      ?.getRawValue()
      ?.findIndex((row) => row?.FieldID === this.selectedField?.value?.FieldID);
    this.fieldsTab.controls[this.selectedIndex]?.markAsTouched();
    this.cdRef?.detectChanges();
  }

  rowSelected(status: boolean = false) {
    this.formDefinitionService.disableAddabove = status;
    if (status) {
      this.selectedIndex = null;
    }
  }

  resetContextMenu(definitionGridData) {
    const toggle = definitionGridData?.get('contextVisible')?.value;
    if (toggle) {
      definitionGridData?.get('contextVisible')?.setValue(!toggle);
    }
    //}
  }

  oncontextMenuClick(menuItemKey: string, rowIndex, definitionGridData): void {
    switch (menuItemKey) {
      case 'CloneRow':
        this.cloneRow(rowIndex, definitionGridData);
        return;
      case 'Delete':
        this.removeRow(rowIndex, definitionGridData);
        return;
      case 'Customize':
        this.onClickCustomize(rowIndex);
        this.selectedField = rowIndex;
        return;
    }
  }

  onClickCustomize(rowInd) {
    if (!this.selectMultiple) {
      this.formDefinitionService?.triggercustomization();
    }
    this.selectMultiple = false;
    if (
      (this.fieldsTab?.controls[rowInd]?.status === 'VALID' && !this.tabvalid) ||
      (this.fieldsTab?.controls[rowInd]?.get('Criteria').status === 'INVALID' &&
        this.fieldsTab?.controls[rowInd]?.get('ResponseValidation')?.get('Name').status === 'VALID' &&
        !this.tabvalid)
    ) {
      this.closingCustomizeSection(rowInd);
      this.toggleBtnClick(rowInd, !this.fieldsTab?.controls[rowInd]?.get('isCustomize').value);
      this.scrollToSelectedRow();
    }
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
    //Create a dummy input to focus on(Ipad focus fix)
    if (this.isTabDevice) {
      this.fieldTabService.createInputElement(this.renderer, this.elementRef);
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
    this.rowBasedContextList = this.fieldTabService.setDefaultMenuItems(
      definitionGridData,
      this.isInquiryMode,
      this.isRDEForm(),
      this.rdeFormMandatoryFields,
      this.fieldsTab
    );
    this.cdRef?.detectChanges();
  }

  /**
   *
   * @param index index to add new row
   */
  addNewRow(index, newForm?) {
    this.addedNewRow = true;
    this.fieldTabService.CriteriaInvalid.next(true);
    const newFieldID = this.generateUniqueFieldID();
    if (this.fieldsTab?.value?.length) {
      this.fieldsTab?.insert(index, this.fieldTabService?.populateFieldTable({}));
    } else {
      this.fieldsTab.push(this.fieldTabService?.populateFieldTable({}));
    }
    this.setFieldData(index, 'FieldID', newFieldID);
    this.setFieldData(index, 'Active', true);
    this.fieldsTab?.controls[index]?.markAsDirty();
    this.updateUserSelectedRows(index);
    this.subSink.sink = of({}) //Added another delay so that scrolling in the previous delay can be completed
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
    this.subSink.sink = of({})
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
    if (fieldObj?.value?.Criteria?.trim() === '') {
      fieldObj?.get('Criteria')?.setValue();
    }
    if (fieldObj?.value?.Criteria !== '') {
      const matched =
        this.fieldsTab?.value?.length > 1
          ? this.fieldsTab?.getRawValue()?.filter((rowData) => {
              let rowdataCriteria: string = rowData?.Criteria;
              rowdataCriteria = rowdataCriteria?.startsWith('deact - ')
                ? rowData?.Criteria?.substring('deact - '.length).toLowerCase()
                : rowData?.Criteria?.toLowerCase();

              let selectedRowCriteria: string = fieldObj?.value?.Criteria;
              selectedRowCriteria = selectedRowCriteria?.startsWith('deact - ')
                ? fieldObj?.value?.Criteria?.substring('deact - '.length).toLowerCase()
                : fieldObj?.value?.Criteria?.toLowerCase();

              return rowdataCriteria?.trim() === selectedRowCriteria?.trim();
            })
          : [];

      if (matched.length > 1) {
        const message =
          fieldsTabComponentText.getModalOptionsMessage1 +
          matched[1]?.Criteria +
          fieldsTabComponentText.getModalOptionsMessage2;

        const modalOptions = this.modelWindow(message, false);
        modalOptions.ignoreBackdropClick = true;
        this.duplicateWarningRef = this.modalService.show(MessageComponent, modalOptions);
        let warningModal;
        warningModal = this.modalService?.onHide?.subscribe(() => {
          warningModal?.unsubscribe();
          if (fieldObj?.get('FieldID')?.value) {
            fieldObj?.get('Criteria')?.setValue(this.previousFieldName?.trim());
            this.focusFieldNameToSelectedRow(this.selectedIndex, false, false);
          } else {
            matched[0]?.get('Criteria')?.setValue('');
            this.previousFieldName = '';
          }
        });
      } else {
        if (this.previousFieldName === '' || this.previousFieldName !== fieldObj?.value?.Criteria) {
          this.updateFieldMemberOfListData(fieldObj?.value?.Criteria);
        }
      }
    }
  }

  /**
   * This method is used to hold previously selected response type
   * @param previousValue response type before change
   */
  getpreviousResponseType(previousValue) {
    this.previousResponseType = previousValue;
  }

  private setClassUpdate(definitionGridData) {
    let clsname = definitionGridData?.get('Criteria')?.invalid
      ? 'trhasError'
      : this.isFieldNameDisabled(definitionGridData)
      ? 'disabled'
      : '';
    if (this.screenModeValue === 'expandFeild') {
      clsname += ' col-field-name-width-95';
    } else {
      clsname += ' col-field-name-width';
    }
    return clsname;
  }
  /**
   * This method is used to update response type
   * @param selectedRowData Selected row data
   */
  responseTypeChange(selectedRowData, rowIndex) {
    this.fieldTabService?.CriteriaInvalid?.next(false);
    this.fieldTabService?.tabvalid?.next(false);
    let excludeFromNew = false;
    const searchValue = selectedRowData.get('ResponseValidation')?.get('Name')?.value; // Value to search for

    const isSingleSelect =
      selectedRowData.get('ResponseValidation')?.get('Name')?.value === 'SELECT SINGLE' ||
      selectedRowData.get('ResponseValidation')?.get('Name')?.value === 'DROP DOWN SINGLE SELECT';

    const foundObject = isSingleSelect
      ? this.Singleresponse.filter((obj) => obj?.DisplayValue === searchValue)
      : this.isRDEForm()
      ? this.RDEresponse.filter((obj) => obj?.DisplayValue === searchValue)
      : this.FDresponse.filter((obj) => obj?.DisplayValue === searchValue);

    selectedRowData.get('ResponseValidation')?.patchValue(foundObject[0]);

    if (selectedRowData?.get('Criteria')?.value !== '') {
      this.updateFieldMemberOfListData(selectedRowData?.get('Criteria')?.value);
    }
    if (
      ConditionalMemberOfTypes?.includes(selectedRowData?.value?.ResponseValidation?.Name) &&
      this.formDefinitionService?.isSelectedMemberOfIsGrid(
        selectedRowData.get('MemberOf')?.get('Name').value,
        this.fieldsTab?.value,
        'GRID'
      )
    ) {
      selectedRowData?.get('Active')?.enable();
      selectedRowData.get('MemberOf')?.get('Name')?.setValue('');
      excludeFromNew = true;
    } else if (
      this.formDefinitionService?.checkValidity(
        selectedRowData?.get('ResponseValidation')?.get('Name')?.value,
        'ExcludeFromNew'
      ) &&
      this.fieldsTab?.get('LocationToStore')?.value === undefined &&
      this.fieldsData.size === 0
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
        this.fieldTabService?.tabvalid?.next(true);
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

    this.responseObj = {} as ResponseTypeObject;
    this.responseObj.index = rowIndex;
    this.responseObj.responseType = selectedRowData?.get('ResponseValidation')?.get('Name')?.value;
    this.cdRef.detectChanges();

   this.TypeChangeSub = selectedRowData
   .get('ResponseValidation')
   ?.get('Name')
   ?.valueChanges.pipe(
     startWith(selectedRowData.get('ResponseValidation')?.get('Name')?.value),
     distinctUntilChanged()
   )
   .subscribe({
     next: (value) => {
       if (value) {
         selectedRowData.get('Mandatory').value = false;
       }
     }
   });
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
    const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

    let removeSubscribe;
    removeSubscribe = this.modalService?.onHide?.subscribe(() => {
      if (this.modalServiceRespoceCheck(responseTypeChangeModelRef, removeSubscribe)) {
        this.setActiveChekBoxStatus(selectedRowData, selectedRowData?.get('Active').value, responseTypeChange, false);
        this.removeMemberOfDataFromField(selectedRowData?.get('Criteria')?.value);
      } else {
        const memberOfData = this.fieldsTab?.value.length ? this.fieldsTab?.value : [];
        memberOfData?.forEach((data) => {
          if (data?.Criteria === selectedRowData?.get('Criteria')?.value) {
            data.ResponseValidation.Name = previousResponseType;
            selectedRowData?.get('ResponseValidation')?.get('Name')?.setValue(previousResponseType);
          }
        });
      }
    });
  }

  /**
   * This method is used to remove member of field for the group/tab
   * @param fieldName - Edited field name
   */
  removeMemberOfDataFromField(fieldName: string) {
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
   *
   * @param fieldData - Completed selected field object
   * @returns if condtion match retuen true else false
   */
  isResponseTypeDisabled(fieldData): boolean {
    return this.fieldTabService.isResponseTypeDisabled(fieldData, this.isInquiryMode, this.isRDEForm());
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
      this.memberOfListOptions = this.formDefinitionService?.validateMemberOfList(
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
      selectedRowData?.SystemField ||
      (selectedRowData?.LocationToStore && this.isSelectedMemberOfIsGrid(selectedRowData?.MemberOf?.Name, 'GRID')) ||
      this.isInquiryMode
    ) {
      return true;
    }
  }

  /**
   *
   * @param memberOfItemName selected row name
   * @param type GRID/TAB/GROUP
   * @returns true / false based on condition
   */
  private isSelectedMemberOfIsGrid(memberOfItemName, type) {
    let status: boolean = false;
    for (let item of this.fieldsData.values()) {
      if (item?.Criteria === memberOfItemName && item?.ResponseValidation?.Name === type) {
        status = true;
        break;
      }
    }
    return status;
  }

  disableTooltip(elementRef) {
    this.disableTooltipStatus = this.fieldTabService.disableTooltip(elementRef);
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
    return this.isInquiryMode || this.formDefinitionService?.checkValidity(resType, filterList);
  }

  public isFieldNameDisabled(fieldRowData) {
    return (this.isInquiryMode ||
      this.fieldFacilityCheckForRDE(fieldRowData) ||
      fieldRowData?.value?.SystemField) as Boolean;
  }

  private isActiveDisabled(fieldRowData): Boolean {
    return this.fieldTabService.fieldDisableCheck(fieldRowData, this.isInquiryMode, this.isRDEForm());
  }

  private checkRDEDBFormFields(rowData): boolean {
    return this.fieldTabService.checkRDEDBFormFields(rowData, this.isRDEForm(), this.rdeFormMandatoryFields);
  }

  private fieldFacilityCheckForRDE(fieldRowData) {
    return this.isRDEForm() && this.fieldTabService.fieldFacilityCheckForRDE(fieldRowData);
  }

  /**
   * This method is used to get the uniqueFieldID when we create a new row
   */
  generateUniqueFieldID() {
    return this.formDefinitionService.ReturnMax(this.fieldsTab.value);
  }

  get fieldsTab(): FormArray {
    return this.theForm.get('fieldsTab') as FormArray;
  }

  toggleContext($event, index, definitionGridData) {
    this.handleRowEdit($event, index, 'menu');
    definitionGridData?.get('contextVisible')?.setValue(!definitionGridData?.get('contextVisible')?.value);
  }

  private populateData(newForm) {
    if (!newForm) {
      this.fieldsTab.controls = [];
    }
    const fieldArray = [...this.fieldsData];
    fieldArray?.forEach((data, index) => {
      if (!newForm) {
        this.fieldsTab.push(this.fieldTabService?.populateFieldTable(data));
      }
      this.fieldsTab?.controls[index].patchValue(data);
      // A dictionary-backed row saved without a dictionary (`Dictionary: 'None'`) would load invalid
      // against `FieldTabService.dictionaryRequiredForDictionaryTypes` and block the save gate until its
      // panel had been opened. Healed on load with the same default the panel would have written — see
      // `FieldsTabV2Component.applyStoredValues`, which does this for the new grid.
      this.fieldTabService?.applyDefaultDictionary(this.fieldsTab?.controls[index]);
      this.fieldsTab?.controls[index]?.get('Edited')?.setValue(data?.Edited);
      this.fieldsTab?.controls[index]?.get('isCustomize')?.setValue(data?.isCustomize ? true : false);
      this.fieldsTab?.controls[index]?.get('MemberOfDisabled').setValue(this.isMemberDisabled(data));
      if (
        this.isActiveDisabled(this.fieldsTab?.controls[index]) ||
        this.checkRDEDBFormFields(this.fieldsTab?.controls[index]) ||
        ((this.fieldsTab?.controls[index]?.get('Active')?.value === '' ||
          !this.fieldsTab?.controls[index]?.get('Active')?.value) &&
          this.fieldsTab?.controls[index]?.get('MemberOf')?.get('Name')?.value !== '' &&
          !this.memberoFList?.includes(this.fieldsTab?.controls[index]?.get('Criteria')?.value))
      ) {
        this.fieldsTab?.controls[index]?.get('Active')?.disable();
      } else if (
        this.memberoFList?.includes(this.fieldsTab?.controls[index]?.get('Criteria')?.value) &&
        this.isParentDeactivated(this.fieldsTab?.controls[index])
      ) {
        this.fieldsTab?.controls[index]?.get('Active')?.disable();
      } else {
        this.fieldsTab?.controls[index]?.get('Active')?.enable();
      }
      if (
        this.fieldTabService.isResponseTypeDisabled(
          this.fieldsTab?.controls[index],
          this.isInquiryMode,
          this.isRDEForm()
        )
      ) {
        this.updateFromControl(index, 'Name', true);
      } else {
        this.updateFromControl(index, 'Name', false);
      }
    });
    if (this.theForm.get('fieldsTab').status === 'VALID') {
      this.fieldTabService?.tabvalid.next(false);
    } else {
      this.fieldTabService?.tabvalid.next(true);
    }
    this.cdRef?.detectChanges();
  }

  private updateFromControl(index, controlName, isDisable) {
    if (isDisable) {
      this.fieldsTab?.controls[index]?.get(controlName)?.disable();
    } else {
      this.fieldsTab?.controls[index]?.get(controlName)?.enable();
    }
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
    this.isEdited(selectedField);
    this.fieldsTab?.getRawValue()?.forEach((data) => {
      if (data?.Criteria !== '' && data?.Criteria === selectedField?.get('MemberOf')?.get('Name')?.value) {
        selectedField.get('MemberOf')?.get('OID').patchValue(data?.FieldID);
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
          const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

          let removeData;
          removeData = this.modalService?.onHide?.subscribe(() => {
            if (!this.modalServiceRespoceCheck(responseTypeChangeModelRef, removeData)) {
              selectedField.get('MemberOf')?.get('Name')?.setValue('');
              selectedField.get('MemberOf')?.get('OID')?.setValue('');
            }
          });
        }
      }
    });

    if (isMemberChained) {
      if (this.isParentDeactivated(selectedField)) {
        this.setFieldValue(selectedField, 'Active', false);
        if (this.isItContainerField(selectedField) && this.memberoFList?.includes(selectedField?.value?.Criteria)) {
          this.setActiveChekBoxStatus(selectedField, false, false, false);
        }
      } else if (selectedField.get('MemberOf')?.get('Name').value === '') {
        selectedField?.get('Active')?.enable();
        selectedField.get('MemberOf')?.get('OID').patchValue('');
      } else {
        this.setFieldValue(selectedField, 'Active', true);
        if (this.isItContainerField(selectedField) && this.memberoFList?.includes(selectedField?.value?.Criteria)) {
          this.setActiveChekBoxStatus(selectedField, true, false, false);
        }
      }
    }
    if (this.checkRDEDBFormFields(selectedField)) {
      selectedField?.get('Active')?.disable();
    }
    this.cdRef.markForCheck();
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
    this.cdRef?.markForCheck();
  }

  private fieldTabStateChage() {
    this.fieldsTab?.controls?.forEach((field, fieldIndex) => {
      if (field?.get('Criteria')?.invalid || field?.get('ResponseValidation')?.get('Name')?.invalid) {
        let cmRowId = 'cm_rowId';
        cmRowId += fieldIndex;
        let buttonNameElement: HTMLElement = this.elementRef?.nativeElement?.querySelector(`#${cmRowId}`);
        buttonNameElement?.classList?.add('errordata');
        this.fieldsTab?.controls[fieldIndex]?.markAsTouched();
        buttonNameElement?.click();
      }
    });
  }

  //Focus to fieldName of SelectedRow
  public focusFieldNameToSelectedRow(rowIndex, newRow?, newForm?) {
    const focusFieldName = of({})
      .pipe(
        delay(0) // Use delay operator to introduce a delay of 0 milliseconds
      )
      .subscribe(() => {
        if (!this.isFieldNameDisabled(this.fieldsTab.controls[this.selectedIndex])) {
          const selectedRow = this.selectedIndex === rowIndex ? rowIndex : this.selectedIndex;
          const InputField = this.elementRef?.nativeElement?.querySelector(
            `#cm_rowId` + selectedRow + ` td.p-criteria input`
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
        focusFieldName.unsubscribe();
      });
  }

  scrollToRow(newRow, rowIndex) {
    const selectedRow = this.selectedIndex === rowIndex ? rowIndex : this.selectedIndex;
    const spanField = this.elementRef?.nativeElement?.querySelector(`#cm_rowId${selectedRow}`);
    spanField?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'center',
    });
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

  public updateActiveCheckStatus() {
    if (parseInt(this.route?.snapshot?.paramMap?.get('FormOID')) > 0 || this?.formOID > 0) {
      this.formDefinitionService.fieldActiveStatusChanged = true;
    }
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

  public rowTrackBy(index, row) {
    return row?.value?.FieldID as number;
  }
  public modalServiceRespoceCheck(responseTypeSubscribe, subscribe) {
    let modelresponce: boolean = false;

    if (responseTypeSubscribe) {
      responseTypeSubscribe?.hide();
      if (responseTypeSubscribe?.content?.value === 'OK') {
        modelresponce = true;
      } else {
        modelresponce = false;
      }
    }
    subscribe?.unsubscribe();
    return modelresponce;
  }
  removeDiableField(fieldName: string) {
    const memberOfData = this.fieldsTab?.controls.length ? this.fieldsTab?.controls : [];
    memberOfData?.forEach((rowData) => {
      if (rowData?.get('MemberOf')?.get('Name')?.value === fieldName) {
        rowData?.get('Active')?.enable();
      }
    });
    this.cdRef?.markForCheck();
  }
}
