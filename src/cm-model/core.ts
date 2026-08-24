import { FunctionDefn } from 'projects/cm-midas-api';

/** SubLevelSecurity mirrors the legacy sub-level security enum (Globals/UserInfo.vb:312-318) exactly.
 *  These are the raw values `AuthenticationService.getSubLevelSecurityLevelForFunction()` returns —
 *  `AuthFunctionsObj[code]` is populated from the same `SecurityLevel` field legacy casts to this enum
 *  (authentication.service.ts:347-351 ← UserInfo.vb:151) — so use these names rather than bare
 *  numbers when reproducing a legacy sub-level rule. */
export enum SubLevelSecurity {
  /** Unrestricted access to the function. */
  Full = 0,
  /** Entry plus view: the user may only work records they were the last to update. */
  EntryView = 1,
  /** Entry only: the user may enter data but not view other users' entries. */
  EntryOnly = 2,
}

/** File Attachment Interface */
export interface FileAttachment {
  /** Name */
  Name: string;
  /** OID in File Table */
  OID: number;
  /** FLag that indicates whether attachment is linked with the entity to which it is to be attached */
  Linked: boolean;
}

/** Open Items Interface */
export interface OpenItems {
  /** Open Items */
  OpenItems: CMComponent[];
}

/** Care Management Component Interface */
export interface CMComponent {
  /** name */
  name: string;
  /** id */
  id: number;
  /** description */
  description: string;
  /** description */
  descriptionMod: string;
  /** description */
  descriptionType: string;
  /** selected */
  selected: boolean;
  /** route */
  route: string;
  /** isDirty */
  isDirty: boolean;
  /** is Hidden */
  isHidden: boolean;
  /** component key */
  componentKey: string;
  /** traversal Index - Index of open item that is the traversal parent. Set to -1 when using access array */
  traversalIndex: number;
  /** blockClose - controls close icon (x) for open item tab */
  blockClose: boolean;
  /** FormName */
  formName?: string;
  /** focusDefType */
  focusDefType?: string;
  /** Encounter level lockID */
  lockID?: number;
}

export type GroupFieldType = 'tab' | 'grid' | 'group' | 'radio-group' | '';

/** Originally Reported Data class used to describe this string array */
export class OriginallyReportedData {
  /** OriginallyReportedData */
  OriginallyReportedData: string;
}

export interface IDEntity {
  OID?: number;
  LockID?: number;
  /** Populated by the server when a record lock could not be acquired during load.
   * Empty on a successful lock and on inquiry loads (where no lock is attempted). */
  LockMessage?: string;
}

export interface PillEntity {
  DataLockID?: number;
  ShowRules?: boolean;
  isDirty?: boolean;
  accessLogID?: number;
  submittedInvalid?: boolean;
  invalidTabAndFields?: Map<string, Set<string>>;
  secureOverride?: boolean;
  secureComments?: boolean;
  functionDefinition?: FunctionDefn;
  moreOrLessButtonStateFlags?: Map<string, boolean>;
  commentSidebarState?: boolean;
  selectedTab?: string;
}

export interface DropdownDataItem {
  key: string;
  value: string;
}
