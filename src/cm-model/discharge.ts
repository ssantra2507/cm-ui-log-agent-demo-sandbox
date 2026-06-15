import { Encounter, MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** DischargeTabs enum for validation checking and navigation */
export enum DischargeTabs {
  GeneralTab,
  ProceduresTab,
  ChangesTab,
  SeverityTab,
}

/** GetDischargeTabReference returns the JSON object containing validation fields for tabs for the discharge */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetDischargeTabReference() {
  return {
    ByField: {
      // General Tab
      EndDate: DischargeTabs.GeneralTab,
      EndTime: DischargeTabs.GeneralTab,
      DRG: DischargeTabs.GeneralTab,
      // Diagnoses grid
      Diagnoses: DischargeTabs.GeneralTab,
      Dx: DischargeTabs.GeneralTab,
      DateOfOnset: DischargeTabs.GeneralTab,
      // APC grid
      APC: DischargeTabs.GeneralTab,
      // Procedures Tab
      Procedures: DischargeTabs.ProceduresTab,
      Procedure: DischargeTabs.ProceduresTab,
      DateOfProcedure: DischargeTabs.ProceduresTab,
      // CPTModifierDetails grid
      CPTModifierDetails: DischargeTabs.ProceduresTab,
      // Consultants grid
      Consultants: DischargeTabs.ProceduresTab,
      // Changes Tab
      DRGReimbursement: DischargeTabs.ChangesTab,
      ActualReimbursement: DischargeTabs.ChangesTab,
      Charge: DischargeTabs.ChangesTab,
      Cost: DischargeTabs.ChangesTab,
      // CostCenters grid
      CostCenters: DischargeTabs.ChangesTab,
      CostCenter: DischargeTabs.ChangesTab,
      CostCenterAmount: DischargeTabs.ChangesTab,
      // Severity Tab
      SeverityAdmission: DischargeTabs.SeverityTab,
      SeverityOutcome: DischargeTabs.SeverityTab,
      SeverityOther: DischargeTabs.SeverityTab,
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
