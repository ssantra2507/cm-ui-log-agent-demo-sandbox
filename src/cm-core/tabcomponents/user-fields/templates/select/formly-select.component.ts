import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { NgSelectComponent } from '@ng-select/ng-select';
import _trimEnd from 'lodash/trimEnd';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { BaseFieldTypes, Dictionary } from 'projects/cm-midas-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { CoreService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { filter } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormlyBaseComponent } from '../formly-base.component';

/** component declarator for the Formly select input */
@Component({
  standalone: false,
  selector: 'app-user-fields-select',
  templateUrl: './formly-select.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./formly-select.component.scss'],
})

/** Export class for FormlySelect Component */
export class FormlySelectComponent extends FormlyBaseComponent implements OnInit, OnDestroy {
  /** View child of formly select component */
  @ViewChild('select') select: NgSelectComponent;
  /** Field data of formly text component */
  fieldValue: string;
  gridName: string = '';
  /** dictionary list is the dictionary enumeration object's object reference ued for identifying which dictionary is being accessed */
  dictionaryList = DictionaryEnum;
  /** dictionary key */
  dictionaryKey: string;
  /** dictionary Lookup ID */
  LookupID: string;
  /** dictSort ID */
  SortID: string;
  /** template for the multiselect control */
  defaultTemplate = {};
  /** Filter and FilterParams for Dictionary Lookup */
  filter: string = '';
  filterParams: string = '';

  showInvalidField: boolean = false;

  /** constructor for the User Fields Component
   * @param dictionaryService is the service that provides database calls for dictionary fetches
   * @param rulesService is the instance of Rules Service
   * @param fieldRulesService is the rules service which contains the rules logic for conditional and calculated fields
   */
  constructor(
    private coreService: CoreService,
    public rulesService: RulesService,
    public fieldRulesService: FieldRulesService,
    private rdeService: RdeService,
    private cdRef: ChangeDetectorRef,
    protected customValidators: CMValidators
  ) {
    super();
  }
  /** Initialization of User Fields Select component */
  ngOnInit() {
    // Update the template using the fieldID
    this.defaultTemplate[this.fieldID] = [''];
    this.defaultTemplate[this.fieldID + 'Name'] = '';

    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
    this.fieldRulesService.showHideFieldRulesIcon(this.fieldData);

    // User Fields has the value for multi-selects in the defaultValue.
    // Apply it only once - on re-creation (parent tab hidden/shown) the formControl already holds the live value.
    if (this.field.defaultValue?.length > 0 && !this.isInitialValueApplied) {
      let valueArray = [];
      // eslint-disable-next-line @typescript-eslint/prefer-for-of
      for (let i = 0; i < this.field.defaultValue.length; i++) {
        valueArray.push({});
      }
      for (let i = 0; i < this.field.defaultValue.length; i++) {
        valueArray[i][this.fieldID] = this.field.defaultValue[i];
        valueArray[i][this.fieldID + 'Name'] = this.field.defaultValue[i].Name;
      }
      this.formControl.patchValue(valueArray);
    }
    this.markInitialValueApplied();

    this.dictionaryKey = this.coreService.getDictKeyByValue(
      this.field.templateOptions?.queryParams?.Dictionary
    ) as Dictionary;
    this.LookupID = this.field.templateOptions?.queryParams?.DictLookupID;
    this.SortID = this.field.templateOptions?.queryParams?.DictSortID;

    if (
      this.fieldData?.parentFieldID === this.rulesService?.gridNewRowFields?.GridName &&
      this.rulesService?.gridNewRowFields?.GridFields.indexOf(this.fieldID) > 0 &&
      this.fieldData?.onChange
    ) {
      setTimeout(() => {
        this.onChange();
      }, 1000);
    }
    /** Subscribe to Event Param Filer Observable and retrieve the filter and Filter Params */
    this.subSink.sink = this.rdeService?.eventFilterParams?.subscribe((filterData) => {
      if (filterData?.fieldId && filterData?.fieldId === this.fieldID) {
        this.filter = filterData?.filterName ?? null;
        this.filterParams = filterData?.filterParam ?? null;
        this.cdRef.detectChanges();
      }
    });

    this.subSink.sink = this.rulesService.validationDisplayStatus$.subscribe((res: boolean) => {
      this.showInvalidField = res;
    });
    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        this.formControl.updateValueAndValidity();
      });
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe((res) => {
      if (this.fieldData.fieldType === BaseFieldTypes.SelectMultipleFromLookup) {
        this.showInvalidField = res;
        const hasField = this.model?.invalidMultiDictControls?.includes(this.fieldID);
        if (!hasField && this.formControl.invalid) {
          this.model?.invalidMultiDictControls.push(this.fieldID);
        } else if (hasField && this.formControl.valid) {
          this.model.invalidMultiDictControls = this.model?.invalidMultiDictControls?.filter(
            (field: string) => field !== this.fieldID
          );
        }
      }
    });

    if (this.to?.multiple && !this.fieldData?.inGrid) {
      this.subSink.sink = this.options?.fieldChanges
        ?.pipe(filter(({ field, type }) => field === this.field && type === 'hidden'))
        .subscribe(({ value: hidden }) => (hidden ? this.captureMultiSelectValue() : this.restoreMultiSelectValue()));
    }
  }

  ngOnDestroy() {
    // Formly may destroy this component when a parent tab is hidden - keep the live value first
    this.captureMultiSelectValue();
    super.ngOnDestroy();
  }

  /**
   * cm-dictionarymultr replaces this field's formControl in the form with its own FormArray, so user edits never
   * reach field.formControl. Copy the live FormArray value into the model so formly re-registers it when the field
   * is shown again (a parent tab being hidden and made visible), instead of the stale load-time value.
   */
  private captureMultiSelectValue(): void {
    if (!this.to?.multiple || this.fieldData?.inGrid || !this.model) {
      return;
    }
    const liveControl = this.form?.get(this.fieldID);
    if (liveControl && liveControl !== this.formControl) {
      this.model[this.fieldID] = liveControl.value;
    }
  }

  /**
   * On show, formly puts field.formControl back into the form in place of cm-dictionarymultr's FormArray.
   * Re-set the value as a new array reference so cm-dictionarymultr rebuilds and re-registers its FormArray.
   */
  private restoreMultiSelectValue(): void {
    const value = this.model?.[this.fieldID];
    if (Array.isArray(value)) {
      this.formControl.setValue([...value]);
      this.cdRef.markForCheck();
    }
  }

  /**
   * Returns CSS class for FormlySelect field UI Validations like required or invalid
   * @param ruleServiceCheck rulesService.validationDisplayStatus$ |async
   * @returns string
   */
  getFormlySelectCSS(ruleServiceCheck: boolean): string {
    if (this.to?.multiple) {
      return '';
    }
    let cssStyle = '';
    if (ruleServiceCheck) {
      if (Array.isArray(this.formControl?.value)) {
        if (this.formControl?.value?.length === 0 && this.formControl?.status === 'INVALID') {
          cssStyle = 'form-icon-field-invalid';
        }
      } else if (!this.formControl?.value && this.formControl?.status === 'INVALID') {
        cssStyle = 'form-icon-field-invalid';
      } else if (Number(this.formControl?.value?.OID) === 0 && this.formControl?.status === 'INVALID') {
        cssStyle = 'form-icon-field-invalid';
      }
    }
    return cssStyle;
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.model && this.field?.key) {
      this.model[this.fieldID] = this.form.value[this.fieldID];
    }
    this.formControl.updateValueAndValidity();
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.fieldData?.parentFieldID);
    }
    if (this.fieldData.fieldType === BaseFieldTypes.SelectMultipleFromLookup) {
      this.formControl.updateValueAndValidity();
    }
    this.customValidators.checkDuplicateMultiSelectValue(this.formControl, this.field, this.field?.key.toString());
  }
  /**
   * Get the label text
   * @returns trimmed end : char from the label text
   */
  public getLabelText(): string {
    let labelText: string = this.fieldData?.inGrid ? this.fieldData?.fieldName : this.to?.label;
    return _trimEnd(labelText, ':') as string;
  }
}
