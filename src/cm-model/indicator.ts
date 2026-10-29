export type TabKey = 'GraphTab' | 'ProfileTab';

import { BehaviorSubject } from 'rxjs';
import { DictTerm, IndicatorValue, SmarTrackCompileCrossTab } from 'projects/cm-midas-api';
import { CrossTabObj } from './sidebarComments';

/** One category grid entry (Service/Specialty/Provider) persisted for the Manual Entry tab. */
export interface ManualEntryCategoryState {
  item: DictTerm;
  values: IndicatorValue[];
}

/**
 * Header criteria captured when a data-entry session was opened. The Manual Entry
 * tab reverts to this snapshot when the user cancels the "Update Will Remove
 * Existing Data" prompt, so it must survive tab/module navigation with the rest
 * of the session state.
 */
export interface ManualEntrySavedFormValues {
  indicator?: unknown;
  startMonth?: unknown;
  facility?: unknown;
  selectAllFacilitiesCheckBox?: boolean;
}

/** Persisted state for the Manual Entry tab so grid data survives tab/module navigation. */
export interface ManualEntryData {
  // Header criteria
  indicator?: unknown;
  startMonth?: string;
  facility?: unknown;
  selectAllFacilitiesCheckBox?: boolean;

  // Facility control visibility (Employee Health/Workers Comp indicators)
  showFacilityControls?: boolean;
  showAllFacilitiesCheckbox?: boolean;

  // Facility dictionary disable state (Single facility site)
  disableFacilityLookup?: boolean;

  // Data-entry session
  showDataEntry?: boolean;
  activeDataTab?: 'Totals' | 'Service' | 'Specialty' | 'Provider';
  totalMonths?: IndicatorValue[];
  serviceEntries?: ManualEntryCategoryState[];
  specialtyEntries?: ManualEntryCategoryState[];
  providerEntries?: ManualEntryCategoryState[];
  /**
   * Raw cm-dictionarymultr rows (including any duplicate selections) for each
   * category. Persisting these — not just the deduped *Entries — lets the multr
   * rebuild duplicate rows on restore so the noDuplicateValidator re-fires and the
   * inline "Duplicate entries found" error survives tab/module navigation.
   */
  serviceRows?: Record<string, unknown>[];
  specialtyRows?: Record<string, unknown>[];
  providerRows?: Record<string, unknown>[];
  selectedServiceIndex?: number;
  selectedSpecialtyIndex?: number;
  selectedProviderIndex?: number;
  providerValuesChanged?: boolean;

  submittedMEForm?: boolean;
  manualEntrySaved?: boolean;
  /** Serialized clean grid baseline for dirty comparison; round-trips dirtiness across navigation. */
  cleanGridSnapshot?: string | null;
  /**
   * Header criteria snapshot taken when the data-entry session was opened. Restored
   * with the rest of the state so cancelling the "Update Will Remove Existing Data"
   * prompt still reverts the header after returning from another module.
   */
  savedFormValues?: ManualEntrySavedFormValues | null;
}

export interface GraphTabPlaceholderMap {
  facility: BehaviorSubject<string>;
}

export interface ProfileTabPlaceholderMap {
  facility: BehaviorSubject<string>;
  provider: BehaviorSubject<string>;
  specialty: BehaviorSubject<string>;
  service: BehaviorSubject<string>;
  providerGroup: BehaviorSubject<string>;
}

export interface ReportDataTransferTabPlaceholderMap {
  [key: string]: never;
}

export interface PlaceholderSubjectMap {
  GraphTab: GraphTabPlaceholderMap;
  ProfileTab: ProfileTabPlaceholderMap;
  Report_Data_Transfer: ReportDataTransferTabPlaceholderMap;
}

export interface GraphTabBooleanMap {
  facility?: boolean;
}

export interface ProfileTabBooleanMap {
  facility?: boolean;
  provider?: boolean;
  specialty?: boolean;
  service?: boolean;
  providerGroup?: boolean;
}

export interface TabBooleanMap {
  GraphTab: GraphTabBooleanMap;
  ProfileTab: ProfileTabBooleanMap;
}

export interface IndicatorEntity {
  OID?: number;
  LockID?: number;
  LockMessage?: string;
  ExtScreenID?: string;

  graphData?: {
    startMonth?: string;
    endMonth?: string;
    trend?: string;
    numberOfComparisonYears?: number;
    referenceByFiscalYear?: boolean;
    indicators?: IndicatorItem[];
    facilities?: FacilityItem[];
    selectAllFacilitiesCheckBox?: boolean;
    facilitiesPlaceholder?: string;
    facilitiesCountCache?: number;
    submittedIGForm?: boolean;
  };

  profileData?: {
    // Date and trend fields (5 fields)
    startMonth?: string;
    endMonth?: string;
    trend?: string;
    numberOfComparisonYears?: number;
    referenceByFiscalYear?: boolean;

    // Profile configuration (2 fields)
    profileType?: string;
    profile?: unknown;

    // Select all checkboxes (5 fields)
    includeAllProvidersCheckBox?: boolean;
    selectAllSpecialitiesCheckBox?: boolean;
    selectAllServicesCheckBox?: boolean;
    selectAllProviderGroupsCheckBox?: boolean;
    selectAllFacilitiesCheckBox?: boolean;

    // FormArray data
    facilities?: FacilityItem[];
    provider?: ProviderItem[];
    specialty?: SpecialtyItem[];
    services?: ServiceItem[];
    providerGroups?: ProviderGroupItem[];

    submittedIPForm?: boolean;
  };

  crossTabData?: CrossTabObj;

  manualEntryData?: ManualEntryData;

  profileTypeStorage?: {
    Service: {
      services: unknown[];
      selectAllServicesCheckBox: boolean;
      servicePlaceholder: string;
      serviceDisabled: boolean;
    };
    Specialty: {
      specialty: unknown[];
      selectAllSpecialitiesCheckBox: boolean;
      specialtyPlaceholder: string;
      specialtyDisabled: boolean;
    };
    Provider: {
      provider: unknown[];
      services: unknown[];
      specialty: unknown[];
      includeAllProvidersCheckBox: boolean;
      selectAllServicesCheckBox: boolean;
      selectAllSpecialitiesCheckBox: boolean;
      providerPlaceholder: string;
      servicePlaceholder: string;
      specialtyPlaceholder: string;
      providerDisabled: boolean;
      serviceDisabled: boolean;
      specialtyDisabled: boolean;
    };
    'Provider Group': {
      providerGroups: unknown[];
      selectAllProviderGroupsCheckBox: boolean;
      providerGroupPlaceholder: string;
      providerGroupDisabled: boolean;
    };
  };
}

export interface IndicatorItem {
  SmarTrackRules?: {
    OID?: string | number;
    Code?: string;
    Name?: string;
  };
  SmarTrackRulesName?: string;
}

export interface FacilityItem {
  facility?: {
    OID?: string | number;
    Code?: string;
    Name?: string;
  };
  facilityName?: string;
}

export interface ProviderItem {
  provider?: {
    OID?: string | number;
    Code?: string;
    Name?: string;
  };
  providerName?: string;
}

export interface SpecialtyItem {
  specialty?: {
    OID?: string | number;
    Code?: string;
    Name?: string;
  };
  specialtyName?: string;
}

export interface ServiceItem {
  service?: {
    OID?: string | number;
    Code?: string;
    Name?: string;
  };
  serviceName?: string;
}

export interface ProviderGroupItem {
  providerGroup?: {
    OID?: string | number;
    Code?: string;
    Name?: string;
  };
  providerGroupName?: string;
}

export interface RateTab {
  key: string;
  name: string;
}
export interface RateTabData {
  title: string;
  code: string;
  ruleType: string;
  description: string;
  referenceDate: string;
  provider: string;
  crosstab: string;
  Active: boolean;
  showTypeOfRuleField: boolean;
  typeOfRuleLabel: string;
  typeOfRuleValue: string;
  restrictions: unknown[];
  qualifyingDetails: unknown[];
}

export interface IndicatorOption {
  key: string;
  name: string;
}

export interface IndicatorDetails {
  TypeOfRule?: string;
  DaysAtRiskVariable?: { Name?: string };
  SumVariable?: { Name?: string };
  TargetTable?: { Name?: string };
}

export interface VariableItem {
  OID?: number;
  Name?: string;
  NumeratorOtherVars?: { OID?: number; Name?: string };
  DenominatorOtherVars?: { OID?: number; Name?: string };
}

export interface ProfileTableRow {
  indicatorOID?: number;
  indicatorCode?: string;
  indicator: string;
  facility?: string;
  facilityOID?: number;
  crossTabValues?: SmarTrackCompileCrossTab;
  isSubHeading: boolean;
  isSpacer: boolean;
  hasMenu: boolean;
  isCrossTabChild: boolean;
  isFirstInGroup: boolean;
  isSpannedByParent: boolean;
  isLabelTextRow: boolean;
  groupRowSpan: number;
  isFirstFacilityInBlock: boolean;
  isFirstCrossTabChild: boolean;
  facilityRowSpan: number;
  showFacilityName?: boolean;
  /** True for a Numerator/Denominator row grouped under its parent rate row (indicator name ends in "(N)"/"(D)"). */
  isNDChild?: boolean;
  /** First N/D row directly following its parent — top of the group connector. */
  isFirstNDChild?: boolean;
  /** Last N/D row in the group — bottom of the group connector. */
  isLastNDChild?: boolean;
  benchMark?: string;
  values: Record<string, string>;
  color?: string;
  fontName?: string;
  fontStyle?: string;
  fontSize?: string;
}

export interface IndicatorGraphResponse {
  IndicatorIdentifier?: string;
  Code?: string;
  TypeOfRule?: string;
  Name?: string;
  ReferenceDateVar?: { Name?: string };
  ReferenceProviderVar?: { Name?: string };
  CrosstabulateVariable?: { Name?: string };
  Active?: boolean;
  DisplaySymbol?: string;
  DisplaySymbolWhere?: string;
  DefaultFunction?: { Name?: string };
  Numerator?: { OID?: number; Name?: string };
  Denominator?: { OID?: number; Name?: string };
  NumeratorOtherVars?: VariableItem[];
  DenominatorOtherVars?: VariableItem[];
  QualifyingConditions?: unknown[];
  IndicatorRestrictions?: unknown[];
  DaysAtRiskVariable?: { Name?: string };
  SumVariable?: { Name?: string };
  TargetTable?: { Name?: string };
  SystemIndicator?: boolean;
}
