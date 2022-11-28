import { AccessLog, AccessLogAction, DictTerm, MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { Component, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, NgModel, Validators, FormGroup, FormControl, FormBuilder } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { AuthenticationService, EncounterService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Navigation } from 'src/cm-core/classes/navigation';
import { Router } from '@angular/router';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';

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
export class RemoteDataentryLookupComponent extends CleanUpComponent implements OnInit {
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
    this.dynamicValueChange();
    /* The below line of code is added to the userRemotePermissions which is a FilterParameter to the Remote
       Dictionary FocusCriteriaDefn_27.This will filter out the remote lookups by User Security permissions */
    this.userRemotePermissions = `${this.userRemotePermissions}^${user.OID}`;
  }
  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog,  functionCode: MidasFunctions, theData, newRegName?: string) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.EncounterOID = theData.OID;
    accessLog.FunctionCode = functionCode;
    accessLog.FocusName = theData.Name;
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
  public dynamicValueChange(): void {
    switch (this.cmFunction?.FunctionCode) {
      case MidasFunctions.RDEDR: {
        this.title = constantRDE.riskRDE;
        this.filterparam = constantRDE.FocusDefnRisk;
        break;
      }
      case MidasFunctions.RDEEHE: {
        this.title = constantRDE.employeeHealthRDE;
        this.filterparam = constantRDE.FocusDefnEmpHealth;
        break;
      }
      case MidasFunctions.RDEDP: {
        this.title = constantRDE.patrelRDE;
        this.filterparam = constantRDE.FocusDefnPatRelations;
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
        if (this.closeFormRef.content.formclosed) {
          if (this.closeFormRef.content.value === 'Save') {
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
  }

  /**Save the data */
  public saveRemoteDataEntry(): void {
    this.storageService.setItem('name', this.theForm.value.rdeName ? this.theForm.value.rdeName : '');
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
    if (this.remote.OID !== 0) {
      const theData = {
        OID: formId,
        Name: event.Name
      }
      this.accessLogAdd(AccessLogAction.Access, this.accessLog,this.cmFunction?.FunctionCode,theData);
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
        message: name + constantRDE.DuplicateMessage,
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
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
