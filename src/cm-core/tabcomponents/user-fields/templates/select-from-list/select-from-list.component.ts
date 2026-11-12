import { Component, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { NgSelectComponent } from '@ng-select/ng-select';
import { BaseFieldTypes, DictLookupResults } from 'projects/cm-midas-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { DictionaryService } from 'src/cm-services/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { tap, filter } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';

interface option {
  label: string;
  value: number;
  code: string;
}

@Component({
  standalone: false,
  selector: 'cm-core-select-from-list',
  templateUrl: './select-from-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./select-from-list.component.scss'],
})
export class SelectFromListComponent extends FormlyBaseComponent implements OnInit {
  /** View child of formly select component */
  @ViewChild('select') select: NgSelectComponent;
  fieldValue: string;
  gridName: string = '';

  /** constructor for the User Fields Component
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param rulesService is the instance of Rules Service
   * @param fieldRulesService is the rules service which contains the rules logic for conditional and calculated fields
   */
  constructor(
    private dictionaryService: DictionaryService,
    public rulesService: RulesService,
    public fieldRulesService: FieldRulesService
  ) {
    super();
  }

  /** Initialization of User Fields Select component */
  ngOnInit() {
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
    this.getOptions();
    this.fieldRulesService.showHideFieldRulesIcon(this.fieldData);
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe(() => {
      if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });
    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });

    if (
      this.fieldData?.parentFieldID === this.rulesService?.gridNewRowFields?.GridName &&
      this.rulesService?.gridNewRowFields?.GridFields.indexOf(this.fieldID) > -1 &&
      this.fieldData?.onChange
    ) {
      setTimeout(() => {
        this.onChange();
      }, 1000);
    }

    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe(() => {
      /** Note: this is temporary work around for mandatory validation not working. Please remove when fixed. */
      Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });
    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });
  }
  /** Get dropdown contents from service */
  private getOptions() {
    if (this.field.templateOptions.queryParams) {
      this.dictionaryService
        .getDictionaryLookup(this.field.templateOptions.queryParams)
        .pipe(
          tap((response) => {
            this.field.templateOptions.options = this.parseDictionary(response);
          })
        )
        .subscribe();
    }
  }

  /** Parse results from dictionary API call */
  parseDictionary(dictionaryResponse: DictLookupResults): option[] {
    const array: option[] = [];
    if (dictionaryResponse?.Results) {
      for (const dictRecord of dictionaryResponse.Results.Dict) {
        array.push({ label: dictRecord.DisplayValue, value: dictRecord.OID, code: dictRecord.Code });
      }
    }
    return array;
  }
  /**
   * Returns CSS class for FormlySelect field UI Validations like required or invalid
   * @param ruleServiceCheck rulesService.validationDisplayStatus$ |async
   * @returns string
   */
  protected getFormlySelectCSS(ruleServiceCheck: boolean): string {
    let cssStyle = '';
    if (ruleServiceCheck) {
      if (Array.isArray(this.formControl?.value)) {
        if (this.formControl?.value?.length === 0 && this.formControl?.status === 'INVALID') {
          cssStyle = 'select-field-invalid form-icon-field-invalid';
        }
      } else if (!this.formControl?.value && this.formControl?.status === 'INVALID') {
        cssStyle = 'select-field-invalid form-icon-field-invalid';
      }
    }
    return cssStyle;
  }

  /** Get the Selected Field Values for the Single and Multi Select values in Inquiry mode
   * returns string
   */
  protected getSelectFieldValues(): string {
    this.fieldValue = '';
    // Get Field Type (for Grid Data this stored within model)
    const fieldType = this.fieldData?.fieldType
      ? this.fieldData.fieldType
      : this.fieldData?.model
      ? this.fieldData.model.fieldType?.get(this.fieldData.fieldID)
      : '';
    if (this.field !== undefined) {
      if (this.fieldData && fieldType === BaseFieldTypes.SelectSingleFromList) {
        // Non-Grid data stored in defaultValue
        if (this.field.defaultValue !== 'undefined' && this.field.defaultValue != null) {
          if (this.field.defaultValue.length > 0) {
            for (let _defaultValue of this.field.defaultValue) {
              this.fieldValue += _defaultValue.label + '  ';
            }
            return this.fieldValue;
          }
          if (this.field.defaultValue.label != null) {
            return (this.fieldValue = this.field.defaultValue.label as string);
          }
        } else if (this.field.formControl?.value?.label) {
          return (this.fieldValue = this.field.formControl.value.label as string);
        }
      } else if (
        this.fieldData &&
        (this.fieldData.fieldType === BaseFieldTypes.YesNo ||
          this.fieldData.fieldType === BaseFieldTypes.YesNoBlank ||
          this.fieldData.fieldType === BaseFieldTypes.YesNoNABlank ||
          this.fieldData.fieldType === BaseFieldTypes.YesNoUnknown ||
          this.fieldData.fieldType === BaseFieldTypes.YesNoUnknownBlank)
      ) {
        if (
          (this.field.templateOptions?.selectedValue !== undefined &&
            this.field.templateOptions?.selectedValue !== 'undefined' &&
            this.field.templateOptions?.selectedValue !== null) ||
          this.field.formControl?.value?.label
        ) {
          return (this.fieldValue =
            //in case of default row the formcontrol value is null, considering null as '' blank/ in case the formcontrol is null/undefined nullish coalesing will handle
            (this.field.formControl?.value === null ? '' : (this.field.formControl?.value?.label as string)) ??
            (this.field.templateOptions?.selectedValue as string));
        }
      } else if (this.fieldData && this.field) {
        if (this.field.formControl?.value) {
          return (this.fieldValue = this.field.formControl.value as string);
        } else if (this.field.formControl?.value?.label) {
          return (this.fieldValue = this.field.formControl.value.label as string);
        }
      }
    }

    return this.fieldValue;
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.fieldData?.parentFieldID);
    }
  }
}
