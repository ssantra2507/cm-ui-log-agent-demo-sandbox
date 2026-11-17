import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { FieldWrapper } from '@ngx-formly/core';
import { BaseFieldTypes } from 'projects/cm-midas-api/model/baseFieldTypes';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FieldData, RulesService } from 'src/cm-services/core/rules.service';
import { isIOSDevice, hasRealTimeValidation } from '../../../classes/utilities';

/**
 * Multi-Text Wrapper Component
 * Wrapper for multi-text control with validation support
 */
@Component({
  standalone: false,
  selector: 'formly-multi-text-wrapper',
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
        [attr.for]="id !== '' ? id + '_formField' : '_formField'"
        class="col-form-label"
        *ngIf="to.label"
        [style.min-width]="calcWidth(fieldData.promptWidth)"
        [ngClass]="{ 'col-12': true, 'label-disabled': isFieldDisabled }"
      >
        <div
          [class]="rulesService.getHelpTextClass(to)"
          [tooltip]="to?.helpText !== '' ? '' : labelTooltip"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [placement]="getTooltipPlacement()"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
          [innerHTML]="getLabel(to.label)"
          class="col-form-label-span"
          [ngClass]="{
            required: (to.required || to.dictionaryRequired) && to.hideRequiredMarker !== true && !isFieldDisabled,
            'ps-2': (to.required || to.dictionaryRequired) && to.hideRequiredMarker !== true && !isFieldDisabled
          }"
        ></div>
        <sympl-icon
          *ngIf="to?.helpText !== ''"
          name="si-info-square"
          size="sm"
          [ngClass]="isFieldDisabled ? 'icon-disabled' : 'clickable'"
          class="ml-2 mt-1"
          [tooltip]="to?.helpText !== '' && !isFieldDisabled ? labelTooltip : ''"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [placement]="getTooltipPlacement()"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
        >
        </sympl-icon>
      </label>
      <div [style.min-width]="calcWidth(fieldData.fieldWidth)" [ngClass]="{ 'col-12': true }">
        <ng-template #fieldComponent> </ng-template>
      </div>
    </div>
    <div class="row validation-row ps-2" *ngIf="hasValidationError | async">
      <div
        *ngIf="!field.formControl.valid && !isFieldDisabled"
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
      .label-disabled {
        opacity: 0.6;
        color: #6c757d;
        cursor: not-allowed;
      }
      .icon-disabled {
        opacity: 0.5;
        cursor: not-allowed;
        pointer-events: none;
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
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class MultiTextWrapperComponent extends FieldWrapper implements OnInit {
  /** Field data of formly multi-text component */
  fieldData: FieldData;

  /** Used for field types */
  baseFieldTypes = BaseFieldTypes;

  /** iOS device detection */
  isIOSDevice = isIOSDevice;

  /** Check if field is disabled from model */
  get isFieldDisabled(): boolean {
    const fieldKey = this.field?.key as string;
    const isDisabledFromModel = this.rulesService?.context?.theModel?.isDisabled?.get(fieldKey) ?? false;
    return this.to.disabled || isDisabledFromModel;
  }


  /**
   * Observable of boolean to show validation errors
   */
  hasValidationError: Observable<boolean> = this.rulesService.validationDisplayStatus$.pipe(
    map((validationDisplayStatus) => {
      return (
        this.showErrMsgForTextMultiple() &&
        // real-time validation errors are shown during data entry with exception of 'field required'
        (!hasRealTimeValidation(this.fieldData?.fieldType) ||
          (hasRealTimeValidation(this.fieldData?.fieldType) && this.field?.formControl?.errors?.required) ||
          this.field?.formControl?.hasError) &&
        (validationDisplayStatus ||
          (this.field?.formControl?.value && this.fieldData?.isDisplayValidation && validationDisplayStatus === false))
      );
    })
  );

  /** Tooltip position cache */
  private tooltipPosition: string;

  /**
   * Constructor
   * @param rulesService Rules service for rule execution
   * @param fieldRulesService Field rules service
   * @param sanitizer DOM sanitizer for safe HTML
   */
  constructor(
    public rulesService: RulesService,
    public fieldRulesService: FieldRulesService,
    public sanitizer: DomSanitizer
  ) {
    super();
  }

  /**
   * Angular lifecycle hook - OnInit
   */
  ngOnInit(): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const field: any = this.field;
    this.fieldData = field.data;

    // Set default prompt width if not specified
    if (!this.fieldData.promptWidth && !this.fieldData.field?.Column) {
      this.fieldData.promptWidth = this.fieldData.inGroup ? 'col-4' : 'col-2';
    }

    // Initialize field rules icon visibility
    this.fieldRulesService.showHideFieldRulesIcon(this.fieldData);
  }

  /**
   * Show error message for text multiple fields
   * @returns true if should show error message
   */
  public showErrMsgForTextMultiple(): boolean {
    return this.fieldData.fieldType === this.baseFieldTypes.TextMultiple;
  }

  /**
   * Parse BR string to new line
   */
  public parseBrString(input: string): string {
    return input?.replace(new RegExp(/<br\s*[\/]?>/gi), '\n') || '';
  }

  /**
   * Get tooltip placement
   */
  public getTooltipPlacement(): string {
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

  /**
   * Get label with safe HTML. Memoized on the label string for the same reason as
   * `HorizontalWrapperComponent.getLabel`: a new wrapper per call is a "changed" `[innerHTML]` binding on
   * every change-detection pass, so the label was re-parsed on each one.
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
   * Calculate width based on field data
   */
  public calcWidth(elementWidth: string): string {
    return this.fieldData?.field?.Column === 0 ? this.fieldData.promptWidth : `${Math.min(280, parseInt(elementWidth))}px`;
  }
}
