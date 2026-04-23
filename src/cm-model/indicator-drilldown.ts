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

export interface DrilldownSummary {
  indicatorName: string;
  startMonth: string;
  endMonth: string;
  trend: string;
  facilities: string[];
}

export interface IndicatorDrilldownStorageEntity extends PillEntity {
  activeTab: 'encounters' | 'nonPatient';
  currentPage: number;
  pageSize: number;
}
