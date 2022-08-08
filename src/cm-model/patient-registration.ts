import { MemberRelations, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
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
}

export interface MemberRelationsStorageEntity extends PillEntity {
  theData: MemberRelations;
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
