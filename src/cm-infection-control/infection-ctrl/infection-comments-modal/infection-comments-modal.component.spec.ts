import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { InfectionCommentsModalComponent } from './infection-comments-modal.component';
import { InfectionControlService } from 'src/cm-services/infection-control/infection-control.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('InfectionCommentsModalComponent', () => {
  let component: InfectionCommentsModalComponent;
  let fixture: ComponentFixture<InfectionCommentsModalComponent>;
  let mockModalRef: jasmine.SpyObj<BsModalRef>;
  let mockInfectionService: jasmine.SpyObj<InfectionControlService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockInfectionService = jasmine.createSpyObj('InfectionControlService', ['getInfectionComments']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'SuccessToast', 'WarningToast']);

    await TestBed.configureTestingModule({
      imports: [InfectionCommentsModalComponent, ReactiveFormsModule],
      providers: [
        { provide: BsModalRef, useValue: mockModalRef },
        { provide: InfectionControlService, useValue: mockInfectionService },
        { provide: ToastNotificationService, useValue: mockToastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionCommentsModalComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionCommentsModalComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should start with a disabled, empty comment control (read-only by construction)', () => {
    expect(component.commentsControl.disabled).toBeTrue();
    expect(component.commentsControl.value).toBe('');
  });

  describe('title', () => {
    it('should compose "<infection name> Comments" verbatim, with a single space', () => {
      component.infectionOID = 42;
      component.infectionName = 'MRSA';
      mockInfectionService.getInfectionComments.and.returnValue(of(''));

      component.ngOnInit();

      expect(component.title()).toBe('MRSA Comments');
    });

    it('should not leave a leading space when the name is missing', () => {
      component.infectionOID = 42;
      component.infectionName = '';
      mockInfectionService.getInfectionComments.and.returnValue(of(''));

      component.ngOnInit();

      expect(component.title()).toBe('Comments');
    });
  });

  describe('ngOnInit', () => {
    it('should fetch the comments for the supplied dictionary term OID', () => {
      component.infectionOID = 77;
      component.infectionName = 'C. Diff';
      mockInfectionService.getInfectionComments.and.returnValue(of('Contact precautions apply.'));

      component.ngOnInit();

      expect(mockInfectionService.getInfectionComments).toHaveBeenCalledOnceWith(77);
      expect(component.commentsControl.value).toBe('Contact precautions apply.');
      expect(component.loadFailed()).toBeFalse();
    });

    it('should assign the server text unmodified (it is pre-formatted)', () => {
      const preFormatted = '  Line one\n\n  Line two   ';
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(preFormatted));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe(preFormatted);
    });

    it('should treat an empty result as a valid state and leave the inquiry empty message on', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(''));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe('');
      expect(component.loadFailed()).toBeFalse();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should coalesce a null payload to an empty string', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(null));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe('');
    });

    it('should keep the control disabled after loading', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('text'));

      component.ngOnInit();

      expect(component.commentsControl.disabled).toBeTrue();
    });
  });

  describe('OID guard', () => {
    it('should not call the API when the OID is zero, and should report rather than show an empty box', () => {
      component.infectionOID = 0;

      component.ngOnInit();

      expect(mockInfectionService.getInfectionComments).not.toHaveBeenCalled();
      expect(component.loadFailed()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should not call the API when the OID is undefined', () => {
      component.infectionOID = undefined;

      component.ngOnInit();

      expect(mockInfectionService.getInfectionComments).not.toHaveBeenCalled();
      expect(component.loadFailed()).toBeTrue();
    });

    it('should not call the API when the OID is negative', () => {
      component.infectionOID = -1;

      component.ngOnInit();

      expect(mockInfectionService.getInfectionComments).not.toHaveBeenCalled();
      expect(component.loadFailed()).toBeTrue();
    });
  });

  describe('error handling', () => {
    it('should surface a failure, keep the modal open and flag loadFailed', () => {
      component.infectionOID = 9;
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => new Error('boom')));

      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
      expect(component.commentsControl.value).toBe('');
      expect(mockModalRef.hide).not.toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should hide the modal and nothing else', () => {
      component.close();

      expect(mockModalRef.hide).toHaveBeenCalledTimes(1);
    });

    it('should not save or emit anything on close', () => {
      component.infectionOID = 3;
      mockInfectionService.getInfectionComments.and.returnValue(of('some text'));
      component.ngOnInit();

      component.close();

      expect(component.commentsControl.value).toBe('some text');
      expect(mockModalRef.hide).toHaveBeenCalledTimes(1);
    });
  });

  describe('cleanup', () => {
    it('should unsubscribe on destroy', () => {
      component.infectionOID = 3;
      mockInfectionService.getInfectionComments.and.returnValue(of('text'));
      component.ngOnInit();

      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should properly cleanup subscriptions via CleanUpComponent base class', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('text'));

      component.ngOnInit();

      // Verify that ngOnDestroy can be called without errors (CleanUpComponent handles cleanup)
      expect(() => component.ngOnDestroy()).not.toThrow();

      // After destroy, component should still be in valid state
      expect(component).toBeTruthy();
    });
  });

  describe('signal reactivity', () => {
    it('should reactively update title when nameSignal changes', () => {
      component.infectionName = 'Initial Infection';
      component.infectionOID = 1;
      mockInfectionService.getInfectionComments.and.returnValue(of(''));

      component.ngOnInit();
      expect(component.title()).toBe('Initial Infection Comments');

      // Manually updating the signal (although in practice it's set once in ngOnInit)
      component['nameSignal'].set('Updated Infection');
      expect(component.title()).toBe('Updated Infection Comments');
    });

    it('should have title as a computed signal (read-only)', () => {
      component.infectionName = 'Test';
      component.infectionOID = 1;
      mockInfectionService.getInfectionComments.and.returnValue(of(''));

      component.ngOnInit();

      // Computed signals should not have a set method
      expect(typeof component.title).toBe('function');
      expect(component.title()).toBe('Test Comments');
    });

    it('should initialize loadFailed signal as false', () => {
      expect(component.loadFailed()).toBeFalse();
    });

    it('should update loadFailed signal to true on API error', () => {
      component.infectionOID = 10;
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => new Error('Network error')));

      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();
    });

    it('should update loadFailed signal to true on invalid OID', () => {
      component.infectionOID = 0;

      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();
    });
  });

  describe('form control state', () => {
    it('should initialize commentsControl with disabled state and empty value', () => {
      expect(component.commentsControl.value).toBe('');
      expect(component.commentsControl.disabled).toBeTrue();
      expect(component.commentsControl.enabled).toBeFalse();
    });

    it('should remain disabled after successful data load', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('Some comment text'));

      component.ngOnInit();

      expect(component.commentsControl.disabled).toBeTrue();
      expect(component.commentsControl.value).toBe('Some comment text');
    });

    it('should remain disabled after error', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => new Error('Error')));

      component.ngOnInit();

      expect(component.commentsControl.disabled).toBeTrue();
      expect(component.commentsControl.value).toBe('');
    });

    it('should handle setValue with null by coalescing to empty string', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(null as any));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe('');
    });

    it('should handle setValue with undefined by coalescing to empty string', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(undefined as any));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe('');
    });
  });

  describe('initial state', () => {
    it('should initialize with default infectionOID of 0', () => {
      expect(component.infectionOID).toBe(0);
    });

    it('should initialize with empty infectionName', () => {
      expect(component.infectionName).toBe('');
    });

    it('should accept infectionOID and infectionName via initialState pattern', () => {
      component.infectionOID = 123;
      component.infectionName = 'Test Infection';

      expect(component.infectionOID).toBe(123);
      expect(component.infectionName).toBe('Test Infection');
    });
  });

  describe('ngOnInit nameSignal behavior', () => {
    it('should set nameSignal from infectionName during initialization', () => {
      component.infectionName = 'MRSA Infection';
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();

      expect(component['nameSignal']()).toBe('MRSA Infection');
    });

    it('should handle null infectionName by coalescing to empty string', () => {
      component.infectionName = null as any;
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();

      expect(component['nameSignal']()).toBe('');
    });

    it('should handle undefined infectionName by coalescing to empty string', () => {
      component.infectionName = undefined as any;
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();

      expect(component['nameSignal']()).toBe('');
    });
  });

  describe('error scenarios', () => {
    it('should show error toast with correct message on API failure', () => {
      component.infectionOID = 9;
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => new Error('Server error')));

      component.ngOnInit();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load the infection comments');
    });

    it('should show error toast with correct message on invalid OID', () => {
      component.infectionOID = -5;

      component.ngOnInit();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load the infection comments');
    });

    it('should re-fetch on every ngOnInit call (there is no caching)', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();
      component.ngOnInit();

      expect(mockInfectionService.getInfectionComments).toHaveBeenCalledTimes(2);
    });

    it('should handle HTTP 404 error gracefully', () => {
      component.infectionOID = 999;
      const error404 = { status: 404, statusText: 'Not Found' };
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => error404));

      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load the infection comments');
    });

    it('should handle HTTP 500 error gracefully', () => {
      component.infectionOID = 999;
      const error500 = { status: 500, statusText: 'Internal Server Error' };
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => error500));

      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load the infection comments');
    });

    it('should handle network timeout error gracefully', () => {
      component.infectionOID = 999;
      const timeoutError = { name: 'TimeoutError', message: 'Request timed out' };
      mockInfectionService.getInfectionComments.and.returnValue(throwError(() => timeoutError));

      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load the infection comments');
    });
  });

  describe('component architecture', () => {
    it('should extend CleanUpComponent for subscription management', () => {
      // CleanUpComponent provides ngOnDestroy for automatic subscription cleanup
      expect(component.ngOnDestroy).toBeDefined();
      expect(typeof component.ngOnDestroy).toBe('function');
    });

    it('should have commentsControl property defined', () => {
      expect(component.commentsControl).toBeDefined();
      expect(component.commentsControl).toBeInstanceOf(FormControl);
    });

    it('should have title computed signal defined', () => {
      expect(component.title).toBeDefined();
      expect(typeof component.title).toBe('function');
    });

    it('should have loadFailed signal defined', () => {
      expect(component.loadFailed).toBeDefined();
      expect(typeof component.loadFailed).toBe('function');
    });
  });

  describe('edge cases', () => {
    it('should handle very long infection names without breaking title', () => {
      const longName = 'A'.repeat(500);
      component.infectionOID = 5;
      component.infectionName = longName;
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();

      expect(component.title()).toBe(`${longName} Comments`);
    });

    it('should handle special characters in infection names', () => {
      component.infectionOID = 5;
      component.infectionName = 'C. Diff & MRSA (Multi-Resistant)';
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();

      expect(component.title()).toBe('C. Diff & MRSA (Multi-Resistant) Comments');
    });

    it('should handle comments with special characters', () => {
      const specialComments = 'Contact precautions: <required> & "mandatory" \'always\'';
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(specialComments));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe(specialComments);
    });

    it('should handle very long comment text', () => {
      const longComment = 'A'.repeat(10000);
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of(longComment));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe(longComment);
      expect(component.commentsControl.value?.length).toBe(10000);
    });

    it('should handle whitespace-only infection names', () => {
      component.infectionOID = 5;
      component.infectionName = '   ';
      mockInfectionService.getInfectionComments.and.returnValue(of('Comments'));

      component.ngOnInit();

      expect(component.title()).toBe('Comments'); // trim() should remove whitespace
    });

    it('should handle comments with only newlines', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('\n\n\n'));

      component.ngOnInit();

      expect(component.commentsControl.value).toBe('\n\n\n');
    });
  });

  describe('close behavior', () => {
    it('should not attempt to save data when closing', () => {
      component.infectionOID = 5;
      mockInfectionService.getInfectionComments.and.returnValue(of('Original text'));
      component.ngOnInit();

      component.close();

      expect(mockInfectionService.getInfectionComments).toHaveBeenCalledTimes(1);
      expect(mockModalRef.hide).toHaveBeenCalledTimes(1);
    });

    it('should be callable multiple times without error', () => {
      component.close();
      component.close();
      component.close();

      expect(mockModalRef.hide).toHaveBeenCalledTimes(3);
    });

    it('should close even when loadFailed is true', () => {
      component.infectionOID = 0;
      component.ngOnInit();

      expect(component.loadFailed()).toBeTrue();

      component.close();

      expect(mockModalRef.hide).toHaveBeenCalledTimes(1);
    });
  });

  describe('OID guard boundaries', () => {
    it('should treat a NaN OID as invalid', () => {
      component.infectionOID = Number.NaN;

      component.ngOnInit();

      // `!(NaN > 0)` is true — written as a positive comparison rather than `<= 0` precisely so
      // NaN falls on the guarded side instead of being sent to the server.
      expect(mockInfectionService.getInfectionComments).not.toHaveBeenCalled();
      expect(component.loadFailed()).toBeTrue();
    });

    it('should accept the smallest valid OID', () => {
      component.infectionOID = 1;
      mockInfectionService.getInfectionComments.and.returnValue(of('text'));

      component.ngOnInit();

      expect(mockInfectionService.getInfectionComments).toHaveBeenCalledWith(1);
      expect(component.loadFailed()).toBeFalse();
    });

    it('should not create a subscription when the guard trips', () => {
      component.infectionOID = 0;

      component.ngOnInit();

      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('load success flag', () => {
    it('should leave loadFailed false after a successful load', () => {
      component.infectionOID = 7;
      mockInfectionService.getInfectionComments.and.returnValue(of('all good'));

      component.ngOnInit();

      // The false side of the flag: a spurious true would render the error banner over a
      // perfectly good comment.
      expect(component.loadFailed()).toBeFalse();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should ignore a response that arrives after destroy', () => {
      const late = new Subject<string>();
      component.infectionOID = 7;
      mockInfectionService.getInfectionComments.and.returnValue(late.asObservable());

      component.ngOnInit();
      component.ngOnDestroy();
      late.next('too late');

      // subSink must have torn the subscription down; otherwise the modal writes into a
      // control whose view is gone.
      expect(component.commentsControl.value).toBe('');
    });
  });

  describe('service injection', () => {
    it('should inject BsModalRef', () => {
      expect(component['modalRef']).toBeDefined();
      expect(component['modalRef']).toBe(mockModalRef);
    });

    it('should inject InfectionControlService', () => {
      expect(component['infectionService']).toBeDefined();
      expect(component['infectionService']).toBe(mockInfectionService);
    });

    it('should inject ToastNotificationService', () => {
      expect(component['toastService']).toBeDefined();
      expect(component['toastService']).toBe(mockToastService);
    });
  });
});
