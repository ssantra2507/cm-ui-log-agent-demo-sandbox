import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { CommentsObj } from 'src/cm-model/sidebarComments';

@Injectable({
  providedIn: 'root'
})
export class SidebarCommentsService {
  showCommentSidebar = new BehaviorSubject<boolean>(false);

  commentsDetails = new Subject<CommentsObj | string>();
  constructor() { }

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
}
