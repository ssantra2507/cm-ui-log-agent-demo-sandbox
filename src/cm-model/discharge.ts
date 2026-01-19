import { Encounter, MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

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
