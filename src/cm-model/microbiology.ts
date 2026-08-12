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
  selectedTabIndex?: number;
}

export enum MicrobiologyTabs {
  General,
  Organisms,
  Comments,
  Interface,
  UserFields,
}