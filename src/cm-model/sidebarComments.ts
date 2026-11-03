import { UntypedFormGroup } from '@angular/forms';
import {
  DictFilter,
  Dictionary,
  MidasFunctions,
  MsgBoardMessageDefinition,
  MsgBoardMessageRecipient,
  ReporTrackDocumentListQuery,
  SmarTrackCompileCrossTab,
} from 'projects/cm-midas-api';
import { Patient } from 'src/cm-model/patient';

export interface CommentsObj {
  showTemplateSelection?: boolean;
  isSecure?: boolean;
  templateOrigin?: Dictionary;
  filterTemplates?: DictFilter;
  templateFunction?: string;
  commentsData?: string;
  overrideSecure?: boolean;
  id: string;
  inSidebar?: boolean;
  showNewCommentLabel?: boolean;
  isEditMode?: boolean;
  isInquiryMode?: boolean;
  disableFields?: boolean;
  hasOldComments?: boolean;
  label?: string;
  extID? :string;
  /** Opt-in (CF-001): the host form's comment control carries `Validators.required`, so the sheet renders
   * the standard inline "<label> is required" message while it is empty and marks the heading `required`.
   * Undefined for every existing consumer, which renders exactly as before. The sheet deliberately does
   * NOT add a validator to its own control — that would block `closeSideBar()` and trap the panel open;
   * the host form still owns the save gating. */
  isMandatory?: boolean;
}

export interface DocumentObj {
  documentList?: Array<ReporTrackDocumentListQuery>;
  patientOID?: number;
  encounterOID?: number;
  formOID?: number;
  episodeOID?: number;
  documentLength?: number;
  functionCode?: MidasFunctions;
  isInquiryMode?: Boolean;
  nonPatientName?: string;
  extID? : string;
  discardCleanup?: boolean;
  id?: string;
}

/** Quality Management's Retrospective review (InterQual) sidebar payload - same generic
 * details-Subject pattern as CommentsObj/DocumentObj, so cm-quality-management-interqual-review
 * renders inside the shared app-sidebar instead of a QM-local sidebar column. */
export interface InterQualObj {
  id?: string;
  encounterOID?: number;
  patient?: Patient;
  isInquiry?: boolean;
  secureComments?: boolean;
  secureOverride?: boolean;
  /** The Events[].Physicians[] form group being reviewed. Null/absent closes the panel's content. */
  physicianGroup?: UntypedFormGroup;
}

export interface CrossTabObj {
  crossTabs?: Array<SmarTrackCompileCrossTab>;
  profileOID?: number | string; // Allow string due to session storage serialization
  profileName?: string;
  checkedCount?: number;
  formValues?: Record<string, unknown>; // Stores form state (checkboxes and selected values)
  componentState?: Record<string, unknown>; // Stores component UI state (expansion, inputs, etc.)
  startDate?: string;
  endDate?: string;
  trend?: string;
  facilities?: string;
  byFiscalYear?: boolean;
  indicators?: Array<{ OID: number; Name: string; Code?: string }>; // Payload indicators for OID lookup
}

export interface MessageBoardEntryObj {
  message?: MsgBoardMessageDefinition;
  recipients?: Array<MsgBoardMessageRecipient>;
  isCreateMode?: boolean;
  /** Force the panel into read-only "View message" mode (e.g. opened from the "Sent to you" filter). */
  viewOnly?: boolean;
  id?: string; // 'sidebarMessageBoard' — used for filtering in the subscription
}

/**
 * In-progress form state captured while the message board entry panel is open.
 * Persisted to session storage so the panel can be restored after pill navigation.
 * Dates are stored as ISO strings for JSON serialization compatibility.
 */
export interface MessageBoardFormSnapshot {
  isCreateMode: boolean;
  /** ReferenceID of the message being edited; null in create mode. Used to match snapshot to the right session. */
  messageOID: number | null;
  /** Full original message kept so edit-mode restoration can reopen the correct entry. */
  originalMessage: MsgBoardMessageDefinition | null;
  subject: string;
  messageText: string;
  startDate: string | null;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  sendToAll: boolean;
  recipients: Array<MsgBoardMessageRecipient>;
  /** [resolved recipient OID, MsgBoardRecipients dictionary OID] pairs; the two are different OID spaces. */
  recipientDictOids?: Array<[number, number]>;
  /** Whether a save had already been rejected, so the panel reopens still showing its errors. */
  submittedInvalid?: boolean;
}
