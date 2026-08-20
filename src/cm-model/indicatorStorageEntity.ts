import {
  DictItem,
  IndicatorProfiles,
  MidasFunctions,
  SmarTrackCompileCompileResults,
  SmarTrackCompileGINDInput,
  SmarTrackCompileInput,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';
import { EditAxisTabData } from 'src/cm-reporting/indicator-landing/display-graph/edit-axis-modal/edit-axis-modal.component';
import { PillEntity } from './core';
import { DatavisionNode } from './datavision-navigator';
import { IndicatorEntity, TabBooleanMap } from './indicator';
import { SmarTrackCompile } from './smarTrackCompile';

export interface ProfileViewContext {
  profileType: SmarTrackCompileProfileType;
  /** Dropdown options based on profile type (services/specialties/providers/providerGroups) */
  dropdownItems: DictItem[];
  /** Label for dropdown (e.g., "Service", "Specialty", "Provider", "Provider group") */
  dropdownLabel: string;
  /** For Provider type: default service/specialty per provider OID */
  providerDefaults?: Record<number, { defaultService: string; defaultSpecialty: string }>;
  /** For Provider type: currently displayed default service name */
  defaultService?: string;
  /** For Provider type: currently displayed default specialty name */
  defaultSpecialty?: string;
  /**For holding indicator profiles properties */
  IndicatorProfiles?: IndicatorProfiles;
  confidentialityStatement?: string;
  profileComment?: string;
  /** Display-only Profile name from a DVN hand-off when no confirmed IndicatorProfiles record was resolved */
  profileNameHint?: string;
}
export interface ScheduleReportState {
  reportName?: string;
  startDate?: string;
  startTime?: string;
  dateSettings?: 'keep' | 'auto' | 'monthly';
  dateSettingsMap?: Record<string, 'keep' | 'auto' | 'monthly'>;
  capturedDateRangesMap?: Record<string, { start: string; end: string }>;
  lastDaysMap?: Record<string, number | null>;
  expandedParamKeys?: string[];
  recipients?: Array<{ id: number; name: string; sendEmail: boolean; hasEmail: boolean }>;
  recipientsInitialized?: boolean;
  setupRecurrence?: boolean;
  relativeToSelectedDateMap?: Record<string, boolean>;
  monthlyRelativeMap?: Record<string, boolean>;
  recurrenceTab?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  daily?: { type: 'every' | 'weekday' | 'weekend'; every: number };
  weekly?: { every: number; days: string[] };
  monthly?: { type: 'day' | 'weekday'; day: number; every: number; week: string; weekDay: string; weekEvery: number };
  yearly?: { type: 'month' | 'weekday'; month: string; day: number; week: string; weekDay: string; weekMonth: string };
  recurrenceEnd?: { type: 'after' | 'by'; afterCount: number };
  recurrenceFieldMissingMap?: Record<string, boolean>;
  endByDate?: string;
  currentView?: 'general' | 'criteria' | 'settings';
  generalSubmitted?: boolean;
  settingsSubmitted?: boolean;
  criteriaSubmitted?: boolean;
}

/** Serialised Report Data Transfer embedded tab state, produced by
 * ReportDataTransferComponent.getStateForStorage() and consumed by applyStoredState().
 * Persisted by the host (Indicator Landing) via the pill store, mirroring the Manual Entry pattern. */
export interface ReportDataTransferTabState {
  indicator?: { OID: number; Name: string };
  startMonth?: string;
  endMonth?: string;
  allFacilitiesCheckBox?: boolean;
  facilities?: Array<{ facility: unknown; facilityName?: string }>;
  isIndicatorReadonly?: boolean;
  submittedForm?: boolean;
}

export interface IndicatorStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  theData: IndicatorEntity;
  isSmartMenuCountUpdatedRIND?: boolean;
  isSmartMenuCountUpdatedMIND?: boolean;
  activeTab?: 'GraphTab' | 'ProfileTab' | 'ManualEntryTab' | 'ReportDataTransferTab' | null;
  reportDataTransferNode?: DatavisionNode;
  /** Persisted Report Data Transfer tab state (form fields + UI flags). */
  reportDataTransferState?: ReportDataTransferTabState;
  restrictionData?: {
    mbSingleFacility: boolean;
    mbHasSecurityForAllFacilities: boolean;
  };
  restrictionDataManualEntry?: {
    mbSingleFacility: boolean;
    mbHasSecurityForAllFacilities: boolean;
  };
  spHasValue?: boolean;
  siteParametersLoaded?: boolean;
  facilityRestrictionsLoaded?: boolean;
  facilityRestrictionsLoadedManualEntry?: boolean;
  disableLookupMap?: TabBooleanMap;
  facilityCheckStatus?: {
    value: boolean;
    disabled: boolean;
  };
  graphScheduleSidebarOpen?: boolean;
  profileScheduleSidebarOpen?: boolean;
  graphSchedulePayload?: SmarTrackCompileGINDInput | null;
  profileSchedulePayload?: SmarTrackCompileInput | null;
  graphScheduleComponentState?: ScheduleReportState;
  profileScheduleComponentState?: ScheduleReportState;
  /** Display-only Profile field text from a DVN hand-off when no confirmed IndicatorProfiles record was resolved. */
  profileNameHint?: string;
  /** Indicator(s) from a DVN hand-off (the profile container's Rate children, or a directly-selected
   * indicator node) when no confirmed IndicatorProfiles record was resolved - used to build the
   * Indicators payload directly, skipping SmarTrackCompileIndicatorsGet. */
  dvnFallbackIndicators?: DictItem[];
}
export interface DisplayGraphStorageEntity extends PillEntity {
  Title: string;
  // Edit Title data (3 tabs)
  graphPrimaryTitle?: string;
  graphPrimaryTitleColor?: string;
  graphPrimaryTitleFont?: string;
  graphSecondaryTitle?: string;
  graphSecondaryTitleColor?: string;
  graphSecondaryTitleFont?: string;
  graphTertiaryTitle?: string;
  graphTertiaryTitleColor?: string;
  graphTertiaryTitleFont?: string;
  // Edit Axis data
  valueAxisData?: EditAxisTabData;
  timeLineAxisData?: EditAxisTabData;
  // Chart theme
  chartPalette?: string | number;
  // Chart type (from graph gallery)
  chartType?: string;
  // X-axis flags
  xGrid?: boolean;
  verticalLabels?: boolean;
  staggeredLabels?: boolean;
  showXLabels?: boolean;
  yGrid?: boolean;
  yInterlaced?: boolean;
  // Legend toggle
  includeLegendToggle?: boolean;
  // Chart data cache
  indData?: unknown[];
  chartData?: unknown[];
  rawIndicatorData?: unknown[];
  options?: SmarTrackCompile;
  graphYears?: string[];
  // Auto-open sidebar flag for new crosstab/provider pills
  shouldAutoOpenSidebar?: boolean;
  // Crosstab sidebar state
  showCrossTabSidebar?: boolean;
  // Sidebar state for persistence across pill switches
  sidebarState?: {
    wasSidebarOpen: boolean;
    crossTabDetails: unknown;
    checkedCount: number;
  };
  // Export note
  exportNote?: string;
}

export interface ProfileDetailsStorageEntity extends PillEntity {
  profileTitle?: string;
  compileResults?: SmarTrackCompileCompileResults;
  payload?: SmarTrackCompileInput;
  viewContext?: ProfileViewContext;
  selectedDropdownOID?: number;
  sortField?: string;
  sortOrder?: number;
  showNotes?: boolean;
}
