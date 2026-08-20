import { PillEntity } from './core';
import { DatavisionSection } from './datavision-mock-data';

export interface IndicatorInfo {
  Code: string;
  Name: string;
  OID: number;
}

export interface DatavisionNode {
  Description: string;
  NodeKey: string;
  Level: 'Top' | 'Intermediate' | 'Indicator' | 'T' | 'C' | 'E' | 'P' | 'R' | 'I' | 'U' | 'D';
  HasChildren: boolean;
  DocumentCode?: string;
  DocumentName?: string;
  Anchor?: string;
  Indicator?: IndicatorInfo;
  children?: DatavisionNode[];
  isLoading?: boolean;
  isHighlighted?: boolean;
}

export interface DatavisionNavigatorState extends PillEntity {
  selectedNodeKey?: string;
  expandedNodeKeys?: string[];
  scrollPosition?: number;
  sections?: DatavisionSection[];
  nodeChildrenMap?: Array<{ key: string; children: DatavisionNode[] }>;
  searchTerm?: string;
  lastSearchedTerm?: string;
  accessLogID?: number;
}
