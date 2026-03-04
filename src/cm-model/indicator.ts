export type TabKey = 'GraphTab' | 'ProfileTab';

import { BehaviorSubject } from 'rxjs';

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

export interface PlaceholderSubjectMap {
  GraphTab: GraphTabPlaceholderMap;
  ProfileTab: ProfileTabPlaceholderMap;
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

export interface GraphTabNumberMap {
  facility?: number;
}

export interface ProfileTabNumberMap {
  facility?: number;
  provider?: number;
  specialty?: number;
  service?: number;
  providerGroup?: number;
}

export interface TabNumberMap {
  GraphTab: GraphTabNumberMap;
  ProfileTab: ProfileTabNumberMap;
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

    // Dictionary arrays (5 arrays)
    facilities?: FacilityItem[];
    provider?: ProviderItem[];
    specialty?: SpecialtyItem[];
    services?: ServiceItem[];
    providerGroups?: ProviderGroupItem[];

    // Placeholder cache (5 placeholders)
    facilitiesPlaceholder?: string;
    providersPlaceholder?: string;
    specialtiesPlaceholder?: string;
    servicesPlaceholder?: string;
    providerGroupsPlaceholder?: string;

    // Count cache (5 counts)
    facilitiesCountCache?: number;
    providersCountCache?: number;
    specialtiesCountCache?: number;
    servicesCountCache?: number;
    providerGroupsCountCache?: number;

    submittedIPForm?: boolean;
  };

  crossTabData?: {
    crossTabs?: unknown[]; // Array of SmarTrackCompileCrossTab
    profileOID?: number;
    profileName?: string;
    formValues?: Record<string, unknown>; // Stores checkbox states and selected values
    checkedCount?: number;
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
