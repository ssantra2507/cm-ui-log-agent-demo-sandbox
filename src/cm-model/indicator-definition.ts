import { UntypedFormGroup } from '@angular/forms';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import {
  DictTerm,
  SmarTrackDisplayWhere,
  SmarTrackRules,
  SmarTrackRulesIndicatorRestrictions,
  SmarTrackRulesQualifyingConditions,
  SmarTrackRuleType,
} from 'projects/cm-midas-api';
import { PillEntity } from './core';

export interface IndicatorCreateType {
  key: SmarTrackRuleType;
  text: string;
  icon: string;
}

/** The five rule types Indicator Definition (STDF) creates, in the legacy New Ind. menu order. */
export const INDICATOR_CREATE_TYPES: ReadonlyArray<IndicatorCreateType> = [
  { key: SmarTrackRuleType.Count, text: 'Count', icon: 'si-hash' },
  { key: SmarTrackRuleType.Sum, text: 'Sum', icon: 'si-calculator' },
  { key: SmarTrackRuleType.Rate, text: 'Rate', icon: 'si-trending-up' },
  { key: SmarTrackRuleType.DaysAtRisk, text: 'Days At Risk', icon: 'si-target' },
  { key: SmarTrackRuleType.ManualIndicator, text: 'Manual Entry', icon: 'si-clipboard-list' },
];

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

export interface IndicatorStoredFormValue {
  Header?: Record<string, unknown>;
  Body?: Record<string, unknown>;
}

export interface IndicatorGridRow {
  op: string;
  term: DictTerm;
}

export interface IndicatorSaveChange {
  significant: boolean;
  activeChanged: boolean;
}

export interface IndicatorSettingsDraft {
  values: Record<string, unknown>;
  pristine: string[];
  displayWhere: SmarTrackDisplayWhere;
  restrictions: SmarTrackRulesIndicatorRestrictions[];
}

export interface IndicatorSettingsSidebarDetails {
  form: UntypedFormGroup;
  functionCode: string;
  readOnly: boolean;
  showErrors: boolean;
  showAccessFunction: boolean;
  showReferenceDate: boolean;
  showCrosstab: boolean;
  showProvider: boolean;
  showDisplay: boolean;
  defaultFunctionFilter: string;
  referenceDateRequired: boolean;
  referenceDateReadOnly: boolean;
  referenceDateRequiredMessage: string;
  displayWhereOptions: ISymplRadioGroupOption[];
  displayWhere: string;
  restrictions: string[];
  canEditRestrictions: boolean;
}

export interface IndicatorSummarySection {
  heading: string;
  lines: string[];
  emptyText: string;
}

export type IndicatorDefinitionSidebarDetails =
  | { view: 'settings'; title: string; settings: IndicatorSettingsSidebarDetails }
  | { view: 'summary'; title: string; sections: IndicatorSummarySection[]; dividedAfter: number };

export type IndicatorDefinitionSidebarAction =
  | { type: 'apply' }
  | { type: 'cancel' }
  | { type: 'close' }
  | { type: 'restrictions' }
  | { type: 'displayWhere'; value: string };
