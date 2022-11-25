import { Component, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup, NgModel, Validators } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';
import { DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { AuthenticationService } from 'src/cm-services/public-api';
import { constantRDE } from 'src/cm-core/classes/constant';
import { CMValidators } from 'src/cm-core/classes/validators';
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
  /**  Facility: Used as a search parameter  */
  remote: DictTerm = null;
  /** Boolean going to form */
  addRemoteDataEntryButton = false;
  cmFunction: CMFunction;
  /** filterparam - filter dictionary value based on risk  */
  filterparam: string = '';
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;

  /** class constructor
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param authservice - authentication service - needs to be public for unit tests.
   * @param toastr - Toaster Service
   * @param modalService - Modal Service
   * @param helpService is the instance of Help Service
   * @param fb is the form builder
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   */
  constructor(
    public modalRef: BsModalRef,
    private toastr: ToastrService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    protected helpService: HelpService,
    protected fb: UntypedFormBuilder,
    protected customValidators: CMValidators
  ) {
    super();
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
  protected getDefaultRdeLookupForm(): UntypedFormGroup {
    return this.fb.group({
      rdeName: new UntypedFormControl('', [
        Validators.required,
        this.customValidators.noInvalidCacheCharacters(),
        this.customValidators.noWhitespaceValidator(),
      ]),
      rdeSearch: new UntypedFormControl('', {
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
            this.theForm.markAsPristine();
          }
        }
      });
    } else if (this.addRemoteDataEntryButton || !this.theForm.get('rdeName').dirty) {
      this.addRemoteDataEntryButton = false;
      this.theForm.get('rdeName').setValue('');
      this.theForm.markAsPristine();
    }
  }
  /**Add new data */
  public addRemoteData(): void {
    this.theForm.get('rdeSearch').setValue('');
    this.remoteDataName = '';
    this.addRemoteDataEntryButton = true;
    this.tooltip.hide();
  }

  /**Save the data */
  public saveRemoteDataEntry(): void {
    this.toastr.success(constantRDE.SucessSave, '', { positionClass: 'toast-top-center' });
    this.modalRef.hide();
  }

  /** Loads Help Documentation */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
