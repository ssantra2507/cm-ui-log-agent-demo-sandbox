import { Component, OnInit } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { RulesService } from 'src/cm-services/core/rules.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormlyBaseComponent } from '../formly-base.component';

/**
 * Formly multi-text field component
 * Handles multi-line text input with array management
 */
@Component({
  selector: 'cm-formly-field-custom-multitext',
  template: `
    <div class="col">
      <div class="row flex-nowrap" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div class="col form-icon-wrapper" [ngClass]="{ 'pe-1': !fieldData.inGrid }">
          <cm-multitext
            [parentArray]="formControl.value"
            [fgName]="fieldID"
            [cmclass]="
              ((rulesService.validationDisplayStatus$ | async) || formControl.value) && formControl.status === 'INVALID'
                ? 'form-icon-field-invalid'
                : ''
            "
            [displayField]="displayField"
            [templateItem]="templateItem"
            [disabled]="to.disabled"
            [inputDisabled]="to.disabled || fieldData.isInquiry"
            [maxlength]="fieldData?.field?.MaxLength > 0 ? fieldData?.field?.MaxLength : 255"
            [hideInsertRow]="to.hideInsertRow"
            [hideCutRow]="to.hideCutRow"
            [hideCopyRow]="to.hideCopyRow"
            [hidePasteRow]="to.hidePasteRow"
            [hideDeleteRow]="to.hideDeleteRow"
            [showDeleteButton]="to.showDeleteButton"
            [dontFillLastItem]="to.dontFillLastItem"
            [showNoEntriesMessage]="to.showNoEntriesMessage"
            (changed)="onMultiTextChange($event)"
          ></cm-multitext>
          <span
            *ngIf="
              formControl?.invalid &&
              !this.fieldData?.inGrid &&
              (formControl?.touched || formControl?.errors?.invalidCacheCharacters) &&
              !(clickedSaveForm && rulesService.validationDisplayStatus$.value)
            "
            class="text-invalid"
          >
            {{ validationError(formControl, '', false) }}
          </span>
        </div>
        <div *ngIf="!fieldData.inGrid" class="col-3 ps-3">
          <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .required {
        display: none;
      }
      .not-required {
        padding-top: 8px;
      }
      .form-icon-wrapper {
        position: relative;
      }
      .text-invalid {
        color: #dc3545;
        font-size: 0.875rem;
        margin-top: 0.25rem;
        display: block;
      }
      .form-icon-field-invalid ::ng-deep input,
      .form-icon-field-invalid ::ng-deep textarea {
        border-color: #dc3545;
      }
      .pe-1 {
        padding-right: 0.25rem;
      }
      .ps-3 {
        padding-left: 1rem;
      }
    `,
  ],
})
export class FormlyMultitextComponent extends FormlyBaseComponent implements OnInit {
  /** Validation error utility */
  public validationError = Utilities.validationError;

  /** Clicked save form flag */
  clickedSaveForm: boolean = false;

  /** Display field for multitext items */
  displayField: string = 'value';

  /** Template item structure for multitext */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  templateItem: any = { value: '' };

  /**
   * Constructor
   * @param rulesService Rules service for conditional and calculated fields
   */
  constructor(public rulesService: RulesService) {
    super();
  }

  /**
   * OnInit lifecycle hook
   */
  ngOnInit(): void {
    // Configure template item based on field configuration
    if (this.to.displayField) {
      this.displayField = this.to.displayField;
    }

    if (this.to.templateItem) {
      this.templateItem = this.to.templateItem;
    }

    // Initialize form control value if needed
    if (!this.formControl.value) {
      this.formControl.setValue([]);
    }

    // Set the custom validators - they will dynamically check mandatory state and invalid characters
    if (!this.fieldData?.inGrid) {
      this.formControl.setValidators([this.requiredArrayValidator, this.invalidCharactersArrayValidator]);
      this.formControl.updateValueAndValidity();
    }

    // Subscribe to form save event
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe((data) => {
      this.clickedSaveForm = data;
      if (!this.fieldData?.inGrid) {
        // Re-trigger validation when form is saved
        this.formControl.updateValueAndValidity();
      }
    });

    // Subscribe to mandatory status changes
    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) {
          // Re-trigger validation when mandatory status changes
          this.formControl.updateValueAndValidity();
        }
      });
  }

  /**
   * Custom required validator for FormArray
   * Checks if array has at least one item with meaningful content
   * Dynamically checks mandatory state from model
   */
  private requiredArrayValidator = (control: AbstractControl): { required: true } | null => {
    // Dynamically check if field is mandatory at validation time
    const isMandatory = this.model?.isMandatory?.get(this.fieldID);

    // If not mandatory, pass validation
    if (!isMandatory) {
      return null;
    }

    // Field is mandatory - check if it has content
    const value = control.value;

    // Handle string format (after transformation in core.service.ts)
    if (typeof value === 'string') {
      return value && value.trim().length > 0 ? null : { required: true };
    }

    // Handle array format (during editing)
    if (!value || !Array.isArray(value)) {
      return { required: true };
    }

    // Filter out items that have no content (empty rows added by fillLastItem)
    const itemsWithContent = value.filter((item) => {
      if (typeof item === 'object' && item !== null) {
        // For objects, check if any property has a non-empty value
        return Object.values(item).some((val) => {
          if (val == null) return false;
          if (typeof val === 'string') return val.trim().length > 0;
          return true; // Non-null, non-string values are considered as having value
        });
      }
      // For primitive values
      if (item == null) return false;
      if (typeof item === 'string') return item.trim().length > 0;
      return true;
    });

    // Check if at least one item has content
    return itemsWithContent.length > 0 ? null : { required: true };
  };

  /**
   * Custom validator for FormArray to check for invalid cache characters
   * This validator checks all items in the array for invalid characters (^, ~, \)
   * Returns an error with the specific characters found
   */
  private invalidCharactersArrayValidator = (control: AbstractControl): { invalidCacheCharacters: string } | null => {
    const value = control.value;

    // If value is not an array, no error
    if (!value || !Array.isArray(value)) {
      return null;
    }

    // Check each item in the array
    for (const item of value) {
      if (typeof item === 'object' && item !== null) {
        // For objects, check the displayField property
        const displayValue = item[this.displayField];
        if (displayValue && typeof displayValue === 'string') {
          const error = this.checkInvalidCharacters(displayValue);
          if (error) {
            return { invalidCacheCharacters: error };
          }
        }
      } else if (typeof item === 'string') {
        // For string values
        const error = this.checkInvalidCharacters(item);
        if (error) {
          return { invalidCacheCharacters: error };
        }
      }
    }

    return null;
  };

  /**
   * Handles multi-text change event
   * @param value Changed value from multitext control
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onMultiTextChange(value: any): void {
    // Update form control value
    this.formControl.setValue(value);
    this.formControl.markAsTouched();

    // Re-run validation immediately after value changes
    // This ensures validation state is updated when fillLastItem() adds empty rows
    this.formControl.updateValueAndValidity();

    // Trigger onChange callback
    this.onChange();
  }

  /**
   * Triggers a rule action if field has a change watch on it
   */
  onChange(): void {
    if (this.fieldData?.onChange) {
      const gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
      this.fieldData.onChange(this.field.key, gridName);
    }
  }

  /**
   * Check if a string contains invalid cache characters (^, ~, \)
   * Used by invalidCharactersArrayValidator
   * @param value String to check
   * @returns Error message string or null
   */
  private checkInvalidCharacters(value: string): string | null {
    const chars: string[] = [];

    if (value.indexOf('^') >= 0) {
      chars.push('^');
    }
    if (value.indexOf('~') >= 0) {
      chars.push('~');
    }
    if (value.indexOf('\\') >= 0) {
      chars.push('\\');
    }

    if (chars.length === 0) {
      return null;
    } else if (chars.length === 1) {
      return chars[0];
    } else if (chars.length === 2) {
      return chars[0] + ' or ' + chars[1];
    } else {
      return chars[0] + ', ' + chars[1] + ', or ' + chars[2];
    }
  }
}
