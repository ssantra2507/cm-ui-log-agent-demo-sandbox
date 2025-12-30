import {
  HCMConcurrentReview,
  EncounterPayer,
  UserFormForm,
  HCMAvoidDeniedDays,
  HCMDischPlanning,
  HCMSupport,
  HCMSupportHCMExtendSupportScreen,
} from 'projects/cm-midas-api';
import { customGridStateManagement, dischargeGridStateManagement } from 'src/cm-case-management/cm-case-management';
import { Patient, PillEntity } from './public-api';

export interface HCMConcurrentReviewStorageEntity extends PillEntity {
  theData?: HCMConcurrentReview;
  seriesExtScreenData?: UserFormForm;
  episodeExtScreenData?: UserFormForm;
  patient?: Patient;
  patientOID?: number;
  status?: string;
  payerOID: number;
  payerName: string;
  edit: boolean;
  disableFieldsOnCompleteStatus?: boolean;
  accordionState?: {
    detailsAccordion?: boolean;
    payerAccordion?: boolean;
    seriesAccordion?: boolean;
    symplrAccordionState?: number[];
  };
}

/** HCMCurrentReviewEventTabs enum for validation checking and navigation */
export enum HCMConcurrentReviewEventTabs {
  General,
  Payers,
  Referral,
  InterQualMRS,
  MCG,
  Comments,
  EpisodeUserFields,
  SeriesUserFields,
}

export enum HCMConcurrentReviewSeriesFields {
  OID = 'OID',
  LockID = 'LockID',
  LockMessage = 'LockMessage',
  ExtScreenID = 'ExtScreenID',
  AdmitReview = 'AdmitReview',
  DateOfNextReview = 'DateOfNextReview',
  DiagnosticCategory = 'DiagnosticCategory',
  DRGHCM = 'DRGHCM',
  EncounterOID = 'EncounterOID',
  Extended = 'Extended',
  HCMDiagnosis = 'HCMDiagnosis',
  HCMPermanentReviewer = 'HCMPermanentReviewer',
  HCMProcedure = 'HCMProcedure',
  InternalEncID = 'InternalEncID',
  LastUpdateHCMCert = 'LastUpdateHCMCert',
  LastUpdateHCMConcurrent = 'LastUpdateHCMConcurrent',
  LastWorklistLocation = 'LastWorklistLocation',
  LastWorklistRoom = 'LastWorklistRoom',
  LOS = 'LOS',
  PatientOID = 'PatientOID',
  Priority = 'Priority',
  StateDRGHCM = 'StateDRGHCM',
  UpdateByHCMCert = 'UpdateByHCMCert',
  UpdateByHCMConcurrent = 'UpdateByHCMConcurrent',
  ConcurrentReviews = 'ConcurrentReviews',
  LOSAverage = 'LOSAverage',
  LOSGeometric = 'LOSGeometric',
  CDIWorkingDRG = 'CDIWorkingDRG',
  CDIArithmeticLOS = 'CDIArithmeticLOS',
  CDIGeometricLOS = 'CDIGeometricLOS',
  Payers = 'Payers',
  Reasons = 'Reasons',
  Files = 'Files',
}
export enum HCMCertificationFieldLabels {
  AuthorizationNo = 'Authorization no.',
  CertDays = 'Certification Days',
  CertificationHistoryComments = 'Certification comments',
  Company = 'Company',
  DateOfCertBegin = 'Start date',
  DateOfCertEnd = 'End date',
  DateSubmitted = 'Date submitted',
  Fax = 'Fax',
  Phone = 'Phone',
  ReferenceNo = 'Reference no.',
  Service = 'Service',
  Status = 'Status',
  SubmitTo = 'Submit To',
  SubmittedBy = 'Submitted By',
  Time = 'Time',
  TypeOfDaysCertified = 'Type of Days Certified',
  UnitsAuthorized = 'Units authorized',
  UnitsRemaining = 'Units remaining',
  UnitsUsed = 'Units used',
  PayerStatus = 'Payer status',
  SubscriberSSN = 'SSN',
  PolicyNo = 'Insurance no.',
  GroupID = 'Group ID',
  PayerComments = 'Payer Comments',
}
export interface HCMCertificationStorageEntity extends PillEntity {
  theData: EncounterPayer;
  extScreenData: UserFormForm;
  patient: Patient;
  accordionState?: {
    userFieldsAccordion?: boolean;
    symplrAccordionState?: number[];
  };
  theTotalCertDaysCount?: number;
  expandedRowIndex?: number;
  lastSelectedPayerIndex?: number;
  commentSidebarState?: boolean;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
  documentLength?: number;
}

/** HCMCertificationTabs enum for validation checking and navigation */
export enum HCMCertificationTabs {
  Certifications,
  PayerDetails,
  Comments,
  UserFields,
}

export interface HCMAvoidableDeniedStorageEntity extends PillEntity {
  theData: HCMAvoidDeniedDays;
  extScreenData: UserFormForm;
  patient: Patient;
  accordionState?: {
    userFieldsAccordion?: boolean;
    Entries: boolean;
    CommonFields: boolean;
    symplrAccordionState?: number[];
  };
  commentSidebarState?: boolean;
  customGridState?: customGridStateManagement;
  selectedRowIndex: number;
  selectedTabIndex: number;
  payersDataCount: number;
  isNotEmptyForm: boolean;
  isInvalidDocSidebar: boolean;
  documentSidebarState: boolean;
  documentLength: number;
}

/** HCMAvoidableDeniedTabs enum for validation checking and navigation */
export enum HCMAvoidableDeniedTabs {
  PayerAttributions,
  Shipping,
  Appeal,
  Notes,
  EntryGrid,
  Comments,
  CommonFields,
  UserFields,
}

export enum HCMAvoidableEntryGridTabs {
  PayerAttributions,
  Shipping,
  Appeal,
  Notes,
  EntryGrid,
}

export interface sdohDataInfo {
  searchValue: string;
}

export interface HCMDischargePlanningStorageEntity extends PillEntity {
  theData: HCMDischPlanning;
  extScreenData: UserFormForm;
  patient: Patient;
  accordionState?: {
    userFieldsAccordion?: boolean;
    detailsAccordion?: boolean;
    symplrAccordionState?: number[];
  };
  selectedTabIndex: number;
  customGridState: dischargeGridStateManagement;
  sdohDataInfo: sdohDataInfo;
  documentLength?: number;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
}

/** HCMDischargePlanningTabs enum for validation checking and navigation */
export enum HCMDischargePlanningTabs {
  PatientAssessment,
  DischargeInfo,
  SDOH,
  Comments,
  UserFields,
}

export interface HCMSupportServicesStorageEntity extends PillEntity {
  theData?: HCMSupport;
  seriesExtScreenData?: UserFormForm;
  episodeExtScreenData?: UserFormForm;
  disableFieldsOnCompleteStatus?: boolean;
  readOnlyUser?: boolean;
  patient?: Patient;
  isInquiryMode?: boolean;
  patientOID?: number;
  accordionState?: {
    detailsAccordion?: boolean;
    seriesAccordion?: boolean;
    symplrAccordionState?: number[];
  };
  extraUserfieldIds: string[];
  selectedTabIndex?: number;
  status?: string;
  loadData?: HCMSupportHCMExtendSupportScreen;
  edit?: boolean;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
}

/** HCMSupportServicesEventTabs enum for validation checking and navigation */
export enum HCMSupportServicesTabs {
  General,
  Comments,
  EpisodeUserFields,
  SeriesUserFields,
}
