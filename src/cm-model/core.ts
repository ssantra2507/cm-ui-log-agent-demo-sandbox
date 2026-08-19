import { FunctionDefn } from 'projects/cm-midas-api';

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
