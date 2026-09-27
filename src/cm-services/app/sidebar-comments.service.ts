import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj, CrossTabObj, DocumentObj, MessageBoardEntryObj, MessageBoardFormSnapshot } from 'src/cm-model/sidebarComments';
import { DictTerm } from 'projects/cm-midas-api';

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
