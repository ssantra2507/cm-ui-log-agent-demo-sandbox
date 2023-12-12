import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  AfterViewInit,
  ViewChild,
  ElementRef,
  Renderer2,
} from '@angular/core';
import { delay, of } from 'rxjs';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { FocusCriteriaDefn, MidasFunctions, AccessLogAction } from 'projects/cm-midas-api';
import { Subscription } from 'rxjs/internal/Subscription';
import { constantRDE, placeHolderText, quickMenu, constantFocusDefinition } from 'src/cm-core/classes/constant';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities, isIOSDevice } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  FormDefinitionStorageEntity,
  RDETabs,
  UFDTabs,
  FDTabs,
  RDEFormTypeWithMandatory,
  FocusFormDefinitionTabs,
  UFFormDefinitionTabs,
  RDEFormDefinitionTabs,
  GetFocusFormDefinition,
  GetUFFormDefinition,
  GetRDEFormDefinition,
} from 'src/cm-model/form-definition';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import {
  AccessLogService,
  AuthenticationService,
  closePillEventData,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { ISymplrBreadCrumb } from 'src/cm-model/breadCrumb.model';
import { RdeService } from 'src/cm-services/core/rde.service';
import { CareManagementFunctions } from 'src/cm-model/classes/care-management-functions';
import { FieldsTabComponent } from '../fields-tab/fields-tab.component';
import { QualifyingCreteriaModalComponent } from '../qualifying-creteria-modal/qualifying-creteria-modal.component';

@Component({
  selector: 'cm-app-formdefinition',
  templateUrl: './form-definition.component.html',
  styleUrls: ['./form-definition.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormDefinitionComponent
  extends ModuleComponent<FocusCriteriaDefn, FormDefinitionStorageEntity>
  implements OnInit, AfterViewInit
{
  /** variable holds list of focus definition type */
  public fdList: Array<[]>;
  /** rdeForm is the form group for remote data entry */
  /**Name : for storing formName */
  public name: string;
  /** Focus Entry Form */
  public theForm = this.getDefaultFormDefinition();
  /** submitForm Subscription */
  private submitFormSubscription: Subscription;
  /** cancelForm Subscription */
  private cancelFormSubscription: Subscription;
  //FormOID - form OID */
  public formOID: number = 0;
  /**   constantRDE  for constants */
  constantRDE = constantRDE;
  placeHolderText = placeHolderText;
  constantFocusDefinition = constantFocusDefinition;
  /**   Tabs for UFD */
  public tabsUFD: string[] = Object.keys(UFDTabs).filter((x) => isNaN(Number(x)));
  /**   Tabs for FD */
  public tabsFD: string[] = Object.keys(FDTabs).filter((x) => isNaN(Number(x)));
  /**   Tabs for UFD */
  public tabsRDE: string[] = Object.keys(RDETabs).filter((x) => isNaN(Number(x)));
  //public formtab: ISymplContextualMenuItem[] = [];
  /** isEdit to check the for is edit mode or create mode */
  public isEdit: boolean;
  /** isEditBInfo to check the for is edit mode or create mode */
  public isEditBInfo: boolean = false;
  public fieldsTabData;
  public rdesaveOptionsData: {};
  public formsTabData: {};
  /**type will find the form type eg: encounter,patient */
  public deftype: string;
  /**type will find the form type eg: encounter,patient */
  public type: string;
  public rulesTabData;
  /** isEsd is used to check form type is user definition */
  public isEsd: boolean = false;
  public isRDE: boolean = false;
  public isFD: boolean = false;
  public draft: boolean = true;
  public authentication: boolean = false;
  public displayDeactivatedItems: boolean = false;
  public preview: boolean = false;
  public qualifyingCriteria: string = '';
  public formTitle: string;
  public closeBtnLabel: string = 'Close';
  protected breadCrumbValues: ISymplrBreadCrumb[];
  public isTabDevice: boolean = false;
  focusRestrictionValue: string;
  userSelectedValue: string;
  userSelectedFocusDefTypeValue: string;
  items: ISymplContextualMenuItem[];
  contextVisible: boolean = false;
  public fieldsTab: FieldsTabComponent;
  public disabledAddabove: boolean = true;
  screenMode: string = 'default';
  public isTabPanelMaximize: boolean = true;
  public isViewPanelMaximize: boolean = true;
  public isUserFieldDefinition = false;
  public isDuplicateName: boolean = false;
  public isExistingFormName: boolean = false;
  public DuplicateErrorMessage: string;
  public NotDuplicateFormName: string;
  containerClass: string;
  fieldClass: string;
  scrollbarRDE: string;
  cmFunctions;
  maxcount: number = 35;
  @ViewChild('headerheight', { static: true }) myElementRef: ElementRef;
  @ViewChild(FieldsTabComponent) fieldsTabComponent: FieldsTabComponent;
  entryCode: MidasFunctions;
  inquiryCode: MidasFunctions;
  public formnamelocal: string = '';
  /** Constructor for current instance.
   * @param authenticationService is the authentication service
   * @param patientService is the patient service
   * @param fb is the form builder
   * @param router is the Router
   * @param route is the activated route
   * @param toastr is the service that provides toastr popup alerts
   * @param modalService is the service that manages modal windows
   * @param openItemsService is the Open Items service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param lockingService is the locking service - required for inheritance purposes only
   * @param cd is the change detector reference - required for inheritance purposes only
   * @param coreService is the Core Service
   * @param accesslogService is the accesslog service used for audit logs
   * @param spinner is the service that provides the ngx spinner used to indicate loading to the user
   * @param focusService is the service that provides focus related http calls and operations
   * @param helpService is the instance of Help Service.
   * @param rulesService is the instance of the rules service
   * @param fieldRulesService is the instance of FieldRulesService
   * @param utils is the common utility class
   */
  public tabPanelContentValue: string;
  public viewPanelContentValue: string;
  constructor(
    protected authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected fb: FormBuilder,
    protected router: Router,
    protected route: ActivatedRoute,
    protected toastr: ToastrService,
    protected modalService: BsModalService,
    protected openItemsService: OpenitemsService,
    protected customValidators: CMValidators,
    protected lockingService: LockingService,
    protected cd: ChangeDetectorRef,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    protected spinner: NgxSpinnerService,
    protected rulesService: RulesService,
    protected fieldRulesService: FieldRulesService,
    public utils: Utilities,
    protected loaderService: LoaderService,
    private storageService: SessionStorageService,
    public formDefinitionService: FormDefinitionService,
    private openService: OpenitemsService,
    private focusResInnerRef: BsModalRef,
    public rdeService: RdeService,
    public renderer: Renderer2,
    public elementRef: ElementRef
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
      null,
      spinner
    );
    this.isTabDevice = isIOSDevice();
    this.cmFunctions = new CareManagementFunctions();
  }
  public favourite: Subscription;

  ngOnInit(): void {
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.rulesService.setValidationDisplayStatus(false);
    this.formDefinitionService?.resetFormDefinitiontype();
    this.initializePageTracking({
      FunctionCode: this.route.snapshot.paramMap.get('FunctionCode'),
      EncounterOID: this.route.snapshot.paramMap.get('EncounterOID'),
      PatientOID: this.route.snapshot.paramMap.get('PatientOID'),
      FormOID: this.route.snapshot.paramMap.get('FormOID'),
      EpisodeOID: this.route.snapshot.paramMap.get('EpisodeOID'),
    });
    this.screenMode = this.isTabDevice ? 'iPadDefault' : 'default';
    if (this.isTabDevice) {
      this.tabPanelContentValue = 'Preview';
      this.viewPanelContentValue = 'Fields';
    } else {
      this.tabPanelContentValue = 'Expand';
      this.viewPanelContentValue = 'Expand';
    }
    this.openService.getStoreItem().subscribe((response) => {
      response.forEach((storeResponse) => {
        let componentSplitVlaue = storeResponse.componentKey.split('|');
        if (
          componentSplitVlaue[0] === this.route.snapshot.paramMap.get('FunctionCode') &&
          componentSplitVlaue[3] === this.route.snapshot.paramMap.get('FormOID')
        ) {
          this.userSelectedValue = storeResponse.formName;
          this.userSelectedFocusDefTypeValue = storeResponse.focusDefType;
        }
      });
    });
    this.containerClass = this.isTabDevice ? 'container-height-Ipad' : 'container-height';
    this.fieldClass = this.isTabDevice ? 'field-wrapper-ipad' : 'field-wrapper';
    this.scrollbarRDE = this.isTabDevice ? 'textarea-overflow-Ipad' : 'textarea-overflow';
    this.toggleFieldWrapperClass(this.fieldClass);
    if (this.isRDE) {
      this.getUserFormRDEMandatoryFields();
    }
    this.favourite = this.formDefinitionService.FavouriteClass$.subscribe(() => {
      this.ToggleFormClass(0);
    });
    this.maxcount =
      this.functionCode === MidasFunctions.ESD || this.functionCode === ('ESDI' as MidasFunctions) ? 100 : 35;
    const vh = this.elementRef?.nativeElement?.ownerDocument?.body?.scrollHeight * 0.01;
    this.elementRef?.nativeElement?.style?.setProperty('--vh', `${vh}px`);
    this.checkOrientation();
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    this.setBreadCrumbValues();
    this.assignFormValue();
    this.subSink.sink = this.router.events.subscribe((event) => {
      this.getFormDetails(event);
    });
    this.items = [
      { text: 'Add to top', key: 'AddTop', disabled: false },
      { text: 'Add to bottom', key: 'AddBottom', disabled: false },
      { text: 'Add above selected', key: 'AddSelected', disabled: this.disabledAddabove },
    ];
    if (this.functionCode === MidasFunctions.FD || this.functionCode === MidasFunctions.FDI) {
      this.isFD = true;
      this.formDefinitionService.disableAddaboveFD$.subscribe((value: boolean) => {
        this.disabledAddabove = value;
        this.items[2] = { text: 'Add above selected', key: 'AddSelected', disabled: value };
      });
    } else if (this.functionCode === MidasFunctions.ESD || this.functionCode === ('ESDI' as MidasFunctions)) {
      this.isEsd = true;
      this.formDefinitionService.disableAddaboveESD$.subscribe((value: boolean) => {
        this.disabledAddabove = value;
        this.items[2] = { text: 'Add above selected', key: 'AddSelected', disabled: value };
      });
    } else if (
      this.functionCode === MidasFunctions.RDEDR ||
      this.functionCode === MidasFunctions.RDEEHE ||
      this.functionCode === MidasFunctions.RDEDP
    ) {
      this.formDefinitionService.disableAddaboveRDE$.subscribe((value: boolean) => {
        this.disabledAddabove = value;
        this.items[2] = { text: 'Add above selected', key: 'AddSelected', disabled: value };
      });
    }
    //setting Add above selected disabled when we switch Tabs or load the page first time as selection gets removed.
    this.items[2] = { text: 'Add above selected', key: 'AddSelected', disabled: true };
    this.ToggleFormClass(true);
  }
  /** Adding list of definition types to a variable to select */
  public getDefinitionType(): void {
    const FDOptions = new Array();
    const updatedDefType = this.formDefinitionService?.getFormDefinitionType(this.functionCode, this.theData);
    if (updatedDefType) {
      this.deftype = updatedDefType;
    }
    if (this.deftype) {
      FDOptions.push({ FocusDefnType: this.deftype, type: this.deftype });
    }
    this.fdList = [...FDOptions];
  }
  /** Setting Bread Crumb Values  */
  setBreadCrumbValues() {
    this.breadCrumbValues = [
      {
        text: this.getDefinitionName(this.route?.snapshot?.paramMap?.get('FunctionCode')),
        key: decodeURI(this.router.url),
      },
      {
        text: this.userSelectedValue,
        key: '',
      },
    ];
  }
  /** for saving form details */

  /** accessLogAdd - adds an entry to the audit trails
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  public saveForm(): void {
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.invalidTabAndFields?.clear();
    if (this.theForm?.valid && !this.isLoading) {
      /**
       * Build Save form
       * Save and continue/Close Logic
       */
      /** Build data for save method */
      if (this.isDuplicateName) {
        return;
      }
      this.theData = {
        OID: this.formOID,
        Name: this.theForm?.getRawValue()?.name,
        Criteria: this.theForm?.getRawValue()?.fieldsTab,
        QualifyingCriteria: this.theForm?.getRawValue()?.qualifyingTab?.qualifyingCriteria,
      };
      this.afterSuccessfulSave();
      this.AccessLogSaved = true;
    } else {
      const SelectedForm = this.isRDE
        ? RDEFormDefinitionTabs
        : this.functionCode === MidasFunctions.ESD
        ? UFFormDefinitionTabs
        : this.functionCode === MidasFunctions.FD
        ? FocusFormDefinitionTabs
        : null;
      this.processInvalidSave(SelectedForm);
    }
  }
  onFormNameChange() {
    this.isDuplicateName = false;
    this.DuplicateErrorMessage = '';
    this.isExistingFormName = true;
    if (this.theForm?.value?.name?.includes('@')) {
      this.maxcount = 36;
    } else {
      this.maxcount = 35;
    }
  }
  ValidateFormName() {
    if (this.theForm?.value?.name !== '' && this.NotDuplicateFormName !== this.theForm.value?.name) {
      this.subSink.sink = this.formDefinitionService
        ?.isRdeFormExist(this.theForm?.value?.name)
        .subscribe((response) => {
          if (response?.IsDuplicate && this.isExistingFormName) {
            this.isDuplicateName = true;
            const InputField = this.elementRef?.nativeElement?.querySelector(`#formname input`);
            if (InputField !== null) this.renderer?.selectRootElement(InputField)?.focus();

            if (this.functionCode === MidasFunctions.FD || this.functionCode === MidasFunctions.FDI) {
              this.DuplicateErrorMessage =
                this.theForm?.value?.name + ' ' + this.constantFocusDefinition?.duplicateFocusDefinitionEntryMsg;
            } else {
              this.DuplicateErrorMessage = this.theForm?.value?.name + ' ' + this.constantRDE?.DuplicateMessage;
            }
          } else {
            this.isDuplicateName = false;
          }
        });
    }
  }

  /** get form value from backend  */
  public getFormValue(FormOID): void {
    this.spinner?.show();
    const storedData = this.getStoredData();
    if (!storedData) {
      this.subSink.sink = this.formDefinitionService.getRdeUserFormData(FormOID).subscribe(
        (response: FocusCriteriaDefn) => {
          if (response) {
            this.fieldsTabData = storedData
              ? JSON.parse(JSON.stringify(storedData?.fielDataTable))
              : response?.Criteria;
            if (
              (this.functionCode === MidasFunctions.FD || this.functionCode === MidasFunctions.FDI) &&
              !response.Type
            ) {
              this.deftype = this.userSelectedFocusDefTypeValue;
            } else if (this.functionCode === MidasFunctions.FD || this.functionCode === MidasFunctions.FDI) {
              this.deftype = response.Type;
            } else {
              this.deftype = this.formDefinitionService?.getFormDefinitionType(this.functionCode, response);
            }
            this.theForm.get('focusDefnType').setValue(this.deftype);

            this.type = response.Type;
            if (this.functionCode === MidasFunctions.ESD || this.functionCode === ('ESDI' as MidasFunctions)) {
              this.isUserFieldDefinition = true;
            }
            this.rulesTabData = response.Rules;
            if (this.userSelectedValue === response.Name) {
              this.theForm.get('name').setValue(response.Name);
              this.name = response.Name;
              this.formnamelocal = response.Name;
            } else {
              this.theForm.get('name').setValue(this.userSelectedValue);
              this.name = this.userSelectedValue;
            }
            if (!storedData) {
              this.theData = response;
              this.qualifyingCriteria = response?.QualifyingCriteria?.trimEnd();
              this.rdesaveOptionsData = {
                RDESaveLinkUrl: response?.RDESaveLinkUrl,
                RDESaveLinkLabel: response?.RDESaveLinkLabel,
                RDESaveButtonDisplay: response?.RDESaveButtonDisplay,
                RDESaveText: response?.RDESaveText?.trimEnd(),
                RDESaveLinkPtName: response?.RDESaveLinkPtName,
              };
              /**Form Tab Related Data */
              this.formsTabData = {
                FocusRestriction: response.FocusRestriction,
                PromptColumnWidth: response.PromptColumnWidth,
                AllowLoadFromLastEntry: response.AllowLoadFromLastEntry,
              };
              this.displayDeactivatedItems = response?.DisplayDeactivatedItems;
              this.theForm.get('displayDeactivatedItems').setValue(this.displayDeactivatedItems);

              this.draft = response.Draft;
              this.theForm.get('draft').setValue(response.Draft);

              this.authentication = response.AuthenticationRequired;
              this.theForm.get('authentication').setValue(response.AuthenticationRequired);

              this.preview = response.Preview;
              this.theForm.get('preview').setValue(response.Preview);
            }
            if (this.isEdit) {
              this.assignFields(false);
            }
            this.spinner.hide();
          }
          this.NotDuplicateFormName = response.Name;
        },
        (err) => {
          this.spinner.hide();
          this.handleError(err, 'Something went wrong, please try after sometime.');
        }
      );
    } else {
      if (this.isEdit) {
        this.assignFields(false);
      }
      this.subSink.sink = of({})
        .pipe(
          delay(10) // Adjust the delay time as needed (in milliseconds)
        )
        .subscribe(() => {
          this.spinner?.hide();
        });
    }
  }

  toggleFieldWrapperClass(className) {
    this.formDefinitionService.updateClassNamefield(className);
  }
  togglePreviewClass(className) {
    this.formDefinitionService.updateClassNameprev(className);
  }
  txtareaQualifying = 'textarea-comment';

  public applyChange(): void {
    this.fieldsTabData = this.theForm?.getRawValue()?.fieldsTab;
    this.name = this.theForm?.getRawValue()?.name;
    this.openService.userSelectedValue = this.theForm?.getRawValue()?.name;
    if (this.userSelectedValue && this.theForm?.getRawValue()?.name !== this.userSelectedValue) {
      this.openItemsService.setItemFormName(this.footerItemIndex, this.theForm?.getRawValue()?.name);
      this.userSelectedValue = this.theForm?.getRawValue()?.name;
    }
    /**Reset edit status when user click Apply Button */
    this.fieldsTabData.forEach((data) => {
      data.Edited = false;
    });
    this.draft = this.theForm?.getRawValue()?.draft;
    this.theForm.get('draft').setValue(this.draft);

    this.authentication = this.theForm?.getRawValue()?.authentication;
    this.theForm.get('authentication').setValue(this.authentication);

    this.displayDeactivatedItems = this.theForm?.getRawValue()?.displayDeactivatedItems;
    this.theForm.get('displayDeactivatedItems').setValue(this.displayDeactivatedItems);

    this.preview = this.theForm?.getRawValue()?.preview;
    this.theForm.get('preview').setValue(this.preview);

    if (this.theForm?.getRawValue()?.name !== '') {
      this.subSink.sink = this.formDefinitionService
        ?.isRdeFormExist(this.theForm?.getRawValue()?.name)
        .subscribe((response) => {
          if (
            response?.IsDuplicate &&
            this.isExistingFormName &&
            this.NotDuplicateFormName !== this.theForm?.getRawValue()?.name
          ) {
            this.isEditBInfo = true;
            this.txtareaQualifying = 'textarea-comment-small';
            this.containerClass = this.isTabDevice ? 'container-height-Ipad-small' : 'container-height-small';
            this.scrollbarRDE = this.isTabDevice ? 'textarea-overflow-small-Ipad' : 'textarea-overflow-small';
            this.fieldClass = this.isTabDevice ? 'field-wrapper-small-ipad' : 'field-wrapper-small';
            this.togglePreviewClass('main-content-pt-header-expanded-without-patient-small');
          } else {
            this.isEditBInfo = false;
            this.fieldClass = this.isTabDevice ? 'field-wrapper-ipad' : 'field-wrapper';
            this.containerClass = this.isTabDevice ? 'container-height-Ipad' : 'container-height';
            this.txtareaQualifying = 'textarea-comment';
            this.togglePreviewClass('main-content-pt-header-expanded-without-patient');
            this.scrollbarRDE = this.isTabDevice ? 'textarea-overflow-Ipad' : 'textarea-overflow';
            this.ToggleFormClass(false);
          }
        });
    }
    this.setBreadCrumbValues();
    this.toggleFieldWrapperClass(this.fieldClass);
    this.ValidateFormName();
  }
  public enableEditBInfo(): void {
    this.getDataToStore();
    this.getDefinitionType();
    this.isEditBInfo = true;
    this.containerClass = this.isTabDevice ? 'container-height-Ipad-small' : 'container-height-small';
    this.txtareaQualifying = 'textarea-comment-small';
    this.scrollbarRDE = this.isTabDevice ? 'textarea-overflow-small-Ipad' : 'textarea-overflow-small';
    this.fieldClass = this.isTabDevice ? 'field-wrapper-small-ipad' : 'field-wrapper-small';
    this.toggleFieldWrapperClass(this.fieldClass);
    this.togglePreviewClass('main-content-pt-header-expanded-without-patient-small');
  }
  /** getFormDetails will check the url changes and call data */
  public getFormDetails(event?): void {
    if (event instanceof NavigationEnd) {
      this.assignFormValue();
    }
  }

  /** assignFormValue assign form value based on save and edit  */
  public assignFormValue(): void {
    if (this.name === undefined || this.name === '' || this.name !== this.userSelectedValue) {
      this.name = this.userSelectedValue;
    }
    if (!this.deftype) {
      this.deftype = this.userSelectedFocusDefTypeValue;
      this.formDefinitionService?.getFormDefinitionType(this.functionCode, '', this.userSelectedFocusDefTypeValue);
    }
    this.formOID = parseInt(this.route.snapshot.paramMap.get('FormOID'));
    if (this.formOID !== 0) {
      this.getFormValue(this.formOID);
      this.isEdit = true;
    } else {
      this.isEdit = false;
      /** theData may required to be changed for the new form once the save functionality is implemented. */
      this.theData = {
        OID: this.formOID,
        Name: this.theForm.value.name,
      };
    }
    this.theForm?.get('name')?.setValue(this.userSelectedValue);
  }

  /** getDefaultRDEForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  protected getDefaultFormDefinition(): FormGroup {
    return this.fb.group({
      name: new FormControl('', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.required],
      }),
      focusDefnType: new FormControl<string | null>(null),
      draft: new FormControl(true),
      authentication: new FormControl(false),
      displayDeactivatedItems: new FormControl(false),
      preview: new FormControl(false),
      completed: new FormControl(false),
      previewScreen: this.fb.group({
        reviewDate: ['', [this.customValidators.dateSyntaxValidator()]],
      }),
      fieldsTab: new FormArray([]),
      rdeSaveOptions: new FormGroup({}),
      qualifyingTab: this.fb.group({
        qualifyingCriteria: ['', [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)]],
      }),
      formTab: this.fb.group({
        PromptColumnWidth: new FormControl(120, [
          this.customValidators.noInvalidCacheCharacters(),
          this.customValidators.positiveNumeric(1, 999),
          Validators.required,
          Validators.min(1), // Only positive numbers allowed
          Validators.max(999), // Max length of 3 digits
        ]),
        AllowLoadFromLastEntry: new FormControl(false),
        FocusRestriction: new FormGroup({
          Code: new FormControl(''),
          Name: new FormControl(''),
          OID: new FormControl(''),
        }),
      }),
    });
  }

  get previewScreen() {
    return this.theForm.get('previewScreen') as FormGroup;
  }
  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @param parameters - JSON object of parameters from URL.
   */
  public initializePageTracking(parameters): void {
    const componentKey =
      parameters.FunctionCode +
      '|' +
      parameters.PatientOID +
      '|' +
      parameters.EncounterOID +
      '|' +
      parameters.FormOID +
      '|' +
      Number(this.episodeOID);

    const route = '/formdefinition/entry/' + componentKey.split('|').join('/');
    const pillParams = {
      Name: this.getDefinitionName(this.route?.snapshot?.paramMap?.get('FunctionCode')),

      Description: '',

      Route: route,

      componentKey,
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.functionCode = storedData?.functionCode;
        this.encounterOID = storedData?.encounterOID;
        this.patientOID = storedData?.patientOID;
        this.episodeOID = storedData?.episodeOID;
        this.AccessLogID = storedData?.accessLogID;
        this.formOID = storedData?.formOID;
        this.isDirty = storedData?.isDirty;
        this.userSelectedValue = storedData?.formName;
        this.fieldsTabData = storedData?.fielDataTable;
        this.rdesaveOptionsData = storedData?.rdeSaveOptions;
        this.qualifyingCriteria = storedData?.qualifyingCriteria;
        this.formsTabData = storedData?.forms;
        this.invalidTabAndFields = storedData?.invalidTabAndFields;
        this.displayDeactivatedItems = storedData?.displayDeactivatedItems;
        this.theForm?.get('displayDeactivatedItems')?.setValue(this.displayDeactivatedItems);
        this.theData = storedData?.theData;
        this.preview = storedData?.preview;
        this.theForm?.get('preview')?.setValue(this.preview);

        this.authentication = storedData?.authentication;
        this.theForm?.get('authentication')?.setValue(this.authentication);

        this.draft = storedData?.draft;
        this.theForm?.get('draft')?.setValue(this.draft);

        setTimeout(() => {
          if (this.theData) {
            this.finishLoading();
            this.assignFields(fromStorage);
          }
        }, 10); // JT 20200313 allow isLoading to propogate down.
      }
    } else {
      this.functionCode = parameters.FunctionCode;
      this.encounterOID = Number(parameters.EncounterOID);
      this.patientOID = Number(parameters.PatientOID);
      this.formOID = Number(parameters.FormOID);
      this.episodeOID = Number(parameters.EpisodeOID);
    }
    if (this.functionCode) {
      this.deftype = this.formDefinitionService?.getFormDefinitionType(this.functionCode, this.theData);
    }
    this.updateMyFooter({
      componentKey:
        this.functionCode +
        '|' +
        this.patientOID +
        '|' +
        this.encounterOID +
        '|' +
        this.formOID +
        '|' +
        this.episodeOID,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }

  private getUserFormRDEMandatoryFields() {
    this.rdeService.getRDEFOrmMandatoryFields(RDEFormTypeWithMandatory[this.functionCode]).subscribe();
  }

  /*
   * This method is used to return midas function code
   * @param functionCode : MidasFunctioncode
   * @returns Definition name based on midas function code
   */

  public getDefinitionName(functionCode: string): string {
    let definitionName = '';
    switch (functionCode) {
      case MidasFunctions.RDEDR:
      case 'RDEDRI': {
        this.isRDE = true;
        definitionName = constantRDE.riskRDE;
        this.formTitle = 'Risk Remote Data Entry Definition';
        this.setEntryInquiryCodes(MidasFunctions.RDEDR, 'RDEEHEI' as MidasFunctions);
        break;
      }
      case MidasFunctions.RDEEHE:
      case 'RDEEHEI': {
        this.isRDE = true;
        definitionName = constantRDE.employeeHealthRDE;
        this.formTitle = 'Employee Health Remote Data Entry Definition';
        this.setEntryInquiryCodes(MidasFunctions.RDEEHE, 'RDEEHEI' as MidasFunctions);
        break;
      }
      case MidasFunctions.RDEDP:
      case 'RDEDPI': {
        this.isRDE = true;
        definitionName = constantRDE.patrelRDE;
        this.formTitle = 'Pat Rel Remote Data Entry Definition';
        this.setEntryInquiryCodes(MidasFunctions.RDEDP, 'RDEDPI' as MidasFunctions);
        break;
      }
      case MidasFunctions.ESD:
      case 'ESDI': {
        definitionName = constantRDE.UserFieldDefinition;
        this.formTitle = 'User Fields Definition';
        this.setEntryInquiryCodes(MidasFunctions.ESD, 'ESDI' as MidasFunctions);
        break;
      }
      case MidasFunctions.FD:
      case MidasFunctions.FDI: {
        definitionName = constantRDE.FocusDefinition;
        this.formTitle = 'Focus Definition';
        this.setEntryInquiryCodes(MidasFunctions.FD, MidasFunctions.FDI);
        break;
      }
      default: {
        definitionName = '';
      }
    }
    return definitionName;
  }

  /** finishLoading closes the spinner and sets the loading boolean to false. */
  public finishLoading(): void {
    if (this.child) {
      this.subSink.sink = this.child.loaded.subscribe((loaded) => {
        // If the child is loaded, set the appropriate dirty status
        if (loaded) {
          // Set the dirty status of child form
          if (this.openItemsService.getItemProp(this.footerItemIndex, 'isDirty') as boolean) {
            this.child.theForm.markAsDirty();
          } else {
            this.child.theForm.markAsPristine();
          }
        }
        // Hide the spinner
      });
      this.spinner.hide();
    } else {
      this.spinner.hide();
    }
  }

  public getTitleText() {}

  protected getDataToStore(): FormDefinitionStorageEntity {
    this.updateModelFromForm();
    return {
      functionCode: this.functionCode,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      episodeOID: this.episodeOID,
      formOID: this.formOID,
      formName: this.name,
      accessLogID: this.AccessLogID,
      isDirty: this.theForm.dirty,
      fielDataTable: this.theForm?.getRawValue()?.fieldsTab,
      rdeSaveOptions: this.theForm?.getRawValue()?.rdeSaveOptions?.rdeSaveOptions,
      qualifyingCriteria: this.theForm?.getRawValue()?.qualifyingTab?.qualifyingCriteria,
      invalidTabAndFields: this.invalidTabAndFields,
      forms: this.theForm?.getRawValue()?.formTab,
      displayDeactivatedItems: this.displayDeactivatedItems,
      draft: this.draft,
      authentication: this.authentication,
      preview: this.preview,
      theData: this.theData,
    };
  }

  protected getTabReferences(): { ByField; ByTab? } {
    let tabsRef =
      this.functionCode === MidasFunctions.FD
        ? GetFocusFormDefinition().ByField
        : this.functionCode === MidasFunctions.ESD
        ? GetUFFormDefinition().ByField
        : this.isRDE
        ? GetRDEFormDefinition().ByField
        : null;
    return { ByField: tabsRef };
  }

  protected cleanUpForm(): void {}
  /**
   *
   * @param mode : accept screen mode value
   */
  public togglePanel(mode: string = 'default'): void {
    this.screenMode = mode;
    if (this.isTabDevice) {
      this.tabPanelContentValue = 'Preview';
      this.viewPanelContentValue = 'Fields';
    } else {
      this.tabPanelContentValue = mode === 'expandFeild' ? 'Collapse' : mode === 'iPadDefault' ? 'Preview' : 'Expand';
      this.viewPanelContentValue = mode === 'expandPreview' ? 'Collapse' : mode === 'iPadPreview' ? 'Fields' : 'Expand';
    }
  }

  public toggleMinMax(mode: string = 'default'): void {
    if (mode === 'Preview') {
      this.isTabPanelMaximize = true;
      this.isViewPanelMaximize = false;
    }
    if (mode === 'Feild') {
      this.isTabPanelMaximize = false;
      this.isViewPanelMaximize = true;
    }
  }

  public tabView(e, mode: string = 'iPadDefault') {
    e.stopPropagation();
    this.togglePanel(mode);
  }

  onbuttonMenuClick(menuItemKey: string): void {
    switch (menuItemKey) {
      case 'AddTop':
        this.formDefinitionService.triggerAddtopRow();
        return;
      case 'AddBottom':
        this.formDefinitionService.triggerAddbottomRow();
        return;
      case 'AddSelected':
        this.formDefinitionService.triggerAddaboveselectedRow();
        return;
    }
  }

  /**This function toggles class of form according to header height */
  ToggleFormClass(delayT) {
    let delaytime;
    delaytime = delayT ? (this.isTabDevice ? 2000 : 1200) : 0;
    of({})
      .pipe(
        delay(delaytime) // Adjust the delay time as needed (in milliseconds)
      )
      .subscribe(() => {
        const elementHeight = this.myElementRef?.nativeElement?.offsetHeight;
        if (elementHeight > 80 && this.isEditBInfo === false) {
          this.containerClass = this?.isTabDevice
            ? 'container-height-Ipad-header-small'
            : 'container-height-header-small';
          this.fieldClass = this?.isTabDevice ? 'field-wrapper-header-ipad' : 'field-wrapper-header-small';
          this.txtareaQualifying = 'textear-qualifying';
          this.scrollbarRDE = this?.isTabDevice ? 'rde-save-option-small-Ipad' : 'rde-save-option-small';
        } else if (elementHeight > 80 && this.isEditBInfo === true) {
          this.containerClass = this.isTabDevice ? 'container-height-Ipad-small' : 'container-height-small';
          this.fieldClass = this.isTabDevice ? 'field-wrapper-small-ipad' : 'field-wrapper-small';
        } else {
          this.containerClass = this.isTabDevice ? 'container-height-Ipad' : 'container-height';
          this.fieldClass = this.isTabDevice ? 'field-wrapper-ipad' : 'field-wrapper';
          this.txtareaQualifying = 'textarea-comment';
          this.scrollbarRDE = this.isTabDevice ? 'textarea-overflow-Ipad' : 'textarea-overflow';
        }
        this.toggleFieldWrapperClass(this?.fieldClass);
      });
  }

  /** onAssignedField sets the form field values from the data. */
  protected onAssignedField(fromStorage?: boolean): void {
    this.setInquiryMode(this.theData, this.inquiryCode, this.entryCode, this.theForm, this.formTitle + '- Read-Only');
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }
  }
  private setEntryInquiryCodes(EC: MidasFunctions, IC: MidasFunctions): void {
    this.entryCode = EC;
    this.inquiryCode = IC;
  }

  //** This function toggles class(if needed) when we change orientation of Ipad */
  public checkOrientation(): void {
    const orientationChange = () => {
      const vh = this.elementRef?.nativeElement?.ownerDocument?.body?.scrollHeight * 0.01;
      this.elementRef?.nativeElement?.style?.setProperty('--vh', `${vh}px`);
      this.ToggleFormClass(true);
    };
    window.addEventListener('resize', orientationChange);
  }
  setHeaderItems() {
    let endsWithAt: boolean = false;
    if (this.theForm?.value?.name?.includes('@')) {
      endsWithAt = true;
    }
    return this.formDefinitionService?.setHeaderItems(endsWithAt, this.formOID, this.functionCode);
  }

  onHeaderMenu(menuItemKey): void {
    switch (menuItemKey.detail) {
      case 'View qualifying criteria':
        //open model pop up
        this.openQCModal();
        break;
      case 'Activate form':
      case 'Deactivate form':
        this.enableEditBInfo();
        this.nameFieldValue(menuItemKey.detail);
        break;
    }
    return;
  }

  openQCModal() {
    const modalOptions = Utilities.getModalOptions<QualifyingCreteriaModalComponent>(
      {
        title: quickMenu.qcDisplay + this.name,
        FocusID: this.formOID,
      },
      'qualifying-criteria-modal modal-dialog-centered'
    );
    modalOptions.ignoreBackdropClick = false;
    this.focusResInnerRef = this.modalService.show(QualifyingCreteriaModalComponent, modalOptions);
  }

  nameFieldValue(selectedValue: string) {
    let fieldValue = this.theForm?.getRawValue()?.name;
    if (selectedValue === 'Deactivate form') {
      this.maxcount = 36;
      this.theForm?.patchValue({
        name: fieldValue + '@',
      });
    } else {
      this.maxcount = 35;
      this.theForm?.patchValue({
        name: fieldValue?.replaceAll('@', ''),
      });
    }
  }
}
