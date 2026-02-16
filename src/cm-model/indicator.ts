export type TabKey = 'GraphTab' | 'ProfileTab';


import { BehaviorSubject } from 'rxjs';

export interface GraphTabPlaceholderMap {
  facility: BehaviorSubject<string>;
}

export interface ProfileTabPlaceholderMap {
  facility: BehaviorSubject<string>;
  provider: BehaviorSubject<string>;
  speciality: BehaviorSubject<string>;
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
  speciality?: boolean;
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
  speciality?: number;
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
  };

  profileData?: {
    //add for profile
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
