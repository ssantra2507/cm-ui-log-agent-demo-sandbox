import { HCMConcurrentReview, HCMConcurrentReviewPayer, UserFormForm } from 'projects/cm-midas-api';
import { Patient, PillEntity } from './public-api';

export interface HCMConcurrentReviewStorageEntity extends PillEntity {
  theData?: HCMConcurrentReview;
  seriesExtScreenData?: UserFormForm;
  episodeExtScreenData?: UserFormForm;
  patient?: Patient;
  patientOID?: number;
  status?: string;
  commentSidebarState?: boolean;
  edit: boolean;
  disableFieldsOnCompleteStatus?: boolean;
  readOnlyUser?: boolean;
  accordionState?: {
    detailsAccordion?: boolean;
    payerAccordion?: boolean;
    seriesAccordion?: boolean;
    symplrAccordionState?: number[];
  };
  PayerInfo?: Array<HCMConcurrentReviewPayer>;
  selectedTab?: string;
  extraUserfieldIds: string[];
  statusControl?: string;
  documentSidebarState: boolean;
  isInvalidDocSidebar: boolean;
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
