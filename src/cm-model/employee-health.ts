import { EmployeeHealth as ApiEmployeeHealth, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';

/** Employee Health event interface — the API model plus the extended-screen user fields. */
export interface EmployeeHealthEvent extends ApiEmployeeHealth {
  ExtScreen?: UserFormForm;
}

/** EmployeeHealthTabs enum for validation checking and tab navigation.
 * Comments is a side panel (not a tab); order matches the spec-review 8-tab layout. */
export enum EmployeeHealthTabs {
  Medical,
  History,
  RisksTests,
  Injuries,
  Exposures,
  Followup,
  Interviews,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices. */
export enum EmployeeHealthTabHeaders {
  Medical = 'Medical',
  History = 'History',
  RisksTests = 'Risks/Tests',
  Injuries = 'Injuries',
  Exposures = 'Exposures',
  Followup = 'Follow-up',
  Interviews = 'Interviews',
  UserFields = 'User Fields',
}

/** GetEmployeeHealthTabReference returns the validation-field-to-tab map for Employee Health.
 * Almost no fields are mandatory (only the conditional Person Interviewed), so the map is minimal. */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetEmployeeHealthTabReference(): { ByField; ByTab? } {
  return {
    ByField: {
      Medications: EmployeeHealthTabs.Medical,
      Allergies: EmployeeHealthTabs.Medical,
      Immunizations: EmployeeHealthTabs.Medical,
      PastHistory: EmployeeHealthTabs.History,
      Visits: EmployeeHealthTabs.History,
      Risks: EmployeeHealthTabs.RisksTests,
      StdDxTests: EmployeeHealthTabs.RisksTests,
      Injuries: EmployeeHealthTabs.Injuries,
      CommunicableExposures: EmployeeHealthTabs.Exposures,
      EnvironmentalExposures: EmployeeHealthTabs.Exposures,
      Followup: EmployeeHealthTabs.Followup,
      Interviews: EmployeeHealthTabs.Interviews,
      // Episode-level comments are surfaced on the Medical tab.
      EmployeeHealthComments: EmployeeHealthTabs.Medical,
    },
    ByTab: {
      Medical: ['Medications', 'Allergies', 'Immunizations', 'EmployeeHealthComments'],
      History: ['PastHistory', 'Visits'],
      'Risks/Tests': ['Risks', 'StdDxTests'],
      Injuries: ['Injuries'],
      Exposures: ['CommunicableExposures', 'EnvironmentalExposures'],
      'Follow-up': ['Followup'],
      Interviews: ['Interviews'],
    },
  };
}

/** Session-storage entity for the Employee Health open-item pill. */
export interface EmployeeHealthStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  employeeOID: number;
  employeeHealthOID: number;
  employeeHealth: EmployeeHealthEvent;
  employeeName: string;
  secureOverride: boolean;
  /** Secure flag for the episode-level EmployeeHealthComments (Comments side panel). */
  secureComments: boolean;
  /** Per-comment-field secure flags — each maps to its own Secure Comment Maintenance entry. */
  secureInjuryComments?: boolean;
  secureImmunizationComments?: boolean;
  secureStdDxTestComments?: boolean;
  secureExposureComments?: boolean;
  secureInterviewNotes?: boolean;
  extScreenData: UserFormForm;
  invalidTabAndFields: Map<string, Set<string>>;
  userfieldsClicked?: boolean;
  selectedTabIndex?: number;
  /** Document-list side panel open/closed state, captured at destroy time (mirrors risk-event's
   * `documentSidebarState`) so a pill switch-away-and-back restores it (AB#1736153). */
  documentSidebarState?: boolean;
}
