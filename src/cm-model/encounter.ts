import { DictTerm, Encounter as ApiEncounter, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Encounter Interface */
export interface Encounter extends ApiEncounter {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** RiskEventTabs enum for validation checking and navigation */
export enum EncounterTabs {
  General,
  Other,
  Medical,
  History,
  Diagnoses,
  ProceduresDRGs,
  UserFields,
}

/** ObservationTabs enum for validation checking and navigation */
export enum ObservationTabs {
  General,
  DischargeDXProcedures,
  Comments,
  UserFields,
}

/** GetRiskEventTabReference returns the JSON object containing validation fields for tabs for the riskEvent */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetEncounterTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      Facility: EncounterTabs.General,
      AccountNo: EncounterTabs.General,
      EncounterTypeCurrent: EncounterTabs.General,
      StartDate: EncounterTabs.General,
      AdmittingStatus: EncounterTabs.General,
      AdmittingService: EncounterTabs.General,
      PrimaryCarePhysician: EncounterTabs.General,
      StartTime: EncounterTabs.General,
      EndTime: EncounterTabs.General,
      Location: EncounterTabs.Other,
      PrincipalPayer: EncounterTabs.Other,
      SecondaryPayer: EncounterTabs.Other,
      EncounterComments: EncounterTabs.General,
      // EncounterIDNumbers grid
      EncounterIDNumbers: EncounterTabs.General,
      EncounterIDNumber: EncounterTabs.General,
      EncounterIDType: EncounterTabs.General,
      // Providers grid
      Providers: EncounterTabs.General,
      Provider: EncounterTabs.General,
      ProviderType: EncounterTabs.General,
      // Other Tab
      Room: EncounterTabs.Other,
      AccommodationType: EncounterTabs.Other,
      Complaints: EncounterTabs.Other,
      AdmittingSource: EncounterTabs.Medical,
      ReferralSource: EncounterTabs.Medical,
      MedicalGroup: EncounterTabs.Medical,
      AdmittingSpecialty: EncounterTabs.Medical,
      Procedures: EncounterTabs.ProceduresDRGs,
      Procedure: EncounterTabs.ProceduresDRGs,
      CPTModifierDetails: EncounterTabs.ProceduresDRGs,
      DRG: EncounterTabs.ProceduresDRGs,
      Charge: EncounterTabs.ProceduresDRGs,
      DateOfFollowUp: EncounterTabs.ProceduresDRGs,
    },
  };
}

export interface EncounterStorageEntity extends PillEntity {
  documentSidebarState: boolean;
  isInvalidDocSidebar?: boolean;
  functionCode: MidasFunctions;
  encounterOID: number;
  patientOID: number;
  patient: Patient;
  theData: Encounter;
  secureComments: boolean;
  secureOverride: boolean;
  isInpatient: boolean;
  EncounterTypeDefaultOID: number;
  EncounterTypeCached: DictTerm;
  extScreenData: UserFormForm;
  AccountNumberValid: string;
  AccountNumberCached: DictTerm;
  AccountNumberType: number;
  AccountNumberMessage: string;
  DRGValid: boolean;
  DRGCached: DictTerm;
  providersTabBtnClicked: boolean;
  generalTabBtnClicked: boolean;
  diagnosistabBtnClicked: boolean;
  procedureTabBtnClicked: boolean;
  isProceduresDependentGridExpanded: boolean;
  hasMandatoryField:boolean;
  isInvalidUf:boolean;
  hasMandatoryUserFieldsRules:boolean;
}

export interface ObservationStorageEntity extends PillEntity {
  extScreenData: UserFormForm;
  patient: Patient;
}
