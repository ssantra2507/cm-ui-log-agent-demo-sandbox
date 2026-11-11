import { TestBed } from '@angular/core/testing';
import { FacilityEnforcementService } from './facility-enforcement.service';
import { ReporTrackReport, ReporTrackReportParameter, ReporTrackDataSource } from 'projects/cm-midas-api';

describe('FacilityEnforcementService', () => {
  let service: FacilityEnforcementService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FacilityEnforcementService]
    });
    service = TestBed.inject(FacilityEnforcementService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('validateFacilityEnforcement', () => {
    it('should pass validation when enforcement is disabled', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: []
      };

      const result = service.validateFacilityEnforcement(report, false);

      expect(result.isValid).toBe(true);
    });

    it('should pass validation when no facility/organization references exist', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Patient',
          Fields: [{ SQLTable: 'Patient', SQLField: 'Name' }]
        }],
        Parameters: []
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(true);
    });

    it('should fail validation when facility reference exists but no valid criteria', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Name' }],
          ReferencesFacility: true
        }],
        Parameters: []
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(false);
      expect(result.restrictionType).toBe('Facility');
      expect(result.errorMessage).toContain('facility');
    });

    it('should pass validation when valid facility criteria exists', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Name' }],
          ReferencesFacility: true
        }],
        Parameters: [{
          DisplayName: 'Facility Name',
          DataSourceFields: ['M.FACILITY.NAME'],
          Operator: 'InList',
          PromptForValues: true,
          ReferencesFacility: true
        }]
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(true);
      expect(result.restrictionType).toBe('Facility');
    });

    it('should fail validation when facility criteria has wrong operator', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Name' }],
          ReferencesFacility: true
        }],
        Parameters: [{
          DisplayName: 'Facility Name',
          DataSourceFields: ['M.FACILITY.NAME'],
          Operator: 'Like',  // Wrong operator
          PromptForValues: true,
          ReferencesFacility: true
        }]
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(false);
    });

    it('should fail validation when facility criteria is hard-coded', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Name' }],
          ReferencesFacility: true
        }],
        Parameters: [{
          DisplayName: 'Facility Name',
          DataSourceFields: ['M.FACILITY.NAME'],
          Operator: 'EqualTo',
          PromptForValues: false,  // Hard-coded value
          ReferencesFacility: true
        }]
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(false);
    });

    it('should fail validation when facility criteria does not use Name field', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Code' }],
          ReferencesFacility: true
        }],
        Parameters: [{
          DisplayName: 'Facility Code',
          DataSourceFields: ['M.FACILITY.CODE'],  // Using Code instead of Name
          Operator: 'EqualTo',
          PromptForValues: true,
          ReferencesFacility: true
        }]
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(false);
    });

    it('should validate organization references separately', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'CRED_ORG',
          Fields: [{ SQLTable: 'CRED_ORG', SQLField: 'Name' }]
        } as any],
        Parameters: [{
          DisplayName: 'Organization Name',
          DataSourceFields: ['M.CRED_ORG.NAME'],
          Operator: 'InList',
          PromptForValues: true,
          ReferencesOrganization: true
        }]
      };

      // Manually set ReferencesOrganization since it's not in the standard model
      (report.DataSources![0] as any).ReferencesOrganization = true;

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(true);
      expect(result.restrictionType).toBe('Organization');
    });

    it('should allow EqualTo operator', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Name' }],
          ReferencesFacility: true
        }],
        Parameters: [{
          DisplayName: 'Facility Name',
          DataSourceFields: ['M.FACILITY.NAME'],
          Operator: 'EqualTo',  // Should be valid
          PromptForValues: true,
          ReferencesFacility: true
        }]
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(true);
    });

    it('should detect facility reference from Encounter table', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Encounter',
          Fields: [{ SQLTable: 'Encounter', SQLField: 'OID' }],
          ReferencesFacility: true
        }],
        Parameters: [{
          DisplayName: 'Facility Name',
          DataSourceFields: ['M.ENCOUNTER.FACILITY', 'M.FACILITY.NAME'],
          Operator: 'InList',
          PromptForValues: true,
          ReferencesFacility: true
        }]
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.isValid).toBe(true);
    });
  });

  describe('buildErrorMessage', () => {
    it('should generate correct facility error message', () => {
      const report: ReporTrackReport = {
        Name: 'TestReport',
        DataSources: [{
          SQLTableName: 'Facility',
          Fields: [{ SQLTable: 'Facility', SQLField: 'Name' }],
          ReferencesFacility: true
        }],
        Parameters: []
      };

      const result = service.validateFacilityEnforcement(report, true);

      expect(result.errorMessage).toContain('Facility Name');
      expect(result.errorMessage).toContain('Choose Values at Report Time');
      expect(result.errorMessage).toContain('EqualTo or InList');
      expect(result.errorMessage).toContain('outer-join');
    });
  });
});
