import {
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncounterItem,
  SmarTrackCompileLabels,
  SmarTrackCompileNonPatient,
  DictTerm,
} from 'projects/cm-midas-api';
import { PillEntity } from './core';

export interface DrilldownEncounter {
  acctNumber: string;
  mrn: string;
  name: string;
  encounterStart: string;
  encounterEnd: string;
  type: string;
  facility: string;
}

export interface DrilldownNonPatient {
  nonPatientId: string;
  name: string;
  eventDate: string;
  dateOfBirth: string;
  age: string;
  sex: string;
  homePhone: string;
}

export interface DrilldownSummaryItem {
  label: string;
  value: string;
}

export interface DrilldownSummary {
  indicatorName: string;
  startMonth: string;
  endMonth: string;
  trend: string;
  facilities: string[];
  profileDetails: DrilldownSummaryItem[];
}

export interface DrilldownContext {
  selectedDropdownLabel?: string;
  defaultService?: string;
  defaultSpecialty?: string;
  facilityName?: string;
  trend?: string;
  source?: 'profile' | 'graph';
}

export interface IndicatorDrilldownStorageEntity extends PillEntity {
  activeTab: 'encounters' | 'nonPatient';
  currentPage: number;
  pageSize: number;
  payload?: SmarTrackCompileDrillDownResults;
  ddi?: SmarTrackCompileDrillDownInput;
  drilldownContext?: DrilldownContext;
  summary?: DrilldownSummary;
  encounterItems?: SmarTrackCompileEncounterItem[];
  encounterLabels?: SmarTrackCompileLabels[];
  nonPatients?: SmarTrackCompileNonPatient[];
  allowedModules?: string; // AllowFunction from indicator definition
  showEncountersTab?: boolean;
  showNonPatientTab?: boolean;
  selectedIdTypes?: DictTerm[];
}
