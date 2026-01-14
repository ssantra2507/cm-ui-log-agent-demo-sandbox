import { MidasFunctions, PatientRelations as ApiPatientRelations, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Risk Event Interface */
export interface PatientRelationsEvent extends ApiPatientRelations {
  ExtScreen?: UserFormForm;
}

/** PatientRelationsTabs enum for validation checking and navigation */
export enum PatientRelationsTabs {
  General,
  Outcomes,
  Attribution,
  Referrals,
  Interviews,
  NonPatient,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices */
export enum TabHeaders {
  General = 'General',
  Interviews = 'Interviews',
  Outcomes = 'Outcomes',
  Attribution = 'Attribution',
  Referrals = 'Referrals',
  NonPatient = 'Non-Patient',
  Comments = 'Comments',
  UserFields = 'User Fields',
}

/** String enum for user permission values to tab settings */
export enum PRIAuthFunctionsObjKey {
  General = 'TG',
  Interviews = 'TI',
  Outcomes = 'TO',
  Attribution = 'TA',
  Referrals = 'TR',
  NonPatient = 'TN',
  Comments = 'TC',
  FunctionComments = 'FC',
  UserFieldsEdit = 'FU',
  UserFieldsView = 'TU',
}

/** Enum of the Non-Patient Delete Modules */
// TODO Should this be here or be placed in a more common spot.
export enum NonPatientDeleteModules {
  Claims = 'Claims',
  EmployeeHealth = 'EmployeeHealth',
  PatientRelations = 'PatientRelations',
  Risk = 'Risk',
  WorkersComp = 'WorkersComp',
}

/** GetPatientRelationsTabReference returns the JSON object containing validation fields for tabs for the riskEvent */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetPatientRelationsTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      // column 1 General Tab
      Facility: PatientRelationsTabs.General,
      DateReceived: PatientRelationsTabs.General,
      DateOfEvent: PatientRelationsTabs.General,
      EventNo: PatientRelationsTabs.General,
      Loc: PatientRelationsTabs.General,
      Types: PatientRelationsTabs.General,
      PatientRelationsParameters: PatientRelationsTabs.General,
      Reviewer: PatientRelationsTabs.General,
      Status: PatientRelationsTabs.General,
      // column 2 General Tab
      EnteredBy: PatientRelationsTabs.General,
      InfoSource: PatientRelationsTabs.General,
      Time: PatientRelationsTabs.General,
      Shift: PatientRelationsTabs.General,
      Room: PatientRelationsTabs.General,
      RiskMgmt: PatientRelationsTabs.General,
      PhysNotified: PatientRelationsTabs.General,
      NotifiedPhysician: PatientRelationsTabs.General,
      Significance: PatientRelationsTabs.General,
      FollowUpDate: PatientRelationsTabs.General,
      DateClosed: PatientRelationsTabs.General,
      // Outcomes Tab
      Outcomes: PatientRelationsTabs.Outcomes,
      Treatment: PatientRelationsTabs.Outcomes,
      Comment: PatientRelationsTabs.Outcomes,
      // Attribution Tab
      Departments: PatientRelationsTabs.Attribution,
      Employees: PatientRelationsTabs.Attribution,
      Physicians: PatientRelationsTabs.Attribution,
      // Referrals Tab
      Referrals: PatientRelationsTabs.Referrals,
      // NonPatient Tab
      NonPTName: PatientRelationsTabs.NonPatient,
      NonPTID: PatientRelationsTabs.NonPatient,
      NonPTDOB: PatientRelationsTabs.NonPatient,
      NonPTHomePhone: PatientRelationsTabs.NonPatient,
      NonPTOccupation: PatientRelationsTabs.NonPatient,
      NonPTSex: PatientRelationsTabs.NonPatient,
      NonPTAddress1: PatientRelationsTabs.NonPatient,
      NonPTAddress2: PatientRelationsTabs.NonPatient,
      NonPTCity: PatientRelationsTabs.NonPatient,
      NonPTState: PatientRelationsTabs.NonPatient,
      NonPTZIP: PatientRelationsTabs.NonPatient,
      NonPTWorkPhone: PatientRelationsTabs.NonPatient,
      NonPTCellPhone: PatientRelationsTabs.NonPatient,
      // Interviews Tab
      Interviews: PatientRelationsTabs.Interviews,
    },
    ByTab: {
      General: [
        'Facility',
        'DateReceived',
        'DateOfEvent',
        'EventNo',
        'Loc',
        'Types',
        'PatientRelationsParameters',
        'Reviewer',
        'Status',
        'EnteredBy',
        'InfoSource',
        'Time',
        'Shift',
        'Room',
        'RiskMgmt',
        'PhysNotified',
        'NotifiedPhysician',
        'Significance',
        'FollowUpDate',
        'DateClosed',
      ],
      Outcomes: ['Outcomes', 'Treatment', 'Comment'],
      Attribution: ['Departments', 'Employees', 'Physicians'],
      Referrals: ['Referrals'],
      NonPatient: ['NonPTName', 'NonPTID'],
      Interviews: ['Interviews'],
    },
  };
}
export interface PatientRelationsStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  patientRelations: PatientRelationsEvent;
  secureOverride: boolean;
  secureAbstract: boolean;
  secureReason: boolean;
  secureComments: boolean;
  secureNotes: boolean;
  nonPatientNameParam: string;
  extScreenData: UserFormForm;
  generalTabBtnClicked: boolean;
  referralsTabBtnClicked: boolean;
  interviewsTabBtnClicked: boolean;
  isReferralsDependentFieldExpanded: boolean;
  isInterviewsDependentFieldExpanded: boolean;
  documentSidebarState?: boolean;
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  isInvalidDocSidebar?: boolean;
}
