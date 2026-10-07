import {
  SmarTrackRules,
  SmarTrackRulesIndicatorRestrictions,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRuleType,
} from 'projects/cm-midas-api';
import { PillEntity } from 'src/cm-model/core';

/** The five rule types Indicator Definition (STDF) creates, in the legacy New Ind. menu order. */
export const INDICATOR_CREATE_TYPES: ReadonlyArray<{ key: SmarTrackRuleType; text: string; icon: string }> = [
  { key: SmarTrackRuleType.Count, text: 'Count', icon: 'si-hash' },
  { key: SmarTrackRuleType.Sum, text: 'Sum', icon: 'si-calculator' },
  { key: SmarTrackRuleType.Rate, text: 'Rate', icon: 'si-trending-up' },
  { key: SmarTrackRuleType.DaysAtRisk, text: 'Days At Risk', icon: 'si-target' },
  { key: SmarTrackRuleType.ManualIndicator, text: 'Manual Entry', icon: 'si-clipboard-list' },
];

/** Manual Entry notes limit (UX prototype). */
export const MANUAL_NOTES_MAX = 1000;

/** Validation messages the editor resolves for the Manual Entry dialog; blank means no error shown. */
export interface ManualIndicatorErrors {
  name?: string;
  code?: string;
  title?: string;
  displaySymbol?: string;
  notes?: string;
}

/** Display name of a rule type, as legacy words it in titles and the ProcessNow prompt. */
export const indicatorTypeLabel = (type: SmarTrackRuleType): string =>
  INDICATOR_CREATE_TYPES.find((t) => t.key === type)?.text ?? `${type ?? ''}`;

/**
 * The editor's `:OID` path segment for an unsaved record: `new-<RuleType>-<nonce>`.
 *
 * The type rides the path rather than a `?type=` query param (the task's first draft): `router.url` is
 * stripped of its query string before `OpenComponent.getOrInitializePill` stores the pill route, so a
 * query param would be lost on every pill restore.
 */
export const NEW_INDICATOR_SEGMENT = /^new-([A-Za-z]+)-(\d+)$/;

/** Pill state for the editor. Everything needed to rebuild a half-filled new record on pill restore. */
export interface IndicatorDefinitionStorageEntity extends PillEntity {
  ruleType?: SmarTrackRuleType;
  oid?: number;
  isNewRecord?: boolean;
  headerConfirmed?: boolean;
  pendingAutoCode?: string;
  /** The record the payload is spread over (Copy From result, or the last saved payload). */
  baseRecord?: SmarTrackRules;
  formValue?: Record<string, unknown>;
  conditions?: SmarTrackRulesQualifyingConditions[];
  restrictions?: SmarTrackRulesIndicatorRestrictions[];
  lastName?: string;
  lastCode?: string;
  lastTitle?: string;
  codeServerError?: string;
  titleServerError?: string;
}
