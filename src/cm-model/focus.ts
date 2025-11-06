import { FileDictTerm, MidasFunctions, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

export interface FocusStorageEntity extends PillEntity {
  functionCode: MidasFunctions;
  encounterOID: number;
  patientOID: number;
  episodeOID: number;
  formOID: number;
  patient: Patient;
  theData: UserFormForm;
  focusID: string;
  originalFocusID: string;
  focusName: string;
  focusDate: string;
  focusFiles: FileDictTerm[];
  focusCompleted: boolean;
  qualifyingCriteria: string;
  displayLoadLastValues: boolean;
  lastEntryEpisodeOID: number;
  isInvalidDocSidebar?: boolean;
  documentLength?: number;
  documentSidebarState?: boolean;
}
