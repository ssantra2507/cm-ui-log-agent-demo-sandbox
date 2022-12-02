import { Component, OnInit } from '@angular/core';
import { DictTerm, RDEParameters } from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ToastrService } from 'ngx-toastr';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from '../message/message.component';
import { constantRDE } from 'src/cm-core/classes/constant';

@Component({
  selector: 'cm-app-openremotedataentryparameter',
  templateUrl: './rde-parameter-lookup.component.html',
  styleUrls: ['./rde-parameter-lookup.component.scss'],
})
export class RdeParameterLookupComponent implements OnInit {
  /**cmFunction have cantain function object */
  cmFunction: CMFunction;
  /** object containing message panel */
  messageRef: BsModalRef;

  isReady: boolean = true;
  /** the title of the form */
  title: string = '';
  /** closeFormRef model object */
  closeFormRef: BsModalRef;
  /**  remote: Used as a search parameter  */
  remote: DictTerm = null;

  /** RDE parameter lookup Entry Form */
  theForm = this.getDefaultRdeLookupForm();

  /** rdeParameters model to store parameter Data*/
  rdeParameters: RDEParameters = {};

  /** Determines whether save button is Enable */
  public saveClicked = true;

  /**isFieldDisable is check field droapdown is disable or not */
  isFieldDisable: boolean = false;

  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;

  /**
   * @param helpService is the instance of Help Service
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param FormDefinitionService form definition service
   * @param toastr - Toaster Service
   * @param fb is the form builder
   * @param modalService - Modal Service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   */
  constructor(protected helpService: HelpService,
    public modalRef: BsModalRef,
    private rdeParameterService: FormDefinitionService,
    protected fb: FormBuilder,
    protected customValidators: CMValidators,
    protected modalService: BsModalService,
    private toastr: ToastrService,) { }

  ngOnInit(): void {
    this.getRdePaarameter();

  }



  /**  close - closes the modal  */
  public close(): void {
    // this.modalRef.hide();
    if (!this.saveClicked) {
      this.modalRef.hide();
    } else if (this.saveClicked === true) {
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
      this.modalRef.hide();
      this.closeFormRef = this.modalService.show(MessageComponent, modalOptions);
      // this.subSink.sink = this.modalService.onHidden.subscribe(() => {
      if (this.closeFormRef?.content?.formclosed) {
        if (this.closeFormRef?.content?.value === 'Save') {
          /** Save / Discard not yet completed , need to integrate on uocoming sprint */
          this.saveRemoteDataEntry();
          this.modalRef.hide();
        } else if (this.closeFormRef.content.value === 'Discard') {
          this.saveClicked = false;
          this.modalRef.hide();
        }
      }
      // });
    } else if (this.saveClicked) {
      this.saveClicked = false;
      this.modalRef.hide();
    }
  }

  /**
   * getRdePaarameter function is used to get the RDE parameter value from backend
   * passing formId = 0 as argument
   */
  public getRdePaarameter(): void {
    this.rdeParameterService.getFormOptions(0).subscribe((formOptions: RDEParameters) => {
      if (formOptions) {
        this.rdeParameters = formOptions;
        this.onAssignedField(this.rdeParameters);
      }
    },
      () => {
        this.toastr.warning('Something went wrong, please try after sometime.', '', {
          positionClass: 'toast-top-center',
        });
      }
    )
  }

  /** getDefaultFocusEntryForm - Returns the default form, so it can be moved out of the variable declarations above
 * @return Returns the default form
 */
  protected getDefaultRdeLookupForm(): FormGroup {
    return this.fb.group({
      riskCheckBox: new FormControl(''),
      patientCheckBox: new FormControl(''),
      employeeCheckBox: new FormControl(''),
      field: new FormControl(''),
      facility: new FormControl('Facility'),
      textArea: new FormControl('', [
        this.customValidators.noInvalidCacheCharacters(),
        this.customValidators.noWhitespaceValidator(),
      ]),
    });
  }

  onAssignedField(rdeParameters) {
    this.theForm.get('riskCheckBox').setValue(rdeParameters.RDERiskScreen);
    this.theForm.get('patientCheckBox').setValue(rdeParameters.RDEPatrelScreen);
    this.theForm.get('employeeCheckBox').setValue(rdeParameters.RDEEmployeeScreen);
    this.theForm.get('textArea').setValue(rdeParameters.FacilityHelpText);
    this.theForm.controls['field'].setValue(rdeParameters.FacilityIsDictionary);
  }

  facilityChange(event) {
    switch (event) {
      case 'Facility': {
        this.theForm.get('textArea').setValue(this.rdeParameters.FacilityHelpText);
        this.isFieldDisable = false;
        break;
      }
      case 'EventDt': {
        this.theForm.get('textArea').setValue(this.rdeParameters.EventDateHelpText);
        this.isFieldDisable = true;
        break;
      }
      case 'AffectedInv': {
        this.theForm.get('textArea').setValue(this.rdeParameters.OccurredOnHelpText);
        this.isFieldDisable = true;
        break;
      }
      default: {
        this.theForm.get('textArea').setValue('');
      }
    }
  }

  /** Loads Help Documentation */
  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  /**Save the data */
  public saveRemoteDataEntry(): void { }
}
