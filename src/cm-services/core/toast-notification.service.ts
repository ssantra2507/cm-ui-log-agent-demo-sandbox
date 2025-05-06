import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';

export type ToastMessageType = 'success' | 'error' | 'warning';

interface ToastMessage {
  header: string;
  secondaryText: string;
  detailedText?:string;
  type: ToastMessageType;
}
@Injectable({
  providedIn: 'root',
})
export class ToastNotificationService {
  constructor() {}
  public ToastNotification = new BehaviorSubject<ToastMessage>(null);

  public successToast() {
    this.ToastNotification.next({
      header: 'Save Success!',
      secondaryText: 'Form Saved Successfully',
      type: 'success',
    });
  }

  public ErrorToast(primaryText = 'Unable to save the form', secondary?: string) {
    this.ToastNotification.next({ header: primaryText, secondaryText: secondary, type: 'error' });
  }

  public genericToast(primaryText:string, secondary?: string,toastType?:ToastMessageType,tertiaryText?: string,) {
    this.ToastNotification.next({ header: primaryText, secondaryText: secondary,type: toastType,detailedText:tertiaryText});
  }
}
