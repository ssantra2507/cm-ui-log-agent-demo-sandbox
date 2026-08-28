import { ClaimsManagement as ApiClaimsManagement, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Claims Management event interface — the API model plus the extended-screen user fields. */
export interface ClaimsManagementEvent extends ApiClaimsManagement {
  ExtScreen?: UserFormForm;
}

/** ClaimsMgmtTabs enum for validation checking and navigation.
 * Figma r2: 7-tab structure (+ conditional Non-Patient). Basic Info absorbs the former Suit Info,
 * Comments (Abstract/Legal Status), and Closing tabs; Co-Defendants merges Providers + Others. */
export enum ClaimsMgmtTabs {
  BasicInfo,
  CoDefendants,
  Expenses,
  ReserveHistory,
  Interviews,
  Referrals,
  NonPatient,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices (must match the tab `heading` attributes). */
export enum ClaimsTabHeaders {
  BasicInfo = 'Basic Info',
  CoDefendants = 'Co-Defendants',
  Expenses = 'Expenses',
  ReserveHistory = 'Reserve Hx',
  Interviews = 'Interviews',
  Referrals = 'Referrals',
  NonPatient = 'Non-Patient',
  UserFields = 'User Fields',
}

/** GetClaimsMgmtTabReference returns the JSON object containing validation fields for tabs for Claims Management. */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetClaimsMgmtTabReference(): { ByField; ByTab? } {
  return {
    ByField: {
      // Basic Info (consolidated: Event Overview, Location & Service, Involved Parties, Suit, Case Summary, Closing)
      ClaimNo: ClaimsMgmtTabs.BasicInfo,
      DateEntered: ClaimsMgmtTabs.BasicInfo,
      DateOfEvent: ClaimsMgmtTabs.BasicInfo,
      Facility: ClaimsMgmtTabs.BasicInfo,
      Service: ClaimsMgmtTabs.BasicInfo,
      Department: ClaimsMgmtTabs.BasicInfo,
      ClaimType: ClaimsMgmtTabs.BasicInfo,
      LegalType: ClaimsMgmtTabs.BasicInfo,
      InjuryType: ClaimsMgmtTabs.BasicInfo,
      InsuranceCompany: ClaimsMgmtTabs.BasicInfo,
      Manager: ClaimsMgmtTabs.BasicInfo,
      Status: ClaimsMgmtTabs.BasicInfo,
      Plaintiff: ClaimsMgmtTabs.BasicInfo,
      DateSuitFiled: ClaimsMgmtTabs.BasicInfo,
      DateSuitServed: ClaimsMgmtTabs.BasicInfo,
      PlaintiffAttorneys: ClaimsMgmtTabs.BasicInfo,
      HospitalAttorneys: ClaimsMgmtTabs.BasicInfo,
      Trial: ClaimsMgmtTabs.BasicInfo,
      Allegations: ClaimsMgmtTabs.BasicInfo,
      Deposition: ClaimsMgmtTabs.BasicInfo,
      LegalStatus: ClaimsMgmtTabs.BasicInfo,
      _Abstract: ClaimsMgmtTabs.BasicInfo,
      DateSuitClaimClosed: ClaimsMgmtTabs.BasicInfo,
      ClosureMethod: ClaimsMgmtTabs.BasicInfo,
      AmtSettled: ClaimsMgmtTabs.BasicInfo,
      // Co-Defendants (merged Providers + Others)
      DefendantsProvider: ClaimsMgmtTabs.CoDefendants,
      DefendantsOther: ClaimsMgmtTabs.CoDefendants,
      // Expenses
      Expenses: ClaimsMgmtTabs.Expenses,
      // Reserve History
      IndemnityReserveHistory: ClaimsMgmtTabs.ReserveHistory,
      ExpenseReserveHistory: ClaimsMgmtTabs.ReserveHistory,
      // Interviews
      Interviews: ClaimsMgmtTabs.Interviews,
      // Referrals
      Referrals: ClaimsMgmtTabs.Referrals,
      // Comments (general comments now live in the app-wide drawer; still validate on Basic Info)
      Comments: ClaimsMgmtTabs.BasicInfo,
      // QM No. lives on Basic Info
      QMNo: ClaimsMgmtTabs.BasicInfo,
      // Event No. lives on Basic Info
      EventNo: ClaimsMgmtTabs.BasicInfo,
      // Non-Patient
      NonPTName: ClaimsMgmtTabs.NonPatient,
      NonPTDOB: ClaimsMgmtTabs.NonPatient,
      NonPTOccupation: ClaimsMgmtTabs.NonPatient,
      NonPTSex: ClaimsMgmtTabs.NonPatient,
      NonPTAddress1: ClaimsMgmtTabs.NonPatient,
      NonPTAddress2: ClaimsMgmtTabs.NonPatient,
      NonPTCity: ClaimsMgmtTabs.NonPatient,
      NonPTState: ClaimsMgmtTabs.NonPatient,
      NonPTZIP: ClaimsMgmtTabs.NonPatient,
      NonPTHomePhone: ClaimsMgmtTabs.NonPatient,
      NonPTWorkPhone: ClaimsMgmtTabs.NonPatient,
      NonPTCellPhone: ClaimsMgmtTabs.NonPatient,
    },
    ByTab: {
      'Basic Info': [
        'EventNo',
        'QMNo',
        'ClaimNo',
        'DateEntered',
        'DateOfEvent',
        'Facility',
        'Service',
        'Department',
        'ClaimType',
        'LegalType',
        'InjuryType',
        'InsuranceCompany',
        'Manager',
        'Status',
        'Plaintiff',
        'DateSuitFiled',
        'DateSuitServed',
        'LegalStatus',
        '_Abstract',
        'Comments',
        'DateSuitClaimClosed',
        'ClosureMethod',
        'AmtSettled',
      ],
      'Co-Defendants': ['DefendantsProvider', 'DefendantsOther'],
      Expenses: ['Expenses'],
      'Reserve Hx': ['IndemnityReserveHistory', 'ExpenseReserveHistory'],
      Interviews: ['Interviews'],
      Referrals: ['Referrals'],
      'Non-Patient': ['NonPTName', 'NonPTDOB', 'NonPTOccupation', 'NonPTAddress1', 'NonPTAddress2', 'NonPTCity', 'NonPTState', 'NonPTZIP', 'NonPTHomePhone', 'NonPTWorkPhone', 'NonPTCellPhone'],
    },
  };
}

/** Session-storage entity for the Claims Management open-item pill. */
export interface ClaimsMgmtStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  claims: ClaimsManagementEvent;
  secureOverride: boolean;
  /** Per-comment-field secure flags — each maps to its own Secure Comment Maintenance entry. */
  secureAbstract: boolean;
  secureLegalStatus?: boolean;
  secureClaimComments?: boolean;
  secureInterviewNotes?: boolean;
  secureReferralReason?: boolean;
  secureReferralComments?: boolean;
  secureProviderNotes?: boolean;
  secureOtherNotes?: boolean;
  nonPatientNameParam: string;
  extScreenData: UserFormForm;
  invalidTabAndFields: Map<string, Set<string>>;
  userfieldsClicked?: boolean;
  selectedTabIndex?: number;
  documentSidebarState?: boolean;
}
