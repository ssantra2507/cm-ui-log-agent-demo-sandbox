import { MemberRelations as ApiMemberRelations, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Member Relations Interface.
 * ExtScreenID is the extended-screen (User Fields) key on the API model; the screen itself is carried alongside
 * the event in MemberRelationsRequest.ExtScreenData, not on this object, because MemberRelSet has no ExtScreen
 * member (legacy Registration/MemberRel.vb:2417 reads objMember.ExtScreenID and :2469 echoes it back).
 */
export type MemberRelationsEvent = ApiMemberRelations;

/** MemberRelationsTabs enum for validation checking and navigation.
 * Six members - the legacy form's first five tabs plus User Fields.  Legacy's sixth tab (Comments) is not
 * rendered as a tab; the Comments field is edited through the tools-bar Comments sidebar instead.
 * User Fields must stay last: processInvalidSave() treats tabsEnum['UserFields'] as the tab index to navigate to
 * when the extended screen is the only invalid surface, and the tab is rendered last on the form.
 */
export enum MemberRelationsTabs {
  General,
  Attribution,
  DepartmentReferrals,
  AgencyReferrals,
  ProviderReferrals,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices.
 * Named MemberRelTabHeaders (not TabHeaders) because cm-model/public-api.ts re-exports every model file and
 * patient-relations.ts already owns the bare `TabHeaders` symbol - risk-event.ts disambiguates the same way
 * with `RiskTabHeaders`.
 */
export enum MemberRelTabHeaders {
  General = 'General',
  Attribution = 'Attribution',
  // All three spelled out, per the Figma frames (the legacy MTabPage captions were abbreviated).
  DepartmentReferrals = 'Department Referrals',
  AgencyReferrals = 'Agency Referrals',
  ProviderReferrals = 'Provider Referrals',
  UserFields = 'User Fields',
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
      // The extended screen has no control on memberRelationsForm - processInvalidSave() looks this key up by name
      // when it decides the User Fields tab is the first invalid tab.
      UserFields: MemberRelationsTabs.UserFields,
    },
    ByTab: {
      General: ['DateReceived', 'DateOfEvent', 'EventNo', 'EventTypes'],
      Attribution: ['AttributionDepartments', 'AttributionAgencies', 'AttributionProviders'],
      DepartmentReferrals: ['DepartmentReferrals'],
      AgencyReferrals: ['AgencyReferrals'],
      ProviderReferrals: ['ProviderReferrals'],
      // No entry for UserFields: validateTab() walks these names as memberRelationsForm controls, and the extended
      // screen's controls live on the child's own FormGroup.  Its validity is carried by isInvalidUF /
      // invalidTabAndFields instead.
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
  /** The cm-app-grid referral tabs (Department, Agency, Provider) store which row is expanded rather than a single
   * expand/collapse flag, keyed by the tab's arrayName - a pill restore re-opens the row the user was editing on
   * each tab independently.  This is now every referral tab; there is no per-tab expand flag left.
   */
  referralsExpandedRows: Record<string, expandRowDetail>;
  /** Whether the currently-expanded row on each grid referral tab was touched before the pill was left, so a
   * restore can re-mark it touched and surface its inline errors again - see referralsTouchedRows on the
   * component for why this can't just be derived from the row's value.
   */
  referralsTouchedRows?: Record<string, boolean>;
  documentSidebarState?: boolean;
  /** The extended screen (User Fields) as last edited.  Stored so a pill restore does not lose unsaved User
   * Field edits - the GET is not re-issued on restore.
   */
  extScreenData: UserFormForm;
  hasMandatoryField: boolean;
  /** True when the User Fields tab is the surface blocking the save */
  isInvalidUf: boolean;
  /** True when an OnLoadChange rule made a User Field mandatory and it is still empty */
  hasMandatoryUserFieldsRules: boolean;
  /** Heading of the sympl-tab that was selected when the pill was left; setActiveTab() matches on it by innerText */
  selectedTab: string;
  /** 1-based index of that tab, which the [selected] bindings read directly */
  selectedTabIndex: number;
  isInvalidDocSidebar?: boolean;
  /** True when the User Fields tab had been rendered (renderedUF was true) when the pill was left.
   * Restored as storedRenderedUf so loadUFOnSelect can skip buildMemberRelations() and take the
   * .next(true) restore path instead — matching the workers-compensation / claims-mgmt pattern. */
  userfieldsClicked?: boolean;
}
