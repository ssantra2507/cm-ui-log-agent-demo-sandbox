import { MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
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

// NOTE: MemberRelationsStorageEntity and MemberRelationsTabs used to be stubbed here with a seven-member tab enum
// (including Comments and UserFields).  They are now owned by cm-model/member-relations.ts, which reflects the built
// form: five tabs, no Comments tab and no User Fields.  Nothing consumed the stubs.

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
