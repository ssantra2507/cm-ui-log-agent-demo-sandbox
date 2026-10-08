import {
  SmarTrackDisplayWhere,
  SmarTrackRules,
  SmarTrackRulesIndicatorRestrictions,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRuleType,
} from 'projects/cm-midas-api';
import { PillEntity } from 'src/cm-model/core';
import { IndicatorHeaderState } from './indicator-header-checks';

/** The five rule types Indicator Definition (STDF) creates, in the legacy New Ind. menu order. */
export const INDICATOR_CREATE_TYPES: ReadonlyArray<{ key: SmarTrackRuleType; text: string; icon: string }> = [
  { key: SmarTrackRuleType.Count, text: 'Count', icon: 'si-hash' },
  { key: SmarTrackRuleType.Sum, text: 'Sum', icon: 'si-calculator' },
  { key: SmarTrackRuleType.Rate, text: 'Rate', icon: 'si-trending-up' },
  { key: SmarTrackRuleType.DaysAtRisk, text: 'Days At Risk', icon: 'si-target' },
  { key: SmarTrackRuleType.ManualIndicator, text: 'Manual Entry', icon: 'si-clipboard-list' },
];

/** Manual Entry's Display Symbol: letters, then an optional $ and %. Legacy message, verbatim (D-8). */
export const DISPLAY_SYMBOL_PATTERN = /^[A-Za-z]{0,}\${0,1}%{0,1}$/;
export const DISPLAY_SYMBOL_MSG = 'Display Symbol can have letters, a $ or a %.';

/** Manual Entry notes limit (UX prototype). */
export const MANUAL_NOTES_MAX = 1000;

/** Validation messages the Manual Entry modal resolves for its dialog; blank means no error shown. */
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

/** A Manual Entry modal left open when its landing pill was switched away from — reopened on return. */
export interface ManualIndicatorDraft extends IndicatorHeaderState {
  formValue?: Record<string, unknown>;
  restrictions?: SmarTrackRulesIndicatorRestrictions[];
  displayWhere?: SmarTrackDisplayWhere;
  submitted?: boolean;
  dirty?: boolean;
}

/** Pill state for the landing. */
export interface IndicatorDefinitionLandingStorageEntity extends PillEntity {
  manualDraft?: ManualIndicatorDraft | null;
}
