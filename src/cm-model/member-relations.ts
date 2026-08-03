import { MemberRelations as ApiMemberRelations, MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Member Relations Interface.
 * NOTE: no ExtScreen member - Member Relations does not render an extended screen (User Fields are not built for
 * this form).  The ExtScreenID string on the API model is passthrough only and must round-trip untouched.
 */
export type MemberRelationsEvent = ApiMemberRelations;

/** MemberRelationsTabs enum for validation checking and navigation.
 * Five members - the legacy form's first five tabs.  Legacy's sixth tab (Comments) is not rendered as a tab; the
 * Comments field is edited through the tools-bar Comments sidebar instead.
 */
export enum MemberRelationsTabs {
  General,
  Attribution,
  DepartmentReferrals,
  AgencyReferrals,
  ProviderReferrals,
}

/** String enum for the tab-headings used to find tab indices.
 * Named MemberRelTabHeaders (not TabHeaders) because cm-model/public-api.ts re-exports every model file and
 * patient-relations.ts already owns the bare `TabHeaders` symbol - risk-event.ts disambiguates the same way
 * with `RiskTabHeaders`.
 */
export enum MemberRelTabHeaders {
  General = 'General',
  Attribution = 'Attribution',
  DepartmentReferrals = 'Department Ref.',
  AgencyReferrals = 'Agency Ref.',
  ProviderReferrals = 'Provider Ref.',
}

/** GetMemberRelationsTabReference returns the JSON object containing validation fields for tabs for
 * Member Relations.
 */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetMemberRelationsTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      // General Tab
      DateReceived: MemberRelationsTabs.General,
      DateOfEvent: MemberRelationsTabs.General,
      TimeOfEvent: MemberRelationsTabs.General,
      EventNo: MemberRelationsTabs.General,
      Status: MemberRelationsTabs.General,
      InfoSource: MemberRelationsTabs.General,
      PrimaryCareProvider: MemberRelationsTabs.General,
      PCPNotified: MemberRelationsTabs.General,
      Liability: MemberRelationsTabs.General,
      EventTypes: MemberRelationsTabs.General,
      // Attribution Tab
      AttributionDepartments: MemberRelationsTabs.Attribution,
      AttributionAgencies: MemberRelationsTabs.Attribution,
      AttributionProviders: MemberRelationsTabs.Attribution,
      // Referral Tabs
      DepartmentReferrals: MemberRelationsTabs.DepartmentReferrals,
      AgencyReferrals: MemberRelationsTabs.AgencyReferrals,
      ProviderReferrals: MemberRelationsTabs.ProviderReferrals,
    },
    ByTab: {
      General: ['DateReceived', 'DateOfEvent', 'EventNo', 'EventTypes'],
      Attribution: ['AttributionDepartments', 'AttributionAgencies', 'AttributionProviders'],
      DepartmentReferrals: ['DepartmentReferrals'],
      AgencyReferrals: ['AgencyReferrals'],
      ProviderReferrals: ['ProviderReferrals'],
    },
  };
}

export interface MemberRelationsStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  memberRelations: MemberRelationsEvent;
  secureOverride: boolean;
  secureComments: boolean;
  secureDeptReason: boolean;
  secureDeptComments: boolean;
  secureAgencyReason: boolean;
  secureAgencyComments: boolean;
  secureProvReason: boolean;
  secureProvComments: boolean;
  isDeptReferralsDependentFieldExpanded: boolean;
  isAgencyReferralsDependentFieldExpanded: boolean;
  isProvReferralsDependentFieldExpanded: boolean;
  documentSidebarState?: boolean;
  hasMandatoryField: boolean;
  isInvalidDocSidebar?: boolean;
}
