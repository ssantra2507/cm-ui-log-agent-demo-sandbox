import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { ReportService } from './report.service';
import { ReporTrackService, StdReport, EnvironmentType } from 'projects/cm-midas-api';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { AuthenticationService } from '../core/authentication.service';

/** Wraps a value in of() and casts to any to satisfy overloaded spy return types. */
const ret = (val: unknown) => of(val) as any;

describe('ReportService (reporting)', () => {
  let service: ReportService;
  let httpMock: HttpTestingController;
  let reporTrackSpy: jasmine.SpyObj<ReporTrackService>;
  let authServiceSpy: jasmine.SpyObj<AuthenticationService>;

  beforeEach(() => {
    reporTrackSpy = jasmine.createSpyObj('ReporTrackService', [
      'getUserProccessingReports',
      'userReportDefnGet',
      'reporTrackReportGetByName',
      'getReportsList',
      'getStandardReport',
    ]);

    authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getEnvironmentType']);
    authServiceSpy.getEnvironmentType.and.returnValue(EnvironmentType.Production);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        ReportService,
        { provide: ReporTrackService, useValue: reporTrackSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
      ],
    });
    service = TestBed.inject(ReportService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created with useMockData defaulting to true', () => {
    expect(service).toBeTruthy();
    expect(service.useMockData).toBeTrue();
  });

  // ─── getReportDefinition ──────────────────────────────────────────────────

  describe('getReportDefinition', () => {
    it('should return mock definition for known reportOID when useMockData is true', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('552').subscribe((result) => {
        expect(result.OID).toBe(1);
        expect(result.Name).toBe('Patient Demographics Report');
        expect(result.FriendlyName).toBe('Patient Report');
        expect(result.Parameters.length).toBe(1);
        expect(result.Parameters[0].DisplayName).toBe('Medical Record Number');
      });

      tick(500);
    }));

    it('should return different mock definitions for each known reportOID', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('553').subscribe((result) => {
        expect(result.OID).toBe(2);
        expect(result.Name).toBe('Register Summary Report');
        expect(result.Parameters[0].Mandatory).toBeTrue();
      });

      tick(500);

      service.getReportDefinition('681').subscribe((result) => {
        expect(result.OID).toBe(3);
        expect(result.Name).toBe('Discharge Summary Report');
        expect(result.Parameters[0].SpecialLookup).toBe('DischargeDisposition');
      });

      tick(500);

      service.getReportDefinition('423').subscribe((result) => {
        expect(result.OID).toBe(4);
        expect(result.Name).toBe('Quality Metrics Report');
        expect(result.Parameters.length).toBe(0);
      });

      tick(500);
    }));

    it('should return fallback definition for unknown reportOID', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('999').subscribe((result) => {
        expect(result.OID).toBe(999);
        expect(result.Name).toBe('Unknown Report');
        expect(result.FriendlyName).toBe('Unknown Report');
        expect(result.Parameters.length).toBe(0);
      });

      tick(500);
    }));

    it('should return OID 0 for non-numeric unknown reportOID', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('abc').subscribe((result) => {
        expect(result.OID).toBe(0);
        expect(result.Name).toBe('Unknown Report');
      });

      tick(500);
    }));

    it('should call HTTP GET when useMockData is false', () => {
      service.useMockData = false;

      service.getReportDefinition('552').subscribe((result) => {
        expect(result.Name).toBe('Test Report');
      });

      const req = httpMock.expectOne('/api/reports/552/definition');
      expect(req.request.method).toBe('GET');
      req.flush({ Name: 'Test Report' });
    });

    it('should return mock data with expected structure for 552', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('552').subscribe((result) => {
        expect(result.OID).toBe(1);
        expect(result.Name).toBe('Patient Demographics Report');
        expect(result.FriendlyName).toBe('Patient Report');
        expect(result.Parameters).toBeDefined();
        expect(result.Parameters.length).toBeGreaterThan(0);
      });

      tick(500);
    }));

    it('should return mock data with expected structure for 553', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('553').subscribe((result) => {
        expect(result.OID).toBe(2);
        expect(result.Name).toBe('Register Summary Report');
        expect(result.FriendlyName).toBe('Register Report');
        expect(result.Parameters).toBeDefined();
        expect(result.Parameters.length).toBeGreaterThan(0);
        expect(result.Parameters[0].Mandatory).toBeTrue();
      });

      tick(500);
    }));

    it('should return mock data with expected structure for 681', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('681').subscribe((result) => {
        expect(result.OID).toBe(3);
        expect(result.Name).toBe('Discharge Summary Report');
        expect(result.FriendlyName).toBe('Discharge Report');
        expect(result.Parameters).toBeDefined();
        expect(result.Parameters.length).toBeGreaterThan(0);
      });

      tick(500);
    }));

    it('should return mock data with empty Parameters for 423', fakeAsync(() => {
      service.useMockData = true;

      service.getReportDefinition('423').subscribe((result) => {
        expect(result.OID).toBe(4);
        expect(result.Name).toBe('Quality Metrics Report');
        expect(result.FriendlyName).toBe('Quality Report');
        expect(result.Parameters).toBeDefined();
        expect(result.Parameters.length).toBe(0);
      });

      tick(500);
    }));
  });

  // ─── getReportList ────────────────────────────────────────────────────────

  describe('getReportList', () => {
    it('should call getUserProccessingReports and transform the response', () => {
      reporTrackSpy.getUserProccessingReports.and.returnValue(ret({
        Reports: [
          { Report: { OID: 554, Name: 'Report 1', Code: 'R1' }, ReportType: 'ReporTrack Document' },
          { Report: { OID: 555, Name: 'Report 2', Code: 'R2' }, ReportType: 'ReporTrack Report' },
        ],
      }));

      service.getReportList().subscribe((result) => {
        expect(result.Reports!.length).toBe(2);
        expect(result.Reports![0].OID).toBe(554);
        expect(result.Reports![0].Name).toBe('Report 1');
        expect(result.Reports![1].OID).toBe(555);
      });

      expect(reporTrackSpy.getUserProccessingReports).toHaveBeenCalled();
    });

    it('should return empty Reports array when response has no Reports', () => {
      reporTrackSpy.getUserProccessingReports.and.returnValue(ret({ Reports: null }));

      service.getReportList().subscribe((result) => {
        expect(result.Reports!.length).toBe(0);
      });
    });

    it('should exclude reports whose ReportType is not in the allowed list', () => {
      reporTrackSpy.getUserProccessingReports.and.returnValue(ret({
        Reports: [
          { Report: { OID: 1, Name: 'Good' }, ReportType: 'ReporTrack Report' },
          { Report: { OID: 2, Name: 'Bad' }, ReportType: 'SomeOtherType' },
        ],
      }));

      service.getReportList().subscribe((result) => {
        expect(result.Reports!.length).toBe(1);
        expect(result.Reports![0].Name).toBe('Good');
      });
    });
  });

  // ─── getStandardReportList ────────────────────────────────────────────────

  describe('getStandardReportList', () => {
    it('should call getReportsList with function code SR', () => {
      reporTrackSpy.getReportsList.and.returnValue(ret({ Reports: [] }));

      service.getStandardReportList().subscribe();

      expect(reporTrackSpy.getReportsList).toHaveBeenCalledWith('SR');
    });

    it('should map ReportList items to {key, text} options', () => {
      reporTrackSpy.getReportsList.and.returnValue(ret({
        Reports: [
          { OID: 508, Name: 'ACCESS LOG - CM' },
          { OID: 510, Name: 'BILLING REPORT' },
        ],
      }));

      service.getStandardReportList().subscribe((reports) => {
        expect(reports.length).toBe(2);
        expect(reports[0]).toEqual({ key: '508', text: 'ACCESS LOG - CM' });
        expect(reports[1]).toEqual({ key: '510', text: 'BILLING REPORT' });
      });
    });

    it('should filter out items with null OID or missing Name', () => {
      reporTrackSpy.getReportsList.and.returnValue(ret({
        Reports: [
          { OID: 1, Name: 'Valid' },
          { OID: null, Name: 'No OID' },
          { OID: 2, Name: undefined },
        ],
      }));

      service.getStandardReportList().subscribe((reports) => {
        expect(reports.length).toBe(1);
        expect(reports[0].key).toBe('1');
      });
    });

    it('should return empty array when Reports is null', () => {
      reporTrackSpy.getReportsList.and.returnValue(ret({ Reports: null }));

      service.getStandardReportList().subscribe((reports) => {
        expect(reports).toEqual([]);
      });
    });

    it('should return empty array and not propagate API error', () => {
      reporTrackSpy.getReportsList.and.returnValue(throwError(() => new Error('Network error')) as any);

      service.getStandardReportList().subscribe({
        next: (reports) => expect(reports).toEqual([]),
        error: () => fail('should not propagate error'),
      });
    });
  });

  // ─── getStandardReportDefinition ─────────────────────────────────────────

  describe('getStandardReportDefinition', () => {
    it('should call getStandardReport with numeric OID and subOid 0', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({ ReportType: 'Mumps', SubTypes: [], Fields: [] } as StdReport));

      service.getStandardReportDefinition('508').subscribe();

      expect(reporTrackSpy.getStandardReport).toHaveBeenCalledWith(508, 0);
    });

    it('should map SubTypes to subReports and expose reportType', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        ReportType: 'Mumps',
        SubTypes: [
          { OID: 1, Name: 'User Access Log' },
          { OID: 2, Name: 'Patient Access Log' },
        ],
        Fields: [],
      } as StdReport));

      service.getStandardReportDefinition('508').subscribe((def) => {
        expect(def.reportType).toBe('Mumps');
        expect(def.subReports.length).toBe(2);
        expect(def.subReports[0]).toEqual({ key: '1', text: 'User Access Log' });
        expect(def.subReports[1]).toEqual({ key: '2', text: 'Patient Access Log' });
      });
    });

    it('should return empty subReports and empty fields when SubTypes and Fields are absent', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({ ReportType: 'Crystal' } as StdReport));

      service.getStandardReportDefinition('508').subscribe((def) => {
        expect(def.subReports).toEqual([]);
        expect(def.fields).toEqual([]);
        expect(def.reportType).toBe('Crystal');
      });
    });

    it('should map Fields to SubReportField array when no SubTypes exist', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        ReportType: 'Mumps',
        SubTypes: [],
        Fields: [
          {
            FieldID: 3,
            FieldType: 'DateField',
            Label: 'From:',
            Mandatory: true,
            NewLine: false,
            Dictionary: 'None',
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getStandardReportDefinition('508').subscribe((def) => {
        expect(def.subReports).toEqual([]);
        expect(def.fields.length).toBe(1);
        expect(def.fields[0].fieldId).toBe('3');
        expect(def.fields[0].fieldType).toBe('DateField');
        expect(def.fields[0].label).toBe('From:');
        expect(def.fields[0].mandatory).toBeTrue();
      });
    });

    it('should filter out SubTypes entries with null OID or missing Name', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        ReportType: 'Mumps',
        SubTypes: [
          { OID: 1, Name: 'Valid' },
          { OID: null, Name: 'No OID' },
          { OID: 3, Name: undefined },
        ],
        Fields: [],
      }));

      service.getStandardReportDefinition('508').subscribe((def) => {
        expect(def.subReports.length).toBe(1);
        expect(def.subReports[0].key).toBe('1');
      });
    });

    it('should return empty definition and not propagate API error', () => {
      reporTrackSpy.getStandardReport.and.returnValue(throwError(() => new Error('500')) as any);

      service.getStandardReportDefinition('508').subscribe({
        next: (def) => {
          expect(def.reportType).toBe('');
          expect(def.subReports).toEqual([]);
          expect(def.fields).toEqual([]);
        },
        error: () => fail('should not propagate error'),
      });
    });

    it('should return empty definition for non-numeric reportOid without calling API', () => {
      service.getStandardReportDefinition('abc').subscribe((def) => {
        expect(def.reportType).toBe('');
        expect(def.subReports).toEqual([]);
        expect(def.fields).toEqual([]);
      });

      expect(reporTrackSpy.getStandardReport).not.toHaveBeenCalled();
    });

    it('should extract DictFilter for fields when present', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        ReportType: 'Mumps',
        SubTypes: [],
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Focus:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'FocusCriteriaDefn_27',
            DictFilter: '$$ALLFOC^M2A22(pswd)',
            SelectItems: [],
          },
          {
            FieldID: 2,
            FieldType: 'SelectSingleFromLookup',
            Label: 'Facility:',
            Mandatory: true,
            NewLine: true,
            Dictionary: 'Facilities_1',
            DictFilter: 'FacilitiesForUser',
            SelectItems: [],
          },
          {
            FieldID: 3,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Test $P:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_1',
            DictFilter: '$P(expr)',
            SelectItems: [],
          },
          {
            FieldID: 4,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Test Caret:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_2',
            DictFilter: 'FUNC^ROUTINE',
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getStandardReportDefinition('862').subscribe((def) => {
        expect(def.fields.length).toBe(4);
        expect(def.fields[0].filter).toBe('BaseFieldFilter');
        expect(def.fields[0].filterParameter).toBe('$$ALLFOC^M2A22(pswd)');
        expect(def.fields[1].filter).toBe('FacilitiesForUser');
        expect(def.fields[1].filterParameter).toBeUndefined();
        expect(def.fields[2].filter).toBe('BaseFieldFilter');
        expect(def.fields[2].filterParameter).toBe('$P(expr)');
        expect(def.fields[3].filter).toBe('BaseFieldFilter');
        expect(def.fields[3].filterParameter).toBe('FUNC^ROUTINE');
      });
    });
  });

  // ─── getSubReportDefinition ───────────────────────────────────────────────

  describe('getSubReportDefinition', () => {
    it('should call getStandardReport with the numeric reportOid and subOid', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({ Fields: [] } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe();

      expect(reporTrackSpy.getStandardReport).toHaveBeenCalledWith(508, 1);
    });

    it('should map BaseField array to SubReportField objects', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 3,
            FieldType: 'DateField',
            Label: 'From:',
            Mandatory: true,
            NewLine: false,
            Dictionary: 'None',
            SelectItems: [],
          },
          {
            FieldID: 7,
            FieldType: 'SelectSingleFromList',
            Label: 'Sort By:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'None',
            SelectItems: [{ InternalValue: 'User', ExternalValue: 'User' }],
          },
        ],
      } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields.length).toBe(2);

        expect(fields[0].fieldId).toBe('3');
        expect(fields[0].fieldType).toBe('DateField');
        expect(fields[0].label).toBe('From:');
        expect(fields[0].mandatory).toBeTrue();
        expect(fields[0].newLine).toBeFalse();
        expect(fields[0].dictionary).toBe('');

        expect(fields[1].fieldId).toBe('7');
        expect(fields[1].fieldType).toBe('SelectSingleFromList');
        expect(fields[1].selectItems).toEqual([{ key: 'User', text: 'User' }]);
        expect(fields[1].newLine).toBeTrue();
      });
    });

    it('should resolve Dictionary value to DictionaryEnum key for cm-dictionary', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 6,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'User Name:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'UserDefn_2006',
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields.length).toBe(1);
        // 'UserDefn_2006' is the enum value; the resolved key passed to cm-dictionary is 'UserDefn'
        expect(fields[0].dictionary).toBe('UserDefn');
      });
    });

    it('should keep unknown Dictionary values as-is when no enum key matches', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 99,
            FieldType: 'SelectSingleFromLookup',
            Label: 'Custom:',
            Mandatory: false,
            NewLine: false,
            Dictionary: 'UnknownDict_9999' as any,
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].dictionary).toBe('UnknownDict_9999');
      });
    });

    it('should return empty string for dictionary when Dictionary is None', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'Literal',
            Label: '',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'None',
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].dictionary).toBe('');
      });
    });

    it('should extract DictFilter as BaseFieldFilter when it starts with $$', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Focus:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'FocusCriteriaDefn_27',
            DictFilter: '$$ALLFOC^M2A22(pswd)',
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBe('BaseFieldFilter');
        expect(fields[0].filterParameter).toBe('$$ALLFOC^M2A22(pswd)');
      });
    });

    it('should extract simple DictFilter as filter name without filterParameter', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 2,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Facilities:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Facilities_1',
            DictFilter: 'FacilitiesForUser',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBe('FacilitiesForUser');
        expect(fields[0].filterParameter).toBeUndefined();
      });
    });

    it('should set filter and filterParameter to undefined when DictFilter is absent', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 3,
            FieldType: 'SelectSingleFromLookup',
            Label: 'Status:',
            Mandatory: false,
            NewLine: false,
            Dictionary: 'Status_100',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBeUndefined();
        expect(fields[0].filterParameter).toBeUndefined();
      });
    });

    it('should handle empty/whitespace DictFilter by setting filter to undefined', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 4,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Empty Filter:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_1',
            DictFilter: '   ',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBeUndefined();
        expect(fields[0].filterParameter).toBeUndefined();
      });
    });

    it('should extract DictFilter as BaseFieldFilter when it starts with $P', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Test:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_1',
            DictFilter: '$P(var)',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBe('BaseFieldFilter');
        expect(fields[0].filterParameter).toBe('$P(var)');
      });
    });

    it('should extract DictFilter as BaseFieldFilter when it contains caret (^)', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Test:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_1',
            DictFilter: 'FUNC^ROUTINE',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBe('BaseFieldFilter');
        expect(fields[0].filterParameter).toBe('FUNC^ROUTINE');
      });
    });

    it('should extract DictFilter as BaseFieldFilter when it contains parentheses', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectMultipleFromLookup',
            Label: 'Test:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_1',
            DictFilter: 'FUNC(x,y)',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].filter).toBe('BaseFieldFilter');
        expect(fields[0].filterParameter).toBe('FUNC(x,y)');
      });
    });

    it('should map ValidationCode from raw field into validationCode', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 11,
            FieldType: 'TextSingle',
            Label: 'Encounter Types to Include (I,O,E,S,P):',
            Mandatory: false,
            NewLine: true,
            ValidationCode: 'Enc Types',
            Values: [{ OID: 0, Name: 'I,O,E,S,P', Code: '' }],
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].validationCode).toBe('Enc Types');
        expect(fields[0].defaultValue).toBe('I,O,E,S,P');
      });
    });

    it('should set validationCode to undefined when ValidationCode is absent', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 12,
            FieldType: 'TextSingle',
            Label: 'Notes:',
            Mandatory: false,
            NewLine: true,
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].validationCode).toBeUndefined();
      });
    });

    it('should return empty array when Fields is absent', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({} as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields).toEqual([]);
      });
    });

    it('should return empty array and not propagate API error', () => {
      reporTrackSpy.getStandardReport.and.returnValue(throwError(() => new Error('500')) as any);

      service.getSubReportDefinition('508', '1').subscribe({
        next: (fields) => expect(fields).toEqual([]),
        error: () => fail('should not propagate error'),
      });
    });

    it('should return empty array for non-numeric reportOid without calling API', () => {
      service.getSubReportDefinition('abc', '1').subscribe((fields) => {
        expect(fields).toEqual([]);
      });

      expect(reporTrackSpy.getStandardReport).not.toHaveBeenCalled();
    });

    it('should return empty array for non-numeric subOid without calling API', () => {
      service.getSubReportDefinition('508', 'xyz').subscribe((fields) => {
        expect(fields).toEqual([]);
      });

      expect(reporTrackSpy.getStandardReport).not.toHaveBeenCalled();
    });

    it('should map dictLookupId, lookupFunctionCode, dictSearchIndices, and default value from field', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectSingleFromLookup',
            Label: 'Test:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'UserDefn_2006',
            DictLookupID: 'LOOKUP123',
            LookupFunctionCode: 'FUNC001',
            DictSearchIndices: 'CodeName',
            Values: [{ Name: 'DefaultVal', Code: 'D' }],
            SelectItems: [],
          },
        ],
      } as StdReport));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].dictLookupId).toBe('LOOKUP123');
        expect(fields[0].lookupFunctionCode).toBe('FUNC001');
        expect(fields[0].dictSearchIndices).toBe('CodeName');
        expect(fields[0].defaultValue).toBe('DefaultVal');
      });
    });

    it('should set dictLookupId, lookupFunctionCode, dictSearchIndices to undefined when absent', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'DateField',
            Label: 'Date:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'None',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].dictLookupId).toBeUndefined();
        expect(fields[0].lookupFunctionCode).toBeUndefined();
        expect(fields[0].dictSearchIndices).toBeUndefined();
        expect(fields[0].defaultValue).toBeUndefined();
      });
    });

    it('should always set dictSortColumnDirection to Descending', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({
        Fields: [
          {
            FieldID: 1,
            FieldType: 'SelectSingleFromLookup',
            Label: 'Test:',
            Mandatory: false,
            NewLine: true,
            Dictionary: 'Test_1',
            SelectItems: [],
          },
        ],
      } as any));

      service.getSubReportDefinition('508', '1').subscribe((fields) => {
        expect(fields[0].dictSortColumnDirection).toBe('Descending');
      });
    });
  });

  // ─── getSubReportDefinitionRaw ────────────────────────────────────────────

  describe('getSubReportDefinitionRaw', () => {
    it('should call getStandardReport with numeric reportOid and subOid', () => {
      reporTrackSpy.getStandardReport.and.returnValue(ret({ Fields: [] } as StdReport));

      service.getSubReportDefinitionRaw('508', '1').subscribe();

      expect(reporTrackSpy.getStandardReport).toHaveBeenCalledWith(508, 1);
    });

    it('should return both fields and raw report payload', () => {
      const rawReport: StdReport = {
        ReportType: 'Mumps',
        Fields: [
          {
            FieldID: 1,
            FieldType: 'DateField',
            Label: 'From:',
            Mandatory: true,
            NewLine: false,
            Dictionary: 'None',
            SelectItems: [],
          },
        ],
      };

      reporTrackSpy.getStandardReport.and.returnValue(ret(rawReport));

      service.getSubReportDefinitionRaw('508', '1').subscribe((result) => {
        expect(result).not.toBeNull();
        expect(result!.fields.length).toBe(1);
        expect(result!.fields[0].fieldId).toBe('1');
        expect(result!.raw).toEqual(rawReport);
      });
    });

    it('should return null for non-numeric reportOid without calling API', () => {
      service.getSubReportDefinitionRaw('abc', '1').subscribe((result) => {
        expect(result).toBeNull();
      });

      expect(reporTrackSpy.getStandardReport).not.toHaveBeenCalled();
    });

    it('should return null for non-numeric subOid without calling API', () => {
      service.getSubReportDefinitionRaw('508', 'xyz').subscribe((result) => {
        expect(result).toBeNull();
      });

      expect(reporTrackSpy.getStandardReport).not.toHaveBeenCalled();
    });

    it('should return null and not propagate API error', () => {
      reporTrackSpy.getStandardReport.and.returnValue(throwError(() => new Error('500')) as any);

      service.getSubReportDefinitionRaw('508', '1').subscribe({
        next: (result) => expect(result).toBeNull(),
        error: () => fail('should not propagate error'),
      });
    });
  });

  // ─── reporTrackReportGetByName ────────────────────────────────────────────

  describe('reporTrackReportGetByName', () => {
    it('should call reporTrackReportGetByName with correct parameters', () => {
      reporTrackSpy.reporTrackReportGetByName.and.returnValue(ret({ OID: 1, Name: 'Test' } as ReporTrackReport));

      service.reporTrackReportGetByName('TestReport', true, false).subscribe();

      expect(reporTrackSpy.reporTrackReportGetByName).toHaveBeenCalledWith('TestReport', true, false);
    });

    it('should return report when API returns data', () => {
      const mockReport: ReporTrackReport = {
        OID: 1,
        Name: 'Test Report',
        FriendlyName: 'Test',
        Parameters: [],
      };

      reporTrackSpy.reporTrackReportGetByName.and.returnValue(ret(mockReport));

      service.reporTrackReportGetByName('TestReport', true, false).subscribe((result) => {
        expect(result).toEqual(mockReport);
      });
    });

    it('should return null when API returns null', () => {
      reporTrackSpy.reporTrackReportGetByName.and.returnValue(ret(null));

      service.reporTrackReportGetByName('TestReport', true, false).subscribe((result) => {
        expect(result).toBeNull();
      });
    });

    it('should return null and not propagate API error', () => {
      reporTrackSpy.reporTrackReportGetByName.and.returnValue(throwError(() => new Error('Network error')) as any);

      service.reporTrackReportGetByName('TestReport', true, false).subscribe({
        next: (result) => expect(result).toBeNull(),
        error: () => fail('should not propagate error'),
      });
    });

    it('should handle InquiryMode and ReportDisplayed boolean parameters', () => {
      reporTrackSpy.reporTrackReportGetByName.and.returnValue(ret({ OID: 1, Name: 'Test' } as ReporTrackReport));

      service.reporTrackReportGetByName('Report1', false, true).subscribe();

      expect(reporTrackSpy.reporTrackReportGetByName).toHaveBeenCalledWith('Report1', false, true);
    });
  });
});
