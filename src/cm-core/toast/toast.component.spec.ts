import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA, ElementRef } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { ToastConfig } from '@symplr-ux/alloy-components';
import { ToastComponent } from './toast.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ClipboardService } from 'ngx-clipboard';

describe('ToastComponent', () => {
  let component: ToastComponent;
  let fixture: ComponentFixture<ToastComponent>;
  let toastNotificationSubject: BehaviorSubject<any>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockClipboardService: jasmine.SpyObj<ClipboardService>;

  beforeEach(async () => {
    toastNotificationSubject = new BehaviorSubject<any>(null);

    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['successToast'], {
      ToastNotification: toastNotificationSubject,
    });

    mockClipboardService = jasmine.createSpyObj('ClipboardService', ['copy']);

    await TestBed.configureTestingModule({
      imports: [ToastComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
      .overrideComponent(ToastComponent, {
        set: {
          providers: [
            { provide: ToastNotificationService, useValue: mockToastService },
            { provide: ClipboardService, useValue: mockClipboardService },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ToastComponent);
    component = fixture.componentInstance;

    // Set up the ViewChild mock
    const mockNativeElement = {
      position: '',
      show: jasmine.createSpy('show'),
    };
    component.toastyValue = new ElementRef(mockNativeElement) as any;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngAfterViewInit', () => {
    it('should subscribe to ToastNotification and do nothing when resp is null', () => {
      component.ngAfterViewInit();
      // The BehaviorSubject starts with null, so no toast should be opened
      expect(component.toastyValue.nativeElement.show).not.toHaveBeenCalled();
    });

    it('should open toast when ToastNotification emits a valid message', () => {
      component.ngAfterViewInit();

      const message = {
        header: 'Success',
        secondaryText: 'Operation completed',
        detailedText: 'Detailed info',
        type: 'success',
        copiedText: 'some error text',
      };

      toastNotificationSubject.next(message);

      expect(component.copyStatus).toEqual('some error text');
      expect(component.toastyValue.nativeElement.position).toBe('top-right');
      expect(component.toastyValue.nativeElement.show).toHaveBeenCalledWith({
        header: 'Success',
        secondaryText: 'Operation completed',
        detailText: 'Detailed info',
        severity: 'success',
        sticky: false,
        life: 3000,
      });
    });

    it('should handle message without copiedText (copiedText is undefined)', () => {
      component.ngAfterViewInit();

      const message = {
        header: 'Warning',
        secondaryText: 'Something happened',
        detailedText: undefined,
        type: 'warning',
      };

      toastNotificationSubject.next(message);

      expect(component.copyStatus).toBeUndefined();
      expect(component.toastyValue.nativeElement.show).toHaveBeenCalled();
    });

    it('should handle message without detailedText', () => {
      component.ngAfterViewInit();

      const message = {
        header: 'Error',
        secondaryText: 'Failed',
        type: 'error',
      };

      toastNotificationSubject.next(message);

      expect(component.toastyValue.nativeElement.show).toHaveBeenCalledWith(
        jasmine.objectContaining({
          header: 'Error',
          secondaryText: 'Failed',
          severity: 'error',
          sticky: false,
          life: 3000,
        })
      );
    });

    it('should handle multiple emissions', () => {
      component.ngAfterViewInit();

      toastNotificationSubject.next({
        header: 'First',
        secondaryText: 'First message',
        type: 'success',
        copiedText: 'first error',
      });

      toastNotificationSubject.next({
        header: 'Second',
        secondaryText: 'Second message',
        type: 'error',
        copiedText: 'second error',
      });

      expect(component.copyStatus).toEqual('second error');
      expect(component.toastyValue.nativeElement.show).toHaveBeenCalledTimes(2);
    });
  });

  describe('openToast', () => {
    it('should set position to top-right and call show on the native element', () => {
      const toastConfig: ToastConfig = {
        header: 'Test',
        secondaryText: 'Test text',
        detailText: 'Details',
        severity: 'success' as any,
        sticky: false,
        life: 3000,
      };

      component.openToast(toastConfig);

      expect(component.toastyValue.nativeElement.position).toBe('top-right');
      expect(component.toastyValue.nativeElement.show).toHaveBeenCalledWith(toastConfig);
    });
  });

  describe('copyErrorMessage', () => {
    it('should copy copyStatus to clipboard when copyStatus is truthy', () => {
      component.copyStatus = { message: 'Error occurred', code: 500 };

      component.copyErrorMessage();

      expect(mockClipboardService.copy).toHaveBeenCalledWith(
        JSON.stringify({ message: 'Error occurred', code: 500 })
      );
    });

    it('should copy string copyStatus to clipboard', () => {
      component.copyStatus = 'simple error string';

      component.copyErrorMessage();

      expect(mockClipboardService.copy).toHaveBeenCalledWith(
        JSON.stringify('simple error string')
      );
    });

    it('should not copy when copyStatus is null', () => {
      component.copyStatus = null;

      component.copyErrorMessage();

      expect(mockClipboardService.copy).not.toHaveBeenCalled();
    });

    it('should not copy when copyStatus is undefined', () => {
      component.copyStatus = undefined;

      component.copyErrorMessage();

      expect(mockClipboardService.copy).not.toHaveBeenCalled();
    });

    it('should not copy when copyStatus is empty string', () => {
      component.copyStatus = '';

      component.copyErrorMessage();

      expect(mockClipboardService.copy).not.toHaveBeenCalled();
    });
  });

  describe('template interaction', () => {
    it('should call copyErrorMessage when click event occurs on sympl-toast', () => {
      spyOn(component, 'copyErrorMessage');
      fixture.detectChanges();

      const toastEl = fixture.nativeElement.querySelector('sympl-toast');
      if (toastEl) {
        toastEl.click();
        expect(component.copyErrorMessage).toHaveBeenCalled();
      }
    });
  });
});
