import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';

@Injectable({
  providedIn: 'root'
})
export class SidebarCommentsService {
  showCommentSidebar = new BehaviorSubject<boolean>(false);

  commentsDetails = new Subject<CommentsObj | string>();
  constructor(@Inject(DOCUMENT) private document: Document) { }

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
    console.log('adjust height called');
    const isPopOutElem = this.document.getElementsByClassName('comment-popout')[0];
    let padding = 32;
    let headerHeight = 0;
    let elem = elemRef?.parentElement.querySelector('#comments-section');
    if (isPopOutElem) {
      elem = elemRef?.querySelector('#concurrentSidebarComment');
      headerHeight = 60;
    }
    const hostElem = elemRef?.parentElement.querySelector('.new-comment');
    const elemHeight = elem?.getBoundingClientRect().bottom - headerHeight;
    const elemWidth = elem?.getBoundingClientRect().width - padding;
    const elemDetails = {
        element: elem,
        elemHeight: elemHeight,
        elemWidth: elemWidth,
        hostElem: hostElem
    }
    return elemDetails;
  }
}
