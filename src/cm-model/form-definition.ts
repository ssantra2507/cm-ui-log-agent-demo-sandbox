import { MidasFunctions } from 'projects/cm-midas-api';
import { PillEntity } from './core';

export interface FormDefinitionStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  patientOID: number;
  episodeOID: number;
  formOID: number;
  rdeName: string;
  encounterOID: number;
}
