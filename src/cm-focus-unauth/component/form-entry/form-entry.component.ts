import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewChecked,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DetailMessageComponent } from 'src/cm-core/modal/detailmessage/detailmessage.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLog, FocusDefnType, UserFormForm, UserFormGetParams } from 'projects/cm-midas-api';
import { FocusService } from 'src/cm-services/core/focus.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  LogoutReason,
  PatientService,
} from 'src/cm-services/public-api';
import { Observable, Subscription } from 'rxjs';
import { map } from 'rxjs/operators';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Feature component for form entry screen */
@Component({
  standalone: false,
  selector: 'lib-cm-focus-unauth-form-entry',
  templateUrl: './form-entry.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['../../../cm-focus/focus-entry/focus-entry.component.scss', './form-entry.component.scss'],
})
export class FormEntryComponent extends CleanUpComponent implements OnInit, OnDestroy, AfterViewChecked {
  /** View child to bring user fields back to this form on save  */
  @ViewChild(UserFieldsComponent) child: UserFieldsComponent;
  /** Focus Entry Form */
  theForm: UntypedFormGroup = this.getDefaultFocusEntryForm();
  /** Focus Data object */
  theData: UserFormForm;
  /** Encounter OID */
  encounterOID = 0;
  /** Patient OID */
  patientOID = 0;
  /** Episode OID */
  episodeOID = 0;
  /** Form OID */
  formOID = null as number;
  /** Form Item object */
  formItem: UserFormForm;
  /** Focus Name */
  focusName = '';
  /** Focus Type ( P | E | PR ) */
  focusType: FocusDefnType;
  /** Focus ID */
  focusID = '';
  /** Focus Date */
  focusDate = '';
  /** Focus Completed  */
  focusCompleted: string;
  /** modal reference for Close Form message */
  closeFormRef: BsModalRef;
  /** attachModalRef is the BSModalRef for the Attachments dialog */
  attachModalRef: BsModalRef;
  /** qualifying Criteria loaded from focus form */
  qualifyingCriteria = '';
  /** isLoading */
  isLoading = true;
  /** Submitted Invalid flag */
  submittedInvalid = false;
  /** accessLog used for audit logs */
  accessLog: AccessLog;
  /** ID used for saving RDE Forms */
  accessLogID: number;
  /** the lockid of the user form, used to unlock form if necessary */
  lockId: number;
  /** saveForm Subscription */
  saveFormSubscription: Subscription;
  /** closeForm Subscription */
  closeFormSubscription: Subscription;
  /** toggleFormComplete Subscription */
  toggleFormCompleteSubscription: Subscription;
  /** flag for redirecting user upon save success */
  redirectOnSaveSuccess = false;
  /** flag for identifying that form was saved successfully */
  formSaved = false;
  /** route for redirecting users when applicable */
  returnRoute = '/focus';
  /** Inquiry mode (always false) */
  isInquiryMode = false;
  /** Track focus state of focusID field */
  isFocusIDFocused: boolean = false;
  /** used to remove lock on browser close */
  @HostListener('window:pagehide') pagehideHandler() {
    this.authenticationService.logout();
  }

  /** Track focus state of focusID field using focusin/focusout (these bubble unlike focus/blur) */
  @HostListener('focusin', ['$event'])
  onFocusIn(event: FocusEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('[name="focusID"]') || target.closest('[formcontrolname="focusID"]')) {
      this.isFocusIDFocused = false;
    }
  }

  @HostListener('focusout', ['$event'])
  onFocusOut(event: FocusEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('[name="focusID"]') || target.closest('[formcontrolname="focusID"]')) {
      this.isFocusIDFocused = true;
    }
  }

  /** HostListener to handle blur + save scenario */
  @HostListener('click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const clickedOnFocusIDField = target.closest('[name="focusID"]') || target.closest('[formcontrolname="focusID"]');
    const isClickApartFromFocusID = !clickedOnFocusIDField;

    if (this.isFocusIDFocused && isClickApartFromFocusID) {
      const focusIDControl = this.theForm.get('focusID');
      if (focusIDControl && focusIDControl.value) {
        const currentValue = focusIDControl.value;
        const upperValue = currentValue.toUpperCase();
        if (currentValue !== upperValue) {
          focusIDControl.setValue(upperValue);
        }
      }
    }
  }

  /**
   * Creates an instance of Focus (Unauthenticated) Form Entry component.
   * @param route - ActivatedRoute - Used to navigate
   * @param router - Router
   * @param rdeService - RdeService used for REST calls and core functionality
   * @param authenticationService is the instance of AuthenticationService
   * @param patientService - PatientService used for setting a patient in context and gathering patient data
   * @param lockingService is the locking service - required for inheritance purposes only
   * @param coreService is the Core Service
   * @param accessLogService is the accesslog service used for audit logs
   * @param focusService is the service that provides focus related http calls and operations
   * @param toastr is the service that provides toastr popup alerts
   * @param modalService is the service that manages modal windows
   * @param fb is the form builder
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param helpService is the instance of Help Service
   * @param rulesService is the instance of Rules Service
   * @param utils is the Utilities Service
   */
  constructor(
    public route: ActivatedRoute,
    public router: Router,
    public rdeService: RdeService,
    private authenticationService: AuthenticationService,
    public patientService: PatientService,
    protected lockingService: LockingService,
    protected coreService: CoreService,
    protected accesslogService: AccessLogService,
    private focusService: FocusService,
    protected toastr: ToastrService,
    public modalService: BsModalService,
    protected fb: UntypedFormBuilder,
    protected customValidators: CMValidators,
    protected helpService: HelpService,
    private rulesService: RulesService,
    protected changeDetectorRef: ChangeDetectorRef,
    public utils: Utilities,
    protected toastService: ToastNotificationService
  ) {
    super();
    this.rdeService.isReady.next(false);
    // app-footer-rde events
    this.closeFormSubscription = this.rdeService.closeForm.subscribe(() => {
      this.closeForm();
    });
    this.saveFormSubscription = this.rdeService.saveForm.subscribe(() => {
      this.saveForm();
    });
    this.toggleFormCompleteSubscription = this.rdeService.toggleFormComplete.subscribe(() => {
      this.toggleFormComplete();
    });
  }

  /** Initialization */
  ngOnInit() {
    this.formSaved = false;
    this.rulesService.setValidationDisplayStatus(false);
    this.rulesService.setclikedsaveformStatus(false);
    // Remove side bar to allow CSS to render properly
    this.authenticationService.setSideBarState(false, false);
    // Flag appropriate app-footer-rde buttons
    this.rdeService.displayCloseFormModal = true;
    this.rdeService.formEntry = true;
    this.rdeService.formCompleted = false;

    // Start Timeout
    this.rdeService.startTimeout('FOCUS');

    // Get Form OID
    this.formOID = Number(this.route.snapshot.paramMap.get('FormOID'));

    // Form OID Required
    if (this.formOID) {
      // Get Form Item based on Focus OID
      const getParams = {
        BasicInfoOnly: true,
        FormOID: this.formOID,
      };
      this.subSink.sink = this.coreService.requestUserFormGet(getParams).subscribe(
        (formData) => {
          this.formItem = formData;
          this.focusType = formData.Type;
          this.returnRoute = this.getReturnRoute();
          // Protect against manual URL FormOID updates
          if (this.validateFormOID() === true) {
            // Set Patient Object for Patient Header
            if (this.rdeService.selectedPatient) {
              this.patientService.setPatient(this.rdeService.selectedPatient);
              this.patientOID = this.rdeService.selectedPatient.Info.PatientOID;
              this.encounterOID = this.rdeService.selectedPatient.Info.EncounterOID;
            }
            // Initialize / Get Form
            this.initForm();
            this.rdeService.isReady.next(true);
          }
        },
        // Error: Typically due to invalid FormOID
        (err) => {
          console.error(err);
          console.log('Check Focus ID in URL: May be invalid');
          this.authenticationService.logout(LogoutReason.Manual);
        }
      );
    } else {
      console.log('Check Focus ID in URL: May be required');
      this.authenticationService.logout(LogoutReason.Manual);
    }

    // Monitors Parent & Child forms changes and updates service-level variable used for controlling rde-footer button attributes
    this.subSink.sink = this.theForm.valueChanges.subscribe(() => {
      if (this.theForm.dirty) {
        this.rdeService.displayCloseFormModal = true;
      }
    });
    // wait for 'child' to be defined
    // - this timer shouldn't affect users since it requires data entry to be made after initial save (humans don't move that fast)
    setTimeout(() => {
      this.subSink.sink = this.child?.theForm?.valueChanges.subscribe(() => {
        if (this.child.theForm.dirty) {
          this.rdeService.displayCloseFormModal = true;
        }
      });
    }, 2000);
  }

  /** destroy */
  ngOnDestroy(): void {
    if (this.lockId) {
      this.lockingService.removeLock(this.lockId);
    }
    this.rdeService.cleanupHeader();
    this.rdeService.stopTimeout();
    /** Destroy app-footer subscriptions */
    this.saveFormSubscription.unsubscribe();
    this.closeFormSubscription.unsubscribe();
    this.toggleFormCompleteSubscription.unsubscribe();
    super.ngOnDestroy();
  }

  /** processes change from Focus Date field */
  public onChangeDateOfFocus = () => {
    // Calculated values use current Form Data from user fields form; however, Focus Date value is stored in parent focus form.
    // Rules expect non-user field form data to be static upon initialization (e.g. Today's Date, Last Update, etc.) and stored in appVarData[] array.
    // Focus Date is only appVar that can change so it must update appVarData value for calculated values to update on change.
    this.rulesService.updateAppVarIDValue(this.theData.DateOfFocusAppVarOID, this.theForm.value.focusDate);
    this.rulesService.processRuleByAppVarID(this.theData.DateOfFocusAppVarOID);
  };

  /** Used by DOM to close any open modals when timeout expires
   * @returns timeout boolean
   */
  checkTimeout() {
    if (this.rdeService.timeoutExpired) {
      for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
        this.modalService.hide(i);
      }
      return true;
    }
    return false;
  }
  /** validate form and redirect user, if applicable */
  validateFormOID() {
    let isValid = true;
    //  Logout if form requires user authentication or if form is not a Patient or Encounter or Process form
    //  Redirect to /focus/home/[FormOID] if form is for Patient or Encounter but no patient is selected
    //  Cleanup patient header if form is for Process and a patient is currently selected
    if (this.formItem.AuthenticationRequired) {
      console.log('Check Focus ID in URL: May require authorization');
      this.authenticationService.logout(LogoutReason.CodeFlow);
      isValid = false;
    } else if (
      this.focusType !== FocusDefnType.Patient &&
      this.focusType !== FocusDefnType.Encounter &&
      this.focusType !== FocusDefnType.Process
    ) {
      console.log('Check Focus ID in URL: May be invalid focus type');
      this.authenticationService.logout(LogoutReason.CodeFlow);
      isValid = false;
    } else if (
      (this.focusType === FocusDefnType.Patient || this.focusType === FocusDefnType.Encounter) &&
      !this.rdeService.selectedPatient
    ) {
      this.router.navigate([this.returnRoute]);
      isValid = false;
    } else if (this.focusType === FocusDefnType.Process && this.rdeService.selectedPatient) {
      this.rdeService.selectedPatient = null;
      this.rdeService.cleanupHeader();
    }
    return isValid;
  }

  /** getDefaultFocusEntryForm - Returns the default form, so it can be moved out of the variable declarations above
   * @return Returns the default form
   */
  getDefaultFocusEntryForm() {
    return this.fb.group({
      focusDate: new UntypedFormControl('', [this.customValidators.dateSyntaxValidator(), Validators.required]),
      focusID: new UntypedFormControl('', {
        validators: [Validators.required, Validators.maxLength(30), this.customValidators.noInvalidCacheCharacters()],
        asyncValidators: [this.validateNoDuplicateFocusID().bind(this)],
        // this onblur doesn't seem to be working correctly, it is always firing on change.
        updateOn: 'blur',
      }),
      Files: this.fb.array([{ File: { OID: 0, Code: '', Name: '' } }]),
    });
  }

  /** Get User Form - 'Init' stage */
  initForm() {
    const params = {
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FormOID: Number(this.formOID),
      EpisodeOID: 0,
      ProviderOID: 0,
      OrganizationOID: 0,
      WorkID: 0,
    };

    this.subSink.sink = this.coreService.requestUserFormInit(params).subscribe((initResponse) => {
      this.focusName = initResponse.Name;
      this.lockId = initResponse.LockID;
      // Display Lock Message here, if applicable
      if (initResponse.LockMessage) {
        // modal popup
        this.showLockedFormModal(initResponse.LockMessage);
      }
      const workID = initResponse.WorkID;
      params.WorkID = workID;
      this.getForm(params);
    });
  }

  /** Get User Form - 'Get' stage
   * @param parameters - JSON object of parameters
   */
  private getForm(params: UserFormGetParams): void {
    this.subSink.sink = this.coreService.requestUserFormGet(params).subscribe(
      (response) => {
        if (response) {
          this.theData = response;
          this.qualifyingCriteria = response.HelpText;
          this.lockId = response.LockID;
        }
        this.finishLoading();
      },
      () => {
        this.finishLoading();
      }
    );
  }

  /** focusIDAutoAssign automatically generates a new Focus ID if the form does not have one. Called on blur of date. */
  focusIDAutoAssign() {
    const focusDate = this.theForm.get('focusDate').value;
    if (!this.theForm.controls.focusDate.invalid) {
      if (focusDate && (!this.theForm.get('focusID').value || this.theForm.get('focusID').value === '')) {
        this.subSink.sink = this.focusService.autoAssignFocusID(focusDate).subscribe(
          (response) => {
            if (response) {
              this.focusID = response.toUpperCase();
              this.theForm.get('focusID').setValue(this.focusID);
            }
            this.finishLoading();
          },
          () => {
            this.finishLoading();
          }
        );
      }
    }
  }

  /** This asynchronous validator takes the entered value of the FocusID and makes sure it doesn't already exist.
   * @return Reference to async validator function
   */
  validateNoDuplicateFocusID(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      // Normalize to uppercase for case-insensitive duplicate check
      const normalizedValue = control.value?.toUpperCase() || '';
      // Send uppercased value for case-insensitive duplicate check
      return this.focusService.checkForDuplicateFocusID(normalizedValue, this.formOID, this.episodeOID).pipe(
        map((result) => {
          return result ? { duplicateID: true } : null;
        })
      );
    };
  }

  /** Save Focus Entry */
  async saveForm() {
    // Replicate click HostListener logic since Save button is in separate footer component
    const focusIDControl = this.theForm.get('focusID');
    if (this.isFocusIDFocused && focusIDControl && focusIDControl.value) {
      const currentValue = focusIDControl.value;
      const upperValue = currentValue.toUpperCase();
      if (currentValue !== upperValue) {
        focusIDControl.setValue(upperValue);
        // Wait for async validator to complete
        let attempts = 0;
        while (focusIDControl.status === 'PENDING' && attempts < 50) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          attempts++;
        }
      }
    }

    this.rulesService.setValidationDisplayStatus(true);
    this.rulesService.setclikedsaveformStatus(true);
    this.submittedInvalid = this.theForm.invalid;

    // Sync Completed toggle to theData.Data before OnSave rules run (rules read the empty-FieldID entry)
    if (this.theData?.Data) {
      const completedDataEntry = this.theData.Data.find(d => d.FieldID === '');
      const completedDisplayValue = this.rdeService.formCompleted ? 'Y' : 'N';

      if (completedDataEntry) {
        completedDataEntry.DisplayValue = completedDisplayValue;
        completedDataEntry.LogicalValue = completedDisplayValue;
      } else {
        this.theData.Data.unshift({
          FieldID: '',
          DisplayValue: completedDisplayValue,
          LogicalValue: completedDisplayValue
        });
      }
    }

    let userFieldsValid = true;
    const userFieldRulesPassed = await this.child?.processOnSaveRules();

    if ((!this.child.theForm.valid || !userFieldRulesPassed) && !this.child.theForm.disabled) {
      userFieldsValid = false;
    }

    if (this.theForm.valid && userFieldsValid && !this.isLoading) {
      this.submittedInvalid = false;

      // Build the focus event object. theData is now current
      this.BuildFocusEvent();

      // Now save the event
      this.subSink.sink = this.focusService.saveFocusEntry(this.theData, true).subscribe(
        (response) => {
          if (response) {
            this.episodeOID = response;
            this.theData.EpisodeOID = response;
            this.formSaved = true;
            // Success Message
            this.toastService.successToast();
            // Set Focus Files
            this.setFocusFiles();
            // Do not display closeForm modal unless form becomes dirty again
            this.rdeService.displayCloseFormModal = false;
            // Redirect to focus lookup if saved via closeForm
            if (this.redirectOnSaveSuccess) {
              this.router.navigate([this.returnRoute]);
            }
          } else {
            this.toastService.ErrorToast();
            this.redirectOnSaveSuccess = false;
          }
        },
        (err) => {
          this.handleError(err, 'Unable to save the form');
          this.redirectOnSaveSuccess = false;
        }
      );
    } else {
      // Invalid Form Message
      const invalidFieldCount =
        this.coreService.getInvalidControlNames(this.child.theForm).length +
        this.coreService.getInvalidControlNames(this.theForm).length;
      if (!invalidFieldCount) {
        this.toastService.ErrorToast();
      } else if (invalidFieldCount === 1) {
        this.toastService.genericToast('Cannot Save Form', 'A problem was found', 'error');
      } else {
        this.toastService.genericToast('Cannot Save Form', 'Multiple problems found', 'error');
      }
      this.redirectOnSaveSuccess = false;
    }
  }

  /** Build Focus Event - Creates a refreshed this.theData */
  BuildFocusEvent() {
    if (this.child) {
      // Get the User Fields Data
      this.theData = this.child.userFieldsData();
      this.coreService.cleanupSecureCommentsFrom(this.theData);

      this.theData.FocusIDNumber = this.theForm.get('focusID').value?.toUpperCase() || '';
      this.theData.DateOfFocus = this.theForm.get('focusDate').value;
      this.theData.Completed = this.rdeService.formCompleted;
    } else {
      this.handleError('', 'Unable to save the form');
    }
  }

  /** Closes Form - Save | Discard | Cancel popup, if applicable */
  closeForm() {
    // 'CLOSE' BUTTON ACTIVE
    if (this.rdeService.displayCloseFormModal) {
      // 'CLOSE' - FORM HAS BEEN UPDATED
      if (this.theForm.dirty || this.child.theForm.dirty) {
        const modalOptions = Utilities.getModalOptions<MessageComponent>(
          {
            title: 'Unsaved Changes',
            message: 'Would you like to save your latest changes before closing this form?',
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

        const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
          if (this.closeFormRef.content.formclosed) {
            finishedSubscriber.unsubscribe();
            if (this.closeFormRef.content.value === 'Save') {
              // qualify for redirection
              this.redirectOnSaveSuccess = true;
              this.saveForm();
            }
            if (this.closeFormRef.content.value === 'Discard') {
              this.router.navigate([this.returnRoute]);
            }
          }
        });
      } else {
        // 'CLOSE' - FORM HAS NOT BEEN UPDATED
        this.router.navigate([this.returnRoute]);
      }
    } else {
      // 'DONE' BUTTON ACTIVE (previously saved, not dirty)
      this.authenticationService.logout(LogoutReason.Manual);
    }
  }

  /** Get return route
   *  @return route to redirect user
   */
  getReturnRoute() {
    return this.focusType === FocusDefnType.Process ? this.returnRoute : '/focus/home/' + this.formOID;
  }

  /** Toggles Form Completed */
  toggleFormComplete() {
    this.rdeService.formCompleted = !this.rdeService.formCompleted;
    this.rdeService.displayCloseFormModal = true;
  }

  /** show Locked Form Modal and redirect user to appropriate lookup
   *  @param lockMessage from form init response
   */
  showLockedFormModal(lockMessage: string) {
    // This is a new episode. Read only access is not allowed.
    const lockTitle = this.lockingService.getFocusLockedTitle(lockMessage);
    const newLockMessage = this.lockingService.getFocusLockedMessage(lockMessage);

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: lockTitle,
        message: newLockMessage,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.closeFormRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        this.navigateToReturnRoute();
      }
    });
  }
  /**
   * Navigates user to the Return Route
   */
  navigateToReturnRoute() {
    if (!this.authenticationService.showSwitchSitesMenu) {
      this.router.navigate([this.returnRoute], { queryParams: { menu: 0 } });
    } else {
      this.router.navigate([this.returnRoute]);
    }
  }

  /** Open Qualifying Critera Modal */
  OpenQualifyingCriteria() {
    const modalOptions = Utilities.getModalOptions<DetailMessageComponent>(
      {
        title: 'Qualifying Criteria',
        subTitle: this.focusName,
        detailText: this.qualifyingCriteria,
      },
      'qualifying-criteria'
    );
    const detailMessageRef = this.modalService.show(DetailMessageComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (detailMessageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
      }
    });
  }

  /** attachFiles */
  AttachFiles() {
    const f = new Filefunctions();
    f.AttachFile(this.theForm, this.attachModalRef, this.isInquiryMode, 'Focus', this.modalService);
  }

  /** countFiles */
  CountFiles() {
    const f = new Filefunctions();
    return this.theForm ? f.CountFiles(this.theForm) : 0;
  }

  /** Set Focus Files */
  public setFocusFiles() {
    const params = {
      PatientOID: this.patientOID,
      EncounterOID: this.encounterOID,
      FormOID: this.formOID,
      EpisodeOID: this.episodeOID,
      InquiryMode: this.isInquiryMode,
    };
    this.subSink.sink = this.focusService.setFocusFiles(this.theForm.value.Files, params).subscribe(
      () => {},
      () => {
        this.finishLoading();
      }
    );
  }

  /** finishLoading closes the spinner and sets the loading boolean to false. */
  finishLoading() {
    this.isLoading = false;
    // this.spinner.hide();
  }

  /** Handle Error
   * @param err - generic error object
   * @param errorMessage - generic error string
   */
  private handleError(error, errorMessage: string): void {
    if (error instanceof HttpErrorResponse) {
      console.error(`Midas API Exception : ${error.message}`);
    }

    console.error(error);

    if (errorMessage) {
      errorMessage = errorMessage;
    } else {
      errorMessage = error.message ?? 'Unknown Error';
    }
    this.toastService.genericToast(errorMessage, '', 'error');
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    if (this.focusType === FocusDefnType.Process) {
      this.helpService.loadHelpDocument('Functions_FocusEntryProcess');
    } else {
      this.helpService.loadHelpDocument('Functions_FocusEntry');
    }
  }
  /**
   * After View Checked lifecycle event
   */
  ngAfterViewChecked(): void {
    if (this.changeDetectorRef) {
      this.changeDetectorRef.detectChanges();
    }
  }

  /** hasError determines if the field has an error. */
  public hasError(field: AbstractControl): boolean {
    return Utilities.hasError(field, this.submittedInvalid);
  }

  /** validationError returns the error message for the field in error
   * order of the validation will be important in some use cases.
   * Date order: Syntax/Future/BeforeEvent/AfterEvent
   *
   * @param field field with error
   * @param fieldLabel field label
   */
  public validationError(field: AbstractControl, fieldLabel: string = ''): string | boolean {
    return Utilities.validationError(field, fieldLabel, this.submittedInvalid);
  }
}
