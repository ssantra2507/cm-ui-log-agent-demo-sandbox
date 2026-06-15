import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';

import { RegistrationService } from './registration.service';
import {
  RegistrationService as ApiRegistrationService,
  EncounterEncounterIDNumbers,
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
