/* eslint-disable @typescript-eslint/no-explicit-any */
import { UserFormForm, UserFormRule, RuleEvent, RuleAction } from 'projects/cm-midas-api';
import { UntypedFormGroup } from '@angular/forms';

/**
 * Utility class to check for mandatory fields based on rules
 * Works with raw data and doesn't require rendered user fields component
 */
export class MandatoryFieldChecker {
  private static cache = new Map<string, { result: boolean; timestamp: number }>();
  static counter = 0;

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
MandatoryFieldChecker.counter++;
console.log('checkMandatoryFromRawData', MandatoryFieldChecker.counter);
    if (!userFieldsData?.Rules?.length) return false;
    // Compute result
    const result = this.computeMandatoryFields(userFieldsData, mainForm, triggerFieldId, triggerValue);
    return result;
  }

  private static computeMandatoryFields(
    userFieldsData: UserFormForm,
    mainForm: UntypedFormGroup,
    triggerFieldId?: string,
    triggerValue?: any
  ): boolean {
    const activeRules = userFieldsData?.Rules.filter(r => r.Active && r.EventType === RuleEvent.OnLoadChange);

    for (const rule of activeRules) {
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

  private static valuesMatch(FormValue: any, TriggerValue: any): boolean {
    if (FormValue === TriggerValue) return true;
    if (typeof FormValue === 'object' && typeof TriggerValue === 'object') {
      if (FormValue?.OID && TriggerValue?.OID) return FormValue.OID === TriggerValue.OID;
    }
    return String(FormValue) === String(TriggerValue);
  }

}