import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs/internal/BehaviorSubject';

export type ToastMessageType = 'success' | 'error' | 'warning';

interface ToastMessage {
  header: string;
  secondaryText: string;
  detailedText?: string;
  type: ToastMessageType;
  /* eslint-disable @typescript-eslint/no-explicit-any */
  copiedText?: any;
}
@Injectable({
  providedIn: 'root',
})
export class ToastNotificationService {
  constructor() {}
  public ToastNotification = new BehaviorSubject<ToastMessage>(null);

  public successToast(header = 'Save Success!', secondary = 'Form Saved Successfully') {
    this.ToastNotification.next({
      header,
      secondaryText: secondary,
      type: 'success',
    });
  }

  public ErrorToast(primaryText = 'Unable to save the form', secondary?: string) {
    this.ToastNotification.next({ header: primaryText, secondaryText: secondary, type: 'error' });
  }
  /* eslint-disable @typescript-eslint/no-explicit-any */
  public genericToast(
    primaryText: string,
    secondary?: string,
    toastType?: ToastMessageType,
    tertiaryText?: string,
    error?: any
  ) {
    this.ToastNotification.next({
      header: primaryText,
      secondaryText: secondary,
      type: toastType,
      detailedText: tertiaryText,
      copiedText: error,
    });
  }
}
