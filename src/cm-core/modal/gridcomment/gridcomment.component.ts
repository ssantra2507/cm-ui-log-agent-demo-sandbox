import { Component, EventEmitter, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { AuthenticationService } from 'src/cm-services/public-api';

/** class declarator for GridCommentComponent */
@Component({
  standalone: false,
  selector: 'cm-core-grid-comment',
  templateUrl: './gridcomment.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./gridcomment.component.scss'],
})

/** class declarator for GridCommentComponent */
export class GridCommentComponent implements OnInit {
  /** Notify parent of action */
  @Output() savedComment = new EventEmitter<boolean>();
  /** the title of the form */
  title = 'Comments';
  /** the sub title */
  subTitle = '';

  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  spellCheckerInit = false;

  /** Field data of formly comments component */
  fieldData;

  /**  The formControl for the comment */
  formControl;

  /** The field */
  field;

  /** Initial Value */
  initialValue;

  /** isValid boolean for valid state of control */
  isValid = true;

  /** constructor method for the message dialog
   * @param authenticationService is the Auth Service
   * @param modalRef is the NGX Bootstrap Modal dialog object
   * @param modalService is the Modal Service
   */
  constructor(
    private authenticationService: AuthenticationService,
    public modalRef: BsModalRef,
    public modalService: BsModalService
  ) {}

  public fieldDataTypeProp: BaseFieldTypes = BaseFieldTypes.Comments;

  /** ngOnInit method for GridCommentComponent */
  ngOnInit() {
    this.initialValue = this.formControl.value;
    this.fieldDataTypeProp = this.fieldData?.field?.Type;
  }

  /** close - closes the form without saving  */
  close() {
    this.formControl.setValue(this.initialValue);

    this.savedComment.emit(false);
    for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
      this.modalService.hide(i);
    }
    this.modalRef.hide();
  }

  /** save - save the form  */
  save() {
    if (this.formControl.valid) {
      this.savedComment.emit(true);
      for (let i = 1; i <= this.modalService.getModalsCount(); i++) {
        this.modalService.hide(i);
      }
      this.modalRef.hide();
    }
  }

  /** check spelling */
  checkSpelling() {
    if (!this.spellCheckerInit) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.fieldData.inGrid ? this.fieldData.parentFieldID : '');
    }
  }

  /**
   * Returns CSS class
   * @param status  Form control status
   * @param isSecureComments  Boolean for secure comments
   */
  getCSS(status: string, dirty: boolean, isSecureComments: boolean) {
    let css = '';
    if (isSecureComments) {
      css = `comment form-control ${status === 'INVALID' && dirty ? 'form-icon-field-invalid' : 'form-icon-field'}`;
    } else {
      css = `form-control ${status === 'INVALID' && dirty ? 'form-icon-field-invalid h-300' : 'form-icon-field h-300'}`;
    }
    return css;
  }

  /**
   * Handles change in comment component
   */
  onChanged() {
    this.formControl.updateValueAndValidity();
  }

  /**
   * Handles change in comment component
   */
  onValidated(isValid: boolean) {
    this.isValid = isValid;
  }
}
