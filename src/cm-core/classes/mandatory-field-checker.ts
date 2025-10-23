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

      const conditionMet = rule.RootCondition && this.isConditionMet(rule.RootCondition, mainForm, userFieldsData);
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

      // Check if rule condition is met - if no condition, rule doesn't apply
      const conditionMet = rule.RootCondition && this.isConditionMet(rule.RootCondition, mainForm, userFieldsData);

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
    if (condition.FieldID && condition.FieldID.trim()) {
      actualValue = this.getActualFieldValue(condition.FieldID, mainForm, userFieldsData);
    } else if (condition.ApplicationVariableOID) {
      actualValue = this.getAppVarValue(condition.ApplicationVariableOID, userFieldsData);

      // If we got an AppVar object, try to map it to main form field
      if (actualValue && typeof actualValue === 'object' && actualValue.Name) {
        const targetFieldName = actualValue.Name.toLowerCase();
        let matchedFieldName = null;

        // Extract key words from target field name
        const targetWords = targetFieldName
          .replace(/[^a-zA-Z0-9\s]/g, '')
          .split(/\s+/)
          .filter((word) => word.length > 2);

        // Search through mainForm.value for similar field names
        const mainFormValue = mainForm.value || {};
        // eslint-disable-next-line guard-for-in
        for (const fieldName in mainFormValue) {
          const fieldNameLower = fieldName.toLowerCase();

          // Check if any target words are contained in the field name
          const hasMatch = targetWords.some(
            (word) =>
              // eslint-disable-next-line @typescript-eslint/no-unsafe-return
              fieldNameLower.includes(word.toLowerCase()) || word.toLowerCase().includes(fieldNameLower)
          );

          if (hasMatch) {
            matchedFieldName = fieldName;
            break;
          }
        }

        if (matchedFieldName) {
          const mainFormControl = mainForm.get(matchedFieldName);
          if (mainFormControl) {
            actualValue = mainFormControl.value;
          }
        }
      }
    } else {
      // No valid field identifier - condition cannot be evaluated
      return false;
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
      case 'NotInList':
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
    if (conditionValue?.UserEntered !== undefined && conditionValue?.UserEntered !== '' ) return conditionValue.UserEntered;
    if (conditionValue?.DictionaryTerm?.Name !== undefined && conditionValue?.DictionaryTerm?.Name !== '') return conditionValue.DictionaryTerm.Name;
    if (conditionValue?.DictionaryTerm?.OID !== undefined) return conditionValue.DictionaryTerm.OID;
    return conditionValue;
  }

  private static compareValues(actual: any, expected: any): boolean {
    if (typeof actual === 'object') {
      if (actual?.UserEntered !== undefined && actual?.UserEntered !== '') {
        actual = actual.UserEntered;
      }
      else if (actual?.Name !== undefined && actual?.DictionaryTerm?.Name !== '') {
        actual = actual.Name;
      }
      else if (actual?.OID !== undefined) {
        actual = actual.OID;
      }
    }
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

    // Handle objects (dictionary fields)
    if (typeof value === 'object') {
      // If Code exists and is empty, treat as no value
      if (value.Code !== undefined && (value.Code === '' || value.Code === null)) {
        return false;
      }

      // For other objects, check OID
      if (value.OID !== undefined) {
        const result = value.OID !== 0 && value.OID !== '0' && value.OID !== null;
        return result;
      }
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
