import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { HCMMissingDataScan, HCMService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MissingDataScanComponent } from './missing-data-scan.component';

describe('MissingDataScanComponent', () => {
  let component: MissingDataScanComponent;
  let fixture: ComponentFixture<MissingDataScanComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMMissingDataScanSet']);
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'genericToast',
      'ErrorToast',
      'successToast',
    ]);

    await TestBed.configureTestingModule({
      imports: [MissingDataScanComponent, ReactiveFormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: ToastNotificationService, useValue: toastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(MissingDataScanComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(MissingDataScanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm with numberOfDays control', () => {
    expect(component.theForm).toBeDefined();
    expect(component.theForm.get('numberOfDays')).toBeTruthy();
  });

  describe('state persistence', () => {
    it('should snapshot the current form value via getDataToStore', () => {
      component.theForm.get('numberOfDays').setValue(7);

      expect(component.getDataToStore()).toEqual({ numberOfDays: 7, scanResultMessage: '' });
    });

    it('should default numberOfDays to null in getDataToStore when unset', () => {
      expect(component.getDataToStore()).toEqual({ numberOfDays: null, scanResultMessage: '' });
    });

    it('should snapshot the scan result so it survives a pill switch', () => {
      component.scanResultMessage = 'Scan complete - check e-mail';

      expect(component.getDataToStore().scanResultMessage).toBe('Scan complete - check e-mail');
    });

    it('should restore the form value via assignDataFromStorage', () => {
      component.assignDataFromStorage({ numberOfDays: 42, scanResultMessage: '' });

      expect(component.theForm.get('numberOfDays').value).toBe(42);
    });

    it('should restore the scan result via assignDataFromStorage', () => {
      component.assignDataFromStorage({ numberOfDays: 42, scanResultMessage: 'Scan complete - check e-mail' });

      expect(component.scanResultMessage).toBe('Scan complete - check e-mail');
    });

    it('should do nothing when assignDataFromStorage is called with no state', () => {
      component.theForm.get('numberOfDays').setValue(9);

      component.assignDataFromStorage(null);

      expect(component.theForm.get('numberOfDays').value).toBe(9);
    });
  });

  describe('runScan', () => {
    /** Runs a scan for a valid number of days against the given API answer. */
    const scanWith = (response: HCMMissingDataScan): void => {
      hcmService.hCMMissingDataScanSet.and.returnValue(of(response) as never);
      component.theForm.get('numberOfDays').setValue(30);
      component.theForm.markAsDirty();

      component.runScan();
    };

    it('should not call the scan service when the form is invalid', () => {
      component.runScan();

      expect(hcmService.hCMMissingDataScanSet).not.toHaveBeenCalled();
      expect(component.theForm.get('numberOfDays').touched).toBeTrue();
    });

    it('should post the entered days', () => {
      scanWith({ ScanMessage: 'Scan complete - check e-mail' });

      expect(hcmService.hCMMissingDataScanSet).toHaveBeenCalledWith({ DaysBack: 30 });
      expect(component.isScanning).toBeFalse();
      expect(component.theForm.dirty).toBeFalse();
    });

    it('should report the scan result on the page rather than in a toast', () => {
      scanWith({ ScanMessage: 'Scan complete - check e-mail' });

      expect(component.scanResultMessage).toBe('Scan complete - check e-mail');
      expect(component.scanResultHeading).toBe('');
      expect(component.scanResultDetail).toBe('Scan complete - check e-mail');
      expect(toastService.genericToast).not.toHaveBeenCalled();
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('should reword "no data found" into a message that says nothing was found', () => {
      scanWith({ ScanMessage: 'Scan complete - no data found' });

      expect(component.scanResultMessage).toBe('No missing data found. Nothing found for the specified number of days.');
      expect(component.scanResultHeading).toBe('No missing data found.');
      expect(component.scanResultDetail).toBe('Nothing found for the specified number of days.');
    });

    it('should match the "no data found" message whatever its casing and spacing', () => {
      scanWith({ ScanMessage: '  SCAN COMPLETE - NO DATA FOUND  ' });

      expect(component.scanResultHeading).toBe('No missing data found.');
    });

    it('should show nothing when the API returns no scan message', () => {
      scanWith({});

      expect(component.scanResultMessage).toBe('');
    });

    it('should clear the previous result before the next scan reports', () => {
      scanWith({ ScanMessage: 'Scan complete - check e-mail' });
      hcmService.hCMMissingDataScanSet.and.returnValue(throwError(() => new Error('boom')) as never);

      component.runScan();

      expect(component.scanResultMessage).toBe('');
    });

    it('should surface a failed scan and stop the scanning state', () => {
      hcmService.hCMMissingDataScanSet.and.returnValue(throwError(() => new Error('boom')) as never);
      component.theForm.get('numberOfDays').setValue(5);

      component.runScan();

      expect(toastService.ErrorToast).toHaveBeenCalledWith('Scan failed', 'boom');
      expect(component.isScanning).toBeFalse();
    });
  });

  describe('branch edge cases', () => {
    it('should snapshot null days when there is no form yet', () => {
      component.theForm = undefined;

      expect(component.getDataToStore()).toEqual({ numberOfDays: null, scanResultMessage: '' });
    });

    it('should default missing stored values via assignDataFromStorage', () => {
      component.theForm.get('numberOfDays').setValue(9);
      component.scanResultMessage = 'old';

      component.assignDataFromStorage({} as never);

      expect(component.theForm.get('numberOfDays').value).toBeNull();
      expect(component.scanResultMessage).toBe('');
    });

    it('should show nothing when the API response is null', () => {
      hcmService.hCMMissingDataScanSet.and.returnValue(of(null) as never);
      component.theForm.get('numberOfDays').setValue(4);

      component.runScan();

      expect(component.scanResultMessage).toBe('');
      expect(component.isScanning).toBeFalse();
    });

    it('should use a generic error message when the error has no message', () => {
      hcmService.hCMMissingDataScanSet.and.returnValue(throwError(() => null) as never);
      component.theForm.get('numberOfDays').setValue(4);

      component.runScan();

      expect(toastService.ErrorToast).toHaveBeenCalledWith('Scan failed', 'An error occurred');
    });
  });
});
