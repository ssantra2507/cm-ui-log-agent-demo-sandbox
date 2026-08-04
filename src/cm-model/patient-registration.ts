import { MedicalHistory, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient, PatReg } from './patient';

export interface RegistrationStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  PatientOID: number;
  patientName: string;
  patientData: PatReg;
  hasUNVID: boolean;
  patient: Patient;
  extScreenData: UserFormForm;
  demographicsTabBtnClicked: boolean;
  physiciansTabBtnClicked: boolean;
  directivesTabBtnClicked: boolean;
  insuranceTabBtnClicked: boolean;
  contactsTabBtnClicked: boolean;
  isContactDependentGridExpanded: boolean;
  isInsuranceDependentGridExpanded: boolean;
  hasMandatoryField:boolean;
  isInvalidUf:boolean;
  hasMandatoryUserFieldsRules:boolean;
  documentSidebarState: boolean;
  isInvalidDocSidebar?: boolean;
}

export interface MemberRelationsStorageEntity extends PillEntity {
  extScreenData: UserFormForm;
  patient: Patient;
}
export enum MemberRelationsTabs {
  General,
  Attribution,
  DepartmentReferrals,
  AgencyReferrals,
  ProviderReferrals,
  Comments,
  UserFields,
}

/** Session-storage (pill restore) shape for the Medical History screen (PMHE / PMHI). */
export interface MedicalHistoryStorageEntity extends PillEntity {
  theData: MedicalHistory;
  extScreenData: UserFormForm;
  patient: Patient;
  selectedTabIndex: number;
  customGridState: MedicalHistoryGridState;
}

/** Expansion state of each Medical History grid, held locally on the component.
 *  Deliberately not stored in `CmCaseManagementService.customGridState`, whose seven keys are a fixed
 *  set that all alias one object literal. */
export interface MedicalHistoryGridState {
  Allergies: { ID: number; Status: boolean };
  Immunizations: { ID: number; Status: boolean };
  PatientIdentifiedIllnesses: { ID: number; Status: boolean };
  Medications: { ID: number; Status: boolean };
  DiagnosticTests: { ID: number; Status: boolean };
}

/** MedicalHistoryTabs enum for validation checking and navigation */
export enum MedicalHistoryTabs {
  General,
  MedicationsDiagnosticTests,
  UserFields,
}

/** Get Medical History tab references - maps each validated form control to the tab it lives on. */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function getMedicalHistoryTabReferences() {
  return {
    ByField: {
      Allergies: MedicalHistoryTabs.General,
      Immunizations: MedicalHistoryTabs.General,
      PatientIdentifiedIllnesses: MedicalHistoryTabs.General,
      Medications: MedicalHistoryTabs.MedicationsDiagnosticTests,
      DiagnosticTests: MedicalHistoryTabs.MedicationsDiagnosticTests,
    },
    ByTab: {
      General: ['Allergies', 'Immunizations', 'PatientIdentifiedIllnesses'],
      MedicationsDiagnosticTests: ['Medications', 'DiagnosticTests'],
      UserFields: [],
    },
  };
}

export interface AuthorizationStorageEntity extends PillEntity {
  extScreenData: UserFormForm;
  patient: Patient;
}

/** AuthorizationTabs enum for validation checking and navigation */
export enum AuthorizationTabs {
  General,
  Services,
  UserFields,
}
