import { MicrobiologyResults, UserFormForm } from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

export interface MicrobiologyStorageEntity extends PillEntity {
  theData: MicrobiologyResults;
  extScreenData: UserFormForm;
  patient: Patient;
  isInquiryMode?: boolean;
  /** True when this editor was opened via Infection Control's Microbiology Results "More…" grid
   *  (as opposed to a standalone MICE/MICI deep link) — carried as a `?host=` query param since the
   *  route params alone don't distinguish the two launch paths (F8 / D-14). */
  hostLaunched?: boolean;
  commentSidebarState?: boolean;
  documentSidebarState?: boolean;
  isInvalidDocSidebar?: boolean;
  loadedUserFields?: boolean;
  userfieldsClicked?: boolean;
  /** Selected row of the Organisms tab's master grid, so the pill reopens on the same organism (and its
   *  Lab antimicrobial list) instead of falling back to the first one. `-1` = nothing was selected. */
  selectedOrganismIndex?: number;
}

/** Error shown on the General tab when the entered Result ID already belongs to another microbiology result. */
export const DUPLICATE_RESULT_ID_MESSAGE = 'Result ID already assigned.';

/** Carried via `Navigation.navigate(...)`'s `navParams` (router `state`) when Microbiology's "Create
 *  Infection Episode" opens a brand-new Infection Control episode — mirrors legacy's `Traverse.MICEtoIE`
 *  (FormFunctions/Traverse.vb:137-139), which carries the whole source `MicrobiologyResults` object
 *  across the traversal rather than just its OID, so the new episode can attach/import from it even if
 *  the server's own `Results` list for the encounter doesn't yet reflect it (InfectionCtrl.vb:3226-3249). */
export interface InfectionEpisodeFromMicrobiologyNavParams {
  fromMicrobiology: true;
  microResult: MicrobiologyResults;
}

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