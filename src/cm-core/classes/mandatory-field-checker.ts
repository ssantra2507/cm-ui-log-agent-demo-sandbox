/* eslint-disable @typescript-eslint/no-unnecessary-type-assertion */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { UserFormForm, UserFormRule, RuleEvent, RuleAction } from 'projects/cm-midas-api';
import { UntypedFormGroup } from '@angular/forms';

/**
 * Utility class to check for mandatory fields based on rules
 * Works with raw data and doesn't require rendered user fields component
 */
export class MandatoryFieldChecker {
  private static cache = new Map<string, { result: boolean; timestamp: number }>();
  private static lastFormHash = '';
  private static lastResult = false;
  private static cacheTimeout = 100; // 100ms cache timeout
  private static maxCacheSize = 50;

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

    if (!userFieldsData?.Rules || userFieldsData.Rules.length === 0) return false;

    // Generate lightweight hash for caching
    const formHash = this.generateFormHash(mainForm, userFieldsData);
    const now = Date.now();

    // Return cached result if form hasn't changed
    if (formHash === this.lastFormHash && (now - (this.cache.get(formHash)?.timestamp || 0)) < this.cacheTimeout) {
      return this.lastResult;
    }

    // Check cache with timestamp
    const cached = this.cache.get(formHash);
    if (cached && (now - cached.timestamp) < this.cacheTimeout) {
      this.lastResult = cached.result;
      this.lastFormHash = formHash;
      return cached.result;
    }

    // Compute result
    const result = this.computeMandatoryFields(userFieldsData, mainForm, triggerFieldId, triggerValue);

    // Cache management - limit cache size
    if (this.cache.size >= this.maxCacheSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }

    // Store in cache
    this.cache.set(formHash, { result, timestamp: now });
    this.lastResult = result;
    this.lastFormHash = formHash;

    return result;
  }

  private static generateFormHash(mainForm: UntypedFormGroup, userFieldsData: UserFormForm): string {
    // Ultra-lightweight hash - just count fields and rules
    const formFieldCount = Object.keys(mainForm.value || {}).length;
    const userFieldCount = userFieldsData.Data?.length || 0;
    const rulesCount = userFieldsData.Rules?.length || 0;
    return `${formFieldCount}_${userFieldCount}_${rulesCount}`;
  }

  private static computeMandatoryFields(
    userFieldsData: UserFormForm,
    mainForm: UntypedFormGroup,
    triggerFieldId?: string,
    triggerValue?: any
  ): boolean {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const activeRules = userFieldsData.Rules!.filter(r => r.Active && r.EventType === RuleEvent.OnLoadChange);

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

  /**
   * Clear all caches
   */
  static clearCache(): void {
    this.cache.clear();
    this.lastFormHash = '';
    this.lastResult = false;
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