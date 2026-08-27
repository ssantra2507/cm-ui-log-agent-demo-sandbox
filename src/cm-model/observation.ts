import { MidasFunctions, Observation, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** ObservationTabs enum for validation checking and navigation */
export enum ObservationTabs {
  GeneralTab,
  DxProceduresTab,
  UserFields,
}

/** GetObservationTabReference returns the JSON object containing validation fields for tabs for the Observation form */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetObservationTabReference(): { ByField; ByTab? } {
  return {
    ByField: {
      // General Tab
      StartDate: ObservationTabs.GeneralTab,
      StartTime: ObservationTabs.GeneralTab,
      EndDate: ObservationTabs.GeneralTab,
      EndTime: ObservationTabs.GeneralTab,
      AttendingPhysician: ObservationTabs.GeneralTab,
      AdmittingPhysician: ObservationTabs.GeneralTab,
      Disposition: ObservationTabs.GeneralTab,
      Location: ObservationTabs.GeneralTab,
      Room: ObservationTabs.GeneralTab,
      Complaint: ObservationTabs.GeneralTab,
      // Discharge DX / Procedures Tab
      DischargeDiagnosis: ObservationTabs.DxProceduresTab,
      Procedures: ObservationTabs.DxProceduresTab,
      // User Fields
      UserFields: ObservationTabs.UserFields,
    },
  };
}

/** ObservationStorageEntity stores the Observation form state for session-storage/pill restore */
export interface ObservationStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  encounterOID: number;
  patientOID: number;
  patient: Patient;
  theData: Observation;
  extScreenData: UserFormForm;
  commentSidebarState?: boolean;
  documentSidebarState?: boolean;
}
