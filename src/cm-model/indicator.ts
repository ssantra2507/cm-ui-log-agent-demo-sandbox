export type TabKey = 'GraphTab' | 'ProfileTab';

export interface TabBooleanMap {
  GraphTab: boolean;
  ProfileTab: boolean;
}

export interface TabNumberMap {
  GraphTab?: number;
  ProfileTab?: number;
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
