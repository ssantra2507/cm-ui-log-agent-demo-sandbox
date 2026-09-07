import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { of, Subject } from 'rxjs';
import { HCMCriticalEventScan, HCMService } from 'projects/cm-midas-api';
import { CriticalEventScanComponent } from './critical-event-scan.component';

describe('CriticalEventScanComponent', () => {
  let component: CriticalEventScanComponent;
  let fixture: ComponentFixture<CriticalEventScanComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;

  /** fill every scan criteria control so the form passes the required validators */
  const setValidCriteria = (): void =>
    component.theForm.setValue({
      StartDate: '01/01/2026',
      StartTime: '08:00 AM',
      EndDate: '01/31/2026',
      EndTime: '05:00 PM',
    });

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMCriticalEventScanSet']);

    await TestBed.configureTestingModule({
      imports: [CriticalEventScanComponent, ReactiveFormsModule],
      providers: [{ provide: HCMService, useValue: hcmService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(CriticalEventScanComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CriticalEventScanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm with scan criteria controls', () => {
    expect(component.theForm).toBeDefined();
    expect(component.theForm.get('StartDate')).toBeTruthy();
    expect(component.theForm.get('StartTime')).toBeTruthy();
    expect(component.theForm.get('EndDate')).toBeTruthy();
    expect(component.theForm.get('EndTime')).toBeTruthy();
  });

  it('should require all four date and time controls', () => {
    expect(component.theForm.get('StartDate').hasError('required')).toBeTrue();
    expect(component.theForm.get('StartTime').hasError('required')).toBeTrue();
    expect(component.theForm.get('EndDate').hasError('required')).toBeTrue();
    expect(component.theForm.get('EndTime').hasError('required')).toBeTrue();
  });

  describe('runScan', () => {
    it('should call hCMCriticalEventScanSet with the form values', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      setValidCriteria();

      component.runScan();

      const payload = hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0];
      expect(payload.StartDate).toBe('01/01/2026');
      expect(payload.StartTime).toBe('08:00 AM');
      expect(payload.EndDate).toBe('01/31/2026');
      expect(payload.EndTime).toBe('05:00 PM');
    });

    it('should format LastScanDate as MM/dd/yyyy hh:mm a', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      setValidCriteria();
      component.currentDateTime = new Date(2026, 0, 15, 14, 30);

      component.runScan();

      const payload = hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0];
      expect(payload.LastScanDate).toBe('01/15/2026 02:30 PM');
    });

    it('should not call the scan service when the form is incomplete', () => {
      component.runScan();

      expect(hcmService.hCMCriticalEventScanSet).not.toHaveBeenCalled();
    });

    it('should flag submittedInvalid and touch the controls when the form is incomplete', () => {
      component.runScan();

      expect(component.submittedInvalid).toBeTrue();
      expect(component.theForm.get('StartDate').touched).toBeTrue();
      expect(component.hasError(component.theForm.get('StartDate'))).toBeTrue();
      expect(component.validationError(component.theForm.get('StartDate'), 'Start Date')).toBe(
        'Start Date is required'
      );
    });

    it('should clear submittedInvalid once the form is complete', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      component.runScan();
      setValidCriteria();

      component.runScan();

      expect(component.submittedInvalid).toBeFalse();
      expect(component.hasError(component.theForm.get('StartDate'))).toBeFalse();
    });

    it('should set scanResultMessage from the response ScanMessage', () => {
      const response = {
        ScanMessage: 'Critical events found. Results have been sent to the configured System Manager email group.',
      } as HCMCriticalEventScan;
      hcmService.hCMCriticalEventScanSet.and.returnValue(of(response) as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultMessage).toBe(response.ScanMessage);
    });

    it('should default scanResultMessage to empty string when ScanMessage is missing', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultMessage).toBe('');
    });

    it('should not set scanResultMessage before the scan completes', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(new Subject<HCMCriticalEventScan>().asObservable() as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultMessage).toBe('');
    });

    it('should not set scanResultMessage after the component is destroyed', () => {
      const subject = new Subject<HCMCriticalEventScan>();
      hcmService.hCMCriticalEventScanSet.and.returnValue(subject.asObservable() as never);
      setValidCriteria();

      component.runScan();
      fixture.destroy();
      subject.next({ ScanMessage: 'late' } as HCMCriticalEventScan);

      expect(component.scanResultMessage).toBe('');
    });

    it('should mark the form pristine once the scan completes', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      setValidCriteria();
      expect(component.theForm.dirty).toBeTrue();

      component.runScan();

      expect(component.theForm.dirty).toBeFalse();
    });
  });

  describe('state persistence', () => {
    it('should report isDirty as false before any edit', () => {
      expect(component.isDirty).toBeFalse();
    });

    it('should report isDirty as true once the form is edited', () => {
      setValidCriteria();

      expect(component.isDirty).toBeTrue();
    });

    it('should snapshot the form values and scan result via getDataToStore', () => {
      setValidCriteria();
      component.scanResultMessage = 'Critical events found.';

      expect(component.getDataToStore()).toEqual({
        StartDate: '01/01/2026',
        StartTime: '08:00 AM',
        EndDate: '01/31/2026',
        EndTime: '05:00 PM',
        scanResultMessage: 'Critical events found.',
      });
    });

    it('should restore the form values and scan result via assignDataFromStorage', () => {
      component.assignDataFromStorage({
        StartDate: '02/01/2026',
        StartTime: '09:00 AM',
        EndDate: '02/28/2026',
        EndTime: '06:00 PM',
        scanResultMessage: 'Restored message',
      });

      expect(component.theForm.value).toEqual({
        StartDate: '02/01/2026',
        StartTime: '09:00 AM',
        EndDate: '02/28/2026',
        EndTime: '06:00 PM',
      });
      expect(component.scanResultMessage).toBe('Restored message');
    });

    it('should do nothing when assignDataFromStorage is called with no state', () => {
      setValidCriteria();

      component.assignDataFromStorage(null);

      expect(component.theForm.get('StartDate').value).toBe('01/01/2026');
    });
  });
});
