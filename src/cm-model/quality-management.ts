import {
  BloodBank,
  CriticalCare,
  DrugTherapy,
  MidasFunctions,
  Neonatal,
  Obstetrics,
  QualityManagement,
  Surgery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Quality Management Event Interface */
export interface QMEvent extends QualityManagement {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** QMEventTabs enum for validation checking and navigation */
export enum QMEventTabs {
  General,
  Comments,
  UserFields,
}

/** QMEventTabs enum for validation checking and navigation */
export enum CriticalCareTabs {
  General,
  Consultants,
  Support,
  Comments,
  UserFields,
}

export enum SurgeryTabs {
  General,
  Times,
  Staff,
  UserFields,
}
export enum BloodBankTabs {
  General,
  Abstract,
  Comments,
  UserFields,
}
export enum NeonatalTabs {
  General,
  UserFields,
}
export enum ObstetricsTabs {
  General,
  Comments,
  UserFields,
}
/** String enum for the tab-headings used to find tab indices */
export enum QMTabHeaders {
  General = 'General',
  Comments = 'Comments',
  UserFields = 'User Fields',
}

/** String enum for user permission values to tab settings */
export enum QMAuthFunctionsObjKey {
  General = 'TG',
  Comments = 'TC',
  FunctionComments = 'FC',
  UserFieldsEdit = 'FU',
  UserFieldsView = 'TU',
}

/** GetQMEventTabReference returns the JSON object containing validation fields for tabs for the QMEvents */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetQMEventTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      // General Tab
      DateOfReference: QMEventTabs.General,
      QMNo: QMEventTabs.General,
      Description: QMEventTabs.General,
      Events: QMEventTabs.General,
      // Comments Tab
      _Abstract: QMEventTabs.Comments,
    },
    ByTab: {
      General: ['DateOfReference', 'QMNo', 'Description', 'Events'],
      Comments: ['_Abstract'],
    },
  };
}

/** Quality Review Interface */
export interface QualityReview {
  /** saved status of the events */
  savedStatus?: boolean;
  eventIndex?: number;
  physicianIndex?: number;
  inquiryMode?: boolean;
}

/** Open Button Details */
export interface OpenButtonDetails {
  isOpenFlagExists: boolean;
  eventIndex: number;
  physicianIndex: number;
}

export interface QMEventStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  qmEvent: QMEvent;
  secureOverride: boolean;
  secureAbstract: boolean;
  secureComments: boolean;
  qmNo: string;
  originalQMNo: string;
  dateOfReference: string;
  extScreenData: UserFormForm;
  updatedEpisodeOID: number;
  duplicateQMNo: boolean;
  isNavigateToQR: boolean;
  qrRoute: string;
}

export interface DrugTherapyStorageEntity extends PillEntity {
  theData: DrugTherapy;
  extScreenData: UserFormForm;
  patient: Patient;
}

export interface CriticalCareStorageEntity extends PillEntity {
  theData: CriticalCare;
  extScreenData: UserFormForm;
  patient: Patient;
}
export interface SurgeryStorageEntity extends PillEntity {
  theData: Surgery;
  extScreenData: UserFormForm;
  patient: Patient;
}
export interface BloodBankStorageEntity extends PillEntity {
  theData: BloodBank;
  extScreenData: UserFormForm;
  patient: Patient;
}

export interface NeonatalStorageEntity extends PillEntity {
  theData: Neonatal;
  extScreenData: UserFormForm;
  patient: Patient;
}

export interface ObstetricsStorageEntity extends PillEntity {
  theData: Obstetrics;
  extScreenData: UserFormForm;
  patient: Patient;
}
