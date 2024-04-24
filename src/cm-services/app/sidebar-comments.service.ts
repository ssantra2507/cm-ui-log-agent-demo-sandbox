import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SidebarCommentsService {

  showCommentSidebar = new BehaviorSubject(false);
  constructor() { }

  getCommentSidebarStatus() {
    return this.showCommentSidebar.asObservable();
  }

  setCommentSidebarStatus(state: boolean) {
    this.showCommentSidebar.next(state);
  }
}
