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
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  documentSidebarState: boolean;
  isInvalidDocSidebar?: boolean;
}

// NOTE: MemberRelationsStorageEntity and MemberRelationsTabs used to be stubbed here with a seven-member tab enum
// (including Comments and UserFields).  They are now owned by cm-model/member-relations.ts, which reflects the built
// form: five tabs, no Comments tab and no User Fields.  Nothing consumed the stubs.

/** Session-storage (pill restore) shape for the Medical History screen (PMHE / PMHI). */
export interface MedicalHistoryStorageEntity extends PillEntity {
  theData: MedicalHistory;
  extScreenData: UserFormForm;
  patient: Patient;
  selectedTabIndex: number;
  customGridState: MedicalHistoryGridState;
  formState: string;
}

/** Expansion state of one Medical History grid.
 *  `ID` is the row's array index, `Status` whether it is open, and `Touched` whether the user had already
 *  interacted with that row before leaving - inline errors are gated on `invalid && touched`, so without
 *  `Touched` a restored invalid row would come back with its errors silently hidden. */
export interface MedicalHistoryGridRowState {
  ID: number;
  Status: boolean;
  Touched?: boolean;
}

/** Expansion state of each Medical History grid, held locally on the component.
 *  Deliberately not stored in `CmCaseManagementService.customGridState`, whose seven keys are a fixed
 *  set that all alias one object literal. */
export interface MedicalHistoryGridState {
  Allergies: MedicalHistoryGridRowState;
  Immunizations: MedicalHistoryGridRowState;
  PatientIdentifiedIllnesses: MedicalHistoryGridRowState;
  Medications: MedicalHistoryGridRowState;
  DiagnosticTests: MedicalHistoryGridRowState;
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
