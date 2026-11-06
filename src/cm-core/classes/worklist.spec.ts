import { WorklistColumns, WorklistUtilities } from './worklist';
import { SmarTrackWorklistColumnType, SmarTrackWorklistColumn, SmarTrackWorklist } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';

describe('WorklistColumns', () => {
  let instance: WorklistColumns;

  beforeEach(() => {
    instance = new WorklistColumns();
  });

  it('should create an instance', () => {
    expect(instance).toBeTruthy();
  });

  describe('GetItemWithRow', () => {
    it('should return WorklistText when columnType is Patient and patientRow is false', () => {
      const data: SmarTrackWorklist = { WorklistText: 'Risk Entries' } as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.Patient, false);
      expect(result).toEqual('Risk Entries');
    });

    it('should return Patient value when columnType is Patient and patientRow is true', () => {
      const data = { Patient: 'Smith,John' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.Patient, true);
      expect(result).toEqual('Smith,John');
    });

    it('should return CrLastRevDate when columnType is CRLastRvwDate and patientRow is true', () => {
      const data = { CrLastRevDate: '01/01/2025' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.CRLastRvwDate, true);
      expect(result).toEqual('01/01/2025');
    });

    it('should return empty string when CRLastRvwDate is null and patientRow is true', () => {
      const data = {} as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.CRLastRvwDate, true);
      expect(result).toEqual('');
    });

    it('should return empty string when columnType is NextReview and patientRow is false', () => {
      const data = {} as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.NextReview, false);
      expect(result).toEqual('');
    });

    it('should return data value for a patient row column when patientRow is true', () => {
      const data = { Location: 'Zone 4' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.Location, true);
      expect(result).toEqual('Zone 4');
    });

    it('should return undefined for a patient row column when patientRow is false', () => {
      const data = { Location: 'Zone 4' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.Location, false);
      expect(result).toBeUndefined();
    });

    it('should return data value for a non-patient row column when patientRow is false', () => {
      const data = { AdAppealDate: '03/15/2025' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.ADAppealDate, false);
      expect(result).toEqual('03/15/2025');
    });

    it('should return undefined for a non-patient row column when patientRow is true', () => {
      const data = { AdAppealDate: '03/15/2025' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.ADAppealDate, true);
      expect(result).toBeUndefined();
    });

    it('should return data for Room column (patient row) when patientRow is true', () => {
      const data = { Room: '412' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.Room, true);
      expect(result).toEqual('412');
    });

    it('should return data for AdmitDate column when patientRow is true', () => {
      const data = { AdmitDate: '09/01/2013' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.AdmitDate, true);
      expect(result).toEqual('09/01/2013');
    });

    it('should return data for DischargeDate column when patientRow is true', () => {
      const data = { DischargeDate: '12/31/2013' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.DischargeDate, true);
      expect(result).toEqual('12/31/2013');
    });

    it('should return data for encounter columns when patientRow is true', () => {
      const data = { EncAcctNo: '3642' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.ENCAcctNo, true);
      expect(result).toEqual('3642');
    });

    it('should return data for non-patient columns like CRReviewDate when patientRow is false', () => {
      const data = { CrReviewDate: '05/05/2025' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.CRReviewDate, false);
      expect(result).toEqual('05/05/2025');
    });

    it('should return data for QM columns when patientRow is false', () => {
      const data = { QmNo: '11-55' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmNo, false);
      expect(result).toEqual('11-55');
    });

    it('should return QmIQCritStatus for QmIQCritStatus column when patientRow is false', () => {
      const data = { QmIQCritStatus: 'Met' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmIQCritStatus, false);
      expect(result).toEqual('Met');
    });

    it('should return QmIQCritSubset for QmIQCritSubset column when patientRow is false', () => {
      const data = { QmIQCritSubset: 'Acute Adult' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmIQCritSubset, false);
      expect(result).toEqual('Acute Adult');
    });

    it('should return QmIQRevStatus for QmIQRevStatus column when patientRow is false', () => {
      const data = { QmIQRevStatus: 'Completed' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmIQRevStatus, false);
      expect(result).toEqual('Completed');
    });

    it('should return undefined for QM InterQual columns when patientRow is true', () => {
      const data = {
        QmIQCritStatus: 'Met',
        QmIQCritSubset: 'Acute Adult',
        QmIQRevStatus: 'Completed',
      } as unknown as SmarTrackWorklist;
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmIQCritStatus, true)).toBeUndefined();
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmIQCritSubset, true)).toBeUndefined();
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmIQRevStatus, true)).toBeUndefined();
    });

    it('should return QM physician values for QM physician columns when patientRow is false', () => {
      const data = {
        QmPhysician: 'Smith, John',
        QmPhysType: 'Attending',
        QmService: 'Surgery',
        QmDisposition: 'No Action',
      } as unknown as SmarTrackWorklist;
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmPhysician, false)).toEqual('Smith, John');
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmPhysType, false)).toEqual('Attending');
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmService, false)).toEqual('Surgery');
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmDisposition, false)).toEqual('No Action');
    });

    it('should return undefined for QM physician columns when patientRow is true', () => {
      const data = {
        QmPhysician: 'Smith, John',
        QmPhysType: 'Attending',
        QmService: 'Surgery',
        QmDisposition: 'No Action',
      } as unknown as SmarTrackWorklist;
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmPhysician, true)).toBeUndefined();
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmPhysType, true)).toBeUndefined();
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmService, true)).toBeUndefined();
      expect(instance.GetItemWithRow(data, SmarTrackWorklistColumnType.QmDisposition, true)).toBeUndefined();
    });

    it('should return data for RM columns when patientRow is false', () => {
      const data = { RmNo: '11-55' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.RmNo, false);
      expect(result).toEqual('11-55');
    });

    it('should return data for PR columns when patientRow is false', () => {
      const data = { PrNo: '11-55' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.PrNo, false);
      expect(result).toEqual('11-55');
    });

    it('should return data for DP columns when patientRow is false', () => {
      const data = { DpDcDate: '03/15/2025' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.DpDcDate, false);
      expect(result).toEqual('03/15/2025');
    });

    it('should return data for SS columns when patientRow is false', () => {
      const data = { SsAgen: 'Agency A' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.SSAgen, false);
      expect(result).toEqual('Agency A');
    });

    it('should return data for FS columns when patientRow is false', () => {
      const data = { FSDate: '01/01/2025' } as unknown as SmarTrackWorklist;
      const result = instance.GetItemWithRow(data, SmarTrackWorklistColumnType.FSDate, false);
      expect(result).toEqual('01/01/2025');
    });
  });

  describe('FilterColumnsForSecurity', () => {
    let mockAuthService: jasmine.SpyObj<AuthenticationService>;

    beforeEach(() => {
      mockAuthService = jasmine.createSpyObj('AuthenticationService', ['hasFunctionOrWorklistFunctionSecurity']);
    });

    it('should remove always-hidden columns (MBId, MBCollTime, MBResStatus, etc.)', () => {
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.MBId },
        { ColumnType: SmarTrackWorklistColumnType.MBCollTime },
        { ColumnType: SmarTrackWorklistColumnType.MBResStatus },
        { ColumnType: SmarTrackWorklistColumnType.MBRevStatus },
        { ColumnType: SmarTrackWorklistColumnType.MBSuscAntiMicr },
        { ColumnType: SmarTrackWorklistColumnType.MBSuscSensitivity },
        { ColumnType: SmarTrackWorklistColumnType.MBSuscValue },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(0);
    });

    it('should keep columns with no associated functions', () => {
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.AdmitDate },
        { ColumnType: SmarTrackWorklistColumnType.Location },
        { ColumnType: SmarTrackWorklistColumnType.Room },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(3);
    });

    it('should keep columns when user has associated function security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.ADAppealDate },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(1);
    });

    it('should remove columns when user does not have associated function security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.ADAppealDate },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(0);
    });

    it('should remove columns whose ColumnType is not in lookup and log to console', () => {
      spyOn(console, 'log');
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: 'UnknownColumn' as SmarTrackWorklistColumnType },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(0);
      expect(console.log).toHaveBeenCalledWith('Unable to find lookup for: UnknownColumn');
    });

    it('should handle mixed columns correctly', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => {
        return func === 'URAD' || func === 'URADI';
      });
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.Patient },       // no assoc fns -> show
        { ColumnType: SmarTrackWorklistColumnType.ADAppealDate },  // URAD/URADI -> show
        { ColumnType: SmarTrackWorklistColumnType.MBId },          // always hidden -> remove
        { ColumnType: SmarTrackWorklistColumnType.AuthDate },      // AUE/AUI -> remove (no security)
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(2);
      expect(result[0].ColumnType).toBe(SmarTrackWorklistColumnType.Patient);
      expect(result[1].ColumnType).toBe(SmarTrackWorklistColumnType.ADAppealDate);
    });

    it('should show column if at least one associated function has security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => {
        return func === 'AUI'; // Only second associated function matches
      });
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.AuthDate }, // AUE, AUI
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(1);
    });

    it('should keep QM InterQual columns when user has QAE security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'QAE');
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.QmIQCritStatus },
        { ColumnType: SmarTrackWorklistColumnType.QmIQCritSubset },
        { ColumnType: SmarTrackWorklistColumnType.QmIQRevStatus },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.map((c) => c.ColumnType)).toEqual([
        SmarTrackWorklistColumnType.QmIQCritStatus,
        SmarTrackWorklistColumnType.QmIQCritSubset,
        SmarTrackWorklistColumnType.QmIQRevStatus,
      ]);
    });

    it('should keep QM InterQual columns when user has only QAI security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'QAI');
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.QmIQCritStatus },
        { ColumnType: SmarTrackWorklistColumnType.QmIQCritSubset },
        { ColumnType: SmarTrackWorklistColumnType.QmIQRevStatus },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(3);
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('QAI');
    });

    it('should remove QM InterQual columns when user has no QM security', () => {
      spyOn(console, 'log');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.QmIQCritStatus },
        { ColumnType: SmarTrackWorklistColumnType.QmIQCritSubset },
        { ColumnType: SmarTrackWorklistColumnType.QmIQRevStatus },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(0);
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('QAE');
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('QAI');
      // removed for security, not because the lookup entry is missing
      expect(console.log).not.toHaveBeenCalled();
    });

    it('should keep QM physician columns when user has QM security', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((func) => func === 'QAI');
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.QmPhysician },
        { ColumnType: SmarTrackWorklistColumnType.QmPhysType },
        { ColumnType: SmarTrackWorklistColumnType.QmService },
        { ColumnType: SmarTrackWorklistColumnType.QmDisposition },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(4);
    });

    it('should remove QM physician columns when user has no QM security', () => {
      spyOn(console, 'log');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: SmarTrackWorklistColumnType.QmPhysician },
        { ColumnType: SmarTrackWorklistColumnType.QmPhysType },
        { ColumnType: SmarTrackWorklistColumnType.QmService },
        { ColumnType: SmarTrackWorklistColumnType.QmDisposition },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(0);
      // removed for security, not because the lookup entry is missing
      expect(console.log).not.toHaveBeenCalled();
    });

    it('should handle empty columns array', () => {
      const columns: SmarTrackWorklistColumn[] = [];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(0);
    });

    it('should show column when item has null AssociatedFunctions (line 1469)', () => {
      // Inject a lookup entry with AssociatedFunctions set to null to hit the else branch
      const customType = 'CUSTOM_NULL_ASSOC' as SmarTrackWorklistColumnType;
      (instance as any).ColumnLookup.push({
        ColumnType: customType,
        IsPatientRow: true,
        AssociatedFunctions: null,
      });
      const columns: SmarTrackWorklistColumn[] = [
        { ColumnType: customType },
      ];
      const result = instance.FilterColumnsForSecurity(columns, mockAuthService);
      expect(result.length).toBe(1);
      expect(result[0].ColumnType).toBe(customType);
    });
  });
});

describe('WorklistUtilities', () => {
  let instance: WorklistUtilities;

  beforeEach(() => {
    instance = new WorklistUtilities();
  });

  it('should create an instance', () => {
    expect(instance).toBeTruthy();
  });

  describe('getMissingEpisodeError', () => {
    it('should return "Cannot locate Item" if no or invalid function code', () => {
      expect(instance.getMissingEpisodeError(null, 'PATIENT,TEST')).toEqual('Cannot locate Item');
    });

    it('should return "Cannot locate Item" for unknown function code', () => {
      expect(instance.getMissingEpisodeError('UNKNOWN' as any, '')).toEqual('Cannot locate Item');
    });

    it('should return Process Focus episode error for FPRE', () => {
      expect(instance.getMissingEpisodeError('FPRE', '')).toEqual('Process Focus episode does not exist.');
    });

    it('should return Process Focus episode error for FPRI with name', () => {
      expect(instance.getMissingEpisodeError('FPRI', 'PATIENT,TEST')).toEqual(
        'Process Focus episode for (PATIENT,TEST) does not exist.'
      );
    });

    it('should return Patient Relations error for PRE without name', () => {
      expect(instance.getMissingEpisodeError('PRE', '')).toEqual(
        'The selected Patient Relations Episode does not exist.'
      );
    });

    it('should return Patient Relations error for PRI with name', () => {
      expect(instance.getMissingEpisodeError('PRI', 'PATIENT,TEST')).toEqual(
        'The selected Patient Relations Episode for (PATIENT,TEST) does not exist.'
      );
    });

    it('should return Risk Management error for RE without name', () => {
      expect(instance.getMissingEpisodeError('RE', '')).toEqual(
        'The selected Risk Management Episode does not exist.'
      );
    });

    it('should return Risk Management error for RI with name', () => {
      expect(instance.getMissingEpisodeError('RI', 'PATIENT,TEST')).toEqual(
        'The selected Risk Management Episode for (PATIENT,TEST) does not exist.'
      );
    });

    it('should return Claims Management error for CME without name', () => {
      expect(instance.getMissingEpisodeError('CME', '')).toEqual(
        'The selected Claims Management Episode does not exist.'
      );
    });

    it('should return Claims Management error for CMI with name', () => {
      expect(instance.getMissingEpisodeError('CMI', 'PATIENT,TEST')).toEqual(
        'The selected Claims Management Episode for (PATIENT,TEST) does not exist.'
      );
    });

    it('should return Employee Health error for EMHE without name', () => {
      expect(instance.getMissingEpisodeError('EMHE', '')).toEqual(
        'The selected Employee Health Episode does not exist.'
      );
    });

    it('should return Employee Health error for EMHI with name', () => {
      expect(instance.getMissingEpisodeError('EMHI', 'PATIENT,TEST')).toEqual(
        'The selected Employee Health Episode for (PATIENT,TEST) does not exist.'
      );
    });

    it(`should return Worker's Compensation error for WKCPE without name`, () => {
      expect(instance.getMissingEpisodeError('WKCPE', '')).toEqual(
        `The selected Worker's Compensation Episode does not exist.`
      );
    });

    it(`should return Worker's Compensation error for WKCPI with name`, () => {
      expect(instance.getMissingEpisodeError('WKCPI', 'PATIENT,TEST')).toEqual(
        `The selected Worker's Compensation Episode for (PATIENT,TEST) does not exist.`
      );
    });

    it('should use default empty string for TextValue when not provided', () => {
      expect(instance.getMissingEpisodeError('PRE')).toEqual(
        'The selected Patient Relations Episode does not exist.'
      );
    });
  });

  describe('matchingPatients', () => {
    it('should return true when records have same PatientOID and EncounterOID', () => {
      const rec1 = { PatientOID: 100, EncounterOID: 200 };
      const rec2 = { PatientOID: 100, EncounterOID: 200 };
      expect(instance.matchingPatients(rec1, rec2)).toBeTruthy();
    });

    it('should return false when PatientOIDs differ', () => {
      const rec1 = { PatientOID: 100, EncounterOID: 200 };
      const rec2 = { PatientOID: 101, EncounterOID: 200 };
      expect(instance.matchingPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return false when EncounterOIDs differ', () => {
      const rec1 = { PatientOID: 100, EncounterOID: 200 };
      const rec2 = { PatientOID: 100, EncounterOID: 201 };
      expect(instance.matchingPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return falsy when rec1 PatientOID is null', () => {
      const rec1 = { PatientOID: null, EncounterOID: 200 };
      const rec2 = { PatientOID: 100, EncounterOID: 200 };
      expect(instance.matchingPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return falsy when rec2 EncounterOID is null', () => {
      const rec1 = { PatientOID: 100, EncounterOID: 200 };
      const rec2 = { PatientOID: 100, EncounterOID: null };
      expect(instance.matchingPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return falsy when rec1 PatientOID is 0', () => {
      const rec1 = { PatientOID: 0, EncounterOID: 200 };
      const rec2 = { PatientOID: 100, EncounterOID: 200 };
      expect(instance.matchingPatients(rec1, rec2)).toBeFalsy();
    });
  });

  describe('matchingNonPatients', () => {
    it('should return true when records have same NonPatientID and PatientName', () => {
      const rec1 = { NonPatientID: 'NP1', PatientName: 'Smith,John' };
      const rec2 = { NonPatientID: 'NP2', PatientName: 'Smith,John' };
      expect(instance.matchingNonPatients(rec1, rec2)).toBeTruthy();
    });

    it('should return falsy when rec1 NonPatientID is null', () => {
      const rec1 = { NonPatientID: null, PatientName: 'Smith,John' };
      const rec2 = { NonPatientID: 'NP2', PatientName: 'Smith,John' };
      expect(instance.matchingNonPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return falsy when rec2 NonPatientID is null', () => {
      const rec1 = { NonPatientID: 'NP1', PatientName: 'Smith,John' };
      const rec2 = { NonPatientID: null, PatientName: 'Smith,John' };
      expect(instance.matchingNonPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return false when PatientNames differ', () => {
      const rec1 = { NonPatientID: 'NP1', PatientName: 'Smith,John' };
      const rec2 = { NonPatientID: 'NP2', PatientName: 'Doe,Jane' };
      expect(instance.matchingNonPatients(rec1, rec2)).toBeFalsy();
    });

    it('should return falsy when NonPatientID is empty string', () => {
      const rec1 = { NonPatientID: '', PatientName: 'Smith,John' };
      const rec2 = { NonPatientID: 'NP2', PatientName: 'Smith,John' };
      expect(instance.matchingNonPatients(rec1, rec2)).toBeFalsy();
    });
  });
});
