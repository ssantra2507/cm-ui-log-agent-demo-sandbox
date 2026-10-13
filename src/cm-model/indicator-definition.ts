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
import { StSummary } from 'src/cm-core/controls/smartrack-condition-builder/condition-adapter';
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
  /** Copy From is one-shot; a restored pill keeps the lookup locked. */
  copied?: boolean;
  /** A Settings / Summary panel left open when the pill was switched away from — reopened on return. */
  settingsOpen?: boolean;
  summaryOpen?: boolean;
  settingsApplyTried?: boolean;
  /** The values Settings' Cancel reverts to. */
  settingsDraft?: IndicatorSettingsDraft | null;
  settingsTouched?: string[];
  settingsDirty?: string[];
}

export interface IndicatorHeaderValues {
  Name: string;
  Code: string;
  Title: string;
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
  showNotes: boolean;
  defaultFunctionFilter: string;
  referenceDateRequired: boolean;
  referenceDateReadOnly: boolean;
  referenceDateRequiredMessage: string;
  displayWhereOptions: ISymplRadioGroupOption[];
  displayWhere: string;
  restrictions: string[];
  restrictionsData: SmarTrackRulesIndicatorRestrictions[];
  canEditRestrictions: boolean;
}

export interface IndicatorSummarySection {
  heading: string;
  lines: string[];
  emptyText: string;
}

export type IndicatorDefinitionSidebarDetails =
  | { view: 'settings'; title: string; settings: IndicatorSettingsSidebarDetails }
  | { view: 'rule'; title: string; fieldPrefix: string; summary: StSummary }
  | { view: 'summary'; title: string; sections: IndicatorSummarySection[]; dividedAfter: number };

export type IndicatorDefinitionSidebarAction =
  | { type: 'apply' }
  | { type: 'cancel' }
  | { type: 'close' }
  | { type: 'restrictions' }
  | { type: 'displayWhere'; value: string }
  | { type: 'restrictionsChanged'; value: SmarTrackRulesIndicatorRestrictions[] }
  | { type: 'navigate'; index: number };

/** What the landing's Manual Entry draft stores to resume the checks where they left off. */
export interface IndicatorHeaderState {
  pendingAutoCode?: string;
  lastName?: string;
  lastCode?: string;
  lastTitle?: string;
  codeServerError?: string;
  titleServerError?: string;
}

/** A Manual Entry modal left open when its landing pill was switched away from — reopened on return. */
export interface ManualIndicatorDraft extends IndicatorHeaderState {
  /** The saved indicator the modal had open; 0 (or absent) for a new one. */
  oid?: number;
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
