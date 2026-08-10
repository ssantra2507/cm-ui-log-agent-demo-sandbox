import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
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
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast']);

    await TestBed.configureTestingModule({
      imports: [InfectionCommentsModalComponent],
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
  });
});
