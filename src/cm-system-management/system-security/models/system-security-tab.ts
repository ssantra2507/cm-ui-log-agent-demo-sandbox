// Aliased because the enum member below is also called ConfidentialityStatement — the tab id has to
// keep that name (it is the form-group name, the validity-map key and the storage key), so the
// generated model is the side that gets renamed.
import {
  ConfidentialityStatement as ConfidentialityStatementModel,
  MidasFunctions,
  SecureCommentInfo,
  SecurityDefn,
} from 'projects/cm-midas-api';
import { IDEntity, PillEntity } from 'src/cm-model/core';

/**
 * The three tabs of the consolidated System Security screen.
 *
 * The string values double as the tab keys used by `isTabValid` / `addInvalidTab` /
 * `invalidTabAndFields` and as the parent form's child-group names, so one identifier serves the
 * form, the validity map and the storage entity.
 */
export enum SystemSecurityTabId {
  SecurityDefinition = 'SecurityDefinition',
  SecureComments = 'SecureComments',
  ConfidentialityStatement = 'ConfidentialityStatement',
}

/** Static description of one tab. */
export interface SystemSecurityTabDescriptor {
  /** Tab key — form-group name, validity-map key and storage key. */
  id: SystemSecurityTabId;
  /** Visible tab label. */
  label: string;
  /** The single function code that grants this tab. There is no Entry/Inquiry pair for any of them. */
  functionCode: MidasFunctions;
  /**
   * Whether this tab's GET takes a record lock. Security Definition does not: legacy
   * SecurityDefn.vb has no HandleLockInfo call and `ServerClasses.SecurityDefn` carries no
   * LockID / LockMessage.
   */
  locks: boolean;
  /**
   * TODO(help-key): **verified absent, not merely unknown.** The help topic map
   * (`Midas.WebAPI/wwwroot/help/CareMgmt.h`) contains exactly one security-related define —
   * `NewSecureComment_NewSecureComment 62` — and nothing for Security Definition, Secure Comment
   * Maintenance or Confidentiality Statement Definition. `HelpService.loadHelpDocument(topic)`
   * resolves the topic through `getTopicMapID`, so an unmapped key degrades to the help index rather
   * than opening a wrong document; a *guessed* key that happened to collide with another define would
   * open the wrong one silently, which is the failure worth avoiding.
   *
   * Left empty deliberately, the same way `files-and-interfaces.component.ts`'s
   * `HELP_DOCUMENT_KEY_TODO` and `dictionary-maintenance.component.ts:582` do. The keys the
   * documentation owner would need to add follow the map's `<FunctionName>_<FormName>` convention:
   * `SecurityDefinition_SecurityDefn`, `SecureCommentMaintenance_SecureCommentMaint`,
   * `ConfidentialityStatementDefinition_ConfidentialityStatementDefn`.
   */
  helpDocumentKey: string;
}

/**
 * **Fixed order — Security Definition → Secure Comment Maintenance → Confidentiality Statement
 * Definition.** This is not merely a display order: it is the default-active-tab fallback. The
 * accessible-tab list filters this same array in place and is never re-sorted by code, by label or
 * alphabetically, so a 1-of-3 or 2-of-3 user's "first accessible tab" is whichever of the three
 * survives the filter first in this order.
 */
export const SYSTEM_SECURITY_TABS: readonly SystemSecurityTabDescriptor[] = [
  {
    id: SystemSecurityTabId.SecurityDefinition,
    label: 'Security Parameters',
    functionCode: MidasFunctions.SD,
    locks: false,
    // TODO(help-key): replace with the verified map define once the topic is added to CareMgmt.h
    helpDocumentKey: 'SecurityDefinition_SecurityDefn',
  },
  {
    id: SystemSecurityTabId.SecureComments,
    label: 'Comments Security Maintenance',
    functionCode: MidasFunctions.SCM,
    locks: true,
    // TODO(help-key): replace with the verified map define once the topic is added to CareMgmt.h
    helpDocumentKey: 'SecureCommentMaintenance_SecureCommentMaint',
  },
  {
    id: SystemSecurityTabId.ConfidentialityStatement,
    label: 'Confidentiality Statement Definition',
    functionCode: MidasFunctions.CS,
    locks: true,
    // TODO(help-key): replace with the verified map define once the topic is added to CareMgmt.h
    helpDocumentKey: 'ConfidentialityStatementDefinition_ConfidentialityStatementDefn',
  },
] as const;

/**
 * The screen's composite model. `ModuleComponent<T extends IDEntity, ...>` needs `OID` / `LockID` /
 * `LockMessage` on `T`; all three are structurally present but deliberately inert here:
 *
 * - `OID` is always 0 — all three records are singletons with no record OID, which also keeps
 *   `logAccessOnSave`'s new-record test from ever firing Create.
 * - `LockID` / `LockMessage` are **not** the screen's lock state. Locks are per tab (tab 2 and tab 3
 *   each take their own), so the real state lives in `lockIds` / `lockMessages` keyed by tab, and
 *   `cleanupPage` is overridden to release every held lock rather than the single `theData.LockID`
 *   the base would pass.
 */
export interface SystemSecurityEntity extends IDEntity {
  /** Tab 1 payload. The seven numerics stay strings end to end (`ServerClasses.vb:6359-6368`). */
  SecurityDefinition?: SecurityDefn;
  /** Tab 2 payload — the whole tree, root node included; sent back in full on save. */
  SecureComments?: SecureCommentInfo;
  /** Tab 3 payload. The statement text lives at `Facilities[0].ConfidentialityStatement`. */
  ConfidentialityStatement?: ConfidentialityStatementModel;
}

/** Session-storage shape for the System Security pill. */
export interface SystemSecurityStorageEntity extends PillEntity {
  /**
   * The function code the pill was opened with. Declared here because `PillEntity` has no
   * `functionCode` of its own (`src/cm-model/core.ts:75-96`) — the same reason
   * `CpmsMappingStorageEntity` declares it. It matters on this screen specifically: the pill key is a
   * constant, so SD, SCM and CS all restore the *same* pill, and the stored code is what says which
   * of the three the user launched.
   */
  functionCode: MidasFunctions;
  theData: SystemSecurityEntity;
  /** The tab the user was on, so a pill round-trip lands back on it. */
  activeTabId: SystemSecurityTabId;
  /**
   * Which tabs have already been fetched. Persisted so a pill round-trip does **not** re-GET — which
   * for tabs 2 and 3 would also re-take a lock the user already holds.
   */
  loadedTabIds: SystemSecurityTabId[];
  /** Tabs forced read-only by lock contention. */
  readOnlyTabIds: SystemSecurityTabId[];
  /** Tabs whose lock-contention modal has already been shown once this session. */
  lockMessageShownTabIds: SystemSecurityTabId[];
  /**
   * Tabs with unsaved edits when the pill was torn down — each tab's own `FormGroup.dirty`, not the
   * base class's single whole-form `isDirty` bit (which cannot tell which of the three tabs it came
   * from). Restoring `isDirty` alone onto every *loaded* tab previously marked tabs the user had only
   * visited, never edited, as dirty too, so Save's "changes on multiple tabs" fan-out and confirm
   * modal wrongly named tabs that were never touched (AB#1764018).
   */
  dirtyTabIds: SystemSecurityTabId[];
  /** Per-tab lock message, kept so the persistent message bar survives a pill round-trip. */
  lockMessages: Record<string, string>;
  /** Per-tab lock id, kept so every held lock can still be released after a restore. */
  lockIds: Record<string, number>;
  /**
   * Per-tab AccessLogID, keyed the same way as `lockIds`. Each tab is its own legacy record (SD /
   * SCM / CS) sharing this one pill, so the audit trail needs one AccessLogID per tab rather than
   * the base class's single `AccessLogID` — restoring it lets a Modify after a pill round-trip
   * update that tab's own Access row instead of posting with no OID.
   */
  tabAccessLogIds: Record<string, number>;
  /**
   * Tab 2's tree expand/collapse snapshot (see `SecureCommentsComponent.expandedState`), keyed by
   * that component's positional node key. Persisted so a pill round-trip restores the user's own
   * expand/collapse choices instead of defaulting the whole tree back open.
   */
  secureCommentsExpandedState: Record<string, boolean>;
}
