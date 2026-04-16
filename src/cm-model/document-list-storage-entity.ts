import { Encounter, ReporTrackDocumentList, ReporTrackDocumentListQuery, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

export interface DocumentListStorageEntity extends PillEntity {
  functionCode: string;
  encounterOID: number;
  patientOID: number;
  patient?: Patient;
  theData: Encounter;
  Invalid?: boolean;
  hasResults?: boolean;
  selectedRadio?: string;
  clickedReset?: boolean;
  hasValueForFields?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  docName?: any;
  docListUtilityPayload?: ReporTrackDocumentListQuery;
  touchedControls?: string[];
}

export interface DocumentListUtility extends ReporTrackDocumentList {
  extScreenData?: UserFormForm;
  OID?: number;
  LockID?: number;
}
