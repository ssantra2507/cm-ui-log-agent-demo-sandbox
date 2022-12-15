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

export enum FDTabs {
  'Fields',
  'Rules',
  'Qualifying Criteria',
  'Form',
}