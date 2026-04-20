import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj, CrossTabObj, DocumentObj } from 'src/cm-model/sidebarComments';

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
