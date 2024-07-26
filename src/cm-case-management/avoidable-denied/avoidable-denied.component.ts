/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  Output,
  ViewEncapsulation,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  UntypedFormArray,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import _cloneDeep from 'lodash/cloneDeep';
import { Router, ActivatedRoute, Route, RouteReuseStrategy } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { from } from 'linq-to-typescript';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  WorklistService,
  closePillEventData,
} from 'src/cm-services/public-api';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy } from '@angular/router';
import {
  AccessLogAction,
  EncounterPayer,
  EncounterPayerExtendedScreenTuple,
  HCMAvoidDeniedDays,
  HCMAvoidDeniedDaysExtendedScreenTuple,
  HCMService,
  UserFormForm,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { delay, filter, map, of, tap } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { Location } from '@angular/common';
import { constantRDE, warningMessages } from 'src/cm-core/classes/constant';
import {
  HCMAvoidableDeniedStorageEntity,
  HCMCertificationStorageEntity,
  HCMCertificationTabs,
} from 'src/cm-model/case-management';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { CmCaseManagementService } from '../cm-case-management.service';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { AppealTabComponent } from './appeal-tab/appeal-tab.component';
import { NotesTabComponent } from './notes-tab/notes-tab.component';
import { ShippingTabComponent } from './shipping-tab/shipping-tab.component';
import { PayerAttributionsTabComponent } from './payer-attributions-tab/payer-attributions-tab.component';
import { EntriesComponent } from './entries/entries.component';

@Component({
  selector: 'cm-app-avoidable-denied',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    UpperCasePipe,
    AppealTabComponent,
    NotesTabComponent,
    ShippingTabComponent,
    PayerAttributionsTabComponent,
    EntriesComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './avoidable-denied.component.html',
  styleUrl: './avoidable-denied.component.scss',
})
export class AvoidableDeniedComponent
  extends ModuleComponent<HCMAvoidDeniedDays, HCMAvoidableDeniedStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};

  public isAccordionExpanded = {
    UserFieldsAccordion: false,
  };

  public isTabDevice: boolean;
  public sidebarEnabled: boolean = false;
  public saveClicked: boolean = false;
  public symplrAccordionState: number[] = [];
  public lockId?: number;
  public saveBtnDisabledStatus: boolean;
  private saveAndCloseStatus: boolean = false;
  public selectedRowIndex: number = 0;
  public selectedRow;
  lastCommentStatus: boolean = false;
  public asterisksMessage = constantRDE?.asterisksMessage;
  totalAvoidableDeniableDaysCount: number = 0;
  public isNotEmptyForm: boolean = false;
  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    private sidebarCommentService: SidebarCommentsService,
    private hcmApiService: HCMService,
    private dictionaryService: DictionaryService,
    private worklistService: WorklistService,
    private location: Location,
    private cmcasemanagement: CmCaseManagementService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.AvoidableDeniedDays,
      helpService
    );

    this.formName = 'Avoidable Denied Days';
    this.isTabDevice = isIOSDevice();
  }

  public ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.beforeOnInit();
    this.getSecureComments();
    this.addNewEntry();
  }

  ngAfterViewInit() {
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.sidebarCommentService.setCommentSidebarStatus(true);
      }
      this.registerForSidebarComments();
    }, 0);
  }

  ngOnDestroy(): void {
    this.lastCommentStatus = this.sidebarEnabled;
    this.sidebarCommentService.setCommentSidebarStatus(false);
    super.ngOnDestroy();
  }

  /* Form Model */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      AvoidableDeniedDays: this.fb.array([this.AvoidableDeniedDays()]),
      PatientOID: [''],
      EncounterOID: [''],
      AvoidableDaysComments: ['', this.customValidators.noInvalidCacheCharacters()],
      DRGFinal: [this.emptyDictEntry],
      Tracer: ['', this.customValidators.noInvalidCacheCharacters()],
      EncounterDRG: [this.emptyDictEntry],
    });
  }
  private AvoidableDeniedDays(data?) {
    return this.fb.group({
      isNew: [false],
      FieldID: [''],
      AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
      AvoidableDeniedDays: ['', this.customValidators.noInvalidCacheCharacters()],
      CaseIDNo: ['', this.customValidators.noInvalidCacheCharacters()],
      DateAppealClosed: ['', this.customValidators.dateSyntaxValidator()],
      DateAppealDue: ['', this.customValidators.dateSyntaxValidator()],
      DateOfADDaysBegin: ['', this.customValidators.dateSyntaxValidator()],
      DateOfADDaysEnd: ['', this.customValidators.dateSyntaxValidator()],
      DateOfDenial: ['', this.customValidators.dateSyntaxValidator()],
      DaysRecovered: ['', this.customValidators.integer()],
      DetailsNotes: ['', this.customValidators.noInvalidCacheCharacters()],
      DollarsAvoidableDenied: ['', this.customValidators.currency()],
      DollarsRecovered: ['', this.customValidators.currency()],
      InsuranceNo: ['', [this.customValidators.noInvalidCacheCharacters()]],
      EnteredBy: [this.emptyDictEntry],
      Location: [this.emptyDictEntry],
      MinimalNavigatorData: ['', this.customValidators.noInvalidCacheCharacters()],
      PayerADDays: [this.emptyDictEntry, [this.customValidators.dictionaryRequiredValidator(), Validators.required]],
      TotalDepartmentDays: ['', this.customValidators.integer()],
      TotalPhysicianDays: ['', this.customValidators.integer()],
      TypeOfDaysAD: [this.emptyDictEntry],
      TypeOfDaysRecovered: [this.emptyDictEntry],
      TransferOK: [''],
      TransferWarningMessage: ['', this.customValidators.noInvalidCacheCharacters()],
      AppealHistory: data?.AppealHistory
        ? this.fb.array(data?.AppealHistory.map(() => this.appealHistory()))
        : this.fb.array([]),
      Appeals: data?.Appeals ? this.fb.array(data?.Appeals.map(() => this.appeals())) : this.fb.array([]),
      DepartmentAttribution: data?.DepartmentAttribution
        ? this.fb.array(data?.DepartmentAttribution.map(() => this.departmentAttribution()))
        : this.fb.array([]),
      NonAttributedCauses: data?.NonAttributedCauses
        ? this.fb.array(data?.NonAttributedCauses.map(() => this.nonAttributedCause()))
        : this.fb.array([]),
      PhysicianAttribution: data?.PhysicianAttribution
        ? this.fb.array(data?.PhysicianAttribution.map(() => this.physicianAttribution()))
        : this.fb.array([]),
      ShippingInformation: data?.ShippingInformation
        ? this.fb.array(data?.ShippingInformation.map(() => this.shippingInformation()))
        : this.fb.array([]),
      Files: data?.Files
        ? this.fb.array(data?.Files.map(() => this.createFileControl()))
        : this.fb.array([this.createFileControl()]),
    });
  }
  private appealHistory(data?): FormGroup {
    return this.fb.group({
      Comments: [data?.Comments || '', this.customValidators.noInvalidCacheCharacters()],
      DateOfAction: [data?.DateOfAction || '', this.customValidators.dateSyntaxValidator()],
    });
  }
  private appeals(data?): FormGroup {
    return this.fb.group({
      AppealStatus: [data?.AppealStatus || '', this.customValidators.noInvalidCacheCharacters()],
      DateOfAppeal: [data?.DateOfAppeal || '', this.customValidators.dateSyntaxValidator()],
      AppealEnteredBy: [data?.AppealEnteredBy || this.emptyDictEntry],
      AppealStatusComments: [data?.AppealStatusComments || '', this.customValidators.noInvalidCacheCharacters()],
    });
  }
  private departmentAttribution(data?): FormGroup {
    return this.fb.group({
      contextVisible: new FormControl(false),
      isNew: ['' || data?.isNew],
      customID: ['' || data?.customID],
      Department: [data?.Department || this.emptyDictEntry],
      DepartmentCause: [data?.DepartmentCause || this.emptyDictEntry],
      DepartmentDays: [data?.DepartmentDays || '', this.customValidators.integer()],
    });
  }
  private nonAttributedCause(data?): FormGroup {
    return this.fb.group({
      contextVisible: new FormControl(false),
      isNew: ['' || data?.isNew],
      customID: ['' || data?.customID],
      NonAttributedCause: [data?.NonAttributedCause || this.emptyDictEntry],
      NonAttributedCauseDays: [data?.NonAttributedCauseDays || '', this.customValidators.integer()],
    });
  }
  private physicianAttribution(data?): FormGroup {
    return this.fb.group({
      contextVisible: new FormControl(false),
      isNew: ['' || data?.isNew],
      customID: ['' || data?.customID],
      Physician: [data?.Physician || this.emptyDictEntry],
      PhysicianCause: [data?.PhysicianCause || this.emptyDictEntry],
      PhysicianDays: [data?.PhysicianDays || '', this.customValidators.integer()],
    });
  }
  private createFileControl(data?): FormGroup {
    return this.fb.group({
      File: this.fb.group({
        OID: [data?.File.OID || ''],
        Name: [data?.File.Name || '', this.customValidators.noInvalidCacheCharacters()],
        Code: [data?.File.Code || '', this.customValidators.noInvalidCacheCharacters()],
      }),
    });
  }
  private shippingInformation(data?) {
    return this.fb.group({
      Carrier: [data?.Carrier || this.emptyDictEntry],
      DateShipmentReceived: [data?.DateShipmentReceived || '', this.customValidators.dateSyntaxValidator()],
      DateShipmentSent: [data?.DateShipmentSent || '', this.customValidators.dateSyntaxValidator()],
      ShippedBy: [data?.ShippedBy || this.emptyDictEntry],
      ShippedTo: [data?.ShippedTo || '', this.customValidators.noInvalidCacheCharacters()],
      ShippingComments: [data?.ShippingComments || '', this.customValidators.noInvalidCacheCharacters()],
      TrackingNumber: [data?.TrackingNumber || '', this.customValidators.noInvalidCacheCharacters()],
    });
  }
  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.AvoidableDeniedDays);
  }

  private addNewEntry() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.subSink.sink = this.cmcasemanagement.getNewRow().subscribe((value: any) => {
      let data = { customID: value?.length, isNew: true };
      if (value?.pTableId === 'departmentTable') {
        let form = this.getAvoidableDeniedDaysByIndex(this.selectedRowIndex).get(
          'DepartmentAttribution'
        ) as UntypedFormArray;
        form.push(this.departmentAttribution(data));
      } else if (value?.pTableId === 'physicianTable') {
        let form = this.getAvoidableDeniedDaysByIndex(this.selectedRowIndex).get(
          'PhysicianAttribution'
        ) as UntypedFormArray;
        form.push(this.physicianAttribution(data));
      } else if (value?.pTableId === 'nonAttributedTable') {
        let form = this.getAvoidableDeniedDaysByIndex(this.selectedRowIndex).get(
          'NonAttributedCauses'
        ) as UntypedFormArray;
        form.push(this.nonAttributedCause(data));
      }
    });
  }

  private createAdditionalControls(data) {
    if (data?.length) {
      let departments = this.getAvoidableDeniedDaysByIndex(0)?.get('DepartmentAttribution') as UntypedFormArray;
      if (data[0]?.DepartmentAttribution?.length)
        data[0]?.DepartmentAttribution.map((cause) => departments.push(this.departmentAttribution(cause)));
      let physicians = this.getAvoidableDeniedDaysByIndex(0)?.get('PhysicianAttribution') as UntypedFormArray;
      if (data[0]?.PhysicianAttribution?.length)
        data[0]?.PhysicianAttribution.map((cause) => physicians.push(this.physicianAttribution(cause)));
      let nonAttributedCauses = this.getAvoidableDeniedDaysByIndex(0)?.get('NonAttributedCauses') as UntypedFormArray;
      if (data[0]?.NonAttributedCauses?.length)
        data[0]?.NonAttributedCauses.map((cause) => nonAttributedCauses.push(this.nonAttributedCause(cause)));
    }
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        PayerComments: HCMCertificationTabs.Comments,
      },
    };
  }

  public getDataToStore(): string | HCMAvoidableDeniedStorageEntity {
    this.updateModelFromForm();
    return {
      theData: this.theData,
      patient: this.patient,
      extScreenData: this.extScreenData,
      commentSidebarState: this.lastCommentStatus,
      accordionState: {
        userFieldsAccordion: this.isAccordionExpanded?.UserFieldsAccordion,
        symplrAccordionState: this.symplrAccordionState,
      },
    };
  }

  /** Get the various flags that indicate whether comments are secured */
  getSecureComments() {
    this.secureOverride = this.authenticationService?.hasFunctionOrWorklistFunctionSecurity(
      'ESCM',
      true,
      false,
      true,
      false
    );

    this.subSink.sink = this.coreService?.getSecureComment('HCMAVOIDABLEDENIEDDAYS.AVOIDABLEDAYSCOMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
      },
      error: (err) => console.log(err),
    });
  }

  protected assignDataFromStorage(storedData: HCMAvoidableDeniedStorageEntity) {
    this.subSink.sink = this.openItemsService?.pillCloseEvent?.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
    if (storedData) {
      this.theData = storedData.theData;
      this.extScreenData = storedData.extScreenData;
      this.patient = storedData.patient;
      this.sidebarEnabled = storedData?.commentSidebarState ?? false;
      this.isAccordionExpanded.UserFieldsAccordion = storedData?.accordionState?.userFieldsAccordion;
      this.symplrAccordionState = storedData?.accordionState?.symplrAccordionState;
    }
    this.addAdditionalControls();
    this.spinner?.hide();
  }

  protected loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMAvoidDenyDays(this.patientOID, this.encounterOID, this.isInquiryMode)
      .subscribe((response: HCMAvoidDeniedDaysExtendedScreenTuple) => {
        this.theData = response?.Data;
        this.extScreenData = response.ExtScreenData;
        this.addFieldIndex(this.theData?.AvoidableDeniedDays);
        this.createAdditionalControls(this.theData?.AvoidableDeniedDays);
        this.addAdditionalControls();
        this.selectedRow = this.getAvoidableDeniedDaysByIndex(0);
        this.assignFields(false);
        this.isNotEmptyForm = this.theData.hasOwnProperty('AvoidableDeniedDays') ? true : false;
      });
  }
  public addAdditionalControls() {
    for (let i = 1; i < this.theData?.AvoidableDeniedDays?.length; i++) {
      (this.theForm?.get('AvoidableDeniedDays') as UntypedFormArray).push(
        this.AvoidableDeniedDays(this.theData?.AvoidableDeniedDays[i])
      );
    }
  }
  get avoidableDeniedDays(): UntypedFormArray {
    return this.theForm.get('AvoidableDeniedDays') as UntypedFormArray;
  }
  private getAvoidableDeniedDaysByIndex(index) {
    return this.avoidableDeniedDays.at(index) as UntypedFormGroup;
  }
  private addFieldIndex(AvoidableDeniedDays) {
    AvoidableDeniedDays?.forEach((item, index) => {
      item.FieldID = index;
      item.DepartmentAttribution?.forEach((department, departmentIndex) => {
        if (department.isNew !== true) department.isNew = false;
        department.customID = departmentIndex;
      });
      item.PhysicianAttribution?.forEach((physician, physicianIndex) => {
        if (physician.isNew !== true) physician.isNew = false;
        physician.customID = physicianIndex;
      });
      item.NonAttributedCauses?.forEach((nonAttributed, nonAttributedIndex) => {
        if (nonAttributed.isNew !== true) nonAttributed.isNew = false;
        nonAttributed.customID = nonAttributedIndex;
      });
    });
  }
  getSelectedRows(selectedRow) {
    this.selectedRowIndex = selectedRow?.value?.FieldID;
    this.selectedRow = selectedRow;
  }
  /** Save Form: Changes Status value to differentiate b/w Save&close and save&continue
   * @param saveAndClose - true or false
   */
  public saveForm(saveAndClose: boolean = false) {
    this.saveAndCloseStatus = saveAndClose;
    this.saveClicked = true;
    if (this.theForm.valid) {
      this.saveData();
    }
  }

  private saveData() {
    this.subSink.sink = this.hcmApiService
      ?.setHCMAvoidDenyDays({ Data: this.theData, ExtScreenData: this.extScreenData })
      .subscribe((response) => {
        if (response) {
          this.toastr?.success('Save Success!', 'Form Saved Successfully');
          if (this.saveAndCloseStatus) {
            this.afterSuccessfulSave();
          }
        }
      });
  }

  /**Accordion toggle Expand/Collapse Button */
  protected toggleExpandCollapseBtn(accordionName: string): void {
    this.isAccordionExpanded[accordionName] = !this.isAccordionExpanded[accordionName];
  }

  // Method to handle alloy accordion expansion
  public expandAccordion(event: CustomEvent): void {
    if (!this.symplrAccordionState.includes(event?.detail)) {
      this.symplrAccordionState.push(event?.detail);
    }
  }

  // Method to handle accordion collapse
  public collapseAccordion(event: CustomEvent): void {
    this.symplrAccordionState = this.symplrAccordionState.filter((num) => num !== event?.detail);
  }

  toggleCommentSidebar() {
    this.sidebarCommentService.setCommentSidebarStatus(!this.sidebarEnabled);
  }

  private showFieldMandatoryWarning(formCtrlName) {
    const modalOptions = Utilities?.getModalOptions<MessageComponent>(
      {
        message: `${warningMessages?.concurrentReviewMandatoryWarningPart1} ${formCtrlName} ${warningMessages?.concurrentReviewMandatoryWarningPart2} `,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );

    this.saveWarningRef = this.modalService?.show(MessageComponent, modalOptions);
  }

  public registerForSidebarComments() {
    this.subSink.sink = this.sidebarCommentService
      .getCommentSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
          if (this.sidebarEnabled) {
            this.sidebarCommentService.setCommentDetails({
              showTemplateSelection: true,
              isSecure: this.secureComments,
              commentsData: this.theForm?.get('AvoidableDaysComments')?.value,
              overrideSecure: this.secureOverride,
              id: 'avoidableSidebarComment',
              inSidebar: true,
              showNewCommentLabel: true,
              isInquiryMode: this.isInquiryMode,
            });
          }
        })
      )
      .subscribe();

    this.subSink.sink = this.sidebarCommentService
      ?.getCommentDetails()
      ?.pipe(filter((commentsData: CommentsObj | string) => typeof commentsData === 'string'))
      .subscribe((commentsData: string) => {
        this.theForm?.get('AvoidableDaysComments')?.patchValue(commentsData);
        this.theForm?.updateValueAndValidity();
      });
  }

  private rewriteURL() {
    const currentUrlTree = this.router?.parseUrl(this.router.url);
    const segments = currentUrlTree?.root?.children?.primary?.segments;

    segments[segments.length - 1].path = this.episodeOID?.toString();
    let componentKey = this.functionCode + '|' + this.patientOID + '|' + this.encounterOID + '|' + this.episodeOID;
    this.updateMyFooter({ componentKey });
    const newUrl = this.router?.serializeUrl(currentUrlTree);
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].route = newUrl;
    this.openItemsService.cmItemList.OpenItems[this.footerItemIndex].componentKey = componentKey;
    this.location.go(newUrl);
  }

  private closeOption() {
    const modalOptions = Utilities?.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Would you like to save your changes before closing this page?',
        icon: MessageIcon?.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType?.tertiary, action: MessageAction?.close },
          {
            text: 'Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType?.secondary,
            action: MessageAction?.save,
          },
          { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType?.primary, action: MessageAction?.save },
        ],
      },
      'message-dialog'
    );
    modalOptions.ignoreBackdropClick = true;
    this.saveWarningRef = this.modalService?.show(MessageComponent, modalOptions);
    this.cancelSubscription = this.modalService?.onHide?.subscribe(() => {
      // Hide if saveWarningRef is still open.

      if (this.cancelSubscription) {
        this.cancelSubscription?.unsubscribe();
      }
      if (this.saveWarningRef?.content?.formsaved) {
        if (this.saveWarningRef?.content?.value === 'Save') {
          // User selected "Save" in modal
          const tooltipDelayPattern = of(true)?.pipe(
            delay(10),
            tap(() => {
              this.saveForm();
            })
          );
          let tooltipDelaySubscription = tooltipDelayPattern?.subscribe(() => {
            tooltipDelaySubscription?.unsubscribe();
          });
        } else {
          this.loadTheData();
          this.rewriteURL();
        }
      } else {
        this.spinner?.hide();
        this.closeEvent = null;
      }
    });
  }

  /** Adds new Avoidable/Denied Days array entry */
  public addNewAvoidableDeniableEntries(event: number) {
    const formArray = this.avoidableDeniedDays;
    formArray.push(this.AvoidableDeniedDays());
    const Formlength = formArray.length - 1;
    const newForm = this.getAvoidableDeniedDaysByIndex(Formlength);
    newForm.get('FieldID').setValue(Formlength);
    newForm.get('isNew').setValue(true);
    this.getSelectedRows(newForm);
  }

  /** attachFiles */
  public AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Avoidable/Denied Days', this.modalService, []);
  }

  public getTotalAvoidableDeniableDays(data, index?): number {
    let sum = 0;
    if (data?.value?.AvoidableDeniedDays[index]) {
      for (const entryDay of data.value.AvoidableDeniedDays[index]) {
        const entryDays = parseInt(entryDay.AvoidableDeniedDays);
        sum = this.checkIsNaN(sum, entryDays);
      }
    } else if (Array.isArray(data)) {
      //data coming from avoidable entry tab
      for (const avoidableDenied of data) {
        const entryDays = parseInt(avoidableDenied.get('AvoidableDeniedDays').value);
        sum = this.checkIsNaN(sum, entryDays);
      }
    }
    return sum;
  }

  checkIsNaN(sum: number, entryDays): number {
    if (!isNaN(entryDays)) {
      sum += entryDays;
    }
    return sum;
  }
}

export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
