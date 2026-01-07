import { MidasFunctions, QualityMgmtReview, QualityMgmtReviewReview, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Quality Management Event Interface */
export interface QREvent extends QualityMgmtReview {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** QREventTabs enum for validation checking and navigation */
export enum QREventTabs {
  Process,
  Summary,
}

/** String enum for the tab-headings used to find tab indices */
export enum QRTabHeaders {
  Process = 'Process/Comments',
  Summary = 'Summary/Actions',
}

/** String enum for user permission values to tab settings */
export enum QRAuthFunctionsObjKey {
  Process = 'TP',
  Summary = 'TS',
}

/** GetQMEventTabReference returns the JSON object containing validation fields for tabs for the QMEvents */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetQREventTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      Comments: QREventTabs.Process,
      Events: QREventTabs.Summary,
      DateOfReview: QREventTabs.Process,
      PeerReviewer: QREventTabs.Process,
      RoutingDate: QREventTabs.Process,
      RoutingDisposition: QREventTabs.Process,
      ServiceCommitteeReferral: QREventTabs.Process,
      Template: QREventTabs.Process,
    },
    ByTab: {
      'Process/Comments': [
        'Comments',
        'DateOfReview',
        'PeerReviewer',
        'RoutingDate',
        'RoutingDisposition',
        'ServiceCommitteeReferral',
        'Template',
      ],
      'Summary/Actions': ['Events'],
    },
  };
}
export interface QREventStorageEntity extends PillEntity {
  documentSidebarState?: boolean;
  documentLength?: number;
  isInvalidDocSidebar: boolean;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  qrEvent: QREvent;
  secureOverride: boolean;
  secureAbstract: boolean;
  secureComments: boolean;
  qmNo: string;
  originalQMNo: string;
  serviceCommittee: string;
  reviewSeries: Array<QualityMgmtReviewReview>;
}
