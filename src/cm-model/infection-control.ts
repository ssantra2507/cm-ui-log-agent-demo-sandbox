import {
  InfectionControl,
  InfectionControlSiteParameter,
  MicrobiologyResults,
  MidasFunctions,
  UserFormForm,
} from 'projects/cm-midas-api';
import { PillEntity } from './core';
import { Patient } from './patient';

/**
 * Session/pill storage entity for the Infection Control (IE/II) form.
 * Everything the parent component needs to restore a pill without re-fetching.
 */
export interface InfectionControlStorageEntity extends PillEntity {
  theData: InfectionControl;
  extScreenData: UserFormForm;
  patient: Patient;
  functionCode?: MidasFunctions;
  isInquiryMode?: boolean;
  encounterOID?: number;
  patientOID?: number;
  episodeOID?: number;
  /** Site parameter driving the two-tier entry model (see engg-task §3h) */
  siteParameter?: InfectionControlSiteParameter;
  /** Linked surgery record OID (0 when no surgery is linked) */
  surgeryOID?: number;
  /** Lock held on the linked surgery record (must be released on every exit path) */
  surgeryLockID?: number;
  patientStatusOID?: number;
  /** Encounter-procedure lookup result (legacy `bHasProcs`) — must survive a pill restore or the
   *  Encounter procedure grid's read-only/Add state silently reverts to its unfetched default. */
  hasProcs?: boolean;
  /** Comment side-panel open state is `PillEntity.commentSidebarState`. The document list panel is
   *  tracked separately (`documentSidebarState`) because the two panels share one slot in the shell. */
  documentSidebarState?: boolean;
  documentLength?: number;
  secureComments?: boolean;
  secureOverride?: boolean;
  /** User Fields tab has been visited (extended-screen pattern) */
  userfieldsClicked?: boolean;
  /** Selected row of the Organisms / Antimicrobial tab's master grid, so the pill reopens on the same
   *  organism (and its Lab antimicrobial list) instead of falling back to the first one. `-1` = none. */
  selectedOrganismIndex?: number;
  hasMandatoryField?: boolean;
  isInvalidUf?: boolean;
  hasMandatoryUserFieldsRules?: boolean;
  isDeletePermission?: boolean;
  isInvalidDocSidebar?: boolean;
  handleInlineOnSave?: boolean;
}

/** Tab indices used for validation checking and navigation */
export enum InfectionControlTabs {
  General,
  Physician,
  Organisms,
  PriorConditions,
  Microbiology,
  UserFields,
}

/** String enum for the tab-headings used to find tab indices */
export enum InfectionControlTabHeaders {
  General = 'General',
  Physician = 'Physician / Surgery Data',
  Organisms = 'Organisms / Antimicrobial',
  PriorConditions = 'Prior Conditions / Tests',
  Microbiology = 'Microbiology Results',
  UserFields = 'User Fields',
}

/** String enum for user permission values to tab settings */
export enum InfectionAuthFunctionsObjKey {
  Entry = 'IE',
  Inquiry = 'II',
  EditSecureComment = 'ESCM',
}

/**
 * GetInfectionControlTabReference returns the JSON object containing the
 * field -> tab mapping used by `processInvalidSave` to route the user to the
 * first tab holding an invalid control.
 */
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function GetInfectionControlTabReference() {
  return {
    ByField: {
      // Header band (DateOfOnset, Infection) is intentionally omitted here: it sits above the tab
      // strip and applies to every tab, so it must never mark a specific tab's alert-triangle icon.
      // General tab
      InfectionType: InfectionControlTabs.General,
      CultSource: InfectionControlTabs.General,
      CultureSite: InfectionControlTabs.General,
      Location: InfectionControlTabs.General,
      Room: InfectionControlTabs.General,
      Agency: InfectionControlTabs.General,
      PredispTreatment: InfectionControlTabs.General,
      Reportable: InfectionControlTabs.General,
      // Physician / Surgery tab
      Physician: InfectionControlTabs.Physician,
      ORRoom: InfectionControlTabs.Physician,
      AnesType: InfectionControlTabs.Physician,
      AnesRisk: InfectionControlTabs.Physician,
      Procedures: InfectionControlTabs.Physician,
      EncounterProcedures: InfectionControlTabs.Physician,
      SurgStartTime: InfectionControlTabs.Physician,
      SurgClass: InfectionControlTabs.Physician,
      SurgEndTime: InfectionControlTabs.Physician,
      DateOfSurgery: InfectionControlTabs.Physician,
      SurgTime: InfectionControlTabs.Physician,
      // Organisms tab
      Organisms: InfectionControlTabs.Organisms,
      Antimicrobials: InfectionControlTabs.Organisms,
      Isolations: InfectionControlTabs.Organisms,
      Isolation: InfectionControlTabs.Organisms,
      // Prior Conditions tab
      Readmit: InfectionControlTabs.PriorConditions,
      RiskFactors: InfectionControlTabs.PriorConditions,
      Diagnostics: InfectionControlTabs.PriorConditions,
      Implants: InfectionControlTabs.PriorConditions,
      PreopAntimicrobials: InfectionControlTabs.PriorConditions,
      InfoSource: InfectionControlTabs.PriorConditions,
      Tracer: InfectionControlTabs.PriorConditions,
    },
    ByTab: {
      General: [
        'InfectionType',
        'CultSource',
        'CultureSite',
        'Location',
        'Room',
        'Agency',
        'PredispTreatment',
      ],
      Physician: ['Procedures', 'EncounterProcedures'],
      Organisms: ['Organisms', 'Antimicrobials', 'Isolations'],
      PriorConditions: ['PreopAntimicrobials'],
    },
  };
}

export interface MicrobiologyStorageEntity extends PillEntity {
  theData: MicrobiologyResults;
  extScreenData: UserFormForm;
  patient: Patient;
}

export enum MicrobiologyTabs {
  General,
  Organisms,
  Comments,
  Interface,
  UserFields,
}
