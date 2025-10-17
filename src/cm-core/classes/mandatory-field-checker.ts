/* eslint-disable @typescript-eslint/no-explicit-any */
import { UserFormForm, RuleEvent, RuleAction, UserFormField } from 'projects/cm-midas-api';
import { UntypedFormGroup } from '@angular/forms';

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
    mainForm: UntypedFormGroup
  ): boolean {
    if (!userFieldsData) return false;
    // Check rule-based mandatory fields
    return this.hasRuleBasedMandatoryEmptyFields(userFieldsData, mainForm);
  }

  /**
   * Check if there are mandatory fields that will be visible after OnLoad rules are processed
   * Prevents navigation to User Fields tab when mandatory fields would be hidden
   */
  static hasVisibleMandatoryFields(userFieldsData: UserFormForm, mainForm: UntypedFormGroup): boolean {
    if (!userFieldsData?.Rules?.length) return false;
    // Get all mandatory field IDs
    const mandatoryFieldIds = this.getMandatoryFieldIds(userFieldsData, mainForm);
    if (mandatoryFieldIds.length === 0) return false;
    // Check if any mandatory fields will be visible after OnLoad rules
    const hiddenFieldIds = this.getHiddenFieldIds(userFieldsData, mainForm);
    // Return true if any mandatory field is NOT in the hidden list
    return mandatoryFieldIds.some((fieldId) => !hiddenFieldIds.includes(fieldId));
  }

  private static getMandatoryFieldIds(userFieldsData: UserFormForm, mainForm: UntypedFormGroup): string[] {
    const mandatoryFieldIds: string[] = [];

    // Add inherently mandatory fields
    this.collectMandatoryFieldIds(userFieldsData.RootField, userFieldsData, mandatoryFieldIds);

    // Add rule-based mandatory fields
    for (const rule of userFieldsData?.Rules || []) {
      if (!rule.Active || rule.EventType !== RuleEvent.OnLoadChange) continue;

      const conditionMet = !rule.RootCondition || this.isConditionMet(rule.RootCondition, mainForm, userFieldsData);
      if (conditionMet && rule.Actions) {
        for (const action of rule.Actions) {
          if (action.Action === RuleAction.Mandatory && action.FieldIDs) {
            for (const fieldId of action.FieldIDs) {
              if (this.isUserFieldEmpty(fieldId, userFieldsData) && !mandatoryFieldIds.includes(fieldId)) {
                mandatoryFieldIds.push(fieldId);
              }
            }
          }
        }
      }
    }
    return mandatoryFieldIds;
  }

  private static collectMandatoryFieldIds(
    field: UserFormField,
    userFieldsData: UserFormForm,
    mandatoryFieldIds: string[]
  ): void {
    if (field?.Mandatory && field.FieldID && this.isUserFieldEmpty(field.FieldID, userFieldsData)) {
      if (!mandatoryFieldIds.includes(field.FieldID)) {
        mandatoryFieldIds.push(field.FieldID);
      }
    }

    if (field?.Fields?.length) {
      for (const childField of field.Fields) {
        this.collectMandatoryFieldIds(childField, userFieldsData, mandatoryFieldIds);
      }
    }
  }

  private static getHiddenFieldIds(userFieldsData: UserFormForm, mainForm: UntypedFormGroup): string[] {
    const hiddenFieldIds: string[] = [];

    for (const rule of userFieldsData?.Rules || []) {
      if (!rule.Active || rule.EventType !== RuleEvent.OnLoadChange) continue;

      const conditionMet = this.isConditionMet(rule.RootCondition, mainForm, userFieldsData);
      if (conditionMet && rule.Actions) {
        for (const action of rule.Actions) {
          if (action.Action === RuleAction.Visible && action.FieldIDs) {
            for (const fieldId of action.FieldIDs) {
              if (action.Value === 'false' && !hiddenFieldIds.includes(fieldId)) {
                hiddenFieldIds.push(fieldId);
              }
            }
          }
        }
      }
    }
    return hiddenFieldIds;
  }

  /**
   * Check rule-based mandatory fields
   */
  private static hasRuleBasedMandatoryEmptyFields(userFieldsData: UserFormForm, mainForm: UntypedFormGroup): boolean {
    if (!userFieldsData.Rules?.length) return false;

    for (const rule of userFieldsData.Rules) {
      if (!rule.Active || rule.EventType !== RuleEvent.OnLoadChange) continue;
      if (!rule.Actions?.some((a) => a.Action === RuleAction.Mandatory)) continue;

      // Check if rule condition is met
      const conditionMet = !rule.RootCondition || this.isConditionMet(rule.RootCondition, mainForm, userFieldsData);

      if (conditionMet) {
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

  private static isConditionMet(condition: any, mainForm: UntypedFormGroup, userFieldsData: UserFormForm): boolean {
    if (!condition) return true;

    // Handle nested conditions
    if (condition.Conditions?.length) {
      const results = condition.Conditions.map((condi) => this.isConditionMet(condi, mainForm, userFieldsData));
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return condition.LogicalOperator === 'Or' ? results.some((r) => r) : results.every((r) => r);
    }

    // Single condition - need either FieldID or ApplicationVariableOID
    if (!condition.FieldID && !condition.ApplicationVariableOID) return false;

    // Get field value
    let actualValue;
    if (condition.FieldID) {
      actualValue = this.getActualFieldValue(condition.FieldID, mainForm, userFieldsData);
    } else if (condition.ApplicationVariableOID) {
      actualValue = this.getAppVarValue(condition.ApplicationVariableOID, userFieldsData);
    }

    // Handle HasAnyValue and HasNoValue operators (no expected values needed)
    if (condition.Operator === 'HasAnyValue') {
      return this.hasAnyValue(actualValue);
    }
    if (condition.Operator === 'HasNoValue') {
      return !this.hasAnyValue(actualValue);
    }

    // For other operators, need expected values
    if (!condition.Values?.length) return false;
    const expectedValue = this.getExpectedValue(condition.Values[0]);

    // Compare based on operator
    switch (condition.Operator) {
      case 'Equal':
        return this.compareValues(actualValue, expectedValue);
      case 'NotEqual':
        return !this.compareValues(actualValue, expectedValue);
      default:
        return this.compareValues(actualValue, expectedValue);
    }
  }

  private static getActualFieldValue(fieldId: string, mainForm: UntypedFormGroup, userFieldsData: UserFormForm): any {
    // Check main form
    const control = mainForm.get(fieldId);
    if (control?.value != null) {
      const val = control.value;
      if (typeof val === 'object' && val.value !== undefined) return val.value;
      if (typeof val === 'object' && val.OID !== undefined) return val.OID;
      return val;
    }

    // Check user fields data
    const fieldData = userFieldsData.Data?.find((d) => d.FieldID === fieldId);
    return fieldData?.DisplayValue || fieldData?.LogicalValue || null;
  }

  private static getExpectedValue(conditionValue: any): any {
    if (conditionValue?.UserEntered !== undefined) return conditionValue.UserEntered;
    if (conditionValue?.DictionaryTerm?.Name !== undefined) return conditionValue.DictionaryTerm.Name;
    if (conditionValue?.DictionaryTerm?.OID !== undefined) return conditionValue.DictionaryTerm.OID;
    return conditionValue;
  }

  private static compareValues(actual: any, expected: any): boolean {
    if (actual === expected) return true;
    return String(actual || '').trim() === String(expected || '').trim();
  }

  private static getAppVarValue(appVarOID: number, userFieldsData: UserFormForm): any {
    // Check in AppVars array
    const appVar = userFieldsData.AppVars?.find((av) => av.OID === appVarOID);
    if (appVar) return appVar;

    // Check in Data array for ApplicationVariableOID
    const fieldData = userFieldsData.Data?.find((d) => d.ApplicationVariableOID === appVarOID);
    if (fieldData) {
      return fieldData.DisplayValue || fieldData.LogicalValue;
    }

    return null;
  }

  private static hasAnyValue(value: any): boolean {
    // Handle null/undefined
    if (value == null) return false;

    // Handle empty string
    if (value === '') return false;

    // Handle objects with OID (dictionary fields)
    if (typeof value === 'object' && value.OID !== undefined) {
      return value.OID !== 0 && value.OID !== '0' && value.OID !== null;
    }

    // Everything else is considered a value
    return true;
  }

  private static isUserFieldEmpty(fieldId: string, userFieldsData: UserFormForm): boolean {
    const fieldData = userFieldsData.Data?.find(d => d.FieldID === fieldId);
    if (!fieldData) return true;

    const value = fieldData.DisplayValue || fieldData.LogicalValue;
    return !value || value === '' || value === '0' || (typeof value === 'object' && value && (value as any).OID === 0);
  }
}
