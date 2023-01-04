import { MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';

export interface FormDefinitionStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  patientOID: number;
  episodeOID: number;
  formOID: number;
  formName: string;
  encounterOID: number;
}

export enum UFDTabs {
  'Fields',
  'Rules',
  'Form',
}

export enum RDETabs {
  'Fields',
  'Rules',
  'Description',
  'Form',
  'Save Options',
}

export enum FieldSubTabsUFD {
  'CATEGORICAL' = 'Categorical|Instructions|Prompt|Layout',
  'CHECKBOX' = 'Instructions|Prompt|Layout',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout',
  'COMMENTS' = 'Comments|Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout',
  'DATE' = 'Instructions|Prompt|Layout',
  'DROP DOWN SINGLE SELECT' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'LINE' = 'Line',
  'NUMERIC' = 'Numeric|Instructions|Prompt|Layout',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Text|Instructions|Prompt|Layout',
  'TIME' = 'Instructions|Prompt|Layout',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout',
}
export enum FieldSubTabsRDE {
  'LINE' = 'Line',
  'NUMERIC' = 'Instructions|Prompt|Layout',
  'RADIO GROUP' = 'Radio Group|Instructions|Prompt|Layout',
  'SELECT MULTIPLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SELECT SINGLE' = 'Single/Multi-Select|Instructions|Prompt|Layout',
  'SPACE' = 'Layout',
  'TAB' = 'Prompt|Layout',
  'TEXT' = 'Instructions|Prompt|Layout',
  'TIME' = 'Instructions|Prompt|Layout',
  'WORD PROCESSING' = 'Instructions|Prompt|Layout',
  'YES/NO' = 'Instructions|Prompt|Layout',
  'YES/NO/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/NA/BLANK' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN' = 'Instructions|Prompt|Layout',
  'YES/NO/UNKNOWN/BLANK' = 'Instructions|Prompt|Layout',
  'CATAGORICAL' = 'Categorical|Instructions|Prompt|Layout',
  'CHECKBOX' = 'Instructions|Prompt|Layout',
  'COMBINED DATE/TIME' = 'Instructions|Prompt|Layout',
  'COMMENTS' = 'Instructions|Prompt|Layout',
  'COMPUTED' = 'Computed|Instructions|Prompt|Layout',
  'DATE' = 'Instructions|Prompt|Layout',
  'DROP DOWN SINGLE SELECT' = 'Instructions|Prompt|Layout',
  'ELAPSED COMBINED DAYS/TIME' = 'Elapsed Combo|Instructions|Prompt|Layout',
  'ELAPSED DAYS' = 'Elapsed Days|Instructions|Prompt|Layout',
  'ELAPSED TIME' = 'Elapsed Time|Instructions|Prompt|Layout',
  'GRID' = 'Prompt|Layout',
  'GROUP' = 'Layout',
  'HTML CODE' = 'HTML|Layout',
  'IMAGE' = 'Image|Layout',
  'LABEL' = 'Label|Prompt|Layout',
  'MULTI-TEXT' = 'Instructions|Prompt|Layout',
  'SET' = 'Instructions|Prompt|Layout',
}
export enum FDTabs {
  'Fields',
  'Rules',
  'Qualifying Criteria',
  'Form',
}

export const DynamicSubTabItems = [
  'Single/Multi-Select',
  'Radio Group',
  'Text',
  'Numeric',
  'Comments',
  'Computed',
  'Categorical',
  'Elapsed Combo',
  'Elapsed Days',
  'Elapsed Time',
  'Image',
  'HTML',
  'Line',
  'Label',
];

export interface tDynamicColumn {
  name: string;
  required?: boolean;
}
