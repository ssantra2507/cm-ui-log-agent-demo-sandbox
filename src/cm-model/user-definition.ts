import { MidasFunctions } from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/core';

/*
 * Wire shapes for api/UserDefinition/* — System Management -> System/User Securities -> User Definition
 * (legacy SystemManager/UserDefinition.vb instantiated with Context.User, function code `DP`).
 *
 * Server side: `Midas.WebAPI/Controllers/UserDefinitionController.cs`, which returns the
 * `Midas.Models.MidasPlus.ServerClasses.UserDefn` graph directly — the SAME class the legacy WinForms
 * form populates. Declaring the interfaces by hand here rather than importing from
 * `projects/cm-midas-api` for the two reasons `src/cm-services/system-management/display-jobs.service.ts`
 * already documents: the generated client is produced by `build.bat` against a *running* WebAPI and must
 * never be hand-edited, and in this case the generated models would be useless anyway — swagger emits
 * `UserDefnSystemSecurities` and `UserDefnTreeNodeDefinitions` as empty `{}` interfaces
 * (`projects/cm-midas-api/model/userDefnSystemSecurities.ts`) because the VB classes expose public
 * *fields*, not properties.
 *
 * They live in `cm-model` rather than beside the service because the five shared security components in
 * `src/cm-core/system-security/` consume them, and `cm-core` may not import from a feature module.
 *
 * FIELD NAMES ARE THE CONTRACT. Every member below is spelled exactly as `ServerClasses.UserDefn` spells
 * it, including the three that do not read as you would expect:
 *   - `PasswordGroups` is the **E-mail Groups** grid (legacy `mhtControls("PasswordGroups") = .grdEmailGroup`).
 *   - `WorklistAdditionalFunctions` is the **Worklist tab's permission tree**, not a grid.
 *   - the child-collection wrappers each carry ONE field whose name repeats the collection's name
 *     (`UserDefn_EntryFacilities.EntryFacilities`), except `Roles`/`RoleUsers`/`Dashboards`/
 *     `CommCaseMgmtRestrictions`, whose inner field is **singular**.
 * Renaming any of them silently drops that value on save — the record still writes, and the legacy client
 * simply cannot see the field any more (CF-027).
 */

/** `ServerClasses.DictTerm` — the universal dictionary reference. */
export interface DictTermRef {
  OID: number;
  Name: string;
  Code: string;
}

/** `ServerClasses.UserDefn_SystemSecurity` — one granted security, System tab. */
export interface UserDefnSystemSecurity {
  Security: DictTermRef;
  /**
   * Sub-level security for this one security, as a **string**. Two different rules share these numbers
   * (`launch-paths-pattern.md` §4): System Manager's Sub-level Security radio group means
   * 0 = full access / 1 = episode display, no data access / 2 = episode display blocked. That is the
   * meaning here, because this is the field that radio group writes
   * (`SystemManager/UserDefinition.vb:1910-1942`).
   */
  SubLevelSecurity: string;
  IndependentNode: string;
  SecurityCode: string;
}

/** `ServerClasses.UserDefn_SystemSecurities` — the wrapper `UserDefSecuritiesGet` returns. */
export interface UserDefnSystemSecuritiesResult {
  SystemSecurities: UserDefnSystemSecurity[];
}

/**
 * `ServerClasses.UserDefn_TreeNodeDefinition` — one parent/child edge of the security tree.
 *
 * The tree is entirely server-defined: legacy walks these edges and hangs the matching security off each
 * one (`TreesBuild`, UserDefinition.vb:4946-5010). A client-side hardcoded module list would drift from
 * the site's real security set on the next release, which is why none is used here.
 */
export interface UserDefnTreeNodeDefinition {
  ChildOID: number;
  ChildName: string;
  ParentOID: number;
  ParentName: string;
  Order: number;
  IndependentNode: string;
  ActionContradictsLabel: string;
  TreeBranchOIDs: number[];
  UserSecurity: UserDefnSystemSecurity;
}

/** `ServerClasses.UserDefn_TreeNodeDefinitions`. */
export interface UserDefnTreeNodeDefinitionsResult {
  TreeNodeDefinition: UserDefnTreeNodeDefinition[];
}

/** `ServerClasses.UserDefn_WorklistAdditionalFunctions` — Worklist tab tree grant. */
export interface UserDefnWorklistAdditionalFunction {
  SubLevelSecurity: string;
  WorklistAdditionalFunctions: DictTermRef;
}

// --- the one-field child-collection wrappers, each spelled as ServerClasses spells it ---------------
export interface UserDefnEntryFacility { EntryFacilities: DictTermRef; }
export interface UserDefnInquiryFacility { InquiryFacilities: DictTermRef; }
export interface UserDefnReportingFacility { ReportingFacilities: DictTermRef; }
export interface UserDefnEntryPayer { EntryPayers: DictTermRef; }
export interface UserDefnInquiryPayer { InquiryPayers: DictTermRef; }
export interface UserDefnIndicatorRestriction { IndicatorRestrictions: DictTermRef; }
export interface UserDefnFocusRestriction { FocusRestrictions: DictTermRef; }
/** The **E-mail Groups** grid. The member name is legacy's, not a typo. */
export interface UserDefnPasswordGroup { PasswordGroups: DictTermRef; }
export interface UserDefnWorklistReviewerRestriction { WorklistReviewerRestrictions: DictTermRef; }
/** Inner field is singular — `Role`, not `Roles`. */
export interface UserDefnRole { Role: DictTermRef; }
/**
 * Inner field is singular — `Dashboard`.
 * Note: Dashboard only has {OID, Name} - no Code property like other DictTermRef types,
 * because MidasPlus.Dashboard has {Name, Title, OID} but no Code.
 */
export interface UserDefnDashboard { Dashboard: { OID: number; Name: string }; }
export interface UserDefnEntryOrganization { EntryOrganizations: DictTermRef; }
export interface UserDefnInquiryOrganization { InquiryOrganizations: DictTermRef; }
export interface UserDefnReportingOrganization { ReportingOrganizations: DictTermRef; }
/** Inner field is singular — `CommCaseMgmtRestriction`. */
export interface UserDefnCommCaseMgmtRestriction { CommCaseMgmtRestriction: DictTermRef; }
export interface UserDefnRoleUser { User: DictTermRef; }

/**
 * `ServerClasses.UserDefn` — the whole record, as both this UI and the legacy client see it.
 *
 * The screen renders a subset, but **every** member is declared and round-tripped: the component loads
 * the object, edits the controls it owns and posts the same object back, so members the web UI does not
 * show (`InterqualSQLServerLoginID`, `Product`, `RDESystemPassword`, the login-audit strings, the Seeker
 * organization collections and the Case Manager restrictions, whose tabs are out of scope) survive a
 * save made from here. Dropping them from the payload instead would blank them for the legacy client on
 * the first web save — a successful save whose values legacy can no longer see (CF-027).
 */
export interface UserDefnRecord extends IDEntity {
  OID: number;
  LockID: number;
  LockMessage: string;
  Active: boolean;

  // --- header -------------------------------------------------------------------------------------
  Name: string;
  UserID: string;
  /**
   * Always empty in both directions. The server scrubs it on the GET
   * (`UserDefinitionController.GetUser`) and the new plaintext travels in the save command's own
   * `NewPassword`, never on the record. Legacy's masked 14-character dummy is a client construct; this
   * UI's equivalent is {@link UserDefinitionEntity.passwordPlaceholderShown}.
   */
  Password: string;
  LockedOut: boolean;
  Employee: DictTermRef;
  Provider: DictTermRef;
  NetworkID: string;
  SSOLogin: string;
  SSOID: string;
  EUMEmail: string;

  // --- tab 1, User --------------------------------------------------------------------------------
  PrivacyProfile: DictTermRef;
  EMailAddress: string;
  AllowUserToChangePassword: boolean;
  PatientLvlSecurity: boolean;
  Roles: UserDefnRole[];
  Dashboards: UserDefnDashboard[];
  Comments: string;

  // --- tab 2, System ------------------------------------------------------------------------------
  SystemSecurity: UserDefnSystemSecurity[];
  AllowEmergencyAccess: boolean;
  RoleDefinesEmergencyAccess: boolean;

  // --- tab 3, Facilities --------------------------------------------------------------------------
  AllEntryFacilities: boolean;
  AllInquiryFacilities: boolean;
  AllReportingFacilities: boolean;
  EntryFacilities: UserDefnEntryFacility[];
  InquiryFacilities: UserDefnInquiryFacility[];
  ReportingFacilities: UserDefnReportingFacility[];
  /**
   * Set from Entry Facilities and nulled when that facility is removed. **Not bound to any control** —
   * legacy caches it on load and puts it back on save (UserDefinition.vb:3399-3409). The server
   * re-attaches it from the stored record, so the client never has to.
   */
  PrimaryFacility: DictTermRef;

  // --- tab 4, Payers ------------------------------------------------------------------------------
  AllEntryPayers: boolean;
  AllInquiryPayers: boolean;
  EntryPayers: UserDefnEntryPayer[];
  InquiryPayers: UserDefnInquiryPayer[];

  // --- tab 5, Indicators / Focus ------------------------------------------------------------------
  IndicatorRestrictions: UserDefnIndicatorRestriction[];
  FocusRestrictions: UserDefnFocusRestriction[];

  // --- tab 6, Worklist ----------------------------------------------------------------------------
  WorklistAdditionalFunctions: UserDefnWorklistAdditionalFunction[];
  WorklistReviewerRestrictions: UserDefnWorklistReviewerRestriction[];

  // --- tab 7, E-mail Groups -----------------------------------------------------------------------
  PasswordGroups: UserDefnPasswordGroup[];

  // --- carried, not rendered. See the class doc: these exist so a web save cannot blank them. -----
  /** Seeker Organizations tab — out of scope (divergence), so carried untouched. */
  AllEntryOrganizations: boolean;
  AllInquiryOrganizations: boolean;
  AllReportingOrganizations: boolean;
  EntryOrganizations: UserDefnEntryOrganization[];
  InquiryOrganizations: UserDefnInquiryOrganization[];
  ReportingOrganizations: UserDefnReportingOrganization[];
  PrimaryCredOrg: DictTermRef;
  /** Case Manager tab — out of scope (divergence), so carried untouched. */
  CommCaseMgmtRestrictions: UserDefnCommCaseMgmtRestriction[];
  /** Populated only in the Role context (18.22 Role Definition); carried so it is never dropped. */
  RoleUsers: UserDefnRoleUser[];
  /** Context: 'U' = User, 'R' = Role. Distinguishes User Definition from Role Definition records. */
  Context: 'U' | 'R';
  Product: string;
  DateCopyrightLastDisplayed: string;
  FailedLoginAttempts: string;
  GraceLoginsUsed: string;
  LastLoginDate: string;
  LastLoginTime: string;
  PasswordBirthdate: string;
  RDESystemPassword: boolean;
  InterqualSQLServerLoginID: string;
  InterqualSQLServerPassword: string;
}

/** `POST api/UserDefinition/save` body — the shape of `SaveUserDefinitionCommand`. */
export interface SaveUserDefinitionRequest {
  User: UserDefnRecord;
  /**
   * `null` = the masked placeholder was never touched; `''` = the field was cleared; anything else = a
   * new password to validate and encrypt. See the server command's remarks for why the first two are
   * indistinguishable on the wire in legacy, and why this UI still sends them distinctly.
   */
  NewPassword: string | null;
  IsDeactivating: boolean;
  ConfirmedNoSecurities: boolean;
  ConfirmedBlankAccess: boolean;
}

/** `POST api/UserDefinition/deactivate` body. */
export interface DeactivateUserRequest {
  User: UserDefnRecord;
  DeleteReminderNotes: boolean;
}

/**
 * The save/deactivate response. A refusal is `Saved: false` with **one** of the four reason members
 * set — never an HTTP error, because each reason is a legacy modal with its own text rather than a fault.
 * Callers must branch on `Saved`, never on whether a message string is empty (CF-008).
 */
export interface SaveUserDefinitionResult {
  Saved: boolean;
  UserOID: number;
  PasswordRuleMessage: string;
  DuplicateSSOLoginUserName: string;
  RequiresNoSecuritiesConfirmation: boolean;
  RequiresBlankAccessConfirmation: boolean;
}

/** One row of any dictionary-backed pick list (`DictLookupResults.Results`, flattened). */
export interface UserDefinitionLookupItem {
  OID: number;
  Code: string;
  Name: string;
}

/** The pick lists `GET api/UserDefinition/lookup/{lookup}` serves — mirrors the server enum. */
export enum UserDefinitionLookup {
  Users = 'Users',
  CopyFromUsers = 'CopyFromUsers',
  Roles = 'Roles',
  Facilities = 'Facilities',
  Payers = 'Payers',
  Indicators = 'Indicators',
  FocusStudies = 'FocusStudies',
  EmailGroups = 'EmailGroups',
  Dashboards = 'Dashboards',
  Reviewers = 'Reviewers',
  PrivacyProfiles = 'PrivacyProfiles',
  NetworkUsers = 'NetworkUsers',
}

/**
 * The seven tabs. String values double as the validity-map key (`isTabValid` / `addInvalidTab`) and the
 * parent form's child-group names, so one identifier serves the form, the validity map and storage —
 * the same arrangement as `SystemSecurityTabId`.
 */
export enum UserDefinitionTabId {
  User = 'User',
  System = 'System',
  Facilities = 'Facilities',
  Payers = 'Payers',
  Indicators = 'Indicators',
  Worklist = 'Worklist',
  EmailGroups = 'EmailGroups',
}

/** Static description of one tab. */
export interface UserDefinitionTabDescriptor {
  id: UserDefinitionTabId;
  label: string;
}

/**
 * **Fixed order.** Also the default-active tab (the first entry) and the order `processInvalidSave`
 * reports "first invalid tab" in, so it is never re-sorted by label or alphabetically.
 *
 * Legacy has eleven tabs; this is the seven-tab target. Comments moved to the sidebar, Role merged into
 * the User tab, and Seeker Organizations + Case Manager are dropped as out of scope — their data is
 * still carried on {@link UserDefnRecord} so a save from here does not blank it.
 */
export const USER_DEFINITION_TABS: readonly UserDefinitionTabDescriptor[] = [
  { id: UserDefinitionTabId.User, label: 'User' },
  { id: UserDefinitionTabId.System, label: 'System' },
  { id: UserDefinitionTabId.Facilities, label: 'Facilities' },
  { id: UserDefinitionTabId.Payers, label: 'Payers' },
  { id: UserDefinitionTabId.Indicators, label: 'Indicators/Focus' },
  { id: UserDefinitionTabId.Worklist, label: 'Worklist' },
  { id: UserDefinitionTabId.EmailGroups, label: 'E-mail Groups' },
] as const;

/**
 * Role Definition uses the same tabs as User Definition, but Tab 1 is labeled "Users" instead of "User".
 * Since the TabId enum values must be unique, we alias UserDefinitionTabId.User as "Users" in the descriptor.
 */
export const ROLE_DEFINITION_TABS: readonly UserDefinitionTabDescriptor[] = [
  { id: UserDefinitionTabId.User, label: 'Users' },
  { id: UserDefinitionTabId.System, label: 'System' },
  { id: UserDefinitionTabId.Facilities, label: 'Facilities' },
  { id: UserDefinitionTabId.Payers, label: 'Payers' },
  { id: UserDefinitionTabId.Indicators, label: 'Indicators/Focus' },
  { id: UserDefinitionTabId.Worklist, label: 'Worklist' },
  { id: UserDefinitionTabId.EmailGroups, label: 'E-mail Groups' },
] as const;

/**
 * The screen's model. `ModuleComponent<T extends IDEntity, ...>` needs `OID` / `LockID` / `LockMessage`,
 * and unlike System Security all three are real here: one record, one OID, one lock.
 */
export interface UserDefinitionEntity extends IDEntity {
  user?: UserDefnRecord;
  /**
   * True when the masked password box should show its placeholder rather than an empty field. Legacy's
   * test, verbatim: a record whose `UserID` is non-blank is active and gets the dummy; a blank `UserID`
   * means the user is deactivated and the box loads empty (UserDefinition.vb:3282-3288).
   */
  passwordPlaceholderShown?: boolean;
}

/** Session-storage shape for the User Definition pill. */
export interface UserDefinitionStorageEntity extends PillEntity {
  /** `PillEntity` has no `functionCode`; declared for the same reason `SystemSecurityStorageEntity` does. */
  functionCode: MidasFunctions;
  theData: UserDefinitionEntity;
  activeTabId: UserDefinitionTabId;
  /** Kept so a pill round-trip does not re-GET — which would also re-take the record lock. */
  loaded: boolean;
  /** Forced read-only by lock contention, so the state survives a round-trip. */
  readOnly: boolean;
  /** Kept so the persistent lock message bar survives a round-trip. */
  lockMessage: string;
  /** Kept so the lock can still be released after a restore. */
  lockId: number;
  /** Whether the contention modal has already been shown once this session. */
  lockMessageShown: boolean;
  /** The plaintext the user typed, if any — otherwise a restore would silently discard it. */
  newPassword: string | null;
  /**
   * Whether the Password field had already been blurred (and so could already be showing a `lengthRange`
   * error) when the pill lost focus — otherwise a round-trip restores the typed value but drops the error
   * it had already earned, since a freshly-constructed control starts unblurred.
   */
  passwordBlurred: boolean;
  /**
   * Mirrors the component's own `nameDuplicateConfirmed`/`lastAcceptedName` — a soft "Name already exists"
   * info line is not a `FormControl` error, so it is not covered by the form value being restored and must
   * be round-tripped explicitly or a pill switch silently drops it.
   */
  nameDuplicateConfirmed: boolean;
  lastAcceptedName: string;
  /**
   * Whether the Comments side panel was open when the pill lost focus, so switching pills and coming back
   * re-opens it instead of dropping the panel (and with it the comment being typed). Same field, same
   * purpose as avoidable-denied's `commentSidebarState`.
   */
  commentSidebarState?: boolean;
  /** Reference data arrays - stored so pill restoration is instant without re-fetching from API. */
  referenceData?: {
    roles: UserDefinitionLookupItem[]; // For User context: list of available roles
    // Pristine roles catalog, before the EA Role gets merged into `roles` — see
    // user-definition.component.ts's `rolesCatalog` field for why this must be kept separate.
    rolesCatalog?: UserDefinitionLookupItem[];
    users: UserDefinitionLookupItem[]; // For Role context: list of available users
    dashboards: UserDefinitionLookupItem[];
    facilities: UserDefinitionLookupItem[];
    payers: UserDefinitionLookupItem[];
    indicators: UserDefinitionLookupItem[];
    focusStudies: UserDefinitionLookupItem[];
    emailGroups: UserDefinitionLookupItem[];
    reviewers: UserDefinitionLookupItem[];
    securities: UserDefnSystemSecurity[];
    treeDefinitions: UserDefnTreeNodeDefinition[];
    hasPasswordSecurityOnly: boolean;
    /**
     * The System/Worklist tree's own expand/collapse state (position keys, `${parentOID}>${childOID}`) as
     * of the moment this pill lost focus — see `SystemSecurityTreeComponent.initialExpandedPositions`'s doc
     * comment (AB#1809346). `undefined` (an older stored pill, or a password-only admin who never rendered
     * the tree) means "no restore, use the tree's own first-build default", not "collapse everything".
     *
     * **`V2`, not the original name** — this mechanism went through several revisions while this bug was
     * being fixed (the suspect-toggle guard that protects it from a `sympl-tabs` `MutationObserver` churn
     * landed partway through), and any pill a tester had already opened before that landed has the
     * original key sitting in its `sessionStorage` entry with a corrupted value (root missing). That
     * entry is never rewritten until the pill is actually closed, so restoring it would keep reproducing
     * the bug under the fixed code forever. Renaming the key is what makes every such pre-existing entry
     * read back as `undefined` — "no restore" — without requiring every open tester session to manually
     * clear storage.
     */
    systemTreeExpandedPositionsV2?: string[];
    worklistTreeExpandedPositionsV2?: string[];
  };
}
