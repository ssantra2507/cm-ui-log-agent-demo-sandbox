/* eslint-disable */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject, of, throwError } from 'rxjs';
import { NgxSpinnerService } from 'ngx-spinner';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';

import { ReviewComponent } from './review.component';
import { HCMService, IntegrationInfo, InterQualIntegrationService } from 'projects/cm-midas-api';
import { InterqualSaveReview } from 'src/cm-model/interqual-save-review.model';
import { PatientInfo } from 'src/cm-model/patient-info.model';
import { Patient } from 'src/cm-model/patient';

// Mock the global InterQualOnline object
const interQualOnlineMock = {
  loadIQFrame: jasmine.createSpy('loadIQFrame'),
  newReview: jasmine.createSpy('newReview'),
  openReview: jasmine.createSpy('openReview'),
};
(window as any)['InterQualOnline'] = interQualOnlineMock;

describe('ReviewComponent', () => {
  let component: ReviewComponent;
  let fixture: ComponentFixture<ReviewComponent>;

  const mockIntegrationInfo: IntegrationInfo = {
    SamlAssertion: 'mock-saml',
    EnvironmentBaseUrl: 'https://mock.url',
    ServiceState: 'CA',
    ServiceDate: '2024-01-01',
    PayerMemberId: 'PAYER123',
    PayerId: 'P001',
  } as IntegrationInfo;

  const mockPatientInfo: PatientInfo = {
    FirstName: 'John',
    LastName: 'Doe',
    DOB: '1980-01-01',
    Gender: 'M',
    UID: 'UID001',
  } as PatientInfo;

  const mockPatientData: Patient = {} as Patient;

  const spinnerMock = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const hcmServiceMock = {};

  const interQualIntegrationServiceMock = {
    uIUXGetInterQualMRSIntegrationInfo: jasmine.createSpy('uIUXGetInterQualMRSIntegrationInfo').and.returnValue(
      of(mockIntegrationInfo)
    ),
  };

  const modalServiceMock = {};

  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  beforeEach(async () => {
    interQualOnlineMock.loadIQFrame.calls.reset();
    interQualOnlineMock.newReview.calls.reset();
    interQualOnlineMock.openReview.calls.reset();
    spinnerMock.show.calls.reset();
    spinnerMock.hide.calls.reset();
    modalRefMock.hide.calls.reset();
    interQualIntegrationServiceMock.uIUXGetInterQualMRSIntegrationInfo.calls.reset();
    interQualIntegrationServiceMock.uIUXGetInterQualMRSIntegrationInfo.and.returnValue(of(mockIntegrationInfo));

    await TestBed.configureTestingModule({
      imports: [ReviewComponent],
      providers: [
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: HCMService, useValue: hcmServiceMock },
        { provide: InterQualIntegrationService, useValue: interQualIntegrationServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: BsModalRef, useValue: modalRefMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewComponent);
    component = fixture.componentInstance;
  });

  // ─── INITIAL STATE ───────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have default encounterId of 0', () => {
      expect(component.encounterId).toBe(0);
    });

    it('should have default reviewMode as empty string', () => {
      expect(component.reviewMode).toBe('');
    });

    it('should have default patientInfo as null', () => {
      expect(component.patientInfo).toBeNull();
    });

    it('should have default patientData as null', () => {
      expect(component.patientData).toBeNull();
    });
  });

  // ─── ngOnInit ────────────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should show spinner on init', () => {
      component.ngOnInit();
      expect(spinnerMock.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
    });

    it('should call uIUXGetInterQualMRSIntegrationInfo with encounterId', () => {
      component.encounterId = 42;
      component.ngOnInit();
      expect(interQualIntegrationServiceMock.uIUXGetInterQualMRSIntegrationInfo).toHaveBeenCalledWith(42);
    });

    it('should set integrationInfo on successful response', () => {
      component.ngOnInit();
      expect(component.integrationInfo).toEqual(mockIntegrationInfo);
    });

    it('should call InterQualOnline.loadIQFrame on successful response', () => {
      component.ngOnInit();
      expect(interQualOnlineMock.loadIQFrame).toHaveBeenCalled();
    });

    it('should pass correct params to InterQualOnline.loadIQFrame', () => {
      component.ngOnInit();
      const callArgs = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0];
      expect(callArgs.samlAssertion).toBe(mockIntegrationInfo.SamlAssertion);
      expect(callArgs.environmentBaseUrl).toBe(mockIntegrationInfo.EnvironmentBaseUrl);
      expect(callArgs.container).toBe('iqIframeWrapperDiv');
      expect(callArgs.guidelineRestricted).toBeFalse();
    });

    it('should hide spinner after response via finalize', () => {
      component.ngOnInit();
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should hide spinner even on error via finalize', () => {
      interQualIntegrationServiceMock.uIUXGetInterQualMRSIntegrationInfo.and.returnValue(
        throwError(() => new Error('API error'))
      );
      spyOn(console, 'error');
      component.ngOnInit();
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should log error when API call fails', () => {
      const consoleSpy = spyOn(console, 'error');
      const err = new Error('API error');
      interQualIntegrationServiceMock.uIUXGetInterQualMRSIntegrationInfo.and.returnValue(
        throwError(() => err)
      );
      component.ngOnInit();
      expect(consoleSpy).toHaveBeenCalledWith('Error fetching Integration Info:', err);
    });

    it('should store subscription in getIntegrationInfoSub', () => {
      component.ngOnInit();
      expect(component.getIntegrationInfoSub).toBeTruthy();
    });
  });

  // ─── close() ─────────────────────────────────────────────────────────────────

  describe('close()', () => {
    it('should call modalRef.hide()', () => {
      component.close();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    it('should not throw when modalRef is null', () => {
      (component as any).modalRef = null;
      expect(() => component.close()).not.toThrow();
    });
  });

  // ─── initializeInterQual (via ngOnInit) ──────────────────────────────────────

  describe('initializeInterQual', () => {
    it('should pass appHandlers and reviewHandlers to loadIQFrame', () => {
      component.ngOnInit();
      const callArgs = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0];
      expect(callArgs.appHandlers).toBeDefined();
      expect(callArgs.reviewHandlers).toBeDefined();
    });

    it('should attach all expected app handler keys', () => {
      component.ngOnInit();
      const { appHandlers } = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0];
      expect(appHandlers.errorHandler).toBeDefined();
      expect(appHandlers.initializedHandler).toBeDefined();
      expect(appHandlers.applicationReadyHandler).toBeDefined();
      expect(appHandlers.applicationLogoutHandler).toBeDefined();
    });

    it('should attach all expected review handler keys', () => {
      component.ngOnInit();
      const { reviewHandlers } = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0];
      expect(reviewHandlers.newReviewStartedHandler).toBeDefined();
      expect(reviewHandlers.reviewSavedHandler).toBeDefined();
      expect(reviewHandlers.reviewOpenedHandler).toBeDefined();
      expect(reviewHandlers.reviewSummaryPdfHandler).toBeDefined();
      expect(reviewHandlers.reviewSharedHandler).toBeDefined();
      expect(reviewHandlers.reviewUnsharedHandler).toBeDefined();
    });
  });

  // ─── handleApplicationReady (via bound callback) ─────────────────────────────

  describe('handleApplicationReady', () => {
    let appReadyHandler: (data: any) => void;

    beforeEach(() => {
      component.integrationInfo = mockIntegrationInfo;
      component.patientInfo = mockPatientInfo;
      component.ngOnInit();
      appReadyHandler = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0].appHandlers.applicationReadyHandler;
    });

    it('should call InterQualOnline.newReview when reviewMode is "New"', () => {
      component.reviewMode = 'New';
      appReadyHandler({});
      expect(interQualOnlineMock.newReview).toHaveBeenCalled();
    });

    it('should pass correct patient info to newReview when reviewMode is "New"', () => {
      component.reviewMode = 'New';
      appReadyHandler({});
      const reviewArgs = interQualOnlineMock.newReview.calls.mostRecent().args[0];
      expect(reviewArgs.bookview).toBeFalse();
      expect(reviewArgs.patient.firstName).toBe('John');
      expect(reviewArgs.patient.lastName).toBe('Doe');
      expect(reviewArgs.patient.dob).toBe('1980-01-01');
      expect(reviewArgs.patient.gender).toBe('M');
      expect(reviewArgs.patient.externalID).toBe('UID001');
    });

    it('should include PayerMemberID and PayerID in additionalIDs for "New" reviewMode', () => {
      component.reviewMode = 'New';
      appReadyHandler({});
      const reviewArgs = interQualOnlineMock.newReview.calls.mostRecent().args[0];
      const ids = reviewArgs.patient.additionalIDs;
      expect(ids.find((x: any) => x.type === 'PayerMemberID').id).toBe('PAYER123');
      expect(ids.find((x: any) => x.type === 'PayerID').id).toBe('P001');
    });

    it('should call InterQualOnline.newReview with bookview true when reviewMode is "Book"', () => {
      component.reviewMode = 'Book';
      appReadyHandler({});
      expect(interQualOnlineMock.newReview).toHaveBeenCalledWith({ bookview: true });
    });

    it('should call InterQualOnline.openReview when reviewMode is not "New" or "Book"', () => {
      component.reviewMode = 'review-uuid-123';
      appReadyHandler({});
      expect(interQualOnlineMock.openReview).toHaveBeenCalled();
    });

    it('should pass savedReviewId to openReview when reviewMode is an ID', () => {
      component.reviewMode = 'review-uuid-123';
      appReadyHandler({});
      const openArgs = interQualOnlineMock.openReview.calls.mostRecent().args[0];
      expect(openArgs.savedReviewId).toBe('review-uuid-123');
    });
  });

  // ─── handleApplicationReady callbacks ─────────────────────────────────────────

  describe('handleApplicationReady callbacks', () => {
    let appReadyHandler: (data: any) => void;

    beforeEach(() => {
      component.integrationInfo = mockIntegrationInfo;
      component.patientInfo = mockPatientInfo;
      component.ngOnInit();
      appReadyHandler = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0].appHandlers.applicationReadyHandler;
    });

    it('should not throw when newReview success callback is invoked', () => {
      component.reviewMode = 'New';
      appReadyHandler({});
      const successCb = interQualOnlineMock.newReview.calls.mostRecent().args[1];
      expect(() => successCb({})).not.toThrow();
    });

    it('should log error when newReview error callback is invoked', () => {
      const consoleSpy = spyOn(console, 'error');
      component.reviewMode = 'New';
      appReadyHandler({});
      const errorCb = interQualOnlineMock.newReview.calls.mostRecent().args[2];
      errorCb('creation error');
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error while creating the review. Please try again.',
        'creation error'
      );
    });

    it('should not throw when openReview success callback is invoked', () => {
      component.reviewMode = 'review-uuid-456';
      appReadyHandler({});
      const successCb = interQualOnlineMock.openReview.calls.mostRecent().args[1];
      expect(() => successCb({})).not.toThrow();
    });

    it('should log error when openReview error callback is invoked', () => {
      const consoleSpy = spyOn(console, 'error');
      component.reviewMode = 'review-uuid-456';
      appReadyHandler({});
      const errorCb = interQualOnlineMock.openReview.calls.mostRecent().args[2];
      errorCb('open error');
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error while opening the review. Please try again.',
        'open error'
      );
    });
  });

  // ─── handleReviewOpened ─────────────────────────────────────────────────────

  describe('handleReviewOpened', () => {
    it('should log review opened data', () => {
      const consoleSpy = spyOn(console, 'log');
      component['handleReviewOpened']({ opened: true });
      expect(consoleSpy).toHaveBeenCalledWith('Review Opened:', { opened: true });
    });

    it('should emit reviewOpened with data', () => {
      spyOn(component.reviewOpened, 'emit');
      component['handleReviewOpened']({ id: 'abc' });
      expect(component.reviewOpened.emit).toHaveBeenCalledWith({ id: 'abc' });
    });
  });

  // ─── handleReviewSaved ───────────────────────────────────────────────────────

  describe('handleReviewSaved', () => {
    let reviewSavedHandler: (data: any) => void;

    beforeEach(() => {
      component.ngOnInit();
      reviewSavedHandler = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0].reviewHandlers.reviewSavedHandler;
    });

    it('should emit reviewSaved with mapped data', () => {
      let emitted: InterqualSaveReview | undefined;
      component.reviewSaved.subscribe((val) => (emitted = val));

      reviewSavedHandler({ review_xml: '<xml/>', UUID: 'abc-123' });

      expect(emitted).toEqual({ reviewXML: '<xml/>', uuid: 'abc-123' });
    });

    it('should map review_xml to reviewXML', () => {
      let emitted: InterqualSaveReview | undefined;
      component.reviewSaved.subscribe((val) => (emitted = val));

      reviewSavedHandler({ review_xml: '<data/>', UUID: 'xyz' });

      expect(emitted?.reviewXML).toBe('<data/>');
    });
  });


  // ─── Private handlers (logging only) ────────────────────────────────────────

  describe('private log-only handlers', () => {
    let handlers: any;

    beforeEach(() => {
      component.ngOnInit();
      const loadArgs = interQualOnlineMock.loadIQFrame.calls.mostRecent().args[0];
      handlers = { ...loadArgs.appHandlers, ...loadArgs.reviewHandlers };
    });

    it('genericErrorHandler should log error', () => {
      const consoleSpy = spyOn(console, 'error');
      handlers.errorHandler('some error');
      expect(consoleSpy).toHaveBeenCalledWith('Error:', 'some error');
    });

    it('initializedHandler should log initialized data', () => {
      const consoleSpy = spyOn(console, 'log');
      handlers.initializedHandler({ init: true });
      expect(consoleSpy).toHaveBeenCalledWith('Initialized:', { init: true });
    });

    it('applicationLogoutHandler should log logout data', () => {
      const consoleSpy = spyOn(console, 'log');
      handlers.applicationLogoutHandler({ logout: true });
      expect(consoleSpy).toHaveBeenCalledWith('Application Logout:', { logout: true });
    });

    it('newReviewStartedHandler should log data', () => {
      const consoleSpy = spyOn(console, 'log');
      handlers.newReviewStartedHandler({ new: true });
      expect(consoleSpy).toHaveBeenCalledWith('New Review Started:', { new: true });
    });

    it('reviewSummaryPdfHandler should log data', () => {
      const consoleSpy = spyOn(console, 'log');
      handlers.reviewSummaryPdfHandler({ pdf: true });
      expect(consoleSpy).toHaveBeenCalledWith('Review Summary PDF:', { pdf: true });
    });

    it('reviewSharedHandler should log data', () => {
      const consoleSpy = spyOn(console, 'log');
      handlers.reviewSharedHandler({ shared: true });
      expect(consoleSpy).toHaveBeenCalledWith('Review Shared:', { shared: true });
    });

    it('reviewUnsharedHandler should log data', () => {
      const consoleSpy = spyOn(console, 'log');
      handlers.reviewUnsharedHandler({ unshared: true });
      expect(consoleSpy).toHaveBeenCalledWith('Review Unshared:', { unshared: true });
    });
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should unsubscribe getIntegrationInfoSub on destroy', () => {
      component.ngOnInit();
      const spy = spyOn(component.getIntegrationInfoSub, 'unsubscribe');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalled();
    });

    it('should not throw when getIntegrationInfoSub is undefined', () => {
      component['getIntegrationInfoSub'] = undefined as any;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ─── @Input / @Output bindings ───────────────────────────────────────────────

  describe('@Input / @Output bindings', () => {
    it('should accept encounterId input', () => {
      component.encounterId = 99;
      expect(component.encounterId).toBe(99);
    });

    it('should accept reviewMode input', () => {
      component.reviewMode = 'New';
      expect(component.reviewMode).toBe('New');
    });

    it('should accept patientInfo input', () => {
      component.patientInfo = mockPatientInfo;
      expect(component.patientInfo).toEqual(mockPatientInfo);
    });

    it('should accept patientData input', () => {
      component.patientData = mockPatientData;
      expect(component.patientData).toEqual(mockPatientData);
    });

    it('reviewSaved should be an EventEmitter', () => {
      expect(component.reviewSaved).toBeDefined();
      expect(typeof component.reviewSaved.emit).toBe('function');
    });

    it('reviewOpened should be an EventEmitter', () => {
      expect(component.reviewOpened).toBeDefined();
      expect(typeof component.reviewOpened.emit).toBe('function');
    });
  });
});
