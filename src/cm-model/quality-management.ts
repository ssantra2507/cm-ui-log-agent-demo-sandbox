import { Neonatal } from 'projects/cm-midas-api';
import {
  BloodBank,
  CriticalCare,
  DrugTherapy,
  MidasFunctions,
  QualityManagement,
  Surgery,
  UserFormForm,
} from 'projects/cm-midas-api';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Expanded-row state for the four Surgery grids — persisted in the pill store. */
export interface surgeryGridStateManagement {
  Procedures: expandRowDetail;
  EncounterProcedures: expandRowDetail;
  SurgTeam: expandRowDetail;
  HospSupport: expandRowDetail;
}

/** Quality Management Event Interface */
export interface QMEvent extends QualityManagement {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** QMEventTabs enum for validation checking and navigation */
export enum QMEventTabs {
  General,
  UserFields,
}

/** CriticalCareTabs enum for validation checking and navigation.
 * `Comments` is deliberately absent: legacy's Comments tab became the right-hand sidebar sheet (D-3),
 * so the built tabset is General / Consultants / Support / User Fields. A stale member here shifts
 * every numeric index and breaks processInvalidSave's tab lookup. */
export enum CriticalCareTabs {
  General,
  Consultants,
  Support,
  UserFields,
}

export enum SurgeryTabs {
  General,
  Times,
  Staff,
  UserFields,
}
export enum BloodBankTabs {
  General,
  Abstract,
  UserFields,
}
export enum NeonatalTabs {
  General,
  UserFields,
}
export enum ObstetricsTabs {
  General,
  Comments,
  UserFields,
}
/** String enum for the tab-headings used to find tab indices */
export enum QMTabHeaders {
  General = 'General',
  Comments = 'Comments',
  UserFields = 'User Fields',
}

/** String enum for user permission values to tab settings */
export enum QMAuthFunctionsObjKey {
  General = 'TG',
  Comments = 'TC',
  FunctionComments = 'FC',
  UserFieldsEdit = 'FU',
  UserFieldsView = 'TU',
}

/** GetQMEventTabReference returns the JSON object containing validation fields for tabs for the QMEvents */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetQMEventTabReference() {
  // ByTab is only used for validation purposes, so we will suppress fields that do not require validation.
  return {
    ByField: {
      // General Tab
      DateOfReference: QMEventTabs.General,
      QMNo: QMEventTabs.General,
      Description: QMEventTabs.General,
      Events: QMEventTabs.General,
    },
    ByTab: {
      General: ['DateOfReference', 'QMNo', 'Description', 'Events'],
    },
  };
}

/** Quality Review Interface */
export interface QualityReview {
  /** saved status of the events */
  savedStatus?: boolean;
  eventIndex?: number;
  physicianIndex?: number;
  inquiryMode?: boolean;
}

/** Open Button Details */
export interface OpenButtonDetails {
  isOpenFlagExists: boolean;
  eventIndex: number;
  physicianIndex: number;
}

export interface QMEventStorageEntity extends PillEntity {
  isDocumentSidebarOpen?: boolean;
  documentLength?: number;
  isInvalidDocSidebar: boolean;
  documentSidebarState?: boolean;
  formValue?: Partial<QMEvent>;
  formDirtyState?: boolean;
  formTouchedState?: boolean;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  qmEvent: QMEvent;
  secureOverride: boolean;
  secureAbstract: boolean;
  secureComments: boolean;
  secureInterQualComments: boolean;
  qmNo: string;
  originalQMNo: string;
  dateOfReference: string;
  extScreenData: UserFormForm;
  updatedEpisodeOID: number;
  duplicateQMNo: boolean;
  isNavigateToQR: boolean;
  qrRoute: string;
  qmEventCreatedFromRisk?: boolean;
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  interQualSidebarOpen?: boolean;
  interQualOpenDetails?: OpenButtonDetails;
}

/** DrugTherapyTabs enum for validation checking and navigation */
export enum DrugTherapyTabs {
  General,
  UserFields,
}

/** String enum for the Drug Therapy tab-headings used to find tab indices */
export enum DrugTherapyTabHeaders {
  General = 'General',
  UserFields = 'User Fields',
}

/** GetDrugTherapyTabReference returns the JSON object containing validation fields for tabs for the Drug Therapy form.
 * ByTab is only used for validation, so only fields that require validation are listed.
 */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetDrugTherapyTabReference() {
  return {
    ByField: {
      // General Tab
      Drug: DrugTherapyTabs.General,
      DateAdministered: DrugTherapyTabs.General,
      AdverseReactions: DrugTherapyTabs.General,
    },
    ByTab: {
      General: ['Drug', 'DateAdministered', 'AdverseReactions'],
    },
  };
}

export interface DrugTherapyStorageEntity extends PillEntity {
  theData: DrugTherapy;
  extScreenData: UserFormForm;
  patient: Patient;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  secureComments: boolean;
  secureOverride: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  invalidTabAndFields: any;
  isDirty: boolean;
  submittedInvalid: boolean;
  accessLogID: number;
  commentSidebarState: boolean;
  loadedUserFields: boolean;
  renderedUf: boolean;
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
}

/** String enum for the Surgery tab-headings used to find tab indices. Values are the RENDERED
 * headings — `onTabSelect`/`isTabValid` match on the visible text, so these must stay in sync with
 * `surgery.component.html`.
 */
export enum SurgeryTabHeaders {
  General = 'General',
  Times = 'Times',
  Staff = 'Staff',
  UserFields = 'User Fields',
}

/** GetSurgeryTabReference maps each validated Surgery field to the tab it lives on so an invalid
 * save can name the tab. `ByField` values MUST be the numeric `SurgeryTabs` member (never the
 * string) — the base class does a bidirectional enum lookup on them.
 *
 * The legacy mandatory set is exactly three things: root `Date`, root `Surgeon`, and the `Name`
 * column of both Staff grids. Everything else listed here is FORMAT validation only, added by
 * codebase standard (divergence D-6): `dateSyntaxValidator()` on `Date` and
 * `noInvalidCacheCharacters()` on `Diagnosis`.
 *
 * The three `Elapsed` fields and the two NNIS/NHSN row scores are computed-and-persisted, never
 * user-editable, so they carry no validator and are deliberately absent.
 */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetSurgeryTabReference() {
  return {
    ByField: {
      // General tab
      DateOfSurgery: SurgeryTabs.General,
      Surgeon: SurgeryTabs.General,
      Diagnosis: SurgeryTabs.General,
      Procedures: SurgeryTabs.General,
      EncounterProcedures: SurgeryTabs.General,
      // Times tab — six editable time fields (validateTime validators)
      PatientTimeIn: SurgeryTabs.Times,
      PatientTimeOut: SurgeryTabs.Times,
      AnesStartTime: SurgeryTabs.Times,
      AnesEndTime: SurgeryTabs.Times,
      SurgStartTime: SurgeryTabs.Times,
      SurgEndTime: SurgeryTabs.Times,
      // Staff tab — `Name` is mandatory on both grids (Surgery.resx col 0)
      SurgTeam: SurgeryTabs.Staff,
      HospSupport: SurgeryTabs.Staff,
    },
    ByTab: {
      General: ['DateOfSurgery', 'Surgeon', 'Diagnosis', 'Procedures', 'EncounterProcedures'],
      Times: ['PatientTimeIn', 'PatientTimeOut', 'AnesStartTime', 'AnesEndTime', 'SurgStartTime', 'SurgEndTime'],
      Staff: ['SurgTeam', 'HospSupport'],
    },
  };
}

/** Pill/session-storage shape for the Surgery form. Mirrors `DrugTherapyStorageEntity` — the only
 * other Episode-level QM entity — so a pill restore round-trips the same members.
 *
 * `hasProcs` is Surgery-specific: it is the `SurgBuildProcedureDictLU` boolean (legacy `bHasProcs`)
 * that gates the Encounter Procedures grid, and it must survive a restore or the grid silently
 * becomes editable against an empty session lookup. It is deliberately NOT derived from
 * `isInquiryMode` (CF-014 — two independent read-only signals).
 */
export interface SurgeryStorageEntity extends PillEntity {
  theData: Surgery;
  extScreenData: UserFormForm;
  patient: Patient;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  /** OID assigned by the server on a FIRST save — the route/pill key must adopt it or a second
   *  Save creates a second surgery case (legacy re-assigns it onto the context episode). */
  updatedEpisodeOID: number;
  /** `SurgBuildProcedureDictLU` result — false ⇒ Encounter Procedures read-only + Add disabled. */
  hasProcs: boolean;
  /** expanded-row state per grid, persisted for pill restore. */
  expandedRows: surgeryGridStateManagement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  invalidTabAndFields: any;
  isDirty: boolean;
  submittedInvalid: boolean;
  accessLogID: number;
  documentSidebarState: boolean;
  documentLength: number;
  loadedUserFields: boolean;
  renderedUf: boolean;
  hasMandatoryField: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  /** previously active tab name for tab retention across pill navigation */
  selectedTab?: string;
}

/** GetNeonatalTabReferences maps each validated Neonatal field to the tab it lives on, so an
 * invalid save can name the tab. Modelled on getHCMCertificationTabReferences().
 * No Neonatal field is mandatory in legacy - every entry here is format validation only.
 */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetNeonatalTabReferences() {
  return {
    ByField: {
      DateOfBirth: NeonatalTabs.General,
      TimeOfBirth: NeonatalTabs.General,
      Weight: NeonatalTabs.General,
      Apgar1Min: NeonatalTabs.General,
      Apgar5Min: NeonatalTabs.General,
      Apgar10Min: NeonatalTabs.General,
      TransportHospital: NeonatalTabs.General,
      Disposition: NeonatalTabs.General,
      Physician: NeonatalTabs.General,
      FeedingMethod: NeonatalTabs.General,
      CongenitalAnomalies: NeonatalTabs.General,
      Tracer: NeonatalTabs.General,
    },
    ByTab: {
      General: [
        'DateOfBirth',
        'TimeOfBirth',
        'Weight',
        'Apgar1Min',
        'Apgar5Min',
        'Apgar10Min',
        'TransportHospital',
        'Disposition',
        'Physician',
        'FeedingMethod',
        'CongenitalAnomalies',
        'Tracer',
      ],
    },
  };
}

/** Pill/session-storage shape for the Neonatal form. Modelled on HCMCertificationStorageEntity
 * (the only live Encounter-level analogue), plus the three mother OIDs - they are NOT form
 * controls, they are component state that must survive a pill restore, and the save payload
 * re-applies them after getRawValue() exactly as legacy re-assigns them after GetControlData.
 */
export interface NeonatalStorageEntity extends PillEntity {
  theData: Neonatal;
  extScreenData: UserFormForm;
  patient: Patient;
  /** Mother's Obstetrics OID; 0 when no mother is linked. Gates the "View OB File" affordance. */
  momObstetricsOID?: number;
  /** Mother's encounter OID. */
  momEncounterOID?: number;
  /** Mother's patient OID. */
  momPatientOID?: number;
  /** True once the user linked a mother in this session (legacy bmMomLinked). */
  momLinked?: boolean;
  /** Mother's encounter-id label shown next to the Mother ID field (legacy lblMotherID). */
  momEncounterIdName?: string;
  /** True once the User Fields tab has been rendered, so a restore does not re-render it. */
  userfieldsClicked?: boolean;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
  documentLength?: number;
  isInquiryMode?: boolean;
  functionCode?: MidasFunctions;
  encounterOID?: number;
  patientOID?: number;
  /** Raw form value, so disabled/persisted-but-read-only controls survive a restore. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  formValue?: any;
  formDirtyState?: boolean;
  formTouchedState?: boolean;
  isInvalidUf?: boolean;
  hasMandatoryUserFieldsRules?: boolean;
  /** previously active tab name for tab retention across pill navigation */
  selectedTab?: string;
}
/** Blood Bank Entry Interface — the root BloodBank record plus its extended (User Fields) screen. */
export interface BloodBankEvent extends BloodBank {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/**
 * Per-row `touched` state for one Components row and its three nested grids, index-aligned with
 * `theData.Components` and each row's `Reactions` / `Reviews` / `Tests`.
 *
 * A pill restore REBUILDS all four FormArrays from scratch (growComponentArrays), so every row comes
 * back pristine and untouched — and `touched` is exactly what decides whether a row's lone `required`
 * error is allowed to render red (`hasError` on the General tab, over `Utilities.hasError`). Without
 * this the red state a failed Save had put on screen silently vanished on every pill revisit.
 * `isNew` cannot stand in for it: it round-trips through `theData` via `getRawValue()` and so comes
 * back `true` for a row added *before* the failed Save as well as one added after it.
 *
 * The nesting is not cosmetic. A single flag per Components row, re-applied with `markAllAsTouched()`,
 * would also touch child rows added AFTER the failed Save — re-introducing the instant-red regression
 * the `hasError` override exists to prevent. Each level therefore carries its own flags.
 */
export interface BloodBankComponentRowTouched {
  /** Whether the Components row's OWN controls were touched, ignoring the three nested arrays (a
   * FormGroup reports `touched` when any descendant is, which would over-report here). */
  touched: boolean;
  reactions: boolean[];
  reviews: boolean[];
  tests: boolean[];
}

/** Pill-storage entity for the Blood Bank form. Mirrors QMEventStorageEntity, carrying the five
 * secure-comment flags + secureOverride + the selected/expanded row index + updatedEpisodeOID. */
export interface BloodBankStorageEntity extends PillEntity {
  isDocumentSidebarOpen?: boolean;
  documentLength?: number;
  isInvalidDocSidebar: boolean;
  documentSidebarState?: boolean;
  /** Comment-sidebar open state, captured before ngOnDestroy forces it closed. */
  lastCommentSidebarState?: boolean;
  /** Whether the record has a persisted comment. Must be captured/restored as-is — recomputing it
   * from the restored `theData.EpisodeComments` reads a live/unsaved form snapshot, not persisted data. */
  hasOldComments?: boolean;
  formValue?: Partial<BloodBankEvent>;
  formDirtyState?: boolean;
  formTouchedState?: boolean;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  theData: BloodBankEvent;
  extScreenData: UserFormForm;
  updatedEpisodeOID: number;
  expandedRowIndex: number;
  /** Which Components row was left expanded, so cm-app-grid can re-expand it on a pill revisit.
   * Separate from expandedRowIndex (the *selected* row): a row can be selected but collapsed. */
  componentsExpandedRow?: { ID: number; Status: boolean };
  /** Same, for the three child grids nested in the selected Components row. */
  reactionsExpandedRow?: { ID: number; Status: boolean };
  testsExpandedRow?: { ID: number; Status: boolean };
  reviewsExpandedRow?: { ID: number; Status: boolean };
  /** Per-row `touched` state for the Components grid and its three nested grids — see
   * {@link BloodBankComponentRowTouched} for why this has to be persisted and why it is nested. */
  componentsRowTouched?: BloodBankComponentRowTouched[];
  /** Which `<tab>` was active, so a pill revisit reopens the same tab instead of defaulting to the
   * first one — this module's ngx-bootstrap `<tabset>` (`formTabs`) is destroyed/recreated on every
   * pill switch and has no `[active]` binding of its own, unlike the alloy-tabs modules that restore
   * via `ModuleComponent.selectedTab`/`setActiveTab()`. */
  activeTabIndex?: number;
  secureOverride: boolean;
  secureAbstract: boolean;
  secureAction: boolean;
  secureComments: boolean;
  secureComponentComments: boolean;
  secureReviewComments: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
}

/** Critical Care Entry Interface — the root CriticalCare record plus its extended (User Fields) screen. */
export interface CriticalCareEvent extends CriticalCare {
  /** Extended Screen Data */
  ExtScreen?: UserFormForm;
}

/** Pill-storage entity for the Critical Care form. Mirrors BloodBankStorageEntity.
 * `secureComments` / `secureOverride` MUST be persisted: they default to false on the base class and
 * are NOT re-fetched on restore, so a reopened pill would otherwise silently show privileged text.
 * The two `expanded*RowIndex` fields keep each grid's selected row independent (CF-017). */
export interface CriticalCareStorageEntity extends PillEntity {
  isDocumentSidebarOpen?: boolean;
  documentLength?: number;
  isInvalidDocSidebar: boolean;
  documentSidebarState?: boolean;
  /** Comment-sidebar open state, captured before ngOnDestroy forces it closed. */
  lastCommentSidebarState?: boolean;
  /** Whether the record has a persisted comment. Must be captured/restored as-is — recomputing it
   * from the restored `theData.Comments` reads a live/unsaved form snapshot, not persisted data. */
  hasOldComments?: boolean;
  formValue?: Partial<CriticalCareEvent>;
  formDirtyState?: boolean;
  formTouchedState?: boolean;
  functionCode: MidasFunctions;
  isInquiryMode: boolean;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  patient: Patient;
  theData: CriticalCareEvent;
  extScreenData: UserFormForm;
  updatedEpisodeOID: number;
  expandedSupportRowIndex: number;
  expandedMonitorRowIndex: number;
  /** Which Supports/Monitors row was left expanded, so cm-app-grid can re-expand it on a pill
   * revisit. Separate from expanded*RowIndex (the *selected* row): a row can be selected but
   * collapsed. Mirrors BloodBankStorageEntity.componentsExpandedRow. */
  supportsExpandedRow?: { ID: number; Status: boolean };
  monitorsExpandedRow?: { ID: number; Status: boolean };
  /** Which `<tab>` was active, so a pill revisit reopens the same tab instead of defaulting to
   * General — see `BloodBankStorageEntity.activeTabIndex` for the full explanation. */
  activeTabIndex?: number;
  secureOverride: boolean;
  secureComments: boolean;
  isInvalidUf: boolean;
  hasMandatoryUserFieldsRules: boolean;
  /** UF-clicked state (user-fields-pattern.md item 6). */
  userfieldsClicked?: boolean;
  /**
   * Per-row `touched` state for the two grid FormArrays, index-aligned with `theData.Supports` /
   * `theData.Monitors`.
   *
   * A pill restore REBUILDS both FormArrays from scratch (growGridArrays), so every row comes back
   * pristine and untouched — and `touched` is exactly what decides whether a row's lone `required`
   * error is allowed to render red (`hasError` on the tab, over `Utilities.hasError`). Without this
   * the red state a failed Save had put on screen silently vanished on every pill revisit. `isNew`
   * cannot stand in for it: it round-trips through `theData` via `getRawValue()` and so comes back
   * `true` for a row added *before* the failed Save as well as one added after it.
   */
  supportsRowTouched?: boolean[];
  monitorsRowTouched?: boolean[];
}

/** GetCriticalCareTabReference returns the JSON object containing validation fields for tabs for
 * Critical Care. Only fields that participate in validation are listed, mapped to the tab that renders
 * them, so processInvalidSave can navigate to the first invalid tab.
 *
 * `Comments` maps to the General tab rather than a tab of its own: the field lives in the sidebar sheet
 * (D-3) and has no tab to navigate to, so the flag lands on the first tab while saveForm separately
 * opens the sidebar (D-9 — a required field the user cannot see is otherwise unfixable). */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetCriticalCareTabReference() {
  return {
    ByField: {
      // General tab
      Location: CriticalCareTabs.General,
      Room: CriticalCareTabs.General,
      FromLocation: CriticalCareTabs.General,
      Specialty: CriticalCareTabs.General,
      Physician: CriticalCareTabs.General,
      DateOfAdmission: CriticalCareTabs.General,
      DateOfDischarge: CriticalCareTabs.General,
      CriticalCareLOS: CriticalCareTabs.General,
      CodeStatus: CriticalCareTabs.General,
      Disposition: CriticalCareTabs.General,
      Acuity: CriticalCareTabs.General,
      // Comments lives in the sidebar sheet, not a tab — flagged on General (see note above).
      Comments: CriticalCareTabs.General,
      // Consultants / Admit Reasons tab
      Consultants: CriticalCareTabs.Consultants,
      AdmissionReasons: CriticalCareTabs.Consultants,
      // Support Systems / Monitors tab
      Supports: CriticalCareTabs.Support,
      Monitors: CriticalCareTabs.Support,
    },
    ByTab: {
      General: [
        'Location',
        'Room',
        'FromLocation',
        'Specialty',
        'Physician',
        'DateOfAdmission',
        'DateOfDischarge',
        'CriticalCareLOS',
        'CodeStatus',
        'Disposition',
        'Acuity',
        'Comments',
      ],
      Consultants: ['Consultants', 'AdmissionReasons'],
      Support: ['Supports', 'Monitors'],
    },
  };
}

/** GetBloodBankTabReference returns the JSON object containing validation fields for tabs for Blood Bank.
 * Every field with a wired validator is listed, mandatory or not — a format-only validator
 * (e.g. noInvalidCacheCharacters() on Tracer/_Abstract/Action) still needs a tab mapping so
 * processInvalidSave/isTabValid can flag the owning tab and fire the save-blocked toast (AB#1730960).
 * Mirrors the completeness of GetRiskEventTabReference() in risk-event.ts. */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetBloodBankTabReference() {
  return {
    ByField: {
      // General Tab — the Components grid (and every mandatory column nested within it)
      Components: BloodBankTabs.General,
      Tracer: BloodBankTabs.General,
      // Abstract / Actions Tab
      _Abstract: BloodBankTabs.Abstract,
      Action: BloodBankTabs.Abstract,
    },
    ByTab: {
      General: ['Components', 'Tracer'],
      Abstract: ['_Abstract', 'Action'],
    },
  };
}
