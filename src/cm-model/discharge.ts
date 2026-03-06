import { Encounter, MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** DischargeTabs enum for validation checking and navigation */
export enum DischargeTabs {
  General,
  Procedures,
  Changes,
  Severity,
}

/** GetDischargeTabReference returns the JSON object containing validation fields for tabs for the discharge */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetDischargeTabReference() {
  return {
    ByField: {
      // General Tab
      EndDate: DischargeTabs.General,
      EndTime: DischargeTabs.General,
      DRG: DischargeTabs.General,
      // Diagnoses grid
      Diagnoses: DischargeTabs.General,
      Dx: DischargeTabs.General,
      DateOfOnset: DischargeTabs.General,
      // APC grid
      APC: DischargeTabs.General,
      // Procedures Tab
      Procedures: DischargeTabs.Procedures,
      Procedure: DischargeTabs.Procedures,
      DateOfProcedure: DischargeTabs.Procedures,
      // CPTModifierDetails grid
      CPTModifierDetails: DischargeTabs.Procedures,
      // Consultants grid
      Consultants: DischargeTabs.Procedures,
      // Changes Tab
      DRGReimbursement: DischargeTabs.Changes,
      ActualReimbursement: DischargeTabs.Changes,
      Charge: DischargeTabs.Changes,
      Cost: DischargeTabs.Changes,
      // CostCenters grid
      CostCenters: DischargeTabs.Changes,
      CostCenter: DischargeTabs.Changes,
      CostCenterAmount: DischargeTabs.Changes,
      // Severity Tab
      SeverityAdmission: DischargeTabs.Severity,
      SeverityOutcome: DischargeTabs.Severity,
      SeverityOther: DischargeTabs.Severity,
    },
  };
}

export interface DischargeStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  encounterOID: number;
  patientOID: number;
  patient: Patient;
  theData: Encounter;
  secureComments: boolean;
  secureOverride: boolean;
  outpatientCheck: boolean;
  generalTabBtnClicked: boolean;
  proceduresTabBtnClicked: boolean;
  changesTabBtnClicked: boolean;
  isProcedureDependentGridExpanded: boolean;
  isInvalidDocSidebar?: boolean;
  documentSidebarState?: boolean;
}
