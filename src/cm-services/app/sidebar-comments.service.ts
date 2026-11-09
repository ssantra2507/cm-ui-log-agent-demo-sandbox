import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj, CrossTabObj, DocumentObj, MessageBoardEntryObj, MessageBoardFormSnapshot, InterQualObj } from 'src/cm-model/sidebarComments';
import { SmarTrackDefinitionSidebarAction, SmarTrackDefinitionSidebarDetails } from 'src/cm-model/smartrack-definition';
import { Dictionary, DictTerm, HCMAssignMethByRulesRule } from 'projects/cm-midas-api';
import { AssignmentFieldOption } from 'src/cm-model/staff-assign-method';

export interface SysRuleFunctionRow {
  Function: string;
  FunctionDictTerm: DictTerm;
  FocusOrReportName: string;

  showReportLookup?: boolean;
  showReportDictionary?: boolean;
  ReportDictTerm?: DictTerm;
}

export interface SysRuleFunctionsSidebarDetails {
  title: string;
  functions: SysRuleFunctionRow[];
  reports?: DictTerm[];
}


export interface AssignmentRulesSidebarDetails {
  facilityName: string;
  rules: HCMAssignMethByRulesRule[];
  /** True while the Assignment Definition tab is locked by another user, so the drawer shows read-only. */
  isReadOnly?: boolean;
}

/**
 * State of the Facility Assignment drawer — one facility's staff assignment method, as read by
 * HCMStaffAssignMethodGet.
 *
 * The Assignment Definition tab owns every field here, including the dropdown options, so the drawer
 * renders what it is given and asks for changes through requestFacilityAssignmentUpdate.
 */
export interface FacilityAssignmentSidebarDetails {
  /** Row the drawer was opened for, as its index in the tab's facility list. */
  index: number;
  facilityOID: number;
  facilityName: string;
  /** 1 to assign on a single encounter field, 2 to assign on two. */
  numberOfAssignVars: number;
  /** OID of the field assigned on first, or null when none has been chosen. */
  firstAssignment: number | null;
  /** OID of the second field. Only meaningful when numberOfAssignVars is 2. */
  secondAssignment: number | null;
  /** Encounter fields both dropdowns offer, read by the tab so the drawer stays presentational. */
  assignmentOptions: AssignmentFieldOption[];
}

/** Edited assignment values flowing back from the drawer to the Assignment Definition tab. */
export interface FacilityAssignmentUpdate {
  index: number;
  numberOfAssignVars: number;
  firstAssignment: number | null;
  secondAssignment: number | null;
}

/**
 * One assignment variable of a work-assignment rule, read from HCMAssignWorkByRulesGetProp.
 * A rule has between zero and four of them, and they nest: a level-2 value is always chosen
 * beneath a level-1 value.
 */
export interface WorkAssignmentField {
  /** 1-based position in the rule's Assign1..Assign4 chain. */
  level: number;
  prompt: string;
  /** MIDAS dictionary the level's values are picked from. 0 when the level is not dictionary-backed. */
  dictNumber: number;
  isDict: boolean;
  /**
   * The dictionary `dictNumber` names, as DictionaryValueToEnum resolved it. Null when the level has
   * no dictionary or the server could not name it — the number itself is not enough to work it out,
   * since 131 is `Payer_31` rather than `PhysicianQMNumAssign_131`.
   */
  dictionary?: Dictionary | null;
}

/** A chosen value in a rule's assignment tree. Mirrors one Assign1..Assign4 entry in the payload. */
export interface WorkAssignmentNode {
  term: DictTerm;
  /** Values chosen at the next level down. Empty means "every value", as the API treats it. */
  children: WorkAssignmentNode[];
}

/** A rule the open employee can be assigned work by, at one facility. */
export interface WorkAssignmentRuleRow {
  /** Position in the facility's rule list. Identifies the rule in navigate and edit requests. */
  index: number;
  ruleOID: number;
  ruleName: string;
  active: boolean;
  priority: string;
  /**
   * OID of the facility/rule pairing in the Assignment Definition — not of the employee's data.
   * GetAssData and SetAssData identify a record by employee + facility + this OID, so it has to be
   * carried through even for a rule the employee has no values for yet.
   */
  assignOID: number;
  /** The employee has assignment values for this rule — saved already, or edited this session. */
  configured: boolean;
  /** `configured` as the server reported it, so a local edit cannot pass for saved data. */
  savedAssignment: boolean;
}

/** A facility from the Assignment Definition that the open employee holds rules at. */
export interface WorkAssignmentFacilityRow {
  facilityOID: number;
  name: string;
  rules: WorkAssignmentRuleRow[];
}

/**
 * A facility the open employee is not assigned to yet, offered by the "Assign facility" callout.
 * Sourced from the Assignment Definition, so only facilities that actually have rules can be assigned.
 */
export interface WorkAssignmentAssignableFacility {
  facilityOID: number;
  name: string;
  ruleCount: number;
}

/** Which step of the Work Assignment drill-down the drawer renders. */
export type WorkAssignmentView = 'facilities' | 'rules' | 'rule';

/**
 * State of the Work Assignment drawer. The Work Assignment tab owns every field here — the drawer
 * renders what it is given and asks for changes through requestWorkAssignment* — so the drill-down
 * step lives in `view` rather than in the drawer's own state.
 */
export interface WorkAssignmentSidebarDetails {
  /** Needed only for the HCMStaffAssignValid cross-employee duplicate check on adding a level-1 value. */
  employeeOID: number;
  employeeName: string;
  employeeNo: string;
  jobTitle: string;
  department: string;
  view: WorkAssignmentView;
  facilities: WorkAssignmentFacilityRow[];
  /** Offered by the "Assign facility" callout — every defined facility the employee does not hold yet. */
  assignableFacilities?: WorkAssignmentAssignableFacility[];
  /** The Assignment Definition behind `assignableFacilities` is still being read. */
  loadingAssignable?: boolean;
  /** Facility drilled into. Set for the 'rules' and 'rule' views. */
  facilityOID?: number;
  /** Rule being edited, as its index in the facility's rule list. Set for the 'rule' view. */
  ruleIndex?: number;
  /** Assignment variables of the open rule, in level order. Empty when the rule has none. */
  fields?: WorkAssignmentField[];
  /** Level-1 values chosen for the open rule, each carrying its own descendants. */
  nodes?: WorkAssignmentNode[];
  /** The open rule's variables and values are still being read. */
  loadingRule?: boolean;
  /** True once the open employee's record came back locked by another user — the drawer is view-only. */
  isReadOnly?: boolean;
}

/** Drill-down step the drawer wants to move to. */
export interface WorkAssignmentNavigateRequest {
  view: WorkAssignmentView;
  facilityOID?: number;
  ruleIndex?: number;
}

/** Facilities the drawer wants added to, or removed from, the open employee's list. */
export interface WorkAssignmentFacilityChangeRequest {
  action: 'assign' | 'unassign';
  facilityOIDs: number[];
}

/** One content row of a comment template — the text and the blank lines that follow it. */
export interface CommentTemplatePromptRow {
  Comments: string;
  Lines: string;
}

/** Template pushed into the drawer for editing. `mode` drives the heading and the save button label. */
export interface CommentTemplateSidebarDetails {
  mode: 'new' | 'edit' | 'readonly';
  name: string;
  code: string;
  functions: DictTerm[];
  prompts: CommentTemplatePromptRow[];
  /** Whether to show the multi-select section (Functions/Services) */
  showMultiSelect?: boolean;
  /** Label for the multi-select section (e.g., "Areas where available", "Services") - also used to derive which dictionary to open */
  multiSelectLabel?: string;
  /** Whether "All Services" is checked (QM templates only) */
  allServices?: boolean;
  /** AB#1789377: A Save was already attempted against this data and failed validation, so the
   * drawer's inline messages should show immediately on (re)build rather than waiting for touch/blur. */
  showValidationErrors?: boolean;
}

/** Edited template values flowing back from the drawer to the Comments Template Definition screen. */
export interface CommentTemplateSaveRequest {
  name: string;
  code: string;
  functions: DictTerm[];
  prompts: CommentTemplatePromptRow[];
  allServices?: boolean;
}

/** Details pushed into the right-side "Details for [patient]" drawer for the Reschedule Reviews tab. */
export interface RescheduleDetailsSidebarDetails {
  title: string;
  index: number;
  patientName: string;
  /** Current review date - shown disabled */
  reviewDate: string;
  /** New (rescheduled) date - editable */
  rescheduleDate: string;
  reschReason: DictTerm | null;
  comments: string;
  disabled?: boolean;
}

/** Edited reschedule-detail values flowing back from the drawer to the Reschedule Reviews tab. */
export interface RescheduleDetailUpdate {
  index: number;
  rescheduleDate: string;
  reschReason: DictTerm | null;
  comments: string;
}

export interface RescheduleReviewSidebarDetails {
  title: string;
  PatientName: string;
  EncounterNo: string;
  AssignedTo: string;
  ReviewDate?: string;
  /** The scheduled review date the server sends back as PreviousReviewDate - what the drawer's
   * read-only Review Date shows. */
  PreviousReviewDate?: string;
  ReviewOID?: number;
  ReviewSubOID?: number;
  EncounterOID?: number;
  Option?: string;
  /** Index of the grid row the drawer was opened for, so edits can be applied back to it. */
  index?: number;
  /** In-progress reschedule values, so reopening a row shows what was already entered. */
  RescheduleDate?: string;
  ReschReason?: DictTerm | null;
  Comments?: string;
}

/** Reschedule values applied in the drawer, flowing back to the Reschedule Reviews tab. */
export interface RescheduleReviewSaveRequest {
  index: number;
  rescheduleDate: string;
  reschReason: DictTerm | null;
  comments: string;
}

/** Selected item from sidebar (crosstab or provider) */
export interface SelectedSidebarItem {
  Value: string;
  Count: number;
  OID?: number;
  Code?: string;
}

/** Data structure for crosstab/provider selection from sidebar */
export interface SidebarSelectionData {
  selectedItems: SelectedSidebarItem[];
  indicator: {
    indicatorOID: number;
    indicatorName: string;
    indicatorNameFromAPI?: string; // API indicator name without facility for payload
    CrossTabVar?: DictTerm;
    CrossTabDict?: DictTerm;
    ProviderVar?: DictTerm;
    allFacilitiesSelected?: boolean;
    facilityOID?: number;
    facilityName?: string;
    facilityCode?: string;
  };
  apiResponses?: unknown[];
}

@Injectable({
  providedIn: 'root',
})
export class SidebarCommentsService {
  showCommentSidebar = new BehaviorSubject<boolean>(false);

  commentsDetails = new Subject<CommentsObj | string>();

  doclistComments = new BehaviorSubject<boolean>(null);

  showDocumentSidebar = new BehaviorSubject<boolean>(false);

  DocumentDetails = new Subject<DocumentObj | string>();


  showAssignmentRulesSidebar = new BehaviorSubject<boolean>(false);

  assignmentRulesDetails = new BehaviorSubject<AssignmentRulesSidebarDetails | null>(null);

  showFacilityAssignmentSidebar = new BehaviorSubject<boolean>(false);

  facilityAssignmentDetails = new BehaviorSubject<FacilityAssignmentSidebarDetails | null>(null);

  readonly #facilityAssignmentUpdate = new Subject<FacilityAssignmentUpdate>();
  readonly facilityAssignmentUpdate$ = this.#facilityAssignmentUpdate.asObservable();

  readonly #facilityAssignmentValidate = new Subject<void>();
  readonly facilityAssignmentValidate$ = this.#facilityAssignmentValidate.asObservable();

  /**
   * What the Facility Assignment drawer is currently showing, or null while it is closed.
   *
   * Held here as well as in the drawer so the Assignment Definition tab can read the open facility's
   * selection on the Save click. Values the drawer never pushed as an edit — a facility with both
   * dropdowns still empty changes nothing on the tab's list — are only visible this way.
   */
  readonly #facilityAssignmentDraft = new BehaviorSubject<FacilityAssignmentUpdate | null>(null);

  showWorkAssignmentSidebar = new BehaviorSubject<boolean>(false);

  workAssignmentDetails = new BehaviorSubject<WorkAssignmentSidebarDetails | null>(null);

  readonly #workAssignmentNavigate = new Subject<WorkAssignmentNavigateRequest>();
  readonly workAssignmentNavigate$ = this.#workAssignmentNavigate.asObservable();

  readonly #workAssignmentNodesChange = new Subject<WorkAssignmentNode[]>();
  readonly workAssignmentNodesChange$ = this.#workAssignmentNodesChange.asObservable();

  readonly #workAssignmentFacilityChange = new Subject<WorkAssignmentFacilityChangeRequest>();
  readonly workAssignmentFacilityChange$ = this.#workAssignmentFacilityChange.asObservable();

  showRescheduleDetailsSidebar = new BehaviorSubject<boolean>(false);

  rescheduleDetails = new BehaviorSubject<RescheduleDetailsSidebarDetails | null>(null);

  readonly #rescheduleDetailUpdate = new Subject<RescheduleDetailUpdate>();
  readonly rescheduleDetailUpdate$ = this.#rescheduleDetailUpdate.asObservable();

  showRescheduleReviewSidebar = new BehaviorSubject<boolean>(false);

  rescheduleReviewDetails = new BehaviorSubject<RescheduleReviewSidebarDetails | null>(null);

  readonly #rescheduleReviewSave = new Subject<RescheduleReviewSaveRequest>();
  readonly rescheduleReviewSave$ = this.#rescheduleReviewSave.asObservable();

  readonly #rescheduleReviewDraft = new Subject<RescheduleReviewSaveRequest>();
  readonly rescheduleReviewDraft$ = this.#rescheduleReviewDraft.asObservable();

  readonly #showSmarTrackDefinitionSidebar = new BehaviorSubject<boolean>(false);

  #smartrackDefinitionCloseBlocked = false;

  readonly #smartrackDefinitionDetails = new BehaviorSubject<SmarTrackDefinitionSidebarDetails | null>(null);

  readonly #smartrackDefinitionAction = new Subject<SmarTrackDefinitionSidebarAction>();
  readonly smartrackDefinitionAction$ = this.#smartrackDefinitionAction.asObservable();

  readonly #assignmentRuleAdd = new Subject<void>();
  readonly assignmentRuleAdd$ = this.#assignmentRuleAdd.asObservable();

  readonly #assignmentRuleDelete = new Subject<number>();
  readonly assignmentRuleDelete$ = this.#assignmentRuleDelete.asObservable();

  readonly #assignmentRuleUpdate = new Subject<{ index: number; rule: HCMAssignMethByRulesRule }>();
  readonly assignmentRuleUpdate$ = this.#assignmentRuleUpdate.asObservable();

  readonly #assignmentRuleFlush = new Subject<void>();
  readonly assignmentRuleFlush$ = this.#assignmentRuleFlush.asObservable();

  requestAssignmentRuleFlush(): void {
    this.#assignmentRuleFlush.next();
  }

  requestAssignmentRuleAdd(): void {
    this.#assignmentRuleAdd.next();
  }

  readonly #assignmentRuleAddFromLookup = new Subject<DictTerm[]>();
  readonly assignmentRuleAddFromLookup$ = this.#assignmentRuleAddFromLookup.asObservable();

  requestAssignmentRuleAddFromLookup(terms: DictTerm[]): void {
    this.#assignmentRuleAddFromLookup.next(terms);
  }

  requestAssignmentRuleDelete(index: number): void {
    this.#assignmentRuleDelete.next(index);
  }

  readonly #assignmentRuleDeleteSilent = new Subject<number>();
  readonly assignmentRuleDeleteSilent$ = this.#assignmentRuleDeleteSilent.asObservable();

  requestAssignmentRuleDeleteSilent(index: number): void {
    this.#assignmentRuleDeleteSilent.next(index);
  }

  requestAssignmentRuleUpdate(index: number, rule: HCMAssignMethByRulesRule): void {
    this.#assignmentRuleUpdate.next({ index, rule });
  }

  showCommentTemplateSidebar = new BehaviorSubject<boolean>(false);

  commentTemplateDetails = new BehaviorSubject<CommentTemplateSidebarDetails | null>(null);

  readonly #commentTemplateSave = new Subject<CommentTemplateSaveRequest>();
  readonly commentTemplateSave$ = this.#commentTemplateSave.asObservable();

  /** Push the drawer's edited template back to the Comments Template Definition screen to persist. */
  requestCommentTemplateSave(request: CommentTemplateSaveRequest): void {
    this.#commentTemplateSave.next(request);
  }

  readonly #commentTemplateCodeRequest = new Subject<void>();
  readonly commentTemplateCodeRequest$ = this.#commentTemplateCodeRequest.asObservable();

  /**
   * Drawer asks the Comments Template Definition screen for a code, because a new template was named
   * with the Code field left blank. The screen owns the call — it holds the function code the API needs.
   */
  requestCommentTemplateCode(): void {
    this.#commentTemplateCodeRequest.next();
  }

  readonly #commentTemplateCloseRequest = new Subject<void>();
  readonly commentTemplateCloseRequest$ = this.#commentTemplateCloseRequest.asObservable();

  /**
   * Drawer requests to close (user clicked Cancel/X). The main component will check for unsaved changes
   * and show a confirmation modal if needed before actually closing.
   */
  requestCommentTemplateClose(): void {
    this.#commentTemplateCloseRequest.next();
  }

  readonly #commentTemplateCodeAssigned = new Subject<string>();
  readonly commentTemplateCodeAssigned$ = this.#commentTemplateCodeAssigned.asObservable();

  /**
   * Hand an assigned code back to the drawer. A dedicated channel rather than re-publishing the whole
   * template: setCommentTemplateDetails rebuilds the form, which would throw away what is being typed.
   */
  setCommentTemplateCode(code: string): void {
    this.#commentTemplateCodeAssigned.next(code);
  }

  showSysRuleFunctionsSidebar = new BehaviorSubject<boolean>(false);

  sysRuleFunctionsDetails = new BehaviorSubject<SysRuleFunctionsSidebarDetails | null>(null);

  showCrossTabSidebar = new BehaviorSubject<boolean>(false);

  /** Move Encounter's own confirm side panel (Patient/Encounter Data Management), coordinated with
   * the Favorites/Notifications flyout the same bidirectional way CrossTab/Schedule already are:
   * opening this panel force-closes Favorites, and opening Favorites requests this panel close
   * itself (via `moveEncounterCloseRequest$`), reopening Favorites once it has. */
  showMoveEncounterSidebar = new BehaviorSubject<boolean>(false);

  readonly #moveEncounterCloseRequest = new Subject<void>();
  readonly moveEncounterCloseRequest$ = this.#moveEncounterCloseRequest.asObservable();

  /** Change Encounter Facility's own docked panel (Patient/Encounter Data Management, task 18.28),
   * coordinated with the Favorites/Notifications flyout exactly as Move Encounter's sibling panel is:
   * opening this panel force-closes Favorites, and opening Favorites requests this panel close itself
   * (via `encFacilityChangeCloseRequest$`), reopening Favorites once it has. A *close request* rather
   * than a hide, because this panel holds an encounter record lock it must release on the way out. */
  showEncFacilityChangeSidebar = new BehaviorSubject<boolean>(false);

  readonly #encFacilityChangeCloseRequest = new Subject<void>();
  readonly encFacilityChangeCloseRequest$ = this.#encFacilityChangeCloseRequest.asObservable();

  /** Display Jobs' docked session panel (Users tab), coordinated with Favorites/Notifications the same
   * bidirectional way Move Encounter's panel is: opening this panel force-closes Favorites, and opening
   * Favorites requests this panel close itself (via `displayJobsSessionCloseRequest$`), reopening
   * Favorites once it has. */
  showDisplayJobsSessionSidebar = new BehaviorSubject<boolean>(false);

  readonly #displayJobsSessionCloseRequest = new Subject<void>();
  readonly displayJobsSessionCloseRequest$ = this.#displayJobsSessionCloseRequest.asObservable();

  crossTabDetails = new BehaviorSubject<CrossTabObj | null>(null);

  crossTabCheckedCount = signal<number>(0);

  readonly #crossTabCloseRequest = new Subject<void>();
  readonly crossTabCloseRequest$ = this.#crossTabCloseRequest.asObservable();

  showMessageBoardSidebar = new BehaviorSubject<boolean>(false);
  messageBoardDetails = new Subject<MessageBoardEntryObj>();
  readonly #messageBoardSaved = new Subject<void>();
  readonly messageBoardSaved$ = this.#messageBoardSaved.asObservable();

  readonly #messageBoardCloseRequest = new Subject<void>();
  readonly messageBoardCloseRequest$ = this.#messageBoardCloseRequest.asObservable();

  readonly #messageBoardCloseDeclined = new Subject<void>();
  readonly messageBoardCloseDeclined$ = this.#messageBoardCloseDeclined.asObservable();

  readonly #messageBoardDirtyChanged = new Subject<boolean>();
  readonly messageBoardDirtyChanged$ = this.#messageBoardDirtyChanged.asObservable();

  readonly #messageBoardFormSnapshot = new BehaviorSubject<MessageBoardFormSnapshot | null>(null);

  readonly #showScheduleSidebar = new BehaviorSubject<boolean>(false);
  readonly #showGraphScheduleSidebar = new BehaviorSubject<boolean>(false);
  readonly #showProfileScheduleSidebar = new BehaviorSubject<boolean>(false);

  /** Quality Management's Retrospective review (InterQual) split-pane sidebar - same
   * show/hide wiring as the crosstab/schedule sidebars above, so the host screen drives its
   * `.visible` class off this service instead of polling a child component's getter. */
  readonly #showInterQualSidebar = new BehaviorSubject<boolean>(false);

  /** The row currently being reviewed, plus the QM-context fields the panel needs, sourced from
   * whichever QM screen instance triggered the review - mirrors commentsDetails/DocumentDetails. */
  readonly #interQualDetails = new Subject<InterQualObj | string>();

  /** Last physicianGroup handed to setInterQualDetails() - kept as a live reference (not a
   * snapshot) purely so isInterQualCommentInvalid() can be checked synchronously from anywhere
   * that needs to gate a click (the header's Favorites/Notifications toggler, QM's own Comments
   * toggle) without each call site re-deriving it from the form or asking the panel component,
   * which by design no longer lives in either of those components' view trees. */
  #lastInterQualPhysicianGroup: UntypedFormGroup | null = null;

  /** SaveInterQualQMReview persists outside the QM form's own save, so the host screen needs its
   * own notification to post a Modify audit-log entry (CF-034) - the panel component itself now
   * lives inside the shared app-sidebar, not as a child of the QM component, so this can no longer
   * be a plain @Output(). */
  readonly #interQualReviewSaved = new Subject<void>();
  readonly interQualReviewSaved$ = this.#interQualReviewSaved.asObservable();

  readonly #scheduleCloseRequest = new Subject<void>();
  readonly scheduleCloseRequest$ = this.#scheduleCloseRequest.asObservable();

  readonly #indicatorSelected = new Subject<number>();
  readonly indicatorSelected$ = this.#indicatorSelected.asObservable();

  readonly #crosstabApplied = new Subject<SidebarSelectionData>();
  readonly crosstabApplied$ = this.#crosstabApplied.asObservable();

  readonly #providerApplied = new Subject<SidebarSelectionData>();
  readonly providerApplied$ = this.#providerApplied.asObservable();

  constructor(@Inject(DOCUMENT) private document: Document) {}

  getCommentSidebarStatus(): Observable<boolean> {
    return this.showCommentSidebar.asObservable();
  }

  setCommentSidebarStatus(state: boolean): void {
    this.showCommentSidebar.next(state);
  }

  getCommentDetails(): Observable<CommentsObj | string> {
    return this.commentsDetails.asObservable();
  }

  setCommentDetails(commentsData): void {
    this.commentsDetails.next(commentsData);
  }

  getDocumentSidebarStatus(): Observable<boolean> {
    return this.showDocumentSidebar.asObservable();
  }

  setDocumentSidebarStatus(state: boolean): void {
    this.showDocumentSidebar.next(state);
  }

  getDocumentDetails(): Observable<DocumentObj | string> {
    return this.DocumentDetails.asObservable();
  }

  setDocumentDetails(commentsData): void {
    this.DocumentDetails.next(commentsData);
  }

  getMoveEncounterSidebarStatus(): Observable<boolean> {
    return this.showMoveEncounterSidebar.asObservable();
  }

  setMoveEncounterSidebarStatus(state: boolean): void {
    this.showMoveEncounterSidebar.next(state);
  }

  requestCloseMoveEncounterSidebar(): void {
    this.#moveEncounterCloseRequest.next();
  }

  getEncFacilityChangeSidebarStatus(): Observable<boolean> {
    return this.showEncFacilityChangeSidebar.asObservable();
  }

  setEncFacilityChangeSidebarStatus(state: boolean): void {
    this.showEncFacilityChangeSidebar.next(state);
  }

  requestCloseEncFacilityChangeSidebar(): void {
    this.#encFacilityChangeCloseRequest.next();
  }

  getDisplayJobsSessionSidebarStatus(): Observable<boolean> {
    return this.showDisplayJobsSessionSidebar.asObservable();
  }

  setDisplayJobsSessionSidebarStatus(state: boolean): void {
    this.showDisplayJobsSessionSidebar.next(state);
  }

  requestCloseDisplayJobsSessionSidebar(): void {
    this.#displayJobsSessionCloseRequest.next();
  }

  getAssignmentRulesSidebarStatus(): Observable<boolean> {
    return this.showAssignmentRulesSidebar.asObservable();
  }

  setAssignmentRulesSidebarStatus(state: boolean): void {
    this.showAssignmentRulesSidebar.next(state);
  }

  getAssignmentRulesDetails(): Observable<AssignmentRulesSidebarDetails | null> {
    return this.assignmentRulesDetails.asObservable();
  }

  setAssignmentRulesDetails(details: AssignmentRulesSidebarDetails | null): void {
    this.assignmentRulesDetails.next(details);
  }

  getFacilityAssignmentSidebarStatus(): Observable<boolean> {
    return this.showFacilityAssignmentSidebar.asObservable();
  }

  setFacilityAssignmentSidebarStatus(state: boolean): void {
    this.showFacilityAssignmentSidebar.next(state);
  }

  getFacilityAssignmentDetails(): Observable<FacilityAssignmentSidebarDetails | null> {
    return this.facilityAssignmentDetails.asObservable();
  }

  setFacilityAssignmentDetails(details: FacilityAssignmentSidebarDetails | null): void {
    this.facilityAssignmentDetails.next(details);
  }

  /** Push the drawer's edited assignment method back to the Assignment Definition tab. */
  requestFacilityAssignmentUpdate(update: FacilityAssignmentUpdate): void {
    this.#facilityAssignmentUpdate.next(update);
  }

  /**
   * Ask the Facility Assignment drawer to report the fields it is still waiting on.
   *
   * Raised by the Assignment Definition tab when Save is clicked on a facility that assigns on two
   * encounter fields with only one of them chosen: the field states "Required" under itself rather than
   * the tab refusing the click with nothing shown.
   */
  requestFacilityAssignmentValidation(): void {
    this.#facilityAssignmentValidate.next();
  }

  /** The drawer states what it is showing; null once it has closed. */
  setFacilityAssignmentDraft(draft: FacilityAssignmentUpdate | null): void {
    this.#facilityAssignmentDraft.next(draft);
  }

  /** The open facility's selection as the drawer holds it, or null while the drawer is closed. */
  getFacilityAssignmentDraft(): FacilityAssignmentUpdate | null {
    return this.#facilityAssignmentDraft.value;
  }

  getWorkAssignmentSidebarStatus(): Observable<boolean> {
    return this.showWorkAssignmentSidebar.asObservable();
  }

  setWorkAssignmentSidebarStatus(state: boolean): void {
    this.showWorkAssignmentSidebar.next(state);
  }

  getWorkAssignmentDetails(): Observable<WorkAssignmentSidebarDetails | null> {
    return this.workAssignmentDetails.asObservable();
  }

  setWorkAssignmentDetails(details: WorkAssignmentSidebarDetails | null): void {
    this.workAssignmentDetails.next(details);
  }

  /** Drawer asks the Work Assignment tab to move the drill-down to another step. */
  requestWorkAssignmentNavigate(request: WorkAssignmentNavigateRequest): void {
    this.#workAssignmentNavigate.next(request);
  }

  /** Drawer pushes the open rule's edited assignment tree back to the Work Assignment tab. */
  requestWorkAssignmentNodesChange(nodes: WorkAssignmentNode[]): void {
    this.#workAssignmentNodesChange.next(nodes);
  }

  /** Drawer asks the Work Assignment tab to assign or unassign facilities for the open employee. */
  requestWorkAssignmentFacilityChange(request: WorkAssignmentFacilityChangeRequest): void {
    this.#workAssignmentFacilityChange.next(request);
  }

  getRescheduleDetailsSidebarStatus(): Observable<boolean> {
    return this.showRescheduleDetailsSidebar.asObservable();
  }

  setRescheduleDetailsSidebarStatus(state: boolean): void {
    this.showRescheduleDetailsSidebar.next(state);
  }

  getRescheduleDetails(): Observable<RescheduleDetailsSidebarDetails | null> {
    return this.rescheduleDetails.asObservable();
  }

  setRescheduleDetails(details: RescheduleDetailsSidebarDetails | null): void {
    this.rescheduleDetails.next(details);
  }

  /** Push edited reschedule-detail values from the drawer back to the Reschedule Reviews tab. */
  requestRescheduleDetailUpdate(update: RescheduleDetailUpdate): void {
    this.#rescheduleDetailUpdate.next(update);
  }

  getCommentTemplateSidebarStatus(): Observable<boolean> {
    return this.showCommentTemplateSidebar.asObservable();
  }

  setCommentTemplateSidebarStatus(state: boolean): void {
    this.showCommentTemplateSidebar.next(state);
  }

  getCommentTemplateDetails(): Observable<CommentTemplateSidebarDetails | null> {
    return this.commentTemplateDetails.asObservable();
  }

  setCommentTemplateDetails(details: CommentTemplateSidebarDetails | null): void {
    this.commentTemplateDetails.next(details);
  }

  getSysRuleFunctionsSidebarStatus(): Observable<boolean> {
    return this.showSysRuleFunctionsSidebar.asObservable();
  }

  setSysRuleFunctionsSidebarStatus(state: boolean): void {
    this.showSysRuleFunctionsSidebar.next(state);
  }

  getSysRuleFunctionsDetails(): Observable<SysRuleFunctionsSidebarDetails | null> {
    return this.sysRuleFunctionsDetails.asObservable();
  }

  setSysRuleFunctionsDetails(details: SysRuleFunctionsSidebarDetails | null): void {
    this.sysRuleFunctionsDetails.next(details);
  }

  getRescheduleReviewSidebarStatus(): Observable<boolean> {
    return this.showRescheduleReviewSidebar.asObservable();
  }

  setRescheduleReviewSidebarStatus(state: boolean): void {
    this.showRescheduleReviewSidebar.next(state);
  }

  getRescheduleReviewDetails(): Observable<RescheduleReviewSidebarDetails | null> {
    return this.rescheduleReviewDetails.asObservable();
  }

  setRescheduleReviewDetails(details: RescheduleReviewSidebarDetails | null): void {
    this.rescheduleReviewDetails.next(details);
  }

  /** requestRescheduleReviewSave - drawer asks the owning tab to apply the reschedule to its row. */
  requestRescheduleReviewSave(request: RescheduleReviewSaveRequest): void {
    this.#rescheduleReviewSave.next(request);
  }

  /** updateRescheduleReviewDraft - drawer hands the owning tab the values typed so far, before Reschedule. */
  updateRescheduleReviewDraft(draft: RescheduleReviewSaveRequest): void {
    this.#rescheduleReviewDraft.next(draft);
  }

  getSmarTrackDefinitionSidebarStatus(): Observable<boolean> {
    return this.#showSmarTrackDefinitionSidebar.asObservable();
  }

  setSmarTrackDefinitionSidebarStatus(state: boolean): void {
    this.#showSmarTrackDefinitionSidebar.next(state);
  }

  getSmarTrackDefinitionDetails(): Observable<SmarTrackDefinitionSidebarDetails | null> {
    return this.#smartrackDefinitionDetails.asObservable();
  }

  /** True while the Indicator Definition Settings panel is open with an error showing. Lets callers outside the
   * editor (the header's Favorites/Notifications toggler) refuse to swap the panel away, the same way the
   * panel's own close is refused. */
  isSmarTrackDefinitionSettingsBlocked(): boolean {
    return this.#showSmarTrackDefinitionSidebar.value && this.#smartrackDefinitionCloseBlocked;
  }

  setSmarTrackDefinitionCloseBlocked(blocked: boolean): void {
    this.#smartrackDefinitionCloseBlocked = blocked;
  }

  setSmarTrackDefinitionDetails(details: SmarTrackDefinitionSidebarDetails | null): void {
    this.#smartrackDefinitionDetails.next(details);
  }

  requestSmarTrackDefinitionAction(action: SmarTrackDefinitionSidebarAction): void {
    this.#smartrackDefinitionAction.next(action);
  }


  getCrossTabSidebarStatus(): Observable<boolean> {
    return this.showCrossTabSidebar.asObservable();
  }

  setCrossTabSidebarStatus(state: boolean): void {
    this.showCrossTabSidebar.next(state);
  }

  getCrossTabDetails(): Observable<CrossTabObj | null> {
    return this.crossTabDetails.asObservable();
  }

  setCrossTabDetails(crossTabData: CrossTabObj | null): void {
    this.crossTabDetails.next(crossTabData);
  }

  requestCloseCrossTabSidebar(): void {
    this.#crossTabCloseRequest.next();
  }

  getMessageBoardSidebarStatus(): Observable<boolean> {
    return this.showMessageBoardSidebar.asObservable();
  }

  setMessageBoardSidebarStatus(state: boolean): void {
    this.showMessageBoardSidebar.next(state);
  }

  getMessageBoardDetails(): Observable<MessageBoardEntryObj> {
    return this.messageBoardDetails.asObservable();
  }

  setMessageBoardDetails(data: MessageBoardEntryObj): void {
    this.messageBoardDetails.next(data);
  }

  notifyMessageBoardSaved(): void {
    this.#messageBoardSaved.next();
  }

  requestCloseMessageBoardSidebar(): void {
    this.#messageBoardCloseRequest.next();
  }

  notifyMessageBoardCloseDeclined(): void {
    this.#messageBoardCloseDeclined.next();
  }

  notifyMessageBoardDirtyChanged(isDirty: boolean): void {
    this.#messageBoardDirtyChanged.next(isDirty);
  }

  setMessageBoardFormSnapshot(snapshot: MessageBoardFormSnapshot | null): void {
    this.#messageBoardFormSnapshot.next(snapshot);
  }

  getMessageBoardFormSnapshot(): MessageBoardFormSnapshot | null {
    return this.#messageBoardFormSnapshot.getValue();
  }

  clearMessageBoardFormSnapshot(): void {
    this.#messageBoardFormSnapshot.next(null);
  }

  getScheduleSidebarStatus(): Observable<boolean> {
    return this.#showScheduleSidebar.asObservable();
  }

  setScheduleSidebarStatus(state: boolean): void {
    this.#showScheduleSidebar.next(state);
  }

  getGraphScheduleSidebarStatus(): Observable<boolean> {
    return this.#showGraphScheduleSidebar.asObservable();
  }

  setGraphScheduleSidebarStatus(state: boolean): void {
    this.#showGraphScheduleSidebar.next(state);
  }

  getProfileScheduleSidebarStatus(): Observable<boolean> {
    return this.#showProfileScheduleSidebar.asObservable();
  }

  setProfileScheduleSidebarStatus(state: boolean): void {
    this.#showProfileScheduleSidebar.next(state);
  }

  requestCloseScheduleSidebar(): void {
    this.#scheduleCloseRequest.next();
  }

  getInterQualSidebarStatus(): Observable<boolean> {
    return this.#showInterQualSidebar.asObservable();
  }

  setInterQualSidebarStatus(state: boolean): void {
    this.#showInterQualSidebar.next(state);
  }

  getInterQualDetails(): Observable<InterQualObj | string> {
    return this.#interQualDetails.asObservable();
  }

  setInterQualDetails(details: InterQualObj): void {
    this.#lastInterQualPhysicianGroup = details?.physicianGroup ?? this.#lastInterQualPhysicianGroup;
    this.#interQualDetails.next(details);
  }

  /** True while the InterQual sidebar is open against a row whose InterQualComments control is
   * currently invalid (e.g. an invalid-character or maxlength error). Used to block switching to
   * a different sidebar section - Comments, Favorites/Notifications via the header toggler - the
   * same way InterqualReviewComponent.close() blocks the panel's own close button, so the error
   * (and the Save block it causes, since InterQualComments carries real form validators) can't be
   * hidden from the user without being fixed.
   */
  isInterQualCommentInvalid(): boolean {
    return this.#showInterQualSidebar.value && !!this.#lastInterQualPhysicianGroup?.get('InterQualComments')?.invalid;
  }

  /** True while the InterQual sidebar is open against this exact row (reference equality against
   * the same physicianGroup instance last passed to setInterQualDetails()). Used to close the
   * sidebar when its underlying row's InterQual data is cleared out from under it - e.g. by
   * manually clearing every field of a Provider Attributions row - so the sidebar doesn't keep
   * showing review/comment content that no longer exists.
   * @param physicianGroup the row's form group to test against the currently-open sidebar's row
   */
  isInterQualSidebarOpenFor(physicianGroup: UntypedFormGroup): boolean {
    return this.#showInterQualSidebar.value && this.#lastInterQualPhysicianGroup === physicianGroup;
  }

  notifyInterQualReviewSaved(): void {
    this.#interQualReviewSaved.next();
  }

  selectIndicatorForCrosstab(indicatorOID: number): void {
    this.#indicatorSelected.next(indicatorOID);
  }

  applyCrosstabFromSidebar(data: SidebarSelectionData): void {
    this.#crosstabApplied.next(data);
  }

  applyProviderFromSidebar(data: SidebarSelectionData): void {
    this.#providerApplied.next(data);
  }

  adjustCommentSectionHeight(elemRef) {
    const isPopOutElem = this.document.getElementsByClassName('side-bar-popout')[0];
    let padding = 32;
    let headerHeight = 0;
    let element = elemRef?.parentElement.querySelector('#side-bar-section');
    if (isPopOutElem) {
      element = elemRef?.querySelector('#sidebarComment');
      headerHeight = 60;
    }
    const hostElem =
      elemRef?.parentElement.querySelector('.new-comment') ??
      elemRef?.parentElement.querySelector('.default-inquiry-textarea');
    const elemHeight = element?.getBoundingClientRect().bottom - headerHeight;
    const elemWidth = element?.getBoundingClientRect().width - padding;
    const elemDetails = { element, elemHeight, elemWidth, hostElem };
    return elemDetails;
  }
}