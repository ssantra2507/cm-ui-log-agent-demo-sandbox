import { EmployeeHealth as ApiEmployeeHealth, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';

/** Employee Health event interface — the API model plus the extended-screen user fields. */
export interface EmployeeHealthEvent extends ApiEmployeeHealth {
  ExtScreen?: UserFormForm;
}

/** EmployeeHealthTabs enum for validation checking and tab navigation.
 * Comments is a side panel (not a tab). Order matches the 5-static-tab (+ dynamic UserFields) layout
 * from the Figma tab-consolidation refactor (History merges into Medical; Immunizations moves
 * Medical -> the renamed ImmunizationsTesting tab and Risks moves the opposite direction; Followup +
 * Interviews merge into one combined tab). */
export enum EmployeeHealthTabs {
  Medical,
  ImmunizationsTesting,
  Exposures,
  Injuries,
  FollowupInterviews,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices. Member NAMES must stay in lockstep with
 * `EmployeeHealthTabs` above (both are used as string keys into `invalidTabAndFields`, per
 * ModuleComponent.addInvalidTab's numeric-enum reverse-lookup) — only the VALUES are the display text. */
export enum EmployeeHealthTabHeaders {
  Medical = 'Medical',
  ImmunizationsTesting = 'Preventive Health',
  Exposures = 'Exposures',
  Injuries = 'Injuries',
  FollowupInterviews = 'Follow-up & Interviews',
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
      PastHistory: EmployeeHealthTabs.Medical,
      Visits: EmployeeHealthTabs.Medical,
      Risks: EmployeeHealthTabs.Medical,
      Immunizations: EmployeeHealthTabs.ImmunizationsTesting,
      StdDxTests: EmployeeHealthTabs.ImmunizationsTesting,
      Injuries: EmployeeHealthTabs.Injuries,
      CommunicableExposures: EmployeeHealthTabs.Exposures,
      EnvironmentalExposures: EmployeeHealthTabs.Exposures,
      Followup: EmployeeHealthTabs.FollowupInterviews,
      Interviews: EmployeeHealthTabs.FollowupInterviews,
      // Episode-level comments are surfaced on the Medical tab.
      EmployeeHealthComments: EmployeeHealthTabs.Medical,
    },
    ByTab: {
      Medical: ['Medications', 'Allergies', 'PastHistory', 'Visits', 'Risks', 'EmployeeHealthComments'],
      'Preventive Health': ['Immunizations', 'StdDxTests'],
      Injuries: ['Injuries'],
      Exposures: ['CommunicableExposures', 'EnvironmentalExposures'],
      'Follow-up & Interviews': ['Followup', 'Interviews'],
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
