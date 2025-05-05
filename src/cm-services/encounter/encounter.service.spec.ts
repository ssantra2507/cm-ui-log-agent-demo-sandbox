import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { EncounterService } from './encounter.service';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HttpClient } from '@angular/common/http';
import { EncounterService as ApiEncounterService } from 'projects/cm-midas-api';

describe('EncounterService', () => {
  let service: EncounterService;
  let http: HttpClient;
  let apiEncounterService: ApiEncounterService;

  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiEncounterService],
    })
  );

  beforeEach(() => {
    service = TestBed.inject(EncounterService);
    http = TestBed.inject(HttpClient);
    apiEncounterService = TestBed.inject(ApiEncounterService);
  });

  it('should be created', () => {
    const service: EncounterService = TestBed.inject(EncounterService);
    expect(service).toBeTruthy();
  });

  describe(`getEncounter`, () => {
    it(`should get Encounter`, () => {
      // Arrange
      const getEncounterSpy = spyOn(apiEncounterService, 'getEncounter').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.getEncounter(1, 1, 'EE');

      // Assert
      expect(getEncounterSpy).toHaveBeenCalled();
    });

    it(`should get Encounter`, () => {
      // Arrange
      const getEncounterSpy = spyOn(apiEncounterService, 'getEncounter').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.getEncounter(1, 1, 'EI');

      // Assert
      expect(getEncounterSpy).toHaveBeenCalled();
    });
  });

  describe(`setEncounter`, () => {
    it(`should set Encounter`, () => {
      // Arrange
      const setEncounterSpy = spyOn(apiEncounterService, 'setEncounter').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));
      const encounter = {
        OID: 1,
        LockOID: 1,
        LockMessage: 'test',
        ExtScreenID: 'test',
        AccommodationHistory: [],
        AccommodationType: { OID: 1, Name: 'test' },
        AccountNo: 'test',
        Active: 'test',
        ActualReimbursement: 1,
        AdmittingPhysician: { OID: 1, Name: 'test' },
        AdmittingService: { OID: 1, Name: 'test' },
        AdmittingSource: { OID: 1, Name: 'test' },
        AdmittingSpecialty: { OID: 1, Name: 'test' },
        AdmittingStatus: { OID: 1, Name: 'test' },
        AgeAtEncounter: 'test',
        AgeInDaysAtEncounter: 'test',
        AgeInMonthsAtEncounter: 'test',
        APC: [],
        APRDRG: { OID: 1, Name: 'test' },
        APRDRGRiskOfMortality: { OID: 1, Name: 'test' },
        APRDRGSeverity: { OID: 1, Name: 'test' },
        AttendingPhysician: { OID: 1, Name: 'test' },
        Charge: 1,
        Complaints: [],
        Consultants: [],
        Cost: 1,
        CostCenters: [],
        DateOfFollowUp: 'test',
        DateOfStay: 'test',
        DaysSinceLastEncounter: {
          DaysSinceLastEncounter: 'test',
          EncounterType: 'test',
        },
        DaysSincePrevEncounter: 'test',
        DaysSincePrevEncounterE: 'test',
        DaysSincePrevEncounterI: 'test',
        DaysSincePrevEncounterO: 'test',
        DaysSincePrevEncounterS: 'test',
        DaysUntilNextEncounter: 'test',
        DaysUntilNextEncounterE: 'test',
        DaysUntilNextEncounterI: 'test',
        DaysUntilNextEncounterO: 'test',
        DaysUntilNextEncounterS: 'test',
        Diagnoses: [],
        DiagnosisPrincipal: [],
        DiagnosticOrders: [],
        DischDisposition: { OID: 1, Name: 'test' },
        DRG: [],
        DRGOutlierDays: 'test',
        DRGReimbursement: 1,
        ElapsedTimeHours: 'test',
        ElapsedTimeMinutes: 'test',
        EncounterComments: 'test',
        EncounterGuid: 'test',
        EncounterIdentifier: 'test',
        EncounterIDNumbers: [],
        EncounterTypeCurrent: { OID: 1, Name: 'test' },
        EndDate: 'test',
        EndTime: 'test',
        Extended: { OID: 1, Name: 'test' },
        Facility: { OID: 1, Name: 'test' },
        FirstELocation: { OID: 1, Name: 'test' },
        FirstILocation: { OID: 1, Name: 'test' },
        FirstOLocation: { OID: 1, Name: 'test' },
        FirstSLocation: { OID: 1, Name: 'test' },
        HCMAssignedToMostRecent: { OID: 1, Name: 'test' },
        HCMCDIMostRcntQryRspDate: 'test',
        HCMCDIMostRecentQueryDate: 'test',
        HCMCDIMostRecentQueryResp: { OID: 1, Name: 'test' },
        HCMCDIMostRecentQueryType: { OID: 1, Name: 'test' },
        HCMCDIMostRecentRevDate: 'test',
        HCMCertBeginMostRecent: 'test',
        HCMCertDaysMostRecent: 'test',
        HCMCertEndMostRecent: 'test',
        HCMCertStatusMostRecent: { OID: 1, Name: 'test' },
        HCMCertSubDateMostRecent: 'test',
        HCMCertTypeDysMostRecent: { OID: 1, Name: 'test' },
        HCMCompletedReviews: 'test',
        HCMDateOfNextReview: 'test',
        HCMDRG: { OID: 1, Name: 'test' },
        HCMLastCompletedReviewDate: 'test',
        HCMLOS: 'test',
        HCMTotalReviews: 'test',
        LastEncounter: { OID: 1, Name: 'test' },
        LastEncounterE: { OID: 1, Name: 'test' },
        LastEncounterI: { OID: 1, Name: 'test' },
        LastEncounterO: { OID: 1, Name: 'test' },
        LastEncounterS: { OID: 1, Name: 'test' },
        LastUpdate: 'test',
        Location: { OID: 1, Name: 'test' },
        LocationHistory: [],
        LOS: 'test',
        MedicalGroup: { OID: 1, Name: 'test' },
        MRN: 'test',
        NextEncounter: { OID: 1, Name: 'test' },
        NextEncounterE: { OID: 1, Name: 'test' },
        NextEncounterI: { OID: 1, Name: 'test' },
        NextEncounterO: { OID: 1, Name: 'test' },
        NextEncounterS: { OID: 1, Name: 'test' },
        ORPreadmit: 'test',
        PatientOID: 1,
        PatientAddressOR: {
          PatientAddressOR: 'test',
        },
        PrincipalPayer: { OID: 1, Name: 'test' },
        SecondaryPayer: { OID: 1, Name: 'test' },
        PrimaryCarePhysician: { OID: 1, Name: 'test' },
        ProcedureDatePrincipal: 'test',
        ProcedurePrincipal: { OID: 1, Name: 'test' },
        ProcedureProviderPrincipal: { OID: 1, Name: 'test' },
        Procedures: [],
        Providers: [],
        RedundantPatientID: 'test',
        ReferralSource: { OID: 1, Name: 'test' },
        Room: 'test',
        SeverityAdmission: 'test',
        SeverityOther: 'test',
        SeverityOutcome: 'test',
        StartDate: 'test',
        StartTime: 'test',
        StateDRG: { OID: 1, Name: 'test' },
        StateDRGOutlierDays: 'test',
        TypeHistory: [],
        UpdateBy: { OID: 1, Name: 'test' },
        Status: 'test',
        APRMDC: { OID: 1, Name: 'test' },
        Files: [],
        ExtScreen: 'test',
      };
      const setEncounter = (encounter) => {};
      const encounterModel = {};

      // Act
      service.setEncounter(encounterModel,true);

      // Assert
      expect(setEncounterSpy).toHaveBeenCalled();
    });
  });

  describe(`isEncounterTypeInpatient`, () => {
    it(`should is Encounter Type Inpatient`, () => {
      // Arrange
      const encounterIsTypeInpatientSpy = spyOn(apiEncounterService, 'encounterIsTypeInpatient').and.callThrough();

      // Act
      service.isEncounterTypeInpatient(1);

      // Assert
      expect(encounterIsTypeInpatientSpy).toHaveBeenCalled();
    });
  });

  describe(`isDischargeTypeOutpatient`, () => {
    it(`should check if encounter type is outpatient`, () => {
      // Arrange
      const dischIsOutpatientSpy = spyOn(apiEncounterService, 'dischIsOutpatient').and.callThrough();

      // Act
      service.isDischargeTypeOutpatient(11);

      // Assert
      expect(dischIsOutpatientSpy).toHaveBeenCalled();
    });
  });

  describe(`setDischarge`, () => {
    it(`should set Discharge`, () => {
      // Arrange
      const setDischargeSpy = spyOn(apiEncounterService, 'setDischarge').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));
      const encounter = {
        OID: 1,
        LockOID: 1,
        LockMessage: 'test',
        ExtScreenID: 'test',
        AccommodationHistory: [],
        AccommodationType: { OID: 1, Name: 'test' },
        AccountNo: 'test',
        Active: 'test',
        ActualReimbursement: 1,
        AdmittingPhysician: { OID: 1, Name: 'test' },
        AdmittingService: { OID: 1, Name: 'test' },
        AdmittingSource: { OID: 1, Name: 'test' },
        AdmittingSpecialty: { OID: 1, Name: 'test' },
        AdmittingStatus: { OID: 1, Name: 'test' },
        AgeAtEncounter: 'test',
        AgeInDaysAtEncounter: 'test',
        AgeInMonthsAtEncounter: 'test',
        APC: [],
        APRDRG: { OID: 1, Name: 'test' },
        APRDRGRiskOfMortality: { OID: 1, Name: 'test' },
        APRDRGSeverity: { OID: 1, Name: 'test' },
        AttendingPhysician: { OID: 1, Name: 'test' },
        Charge: 1,
        Complaints: [],
        Consultants: [],
        Cost: 1,
        CostCenters: [],
        DateOfFollowUp: 'test',
        DateOfStay: 'test',
        DaysSinceLastEncounter: {
          DaysSinceLastEncounter: 'test',
          EncounterType: 'test',
        },
        DaysSincePrevEncounter: 'test',
        DaysSincePrevEncounterE: 'test',
        DaysSincePrevEncounterI: 'test',
        DaysSincePrevEncounterO: 'test',
        DaysSincePrevEncounterS: 'test',
        DaysUntilNextEncounter: 'test',
        DaysUntilNextEncounterE: 'test',
        DaysUntilNextEncounterI: 'test',
        DaysUntilNextEncounterO: 'test',
        DaysUntilNextEncounterS: 'test',
        Diagnoses: [],
        DiagnosisPrincipal: [],
        DiagnosticOrders: [],
        DischDisposition: { OID: 1, Name: 'test' },
        DRG: [],
        DRGOutlierDays: 'test',
        DRGReimbursement: 1,
        ElapsedTimeHours: 'test',
        ElapsedTimeMinutes: 'test',
        EncounterComments: 'test',
        EncounterGuid: 'test',
        EncounterIdentifier: 'test',
        EncounterIDNumbers: [],
        EncounterTypeCurrent: { OID: 1, Name: 'test' },
        EndDate: 'test',
        EndTime: 'test',
        Extended: { OID: 1, Name: 'test' },
        Facility: { OID: 1, Name: 'test' },
        FirstELocation: { OID: 1, Name: 'test' },
        FirstILocation: { OID: 1, Name: 'test' },
        FirstOLocation: { OID: 1, Name: 'test' },
        FirstSLocation: { OID: 1, Name: 'test' },
        HCMAssignedToMostRecent: { OID: 1, Name: 'test' },
        HCMCDIMostRcntQryRspDate: 'test',
        HCMCDIMostRecentQueryDate: 'test',
        HCMCDIMostRecentQueryResp: { OID: 1, Name: 'test' },
        HCMCDIMostRecentQueryType: { OID: 1, Name: 'test' },
        HCMCDIMostRecentRevDate: 'test',
        HCMCertBeginMostRecent: 'test',
        HCMCertDaysMostRecent: 'test',
        HCMCertEndMostRecent: 'test',
        HCMCertStatusMostRecent: { OID: 1, Name: 'test' },
        HCMCertSubDateMostRecent: 'test',
        HCMCertTypeDysMostRecent: { OID: 1, Name: 'test' },
        HCMCompletedReviews: 'test',
        HCMDateOfNextReview: 'test',
        HCMDRG: { OID: 1, Name: 'test' },
        HCMLastCompletedReviewDate: 'test',
        HCMLOS: 'test',
        HCMTotalReviews: 'test',
        LastEncounter: { OID: 1, Name: 'test' },
        LastEncounterE: { OID: 1, Name: 'test' },
        LastEncounterI: { OID: 1, Name: 'test' },
        LastEncounterO: { OID: 1, Name: 'test' },
        LastEncounterS: { OID: 1, Name: 'test' },
        LastUpdate: 'test',
        Location: { OID: 1, Name: 'test' },
        LocationHistory: [],
        LOS: 'test',
        MedicalGroup: { OID: 1, Name: 'test' },
        MRN: 'test',
        NextEncounter: { OID: 1, Name: 'test' },
        NextEncounterE: { OID: 1, Name: 'test' },
        NextEncounterI: { OID: 1, Name: 'test' },
        NextEncounterO: { OID: 1, Name: 'test' },
        NextEncounterS: { OID: 1, Name: 'test' },
        ORPreadmit: 'test',
        PatientOID: 1,
        PatientAddressOR: {
          PatientAddressOR: 'test',
        },
        PrincipalPayer: { OID: 1, Name: 'test' },
        SecondaryPayer: { OID: 1, Name: 'test' },
        PrimaryCarePhysician: { OID: 1, Name: 'test' },
        ProcedureDatePrincipal: 'test',
        ProcedurePrincipal: { OID: 1, Name: 'test' },
        ProcedureProviderPrincipal: { OID: 1, Name: 'test' },
        Procedures: [],
        Providers: [],
        RedundantPatientID: 'test',
        ReferralSource: { OID: 1, Name: 'test' },
        Room: 'test',
        SeverityAdmission: 'test',
        SeverityOther: 'test',
        SeverityOutcome: 'test',
        StartDate: 'test',
        StartTime: 'test',
        StateDRG: { OID: 1, Name: 'test' },
        StateDRGOutlierDays: 'test',
        TypeHistory: [],
        UpdateBy: { OID: 1, Name: 'test' },
        Status: 'test',
        APRMDC: { OID: 1, Name: 'test' },
        Files: [],
        ExtScreen: 'test',
      };
      const setEncounter = (encounter) => {};
      const encounterModel = {
        AccommodationHistory: [],
        APC: [],
        Complaints: [],
        Consultants: [],
        CostCenters: [],
        Diagnoses: [],
        DiagnosisPrincipal: [],
        DiagnosticOrders: [],
        DRG: [],
        EncounterIDNumbers: [],
        LocationHistory: [],
        Procedures: [],
        Providers: [],
        TypeHistory: [],
        Files: [],
        ExtScreen: {},
        setEncounter,
      };

      // Act
      service.setDischarge({});

      // Assert
      expect(setDischargeSpy).toHaveBeenCalled();
    });
  });

  describe(`getDischarge`, () => {
    it(`should get Discharge`, () => {
      // Arrange
      const getDischargeSpy = spyOn(apiEncounterService, 'getDischarge').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.getDischarge(1, 'DC');

      // Assert
      expect(getDischargeSpy).toHaveBeenCalled();
    });

    it(`should get Discharge`, () => {
      // Arrange
      const getDischargeSpy = spyOn(apiEncounterService, 'getDischarge').and.callThrough();
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(testData.midasUser));

      // Act
      service.getDischarge(1, 'DI');

      // Assert
      expect(getDischargeSpy).toHaveBeenCalled();
    });
  });

  describe(`encounterAcctNumGetOID`, () => {
    it(`should get AccountNumberType`, () => {
      // Arrange
      const getEncounterAcctNumOIDSpy = spyOn(apiEncounterService, 'getEncounterAcctNumOID').and.callThrough();

      // Act
      service.encounterAcctNumGetOID();

      // Assert
      expect(getEncounterAcctNumOIDSpy).toHaveBeenCalled();
    });
  });
});
