import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FieldWrapper } from '@ngx-formly/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FieldData, RulesService } from 'src/cm-services/core/rules.service';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { map } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { isIOSDevice, hasRealTimeValidation } from '../../../classes/utilities';

/** component declarator for the Formly Horizontal Wrapper component */
@Component({
  standalone: false,
  selector: 'formly-horizontal-wrapper',
  template: `
    <ng-template #labelTooltip>
      <div class="container" style="word-break: break-word">
        <div class="row" [innerHTML]="parseBrString(to.label | removeChars : ':')"></div>
        <div class="row mt-2" *ngIf="to?.helpText">
          <i>{{ to?.helpText }}</i>
        </div>
      </div>
    </ng-template>
    <div
      class="form-group row clearfix"
      [ngClass]="
        fieldData?.field?.Column === 0 && isSelectControl() && getTooltipPlacement() === 'top'
          ? 'horizontal-wrapper'
          : 'bhorizontal-wrapper'
      "
    >
      <label
        [attr.for]="id !== '' ? id + '_formField' : _formField"
        class="col-form-label"
        *ngIf="to.label || fieldData.fieldType === 'CheckBox'"
        [style.min-width]="fieldData.fieldType !== 'CheckBox' ? calcWidth(fieldData.promptWidth) : ''"
        [ngClass]="{
          'col-12': fieldData.fieldType !== 'CheckBox',
          'ps-0 custom-checkbox-padding': fieldData.fieldType === 'CheckBox'
        }"
      >
        <div *ngIf="fieldData.fieldType === 'CheckBox'" [ngClass]="{ 'no-prompt': to.label === '' }">
          <ng-template #fieldComponent> </ng-template>
        </div>
        <div
          [class]="rulesService.getHelpTextClass(to)"
          [tooltip]="to?.helpText !== '' ? '' : labelTooltip"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [placement]="getTooltipPlacement()"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
          [innerHTML]="getLabel(to.label)"
          class="col-form-label-span"
          [ngClass]="{
            required: (to.required || to.dictionaryRequired) && to.hideRequiredMarker !== true,
            'ps-2': (to.required || to.dictionaryRequired) && to.hideRequiredMarker !== true
          }"
          [ngStyle]="{ 'max-width': fieldData.fieldType === 'CheckBox' ? 'fit-content' : '' }"
        ></div>
        <sympl-icon
          *ngIf="to?.helpText !== '' && fieldData.fieldType !== 'CheckBox'"
          name="si-info-square"
          size="sm"
          class="clickable ml-2 mt-1"
          [tooltip]="to?.helpText !== '' ? labelTooltip : ''"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [placement]="getTooltipPlacement()"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
        >
        </sympl-icon>
      </label>
      <div
        [style.min-width]="calcWidth(fieldData.fieldWidth)"
        [ngClass]="{ 'col-12': fieldData.fieldType !== 'CheckBox', 'no-prompt': to.label === '' }"
      >
        <ng-template #fieldComponent> </ng-template>
      </div>
    </div>
    <div class="row validation-row ps-2" *ngIf="hasValidationError | async">
      <div
        *ngIf="
          !field.formControl.valid &&
          !to.disabled &&
          (field.formControl.errors?.required || !['WordProcessing', 'Comments'].includes(fieldData.fieldType))
        "
        class="col-12 ps-4 invalid-feedback formly-text-invalid d-block"
      >
        <formly-validation-message [field]="field"></formly-validation-message>

        <div *ngIf="!field.formControl.errors">This field is invalid</div>
      </div>
    </div>
  `,
  styles: [
    `
      .column-label {
        padding-bottom: 0.4375rem;
        padding-top: 0.9375rem;
        margin-bottom: 0;
      }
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
      }

      .bhorizontal-wrapper {
        padding-left: 10px;
        margin-bottom: 0px;
        padding-top: 10px;
      }

      .custom-checkbox-padding {
        padding-bottom: 0px !important;
        display: flex;
        align-items: center;
      }
      .no-prompt {
        padding-top: calc(0.375rem + 1px);
      }
      .label-tool-tip {
        font-weight: bold;
        text-decoration-thickness: 1px;
        text-underline-offset: 1px;
      }

      .error-message {
        margin-left: 6px;
      }

      ::ng-deep .horizontal-wrapper .ui-radiobutton-label {
        margin: -1px 10px 8px 0.2em;
      }
      ::ng-deep .bhorizontal-wrapper .ui-radiobutton-label {
        margin: -1px 10px 8px 0.2em;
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
      .imp-label.fa {
        color: #0047ba;
        padding-left: 5px;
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
  constructor(
    public rulesService: RulesService,
    public fieldRulesService: FieldRulesService,
    public sanitizer: DomSanitizer
  ) {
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
        // real-time validation errors are shown during data entry via formly-text component with exception of 'field required'
        (!hasRealTimeValidation(this.fieldData.fieldType) ||
          (hasRealTimeValidation(this.fieldData.fieldType) && this.field?.formControl?.errors?.required) ||
          this.field?.formControl?.hasError) &&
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
      this.fieldData.fieldType !== this.baseFieldTypes.Comments ||
      (this.fieldData.fieldType === this.baseFieldTypes.Comments &&
        !this.field?.formControl?.errors?.invalidCacheCharacters) ||
      this.fieldData.fieldType !== this.baseFieldTypes.WordProcessing ||
      (this.fieldData.fieldType === this.baseFieldTypes.WordProcessing &&
        !this.field?.formControl?.errors?.invalidCacheCharacters)
    );
  }

  /** parseBrString - Parse the string contains br tag to new line
   * @param input is input string contains br tag
   * @returns string
   */
  public parseBrString(input: string) {
    return input.replace(new RegExp(/<br\s*[\/]?>/gi), '\n');
  }

  private tooltipPosition: string;

  /**return the tooltip placement */
  public getTooltipPlacement() {
    if (!this.tooltipPosition) {
      this.tooltipPosition = this.rulesService.getTooltipPlacement(this.field?.key as string);
      if (this.to?.helpText !== '') {
        return (this.tooltipPosition = 'right');
      }
    }
    return this.tooltipPosition;
  }
  /** `getLabel`'s last input, so an unchanged label hands back the same `SafeHtml` instance */
  private lastLabel: string;
  /** `getLabel`'s last output */
  private lastLabelHtml: SafeHtml;

  //*if any tag in label contains style attribute it is not recognizing by innerHTML so by using the below method we can able to render the styles */
  /**
   * Memoized on the label string. This is an `[innerHTML]` template binding, and Angular compares bindings
   * by reference: a fresh `bypassSecurityTrustHtml` wrapper on every call reads as a changed value, so every
   * change-detection pass rewrote — and re-parsed — every field's label. On a 1000-field preview that held
   * the main thread near 100% for as long as the preview stayed open.
   * @param label - the field's label HTML
   * @returns the label as trusted HTML; the same instance for as long as the label is unchanged
   */
  public getLabel(label: string): SafeHtml {
    if (label !== this.lastLabel || !this.lastLabelHtml) {
      this.lastLabel = label;
      this.lastLabelHtml = this.sanitizer.bypassSecurityTrustHtml(label);
    }
    return this.lastLabelHtml;
  }
  /**
   * Check the fieldtype is Radio Group
   * @returns true if radio control outside grid
   */
  public isRadioControl(): boolean {
    if (this.fieldData.inGrid) return false;

    switch (this.fieldData.fieldType) {
      case BaseFieldTypes.YesNo:
      case BaseFieldTypes.YesNoBlank:
      case BaseFieldTypes.YesNoNABlank:
      case BaseFieldTypes.YesNoUnknown:
      case BaseFieldTypes.YesNoUnknownBlank:
      case BaseFieldTypes.RadioGroup:
        return true;
      default:
        return false;
    }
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

  /**
   * Check the fieldtype is Select Multiple
   * @returns true if select multiple control outside grid
   */
  public isSelectMultiple(): boolean {
    if (this.fieldData.inGrid) return false;

    switch (this.fieldData.fieldType) {
      case BaseFieldTypes.SelectMultipleFromLookup:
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
