import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  OnDestroy,
  Output,
  ViewChild,
  ViewEncapsulation,
  Renderer2,
  ChangeDetectionStrategy,
  inject,
  NgZone,
  OnDestroy
} from '@angular/core';
import { DictFilter, Dictionary } from 'projects/cm-midas-api';
import { AbstractControl, FormArray, FormGroup, UntypedFormBuilder, Validators } from '@angular/forms';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService, PatientService, CoreService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { constantRDE } from 'src/cm-core/classes/constant';
import { Table } from 'primeng/table';
import { CMValidators } from 'src/cm-core/classes/validators';
import moment from 'moment';
import { SortEvent } from 'primeng/api';
import { SubSink } from 'subsink';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { debounceTime, delay, filter, of, Subject, Subscription, tap } from 'rxjs';
import { RulesService } from 'src/cm-services/core/rules.service';

@Component({
  selector: 'cm-app-certifications-tab',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CmCoreModule, CommonModule],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './certifications-tab.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './certifications-tab.component.scss',
})
export class CertificationsTabComponent implements AfterViewInit, OnChanges, OnInit, OnDestroy {
  @Input() theForm: FormGroup;
  @Input() isInquiry: boolean;
  @Input() disableFields: boolean;
  @Input() theFormArray: FormArray;
  @Output() addNewHistory = new EventEmitter<{}>();
  @Output() removeHistory = new EventEmitter<number>();
  @Output() totalCertDaysChange = new EventEmitter<number>();
  @Output() cloneRow = new EventEmitter<number>();
  @Output() rowExpandChange = new EventEmitter<boolean>();
  @ViewChild('certificationTable') certificationTable: Table;
  private patientData;
  public isTabDevice: boolean;
  asterisksMessage: string;
  displayUnits: boolean;
  MandatoryControls: boolean;
  selectedRow: number = -1;
  selectedRows: number[] = [];
  currentIndex: number = -1;
  public securePayerComments: boolean = true;
  public commentOverride: boolean = false;
  protected subSink = new SubSink();
  private readonly ngZone = inject(NgZone);
  private readonly scrollListener = (event: Event) => this.scroll(event);
  private readonly tableScroll$ = new Subject<void>();
  private tableScrollSub: Subscription;
  public contextMenuList: Array<{}> = [];
  public includeCertEndDate: boolean;
  unitsRemaining: number;
  statusChange: boolean = false;
  tableHeight: string = '525px';
  heightPro = 'auto';
  @ViewChild('tableContainerRef') tableContainer: ElementRef;
  isResetRequired: boolean = false;
  isLargeScreen: boolean = true;
  public visibleCertifications: boolean = true;
  // Custom sorting icon variables
  sortField: string = '';
  sortOrder: number = 1;

  constructor(
    private patientService: PatientService,
    protected fb: UntypedFormBuilder,
    private uiControlService: UIControlComponentService,
    public elementRef: ElementRef,
    public cmcasemanagement: CmCaseManagementService,
    protected authenticationService: AuthenticationService,
    public coreService: CoreService,
    protected customValidators: CMValidators,
    public renderer: Renderer2,
    protected modalService: BsModalService,
    private commonProperties: CommonPropertiesService,
    private ruleService: RulesService
  ) {
    this.patientData = this.patientService.getPatient();
    this.isTabDevice = isIOSDevice();
  }

  ngAfterViewInit() {
    this.UnitsSiteParameter();
    this.MandatorySiteParameter();
    /**Comment invalid state not reflecting form status */
    this.subSink.sink = this.commonProperties.inlineError.subscribe((data) => {
      const controls = this.theForm.controls as unknown as FormArray;
      if (data && this.theForm?.status === 'VALID') {
        controls?.at(this.selectedRow)?.get('CertificationHistoryComments')?.setErrors({ incorrect: true });
      } else if (!data && this.theForm?.status === 'INVALID') {
        controls?.at(this.selectedRow)?.get('CertificationHistoryComments')?.setErrors(null);
      }
    });
    this.setDefaultMenuItems();
    this.getTabInfo();
  }

  onOrientationChange = () => {
    setTimeout(() => {
      this.isLargeScreen = window.innerHeight > window.innerWidth && window.innerWidth < 992 ? false : true;
    }, 100);
  };

  /** Releases subscriptions on destroy. `commonProperties.inlineError` is a root BehaviorSubject, so an
   *  unreleased subscription keeps this tab, and the whole host form's view, alive for the session (AB#1804621). */
  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  ngOnInit(): void {
    window.addEventListener('orientationchange', this.onOrientationChange);
    this.onOrientationChange();
    this.getSecureComments();
    // Outside the zone: this capture listener sees every scroll in the app (see scroll()).
    this.ngZone.runOutsideAngular(() => window.addEventListener('scroll', this.scrollListener, true));
    this.asterisksMessage = constantRDE?.asterisksMessage;
    this.subSink.sink = this.ruleService.formsaveclickedStatus.subscribe((data: boolean) => {
      if (data) {
        this.unitsUpdate(this.cmcasemanagement.expandedRowIndex);
      }
    });
  }
  ngOnChanges(): void {
    this.cmcasemanagement.expandedRowIndex = this.cmcasemanagement.switchPayerboolean
      ? 0
      : this.cmcasemanagement.expandedRowIndex;
    setTimeout(() => {
      if (
        this.theForm?.value?.length &&
        this.cmcasemanagement.expandedRowIndex !== -1 &&
        this.isRowExpanded(0) === false
      ) {
        this.rowExpand(this.cmcasemanagement.expandedRowIndex);
      }
    }, 1700);
    this.unitsUpdate(this.cmcasemanagement.expandedRowIndex);
    this.cmcasemanagement.switchPayerboolean = false;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.disableFields || this.isInquiry ? this.theForm?.disable() : this.theForm?.enable();
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public rowExpand(index, isFirstRow: boolean = false, newRow: boolean = false) {
    if (!this.theForm?.controls[this.selectedRow]?.invalid || isFirstRow) {
      if (this.certificationTable?.value?.length > 0) {
        this.certificationTable.toggleRow(this.certificationTable.value[index]);
        this.cmcasemanagement.expandedRowIndex = index;
      }
      this.statusChange = this.theForm?.controls[index]?.invalid && !newRow ? true : false;
      this.selectedRow = index;
      this.setCommentsTemplate(index);
      this.scrollToTop();
      this.setFocus(`.p-datatable-tbody #cm_date_start_` + index + ` input`);
    } else {
      this.setFocus(`.p-datatable-tbody .form-icon-field-invalid`);
      this.statusChange = true;
    }
  }

  /**
   * This method is used return if row whose index we pass is expanded or not
   * @param index row index we want to check
   */
  isRowExpanded(index: number): boolean {
    const rowData = this.certificationTable.value[index];
    return this.certificationTable.isRowExpanded(rowData);
  }

  /**
   * This method is used to set focus to partifular element
   * @param selector element selector
   */
  private setFocus(selector) {
    setTimeout(() => {
      const InputField = this.elementRef?.nativeElement?.querySelector(selector);
      if (InputField !== null) {
        this.renderer?.selectRootElement(InputField)?.focus();
      }
    }, 100);
  }
  public closeRowExpansion(index): void {
    if (this.certificationTable?.value?.length > 0) {
      this.certificationTable.toggleRow(this.certificationTable.value[index]);
      this.cmcasemanagement.expandedRowIndex = -1;
      this.selectedRows = [];
      this.isResetRequired = true;
      setTimeout(() => {
        this.isResetRequired = false;
        this.heightPro = this.checkMaxHeight();
      }, 10);
    }
  }

  public favouriteToggle() {
    return this.authenticationService.getSideBarState();
  }

  public MandatorySiteParameter() {
    this.subSink.sink = this.coreService
      ?.getSiteParameter('HCM-CERT SET GRID FIELDS AS MANDATORY')
      .subscribe((response) => {
        this.MandatoryControls = response === 'Y' ? true : false;
        const controls = this.theForm.controls as unknown as Array<FormArray>;
        controls.forEach((element, index) => {
          this.setValidatorsForm(index);
        });
      });
    // eslint-disable-next-line quotes
    this.subSink.sink = this.coreService?.getSiteParameter("HCM - CERT & A/D DAYS AS 'TO'?").subscribe((response) => {
      this.includeCertEndDate = response === 'N';
    });
  }

  private setValidatorsForm(index) {
    const validatorStatus = this.MandatoryControls === true ? 'addValidators' : 'removeValidators';
    const controlsToValidate = ['DateOfCertBegin', 'DateOfCertEnd', 'AuthorizationNo'];
    controlsToValidate.forEach((controlName) => {
      const control = this.theForm?.controls[index]?.get(controlName);
      this.addRequiredValidator(control, validatorStatus);
    });
  }

  private addRequiredValidator(control, validatorStatus) {
    if (control) {
      control[validatorStatus](Validators.required);
      control.updateValueAndValidity();
    }
  }

  public UnitsSiteParameter() {
    this.coreService?.getSiteParameter('HCM - CERT UNIT FIELDS').subscribe((response) => {
      this.displayUnits = response === 'Y' ? true : false;
    });
  }

  /** This method is used to add new row in history grid */
  public addNewCertification() {
    this.selectedRows = [];
    const length = this.theForm.controls.length as unknown as number;

    let newIndex = -1;
    if (this.theForm?.value?.length) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      let latestIndex = this.theForm?.value?.map((obj) => obj.FieldID);
      newIndex = Math.max(...latestIndex);
    }

    this.addNewHistory.emit({ index: length, fieldID: newIndex + 1 });
    this.setValidatorsForm(length);
    let isFirstRow: boolean = false;
    if (length === 0 && this.selectedRow === -1) {
      this.selectedRow = length;
      isFirstRow = true;
    }
    this.rowExpand(length, isFirstRow, true);
  }

  public onRowExpand(state) {
    this.heightPro = 'auto';
    if (state) {
      this.tableHeight = 'none';
    } else {
      this.heightPro = this.checkMaxHeight();
      this.tableHeight = '525px';
    }
    this.rowExpandChange.emit(state);
  }

  public onUIControlValueChange(index, rowData): void {
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData?.controls['DateOfCertBegin']?.updateValueAndValidity();
    // eslint-disable-next-line @typescript-eslint/dot-notation
    rowData.controls['DateOfCertEnd']?.updateValueAndValidity();

    const controls = this.theForm.controls as unknown as FormArray;
    const startDate = controls?.[index]?.get('DateOfCertBegin')?.value;
    const endDate = controls?.[index]?.get('DateOfCertEnd')?.value;
    if (endDate) {
      controls?.[index]?.get('DateOfCertEnd')?.markAsTouched();
    }
    if (startDate) {
      controls?.[index]?.get('DateOfCertBegin')?.markAsTouched();
    }
    if (startDate && endDate) {
      if (startDate === endDate) {
        controls.at(index)?.get('CertDays').setValue(1);
      } else {
        const sdt = moment(startDate, 'MM:DD:YYYY');
        const edt = moment(endDate, 'MM:DD:YYYY');
        let nofDays = edt.diff(sdt, 'days');
        if (this.includeCertEndDate) nofDays = nofDays + 1;
        controls.at(index)?.get('CertDays').setValue(nofDays);
      }
    } else {
      controls.at(index)?.get('CertDays').setValue(null);
    }
    this.updateTotalCertDays();
  }
  private updateTotalCertDays(): void {
    const formArray = this.theForm as unknown as FormArray;
    const totalDays = formArray.controls.reduce((total, control) => {
      const certDays = control.get('CertDays')?.value;
      return total + (certDays ? parseInt(certDays, 10) : 0);
    }, 0);

    this.totalCertDaysChange.emit(totalDays);
  }

  get itemsFormArray(): FormArray {
    return this.theFormArray.get('CertificationHistory') as FormArray;
  }

  headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'DateOfCertBegin', dataType: 'date' },
    { field: 'DateOfCertEnd', dataType: 'date' },
    { field: 'Status', dataType: 'string', isDictionary: true },
  ];

  customSort(event: SortEvent) {
    this.sortField = event.field;
    this.sortOrder = event.order;
    return Utilities.customSort(event, this.itemsFormArray?.controls, this.headerConfig) as unknown;
  }
  /**Method is used to check spelling */
  checkSpelling() {
    Utilities.refreshKeyotiControls();
  }

  /** Get the various flags that indicate whether comments are secured */
  getSecureComments() {
    this.commentOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService
      ?.getSecureComment('ENCOUNTERPAYER_CERTIFICATION_CERTIFICATIONHISTORY.CERTIFICATIONHISTORYCOMMENTS')
      .subscribe({
        next: (response) => {
          this.securePayerComments = response?.Secured;
        },
        error: (err) => console.log(err),
      });
  }
  /**
   * This method is used to fetch comment template section for history controls
   * @param index - ID identifier for each row/comment field
   */
  private setCommentsTemplate(index) {
    this.uiControlService?.setTemplateParams({
      showTemplateSelection: true,
      templateOrigin: Dictionary?.HCMCommentsTemplates531,
      filterTemplates: DictFilter?.CertificationHistory,
      templateFunction: 'CertificationHistory',
      inSidebar: false,
      showNewCommentLabel: true,
      id: 'cm_cer_history_' + index,
    });
  }

  onRowSelect($event) {
    const selectedIndex = this.theForm.value.findIndex((obj) => obj.FieldID === $event?.data?.value?.FieldID);
    this.rowExpand(selectedIndex);
  }

  unitsUpdate(index): void {
    const formatIndex = this.theForm?.get([index]);
    if (
      formatIndex?.get('UnitsAuthorized').value &&
      (formatIndex?.get('UnitsAuthorized').valid || formatIndex?.get('UnitsAuthorized').disabled)
    ) {
      const unitsUsed =
        formatIndex?.get('UnitsUsed')?.value &&
        (formatIndex?.get('UnitsUsed')?.valid || formatIndex?.get('UnitsUsed')?.disabled)
          ? formatIndex?.get('UnitsUsed')?.value
          : 0;
      this.unitsRemaining = formatIndex?.get('UnitsAuthorized')?.value - unitsUsed;
      formatIndex?.get('UnitsRemaining')?.setValue(this.unitsRemaining);
    } else {
      formatIndex?.get('UnitsRemaining')?.setValue('');
    }
    const controls = this.theForm?.controls as unknown as FormArray;
    if (
      formatIndex?.get('UnitsUsed')?.value &&
      formatIndex?.get('UnitsUsed')?.valid &&
      !formatIndex?.get('UnitsAuthorized')?.value
    ) {
      controls?.[index]?.get('UnitsAuthorized')?.setErrors({ customError: 'Required if Units used are entered' });
      controls?.[index]?.get('UnitsAuthorized')?.markAsTouched();
    } else if (!formatIndex?.get('UnitsUsed')?.value) {
      const errors = formatIndex?.get('UnitsAuthorized').errors;
      if (errors?.customError) {
        delete errors?.customError;
        if (Object.keys(errors)?.length === 0) {
          controls?.[index]?.get('UnitsAuthorized')?.setErrors(null);
        } else {
          controls?.[index]?.get('UnitsAuthorized')?.setErrors(errors);
        }
      }
    }
  }
  setDefaultMenuItems() {
    this.contextMenuList = [
      {
        text: 'Duplicate row',
        icon: 'pi si-copy',
        key: 'Duplicate',
        disabled: this.theForm?.controls[this.selectedRow]?.invalid ? true : false,
      },
      {
        text: 'Delete',
        icon: 'pi si-trash-2',
        key: 'Delete',
      },
    ];
  }

  public oncontextMenuClick(menuItemKey: string, rowIndex): void {
    switch (menuItemKey) {
      case 'Duplicate':
        this.duplicateHistory(rowIndex);
        return;
      case 'Delete':
        this.removeCertification(rowIndex, false);
        return;
    }
  }

  duplicateHistory(index, event?) {
    this.subSink.sink = of({})
      .pipe(delay(500))
      .subscribe(() => {
        this.selectedRows = [];
        this.setDefaultMenuItems();
      });
    this.cloneRow.emit(index);
    this.setValidatorsForm(index + 1);
    this.rowExpand(index + 1);
    event?.stopPropagation();
  }

  public removeCertification(rowIndex, isContextClick: boolean = false, event?) {
    const message = 'Are you sure you want to delete this certification?';
    const modalOptions = this.modelWindow(message, true);
    modalOptions.ignoreBackdropClick = true;
    const responseTypeChangeModelRef = this.modalService?.show(MessageComponent, modalOptions);

    let removeData = this.modalService?.onHide?.subscribe(() => {
      this.setDefaultMenuItems();
      if (this.modalServiceResponseCheck(responseTypeChangeModelRef, removeData)) {
        if (this.certificationTable?.value?.length > 0 && isContextClick) {
          this.certificationTable.toggleRow(this.certificationTable.value[rowIndex]);
        }
        this.removeHistory.emit(rowIndex);
        this.selectedRow = -1;
        this.theForm?.markAsTouched();
        this.theForm?.markAsDirty();
        this.isResetRequired = true;
        setTimeout(() => {
          this.isResetRequired = false;
          this.heightPro = this.checkMaxHeight();
        }, 10);
        this.updateTotalCertDays();
      }
    });
    event?.stopPropagation();
  }
  /**
   * This method is used to handle user clik on warning message
   * @param responseTypeSubscribe model object
   * @param subscribe subscription
   * @returns true or false based on user click
   */
  public modalServiceResponseCheck(responseTypeSubscribe, subscribe): boolean {
    let modelResponse = false;
    if (responseTypeSubscribe) {
      responseTypeSubscribe.hide();
      if (responseTypeSubscribe.content?.value === 'OK') {
        modelResponse = true;
      }
    }
    subscribe.unsubscribe();
    return modelResponse;
  }
  /**
   * Common method used to handle model config
   * @param windowMessage Message for modal
   * @param canButton Cancel button required or not - boolean
   * @returns Modal object
   */
  public modelWindow(windowMessage, canButton: boolean = false) {
    return Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Delete certification?',
        message: windowMessage,
        icon: MessageIcon?.warning,
        responseButtons: canButton
          ? [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              { text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
            ]
          : [{ text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
      },
      'message-dialog'
    );
  }

  /**
   * this method is used to toggle context-menu
   * @param $event - event
   * @param index selected row
   */
  toggleContext($event, index) {
    const currentElement = this.elementRef.nativeElement.querySelector('#contextMenuSelector_' + index);
    if (currentElement) {
      currentElement.lastElementChild.directionalHint = 'bottom-end';
    }

    this.currentIndex = index;
  }

  /**
   * This method is used to hide contextmenu when user scroll
   * @param event - scroll event
   */
  scroll(event) {
    if (event?.target?.className === 'p-datatable-wrapper') {
      // One shared debounced stream; the previous `of({}).pipe(debounceTime(200))` was created per
      // event, so it never debounced anything.
      this.tableScrollSub ??= this.tableScroll$
        .pipe(debounceTime(200))
        .subscribe(() => this.ngZone.run(() => this.hideContextMenuOnScroll()));
      this.tableScroll$.next();
    }
  }

  private hideContextMenuOnScroll(): void {
    const currentElement = this.elementRef.nativeElement.querySelector('#contextMenuSelector_' + this.currentIndex);
    if (currentElement?.lastChild) {
      currentElement.lastChild.visible = false;
    }
  }

  /** Releases the window listeners and subscriptions; none of them were released before. */
  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.scrollListener, true);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    this.tableScrollSub?.unsubscribe();
    this.subSink.unsubscribe();
  }
  public scrollToTop() {
    setTimeout(
      () => {
        const InputField = this.elementRef?.nativeElement?.querySelector(`.expandedBackground`);
        if (InputField !== null) {
          (InputField as HTMLElement).scrollIntoView({ behavior: 'instant', block: 'start' });
        }
      },
      this.isTabDevice ? 500 : 50
    );
  }

  checkMaxHeight() {
    const divElement = this.tableContainer?.nativeElement;
    if (divElement) {
      const currentHeight = divElement?.clientHeight;
      const maxHeight = window.getComputedStyle(divElement).maxHeight;
      const maxHeightValue = parseInt(maxHeight, 10);
      if (maxHeightValue && currentHeight >= maxHeightValue) {
        return '525px';
      }
    }
    return 'auto';
  }

  setHeight() {
    if (this.tableHeight === 'none' || this.isResetRequired) {
      return { maxHeight: this.tableHeight };
    }
    return { maxHeight: this.tableHeight, height: this.heightPro };
  }
  private getTabInfo(): void {
    this.subSink.sink = this.cmcasemanagement
      .getIsTabSwitched()
      .pipe(
        filter((value) => value === 'Certifications'),
        tap(() => {
          this.visibleCertifications = false;
        }),
        delay(0)
      )
      .subscribe(() => {
        this.visibleCertifications = true;
        this.setCommentsTemplate(this.selectedRow);
      });
  }
}
