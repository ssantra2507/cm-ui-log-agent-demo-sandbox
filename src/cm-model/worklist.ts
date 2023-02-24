import {
  DictTerm,
  SmarTrackWorklistRuleWithDefn,
  SmarTrackWorklist,
  EpisodeLUResultsEpisode,
  SmarTrackWorklistUIUXRuleInfo,
  SmarTrackWorklistColumnSettings,
} from 'projects/cm-midas-api';
import { FrozenColumnDefinitions } from 'src/cm-core/classes/worklist';
import { PillEntity } from './core';
import { Paging } from './paging';

export interface WorklistStorageEntity extends PillEntity {
  selectedReviewer: DictTerm;
  selectedAssignedTo: DictTerm;
  reviewDate: string;
  currentRow: number;
  previousRow: number;
  selectedRules: SmarTrackWorklistRuleWithDefn[];
  activeRulesObject: {};
  selectedLocation: DictTerm;
  incomplete: boolean;
  includecompleted: true;
  worklists: SmarTrackWorklist[];
  episodes: EpisodeLUResultsEpisode[];
  paging: Paging;
  selectedArea: number;
  worklistloaderror: string;
  worklistHeight: number;
  defaultReviewer: DictTerm;
  reviewDateErrorText: string[];
  cols: FrozenColumnDefinitions;
  frozenWidth: string;
  specialinstructions: string[];
  rulesInfo: SmarTrackWorklistUIUXRuleInfo[];
  columnSetings: SmarTrackWorklistColumnSettings;
  scrollPosition: number;
  scrollPositionleft: number;
}

export type BatchPayload = {
  BatchNumber: number;
  ColumnSettings: SmarTrackWorklistColumnSettings;
  TotalBatches: number;
  TotalCases: number;
  WorkID: number;
  Worklists: SmarTrackWorklist[];
};
