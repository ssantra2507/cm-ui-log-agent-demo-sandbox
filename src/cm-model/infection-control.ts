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

export interface MicrobiologyStorageEntity extends PillEntity {
  theData: MicrobiologyResults;
  extScreenData: UserFormForm;
  patient: Patient;
  isInquiryMode?: boolean;
  commentSidebarState?: boolean;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
}

export enum MicrobiologyTabs {
  General,
  Organisms,
  Comments,
  Interface,
  UserFields,
}
