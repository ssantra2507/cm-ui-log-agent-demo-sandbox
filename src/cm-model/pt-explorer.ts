import { TreeNode } from 'primeng/api';
import { PatExplorerDetails } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/** Selected Encounter Interface */
export interface PtSelectedEncounter extends PatExplorerDetails {
  /** Parent Nodes included in each children */
  parent?: {}[];
  /** Global Code used to build API query string */
  Global?: string;
  /** Level Code used to build API query string */
  Level?: string;
  /** Value to control the node's expanded state */
  expanded?: boolean;
  /** List of encounters used to build API query string */
  ListOfEncounterOIDs?: string;
  /** Label for Node */
  label?: string;
}

export interface PtExploreRecord {
  Date?: string;
  encounterOID?: number;
  episodeOID?: number;
  focusOID?: number;
  functionCodeEntry?: string;
  functionCodeInquiry?: string;
  isInquiryOnly?: boolean;
  isSecured?: boolean;
  isReadOnly?: boolean;
  Status?: string;
  Time?: string;
  Type?: string;
}

export interface PatientExplorerStorageEntity extends PillEntity {
  PatientName: string;
  PatientOID: number;
  EncounterOID: number;
  Patient: Patient[];
  ColumnDefs: {}[];
  Records: PtExploreRecord[];
  SelectedRecord: {};
  SelectedEncounter: PtSelectedEncounter;
  DataTree: TreeNode[];
  IsLegacyOnly: boolean;
  SelectedNode: TreeNode;
}
