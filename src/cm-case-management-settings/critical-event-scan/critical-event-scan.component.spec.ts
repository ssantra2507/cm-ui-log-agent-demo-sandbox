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

    // Current source (AB#1748880) shows the API's "Scan complete - check e-mail" verbatim and rewords
    // every other answer into the "No critical events found." message.
    it('should show "Scan complete - check e-mail" as the API worded it', () => {
      const response = { ScanMessage: '  Scan Complete - Check E-mail ' } as HCMCriticalEventScan;
      hcmService.hCMCriticalEventScanSet.and.returnValue(of(response) as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultMessage).toBe(response.ScanMessage);
      expect(component.scanResultHeading).toBe('');
      expect(component.scanResultDetail).toBe(response.ScanMessage);
    });

    it('should reword any other ScanMessage into the no critical events message', () => {
      const response = {
        ScanMessage: 'Critical events found. Results have been sent to the configured System Manager email group.',
      } as HCMCriticalEventScan;
      hcmService.hCMCriticalEventScanSet.and.returnValue(of(response) as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultMessage).toBe(
        'No critical events found. Nothing found for the selected date range.'
      );
      expect(component.scanResultHeading).toBe('No critical events found.');
      expect(component.scanResultDetail).toBe('Nothing found for the selected date range.');
    });

    it('should show the no critical events message when ScanMessage is missing', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultMessage).toBe(
        'No critical events found. Nothing found for the selected date range.'
      );
    });

    it('should show the no critical events message when the response is null', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of(null) as never);
      setValidCriteria();

      component.runScan();

      expect(component.scanResultHeading).toBe('No critical events found.');
    });

    it('should send an empty LastScanDate when there is no current date time', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      setValidCriteria();
      component.currentDateTime = null;

      component.runScan();

      expect(hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0].LastScanDate).toBe('');
    });

    it('should send null for criteria values that are missing', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      component.theForm = {
        markAllAsTouched: jasmine.createSpy('markAllAsTouched'),
        markAsPristine: jasmine.createSpy('markAsPristine'),
        invalid: false,
        value: {},
      } as never;

      component.runScan();

      expect(hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ StartDate: null, StartTime: null, EndDate: null, EndTime: null })
      );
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
      // setValue does not mark the form dirty - only user input does - so stand in for the typing.
      component.theForm.markAsDirty();
      expect(component.theForm.dirty).toBeTrue();

      component.runScan();

      expect(component.theForm.dirty).toBeFalse();
    });
  });

  describe('state persistence', () => {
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

    it('should default missing stored values via assignDataFromStorage', () => {
      setValidCriteria();
      component.scanResultMessage = 'old';

      component.assignDataFromStorage({} as never);

      expect(component.theForm.value).toEqual({ StartDate: '', StartTime: null, EndDate: '', EndTime: null });
      expect(component.scanResultMessage).toBe('');
    });

    it('should snapshot null values when the form is empty', () => {
      expect(component.getDataToStore()).toEqual({
        StartDate: '',
        StartTime: null,
        EndDate: '',
        EndTime: null,
        scanResultMessage: '',
      });
    });

    it('should snapshot nulls when there is no form yet', () => {
      component.theForm = undefined;

      expect(component.getDataToStore()).toEqual({
        StartDate: null,
        StartTime: null,
        EndDate: null,
        EndTime: null,
        scanResultMessage: '',
      });
    });

    it('should do nothing when assignDataFromStorage is called with no state', () => {
      setValidCriteria();

      component.assignDataFromStorage(null);

      expect(component.theForm.get('StartDate').value).toBe('01/01/2026');
    });
  });

  describe('revalidateDateTimeRange', () => {
    it('should re-run validation on every date/time control', () => {
      const spies = ['StartDate', 'StartTime', 'EndDate', 'EndTime'].map((name) =>
        spyOn(component.theForm.get(name), 'updateValueAndValidity').and.callThrough()
      );

      component.revalidateDateTimeRange();

      spies.forEach((spy) => expect(spy).toHaveBeenCalledWith({ onlySelf: true }));
    });

    it('should skip controls that do not exist', () => {
      component.theForm.removeControl('EndTime');

      expect(() => component.revalidateDateTimeRange()).not.toThrow();
    });
  });

  describe('validation helpers', () => {
    it('should report no error for an untouched field before submit', () => {
      expect(component.hasError(component.theForm.get('StartDate'))).toBeFalsy();
    });

    it('should return a validation message using the default label', () => {
      component.submittedInvalid = true;
      component.theForm.get('StartDate').markAsTouched();

      expect(component.validationError(component.theForm.get('StartDate'))).toBe('Required');
    });
  });
});
