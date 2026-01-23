import { Encounter, ReporTrackDocumentList, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

export interface DocumentListStorageEntity extends PillEntity {
  functionCode: string;
  encounterOID: number;
  patientOID: number;
  patient: Patient;
  theData: Encounter;
}

export interface DocumentListUtility extends ReporTrackDocumentList {
  extScreenData?: UserFormForm;
  OID?: number;
  LockID?: number;
}
