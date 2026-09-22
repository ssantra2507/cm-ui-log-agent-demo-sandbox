import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj, CrossTabObj, DocumentObj, InterQualObj } from 'src/cm-model/sidebarComments';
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

  crossTabDetails = new BehaviorSubject<CrossTabObj | null>(null);

  crossTabCheckedCount = signal<number>(0);

  readonly #crossTabCloseRequest = new Subject<void>();
  readonly crossTabCloseRequest$ = this.#crossTabCloseRequest.asObservable();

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
