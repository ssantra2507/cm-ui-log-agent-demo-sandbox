/* eslint-disable @typescript-eslint/no-explicit-any */
import { UserFormForm, UserFormRule, RuleEvent, RuleAction } from 'projects/cm-midas-api';
import { UntypedFormGroup } from '@angular/forms';
import { UserFieldsComponent } from '../tabcomponents/user-fields/user-fields.component';

/**
 * Utility class to check for mandatory fields based on rules
 * Works with raw data and doesn't require rendered user fields component
 */
export class MandatoryFieldChecker {

  /**
   * Check mandatory fields using raw user fields data and main form
   * Works even if user fields tab hasn't been visited
   */
  static checkMandatoryFromRawData(
    userFieldsData: UserFormForm,
    mainForm: UntypedFormGroup,
    triggerFieldId?: string,
    triggerValue?: any
  ): boolean {
    if (!userFieldsData?.Rules) return false;

    for (const rule of userFieldsData.Rules) {
      if (rule.Active && rule.EventType === RuleEvent.OnLoadChange) {
        const conditionMet = this.evaluateRuleCondition(rule, userFieldsData, mainForm, triggerFieldId, triggerValue);

        if (conditionMet && rule.Actions) {
          for (const action of rule.Actions) {
            if (action.Action === RuleAction.Mandatory && action.FieldIDs) {
              for (const fieldId of action.FieldIDs) {
                if (this.isUserFieldEmpty(fieldId, userFieldsData)) {
                  return true;
                }
              }
            }
          }
        }
      }
    }
    return false;
  }

  /**
   * Check conditional mandatory fields using main form and user fields data
   */
  static hasConditionalMandatoryFromData(
    mainForm: UntypedFormGroup,
    userFieldsData: UserFormForm,
    conditionFieldId: string,
    conditionValue: any,
    mandatoryFieldIds: string[]
  ): boolean {
    const mainFormControl = mainForm.get(conditionFieldId);
    if (mainFormControl && this.valuesMatch(mainFormControl.value, conditionValue)) {
      return mandatoryFieldIds.some(fieldId => this.isUserFieldEmpty(fieldId, userFieldsData));
    }

    const conditionFieldData = userFieldsData.Data?.find(d => d.FieldID === conditionFieldId);
    if (conditionFieldData) {
      const fieldValue = conditionFieldData.DisplayValue || conditionFieldData.LogicalValue;
      if (this.valuesMatch(fieldValue, conditionValue)) {
        return mandatoryFieldIds.some(fieldId => this.isUserFieldEmpty(fieldId, userFieldsData));
      }
    }
    return false;
  }

  private static evaluateRuleCondition(
    rule: UserFormRule,
    userFieldsData: UserFormForm,
    mainForm: UntypedFormGroup,
    triggerFieldId?: string,
    triggerValue?: any
  ): boolean {
    if (triggerFieldId && triggerValue) {
      const mainFormValue = mainForm.get(triggerFieldId)?.value;
      return this.valuesMatch(mainFormValue, triggerValue);
    }
    return true;
  }

  private static isUserFieldEmpty(fieldId: string, userFieldsData: UserFormForm): boolean {
    const fieldData = userFieldsData.Data?.find(d => d.FieldID === fieldId);
    if (!fieldData) return true;

    const value = fieldData.DisplayValue || fieldData.LogicalValue;
    return !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);
  }

  private static valuesMatch(value1: any, value2: any): boolean {
    if (value1 === value2) return true;
    if (typeof value1 === 'object' && typeof value2 === 'object') {
      if (value1?.OID && value2?.OID) return value1.OID === value2.OID;
    }
    return String(value1) === String(value2);
  }

  // Legacy methods for backward compatibility
  public static hasMandatoryUserFields(userFieldsComponent: UserFieldsComponent): boolean {
    if (!userFieldsComponent?.theModel?.isMandatory) return false;

    for (const [fieldId, isMandatory] of userFieldsComponent.theModel.isMandatory.entries()) {
      if (isMandatory && userFieldsComponent.theModel.isVisible.get(fieldId) && !userFieldsComponent.theModel.isDisabled.get(fieldId)) {
        const control = userFieldsComponent.theForm.get(fieldId);
        if (control && this.isFieldEmpty(control.value, userFieldsComponent.theModel.fieldType.get(fieldId))) {
          return true;
        }
      }
    }
    return false;
  }

  public static hasConditionalMandatoryFields(
    userFieldsComponent: UserFieldsComponent,
    conditionFieldId: string,
    conditionValue: any,
    mandatoryFieldIds: string[]
  ): boolean {
    if (!userFieldsComponent?.theForm) return false;

    const form = userFieldsComponent.theForm;
    const conditionControl = form.get(conditionFieldId);

    if (!conditionControl || !this.valuesMatch(conditionControl.value, conditionValue)) {
      return false;
    }

    return mandatoryFieldIds.some(fieldId => {
      const control = form.get(fieldId);
      return control && this.isFieldEmpty(control.value, userFieldsComponent.theModel?.fieldType.get(fieldId));
    });
  }

  private static isFieldEmpty(value: any, fieldType: string): boolean {
    if (value === null || value === undefined || value === '') return true;

    switch (fieldType) {
      case 'SelectSingleFromLookup':
      case 'SelectSingleFromList':
        return !value || (typeof value === 'object' && (!value.OID || value.OID === 0));
      case 'SelectMultipleFromLookup':
        return !Array.isArray(value) || value.length === 0 ||
               value.every(item => !item || (typeof item === 'object' && (!item.OID || item.OID === 0)));
      case 'CheckBox':
        return value === false || value === 'false' || value === 'False';
      default:
        return !value || (typeof value === 'string' && value.trim() === '');
    }
  }
}