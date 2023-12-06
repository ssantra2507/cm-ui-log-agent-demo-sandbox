import { AccessLog, AccessLogAction, DictFilter, DictTerm, MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, NgModel, Validators, FormGroup, FormControl, FormBuilder } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { AuthenticationService, EncounterService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { constantRDE, constantFocusDefinition } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Navigation } from 'src/cm-core/classes/navigation';
import { Router } from '@angular/router';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FocusDefnType } from 'projects/cm-midas-api/model/focusDefnType';
import { take } from 'rxjs/operators';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/public-api';
import { Utilities } from '../../classes/utilities';

/**
 * Focus Lookup component represents the page that comes up from the top level menu and allows the user to search for
 * a focus study.  This will allow bringing up module forms.
 */
@Component({
  selector: 'cm-core-openremotedataentry',
  templateUrl: './openremotedataentry.component.html',
  styleUrls: ['./openremotedataentry.component.scss'],
})
/**
 * remotedataentrylookupComponent serves as the main class for the Remote Lookup Component.
 */
export class RemoteDataentryLookupComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /** viewChild for hiding tooltip for touch device manually*/
  @ViewChild('rdedAdd', { static: false }) public tooltip: TooltipDirective;
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;

  /** RDE lookup Entry Form */
  theForm = this.getDefaultRdeLookupForm();
  /** object containing message panel */
  messageRef: BsModalRef;
  /** the title of the form */
  title: string = '';
  closeFormRef: BsModalRef;
  /** User Remote Permissions */
  userRemotePermissions: string = '';
  /**  remoteDataName: Used to input parameter  */
  remoteDataName: string = '';
  /** nv - navigation Variable for navigating to other features */
  nv: Navigation;
  /**  Facility: Used as a search parameter  */
  remote: DictTerm = null;
  /** Boolean going to form */
  addRemoteDataEntryButton = false;
  /** Parameters to pass though navigation */
  navParams = {};
  cmFunction: CMFunction;
  /** filterparam - filter dictionary value based on risk  */
  filterparam: string = '';
  /** accessLog used for audit logs */
  accessLog: AccessLog = GetDefaultAccessLog();
  /** accessLogID returned by auditlog */
  accessLogID: number;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;
  public userFieldItems: UserFieldItem[] = [];

  functioncode: MidasFunctions;

  /** variable holds list of focus definition type */
  public fdList: Array<[]>;
  /** varaible holds either true or false to diable or enable the list of focus definition type select */
  disableFocusDefnTypeList: boolean = true;
  /** User Focus Permissions */
  userFocusPermissions: string = '';
  /** UI Function Code (CM Focus combines multiple database Function Codes in new UI) */
  uiFunctionCode: string;
  /** isInquiry Determines whether or not the loaded form is in inquiry mode */
  isInquiry = false;
  /** FocusType - A string indicating whether this is an encounter or patient focus selection */
  focusType = '';
  // holds either true or flase when cmfunction.FunctionCode == 'FD'
  functionCodeFocusDefinition: boolean = false;
  parentMessage: boolean = true;
  //holds the text of label(beside name/focus on ui)
  labelInfoToolTip: string = '';
  // holds the label name of text filed
  labelInfo: string = '';

  /** class constructor
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param toastr - Toaster Service
   * @param router - Router
   * @param modalService - Modal Service
   * @param helpService is the instance of Help Service
   * @param fb is the form builder
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param rdeDefinitionService service file for call api service
   * @param FormDefinitionService form definition service
   * @param AccessLogService access log service
   */
  constructor(
    public modalRef: BsModalRef,
    private toastr: ToastrService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    protected helpService: HelpService,
    protected fb: FormBuilder,
    private router: Router,
    protected customValidators: CMValidators,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    private storageService: SessionStorageService,
    private rdeDefinitionService: FormDefinitionService,
    private formDefinitionService: FormDefinitionService,
    private accessLogService: AccessLogService
  ) {
    super();
    this.nv = new Navigation(
      this.toastr,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
  }

  /** ngOnInit - initializes the form   */
  ngOnInit(): void {
    const user = this.authservice.getUser();
    /** dynamicValueChange - dynamicaly  change value based on lookup selection */
    this.dynamicValueChange(user);
    /* The below line of code is added to the userRemotePermissions which is a FilterParameter to the Remote
       Dictionary FocusCriteriaDefn_27.This will filter out the remote lookups by User Security permissions */
    this.userRemotePermissions = `${this.userRemotePermissions}^${user.OID}`;
  }
  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog, functionCode: MidasFunctions, theData?) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.EncounterOID = theData?.OID;
    accessLog.FunctionCode = functionCode;
    accessLog.FocusName = theData?.Name;
    this.accessLogService.addAuditLog(accessLog).subscribe(
      (response) => {
        this.accessLogID = response;
      },
      (err) => console.log(err)
    );
  }

  /** here we are using common rdelookup component so, based on funtion code assigning title and filterparam
   *  title - title of the form
   * filterparam - filter dictionary value based on risk
   */
  public dynamicValueChange(user): void {
    switch (this.cmFunction?.FunctionCode) {
      case MidasFunctions.RDEDR: {
        this.title = constantRDE.riskRDE;
        this.filterparam = constantRDE.FocusDefnRisk;
        this.labelInfo = constantRDE.Name;
        this.labelInfoToolTip = constantRDE.RdeNameToolTip;
        break;
      }
      case MidasFunctions.RDEEHE: {
        this.title = constantRDE.employeeHealthRDE;
        this.filterparam = constantRDE.FocusDefnEmpHealth;
        this.labelInfo = constantRDE.Name;
        this.labelInfoToolTip = constantRDE.RdeNameToolTip;
        break;
      }
      case MidasFunctions.RDEDP: {
        this.title = constantRDE.patrelRDE;
        this.filterparam = constantRDE.FocusDefnPatRelations;
        this.labelInfo = constantRDE.Name;
        this.labelInfoToolTip = constantRDE.RdeNameToolTip;
        break;
      }
      case MidasFunctions.FD: {
        this.title = `${this.cmFunction.DisplayName}`;
        this.filterparam = DictFilter.FocusDefnFocusCM;
        this.labelInfoToolTip = constantFocusDefinition.FocusDefinitionToolTip;
        this.labelInfo = constantFocusDefinition.PrimaryLabel;
        this.toloadFocusdictUserFocusPermission(user);
        // when user accessed the Form Definition screen log it.....
        this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.cmFunction?.FunctionCode);
        break;
      }
      default: {
        this.title = '';
        this.filterparam = '';
      }
    }
  }

  /** validationError returns the error message for the field in error
   * order of the validation will be important in some use cases.
   * Date order: Syntax/Future/BeforeEvent/AfterEvent
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel);
  }

  /** getDefaultFocusEntryForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  protected getDefaultRdeLookupForm(): FormGroup {
    return this.fb.group({
      rdeName: new FormControl('', [
        Validators.required,
        this.customValidators.noInvalidCacheCharacters(),
        this.customValidators.noWhitespaceValidator(),
      ]),
      rdeSearch: new FormControl('', {
        // this onblur doesn't seem to be working correctly, it is always firing on change.
        updateOn: 'blur',
      }),
      // focusDefnType control holds the value of type of focus either Patient, Encounter or Process
      focusDefnType: new FormControl<string | null>(null),
    });
  }

  /**  close - closes the modal  */
  public close(): void {
    if (!this.addRemoteDataEntryButton) {
      this.modalRef.hide();
    } else if (this.addRemoteDataEntryButton === true && this.theForm.get('rdeName').dirty) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: constantRDE.UnsavedChanges,
          message: constantRDE.CloseMessage,
          icon: MessageIcon.warning,
          cancelbuttontext: 'Cancel',
          responseButtons: [
            { text: 'Save Changes', value: 'Save' },
            { text: 'Discard Changes', value: 'Discard' },
          ],
        },
        'message-dialog'
      );
      this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
      this.subSink.sink = this.modalService.onHidden.subscribe(() => {
        if (this.closeFormRef?.content?.formclosed) {
          if (this.closeFormRef?.content?.value === 'Save') {
            /** Save / Discard not yet completed , need to integrate on uocoming sprint */
            this.saveRemoteDataEntry();
          } else if (this.closeFormRef.content.value === 'Discard') {
            this.addRemoteDataEntryButton = false;
            this.theForm.get('rdeName').setValue('');
          }
        }
      });
    } else if (this.addRemoteDataEntryButton || !this.theForm.get('rdeName').dirty) {
      this.addRemoteDataEntryButton = false;
      this.theForm.get('rdeName').setValue('');
    }
  }
  /**Add new data */
  public addRemoteData(): void {
    this.theForm.get('rdeSearch').setValue('');
    this.addRemoteDataEntryButton = true;
    this.tooltip.hide();
    this.remoteDataName = '';
    this.modalRef.hide();
    this.openitemsService.rdepassMethod(true);
    this.nv.navigate(this.cmFunction?.FunctionCode, 0, 0, 0, '', this.messageRef, this.modalRef, this.navParams, 0);
  }

  /**Save the data */
  public saveRemoteDataEntry(): void {
    this.openitemsService.userSelectedValue = this.theForm?.value?.rdeName;
   // this.openitemsService.rdepassMethod(true);
    this.openitemsService.userSelectedFocusDefTypeValue = this.theForm?.value?.focusDefnType;
    this.subSink.sink = this.rdeDefinitionService.isRdeFormExist(this.theForm.value.rdeName).subscribe(
      (responce) => {
        if (responce.IsDuplicate) {
          this.duplicatevaluemodel(this.theForm.value.rdeName);
        } else {
          this.modalRef.hide();
          this.nv.navigate(
            this.cmFunction?.FunctionCode,
            0,
            0,
            0,
            '',
            this.messageRef,
            this.modalRef,
            this.navParams,
            0
          );
        }
      },
      () => {
        this.toastr.warning('Something went wrong, please try after sometime.', '', {
          positionClass: 'toast-top-center',
        });
      }
    );
  }

  /** Go next */
  public goNext(event): void {
    this.remote = event;
    const formId = parseInt(event.OID);
    this.openitemsService.userSelectedValue = event?.Name;
    if (this.remote.OID !== 0) {
      const theData = {
        OID: formId,
        Name: event.Name,
      };
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.cmFunction?.FunctionCode, theData);
      this.modalRef.hide();
      this.nv.navigate(
        this.cmFunction.FunctionCode,
        0,
        0,
        0,
        '',
        this.messageRef,
        this.modalRef,
        this.navParams,
        formId
      );
    }
  }

  public duplicatevaluemodel(name): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        message: `${name} ${
          this.cmFunction?.FunctionCode === MidasFunctions.FD
            ? constantFocusDefinition.duplicateFocusDefinitionEntryMsg
            : constantRDE.DuplicateMessage
        }`,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Ok',
        responseButtons: [],
      },
      'message-dialog'
    );
    this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
  }

  /** Loads Help Documentation */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }
  /** Adding list of focus definition types to a variable to select */
  private getFocusDefinitionType() {
    const FDOptions = new Array();
    FDOptions.push({ FocusDefnType: FocusDefnType?.Patient, type: FocusDefnType?.Patient });
    FDOptions.push({ FocusDefnType: FocusDefnType?.Encounter, type: FocusDefnType?.Encounter });
    FDOptions.push({ FocusDefnType: FocusDefnType?.Process, type: FocusDefnType?.Process });
    this.fdList = [...FDOptions];
  }
  /** accessing cm-text element to detect any value is present in input field. such that to enable the select field to choose type of focus definition */
  cmTextInputVal() {
    this.cmTextCleared();
  }
  cmTextCleared() {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    this.theForm.get('rdeName').value.trim().length > 0
      ? (this.disableFocusDefnTypeList = false)
      : ((this.disableFocusDefnTypeList = true),
        this.theForm.patchValue({
          focusDefnType: null,
        }));
  }
  selectFocusDefnType() {
    if (this.theForm.get('rdeName').value.trim().length === 0 && this.disableFocusDefnTypeList === true) {
      const ModalRequired: Object = {
        message: 'Enter a Focus Definition name.',
        icon: MessageIcon.info,
        cancelbuttontext: 'Ok',
        responseButtons: [],
      };
      const modalType: string = 'message-dialog';
      this.alertUserModal(ModalRequired, modalType);
    } else {
      return false;
    }
  }

  closeAddFocusDefinitionModal() {
    if (this.theForm.get('rdeName').dirty && this.theForm.get('rdeName').value.trim().length > 0) {
      const ModalRequired: Object = {
        title: constantRDE.UnsavedChanges,
        message: constantRDE.CloseMessage,
        icon: MessageIcon.warning,
        cancelbuttontext: 'Cancel',
        responseButtons: [
          { text: 'Save Changes', value: 'Save' },
          { text: 'Discard Changes', value: 'Discard' },
        ],
      };
      const modalType: string = 'message-dialog';
      this.alertUserModal(ModalRequired, modalType);
    } else if (this.theForm.get('rdeName').value.trim().length === 0 && !this.functionCodeFocusDefinition) {
      this.modalRef.hide();
    } else {
      this.functionCodeFocusDefinition = false;
      this.labelInfo = constantFocusDefinition.PrimaryLabel;
    }
    // when user accessed Form Definition but user clicks on cancel Button log it...
    this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.cmFunction?.FunctionCode);
  }

  alertUserModal(data, modalType: string) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(data, modalType);
    this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
    if (data.icon === 'warning' && data.responseButtons.length > 0) {
      this.executeResposeButtonActions(this.closeFormRef);
    }
  }
  executeResposeButtonActions(closeFormRef) {
    //take(1) method is used here to capture first iteration and avoid multiple iterations
    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      if (closeFormRef?.content?.formclosed) {
        if (closeFormRef?.content?.value === 'Save') {
          if (this.theForm.valid) {
            this.saveRemoteDataEntry();
          } else if (!this.theForm.valid) {
            const ModalRequired: Object = {
              message: constantFocusDefinition.missedTypewarningmsg,
              icon: MessageIcon.warning,
              cancelbuttontext: 'Ok',
              responseButtons: [],
            };
            const modalType: string = 'message-dialog';
            this.alertUserModal(ModalRequired, modalType);
          }
        } else if (closeFormRef.content.value === 'Discard') {
          this.theForm.get('rdeName').setValue('');
          this.theForm.get('focusDefnType').setValue(null);
          this.closeAddFocusDefinitionModal();
        }
      }
    });
  }

  toloadFocusdictUserFocusPermission(user) {
    if (this.uiFunctionCode === 'WKLST') {
      this.focusType = this.userFocusPermissions === 'E,' ? 'Encounter ' : 'Patient ';
    } else {
      if (!this.cmFunction.LookupOptions?.ReadOnly) {
        // FEE - Focus Patient
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FEE', true, false)) {
          this.userFocusPermissions += 'E,';
        }
        // FPE - Focus Patient
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPE', true, false)) {
          this.userFocusPermissions += 'P,';
        }
        // FPRE - Focus Process
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRE', true, false)) {
          this.userFocusPermissions += 'PR,';
        }
      } else {
        this.isInquiry = true;
        // FCI is code for inquiry for encounter AND patient
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FCI', true, false, false)) {
          this.userFocusPermissions += 'E,P,';
        }
        // FPRI is the code for inquiry for process
        if (this.authservice.hasFunctionOrWorklistFunctionSecurity('FPRI', true, false, false)) {
          this.userFocusPermissions += 'PR,';
        }
      }
    }

    /* The below line of code is added to the userFocusPermissions which is a FilterParameter to the Focus
       Dictionary FocusCriteriaDefn_27.This will filter out the Focus lookups by User Security permissions */
    this.userFocusPermissions = `${this.userFocusPermissions}^${user.OID}`;
  }
  addNewFocusDefinitionData() {
    this.labelInfo = constantFocusDefinition.SecondaryLabel;
    this.getFocusDefinitionType();
    // applying validators.required method to focusDefnType control when cmFunction.functionCode === MidasFunctions.FD
    this.theForm.get('focusDefnType').setValidators(Validators.required);
    this.functionCodeFocusDefinition = true;
  }
  closeAccessLog() {
    this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.cmFunction?.FunctionCode);
  }
  ngOnDestroy(): void {
    this.closeAccessLog();
  }
}
