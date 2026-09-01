import { MidasFunctions, UserFormForm, WorkersCompensation as ApiWorkersCompensation } from 'projects/cm-midas-api';
import { PillEntity } from './core';

/** Workers Compensation event interface — the API model plus the extended-screen user fields. */
export interface WorkersCompensationEvent extends ApiWorkersCompensation {
  ExtScreen?: UserFormForm;
}

/** WorkersCompensationTabs enum for validation checking and tab navigation.
 *  Order matches the WinForms tab layout (4 functional tabs + a User Fields tab rendered in Angular). */
export enum WorkersCompensationTabs {
  InjuryIllness,
  Treatment,
  Expenses,
  ClaimReserves,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices. */
export enum WorkersCompensationTabHeaders {
  InjuryIllness = 'Injury/Illness',
  Treatment = 'Treatment',
  Expenses = 'Expenses',
  ClaimReserves = 'Claim/Reserves',
  UserFields = 'User Fields',
}

/** GetWorkersCompensationTabReference returns the validation-field-to-tab map for Workers Comp.
 *  Only No. and Date (Injury/Illness tab) are mandatory in the body tabs. */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetWorkersCompensationTabReference(): { ByField; ByTab? } {
  return {
    ByField: {
      // Injury/Illness
      FileNo: WorkersCompensationTabs.InjuryIllness,
      DateOfInjuryIllness: WorkersCompensationTabs.InjuryIllness,
      TimeOfInjuryIllness: WorkersCompensationTabs.InjuryIllness,
      ObjectSubstance: WorkersCompensationTabs.InjuryIllness,
      Description: WorkersCompensationTabs.InjuryIllness,
      // Treatment
      Treatment: WorkersCompensationTabs.Treatment,
      DateOfDeath: WorkersCompensationTabs.Treatment,
      OffWork: WorkersCompensationTabs.Treatment,
      Restriction: WorkersCompensationTabs.Treatment,
      // Expenses
      Expenses: WorkersCompensationTabs.Expenses,
      // Claim/Reserves
      Tracer: WorkersCompensationTabs.ClaimReserves,
      MedicalReserves: WorkersCompensationTabs.ClaimReserves,
      Compensation: WorkersCompensationTabs.ClaimReserves,
      Comments: WorkersCompensationTabs.ClaimReserves,
    },
    ByTab: {
      'Injury/Illness': ['FileNo', 'DateOfInjuryIllness', 'TimeOfInjuryIllness', 'ObjectSubstance', 'Description'],
      Treatment: ['Treatment', 'DateOfDeath', 'OffWork', 'Restriction'],
      Expenses: ['Expenses'],
      'Claim/Reserves': ['Tracer', 'MedicalReserves', 'Compensation', 'Comments'],
    },
  };
}

/** Session-storage entity for the Workers Compensation open-item pill. */
export interface WorkersCompensationStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  employeeOID: number;
  workersCompOID: number;
  workersComp: WorkersCompensationEvent;
  employeeName: string;
  secureOverride: boolean;
  /** Secure flag for WORKERSCOMPENSATION.COMMENTS (Claim/Reserves tab). */
  secureComments: boolean;
  /** Per-comment-field secure flags — each maps to its own Secure Comment Maintenance entry. */
  secureDescription?: boolean;
  secureTreatment?: boolean;
  extScreenData: UserFormForm;
  invalidTabAndFields: Map<string, Set<string>>;
  userfieldsClicked?: boolean;
  /** Last-persisted text of the three cm-comment fields, so "Discard Changes" can still restore them
   *  after the pill has been switched away from and back (cm-comment commits its edit into the form on
   *  blur, and the stored `workersComp` therefore carries the edited text, not the loaded text). */
  commentBaseline?: { Description: string; Treatment: string; Comments: string };
  /** Selected tab index (1-based, tracks which tab was active for pill restoration). */
  selectedTabIndex?: number;
  documentSidebarState?: boolean;
}
