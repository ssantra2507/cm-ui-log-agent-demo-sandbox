import { MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { IndicatorEntity } from './indicator';

export interface IndicatorStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  theData: IndicatorEntity;
  activeTab?: 'GraphTab' | 'ProfileTab' | 'ManualEntryTab' | null;
  isSmartMenuCountUpdated?: boolean;
  restrictionData?: {
    mbSingleFacility: boolean;
    mbHasSecurityForAllFacilities: boolean;
  };
  spHasValue?: boolean;
  siteParametersLoaded?: boolean;
  facilityRestrictionsLoaded?: boolean;
}
