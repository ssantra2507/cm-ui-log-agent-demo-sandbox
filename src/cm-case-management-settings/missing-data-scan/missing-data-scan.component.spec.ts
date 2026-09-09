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

      expect(component.getDataToStore()).toEqual({ numberOfDays: 7 });
    });

    it('should default numberOfDays to null in getDataToStore when unset', () => {
      expect(component.getDataToStore()).toEqual({ numberOfDays: null });
    });

    it('should restore the form value via assignDataFromStorage', () => {
      component.assignDataFromStorage({ numberOfDays: 42 });

      expect(component.theForm.get('numberOfDays').value).toBe(42);
    });

    it('should do nothing when assignDataFromStorage is called with no state', () => {
      component.theForm.get('numberOfDays').setValue(9);

      component.assignDataFromStorage(null);

      expect(component.theForm.get('numberOfDays').value).toBe(9);
    });
  });

  describe('runScan', () => {
    it('should not call the scan service when the form is invalid', () => {
      expect(component.runScan()).toBeNull();
      expect(hcmService.hCMMissingDataScanSet).not.toHaveBeenCalled();
      expect(component.theForm.get('numberOfDays').touched).toBeTrue();
    });

    it('should post the entered days and report the returned scan message', () => {
      hcmService.hCMMissingDataScanSet.and.returnValue(
        of({ ScanMessage: 'Scan complete - check e-mail' } as HCMMissingDataScan) as never
      );
      component.theForm.get('numberOfDays').setValue(30);
      component.theForm.markAsDirty();

      component.runScan();

      expect(hcmService.hCMMissingDataScanSet).toHaveBeenCalledWith({ DaysBack: 30 });
      expect(toastService.genericToast).toHaveBeenCalledWith('Scan Complete', 'Scan complete - check e-mail', 'success');
      expect(component.isScanning).toBeFalse();
      expect(component.theForm.dirty).toBeFalse();
    });

    it('should fall back to the generic success toast when no scan message is returned', () => {
      hcmService.hCMMissingDataScanSet.and.returnValue(of({} as HCMMissingDataScan) as never);
      component.theForm.get('numberOfDays').setValue(1);

      component.runScan();

      expect(toastService.successToast).toHaveBeenCalled();
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('should surface a failed scan and stop the scanning state', () => {
      hcmService.hCMMissingDataScanSet.and.returnValue(throwError(() => new Error('boom')) as never);
      component.theForm.get('numberOfDays').setValue(5);

      component.runScan();

      expect(toastService.ErrorToast).toHaveBeenCalledWith('Scan failed', 'boom');
      expect(component.isScanning).toBeFalse();
    });
  });
});
