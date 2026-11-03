import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { WorklistService as ApiWorklistService } from 'projects/cm-midas-api';
import { ModifyPatientTrackingService } from './modify-patient-tracking.service';

describe('ModifyPatientTrackingService', () => {
  let service: ModifyPatientTrackingService;
  let apiSpy: jasmine.SpyObj<ApiWorklistService>;

  beforeEach(() => {
    apiSpy = jasmine.createSpyObj('ApiWorklistService', [
      'getModifyPatientTracking',
      'modifyPatientTrackingAddPatient',
      'modifyPatientTrackingRemovePatient',
      'setModifyPatientTracking',
      'modifyPatientTrackingCancel',
    ]);

    TestBed.configureTestingModule({
      providers: [ModifyPatientTrackingService, { provide: ApiWorklistService, useValue: apiSpy }],
    });

    service = TestBed.inject(ModifyPatientTrackingService);
  });

  it('should create', () => {
    expect(service).toBeTruthy();
  });

  describe('load', () => {
    // Verifies load() delegates to the generated client's getModifyPatientTracking with the rule OID.
    it('should call getModifyPatientTracking with the rule OID', () => {
      const response = { LockID: 5, Patients: [] };
      apiSpy.getModifyPatientTracking.and.returnValue(of(response as any));

      let result;
      service.load(123).subscribe((res) => (result = res));

      expect(apiSpy.getModifyPatientTracking).toHaveBeenCalledWith(123);
      expect(result).toBe(response);
    });

    // Boundary: a 0 rule OID is still passed through untouched.
    it('should pass through a 0 rule OID', () => {
      apiSpy.getModifyPatientTracking.and.returnValue(of({} as any));
      service.load(0).subscribe();
      expect(apiSpy.getModifyPatientTracking).toHaveBeenCalledWith(0);
    });
  });

  describe('addPatient', () => {
    // Verifies addPatient() delegates to modifyPatientTrackingAddPatient with the patient OID.
    it('should call modifyPatientTrackingAddPatient with the patient OID', () => {
      const response = { Patients: [{ PatientOID: 7, Name: 'Doe, Jane' }] };
      apiSpy.modifyPatientTrackingAddPatient.and.returnValue(of(response as any));

      let result;
      service.addPatient(7).subscribe((res) => (result = res));

      expect(apiSpy.modifyPatientTrackingAddPatient).toHaveBeenCalledWith(7);
      expect(result).toBe(response);
    });

    // Verifies the AlreadyOnList rejection shape is returned untouched for the caller to inspect.
    it('should return the AlreadyOnList rejection response untouched', () => {
      const response = { AlreadyOnList: 'This patient is already on the list.' };
      apiSpy.modifyPatientTrackingAddPatient.and.returnValue(of(response as any));

      let result;
      service.addPatient(7).subscribe((res) => (result = res));

      expect(result).toEqual(response);
    });
  });

  describe('removePatient', () => {
    // Verifies removePatient() delegates to modifyPatientTrackingRemovePatient with the patient OID.
    it('should call modifyPatientTrackingRemovePatient with the patient OID', () => {
      apiSpy.modifyPatientTrackingRemovePatient.and.returnValue(of('') as any);

      let result;
      service.removePatient(9).subscribe((res) => (result = res));

      expect(apiSpy.modifyPatientTrackingRemovePatient).toHaveBeenCalledWith(9);
      expect(result).toBe('');
    });
  });

  describe('save', () => {
    // Verifies save() delegates to setModifyPatientTracking with both the rule OID and the lock ID.
    it('should call setModifyPatientTracking with the rule OID and lock ID', () => {
      apiSpy.setModifyPatientTracking.and.returnValue(of('') as any);

      let result;
      service.save(55, 999).subscribe((res) => (result = res));

      expect(apiSpy.setModifyPatientTracking).toHaveBeenCalledWith(55, 999);
      expect(result).toBe('');
    });

    // Boundary: a 0 lock ID (save against no lock) is passed through untouched.
    it('should pass through a 0 lock ID', () => {
      apiSpy.setModifyPatientTracking.and.returnValue(of('') as any);
      service.save(55, 0).subscribe();
      expect(apiSpy.setModifyPatientTracking).toHaveBeenCalledWith(55, 0);
    });

    // Verifies a non-empty server refusal string is surfaced to the caller untouched.
    it('should return a non-empty server refusal string untouched', () => {
      apiSpy.setModifyPatientTracking.and.returnValue(of('Unable to save: rule is locked.') as any);

      let result;
      service.save(55, 999).subscribe((res) => (result = res));

      expect(result).toBe('Unable to save: rule is locked.');
    });
  });

  describe('cancel', () => {
    // Verifies cancel() delegates to modifyPatientTrackingCancel with no arguments.
    it('should call modifyPatientTrackingCancel', () => {
      apiSpy.modifyPatientTrackingCancel.and.returnValue(of('') as any);

      let result;
      service.cancel().subscribe((res) => (result = res));

      expect(apiSpy.modifyPatientTrackingCancel).toHaveBeenCalledWith();
      expect(result).toBe('');
    });
  });
});
