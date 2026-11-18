import { Component, ElementRef, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GridCommentComponent } from 'src/cm-core/modal/gridcomment/gridcomment.component';
import { BaseFieldTypes } from 'projects/cm-midas-api';
import { RulesService } from 'src/cm-services/core/rules.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { filter, timer } from 'rxjs';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { FormlyBaseComponent } from '../formly-base.component';

/** Component declaration */
@Component({
  standalone: false,
  selector: 'cm-formly-comments',
  templateUrl: './formly-comments.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./formly-comments.component.scss'],
})
/** Export Class for FormlyCommentsComponent */
export class FormlyCommentsComponent extends FormlyBaseComponent implements OnInit {
  /** spellCheckerInit - boolean to determine whether or not to run spellchecker */
  spellCheckerInit = false;

  /** object containing modal panel */
  commentModalRef: BsModalRef;

  /** Secure Comments Display */
  secureCommentsDisplay = '';
  gridName: string = '';
  commentCss: string = '';
  nospellCheck: boolean;
  clikedsaveForm: boolean = false;

  /** host element, used to scope DOM lookups to this field's own subtree */
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  /** constructor method for the Comments Component
   * @param authenticationService is the authentication service
   * @param modalService is the modal service
   * @param rulesService Instance of Rules Service
   * @param elRef ElementRef for scoping DOM queries to this component (AB#1706527)
   */
  constructor(
    private authenticationService: AuthenticationService,
    public modalService: BsModalService,
    public rulesService: RulesService,
    private uiControlService: UIControlComponentService,
    private elRef: ElementRef
  ) {
    super();
  }

  public fieldDataTypeProp: BaseFieldTypes = BaseFieldTypes.Comments;

  /** Run spellcheck on init */
  ngOnInit(): void {
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';

    if (this.field?.data?.field?.FieldHeight && !this.fieldData?.inGrid) {
      this.subSink.sink = timer(10).subscribe(() => {
        // AB#1706527: Scope the textarea query to this component's host element instead of the entire document.
        // The global document.querySelector('textarea') was hitting the first textarea in the DOM (e.g., the
        // Injury/Illness Description field) instead of this User Fields comment control, causing a phantom
        // duplicate textarea to appear when switching tabs.
        const textarea = this.elRef.nativeElement.querySelector('textarea');
        textarea?.setAttribute(
          'style',
          'height: ' +
            this.field?.data?.field?.FieldHeight +
            'px; overflow-y: hidden;width: ' +
            this.field?.data?.field?.FieldWidth +
            'px !important;'
        );
      });
    }
    if (this.field) {
      this.fieldDataTypeProp = this.fieldData?.field?.Type;
      this.nospellCheck = this.formControl.value ? false : true;
      this.subSink.sink = this.uiControlService.GenericUF.subscribe((skipForDeferedModule) => {
        if (!skipForDeferedModule) {
          this.checkSpelling();
        }
      });
      if (this.fieldData?.isSecureComments) {
        if (this.formControl && this.formControl?.value) {
          this.secureCommentsDisplay =
            this.formControl.value.indexOf('---') !== -1
              ? this.formControl.value.split('---')[2]
              : this.formControl.value;
        }

        this.subSink.sink = this.formControl.valueChanges.subscribe((value) => {
          if (value) {
            this.secureCommentsDisplay = value.indexOf('---') !== -1 ? value.split('---')[2] : value;
          } else {
            this.secureCommentsDisplay = '';
          }
        });
      }
    }
    this.subSink.sink = this.rulesService?.formsaveclickedStatus
      ?.pipe(filter((data: boolean) => data))
      ?.subscribe(() => {
        this.clikedsaveForm = true;
        this.commentCss = this.formControl?.invalid ? 'form-icon-field-invalid' : '';
        /** Note: this is temporary work around for mandatory validation not working. Please remove when fixed. */
        if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });
    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });
  }
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.gridName);
    }
  }

  /** check spelling
   * Skipped on Focus study: the inner cm-comment wires Keyoti itself — a shared refresh when it gets a value
   * without focus (on load, or filled by a rule/template), and on focus when the user types into it — and a
   * refresh here on load / every (changed) would re-check every comment textbox on the page again.
   */
  checkSpelling() {
    if (!this.spellCheckerInit && !Utilities.isFocusStudyRoute()) {
      Utilities.refreshKeyotiControls();
      this.spellCheckerInit = true;
    }
  }

  /**
   * Returns CSS class for Formly Comments field UI Validations like rquired, invalid etc
   * @param ruleServiceCheck rulesService.validationDisplayStatus$ |async
   * @returns string
   */
  protected getFormlyCommentsCSS(ruleServiceCheck: boolean): string {
    const isMandatoryAndEmpty = Utilities.checkMandatoryAndEmpty(
      this.formControl,
      this.model,
      this.fieldID,
      this.fieldData?.inGrid,
      this.clikedsaveForm,
      ruleServiceCheck
    );

    if (!this.fieldData.isSecureComments) {
      const commentsFieldCSS =
        (ruleServiceCheck || this.formControl?.value) &&
        (this.formControl?.status === 'INVALID' || isMandatoryAndEmpty)
          ? 'form-icon-field-invalid'
          : 'form-icon-field';
      return `form-control textarea-default-size ${commentsFieldCSS} ${this.commentCss}`;
    } else {
      return `textarea-default-size ${this.commentCss}`;
    }
  }

  /**
   * Handles comment icon click
   */
  onCommentIconClick() {
    const modalOptions = Utilities.getModalOptions<GridCommentComponent>(
      {
        title: this.field?.data?.field?.Prompt || this.field?.data?.fieldName,
        subTitle: '',
        formControl: this.formControl,
        fieldData: this.fieldData,
        field: this.field,
      },
      'grid-comment-modal'
    );
    this.commentModalRef = this.modalService.show(GridCommentComponent, modalOptions);
    const finishedSubscriber = this.commentModalRef.content.savedComment.subscribe(() => {
      if (this.commentModalRef.content.savedComment) {
        if (this.formControl?.value !== null) {
          this.formControl.setValue(this.formControl.value);
          this.secureCommentsDisplay = this.formControl.value?.split('---')[2] ?? this.formControl.value;
        }
      }
      finishedSubscriber.unsubscribe();
    });
  }

  /**accessing securecomments and displaying it in control */
  public secureCommentsDisplayVal() {
    const securecommentsValue =
      this.formControl && this.formControl?.value !== null
        ? this.formControl?.value?.split('---')[2] ?? this.formControl?.value
        : '';
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return securecommentsValue;
  }
}
