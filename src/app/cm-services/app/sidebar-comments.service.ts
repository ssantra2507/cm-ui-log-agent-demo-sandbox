import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj } from 'src/app/cm-model/sidebarComments';

@Injectable({
  providedIn: 'root',
})
export class SidebarCommentsService {
  showCommentSidebar = new BehaviorSubject<boolean>(false);

  commentsDetails = new Subject<CommentsObj | string>();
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

  adjustCommentSectionHeight(elemRef) {
    const isPopOutElem = this.document.getElementsByClassName('comment-popout')[0];
    let padding = 32;
    let headerHeight = 0;
    let element = elemRef?.parentElement.querySelector('#comments-section');
    if (isPopOutElem) {
      element = elemRef?.querySelector('#concurrentSidebarComment');
      headerHeight = 60;
    }
    const hostElem = elemRef?.parentElement.querySelector('.new-comment');
    const elemHeight = element?.getBoundingClientRect().bottom - headerHeight;
    const elemWidth = element?.getBoundingClientRect().width - padding;
    const elemDetails = { element, elemHeight, elemWidth, hostElem };
    return elemDetails;
  }
}
