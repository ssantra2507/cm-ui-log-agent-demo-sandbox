import { TreeNode } from 'primeng/api';
import { MidasFunctions, PatExplorerDetails } from 'projects/cm-midas-api';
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

/** Arguments of the patientExplorerGetDetails call that produced the displayed record list, persisted so
 * a pill restore can replay the same query rather than re-derive it from the selected node. */
export interface PtExplorerDetailsQuery {
  PatientOID: number;
  EncounterOID: number;
  Level: string;
  Global: string;
  ListOfEncounterOIDs: string;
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
  /** Function code the explorer was opened for. Pins the selected node/row on a pill restore, which
   * navigates to the bare stored route with no query params. */
  Functioncode?: MidasFunctions;
  /** Episode OID of the selected event, persisted for the same reason as Functioncode. */
  EpisodeOID?: number;
  /** Arguments of the fetch that produced Records, so a restore can replay the identical query. */
  DetailsQuery?: PtExplorerDetailsQuery;
}
