import {
  PatDemographicInfo,
  PatDemographics,
  Patient as ApiPatient,
  PatLUResultsPatient,
  UserFormForm,
  PatLUResultsEncounter,
} from 'projects/cm-midas-api';

/** Patient describes the patient object */
// eslint-disable-next-line
export interface Patient extends PatientDemographics {
  FocusName?: string;
}

export interface PatientLookupDetails {
Name?: string;
    BirthDate?: string;
    IDNumber1?: string;
    IDNumber2?: string;
    OID?: number;
    Encounters?: Array<PatLUResultsEncounter>;
    SelectedEncounter?: PatLUResultsEncounter;
    SelectedEpisodeOID?: number;
    IsNonPatient?: boolean;
    NonPatientName?: string;
}

interface PatientDemographics extends PatDemographics {
  Info?: PatientDemographicsInfo;
}

interface PatientDemographicsInfo extends PatDemographicInfo {
  EpisodeOID?: number;
}

export interface PatientLUResults extends PatLUResultsPatient {
  PatOID?: number;
  EncOID?: number;
  StartDate?: string;
}

/** Patient Registry Data */
export interface PatReg extends ApiPatient {
  ExtScreen?: UserFormForm;
}

/** Patient Register enum for validation checking and navigation */
export enum PatRegTabs {
  Demographics,
  PhysiciansDirectives,
  Home,
  Work,
  Contacts,
  Insurance,
  OtherNames,
  UserFields,
}

/** Get Patient Registration Tabs Reference returns the JSON object containing validation fields for tabs for the riskEvent */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetPatRegTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      Name: PatRegTabs.Demographics,
      UNVID: PatRegTabs.Demographics,
      PatientIDNumbers: PatRegTabs.Demographics,
      DOB: PatRegTabs.Demographics,
      Age: PatRegTabs.Demographics,
      Sex: PatRegTabs.Demographics,
      DateOfDeath: PatRegTabs.Demographics,
      Hispanic: PatRegTabs.Demographics,
      MaritalStatus: PatRegTabs.Demographics,
      Language: PatRegTabs.Demographics,
      Citizenship: PatRegTabs.Demographics,
      Religion: PatRegTabs.Demographics,
      Races: PatRegTabs.Demographics,
      Physicians: PatRegTabs.PhysiciansDirectives,
      AdvanceDirective: PatRegTabs.PhysiciansDirectives,
      Address1: PatRegTabs.Home,
      Address2: PatRegTabs.Home,
      City: PatRegTabs.Home,
      HomeCounty: PatRegTabs.Home,
      State: PatRegTabs.Home,
      ZIP: PatRegTabs.Home,
      HomeCountry: PatRegTabs.Home,
      HomePhoneNumber: PatRegTabs.Home,
      HomeEmail: PatRegTabs.Home,
      WorkAddress1: PatRegTabs.Work,
      WorkAddress2: PatRegTabs.Work,
      WorkCity: PatRegTabs.Work,
      WorkCounty: PatRegTabs.Work,
      WorkState: PatRegTabs.Work,
      WorkZIP: PatRegTabs.Work,
      WorkCountry: PatRegTabs.Work,
      WorkPhoneNumber: PatRegTabs.Work,
      WorkEmail: PatRegTabs.Work,
      Organization: PatRegTabs.Work,
      Occupation: PatRegTabs.Work,
      VocationalEffort: PatRegTabs.Work,
      Contacts: PatRegTabs.Contacts,
      Payer: PatRegTabs.Insurance,
    },
    ByTab: {
      Demographics: [
        'Name',
        'UNVID',
        'PatientIDNumbers',
        'DOB',
        'Age',
        'Sex',
        'DateOfDeath',
        'Hispanic',
        'MaritalStatus',
        'Language',
        'Citizenship',
        'Religion',
        'Races',
      ],
      PhysiciansDirectives: ['Physicians', 'AdvanceDirective'],
      Home: [
        'Address1',
        'Address2',
        'City',
        'HomeCounty',
        'State',
        'ZIP',
        'HomeCountry',
        'HomePhoneNumber',
        'HomeEmail',
      ],
      Work: [
        'WorkAddress1',
        'WorkAddress2',
        'WorkCity',
        'WorkCounty',
        'WorkState',
        'WorkZIP',
        'WorkCountry',
        'WorkPhoneNumber',
        'WorkEmail',
        'Organization',
        'Occupation',
        'VocationalEffort',
      ],
      Contacts: ['Contacts'],
      Insurance: ['Payer'],
    },
  };
}
