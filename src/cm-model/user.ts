import { DictTerm, ReminderNoteNote, User as ApiUser } from 'projects/cm-midas-api';

/** Midas User Interface */
export interface MidasUser extends ApiUser {
  /** Auth Functions As Objects */
  AuthFunctionsObj: {};
  /** Worklist Functions As Objects */
  WorklistFunctionsObj: {};
}

/** User Settings */
export interface UserSettings {
  /** Primary Facility */
  primaryFacility: DictTerm;
  /** Default ID Type for Lookup */
  defaultId: DictTerm;
  /** Default Worklist Reviewer */
  defaultReviewer: DictTerm;
  /** Default Scanning Image Format */
  defaultImageFormat: string;
  /** Flag: Open Worklist After Login */
  openWorklist: boolean;
  /** Flag: Enable In-Line Spell Checker */
  enableSpellChecker: boolean;
  /** Flag: Expand Patient Header by Default */
  expandPatientHeader: boolean;
  /** Flag: Show Favorites */
  showFavorites: boolean;
  /** Flag: Show Reminder Notes */
  showReminderNotes: boolean;
  /** Client User name (Email address) for Clients Only WebSite (COW) */
  clientUsername: string;
  /** Client Password for Clients Only WebSite(COW) */
  clientPassword: string;
  rssFeed: DictTerm;
  showFeed: boolean;
}

/** Reminder Note Interface */
export interface ReminderNote extends ReminderNoteNote {
  /** Flag that indicates whether a note is selected */
  Select: boolean;
  /** Index for Open Items (aka TABs or Pills) */
  OpenItemIndex: number;
}
