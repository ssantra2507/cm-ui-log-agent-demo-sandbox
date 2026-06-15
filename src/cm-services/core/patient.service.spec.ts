import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { PatientService as ApiPatientService, PatLUParams } from 'projects/cm-midas-api';
import { Patient } from 'src/cm-model/public-api';
import { PatientService } from 'src/cm-services/public-api';
import { AuthenticationService } from './authentication.service';
import { LocalStorageService } from './local-storage.service';
import { CommonPropertiesService } from './common-properties.service';

// ─── fixtures ─────────────────────────────────────────────────────────────────

const patientWithEncounter: Patient = { Info: { EncounterOID: 1 }, PrivacyProfileInfo: {} };
const patientNoEncounter: Patient  = { Info: { EncounterOID: 0 }, PrivacyProfileInfo: {} };

// ─── describe ─────────────────────────────────────────────────────────────────

describe('PatientService', () => {
  let service: PatientService;
  let apiPatientSpy: jasmine.SpyObj<ApiPatientService>;
  let logoutSubject: Subject<void>;
  let mockAuth: any;
  let mockCommonProps: any;

  beforeEach(() => {
    logoutSubject = new Subject<void>();

    apiPatientSpy = jasmine.createSpyObj<ApiPatientService>('ApiPatientService', [
      'getPatientDemographics',
      'getPatientInfoByParams',
      'functionLookup',
      'getPatientByName',
      'getPatientById',
      'next',
      'previous',
      'recent',
      'clearRecentPatients',
      'explore',
      'details',
    ]);

    // Safe default returns
    (Object.keys(apiPatientSpy) as (keyof typeof apiPatientSpy)[]).forEach((k) => {
      if (typeof (apiPatientSpy as any)[k]?.and === 'object') {
        (apiPatientSpy as any)[k].and.returnValue(of(null));
      }
    });

    mockAuth = {
      logoutEvent: logoutSubject.asObservable(),
    };

    mockCommonProps = {
      getExpandHeader: jasmine.createSpy('getExpandHeader').and.returnValue(true),
      setExpandHeader: jasmine.createSpy('setExpandHeader'),
    };

    TestBed.configureTestingModule({
      providers: [
        PatientService,
        { provide: ApiPatientService,      useValue: apiPatientSpy   },
        { provide: AuthenticationService,  useValue: mockAuth        },
        { provide: LocalStorageService,    useValue: {}              },
        { provide: CommonPropertiesService, useValue: mockCommonProps },
      ],
    });

    service = TestBed.inject(PatientService);
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
    it('isPatientSelected defaults to false', () => {
      expect(service.isPatientSelected()).toBeFalse();
    });
    it('inExplorer defaults to false', () => {
      expect(service.inExplorer).toBeFalse();
    });
    it('focusProcess defaults to false', () => {
      expect(service.focusProcess).toBeFalse();
    });
    it('getNonPatientName defaults to empty string', () => {
      expect(service.getNonPatientName()).toBe('');
    });
    it('getLastPatient defaults to null', () => {
      expect(service.getLastPatient()).toBeNull();
    });
    it('clearPatient is called when logoutEvent fires (via constructor subscription)', () => {
      service.setPatient(patientNoEncounter);
      logoutSubject.next();
      expect(service.getPatient()).toBeNull();
      expect(service.isPatientSelected()).toBeFalse();
    });
  });

  // ─── expanded getter / setter ──────────────────────────────────────────────

  describe('expanded getter', () => {
    it('should return _expanded when nonPatientName is empty', () => {
      service['_expanded'] = true;
      service['nonPatientName'] = '';
      expect(service.expanded).toBeTrue();
    });

    it('should return false when nonPatientName is non-empty', () => {
      service['_expanded'] = true;
      service['nonPatientName'] = 'SomeName';
      expect(service.expanded).toBeFalse();
    });

    it('should emit on headerSectionValue when accessed', () => {
      const emissions: boolean[] = [];
      service.headerSectionValue.subscribe((v) => emissions.push(v));
      service['_expanded'] = true;
      service['nonPatientName'] = '';
      const _ = service.expanded;
      expect(emissions).toContain(true);
    });
  });

  describe('expanded setter', () => {
    it('should set _expanded and call setExpandHeader when nonPatientName is empty', () => {
      service['nonPatientName'] = '';
      service.expanded = true;
      expect(service['_expanded']).toBeTrue();
      expect(mockCommonProps.setExpandHeader).toHaveBeenCalledWith(true);
    });

    it('should NOT set _expanded when nonPatientName is non-empty', () => {
      service['nonPatientName'] = 'NonPatient';
      service['_expanded'] = false;
      service.expanded = true;
      expect(service['_expanded']).toBeFalse();
      expect(mockCommonProps.setExpandHeader).not.toHaveBeenCalled();
    });
  });

  // ─── initializeExpansion ───────────────────────────────────────────────────

  describe('initializeExpansion', () => {
    it('should set expanded from commonProperties.getExpandHeader()', () => {
      mockCommonProps.getExpandHeader.and.returnValue(false);
      service.initializeExpansion();
      expect(service['_expanded']).toBeFalse();
    });
  });

  // ─── toggleExpansion ───────────────────────────────────────────────────────

  describe('toggleExpansion', () => {
    it('should toggle from false to true', () => {
      service.expanded = false;
      service.toggleExpansion();
      expect(service.expanded).toBeTrue();
    });
    it('should toggle from true to false', () => {
      service.expanded = true;
      service.toggleExpansion();
      expect(service.expanded).toBeFalse();
    });
  });

  // ─── setPatient / getPatient / getPatientType ──────────────────────────────

  describe('setPatient', () => {
    it('should set patientSelected to true', () => {
      service.setPatient(patientNoEncounter);
      expect(service.isPatientSelected()).toBeTrue();
    });
    it('should set patientType to "Patient" when EncounterOID is 0', () => {
      service.setPatient(patientNoEncounter);
      expect(service.getPatientType()).toBe('Patient');
    });
    it('should set patientType to "Encounter" when EncounterOID is non-zero', () => {
      service.setPatient(patientWithEncounter);
      expect(service.getPatientType()).toBe('Encounter');
    });
    it('should update lastPatient', () => {
      service.setPatient(patientNoEncounter);
      expect(service.getLastPatient()).toBe(patientNoEncounter);
    });
    it('should clear nonPatientName (calls clearNonPatient)', () => {
      service['nonPatientName'] = 'OldNonPatient';
      service.setPatient(patientNoEncounter);
      expect(service.getNonPatientName()).toBe('');
    });
  });

  describe('getPatient', () => {
    it('should return the current patient', () => {
      service.setPatient(patientNoEncounter);
      expect(service.getPatient()).toBe(patientNoEncounter);
    });
    it('should emit on patientChange', () => {
      service.setPatient(patientNoEncounter);
      const emissions: Patient[] = [];
      service.patientChange.subscribe((p) => emissions.push(p));
      service.getPatient();
      expect(emissions.length).toBe(1);
    });
    it('should return null after clearPatient', () => {
      service.setPatient(patientNoEncounter);
      service.clearPatient();
      expect(service.getPatient()).toBeNull();
    });
  });

  // ─── getLastPatient ────────────────────────────────────────────────────────

  describe('getLastPatient', () => {
    it('should return the last set patient', () => {
      service.setPatient(patientNoEncounter);
      expect(service.getLastPatient()).toBe(patientNoEncounter);
    });
    it('should return null after clearLastPatient', () => {
      service.setPatient(patientNoEncounter);
      service.clearLastPatient();
      expect(service.getLastPatient()).toBeNull();
    });
  });

  // ─── clearPatient ──────────────────────────────────────────────────────────

  describe('clearPatient', () => {
    it('should set patient to null', () => {
      service.setPatient(patientNoEncounter);
      service.clearPatient();
      expect(service.getPatient()).toBeNull();
    });
    it('should set patientSelected to false', () => {
      service.setPatient(patientNoEncounter);
      service.clearPatient();
      expect(service.isPatientSelected()).toBeFalse();
    });
    it('should clear nonPatientName', () => {
      service['nonPatientName'] = 'SomeName';
      service.clearPatient();
      expect(service.getNonPatientName()).toBe('');
    });
  });

  // ─── setNonPatient / clearNonPatient ───────────────────────────────────────

  describe('setNonPatient', () => {
    it('should set nonPatientName', () => {
      service.setNonPatient('NonPatientPerson');
      expect(service.getNonPatientName()).toBe('NonPatientPerson');
    });
    it('should set patientSelected to true', () => {
      service.setNonPatient('NonPatient');
      expect(service.isPatientSelected()).toBeTrue();
    });
    it('should default focusProcess to false', () => {
      service.setNonPatient('NonPatient');
      expect(service.focusProcess).toBeFalse();
    });
    it('should set focusProcess to true when passed', () => {
      service.setNonPatient('NonPatient', true);
      expect(service.focusProcess).toBeTrue();
    });
    it('should set expanded to false', () => {
      service['_expanded'] = true;
      service.setNonPatient('NonPatient');
      // Since nonPatientName is now non-empty, getter returns false
      expect(service.expanded).toBeFalse();
    });
    it('should clear lastPatient (calls clearLastPatient)', () => {
      service.setPatient(patientNoEncounter);
      service.setNonPatient('NonPatient');
      expect(service.getLastPatient()).toBeNull();
    });
  });

  describe('clearNonPatient', () => {
    it('should clear nonPatientName', () => {
      service['nonPatientName'] = 'NonPatient';
      service.clearNonPatient();
      expect(service.getNonPatientName()).toBe('');
    });
    it('should set patientSelected to false', () => {
      service['nonPatientName'] = 'NonPatient';
      service['patientSelected'] = true;
      service.clearNonPatient();
      expect(service.isPatientSelected()).toBeFalse();
    });
    it('should call initializeExpansion', () => {
      const initSpy = spyOn(service, 'initializeExpansion').and.callThrough();
      service.clearNonPatient();
      expect(initSpy).toHaveBeenCalled();
    });
  });

  describe('clearLastPatient', () => {
    it('should set lastPatient to null', () => {
      service.setPatient(patientNoEncounter);
      service.clearLastPatient();
      expect(service.getLastPatient()).toBeNull();
    });
  });

  // ─── enterExplorer / leaveExplorer ─────────────────────────────────────────

  describe('enterExplorer / leaveExplorer', () => {
    it('enterExplorer should set inExplorer to true', () => {
      service.enterExplorer();
      expect(service.inExplorer).toBeTrue();
    });
    it('leaveExplorer should set inExplorer to false', () => {
      service.enterExplorer();
      service.leaveExplorer();
      expect(service.inExplorer).toBeFalse();
    });
  });

  // ─── API delegation methods ────────────────────────────────────────────────

  describe('getPatDemo', () => {
    it('should delegate to apiPatientService.getPatientDemographics', () => {
      service.getPatDemo(1, 1);
      expect(apiPatientSpy.getPatientDemographics).toHaveBeenCalled();
    });
    it('should call with correct patientOID and encounterOID', () => {
      service.getPatDemo(42, 7);
      expect(apiPatientSpy.getPatientDemographics).toHaveBeenCalledWith(42, 7);
    });
    it('should default encounterOID to 0 when not provided', () => {
      service.getPatDemo(42);
      expect(apiPatientSpy.getPatientDemographics).toHaveBeenCalledWith(42, 0);
    });
  });

  describe('lookUp', () => {
    it('should delegate to apiPatientService.getPatientInfoByParams', () => {
      service.lookUp({});
      expect(apiPatientSpy.getPatientInfoByParams).toHaveBeenCalled();
    });
    it('should pass the params object', () => {
      const params = { LastName: 'Smith' } as PatLUParams;
      service.lookUp(params);
      expect(apiPatientSpy.getPatientInfoByParams).toHaveBeenCalledWith(params);
    });
  });

  describe('lookUpByFunction', () => {
    it('should delegate to apiPatientService.functionLookup', () => {
      service.lookUpByFunction('REG' as any, 'EVENT001');
      expect(apiPatientSpy.functionLookup).toHaveBeenCalledWith('REG' as any, 'EVENT001');
    });
  });

  describe('rdeLookUpByName', () => {
    it('should delegate to apiPatientService.getPatientByName', () => {
      const params = { FacilityOID: 1, LastName: 'Doe', FirstName: 'Jane' } as PatLUParams;
      service.rdeLookUpByName(params, '2023-01-01');
      expect(apiPatientSpy.getPatientByName).toHaveBeenCalledWith(1, '2023-01-01', 'Doe', 'Jane');
    });
    it('should return the Observable from apiPatientService', () => {
      const mockObs = of([]) as any;
      apiPatientSpy.getPatientByName.and.returnValue(mockObs);
      const params = { FacilityOID: 1, LastName: 'A', FirstName: 'B' } as PatLUParams;
      expect(service.rdeLookUpByName(params, '2023-01-01')).toBe(mockObs);
    });
  });

  describe('rdeLookUpByID', () => {
    it('should delegate to apiPatientService.getPatientById', () => {
      const params = { FacilityOID: 2, IDNumber: '12345', IDTypeOID: 5 } as PatLUParams;
      service.rdeLookUpByID(params, '2023-06-01');
      expect(apiPatientSpy.getPatientById).toHaveBeenCalledWith(2, '12345', '5', '2023-06-01');
    });
    it('should convert IDTypeOID to string', () => {
      const params = { FacilityOID: 1, IDNumber: 'ID001', IDTypeOID: 99 } as PatLUParams;
      service.rdeLookUpByID(params, '2020-01-01');
      expect(apiPatientSpy.getPatientById).toHaveBeenCalledWith(jasmine.anything(), jasmine.anything(), '99', jasmine.anything());
    });
  });

  describe('lookUpNext / lookUpPrevious / lookUpRecent / clearRecent', () => {
    it('lookUpNext delegates to apiPatientService.next', () => {
      service.lookUpNext();
      expect(apiPatientSpy.next).toHaveBeenCalled();
    });
    it('lookUpPrevious delegates to apiPatientService.previous', () => {
      service.lookUpPrevious();
      expect(apiPatientSpy.previous).toHaveBeenCalled();
    });
    it('lookUpRecent delegates to apiPatientService.recent', () => {
      service.lookUpRecent();
      expect(apiPatientSpy.recent).toHaveBeenCalled();
    });
    it('clearRecent delegates to apiPatientService.clearRecentPatients', () => {
      service.clearRecent();
      expect(apiPatientSpy.clearRecentPatients).toHaveBeenCalled();
    });
  });

  describe('patientExplorerGet', () => {
    it('should delegate to apiPatientService.explore', () => {
      service.patientExplorerGet(10);
      expect(apiPatientSpy.explore).toHaveBeenCalledWith(10);
    });
  });

  describe('patientExplorerGetDetails', () => {
    it('should delegate to apiPatientService.details with all args', () => {
      service.patientExplorerGetDetails(1, 2, 'level', 'global', 'enc1,enc2');
      expect(apiPatientSpy.details).toHaveBeenCalledWith(1, 2, 'global', 'enc1,enc2', 'level');
    });
    it('should default listOfEncounterOIDs to empty string', () => {
      service.patientExplorerGetDetails(1, 2, 'level', 'global');
      expect(apiPatientSpy.details).toHaveBeenCalledWith(1, 2, 'global', '', 'level');
    });
  });

  // ─── calculateMidasAge ─────────────────────────────────────────────────────

  describe('calculateMidasAge', () => {
    it('should return "" when endDate is null', () => {
      expect(service.calculateMidasAge('2020-01-01', null)).toBe('');
    });
    it('should return "" when startDate is null', () => {
      expect(service.calculateMidasAge(null, '2020-01-01')).toBe('');
    });
    it('should return "" when endDate is empty string', () => {
      expect(service.calculateMidasAge('2020-01-01', '')).toBe('');
    });
    it('should return "" when startDate is empty string', () => {
      expect(service.calculateMidasAge('', '2020-01-01')).toBe('');
    });
    it('should return "" when startDate is invalid', () => {
      expect(service.calculateMidasAge('not-a-date', '2020-01-01')).toBe('');
    });
    it('should return "" when endDate is invalid', () => {
      expect(service.calculateMidasAge('2020-01-01', 'not-a-date')).toBe('');
    });

    it('should return years format when age >= 3 years', () => {
      // startDate = today (later), endDate = birthDate (earlier)
      const result = service.calculateMidasAge('2025-01-01', '2020-01-01');
      expect(result).toBe('5Y');
    });
    it('should return months format when age < 3 years and diffInDays > 30', () => {
      // ~4 months
      const result = service.calculateMidasAge('2020-05-01', '2020-01-01');
      expect(result).toMatch(/\d+M/);
    });
    it('should return days format when age < 3 years and diffInDays <= 30 and >= 0', () => {
      // 14 days
      const result = service.calculateMidasAge('2020-01-15', '2020-01-01');
      expect(result).toBe('14D');
    });
    it('should return "" when diffInDays < 0 (startDate before endDate)', () => {
      // startDate earlier than endDate → negative days
      expect(service.calculateMidasAge('2020-03-15', '2020-03-25')).toBe('');
    });
    it('should return 0D for same-day dates', () => {
      const result = service.calculateMidasAge('2020-01-01', '2020-01-01');
      expect(result).toBe('0D');
    });
    it('should return 30D at the boundary of 30 days', () => {
      const result = service.calculateMidasAge('2020-01-31', '2020-01-01');
      expect(result).toBe('30D');
    });
    it('should return months format when diffInDays equals 31', () => {
      const result = service.calculateMidasAge('2020-02-01', '2020-01-01');
      // 31 days > 30 → months
      expect(result).toMatch(/\dM/);
    });
  });

  // ─── BehaviorSubject properties ────────────────────────────────────────────

  describe('patientLookupDetails', () => {
    it('should default to null', () => {
      expect(service.patientLookupDetails.getValue()).toBeNull();
    });
    it('should emit new values', () => {
      service.patientLookupDetails.next({ PatientOID: 99 } as any);
      expect(service.patientLookupDetails.getValue()).toEqual({ PatientOID: 99 } as any);
    });
  });

  describe('InquiryValue', () => {
    it('should default to null', () => {
      expect(service.InquiryValue.getValue()).toBeNull();
    });
    it('should emit true', () => {
      service.InquiryValue.next(true);
      expect(service.InquiryValue.getValue()).toBeTrue();
    });
  });
});