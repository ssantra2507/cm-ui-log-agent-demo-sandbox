import { DictTerm, SmarTrackRules, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { StElapsedDraft } from 'src/cm-core/controls/smartrack-condition-builder/condition-adapter';
import { PillEntity } from './core';

/**
 * Worklist / Rule Definition (14.4, `STDW`) — shared model for the landing and the per-rule editor.
 * Shaped like `src/cm-model/indicator-definition.ts`, the reference form's model.
 */

/**
 * The editor's `:OID` path segment for an unsaved rule: `new-<RuleType>-<nonce>` (as `NEW_INDICATOR_SEGMENT`).
 * The type rides the path because the query string is stripped before the pill route is stored.
 */
export const NEW_WORKLIST_RULE_SEGMENT = /^new-([A-Za-z]+)-(\d+)$/;

/** The landing's Type filter value: `W` / `F` / `P` (AB#1776379: hard-coded in Angular), `''` = all. */
export type WorklistRuleTypeCode = '' | 'W' | 'F' | 'P';

/** The landing's filter selection; an empty string means "all". */
export interface WorklistRuleListFilters {
  type: WorklistRuleTypeCode;
  status: string;
  /** The assignee's OID (piece 3 of `FilterParameter`); absent / 0 = every assignee. */
  assigneeOid?: number;
}

/** One entry of the "Search by assignee" dropdown (`WorklistAssignees` / `WorklistAssignee` lookup). */
export interface WorklistRuleAssignee {
  OID: number;
  /** "Last,First" as the lookup returns it, trimmed. */
  Name: string;
  /** How many rules the assignee owns. */
  Rules: number;
}

/**
 * One landing row, mapped by header name from the core dictionary lookup (`Results.Dict`): US 1776379
 * `WorklistDefnList` display fields, verified on CMDEV1 — Name, Code, Type, Monitoring, Status, Last Modified.
 */
export interface WorklistRuleListRow {
  OID: number;
  Name: string;
  Code: string;
  /** Worklist / Focus / Patient Tracking. */
  Type: string;
  /** The rule's assignee ("Last,First"), blank when unassigned. */
  Assignee: string;
  /** Registrant / Encounter / Module / Multiples / blank. */
  Monitoring: string;
  /** The rule's `AutocompleteWL` flag as the lookup sends it (Yes / No / 1 / 0 / blank). */
  AutoComplete: string;
  /** Active / Inactive / blank. */
  Status: string;
  /** `M/D/YYYY` or blank (column header `Last Modified`). */
  LastModified: string;
}

/** Pill state for the landing. The IRIS `WorkID` is never stored: the cursor may have expired on return. */
export interface WorklistRuleDefinitionLandingStorageEntity extends PillEntity {
  search?: string;
  filterType?: WorklistRuleTypeCode;
  filterStatus?: string;
  filterAssignee?: WorklistRuleAssignee | null;
  page?: number;
  pageSize?: number;
  sort?: { field: string; order: 1 | -1 | null } | null;
  accessLogId?: number;
}

/** Pill state for the editor — everything needed to rebuild a half-filled rule on pill restore. */
export interface WorklistRuleDefinitionStorageEntity extends PillEntity {
  ruleType?: string;
  oid?: number;
  isNewRecord?: boolean;
  headerConfirmed?: boolean;
  /** The rule the payload is spread over (Copy result, or the last loaded / saved rule). */
  baseRecord?: SmarTrackRules | null;
  formValue?: Record<string, unknown>;
  conditions?: SmarTrackRulesQualifyingConditions[];
  conditionDrafts?: Array<StElapsedDraft | null>;
  /** The conditions as loaded / last saved, sent verbatim while the user has not edited them (legacy node Tags). */
  loadedConditions?: SmarTrackRulesQualifyingConditions[];
  conditionsTouched?: boolean;
  /** The shared header checks' state (`SmarTrackHeaderState`). */
  headerState?: Record<string, unknown>;
  copied?: boolean;
  /** The name of the rule copied from, for the "Copied from …" note. */
  copiedFrom?: string;
  /** Opened by the landing's Duplicate — the pill reads "Duplicate <type>" until the first save. */
  duplicated?: boolean;
  settingsOpen?: boolean;
  summaryOpen?: boolean;
  /** Control paths (`General.ElapsedTime`, `Assignee.Recipients.0.Recipient`, …) touched or edited — their errors stay shown. */
  touchedControls?: string[];
  settingsDirty?: string[];
  /** The condition builder's touched fields (its `touched` model). */
  conditionTouchedPaths?: string[];
  /** A Confirm or Save was tried on the header, so its errors show without the fields being touched. */
  headerSubmitted?: boolean;
  activeTab?: string;
  moduleUi?: { appearMoreThanOnceLocked: boolean; accessFunctionFilter: string };
  secureInstructions?: boolean;
  secureOverride?: boolean;
  /** Opened read-only after lock contention ("Open as Read-Only"); the lock id itself rides `DataLockID`. */
  readOnly?: boolean;
}

/** The lock the landing took before navigating, handed to the editor so it does not take a second one. */
export interface WorklistRulePreLoad {
  /** LockID returned by the Get; 0 for the read-only path. */
  lockId: number;
  /** The record from the Get; null for the read-only path (the editor re-reads without a lock). */
  rule: SmarTrackRules | null;
  readOnly: boolean;
}

/** A pending Duplicate: the `SmarTrackDefnCopy` result plus the rule it came from. */
export interface WorklistRuleCopyHandoff {
  source: SmarTrackRules;
  from: DictTerm | null;
}
