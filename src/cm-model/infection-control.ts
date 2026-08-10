import { InfectionControl, MicrobiologyResults, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

export interface InfectionControlStorageEntity extends PillEntity {
  theData: InfectionControl;
  extScreenData: UserFormForm;
  patient: Patient;
}

export enum InfectionControlTabs {
  General,
  Physician,
  Organisms,
  priorConditions,
  Comments,
  Microbiology,
  UserFields,
}