import { MicrobiologyResults, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

export interface MicrobiologyStorageEntity extends PillEntity {
  theData: MicrobiologyResults;
  extScreenData: UserFormForm;
  patient: Patient;
  isInquiryMode?: boolean;
  commentSidebarState?: boolean;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
  loadedUserFields?: boolean;
  userfieldsClicked?: boolean;
}

/** Error shown on the General tab when the entered Result ID already belongs to another microbiology result. */
export const DUPLICATE_RESULT_ID_MESSAGE = 'Result ID already assigned.';

export enum MicrobiologyTabs {
  General,
  Organisms,
  Comments,
  Interface,
  UserFields,
}


export enum MicrobiologyTabHeaders {
  General = 'General',
  Organisms = 'Organisms / Antibiotics',
  UserFields = 'User Fields',
}