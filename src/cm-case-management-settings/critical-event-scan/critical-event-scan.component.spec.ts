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

  describe('save', () => {
    it('should call hCMCriticalEventScanSet with the form values', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      component.theForm.setValue({
        StartDate: '01/01/2026',
        StartTime: '08:00 AM',
        EndDate: '01/31/2026',
        EndTime: '05:00 PM',
      });

      component.save();

      const payload = hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0];
      expect(payload.StartDate).toBe('01/01/2026');
      expect(payload.StartTime).toBe('08:00 AM');
      expect(payload.EndDate).toBe('01/31/2026');
      expect(payload.EndTime).toBe('05:00 PM');
    });

    it('should format LastScanDate as MM/dd/yyyy hh:mm a', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);
      component.currentDateTime = new Date(2026, 0, 15, 14, 30);

      component.save();

      const payload = hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0];
      expect(payload.LastScanDate).toBe('01/15/2026 02:30 PM');
    });

    it('should default null form values to null in the payload', () => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);

      component.save();

      const payload = hcmService.hCMCriticalEventScanSet.calls.mostRecent().args[0];
      expect(payload.StartDate).toBeNull();
      expect(payload.StartTime).toBeNull();
      expect(payload.EndDate).toBeNull();
      expect(payload.EndTime).toBeNull();
    });

    it('should return the observable from hCMCriticalEventScanSet', (done) => {
      const response = { ScanMessage: 'ok' } as HCMCriticalEventScan;
      hcmService.hCMCriticalEventScanSet.and.returnValue(of(response) as never);

      component.save().subscribe((result) => {
        expect(result).toBe(response);
        done();
      });
    });

    it('should set scanResultMessage from the response ScanMessage', (done) => {
      const response = {
        ScanMessage: 'Critical events found. Results have been sent to the configured System Manager email group.',
      } as HCMCriticalEventScan;
      hcmService.hCMCriticalEventScanSet.and.returnValue(of(response) as never);

      component.save().subscribe(() => {
        expect(component.scanResultMessage).toBe(response.ScanMessage);
        done();
      });
    });

    it('should default scanResultMessage to empty string when ScanMessage is missing', (done) => {
      hcmService.hCMCriticalEventScanSet.and.returnValue(of({} as HCMCriticalEventScan) as never);

      component.save().subscribe(() => {
        expect(component.scanResultMessage).toBe('');
        done();
      });
    });

    it('should not set scanResultMessage before save completes', () => {
      expect(component.scanResultMessage).toBe('');
    });

    it('should complete the returned observable when the component is destroyed', () => {
      const subject = new Subject<HCMCriticalEventScan>();
      hcmService.hCMCriticalEventScanSet.and.returnValue(subject.asObservable() as never);
      let completed = false;

      component.save().subscribe({ complete: () => (completed = true) });
      fixture.destroy();

      expect(completed).toBeTrue();
    });

    it('should not set scanResultMessage after the component is destroyed', () => {
      const subject = new Subject<HCMCriticalEventScan>();
      hcmService.hCMCriticalEventScanSet.and.returnValue(subject.asObservable() as never);

      component.save().subscribe();
      fixture.destroy();
      subject.next({ ScanMessage: 'late' } as HCMCriticalEventScan);

      expect(component.scanResultMessage).toBe('');
    });
  });
});
