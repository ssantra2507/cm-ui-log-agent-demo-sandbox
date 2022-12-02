import { Component, OnInit, ViewChild } from '@angular/core';
import { DictTerm } from 'projects/cm-midas-api';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AbstractControl, NgModel, Validators, FormGroup, FormControl, FormBuilder } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { constantRDE } from 'src/cm-core/classes/constant';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { Utilities } from '../../classes/utilities';
@Component({
  selector: 'cm-app-openremotedataentryparameter',
  templateUrl: './rde-parameter-lookup.component.html',
  styleUrls: ['./rde-parameter-lookup.component.scss'],
})
export class RdeParameterLookupComponent implements OnInit {
  /** the search form element */
  @ViewChild('searchForm') searchForm: NgModel;
  cmFunction: CMFunction;
  /** object containing message panel */
  messageRef: BsModalRef;
  /** constantRDE - constant file for constant values */
  constantRDE = constantRDE;
  /** RDE lookup Entry Form */
  theForm = this.getDefaultRdeLookupForm();
  /** Determines whether save button is Enable */
  public saveClicked = true;
  isReady: boolean = true;
  title: string = '';
  closeFormRef: BsModalRef;
  /**  Facility: Used as a search parameter  */
  remote: DictTerm = null;
  /*** @param helpService is the instance of Help Service
   * @param modalRef - Modal Object Reference which is the NGX-Bootstrap object for this modal.
   * @param fb is the form builder
   * @param modalService - Modal Service
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   */
  constructor(
    protected helpService: HelpService,
    public modalRef: BsModalRef,
    protected fb: FormBuilder,
    protected customValidators: CMValidators,
    protected modalService: BsModalService
  ) {}

  ngOnInit(): void {}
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

  /** Loads Help Documentation */

  public loadHelpDocument(): void {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  /**Save the data */
  public saveRemoteDataEntry(): void {}
}
