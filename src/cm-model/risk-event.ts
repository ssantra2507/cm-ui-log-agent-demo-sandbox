import { MidasFunctions, RiskManagement, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Risk Event Interface */
export interface RiskEvent extends RiskManagement {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** RiskEventTabs enum for validation checking and navigation */
export enum RiskEventTabs {
  General,
  Witnesses,
  Outcomes,
  Attribution,
  Referrals,
  NonPatient,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices */
export enum RiskTabHeaders {
  General = 'General',
  Witnesses = 'Witnesses',
  Outcomes = 'Outcomes',
  Attribution = 'Attribution',
  Referrals = 'Referrals',
  NonPatient = 'Non-Patient',
  Comments = 'Comments',
  UserFields = 'User Fields',
}

/** String enum for user permission values to tab settings */
export enum AuthFunctionsObjKey {
  General = 'TG',
  Witnesses = 'TW',
  Outcomes = 'TO',
  Attribution = 'TA',
  Referrals = 'TR',
  NonPatient = 'TN',
  Comments = 'TC',
  FunctionComments = 'FC',
  UserFieldsEdit = 'FU',
  UserFieldsView = 'TU',
}

/** GetRiskEventTabReference returns the JSON object containing validation fields for tabs for the riskEvent */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetRiskEventTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      // column 1 General Tab
      Facility: RiskEventTabs.General,
      DateReceived: RiskEventTabs.General,
      DateOfEvent: RiskEventTabs.General,
      EventNo: RiskEventTabs.General,
      Location: RiskEventTabs.General,
      Type: RiskEventTabs.General,
      RiskParameters: RiskEventTabs.General,
      // column 2 General Tab
      EnteredBy: RiskEventTabs.General,
      InfoSource: RiskEventTabs.General,
      Time: RiskEventTabs.General,
      Shift: RiskEventTabs.General,
      Significance: RiskEventTabs.General,
      Room: RiskEventTabs.General,
      Quantity: RiskEventTabs.General,
      physiciannotified: RiskEventTabs.General,
      NotifiedPhysician: RiskEventTabs.General,
      Status: RiskEventTabs.General,
      potentialliability: RiskEventTabs.General,
      DateClosed: RiskEventTabs.General,
      PhysicianWitnesses: RiskEventTabs.Witnesses,
      EmployeeWitnesses: RiskEventTabs.Witnesses,
      OtherWitnesses: RiskEventTabs.Witnesses,
      // Outcomes Tab
      Outcomes: RiskEventTabs.Outcomes,
      Treatment: RiskEventTabs.Outcomes,
      // Attribution Tab
      Interventions: RiskEventTabs.Outcomes,
      Departments: RiskEventTabs.Attribution,
      Employees: RiskEventTabs.Attribution,
      AttributionPhysicians: RiskEventTabs.Attribution,
      // Referrals Tab
      Referrals: RiskEventTabs.Referrals,
      // NonPatient Tab
      NonPTID: RiskEventTabs.NonPatient,
      NonPTName: RiskEventTabs.NonPatient,
      NonPTDOB: RiskEventTabs.NonPatient,
      NonPTHomePhone: RiskEventTabs.NonPatient,
      NonPTOccupation: RiskEventTabs.NonPatient,
      NonPTSex: RiskEventTabs.NonPatient,
      NonPTAddress1: RiskEventTabs.NonPatient,
      NonPTAddress2: RiskEventTabs.NonPatient,
      NonPTCity: RiskEventTabs.NonPatient,
      NonPTState: RiskEventTabs.NonPatient,
      NonPTZIP: RiskEventTabs.NonPatient,
      NonPTWorkPhone: RiskEventTabs.NonPatient,
      NonPTCellPhone: RiskEventTabs.NonPatient,
    },
    ByTab: {
      General: [
        'Facility',
        'DateReceived',
        'DateOfEvent',
        'EventNo',
        'Location',
        'Type',
        'RiskParameters',
        'EnteredBy',
        'InfoSource',
        'Time',
        'Shift',
        'Significance',
        'Room',
        'Quantity',
        'physiciannotified',
        'NotifiedPhysician',
        'Status',
        'potentialliability',
        'DateClosed',
      ],
      Witnesses: ['PhysicianWitnesses', 'EmployeeWitnesses', 'OtherWitnesses'],
      Outcomes: ['Outcomes', 'Treatment', 'Comment', 'Interventions'],
      Attribution: ['Departments', 'Employees', 'AttributionPhysicians'],
      Referrals: [
        'Referrals',
        // ],
      ],
      NonPatient: ['NonPTID', 'NonPTName'],
      Comments: ['_Abstract'],
    },
  };
}
export interface RiskEventStorageEntity extends PillEntity {
  documentSidebarState: boolean;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  riskEvent: RiskEvent;
  secureOverride: boolean;
  secureAbstract: boolean;
  secureReason: boolean;
  secureComments: boolean;
  nonPatientNameParam: string;
  extScreenData: UserFormForm;
  referralsTabBtnClicked: boolean;
  outcomesTabBtnClicked: boolean;
  isReferralsDependentFieldExpanded: boolean;
  btnCopytoQMClicked: boolean;
  qmEventFromRiskCreated: boolean;
  isDataSentToComplaince: boolean;
  dataSentToComplainceToastMessage: string;
  hideSendtoCompliance: boolean;
  UserfieldsClicked: boolean;
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  isCopyToQmDisabled?: boolean;
  isDeletePermission: boolean;
  isInvalidDocSidebar?: boolean;
  documentLength?: number;
  handleInlineOnSave?: boolean;
}
