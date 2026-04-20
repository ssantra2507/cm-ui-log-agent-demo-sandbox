import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { AbstractControl, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { AccessLogService } from 'src/cm-services/public-api';
import { GetDefaultAccessLog } from 'src/cm-model/accesslog';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AccessLog, AccessLogAction, DictTerm, MidasFunctions, RDEParameters } from '../../../../projects/cm-midas-api';
import { CMFunction } from '../../../cm-model/classes/care-management-functions';
import { constantRDE, constantRDEParameter } from '../../classes/constant';
import { HelpService } from '../../../cm-help/service/help.service';
import { FormDefinitionService } from '../../../cm-services/core/form-definition.service';
import { CMValidators } from '../../classes/validators';
import { Utilities } from '../../classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../message/message.component';
import { CleanUpComponent } from '../../classes/clean-up-component';

/**fieldObject model for tracking object by id */
interface fieldObject {
  id?: string;
  name?: string;
}
@Component({
  standalone: false,
  selector: 'cm-app-openremotedataentryparameter',
  templateUrl: './rde-parameter-lookup.component.html',
  styleUrls: ['./rde-parameter-lookup.component.scss'],
})
export class RdeParameterLookupComponent extends CleanUpComponent implements OnInit, OnDestroy {
  /**cmFunction have cantain function object */
  cmFunction: CMFunction;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** the title of the form */
  title: string = '';
  /** closeFormRef model object */
  closeFormRef: BsModalRef;
  /**  remote: Used as a search parameter  */
  remote: DictTerm;

  /** RDE parameter lookup Entry Form */
  theForm = this.getDefaultRdeLookupForm();

  /** rdeParameters model to store parameter Data*/
  rdeParameters: RDEParameters = {};

  /** Determines whether save button is Enable */
  public saveClicked = true;

  /**isFieldDisable is check field droapdown is disable or not */
  isFieldDisable: boolean = false;

  /**To hold previously selected item */
  previousField: string;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDEParameter;
  /** accessLogID returned by auditlog */
  accessLogID: number;
  /** accessLog used for audit logs */
  accessLog: AccessLog = GetDefaultAccessLog();
  /** isSaved is checked data saved or not*/
  isSaved: boolean;
  /** ViewChild Handler to allow system to programmatically select tabs */
  @ViewChild('formTabs') formTabs: TabsetComponent;

  /**
   * @param helpService is the instance of Help Service
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param FormDefinitionService form definition service
   * @param toastr - Toaster Service
   * @param fb is the form builder
   * @param modalService - Modal Service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param AccessLogService access log service
   */
  constructor(
    protected helpService: HelpService,
    public modalRef: BsModalRef,
    private rdeParameterService: FormDefinitionService,
    protected fb: FormBuilder,
    protected customValidators: CMValidators,
    protected modalService: BsModalService,
    private toastr: ToastrService,
    private accessLogService: AccessLogService,
    private toastService: ToastNotificationService
  ) {
    super();
  }

  ngOnInit(): void {
    this.getRdePaarameter();
  }

  /**  close - closes the modal  */
  public close(): void {
    if (!this.theForm.dirty) {
      this.modalRef.hide();
    } else if (this.theForm.dirty) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: constantRDE.UnsavedChanges,
          message: constantRDE.CloseMessage,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
            {
              text: 'Discard Changes',
              value: 'Discard',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.save,
            },
            {
              text: 'Save Changes',
              value: 'Save',
              buttonType: MessageButtonType.primary,
              action: MessageAction.save,
            },
          ],
        },
        'message-dialog'
      );
      this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);

      this.subSink.sink = this.modalService.onHidden.subscribe(() => {
        if (this.closeFormRef?.content?.formclosed) {
          if (this.closeFormRef?.content?.value === 'Save') {
            if (this.theForm?.status === 'INVALID') {
              this.toastService.genericToast('Cannot Save Form', 'Problems found', 'error');
              if (this.formTabs?.tabs?.[1]) {
                this.formTabs.tabs[1].active = true;
              }
            } else {
              this.saveRemoteDataEntryParameter();
            }
          } else if (this.closeFormRef.content.value === 'Discard') {
            this.saveClicked = false;
            this.modalRef.hide();
            if (this.isSaved !== false) {
              this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.cmFunction?.FunctionCode);
            }
            this.isSaved = false;
          }
        }
      });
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

  /**
   * getRdePaarameter function is used to get the RDE parameter value from backend
   * passing formId = 0 as argument
   */
  public getRdePaarameter(): void {
    this.subSink.sink = this.rdeParameterService?.getFormOptions(0).subscribe(
      (formOptions: RDEParameters) => {
        if (formOptions) {
          this.rdeParameters = formOptions;
          this.onAssignedField(this.rdeParameters);
        }
      },
      () => {
        this.toastService.genericToast('Something went wrong, please try after sometime.', '', 'warning');
      }
    );
  }

  /** getDefaultRdeLookupForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  protected getDefaultRdeLookupForm(): FormGroup {
    this.previousField = 'Facility'; //Default selected option value need to set here
    return this.fb.group({
      RDERiskScreen: new FormControl(''),
      RDEPatrelScreen: new FormControl(''),
      RDEEmployeeScreen: new FormControl(''),
      facilityIsDictionary: new FormControl('true'),
      facility: new FormControl('Facility'),
      textArea: new FormControl('', [
        Validators.maxLength(250),
        this.customValidators.noInvalidCacheCharacters(),
        this.customValidators.noWhitespaceValidator(),
      ]),
    });
  }

  /**
   * onAssignedField assign parameter value to form
   * @param rdeParameters have contain all the parameter value
   */
  public onAssignedField(rdeParameters): void {
    this.theForm?.get('textArea')?.setValue(rdeParameters.FacilityHelpText);
    this.theForm?.patchValue(rdeParameters);
  }

  /**
   * facilityChange - it will check facility change and assign help text value
   * @param event have contain current selected facility value
   */
  public facilityChange(event): void {
    this.theForm.controls.facility.markAsPristine();
    this.setHelpTextProperty(this.theForm?.get('textArea')?.value, this.previousField);
    switch (event) {
      case 'Facility': {
        this.previousField = 'Facility';
        this.theForm?.get('textArea')?.setValue(this.rdeParameters.FacilityHelpText);
        this.isFieldDisable = false;
        break;
      }
      case 'EventDt': {
        this.previousField = 'EventDt';
        this.theForm?.get('textArea')?.setValue(this.rdeParameters.EventDateHelpText);
        this.isFieldDisable = true;
        break;
      }
      case 'AffectedInv': {
        this.previousField = 'AffectedInv';
        this.theForm?.get('textArea')?.setValue(this.rdeParameters.OccurredOnHelpText);
        this.isFieldDisable = true;
        break;
      }
      default: {
        this.theForm?.get('textArea')?.setValue('');
      }
    }
  }
  /** assignFieldValue  assign field value to model*/
  public assignFieldValue(control, textArea): void {
    this.theForm.controls.facility.setValue(control);
    this.theForm?.get('textArea')?.setValue(textArea);
    this.previousField = control;
    if (this.formTabs?.tabs?.[1]) {
      this.formTabs.tabs[1].active = true;
    }
  }

  /**Save the data */
  public saveRemoteDataEntryParameter(): void {
    const specialChars = /[\^~\\]+/;
    this.setHelpTextProperty(this.theForm.value.textArea, this.theForm.value.facility);
    if (specialChars.test(this.rdeParameters.FacilityHelpText)) {
      this.assignFieldValue('Facility', this.rdeParameters.FacilityHelpText);
    } else if (specialChars.test(this.rdeParameters.EventDateHelpText)) {
      this.assignFieldValue('EventDt', this.rdeParameters.EventDateHelpText);
    } else if (specialChars.test(this.rdeParameters.OccurredOnHelpText)) {
      this.assignFieldValue('AffectedInv', this.rdeParameters.OccurredOnHelpText);
    } else {
      this.rdeParameters.FacilityIsDictionary = this.theForm.value.facilityIsDictionary;
      this.rdeParameters.RDEEmployeeScreen = this.theForm.value.RDEEmployeeScreen;
      this.rdeParameters.RDEPatrelScreen = this.theForm.value.RDEPatrelScreen;
      this.rdeParameters.RDERiskScreen = this.theForm.value.RDERiskScreen;
      this.setHelpTextProperty(this.theForm.value.textArea, this.theForm.value.facility); //Updating redeparameters object helper text properties
      this.subSink.sink = this.rdeParameterService?.setRdeParameter(this.rdeParameters).subscribe(
        (response) => {
          if (response) {
            this.modalRef.hide();
            this.isSaved = true;
            this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.cmFunction?.FunctionCode);
          }
        },
        () => {
          this.toastService.genericToast('Something went wrong, please try after sometime.', '', 'warning');
        }
      );
    }
  }

  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog, functionCode: MidasFunctions) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.FunctionCode = functionCode;
    this.accessLogService.addAuditLog(accessLog).subscribe(
      (response) => {
        this.accessLogID = response;
      },
      /**access log is a backend activity so no need to display error on UI side */
      (err) => console.error('Error adding access log', err)
    );
  }

  public trackById(index: number, facility: fieldObject): string {
    return facility.id;
  }
  /**
   * This method will update latest values to the rdePrameter object based on the selection
   * @param helpText : Updated value from the text area
   */
  private setHelpTextProperty(helpText: string, previousField: string): void {
    this.previousField = previousField;
    switch (previousField) {
      case 'Facility': {
        this.rdeParameters.FacilityHelpText = helpText;
        break;
      }
      case 'EventDt': {
        this.rdeParameters.EventDateHelpText = helpText;
        break;
      }
      case 'AffectedInv': {
        this.rdeParameters.OccurredOnHelpText = helpText;
        break;
      }
      default: {
        this.rdeParameters.FacilityHelpText = helpText;
      }
    }
  }
  /** Loads Help Documentation */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('');
  }
  /** closeAccessLog - called from unsubscribeHandler -
   * adds accesslog when moving from openitem to openitem
   */
  closeAccessLog() {
    if (this.isSaved) {
      this.accessLogAdd(AccessLogAction.Create, this.accessLog, this.cmFunction?.FunctionCode);
    } else {
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog, this.cmFunction?.FunctionCode);
    }
    return;
  }

  public facilityDictionarySelection(event, controlName) {
    if (this.theForm?.controls[controlName]?.value !== event?.detail) {
      const fa = this.theForm?.controls?.[controlName];
      fa?.setValue(event?.detail);
      if (controlName === 'facility') {
        this.facilityChange(this.theForm.value.facility);
      }
      fa?.markAsTouched();
      fa?.markAsDirty();
    }
  }
  ngOnDestroy(): void {
    this.closeAccessLog();
  }
}
