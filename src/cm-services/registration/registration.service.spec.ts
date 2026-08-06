import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';

import { RegistrationService } from './registration.service';
import {
  RegistrationService as ApiRegistrationService,
  EncounterEncounterIDNumbers,
  MedicalHistory,
  MedicalHistoryExtendedScreenTuple,
  Patient,
  PatientExtendedScreenTuple,
  PatientPatientIDNumbers,
  UIUXPatRegIDTypes,
  UserFormForm,
} from 'projects/cm-midas-api';

describe('RegistrationService', () => {
  let service: RegistrationService;
  let apiRegistrationService: ApiRegistrationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiRegistrationService],
    });
    service = TestBed.inject(RegistrationService);
    apiRegistrationService = TestBed.inject(ApiRegistrationService);
  });

  it('should be created and inject ApiRegistrationService', () => {
    expect(service).toBeTruthy();
    expect(service['apiRegistrationService']).toBeTruthy();
  });

  describe('getPatientRegistration', () => {
    it('should call apiRegistrationService with isRegi=true when functionCode is REGI', () => {
      const mockResponse: PatientExtendedScreenTuple = {} as any;
      const spy = spyOn(apiRegistrationService, 'getPatientRegistration').and.returnValue(of(mockResponse) as any);

      service.getPatientRegistration(123, 'REGI').subscribe((result) => {
        expect(result).toEqual(mockResponse);
      });

      expect(spy).toHaveBeenCalledWith(123, true);
    });

    it('should call apiRegistrationService with isRegi=false when functionCode is not REGI', () => {
      const spy = spyOn(apiRegistrationService, 'getPatientRegistration').and.returnValue(of({}) as any);

      service.getPatientRegistration(456, 'CASE' as any).subscribe();

      expect(spy).toHaveBeenCalledWith(456, false);
    });
  });

  describe('savePatientRegistration', () => {
    it('should call apiRegistrationService.savePatientRegistration with correct payload', () => {
      const patient: Patient = { PatientOID: 1 } as any;
      const extScreenData: UserFormForm = { FormOID: 10 } as any;
      const saveOnly = 1;
      const spy = spyOn(apiRegistrationService, 'savePatientRegistration').and.returnValue(of(100) as any);

      service.savePatientRegistration(patient, extScreenData, saveOnly).subscribe((result) => {
        expect(result).toBe(100);
      });

      expect(spy).toHaveBeenCalledWith({
        Data: patient,
        ExtScreenData: extScreenData,
        SaveOnly: saveOnly,
      });
    });
  });

  describe('getMedicalHistory', () => {
    // PMHI passes inquiryMode=true, mirroring the REGI branch on getPatientRegistration
    it('should call apiRegistrationService.getMedicalHistory with inquiryMode=true when functionCode is PMHI', () => {
      const mockResponse: MedicalHistoryExtendedScreenTuple = {} as any;
      const spy = spyOn(apiRegistrationService, 'getMedicalHistory').and.returnValue(of(mockResponse) as any);

      service.getMedicalHistory(123, 'PMHI' as any).subscribe((result) => {
        expect(result).toEqual(mockResponse);
      });

      expect(spy).toHaveBeenCalledWith(123, true);
    });

    // PMHE (entry) passes inquiryMode=false
    it('should call apiRegistrationService.getMedicalHistory with inquiryMode=false when functionCode is PMHE', () => {
      const spy = spyOn(apiRegistrationService, 'getMedicalHistory').and.returnValue(of({}) as any);

      service.getMedicalHistory(456, 'PMHE' as any).subscribe();

      expect(spy).toHaveBeenCalledWith(456, false);
    });
  });

  describe('saveMedicalHistory', () => {
    // saveOnly=1 means the user pressed Save (stay on the screen)
    it('should call apiRegistrationService.saveMedicalHistory with correct payload for Save', () => {
      const medicalHistory: MedicalHistory = { OID: 1, PatientOID: 1 } as any;
      const extScreenData: UserFormForm = { FormOID: 10 } as any;
      const saveOnly = 1;
      const spy = spyOn(apiRegistrationService, 'saveMedicalHistory').and.returnValue(of(1) as any);

      service.saveMedicalHistory(medicalHistory, extScreenData, saveOnly).subscribe((result) => {
        expect(result).toBe(1);
      });

      expect(spy).toHaveBeenCalledWith({
        Data: medicalHistory,
        ExtScreenData: extScreenData,
        SaveOnly: saveOnly,
      });
    });

    // saveOnly=null means the user pressed Save & close (redirect after save)
    it('should call apiRegistrationService.saveMedicalHistory with saveOnly=null for Save & close', () => {
      const medicalHistory: MedicalHistory = { OID: 1, PatientOID: 1 } as any;
      const extScreenData: UserFormForm = {} as any;
      const spy = spyOn(apiRegistrationService, 'saveMedicalHistory').and.returnValue(of(1) as any);

      service.saveMedicalHistory(medicalHistory, extScreenData, null).subscribe();

      expect(spy).toHaveBeenCalledWith({
        Data: medicalHistory,
        ExtScreenData: extScreenData,
        SaveOnly: null,
      });
    });

    // a negative return means the save failed - the service passes the raw number through unchanged
    it('should pass through a negative save result unchanged', () => {
      const medicalHistory: MedicalHistory = {} as any;
      spyOn(apiRegistrationService, 'saveMedicalHistory').and.returnValue(of(-1) as any);

      service.saveMedicalHistory(medicalHistory, {} as any, 1).subscribe((result) => {
        expect(result).toBe(-1);
      });
    });
  });

  describe('duplicateUniversalIDCheck', () => {
    it('should call apiRegistrationService.duplicateUIDCheck with correct params', () => {
      const spy = spyOn(apiRegistrationService, 'duplicateUIDCheck').and.returnValue(of('duplicate') as any);

      service.duplicateUniversalIDCheck(1, 'UNV123').subscribe((result) => {
        expect(result).toBe('duplicate');
      });

      expect(spy).toHaveBeenCalledWith(1, 'UNV123');
    });
  });

  describe('getIDTypes', () => {
    it('should call apiRegistrationService.getIdTypes and return result', () => {
      const mockTypes: UIUXPatRegIDTypes = { PatientIDTypes: [] } as any;
      const spy = spyOn(apiRegistrationService, 'getIdTypes').and.returnValue(of(mockTypes) as any);

      service.getIDTypes().subscribe((result) => {
        expect(result).toEqual(mockTypes);
      });

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('getIdValidation', () => {
    it('should call apiRegistrationService.validateIDs with id array and return validation results', () => {
      const idArray: EncounterEncounterIDNumbers[] = [
        { PatientIDNumber: '123', PatientIDType: { OID: 2, Name: 'MRN', Code: 'MRN' } } as any,
      ];
      const mockValidation: PatientPatientIDNumbers[] = [{ PatientIDNumber: '123' } as any];
      const spy = spyOn(apiRegistrationService, 'validateIDs').and.returnValue(of(mockValidation) as any);

      service.getIdValidation(idArray).subscribe((result) => {
        expect(result).toEqual(mockValidation);
        expect(result.length).toBe(1);
      });

      expect(spy).toHaveBeenCalledWith(idArray);
    });
  });
});
