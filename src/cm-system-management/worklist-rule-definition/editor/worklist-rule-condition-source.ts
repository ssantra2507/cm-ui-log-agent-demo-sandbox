import { Provider } from '@angular/core';
import {
  SMARTRACK_CONDITION_SOURCE,
  SmarTrackConditionSource,
} from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-source';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';

/**
 * The shared condition builder's server calls for Worklist / Rule Definition (engg-task T2). CF-002: both go
 * through the `STDW`-gated `WorklistRuleDefinitionController`, never Indicator Definition's `STDF` endpoints:
 * - `conditionNew` = `GET condition/new/{varOid}` (`SmarTrackDefnConditionNew`, legacy L3087);
 * - `validateValue` = `POST condition/validate` (`SmarTrackDefnValidate`, legacy L2899).
 */
export const worklistRuleConditionSource = (api: WorklistRuleDefinitionApiService): SmarTrackConditionSource => ({
  conditionNew: (variableOID: number) => api.newCondition(variableOID),
  validateValue: (variableOID: number, value: string) => api.validateCondition(variableOID, value),
});

export const WORKLIST_RULE_CONDITION_SOURCE_PROVIDER: Provider = {
  provide: SMARTRACK_CONDITION_SOURCE,
  useFactory: worklistRuleConditionSource,
  deps: [WorklistRuleDefinitionApiService],
};
