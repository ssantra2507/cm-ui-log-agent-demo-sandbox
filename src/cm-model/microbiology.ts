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

/** Maps MicrobiologyTabs enum keys to the sympl-tab `name` text actually rendered in the DOM.
 *  Interface transaction/Responses are conditional tabs (@if showInterfaceTab()/showResponsesTab()),
 *  so the User Fields tab's DOM position shifts depending on which of those are present — it never
 *  reliably matches the fixed MicrobiologyTabs.UserFields index. processInvalidSave() (modulecomponent.ts)
 *  uses this map to re-resolve the DOM index by tab name before clicking, the same way RE/PRE do for
 *  their own conditional tabs. */
export enum MicrobiologyTabHeaders {
  General = 'General',
  Organisms = 'Organisms / Antibiotics',
  UserFields = 'User Fields',
}