import { EmergencyRoom as ApiEmergencyRoom, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Emergency Room Interface — the ER entity plus the extended-screen (User Fields) data */
export interface EmergencyRoom extends ApiEmergencyRoom {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** EmergencyRoomTabs enum for validation checking and navigation */
export enum EmergencyRoomTabs {
  General,
  DischargeDiagnoses,
  UserFields,
}

/** GetEmergencyRoomTabReference returns the JSON object mapping each validating field to its tab. */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetEmergencyRoomTabReference() {
  // ByField maps a form field name to the tab it lives on (used for invalid-tab highlighting).
  return {
    ByField: {
      StartDate: EmergencyRoomTabs.General,
      StartTime: EmergencyRoomTabs.General,
      EndDate: EmergencyRoomTabs.General,
      EndTime: EmergencyRoomTabs.General,
      AttendingPhysician: EmergencyRoomTabs.General,
      TreatingPhysician: EmergencyRoomTabs.General,
      Disposition: EmergencyRoomTabs.General,
      AdmissionAcuity: EmergencyRoomTabs.General,
      DischargeAcuity: EmergencyRoomTabs.General,
      CodeArrest: EmergencyRoomTabs.General,
      AdmittingDiagnosis: EmergencyRoomTabs.General,
      DischargeDiagnosis: EmergencyRoomTabs.DischargeDiagnoses,
    },
  };
}

/** Session-storage entity for the Emergency Room pill (restore/resume on tab switch). */
export interface EmergencyRoomStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  encounterOID: number;
  patientOID: number;
  patient: Patient;
  theData: EmergencyRoom;
  extScreenData: UserFormForm;
  userfieldsClicked?: boolean;
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  documentSidebarState?: boolean;
}
