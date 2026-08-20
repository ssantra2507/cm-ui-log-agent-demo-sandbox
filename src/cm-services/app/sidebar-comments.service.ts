import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj, CrossTabObj, DocumentObj } from 'src/cm-model/sidebarComments';
import { DictTerm, HCMAssignMethByRulesRule } from 'projects/cm-midas-api';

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
}

/** One content row of a comment template — the text and the blank lines that follow it. */
export interface CommentTemplatePromptRow {
  Comments: string;
  Lines: string;
}

/** Template pushed into the drawer for editing. `mode` drives the heading and the save button label. */
export interface CommentTemplateSidebarDetails {
  mode: 'new' | 'edit';
  name: string;
  code: string;
  functions: DictTerm[];
  prompts: CommentTemplatePromptRow[];
}

/** Edited template values flowing back from the drawer to the Comments Template Definition screen. */
export interface CommentTemplateSaveRequest {
  name: string;
  code: string;
  functions: DictTerm[];
  prompts: CommentTemplatePromptRow[];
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

  showRescheduleDetailsSidebar = new BehaviorSubject<boolean>(false);

  rescheduleDetails = new BehaviorSubject<RescheduleDetailsSidebarDetails | null>(null);

  readonly #rescheduleDetailUpdate = new Subject<RescheduleDetailUpdate>();
  readonly rescheduleDetailUpdate$ = this.#rescheduleDetailUpdate.asObservable();

  showRescheduleReviewSidebar = new BehaviorSubject<boolean>(false);

  rescheduleReviewDetails = new BehaviorSubject<RescheduleReviewSidebarDetails | null>(null);

  readonly #rescheduleReviewSave = new Subject<RescheduleReviewSaveRequest>();
  readonly rescheduleReviewSave$ = this.#rescheduleReviewSave.asObservable();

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

  showSysRuleFunctionsSidebar = new BehaviorSubject<boolean>(false);

  sysRuleFunctionsDetails = new BehaviorSubject<SysRuleFunctionsSidebarDetails | null>(null);

  showCrossTabSidebar = new BehaviorSubject<boolean>(false);

  crossTabDetails = new BehaviorSubject<CrossTabObj | null>(null);

  crossTabCheckedCount = signal<number>(0);

  readonly #crossTabCloseRequest = new Subject<void>();
  readonly crossTabCloseRequest$ = this.#crossTabCloseRequest.asObservable();

  readonly #showScheduleSidebar = new BehaviorSubject<boolean>(false);
  readonly #showGraphScheduleSidebar = new BehaviorSubject<boolean>(false);
  readonly #showProfileScheduleSidebar = new BehaviorSubject<boolean>(false);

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