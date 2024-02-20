import { Injectable } from '@angular/core';
import { FormArray, FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import { DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RDEResponseTypes } from 'src/cm-model/form-definition';
import { FormDefinitionConstants } from 'src/cm-form-definition/form-definition.constant';
import { CustomizationTabs } from 'src/cm-model/field-tab';
import { FormDefinitionService } from './form-definition.service';

@Injectable({
  providedIn: 'root',
})
export class FieldTabService {
  constructor(private customValidators: CMValidators, private formDefinitionService: FormDefinitionService) {}

  public populateFieldTable(rowData): FormGroup {
    return new FormGroup({
      Criteria: new FormControl(rowData?.Criteria || '', {
        validators: [
          Validators.required,
          this.customValidators.noInvalidCacheCharacters(),
          Validators.maxLength(80),
          Validators.minLength(1),
        ],
      }),
      ResponseValidation: new FormGroup({
        Name: new FormControl(rowData?.ResponseValidation?.Name || '', [Validators.required]),
        OID: new FormControl(rowData?.ResponseValidation?.OID || ''),
        Code: new FormControl(rowData?.ResponseValidation?.Code || ''),
      }),
      Active: new FormControl(rowData?.Active || ''),
      Edited: new FormControl(rowData?.Edited || 'false'),
      MemberOfDisabled: new FormControl(rowData?.MemberOfDisabled || false),
      MemberOf: new FormGroup({
        Name: new FormControl(rowData?.MemberOf?.Name || ''),
        OID: new FormControl(rowData?.MemberOf?.OID || ''),
        Code: new FormControl(rowData?.MemberOf?.Code || ''),
      }),
      Saved: new FormControl(rowData?.Saved || ''),
      Draft: new FormControl(rowData?.Draft || ''),
      FieldID: new FormControl(rowData?.FieldID || ''),
      Readonly: new FormControl(rowData?.Readonly || ''),
      LocationToStore: new FormControl(rowData?.LocationToStore || ''),
      isCustomize: new FormControl(rowData?.isCustomize || false),
      SystemField: new FormControl(rowData?.SystemField || false),
      Mandatory: new FormControl(rowData?.Mandatory || false),
      PromptAlignment: new FormGroup({
        Name: new FormControl(rowData?.PromptAlignment?.Name || ''),
        OID: new FormControl(rowData?.PromptAlignment?.OID || ''),
        Code: new FormControl(rowData?.PromptAlignment?.Code || ''),
      }),
      DataEntryPrompt: new FormControl(rowData?.DataEntryPrompt || '', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)],
      }),
      PromptID: new FormControl(rowData?.PromptID || '', {
        validators: [
          this.customValidators.noInvalidCacheCharacters(),
          Validators.maxLength(7),
          Validators.minLength(1),
        ],
      }),
      CriteriaInstructions: new FormControl(rowData?.CriteriaInstructions || '', {
        validators: [this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(32500)],
      }),
      PromptIsBlank: new FormControl(rowData?.PromptIsBlank || false),
      contextVisible: new FormControl(rowData?.contextVisible || false),
      PromptWidth: new FormControl(rowData?.PromptWidth || '', {
        validators: [this.customValidators.nonNegativeInteger(), Validators.maxLength(3), Validators.minLength(0)],
      }),
      LayoutRow: new FormControl(rowData?.LayoutRow || '', {
        validators: [this.customValidators.positiveNumeric(), Validators.maxLength(3), Validators.minLength(1)],
      }),
      FieldWidth: new FormControl(rowData?.FieldWidth || '', {
        validators: [this.customValidators.nonNegativeInteger(), Validators.maxLength(4), Validators.minLength(1)],
      }),
      LayoutColumn: new FormControl(rowData?.LayoutColumn || '', {
        validators: [this.customValidators.positiveNumeric(), Validators.maxLength(2), Validators.minLength(0)],
      }),
      FieldHeight: new FormControl(rowData?.FieldHeight || '', {
        validators: [this.customValidators.nonNegativeInteger(), Validators.maxLength(4), Validators.minLength(0)],
      }),
      LineColor: new FormGroup({
        Name: new FormControl(rowData?.LineColor?.Name || ''),
        OID: new FormControl(rowData?.LineColor?.OID || ''),
        Code: new FormControl(rowData?.LineColor?.Code || ''),
      }),
      LineWidth: new FormGroup({
        Name: new FormControl(rowData?.LineWidth?.Name || ''),
        OID: new FormControl(rowData?.LineWidth?.OID || ''),
        Code: new FormControl(rowData?.LineWidth?.Code || ''),
      }),
      LineAlignment: new FormGroup({
        Name: new FormControl(rowData?.LineAlignment?.Name || ''),
        OID: new FormControl(rowData?.LineAlignment?.OID || ''),
        Code: new FormControl(rowData?.LineAlignment?.Code || ''),
      }),
      Font: new FormGroup({
        Name: new FormControl(rowData?.Font?.Name || ''),
        OID: new FormControl(rowData?.Font?.OID || ''),
        Code: new FormControl(rowData?.Font?.Code || ''),
      }),
      FontStyle: new FormGroup({
        Name: new FormControl(rowData?.FontStyle?.Name || ''),
        OID: new FormControl(rowData?.FontStyle?.OID || ''),
        Code: new FormControl(rowData?.FontStyle?.Code || ''),
      }),
      FontSize: new FormGroup({
        Name: new FormControl(rowData?.FontSize?.Name || ''),
        OID: new FormControl(rowData?.FontSize?.OID || ''),
        Code: new FormControl(rowData?.FontSize?.Code || ''),
      }),
      LabelColor: new FormGroup({
        Name: new FormControl(rowData?.LabelColor?.Name || ''),
        OID: new FormControl(rowData?.LabelColor?.OID || ''),
        Code: new FormControl(rowData?.LabelColor?.Code || ''),
      }),
      SubCriteria: new FormArray(
        !rowData?.SubCriteria ? [] : rowData?.SubCriteria?.map((subItem) => this.getSubCriteria(subItem))
      ),
      DictTermsToUse: new FormControl(rowData?.DictTermsToUse || ''),
      DictionaryNumber: new FormControl(rowData?.DictionaryNumber || ''),
      MidicDictionary: new FormControl(rowData?.MidicDictionary || ''),
    });
  }

  getSubCriteria(subItem) {
    return new FormGroup({
      Name: new FormControl(subItem?.SubCriteria?.Name || ''),
      OID: new FormControl(subItem?.SubCriteria?.OID || ''),
      Code: new FormControl(subItem?.SubCriteria?.Code || ''),
    });
  }

  public addFormControl(theForm, controlName: string, value, validators: ValidatorFn[] = []) {
    if (theForm.get(controlName)) {
      theForm.get(controlName)?.setValue(value);
    } else {
      theForm.addControl(controlName, new FormControl(value, validators));
    }
  }
  validateTab(tabSetConfig?, fieldsTab?) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    let isinvalidTab = [];
    //const tabSelected = tabSetConfig?.length > 0 && tabSetConfig?.map((tab) => tab.tabTitle === selectedTab).length > 0;

    tabSetConfig?.filter((rowData) => {
      CustomizationTabs[rowData?.tabTitle]?.filter((tab) => {
        if (fieldsTab.get(tab).status === 'INVALID') {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars, no-unsafe-optional-chaining
          isinvalidTab.push(rowData);
          return false;
        }
      });
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-unsafe-return
    return isinvalidTab;
  }
  public isItContainerField(selectedField, memberOfData): boolean {
    let isNoMemberOfAvailable = false;
    isNoMemberOfAvailable =
      memberOfData?.some(
        (data) =>
          data?.get('MemberOf')?.get('Name')?.value !== '' &&
          selectedField?.get('Criteria')?.value !== '' &&
          data?.get('MemberOf')?.get('Name')?.value === selectedField?.get('Criteria')?.value
      ) ?? false;
    return isNoMemberOfAvailable;
  }

  public checkRDEDBFormFields(rowData, isRDE, RDEMandatoryFields): boolean {
    if (RDEMandatoryFields?.Fields && RDEMandatoryFields?.Fields.length > 0) {
      const checkRDEMatch = RDEMandatoryFields?.Fields.filter(
        (item) => item?.LocatationToStore === rowData?.value?.LocationToStore
      );
      return isRDE && checkRDEMatch.length > 0;
    }
  }

  public isParentDeactivated(selectedField, fieldsTab): boolean {
    let isParentDeactivated: boolean = false;
    fieldsTab?.controls?.forEach((rowData) => {
      if (
        selectedField?.value?.MemberOf?.Name !== '' &&
        rowData?.get('Criteria')?.value === selectedField?.value?.MemberOf?.Name &&
        rowData?.get('Active')?.value === false
      ) {
        isParentDeactivated = true;
        return;
      }
    });
    return isParentDeactivated;
  }
  public isChild(selectedField, fieldsTab): boolean {
    let ischild: boolean = false;
    fieldsTab?.controls?.forEach((rowData) => {
      if (rowData?.get('MemberOf')?.get('Name')?.value === selectedField?.value?.Criteria) {
        ischild = true;
      }
    });
    return ischild;
  }

  public fieldFacilityCheckForRDE(fieldRowData) {
    return (
      fieldRowData?.value?.Criteria === FormDefinitionConstants.FACILITY &&
      fieldRowData?.value?.ResponseValidation?.Name === FormDefinitionConstants.DROPDWON &&
      fieldRowData?.get('Mandatory')?.value === true
    );
  }

  public disableTooltip(elementRef) {
    let cm_TooltipElement = elementRef?.querySelector('.p-dropdown-label');
    if (cm_TooltipElement === null) {
      cm_TooltipElement = elementRef?.querySelector('p-cellEditor')
        ? elementRef?.querySelector('p-cellEditor')
        : elementRef?.querySelector('.rt_disabled_type');
    }
    return cm_TooltipElement?.offsetWidth >= cm_TooltipElement?.scrollWidth;
  }

  public setDefaultMenuItems(
    definitionGridData,
    isInquiryMode: boolean = false,
    isRDE: boolean = false,
    rdeFormMandatoryFields?,
    fieldsTab?
  ) {
    return [
      {
        text: 'Copy & paste row',
        icon: 'pi si-copy',
        key: 'CloneRow',
        disabled:
          !isInquiryMode &&
          this.isDBFields(definitionGridData.get('ResponseValidation')?.get('Name')?.value, isRDE) &&
          definitionGridData.get('ResponseValidation')?.get('Name')?.value &&
          definitionGridData.get('Criteria')?.value &&
          !definitionGridData.get('SystemField')?.value
            ? false
            : true,
      },
      {
        text: 'Customize row',
        icon: 'pi si-edit',
        key: 'Customize',
        disabled:
          !definitionGridData.get('ResponseValidation')?.get('Name')?.value || this.checkCustomizeErrors(fieldsTab)
            ? true
            : false,
      },
      {
        text: 'Delete row',
        icon: 'pi si-trash-2',
        key: 'Delete',
        disabled:
          isInquiryMode ||
          definitionGridData.get('SystemField')?.value ||
          (isRDE && this.checkRDEDBFormFields(definitionGridData, isRDE, rdeFormMandatoryFields))
            ? true
            : false,
      },
    ];
  }

  public isRDEForm(functionCode: string): boolean {
    let isRDEForm: boolean = false;
    if (
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP
    ) {
      isRDEForm = true;
    } else if (functionCode === MidasFunctions.ESD || functionCode === MidasFunctions.FD) {
      isRDEForm = false;
    }
    return isRDEForm;
  }

  public isUFDForm(functionCode: string): boolean {
    let isUFDForm: boolean = false;
    if (functionCode === MidasFunctions.ESD) {
      isUFDForm = true;
    } else if (
      functionCode === MidasFunctions.RDEDR ||
      functionCode === MidasFunctions.RDEEHE ||
      functionCode === MidasFunctions.RDEDP ||
      functionCode === MidasFunctions.FD
    ) {
      isUFDForm = false;
    }
    return isUFDForm;
  }

  /**
   *
   * @param responseType - Selected row response type value
   * @param isRDE - Is this RDE form or not - Boolean
   * @returns return false if its a Dtabase field
   */
  public isDBFields(responseType, isRDE) {
    if (isRDE) {
      return RDEResponseTypes?.some((obj) => obj.value === responseType);
    }
    return true;
  }

  /**
   *
   * @param renderer - rendering object
   * @param elementRef - element reference
   * @returns void: it will create dynamic input ellement and render.
   */
  public createInputElement(renderer, elementRef) {
    let inputField;
    //Create a dummy input to focus on(Ipad focus fix)
    inputField = renderer.createElement('input');
    renderer.addClass(inputField, 'hidden-element');
    renderer.appendChild(elementRef.nativeElement, inputField);
    const elementsToFocus = elementRef?.nativeElement?.querySelector('.hidden-element');
    renderer?.selectRootElement(elementsToFocus).focus();
  }

  fieldDisableCheck(fieldData, isInquiryMode, isRDE) {
    return (isInquiryMode ||
      fieldData?.value?.SystemField ||
      (isRDE && this.fieldFacilityCheckForRDE(fieldData))) as boolean;
  }

  isResponseTypeDisabled(fieldData, isInquiryMode, isRDE) {
    let isResponseDisable: boolean = false;
    isResponseDisable =
      this.fieldDisableCheck(fieldData, isInquiryMode, isRDE) ||
      (fieldData?.get('LocationToStore')?.value &&
        !this.formDefinitionService?.checkValidity(
          fieldData?.get('ResponseValidation')?.get('Name')?.value,
          'ExcludeFromActiveResponseType'
        ));

    return isResponseDisable;
  }

  private checkCustomizeErrors(fieldsTab): boolean {
    let isCustomizeError: boolean = false;
    fieldsTab?.controls.forEach((field) => {
      if (field?.get('isCustomize').value && field?.status === 'INVALID') {
        isCustomizeError = true;
        return isCustomizeError;
      }
    });
    return isCustomizeError;
  }
  public setDropdownList(searchValue, listValue): DictTerm {
    const foundObject: DictTerm = listValue.filter((obj) => obj?.DisplayValue === searchValue);
    return foundObject;
  }
}
