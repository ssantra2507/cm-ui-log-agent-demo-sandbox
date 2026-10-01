import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Focus, FocusService as ApiFocusService, MidasFunctions } from 'projects/cm-midas-api';

import { LockingService } from '../core/locking.service';

import { MedicalRecordsService } from './medical-records.service';

describe('MedicalRecordsService', () => {
  let service: MedicalRecordsService;
  let apiFocusServiceSpy: jasmine.SpyObj<ApiFocusService>;
  let lockingServiceSpy: jasmine.SpyObj<LockingService>;

  beforeEach(() => {
    apiFocusServiceSpy = jasmine.createSpyObj('ApiFocusService', [
      'focusGet',
      'focusSet',
      'focusFieldValidate',
      'focusIDAutoAssign',
      'duplicateIDCheck',
      'focusQualifyingCriteria',
    ]);
    lockingServiceSpy = jasmine.createSpyObj('LockingService', ['removeLock']);

    TestBed.configureTestingModule({
      providers: [
        MedicalRecordsService,
        { provide: ApiFocusService, useValue: apiFocusServiceSpy },
        { provide: LockingService, useValue: lockingServiceSpy },
      ],
    });

    service = TestBed.inject(MedicalRecordsService);
  });

  it('should create', () => {
    expect(service).toBeTruthy();
  });

  describe('getMedicalRecords', () => {
    it('should pass inquiryMode = true when the function code is MRI', () => {
      apiFocusServiceSpy.focusGet.and.returnValue(of({} as any));

      service.getMedicalRecords(1, 2, 3, 4, MidasFunctions.MRI).subscribe();

      expect(apiFocusServiceSpy.focusGet).toHaveBeenCalledWith(1, 2, 3, 4, true);
    });

    it('should pass inquiryMode = false for every other function code', () => {
      apiFocusServiceSpy.focusGet.and.returnValue(of({} as any));

      service.getMedicalRecords(1, 2, 3, 4, MidasFunctions.MRE).subscribe();

      expect(apiFocusServiceSpy.focusGet).toHaveBeenCalledWith(1, 2, 3, 4, false);
    });
  });

  describe('saveMedicalRecords', () => {
    it('should pin MRQA true, CMASMT false and CMOID 0 — never caller options', () => {
      apiFocusServiceSpy.focusSet.and.returnValue(of({} as any));
      const data = { FocusOID: 55 } as Focus;

      service.saveMedicalRecords(data).subscribe();

      expect(apiFocusServiceSpy.focusSet).toHaveBeenCalledWith({
        Focus: data,
        MRQA: true,
        CMASMT: false,
        CMOID: 0,
        SaveOnly: 1,
      });
    });

    it('should default SaveOnly to 1 (keep the lock) when the caller omits it', () => {
      apiFocusServiceSpy.focusSet.and.returnValue(of({} as any));
      const data = { FocusOID: 55 } as Focus;

      service.saveMedicalRecords(data).subscribe();

      expect(apiFocusServiceSpy.focusSet).toHaveBeenCalledWith(jasmine.objectContaining({ SaveOnly: 1 }));
    });

    it('should pass SaveOnly = 1 for a plain Save', () => {
      apiFocusServiceSpy.focusSet.and.returnValue(of({} as any));
      const data = { FocusOID: 55 } as Focus;

      service.saveMedicalRecords(data, 1).subscribe();

      expect(apiFocusServiceSpy.focusSet).toHaveBeenCalledWith(jasmine.objectContaining({ SaveOnly: 1 }));
    });

    it('should pass SaveOnly = 0 for Save & close', () => {
      apiFocusServiceSpy.focusSet.and.returnValue(of({} as any));
      const data = { FocusOID: 55 } as Focus;

      service.saveMedicalRecords(data, 0).subscribe();

      expect(apiFocusServiceSpy.focusSet).toHaveBeenCalledWith(jasmine.objectContaining({ SaveOnly: 0 }));
    });
  });

  describe('validateField', () => {
    it('should truncate a fractional fieldID to an integer', () => {
      apiFocusServiceSpy.focusFieldValidate.and.returnValue(of({} as any));

      service.validateField(900, 12.7, 'typed').subscribe();

      expect(apiFocusServiceSpy.focusFieldValidate).toHaveBeenCalledWith(900, 12, 'typed');
    });
  });

  describe('autoAssignFocusID', () => {
    it('should delegate to the API with the given date', () => {
      apiFocusServiceSpy.focusIDAutoAssign.and.returnValue(of('MRQ100' as any));

      service.autoAssignFocusID('09/01/2026').subscribe();

      expect(apiFocusServiceSpy.focusIDAutoAssign).toHaveBeenCalledWith('09/01/2026');
    });
  });

  describe('checkForDuplicateFocusID', () => {
    it('should pass focusID, formOID and episodeOID by their own names, not swapped (deliberate legacy divergence)', () => {
      apiFocusServiceSpy.duplicateIDCheck.and.returnValue(of(false as any));

      service.checkForDuplicateFocusID('ABC123', 55, 77).subscribe();

      expect(apiFocusServiceSpy.duplicateIDCheck).toHaveBeenCalledWith(55, 77, 'ABC123');
    });
  });

  describe('getQualifyingCriteria', () => {
    it('should delegate to the API with the definition OID', () => {
      apiFocusServiceSpy.focusQualifyingCriteria.and.returnValue(of('Adults only' as any));

      service.getQualifyingCriteria(55).subscribe();

      expect(apiFocusServiceSpy.focusQualifyingCriteria).toHaveBeenCalledWith(55);
    });
  });

  describe('removeLock', () => {
    it('should release a real lock', () => {
      service.removeLock(1234);

      expect(lockingServiceSpy.removeLock).toHaveBeenCalledWith(1234);
    });

    it('should no-op for a falsy lock ID', () => {
      service.removeLock(0);

      expect(lockingServiceSpy.removeLock).not.toHaveBeenCalled();
    });
  });
});
