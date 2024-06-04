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
import { FormBuilder, FormGroup, UntypedFormArray, Validators } from '@angular/forms';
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
import { warningMessages } from 'src/cm-core/classes/constant';
import { HCMCertificationStorageEntity, HCMCertificationTabs } from 'src/cm-model/case-management';
import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { CertificationsTabComponent } from './certifications-tab/certifications-tab.component';
import { PayerDetailsTabComponent } from './payer-details-tab/payer-details-tab.component';

@Component({
  selector: 'cm-app-certification',
  standalone: true,
  imports: [
    CommonModule,
    NgxSpinnerModule,
    CmCoreModule,
    FooterComponent,
    HeaderComponent,
    CertificationsTabComponent,
    PayerDetailsTabComponent,
    UpperCasePipe,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './certification.component.html',
  styleUrl: './certification.component.scss',
})
export class CertificationComponent
  extends ModuleComponent<EncounterPayer, HCMCertificationStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  /** Container for the episode user fields form */
  public extScreenData: UserFormForm = {};

  public isAccordionExpanded = {
    UserFieldsAccordion: false,
  };
   /* Switch Payer menu header and icon*/
   items = [
    {
      key: '1',
      text: 'Switch payer',
      icon: 'si-user-circle',
    },
  ];
  public isTabDevice: boolean;
  public sidebarEnabled: boolean = false;
  public saveClicked: boolean = false;
  public symplrAccordionState: number[] = [];
  public lockId?: number;
  public saveBtnDisabledStatus: boolean;
  private saveAndCloseStatus: boolean = false;

  lastCommentStatus: boolean = false;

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
    private location: Location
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
      CMFunctionsTree.Certification,
      helpService
    );

    this.formName = 'Certification';
    this.isTabDevice = isIOSDevice();
  }

  public ngOnInit() {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.beforeOnInit();
    this.getSecureComments();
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
      Certification: this.fb.array(
        [
          this.fb.group({
            CertificationHistory: this.fb.array([
              this.fb.group({
                AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
                CertDays: ['', this.customValidators.noInvalidCacheCharacters()],
                CertificationHistoryComments: ['', this.customValidators.noInvalidCacheCharacters()],
                Company: ['', this.customValidators.noInvalidCacheCharacters()],
                DateOfCertBegin: ['', this.customValidators.dateSyntaxValidator()],
                DateOfCertEnd: ['', this.customValidators.dateSyntaxValidator()],
                DateSubmitted: ['', this.customValidators.dateSyntaxValidator()],
                Fax: ['', this.customValidators.noInvalidCacheCharacters()],
                Phone: ['', this.customValidators.noInvalidCacheCharacters()],
                ReferenceNo: ['', this.customValidators.noInvalidCacheCharacters()],
                Service: [this.emptyDictEntry],
                Status: [this.emptyDictEntry],
                SubmitTo: ['', this.customValidators.noInvalidCacheCharacters()],
                SubmittedBy: [this.emptyDictEntry],
                Time: ['', this.customValidators.noInvalidCacheCharacters()],
                TypeOfDaysCertified: [this.emptyDictEntry],
                UnitsAuthorized: ['', this.customValidators.noInvalidCacheCharacters()],
                UnitsRemaining: ['', this.customValidators.noInvalidCacheCharacters()],
                UnitsUsed: ['', this.customValidators.noInvalidCacheCharacters()],
              }),
            ]),
            AuthorizationNo: ['', this.customValidators.noInvalidCacheCharacters()],
            CertificationRequired: [''],
            CoverageOption: [this.emptyDictEntry],
            DateOfProcessing: ['', this.customValidators.dateSyntaxValidator()],
            DateOfServiceBegin: ['', this.customValidators.dateSyntaxValidator()],
            DateOfServiceEnd: ['', this.customValidators.dateSyntaxValidator()],
            GroupID: ['', this.customValidators.noInvalidCacheCharacters()],
            Payer: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
            PayerComments: ['', this.customValidators.noInvalidCacheCharacters()],
            PayerStatus: [this.emptyDictEntry, this.customValidators.dictionaryRequiredValidator()],
            PolicyNo: ['', this.customValidators.noInvalidCacheCharacters()],
            ReimbursementType: [this.emptyDictEntry],
            RelationshipOfSubscriber: [this.emptyDictEntry],
            Subscriber: ['', this.customValidators.noInvalidCacheCharacters()],
            SubscriberSSN: ['', this.customValidators.noInvalidCacheCharacters()],
            HiddenSSN: ['', this.customValidators.noInvalidCacheCharacters()],
            //Files: Array<FileDictTerm>;
          }),
        ],
        [this.customValidators.noDuplicateValidator('Payer')]
      ),
      AuthNoPrincipalPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      AuthNoSecondaryPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      CertificationComments: ['', this.customValidators.noInvalidCacheCharacters()],
      EncounterOID: [''],
      PatientOID: [''],
      PayerPrincipal: [this.emptyDictEntry],
      PayerSecondary: [this.emptyDictEntry],
      PolicyNoPrincipalPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      PolicyNoSecondaryPayer: ['', this.customValidators.noInvalidCacheCharacters()],
      PrecertPrincipalPayer: [''],
      PrecertSecondaryPayer: [''],
    });
  }

  protected cleanUpForm(): void {
    this.clearEmpty(this.theData.Certification);
  }

  protected getTabReferences(): { ByField; ByTab? } {
    return {
      ByField: {
        PayerStatus: HCMCertificationTabs.PayerDetails,
        PayerComments: HCMCertificationTabs.Comments,
      },
    };
  }

  public getDataToStore(): string | HCMCertificationStorageEntity {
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

    this.subSink.sink = this.coreService?.getSecureComment('ENCOUNTERPAYER.CERTIFICATIONCOMMENTS').subscribe({
      next: (response) => {
        this.secureComments = response?.Secured;
      },
      error: (err) => console.log(err),
    });
  }

  protected assignDataFromStorage(storedData: HCMCertificationStorageEntity) {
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
    this.spinner?.hide();
  }

  protected onAssignedField(fromStorage?: boolean): void {
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }
    super.onAssignedField(fromStorage);
  }

  /** Adds records to a form group for "grid" controls. As many as records in data + 1 (for new row) */
  protected assignArrayTemplate(propertyName: string, propertyTemplate, nestedTemplate = false): void {
    if (this.theData?.Certification) {
      if (!this.theData?.Certification[0][propertyName]) {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
        this.theData[propertyName as string] = [];
      }

      const formArray = this.theForm.get(propertyName) as UntypedFormArray;
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
      for (let i = 0; i < this.theData.Certification[0][propertyName as string]?.length; i++) {
        if (nestedTemplate) {
          //for nested template the 2nd level array template is pass by refrence, thus clone object is used
          formArray.push(this.fb.group(_cloneDeep(propertyTemplate)));
        } else {
          formArray.push(this.fb.group(propertyTemplate));
        }
      }
    }
  }

  protected loadTheData() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMCert(this.patientOID, this.encounterOID, this.isInquiryMode)
      .subscribe((response: EncounterPayerExtendedScreenTuple) => {
        this.theData = response?.Data;
        this.extScreenData = response.ExtScreenData;
        this.assignFields(false);
      });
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
      ?.setHCMCert({ Data: this.theData, ExtScreenData: this.extScreenData })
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
              commentsData: this.theForm?.get('PayerComments')?.value,
              overrideSecure: this.secureOverride,
              id: 'certificationSidebarComment',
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
        this.theForm?.get('PayerComments')?.patchValue(commentsData);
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
}

export class AppRouteReuseStrategy extends BaseRouteReuseStrategy {
  public shouldReuseRoute(future: ActivatedRouteSnapshot, curr: ActivatedRouteSnapshot): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return future.routeConfig === curr.routeConfig || future.data.reuseComponent;
  }
}
