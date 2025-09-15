import { TestBed } from '@angular/core/testing';

import { ToastNotificationService } from './toast-notification.service';
export type ToastMessageType = 'success' | 'error' | 'warning'|'info';

interface ToastMessage {
  header: string;
  secondaryText: string;
  detailedText?:string;
  type: ToastMessageType;
}

describe('ToastNotificationService', () => {
  let service: ToastNotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ToastNotificationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should emit success toast', () => {
    let emittedValue: ToastMessage | undefined;

    service.ToastNotification.subscribe(val => emittedValue = val);
    service.successToast();

    expect(emittedValue).toEqual({
      header: 'Save Success!',
      secondaryText: 'Form Saved Successfully',
      type: 'success',
    });
  });

  it('should emit error toast', () => {
    let emittedValue: ToastMessage | undefined;

    service.ToastNotification.subscribe(val => emittedValue = val);
    service.ErrorToast();

    expect(emittedValue).toEqual({
      header: 'Unable to save the form',
      secondaryText: undefined,
      type: 'error',
    });
  });

  it('should emit generic toast', () => {
    const customHeader = 'Custom Header';
    const customSecondary = 'Custom secondary text';
    const newType = 'error'
    const tertiaryText = 'something'
    let emittedValue: ToastMessage | undefined;

    service.ToastNotification.subscribe(val => emittedValue = val);
    service.genericToast(customHeader, customSecondary, newType,tertiaryText);

    expect(emittedValue).toEqual({
      header: customHeader,
      secondaryText: customSecondary,
      detailedText:tertiaryText,
      type: 'error',
    });
  });
});

