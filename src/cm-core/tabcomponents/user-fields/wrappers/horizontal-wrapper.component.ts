import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FieldWrapper } from '@ngx-formly/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FieldData, RulesService } from 'src/cm-services/core/rules.service';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { isIOSDevice } from '../../../classes/utilities';

/** component declarator for the Formly Horizontal Wrapper component */
@Component({
  selector: 'formly-horizontal-wrapper',
  template: `
    <ng-template #labelTooltip>
      <div class="container" style="word-break: break-word">
        <div class="row">{{ parseBrString(to.label | removeChars: ':') }}</div>
        <div class="row mt-2" *ngIf="to.helpText">
          <i>{{ to.helpText }}</i>
        </div>
      </div>
    </ng-template>
    <div
      class="form-group row clearfix"
      [ngStyle]="fieldData?.field?.Column && isRadioOrCheckBoxControl() ? { 'margin-top': '-5px' } : null"
      [ngClass]="
        fieldData?.field?.Column === 0
          ? isSelectControl()
            ? (getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper') +
              ' horizontal-wrapper-margin-select-ctrl'
            : (getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper') +
              ' horizontal-wrapper-margin'
          : getTooltipPlacement() === 'top'
          ? 'horizontal-wrapper'
          : 'bhorizontal-wrapper'
      "
    >
      <label
        [attr.for]="id"
        class="col-form-label col-12"
        *ngIf="to.label"
        [style.min-width]="calcWidth(fieldData.fieldWidth)"
      >
        <div
          [class]="rulesService.getHelpTextClass(to)"
          [tooltip]="labelTooltip"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [placement]="getTooltipPlacement()"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
          [innerHTML]="to.label"
          class="col-form-label-span"
          [ngClass]="{
            required: (to.required || to.dictionaryRequired) && to.hideRequiredMarker !== true,
            'pl-2': (to.required || to.dictionaryRequired) && to.hideRequiredMarker !== true
          }"
        ></div>
      </label>
      <div [style.min-width]="calcWidth(fieldData.fieldWidth)" class="col-12">
        <ng-template #fieldComponent> </ng-template>
      </div>
    </div>
    <div class="row validation-row pl-2" *ngIf="hasValidationError | async">
      <div class="col-form-label pl-0 pr-1" [ngClass]="fieldData.promptWidth" *ngIf="to.label"></div>

      <div
        *ngIf="!field.formControl.valid && !to.disabled"
        class="col-12 pl-4 invalid-feedback formly-text-invalid d-block"
      >
        <formly-validation-message [field]="field"></formly-validation-message>
        <div *ngIf="!field.formControl.errors">This field is invalid</div>
      </div>
    </div>
  `,
  styles: [
    `
      .col-form-label {
        white-space: normal;
        padding-right: 2rem;
        word-break: break-word;
        max-width: 80%;
      }
      .col-form-label-span {
        display: block;
        white-space: normal;
        width: 98%;
        max-width: 98%;
        width: auto;
        display: inline-block;
      }
      :host(.custom-control-label) {
        color: blue;
      }

      .horizontal-wrapper {
        padding-left: 10px;
        margin-bottom: 0px;
        margin-top: 10px;
      }

      .horizontal-wrapper-margin {
        margin-top: 5px;
      }

      .horizontal-wrapper-margin-select-ctrl {
        margin-top: 10px;
      }

      .label-tool-tip {
        font-weight: bold;
        text-decoration: underline dashed;
        text-decoration-thickness: 1px;
        text-underline-offset: 1px;
      }

      .label-tool-tip:hover {
        color: grey;
      }

      .error-message {
        margin-left: 6px;
      }

      .bhorizontal-wrapper {
        padding-left: 10px;
        margin-bottom: 0px;
        margin-top: 10px;
      }
      ::ng-deep .horizontal-wrapper .tooltip {
        will-change: inherit !important;
        display: flex !important;
        flex-direction: row;
        transform: translate3d(0px, -81%, 0px) !important;
        top: 0% !important;
      }
      ::ng-deep .bhorizontal-wrapper .tooltip {
        will-change: inherit !important;
        display: flex !important;
        flex-direction: row;
        transform: translate3d(0px, 0px, 0px) !important;
        top: 60% !important;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})

/** Export class for HorizontalWrapper Component */
export class HorizontalWrapperComponent extends FieldWrapper implements OnInit {
  /** Constructor for current instance
   * @param rulesService is the rules service which contains the rules logic for conditional and calculated fields
   * @param fieldRulesService is the instance of Field Rules Service
   */
  constructor(public rulesService: RulesService, public fieldRulesService: FieldRulesService) {
    super();
  }
  /** Field data of formly text component */
  fieldData: FieldData;
  /** Used for field types */
  baseFieldTypes = BaseFieldTypes;

  isIOSDevice = isIOSDevice;

  /**Observable of boolean to show the validation message for validation error in the control */
  hasValidationError: Observable<boolean> = this.rulesService.validationDisplayStatus$.pipe(
    map((validationDisplayStatus) => {
      return (
        this.showErrMsgForCommentAndWordProcessing() &&
        // TextSingle validation errors are shown during data entry via formly-text component with exception of 'field required'
        (this.fieldData.fieldType !== this.baseFieldTypes.TextSingle ||
          (this.fieldData.fieldType === this.baseFieldTypes.TextSingle && this.field?.formControl?.errors?.required)) &&
        (validationDisplayStatus ||
          (this.field.formControl.value && this.fieldData.isDisplayValidation && validationDisplayStatus === false))
      );
    })
  );

  /** triggers on init */
  ngOnInit() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const field: any = this.field;
    this.fieldData = field.data;

    if (!this.fieldData.promptWidth && !this.fieldData.field?.Column) {
      this.fieldData.promptWidth = this.fieldData.inGroup ? 'col-4' : 'col-2';
    }
    this.fieldRulesService.showHideFieldRulesIcon(this.fieldData);
  }

  /** Conditional field data formatting
   * @returns offset and margin settings based on presence of field label
   */
  public offsetValue(): string {
    if (!this.fieldData.promptWidth && !this.fieldData.field?.Column) {
      this.fieldData.promptWidth = this.fieldData.inGroup ? 'col-4' : 'col-2';
    }
    return this.to.label && !this.fieldData.field?.Column
      ? 'offset-sm-' + this.fieldData.promptWidth.split('-').pop()
      : 'mt-3';
  }

  /**
   * show error message for comment and word processing fields
   * @returns true if the baseFieldTypes is Comments or WordProcessing and error is other than invalidCacheCharacters
   */
  public showErrMsgForCommentAndWordProcessing(): boolean {
    return (
      (this.fieldData.fieldType !== this.baseFieldTypes.Comments ||
        (this.fieldData.fieldType === this.baseFieldTypes.Comments &&
          !this.field?.formControl?.errors?.invalidCacheCharacters)) &&
      (this.fieldData.fieldType !== this.baseFieldTypes.WordProcessing ||
        (this.fieldData.fieldType === this.baseFieldTypes.WordProcessing &&
          !this.field?.formControl?.errors?.invalidCacheCharacters))
    );
  }

  /** parseBrString - Parse the string contains br tag to new line
   * @param input is input string contains br tag
   * @returns string
   */
  public parseBrString(input: string): string {
    return input.replace(new RegExp(/<br\s*[\/]?>/gi), '\n');
  }
  /**
   * isSelectControl - to check if the control is a select control
   * @returns boolean
   */
  public isSelectControl(): boolean {
    if (this.fieldData.inGrid) return false;

    switch (this.fieldData.fieldType) {
      case this.baseFieldTypes.SelectSingleFromLookup:
      case this.baseFieldTypes.SelectMultipleFromLookup:
      case this.baseFieldTypes.SelectSingleFromList:
      case this.baseFieldTypes.SelectMultipleFromList:
        return true;
      default:
        return false;
    }
  }

  private tooltipPosition: string;

  /**return the tooltip placement */
  public getTooltipPlacement() {
    if (!this.tooltipPosition) {
      this.tooltipPosition = this.rulesService.getTooltipPlacement(this.field?.key as string);
    }
    return this.tooltipPosition;
  }

  /**
   * Check the fieldtype is Radio or checkbox
   * @returns true if radio or checkbox control outside grid
   */
  public isRadioOrCheckBoxControl(): boolean {
    if (this.fieldData.inGrid) return false;

    switch (this.fieldData.fieldType) {
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoUnknownBlank:
      case BaseFieldTypes.RadioGroup:
      case BaseFieldTypes.CheckBox:
        return true;
      default:
        return false;
    }
  }
  /**
   * calculate and restrict the width in case of multi column layout
   * @param elementWidth - prompt/field width
   * @returns width in px
   */
  public calcWidth(elementWidth: string): string {
    return this.fieldData?.field?.Column === 0
      ? this.fieldData.promptWidth
      : `${Math.min(280, parseInt(elementWidth))}px`;
  }
}
